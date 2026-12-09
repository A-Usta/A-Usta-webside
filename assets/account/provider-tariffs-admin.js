(function () {
  'use strict';

  const STATUS_LABELS = {
    draft: 'Qaralama', pending: 'Təsdiq gözləyir', approved: 'Təsdiqlənib',
    rejected: 'Rədd edilib', retired: 'Dayandırılıb',
  };
  const MODEL_LABELS = { fixed: 'Sabit', range: 'Qiymət aralığı', per_unit: 'Vahid üzrə', hourly: 'Saatlıq', per_km: 'Kilometr üzrə', daily: 'Günlük', quote: 'Sorğu ilə' };
  let requestVersion = 0;

  function addStyles() {
    if (document.getElementById('austa-provider-tariffs-admin-style')) return;
    const style = document.createElement('style');
    style.id = 'austa-provider-tariffs-admin-style';
    style.textContent = `
      #austa-provider-tariffs-admin{margin-top:28px;padding:22px;border:1px solid #e1e3e8;border-radius:14px;background:#fff;color:#202124}
      #austa-provider-tariffs-admin *{box-sizing:border-box}
      #austa-provider-tariffs-admin .pta-head,#austa-provider-tariffs-admin .pta-tools{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
      #austa-provider-tariffs-admin h3{margin:0;font-size:20px}
      #austa-provider-tariffs-admin .pta-help{margin:6px 0 0;color:#60656f;line-height:1.5}
      #austa-provider-tariffs-admin button,#austa-provider-tariffs-admin select,#austa-provider-tariffs-admin input,#austa-provider-tariffs-admin textarea{font:inherit}
      #austa-provider-tariffs-admin .pta-button{min-height:38px;padding:8px 12px;border:1px solid #c9cdd4;border-radius:8px;background:#fff;color:#24262b;cursor:pointer}
      #austa-provider-tariffs-admin .pta-button:hover{background:#f5f6f8}
      #austa-provider-tariffs-admin .pta-button:disabled{opacity:.55;cursor:wait}
      #austa-provider-tariffs-admin .pta-status{margin:14px 0;color:#555b65}
      #austa-provider-tariffs-admin .pta-status[data-error=true]{color:#9b1c1c}
      #austa-provider-tariffs-admin .pta-list{display:grid;gap:12px;margin-top:14px}
      #austa-provider-tariffs-admin .pta-card{padding:16px;border:1px solid #e3e5e9;border-radius:12px;background:#fcfcfd}
      #austa-provider-tariffs-admin .pta-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;flex-wrap:wrap}
      #austa-provider-tariffs-admin .pta-card h4{margin:0;font-size:16px;overflow-wrap:anywhere}
      #austa-provider-tariffs-admin .pta-badge{padding:4px 9px;border-radius:999px;background:#f0f1f3;color:#30343b;font-size:12px;font-weight:700}
      #austa-provider-tariffs-admin .pta-meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 16px;margin:13px 0;color:#444a53;font-size:14px}
      #austa-provider-tariffs-admin .pta-meta span{overflow-wrap:anywhere}
      #austa-provider-tariffs-admin .pta-actions{display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap;margin-top:12px}
      #austa-provider-tariffs-admin .pta-field{display:grid;gap:5px;min-width:150px;color:#555b65;font-size:13px}
      #austa-provider-tariffs-admin .pta-field input,#austa-provider-tariffs-admin .pta-field textarea,#austa-provider-tariffs-admin select{min-height:38px;padding:7px 9px;border:1px solid #c9cdd4;border-radius:7px;background:#fff;color:#202124}
      #austa-provider-tariffs-admin .pta-field textarea{min-width:220px;min-height:64px;resize:vertical}
      #austa-provider-tariffs-admin .pta-history{margin-top:12px}
      #austa-provider-tariffs-admin .pta-history summary{cursor:pointer;color:#343941;font-weight:600}
      #austa-provider-tariffs-admin .pta-history pre{max-height:280px;overflow:auto;padding:12px;border-radius:8px;background:#f5f6f8;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}
      @media(max-width:680px){#austa-provider-tariffs-admin{padding:16px}#austa-provider-tariffs-admin .pta-meta{grid-template-columns:1fr 1fr}#austa-provider-tariffs-admin .pta-field{min-width:min(100%,180px)}#austa-provider-tariffs-admin .pta-field textarea{min-width:min(100%,220px)}}
      @media(max-width:420px){#austa-provider-tariffs-admin .pta-meta{grid-template-columns:1fr}}
    `;
    document.head.append(style);
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function field(labelText, type, value) {
    const label = element('label', undefined, 'pta-field');
    label.append(element('span', labelText));
    const input = document.createElement(type === 'textarea' ? 'textarea' : 'input');
    if (type !== 'textarea') input.type = type;
    if (value) input.value = value;
    label.append(input);
    return { label, input };
  }

  function dateValue(value) {
    if (!value) return '—';
    const parsed = new Date(value);
    return Number.isNaN(parsed.valueOf()) ? '—' : new Intl.DateTimeFormat('az-AZ', { dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
  }

  function money(row) {
    if (row.pricing_model === 'quote') return 'Təklif əsasında';
    const fmt = value => new Intl.NumberFormat('az-AZ', { style: 'currency', currency: row.currency || 'AZN' }).format(Number(value || 0) / 100);
    if (row.pricing_model === 'range' || ['per_unit','hourly','per_km','daily'].includes(row.pricing_model) && row.maximum_minor !== null && Number(row.maximum_minor) !== Number(row.minimum_minor)) return `${fmt(row.minimum_minor)} – ${fmt(row.maximum_minor)} / ${row.unit_code || 'vahid'}`;
    if (['per_unit','hourly','per_km','daily'].includes(row.pricing_model)) return `${fmt(row.minimum_minor)} / ${row.unit_code || 'vahid'}`;
    return fmt(row.minimum_minor);
  }

  function setStatus(host, text, error) {
    const status = host.querySelector('[data-pta-status]');
    status.textContent = text;
    status.dataset.error = error ? 'true' : 'false';
  }

  function sessionToken() {
    const client = window.AUSTA_SUPABASE;
    if (!client?.auth?.getSession) throw new Error('Giriş sessiyası hazır deyil. Yenidən daxil olun.');
    return client.auth.getSession().then(result => {
      if (result.error || !result.data?.session?.access_token) throw new Error('Admin sessiyası təsdiqlənmədi. Yenidən daxil olun.');
      return result.data.session.access_token;
    });
  }

  async function request(path, options) {
    const base = window.AUSTA_ENVIRONMENT?.apiBase?.() || window.AUSTA_API_BASE;
    if (typeof base !== 'string' || !base) throw new Error('API ünvanı hazır deyil.');
    const url = new URL(path, base.endsWith('/') ? base : `${base}/`);
    const token = await sessionToken();
    const response = await fetch(url.href, {
      ...options,
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, ...(options?.body ? { 'Content-Type': 'application/json' } : {}), ...options?.headers },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof payload.message === 'string' ? payload.message.slice(0, 240) : 'Sorğu tamamlanmadı. Səlahiyyəti yoxlayıb yeniləyin.');
    return payload;
  }

  function renderCard(row, host, reload) {
    const card = element('article', undefined, 'pta-card');
    card.dataset.tariffId = row.id || '';
    const head = element('div', undefined, 'pta-card-head');
    head.append(element('h4', row.service_code || 'Xidmət tarifi'));
    head.append(element('span', STATUS_LABELS[row.status] || 'Naməlum status', 'pta-badge'));
    card.append(head);

    const meta = element('div', undefined, 'pta-meta');
    const values = [
      ['Tarif', `${MODEL_LABELS[row.pricing_model] || row.pricing_model || '—'} · ${money(row)}${row.unit_code ? ` / ${row.unit_code}` : ''}`],
      ['Təminatçı elan ID-si', row.provider_listing_id || '—'],
      ['Yaradılma', dateValue(row.created_at)],
      ['Qüvvəyə minmə', dateValue(row.effective_from)],
      ['Qüvvədən düşmə', dateValue(row.effective_until)],
      ['Son yenilənmə', dateValue(row.updated_at)],
    ];
    for (const [label, value] of values) {
      const item = element('span');
      item.append(element('strong', `${label}: `), document.createTextNode(value));
      meta.append(item);
    }
    card.append(meta);
    if (row.rejection_reason) card.append(element('p', `İmtina səbəbi: ${row.rejection_reason}`));

    if (row.status === 'pending' || row.status === 'rejected') {
      const from = field('Qüvvəyə minmə tarixi', 'date', new Date().toISOString().slice(0, 10));
      const until = field('Bitmə tarixi (istəyə görə)', 'date', '');
      const reason = row.status === 'pending' ? field('İmtina səbəbi', 'textarea', '') : null;
      const actions = element('div', undefined, 'pta-actions');
      const approve = element('button', 'Təsdiqlə', 'pta-button');
      approve.type = 'button';
      approve.onclick = async () => {
        if (!from.input.value || (until.input.value && until.input.value <= from.input.value)) {
          setStatus(host, 'Təsdiq tarixlərini yoxlayın; bitmə tarixi başlanğıcdan sonra olmalıdır.', true); return;
        }
        approve.disabled = true;
        try {
          await request(`admin/provider-service-tariffs/${encodeURIComponent(row.id)}/decision`, { method: 'POST', body: JSON.stringify({ decision: 'approve', effective_from: `${from.input.value}T00:00:00.000Z`, effective_until: until.input.value ? `${until.input.value}T00:00:00.000Z` : null }) });
          setStatus(host, 'Tarif təsdiqləndi; siyahı yenilənir.', false); await reload();
        } catch (error) { setStatus(host, error.message || 'Tarif təsdiqlənmədi.', true); approve.disabled = false; }
      };
      actions.append(from.label, until.label, approve);
      if (reason) {
        const reject = element('button', 'Rədd et', 'pta-button');
        reject.type = 'button';
        reject.onclick = async () => {
          if (!reason.input.value.trim()) { setStatus(host, 'İmtina üçün səbəb yazın.', true); reason.input.focus(); return; }
          reject.disabled = true;
          try {
            await request(`admin/provider-service-tariffs/${encodeURIComponent(row.id)}/decision`, { method: 'POST', body: JSON.stringify({ decision: 'reject', reason: reason.input.value.trim() }) });
            setStatus(host, 'Tarif rədd edildi; siyahı yenilənir.', false); await reload();
          } catch (error) { setStatus(host, error.message || 'Tarif rədd edilmədi.', true); reject.disabled = false; }
        };
        actions.append(reason.label, reject);
      }
      card.append(actions);
    } else if (row.status === 'approved') {
      const retire = element('button', 'Tarifi dayandır', 'pta-button');
      retire.type = 'button';
      retire.onclick = async () => {
        if (!window.confirm('Bu təsdiqlənmiş tarifi dayandırmaq istəyirsiniz?')) return;
        retire.disabled = true;
        try {
          await request(`admin/provider-service-tariffs/${encodeURIComponent(row.id)}/decision`, { method: 'POST', body: JSON.stringify({ decision: 'retire' }) });
          setStatus(host, 'Tarif dayandırıldı; siyahı yenilənir.', false); await reload();
        } catch (error) { setStatus(host, error.message || 'Tarif dayandırılmadı.', true); retire.disabled = false; }
      };
      const actions = element('div', undefined, 'pta-actions'); actions.append(retire); card.append(actions);
    }

    const history = element('details', undefined, 'pta-history');
    const summary = element('summary', 'Dəyişiklik tarixçəsi');
    const historyBody = element('pre', 'Tarixçə açıldıqda yüklənəcək.');
    history.append(summary, historyBody);
    history.addEventListener('toggle', async () => {
      if (!history.open || history.dataset.loaded) return;
      history.dataset.loaded = 'true'; historyBody.textContent = 'Tarixçə yüklənir…';
      try {
        const result = await request(`admin/provider-service-tariffs/${encodeURIComponent(row.id)}/history`);
        historyBody.textContent = JSON.stringify(result.history || [], null, 2);
      } catch (error) { history.dataset.loaded = ''; historyBody.textContent = error.message || 'Tarixçə yüklənmədi.'; }
    });
    card.append(history);
    return card;
  }

  async function load(host) {
    const version = ++requestVersion;
    const filter = host.querySelector('[data-pta-filter]');
    const list = host.querySelector('[data-pta-list]');
    const refresh = host.querySelector('[data-pta-refresh]');
    refresh.disabled = true;
    setStatus(host, 'Tarif müraciətləri yüklənir…', false);
    try {
      const query = filter.value ? `?status=${encodeURIComponent(filter.value)}` : '';
      const result = await request(`admin/provider-service-tariffs${query}`);
      if (version !== requestVersion || !host.isConnected) return;
      list.replaceChildren();
      const rows = Array.isArray(result.tariffs) ? result.tariffs : [];
      if (!rows.length) setStatus(host, 'Bu status üzrə tarif müraciəti yoxdur. Təsdiqlənməmiş tarif və təminatçı yaradılmır.', false);
      else {
        setStatus(host, `${rows.length} tarif göstərilir.`, false);
        for (const row of rows) list.append(renderCard(row, host, () => load(host)));
      }
    } catch (error) {
      if (version === requestVersion && host.isConnected) { list.replaceChildren(); setStatus(host, error.message || 'Tariflər yüklənmədi.', true); }
    } finally { if (version === requestVersion && host.isConnected) refresh.disabled = false; }
  }

  function mount() {
    const page = document.getElementById('austa-admin-kyc');
    if (!page || page.dataset.adminProviderTariffs !== undefined) return;
    page.dataset.adminProviderTariffs = 'loading';
    addStyles();
    const section = element('section');
    section.id = 'austa-provider-tariffs-admin';
    section.setAttribute('aria-labelledby', 'austa-provider-tariffs-title');
    const header = element('div', undefined, 'pta-head');
    const titleBlock = element('div');
    titleBlock.append(element('h3', 'Təminatçı tarifləri', undefined));
    titleBlock.firstChild.id = 'austa-provider-tariffs-title';
    titleBlock.append(element('p', 'Təsdiqlənmiş usta və servis tariflərini yoxlayın, tarixçəyə baxın və qərarı qeydə alın.', 'pta-help'));
    const tools = element('div', undefined, 'pta-tools');
    const filter = document.createElement('select');
    filter.setAttribute('aria-label', 'Tarif statusu üzrə filtr');
    filter.dataset.ptaFilter = '';
    for (const [value, label] of [['', 'Bütün statuslar'], ['pending', 'Təsdiq gözləyir'], ['approved', 'Təsdiqlənib'], ['rejected', 'Rədd edilib'], ['retired', 'Dayandırılıb'], ['draft', 'Qaralama']]) {
      const option = element('option', label); option.value = value; filter.append(option);
    }
    const refresh = element('button', 'Yenilə', 'pta-button'); refresh.type = 'button'; refresh.dataset.ptaRefresh = '';
    tools.append(filter, refresh); header.append(titleBlock, tools);
    const status = element('p', 'Yüklənir…', 'pta-status'); status.dataset.ptaStatus = ''; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    const list = element('div', undefined, 'pta-list'); list.dataset.ptaList = '';
    section.append(header, status, list);
    page.append(section);
    refresh.addEventListener('click', () => void load(section));
    filter.addEventListener('change', () => void load(section));
    page.dataset.adminProviderTariffs = 'mounted';
    void load(section);
  }

  window.AUSTA_PROVIDER_TARIFFS_ADMIN = Object.freeze({ mount });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  if (document.body && typeof MutationObserver === 'function') {
    new MutationObserver(mount).observe(document.body, { childList: true, subtree: true });
    mount();
  }
})();
