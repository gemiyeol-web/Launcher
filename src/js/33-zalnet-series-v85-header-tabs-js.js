
(function() {
  const REF_LABEL = '매출 분석기';
  const RIGHT_BTN_RE = /전체\s*닫기|설정|폴더|전체화면|절전|다크|라이트/;
  let measuredLabelPx = 0;
  let rafId = 0;
  let isSyncing = false;
  let tabsObserver = null;

  function parseRgb(str) {
    if (!str) return null;
    const s = String(str).trim();
    const hexM = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hexM) {
      let h = hexM[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
    }
    const triM = s.match(/^(\d+)\s*,\s*(\d+)\s*,\s*(\d+)$/);
    if (triM) return { r: Number(triM[1]), g: Number(triM[2]), b: Number(triM[3]) };
    const rgbM = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgbM) return { r: Number(rgbM[1]), g: Number(rgbM[2]), b: Number(rgbM[3]) };
    return null;
  }

  function relativeLuminance(rgb) {
    const lin = (c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
  }

  function hideHeaderRefreshButton(headerEl, tabsBar) {
    if (!headerEl) return;
    const btns = headerEl.querySelectorAll('button');
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (tabsBar && tabsBar.contains(b)) continue;
      const clean = (b.textContent || '').replace(/[↻↺⟳🔄\s]+/g, '').trim();
      if (clean === '새로고침' && b.getAttribute('data-z-v85-hide-refresh') !== '1') {
        b.setAttribute('data-z-v85-hide-refresh', '1');
      }
    }
  }

  function syncButtonHeight(headerEl, tabsBar) {
    if (!headerEl) return;
    hideHeaderRefreshButton(headerEl, tabsBar);
    const btns = headerEl.querySelectorAll('button');
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (tabsBar && tabsBar.contains(b)) continue;
      if (b.getAttribute('data-z-v85-hide-refresh') === '1') continue;
      if (!RIGHT_BTN_RE.test(b.textContent || '')) continue;
      const h = Math.round(b.getBoundingClientRect().height);
      if (h >= 24 && h <= 46) {
        document.documentElement.style.setProperty('--z-v85-btn-h', h + 'px');
        return;
      }
    }
  }

  function measureRefLabelWidth(sampleLabelEl) {
    if (!sampleLabelEl) return;
    try {
      const cs = window.getComputedStyle(sampleLabelEl);
      const fontSpec = cs.font && cs.font.trim()
        ? cs.font
        : `${cs.fontWeight || '600'} ${cs.fontSize || '11.5px'} ${cs.fontFamily || 'sans-serif'}`;
      const canvas = measureRefLabelWidth._c || (measureRefLabelWidth._c = document.createElement('canvas'));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.font = fontSpec;
      const w = Math.ceil(ctx.measureText(REF_LABEL).width) + 3;
      const clamped = Math.max(54, Math.min(96, w));
      if (clamped !== measuredLabelPx) {
        measuredLabelPx = clamped;
        document.documentElement.style.setProperty('--z-v85-label-max', clamped + 'px');
      }
    } catch (_) {}
  }

  function updateFadeMask(tabsBar) {
    if (!tabsBar) return;
    const maxScroll = tabsBar.scrollWidth - tabsBar.clientWidth;
    let mode = 'none';
    if (maxScroll > 2) {
      const atLeft = tabsBar.scrollLeft <= 2;
      const atRight = tabsBar.scrollLeft >= maxScroll - 2;
      if (!atLeft && !atRight) mode = 'both';
      else if (!atLeft) mode = 'left';
      else if (!atRight) mode = 'right';
    }
    if (tabsBar.getAttribute('data-z-v85-fade') !== mode) {
      tabsBar.setAttribute('data-z-v85-fade', mode);
    }
  }

  function bindTabsBarEvents(tabsBar) {
    if (!tabsBar || tabsBar.dataset.zV85Bound === '1') return;
    tabsBar.dataset.zV85Bound = '1';

    tabsBar.addEventListener('wheel', function(e) {
      if (tabsBar.scrollWidth <= tabsBar.clientWidth + 1) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (delta !== 0) {
        e.preventDefault();
        tabsBar.scrollLeft += delta;
        updateFadeMask(tabsBar);
      }
    }, { passive: false });

    tabsBar.addEventListener('scroll', function() {
      updateFadeMask(tabsBar);
    }, { passive: true });
  }

  function syncQuickTabs() {
    if (isSyncing) return;
    isSyncing = true;
    try {
      const tabsBar = document.getElementById('quick-tabs');
      const headerEl = (tabsBar && tabsBar.closest('header')) || document.querySelector('header');
      syncButtonHeight(headerEl, tabsBar);
      if (!tabsBar) return;

      if (tabsBar.getAttribute('data-z-v85') !== 'tabs-bar') {
        tabsBar.setAttribute('data-z-v85', 'tabs-bar');
      }
      if (tabsBar.parentElement && tabsBar.parentElement.getAttribute('data-z-v85') !== 'header-row') {
        tabsBar.parentElement.setAttribute('data-z-v85', 'header-row');
      }
      bindTabsBarEvents(tabsBar);

      const tabs = tabsBar.querySelectorAll(':scope > [data-z-v85="tab"]');
      let firstLabel = null;

      for (let i = 0; i < tabs.length; i++) {
        const wrap = tabs[i];
        const appId = wrap.dataset.appId || '';

        /* 런처 실시간 팔레트(설정 색상 변경 즉시 반영) */
        let swatch = wrap.dataset.appColor || '';
        let rgbStr = wrap.dataset.appRgb || '';
        try {
          if (appId && typeof getThemePayloadForApp === 'function') {
            const payload = getThemePayloadForApp(appId);
            if (payload && payload.accent) swatch = payload.accent;
            if (payload && payload.accentRgb) rgbStr = payload.accentRgb;
          }
        } catch (_) {}

        const rgbObj = parseRgb(rgbStr) || parseRgb(swatch) || { r: 99, g: 102, b: 241 };
        const finalRgb = `${rgbObj.r}, ${rgbObj.g}, ${rgbObj.b}`;
        const finalHex = swatch || `rgb(${finalRgb})`;
        const isLightBg = relativeLuminance(rgbObj) > 0.65;

        wrap.style.setProperty('--z-app-color', finalHex);
        wrap.style.setProperty('--z-app-rgb', finalRgb);
        wrap.style.setProperty('--z-app-fg', isLightBg ? '#0f172a' : '#ffffff');
        wrap.style.setProperty('--z-app-active-dot', isLightBg ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.92)');
        wrap.style.setProperty('--z-app-active-close', isLightBg ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.85)');

        const mainBtn = wrap.querySelector(':scope > button:first-child');
        if (mainBtn) {
          const dotEl = mainBtn.querySelector('.rounded-full');
          if (dotEl && dotEl.getAttribute('data-z-v85') !== 'tab-dot') {
            dotEl.setAttribute('data-z-v85', 'tab-dot');
          }
          const lblEl = mainBtn.querySelector('.truncate') || mainBtn.querySelector('span:last-child');
          if (lblEl) {
            if (lblEl.getAttribute('data-z-v85') !== 'tab-label') {
              lblEl.setAttribute('data-z-v85', 'tab-label');
            }
            if (!firstLabel) firstLabel = lblEl;
          }
        }

        const closeBtn = wrap.querySelector(':scope > button:last-child');
        if (closeBtn && closeBtn !== mainBtn && closeBtn.getAttribute('data-z-v85') !== 'tab-close') {
          closeBtn.setAttribute('data-z-v85', 'tab-close');
        }
      }

      if (firstLabel) measureRefLabelWidth(firstLabel);
      updateFadeMask(tabsBar);
    } finally {
      if (tabsObserver) tabsObserver.takeRecords();
      isSyncing = false;
    }
  }

  function scheduleSync() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      syncQuickTabs();
    });
  }

  function initV85() {
    syncQuickTabs();
    setTimeout(syncQuickTabs, 180);
    setTimeout(syncQuickTabs, 600);
    window.addEventListener('resize', scheduleSync);

    const tabsBar = document.getElementById('quick-tabs');
    if (tabsBar && typeof MutationObserver !== 'undefined') {
      tabsObserver = new MutationObserver(() => {
        if (!isSyncing) scheduleSync();
      });
      tabsObserver.observe(tabsBar, { childList: true });
    }

    document.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('button, [data-theme-btn]')) {
        setTimeout(syncQuickTabs, 50);
      }
    }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initV85);
  else initV85();
})();
