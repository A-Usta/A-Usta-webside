/* V4.26 WEB detail presentation layer.
 * The V3.6/V3.8 renderers remain the sole owners of listing data and actions.
 * This module only composes the existing header/ad in the detail shell and
 * applies detail-scoped presentation. */
(function () {
  'use strict';

  const ROOT = '#austaFinalListingPage';
  const active = new WeakMap();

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
    top.replaceChildren(header);
    page.querySelector('.austa-final-back')?.remove();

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

  function facts(page) {
    if (!page.classList.contains('austa-v168a-detail') || page.dataset.v426Facts) return;
    const title = page.querySelector('.austa-final-title');
    const host = page.querySelector('.austa-v38-title-facts');
    if (!title || !host || host.hidden) return;

    const values = [...host.querySelectorAll('span')]
      .map(node => node.textContent.trim())
      .filter(Boolean);
    if (!values.length) return;

    // V3.8 supplies real engine/year/mileage fields; do not derive or invent them.
    if (values[1] && /^\d{4}$/.test(values[1])) values[1] += ' il';
    title.textContent = title.textContent.trim() + ', ' + values.join(', ');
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
    for (const page of document.querySelectorAll(ROOT)) restore(active.get(page));
  });
})();
