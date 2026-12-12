/* V4.26 WEB detail presentation layer.
 * The V3.6/V3.8 renderers remain the sole owners of listing data and actions.
 * This module only composes the existing header/ad in the detail shell and
 * applies detail-scoped presentation. */
(function () {
  'use strict';

  const ROOT = '#austaFinalListingPage';
  const active = new WeakMap();
  let suspended = false;

  const enabled = () => {
    try {
      return new URL(window.location.href).searchParams.get('austa_detail') === '1';
    } catch {
      return false;
    }
  };

  function savePosition(node) {
    return node && node.parentNode
      ? { node, parent: node.parentNode, next: node.nextSibling }
      : null;
  }

  function restore(state) {
    if (!state) return;
    state.resizeObserver?.disconnect();
    state.stage?.removeEventListener('load', state.refreshBackdrop, true);

    // Restore the header first. The ad's original next sibling is the header.
    if (state.header?.parent) {
      state.header.parent.insertBefore(
        state.header.node,
        state.header.next?.parentNode === state.header.parent ? state.header.next : null
      );
    }
    if (state.ad?.parent) {
      const anchor = state.header?.node?.parentNode === state.ad.parent
        ? state.header.node
        : state.ad.next?.parentNode === state.ad.parent ? state.ad.next : null;
      state.ad.parent.insertBefore(state.ad.node, anchor);
    }
  }

  function updateHeaderHeight(page, state) {
    const top = page.querySelector('.austa-final-top');
    if (!top) return;
    page.style.setProperty(
      '--austa-v426-header',
      (top.getBoundingClientRect().height || 108) + 'px'
    );
  }

  function moveShell(page) {
    const top = page.querySelector('.austa-final-top');
    const wrap = page.querySelector('.austa-final-wrap');
    const body = page.querySelector('.austa-final-page');
    const header = document.getElementById('austaMainHeader');
    if (!top || !wrap || !body || !header) return null;

    const state = {
      header: savePosition(header),
      ad: null,
      resizeObserver: null,
      stage: null,
      refreshBackdrop: null
    };

    page.classList.add('austa-v426-detail');
    const back = top.querySelector('.austa-final-back');
    top.replaceChildren(...(back ? [back, header] : [header]));

    if (typeof ResizeObserver === 'function') {
      state.resizeObserver = new ResizeObserver(() => updateHeaderHeight(page, state));
      state.resizeObserver.observe(top);
    }
    updateHeaderHeight(page, state);
    moveAdIntoPage(page, state);
    return state;
  }

  function moveAdIntoPage(page, state) {
    if (state.ad) return;
    const body = page.querySelector('.austa-final-page');
    const wrap = page.querySelector('.austa-final-wrap');
    const ad = document.getElementById('austaV351TopAd');
    if (!body || !wrap || !ad) return;

    state.ad = savePosition(ad);
    // If the ad is created after the site header has moved into the detail
    // top bar, restore it to the original slot immediately before that header.
    if (state.ad && state.header && state.ad.parent === page.querySelector('.austa-final-top')) {
      state.ad = { node: ad, parent: state.header.parent, next: state.header.node };
    }
    body.insertBefore(ad, wrap);
  }

  function breadcrumb(page) {
    if (page.dataset.v426Breadcrumb) return;
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
    const id = url.searchParams.get('listing') || hash.get('listing');
    const source = url.searchParams.get('source') || hash.get('source') || 'vehicle';
    if (!id || !window.AUSTA_LISTING_DETAIL?.lookup) return;
    page.dataset.v426Breadcrumb = 'pending';

    Promise.resolve(window.AUSTA_LISTING_DETAIL.lookup(id, source)).then(result => {
      if (!page.isConnected || !enabled() || !page.querySelector('.austa-v36-heading-row')) return;
      const item = result?.listing;
      if (!item) {
        page.dataset.v426Breadcrumb = 'empty';
        return;
      }
      const details = item.details && typeof item.details === 'object' && !Array.isArray(item.details) ? item.details : {};
      const brandValue = typeof item.brand === 'string' ? item.brand : details.brand;
      const modelValue = typeof item.model === 'string' ? item.model : details.model;
      const brand = typeof brandValue === 'string' ? brandValue.trim() : '';
      const model = typeof modelValue === 'string' ? modelValue.trim() : '';
      if (!brand && !model) {
        page.dataset.v426Breadcrumb = 'empty';
        return;
      }

      const type = source === 'vehicle' ? (item.listing_type === 'rent' ? 'rent' : 'cars') : source === 'marketplace' ? item.category : source === 'service_provider' ? item.provider_type : source === 'auto_dealer' ? 'dealer' : '';
      if (typeof type !== 'string' || !type.trim()) {
        page.dataset.v426Breadcrumb = 'unavailable';
        return;
      }
      const nav = document.createElement('nav');
      nav.className = 'austa-v426-breadcrumb';
      nav.setAttribute('aria-label', 'Marka və model');
      const parts = [];
      const makeLink = (label, filters) => {
        const link = document.createElement('a');
        link.href = '#austaV151Marketplace';
        link.textContent = label;
        link.addEventListener('click', event => {
          event.preventDefault();
          const marketplace = window.AUSTA_V151_MARKETPLACE;
          if (typeof marketplace?.openCategory !== 'function') return;
          // Close the detail overlay first, then use the existing category filter route.
          window.AUSTA_LISTING_DETAIL?.close?.();
          marketplace.openCategory(type, filters);
        });
        return link;
      };
      if (brand) parts.push(makeLink(brand, { brand }));
      if (model) parts.push(makeLink(model, brand ? { brand, model } : { model }));
      parts.forEach((link, index) => {
        if (index) {
          const separator = document.createElement('span');
          separator.textContent = '·';
          separator.setAttribute('aria-hidden', 'true');
          nav.append(separator);
        }
        nav.append(link);
      });
      page.querySelector('.austa-v36-heading-row')?.before(nav);
      page.dataset.v426Breadcrumb = 'ready';
    }).catch(() => {
      if (page.isConnected) page.dataset.v426Breadcrumb = 'unavailable';
    });
  }

  function facts(page) {
    if (!page.classList.contains('austa-v168a-detail') || page.dataset.v426Facts) return;
    const title = page.querySelector('.austa-final-title');
    const host = page.querySelector('.austa-v38-title-facts');
    if (!title || !host || host.hidden) return;

    const values = [...host.querySelectorAll('span')]
      .map(node => node.textContent.trim())
      .filter(Boolean);

    // V3.8 supplies real server-backed facts. Do not duplicate values already in the title.
    const normalizedValues = values.map(value => /^\d{4}$/.test(value) ? value + ' il' : value);
    const currentTitle = title.textContent.trim();
    const foldedTitle = currentTitle.toLocaleLowerCase('az');
    const missing = normalizedValues.filter(value => !foldedTitle.includes(value.toLocaleLowerCase('az')));
    if (missing.length) title.textContent = currentTitle + ', ' + missing.join(', ');
    host.hidden = true;
    page.dataset.v426Facts = '1';
  }

  function gallery(page) {
    const stage = page.querySelector('[data-austa-final-main-media] .austa-v147-main-stage');
    if (!stage) return;

    let backdrop = stage.querySelector('.austa-v426-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('i');
      backdrop.className = 'austa-v426-backdrop';
      backdrop.setAttribute('aria-hidden', 'true');
      stage.prepend(backdrop);
    }

    const refresh = () => {
      const image = stage.querySelector('.austa-v147-main-image');
      const src = image && (image.currentSrc || image.src);
      backdrop.style.backgroundImage = src
        ? 'url("' + src.replace(/["\\]/g, '\\$&') + '")'
        : 'none';
    };

    if (!stage.dataset.v426BackdropBound) {
      stage.dataset.v426BackdropBound = '1';
      stage.addEventListener('load', refresh, true);
    }
    refresh();
  }

  function more(page) {
    for (const node of page.querySelectorAll('.austa-compact-description,.austa-final-description-text')) {
      if (node.dataset.v426 || node.textContent.trim().length < 360) continue;
      node.dataset.v426 = '1';
      node.classList.add('austa-v426-clamp');

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'austa-v426-more';
      button.textContent = 'Davamını oxu';
      button.setAttribute('aria-expanded', 'false');
      button.addEventListener('click', () => {
        const open = node.classList.toggle('expanded');
        button.textContent = open ? 'Daha az göstər' : 'Davamını oxu';
        button.setAttribute('aria-expanded', String(open));
      });
      node.after(button);
    }
  }

  function restoreRemovedPages(records) {
    for (const record of records) {
      for (const removed of record.removedNodes) {
        if (removed.nodeType !== 1) continue;
        const pages = [];
        if (removed.matches?.(ROOT)) pages.push(removed);
        removed.querySelectorAll?.(ROOT).forEach(page => pages.push(page));
        for (const page of pages) {
          restore(active.get(page));
          active.delete(page);
        }
      }
    }
  }

  function scan() {
    if (suspended) return;
    for (const page of document.querySelectorAll(ROOT)) {
      if (!enabled()) {
        restore(active.get(page));
        active.delete(page);
        page.classList.remove('austa-v426-detail');
        continue;
      }

      let state = active.get(page);
      if (!state) {
        state = moveShell(page);
        if (!state) continue;
        active.set(page, state);
      } else {
        // The header/ad scripts may complete after the detail shell is mounted.
        moveAdIntoPage(page, state);
        updateHeaderHeight(page, state);
      }

      page.classList.add('austa-v426-detail');
      facts(page);
      breadcrumb(page);
      gallery(page);
      more(page);
    }
  }

  const observer = new MutationObserver(records => {
    restoreRemovedPages(records);
    scan();
  });
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
    scan();
  }

  window.addEventListener('pagehide', () => {
    suspended = true;
    for (const page of document.querySelectorAll(ROOT)) {
      restore(active.get(page));
      active.delete(page);
      page.classList.remove('austa-v426-detail');
    }
  });
  window.addEventListener('pageshow', () => {
    suspended = false;
    scan();
  });
})();
