-- V4.24.6: private WhatsApp customer-support inbox. This does not emit order or service notifications.
BEGIN;

CREATE TABLE IF NOT EXISTS austa_private.whatsapp_support_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_phone text NOT NULL UNIQUE CHECK (customer_phone ~ '^[1-9][0-9]{7,14}$'),
  customer_name text CHECK (customer_name IS NULL OR length(customer_name) <= 120),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved')),
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('listing_help','technical_issue','suggestion','complaint','positive_feedback','negative_feedback','general')),
  unread_count integer NOT NULL DEFAULT 0 CHECK (unread_count >= 0),
  last_inbound_at timestamptz,
  last_activity_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_admin_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS austa_private.whatsapp_support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES austa_private.whatsapp_support_conversations(id) ON DELETE CASCADE,
  provider_message_id text NOT NULL UNIQUE CHECK (provider_message_id ~ '^wamid\.[A-Za-z0-9._:-]{8,250}$'),
  direction text NOT NULL CHECK (direction IN ('inbound','outbound')),
  author_admin_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  message_type text NOT NULL CHECK (message_type IN ('text','image','video','document')),
  body text NOT NULL DEFAULT '' CHECK (length(body) <= 4096),
  media_id text CHECK (media_id IS NULL OR media_id ~ '^[0-9]{6,30}$'),
  media_mime_type text,
  media_filename text CHECK (media_filename IS NULL OR length(media_filename) <= 160),
  delivery_status text NOT NULL CHECK (delivery_status IN ('received','sent','delivered','read','failed')),
  message_at timestamptz NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((message_type = 'text' AND media_id IS NULL AND media_mime_type IS NULL) OR (message_type <> 'text' AND media_id IS NOT NULL AND media_mime_type IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS whatsapp_support_conversations_activity_idx ON austa_private.whatsapp_support_conversations(last_activity_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS whatsapp_support_messages_conversation_idx ON austa_private.whatsapp_support_messag