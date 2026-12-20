/**
 * Server-only adapter for explicitly consented WhatsApp Business notifications.
 * Disabled unless every provider setting and the send gate is configured.
 * This sends approved utility templates only; it is not an inbox or free-text API.
 */
export type WhatsAppBusinessNotification = {
  recipient: string;
  consentRecorded: true;
  templateName: string;
  language: string;
  parameters: string[];
};

export type WhatsAppBusinessResult =
  | { status: 'disabled' }
  | { status: 'sent'; messageId: string };

type SenderOptions = {
  env?: NodeJS.ProcessEnv;
  fetchImpl?: typeof fetch;
};

const normalizeConfig = (env: NodeJS.ProcessEnv) => ({
  enabled: env.WHATSAPP_BUSINESS_NOTIFICATIONS_ENABLED === 'true',
  graphVersion: env.META_GRAPH_API_VERSION?.trim() || '',
  phoneNumberId: env.META_WA_PHONE_NUMBER_ID?.trim() || '',
  accessToken: env.META_WA_ACCESS_TOKEN?.trim() || '',
});

export async function sendWhatsAppBusinessNotification(
  notification: WhatsAppBusinessNotification,
  options: SenderOptions = {},
): Promise<WhatsAppBusinessResult> {
  if (notification.consentRecorded !== true) throw new Error('WhatsApp consent is required');
  if (!/^\+994\d{9}$/.test(notification.recipient)) throw new Error('Invalid WhatsApp recipient');
  if (!/^[a-z0-9_]{3,512}$/.test(notification.templateName)) throw new Error('Invalid WhatsApp template');
  if (!/^[a-z]{2,3}(?:_[A-Z]{2,3})?$/.test(notification.language)) throw new Error('Invalid WhatsApp language');
  if (notification.parameters.length > 10 || notification.parameters.some((value) =>
    typeof value !== 'string' || value.length > 512 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(value)
  )) throw new Error('Invalid WhatsApp template parameters');

  const env = options.env ?? process.env;
  const config = normalizeConfig(env);
  // Meta activation is an explicit owner-controlled switch. Missing configuration
  // fails closed without contacting Meta or exposing recipient/message data.
  if (!config.enabled || !/^v\d+\.\d+$/.test(config.graphVersion) || !/^\d{6,30}$/.test(config.phoneNumberId) || !config.accessToken) {
    return { status: 'disabled' };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const wabaId = env.META_WA_WABA_ID?.trim() || '';
  if (!/^\d{6,30}$/.test(wabaId)) return { status: 'disabled' };

  const templateUrl = new URL(`https://graph.facebook.com/${config.graphVersion}/${wabaId}/message_templates`);
  templateUrl.searchParams.set('name', notification.templateName);
  templateUrl.searchParams.set('status', 'APPROVED');
  templateUrl.searchParams.set('category', 'UTILITY');
  templateUrl.searchParams.set('language', notification.language);
  const templateResponse = await fetchImpl(templateUrl, {
    headers: { authorization: `Bearer ${config.accessToken}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!templateResponse.ok) throw new Error('WhatsApp template status unavailable');
  const templateResult = await templateResponse.json() as { data?: Array<{ name?: string; language?: string; status?: string; category?: string }> };
  if (!templateResult.data?.some((template) => template.name === notification.templateName &&
    template.language === notification.language && template.status === 'APPROVED' && template.category === 'UTILITY')) {
    throw new Error('Approved WhatsApp utility template not found');
  }

  const response = await fetchImpl(`https://graph.facebook.com/${config.graphVersion}/${config.phoneNumberId}/messages`, {
    method: 'POST',
    headers: { authorization: `Bearer ${config.accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: notification.recipient.slice(1),
      type: 'template',
      template: {
        name: notification.templateName,
        language: { code: notification.language },
        components: notification.parameters.length ? [{
          type: 'body',
          parameters: notification.parameters.map((text) => ({ type: 'text', text })),
        }] : [],
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('WhatsApp notification delivery failed');
  const result = await response.json() as { messages?: Array<{ id?: string }> };
  const messageId = result.messages?.[0]?.id;
  if (!messageId || !/^wamid\.[A-Za-z0-9._:-]{8,250}$/.test(messageId)) throw new Error('WhatsApp message receipt missing');
  return { status: 'sent', messageId };
}
