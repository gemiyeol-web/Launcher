
(function() {
  const PRESET_KEY = 'zalnet_v87_workspace_presets_v1';

  const SVG = {
    x: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    sleep: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h6l-6 7h6"/><path d="M13 5h7l-7 8h7"/></svg>',
    moon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
    sun: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
    settings: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
    folder: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    fullscreen: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
    exitFs: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/></svg>',
    preset: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    search: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
    home: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>'
  };

  function escHtml(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function safeAppsList() {
    try { return (typeof appsList !== 'undefined' && Array.isArray(appsList)) ? appsList : []; } catch (_) { return []; }
  }
  function safeOpenTabs() {
    try { return (typeof openTabOrder !== 'undefined' && Array.isArray(openTabOrder)) ? openTabOrder : []; } catch (_) { return []; }
  }
  function safeActiveAppId() {
    try {
      if (typeof activeViewId !== 'undefined' && activeViewId && activeViewId !== 'dashboard') return activeViewId;
    } catch (_) {}
    const frames = document.querySelectorAll('.app-frame, iframe[id^="frame-"]');
    for (let i = 0; i < frames.length; i++) {
      if (!frames[i].classList.contains('hidden') && window.getComputedStyle(frames[i]).display !== 'none') {
        return String(frames[i].id || '').replace(/^frame-/, '');
      }
    }
    return '';
  }
  function getAppAccent(appId) {
    try {
      if (appId && typeof getThemePayloadForApp === 'function') {
        const p = getThemePayloadForApp(appId);
        if (p && p.accent) return p.accent;
      }
    } catch (_) {}
    return '#6366f1';
  }
  function isDarkNow() { /* __Z_ISDARK_THEME_DARK__ */ if (document.documentElement.classList.contains("theme-dark")) return true;
    return document.documentElement.classList.contains('dark') ||
           document.documentElement.classList.contains('zalnet-dark') ||
           document.body.classList.contains('dark') ||
           document.documentElement.getAttribute('data-theme') === 'dark';
  }
  function isVisible(el) {
    if (!el) return false;
    if (el.classList.contains('hidden')) return false;
    const cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  /* ---------- 버튼 내부 원본 보호 래핑 유틸 ---------- */
  function ensureSrcAndUi(btn) {
    if (!btn) return { src: null, ui: null };
    let src = btn.querySelector(':scope > .z-v87-src');
    let ui = btn.querySelector(':scope > .z-v87-ui');

    /* 런처가 btn.innerHTML을 덮어쓴 경우 재래핑 */
    if (!src || !ui) {
      const existingNodes = Array.from(btn.childNodes).filter((n) => {
        return !(n.nodeType === 1 && (n.classList.contains('z-v87-ui') || n.classList.contains('z-v87-arm-gauge')));
      });
      if (!src) {
        src = document.createElement('span');
        src.className = 'z-v87-src';
        src.setAttribute('aria-hidden', 'true');
        existingNodes.forEach((n) => src.appendChild(n));
        btn.appendChild(src);
      }
      if (!ui) {
        ui = document.createElement('span');
        ui.className = 'z-v87-ui';
        btn.appendChild(ui);
      }
    }
    return { src, ui };
  }

  function readOriginalText(btn) {
    if (!btn) return '';
    const src = btn.querySelector(':scope > .z-v87-src');
    return ((src ? src.textContent : btn.textContent) || '').replace(/\s+/g, ' ').trim();
  }

  /* ---------- 역할별 헤더 버튼 식별 ---------- */
  const roles = {
    closeCurrent: null,
    closeAll: null,
    sleep: null,
    theme: null,
    settings: null,
    folder: null,
    fullscreen: null,
    preset: null,
    cmd: null
  };

  let isSyncing = false;
  let closeAllArmTimer = null;
  let lastCloseAllCount = '';

  function classifyHeaderButtons(header) {
    const quickTabs = document.getElementById('quick-tabs');
    const btns = Array.from(header.querySelectorAll('button'));
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      if (quickTabs && quickTabs.contains(b)) continue;
      const existingRole = b.getAttribute('data-z-v87-role');
      if (existingRole) {
        if (existingRole === 'close-current') roles.closeCurrent = b;
        else if (existingRole === 'close-all') roles.closeAll = b;
        else if (existingRole === 'sleep') roles.sleep = b;
        else if (existingRole === 'theme') roles.theme = b;
        else if (existingRole === 'settings') roles.settings = b;
        else if (existingRole === 'folder') roles.folder = b;
        else if (existingRole === 'fullscreen') roles.fullscreen = b;
        else if (existingRole === 'preset') roles.preset = b;
        else if (existingRole === 'cmd') roles.cmd = b;
        continue;
      }

      const txt = readOriginalText(b);
      if (/현재\s*앱\s*닫기|현재\s*탭\s*닫기/.test(txt)) {
        b.setAttribute('data-z-v87-role', 'close-current');
        roles.closeCurrent = b;
      } else if (/전체\s*닫기/.test(txt)) {
        b.setAttribute('data-z-v87-role', 'close-all');
        roles.closeAll = b;
      } else if (/절전/.test(txt) && !/다크|라이트/.test(txt)) {
        b.setAttribute('data-z-v87-role', 'sleep');
        roles.sleep = b;
      } else if (/다크|라이트|테마/.test(txt) && !/설정/.test(txt)) {
        b.setAttribute('data-z-v87-role', 'theme');
        roles.theme = b;
      } else if (/^.*설정$/.test(txt) && txt.length <= 8) {
        b.setAttribute('data-z-v87-role', 'settings');
        roles.settings = b;
      } else if (/폴더/.test(txt) && txt.length <= 8) {
        b.setAttribute('data-z-v87-role', 'folder');
        roles.folder = b;
      } else if (/전체화면|창모드|축소/.test(txt) && txt.length <= 10) {
        b.setAttribute('data-z-v87-role', 'fullscreen');
        roles.fullscreen = b;
      }
    }
  }

  /* ---------- 헤더 버튼 재배치 (캡슐 생성 + 절전을 전체닫기와 다크 사이로 이동 + 프리셋/검색 추가) ---------- */
  function arrangeHeaderControls(header) {
    const anchorBtn = roles.theme || roles.settings || roles.folder || roles.fullscreen;
    if (!anchorBtn || !anchorBtn.parentElement) return;
    const controlsRow = anchorBtn.parentElement;

    /* 1) 닫기 캡슐 생성 및 [현재, 전체] 배치 */
    let capsule = document.getElementById('z-v87-close-capsule');
    if (!capsule && (roles.closeCurrent || roles.closeAll)) {
      capsule = document.createElement('div');
      capsule.id = 'z-v87-close-capsule';
      controlsRow.insertBefore(capsule, roles.closeCurrent || roles.closeAll || anchorBtn);
    }
    if (capsule) {
      if (roles.closeCurrent && roles.closeCurrent.parentElement !== capsule) {
        capsule.appendChild(roles.closeCurrent);
      }
      if (roles.closeAll && roles.closeAll.parentElement !== capsule) {
        capsule.appendChild(roles.closeAll);
      }
    }

    /* 2) 절전 버튼을 [닫기 캡슐] 뒤, [다크 버튼] 바로 앞으로 이동 */
    if (roles.sleep && roles.theme && roles.theme.parentElement === controlsRow) {
      if (roles.sleep.nextElementSibling !== roles.theme && !(roles.sleep.nextElementSibling && roles.sleep.nextElementSibling.classList.contains('z-v87-divider'))) {
        controlsRow.insertBefore(roles.sleep, roles.theme);
      }
    }

    /* 3) 절전과 다크 사이 미세 구분선 */
    let divider = controlsRow.querySelector(':scope > .z-v87-divider');
    if (!divider && roles.theme && roles.theme.parentElement === controlsRow) {
      divider = document.createElement('span');
      divider.className = 'z-v87-divider';
      divider.setAttribute('aria-hidden', 'true');
      controlsRow.insertBefore(divider, roles.theme);
    }

    /* 4) 워크스페이스 프리셋 버튼 & 빠른 실행(Ctrl+K) 버튼 삽입 (다크 뒤 ~ 설정 앞) */
    if (!roles.preset) {
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.setAttribute('data-z-v87-role', 'preset');
      pBtn.setAttribute('data-z-v87-icon-only', '1');
      pBtn.innerHTML = `<span class="z-v87-ui">${SVG.preset}</span>`;
      pBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePresetPopover(pBtn);
      });
      roles.preset = pBtn;
      const refNode = roles.settings || roles.folder || roles.fullscreen;
      if (refNode && refNode.parentElement === controlsRow) controlsRow.insertBefore(pBtn, refNode);
      else controlsRow.appendChild(pBtn);
    }

    if (!roles.cmd) {
      const cBtn = document.createElement('button');
      cBtn.type = 'button';
      cBtn.setAttribute('data-z-v87-role', 'cmd');
      cBtn.setAttribute('data-z-v87-icon-only', '1');
      cBtn.innerHTML = `<span class="z-v87-ui">${SVG.search}</span>`;
      cBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openCommandPalette();
      });
      roles.cmd = cBtn;
      const refNode = roles.settings || roles.folder || roles.fullscreen;
      if (refNode && refNode.parentElement === controlsRow) controlsRow.insertBefore(cBtn, refNode);
      else controlsRow.appendChild(cBtn);
    }
  }

  /* ---------- 전체 닫기 2클릭 오클릭 방지 ---------- */
  function disarmCloseAll() {
    if (closeAllArmTimer) { clearTimeout(closeAllArmTimer); closeAllArmTimer = null; }
    const btn = roles.closeAll;
    if (!btn) return;
    btn.removeAttribute('data-z-v87-armed');
    const gauge = btn.querySelector(':scope > .z-v87-arm-gauge');
    if (gauge) gauge.remove();
    renderCloseAllUi();
  }

  function armCloseAll() {
    const btn = roles.closeAll;
    if (!btn) return;
    if (closeAllArmTimer) clearTimeout(closeAllArmTimer);
    btn.setAttribute('data-z-v87-armed', '1');
    renderCloseAllUi();
    let gauge = btn.querySelector(':scope > .z-v87-arm-gauge');
    if (gauge) gauge.remove();
    gauge = document.createElement('span');
    gauge.className = 'z-v87-arm-gauge';
    btn.appendChild(gauge);
    closeAllArmTimer = setTimeout(disarmCloseAll, 3000);
  }

  function getCloseAllCount() {
    const txt = readOriginalText(roles.closeAll);
    const m = txt.match(/(\d+)/);
    if (m) return m[1];
    const open = safeOpenTabs();
    return open.length > 0 ? String(open.length) : '';
  }

  function renderCloseAllUi() {
    const btn = roles.closeAll;
    if (!btn) return;
    const { ui } = ensureSrcAndUi(btn);
    const cnt = getCloseAllCount();
    const armed = btn.getAttribute('data-z-v87-armed') === '1';
    const badgeHtml = cnt ? `<span class="z-v87-count-badge">${escHtml(cnt)}</span>` : '';
    const nextHtml = armed
      ? `<span class="z-v87-x-icon">${SVG.x}</span><span>정말 닫기?</span>${badgeHtml}`
      : `<span class="z-v87-x-icon">${SVG.x}</span><span>전체</span>${badgeHtml}`;
    if (ui.innerHTML !== nextHtml) ui.innerHTML = nextHtml;

    btn.removeAttribute('title');
    btn.dataset.zTipTitle = armed ? '한 번 더 클릭하면 모두 닫힙니다' : '열린 앱 전체 닫기';
    btn.dataset.zTipSub = cnt ? `현재 ${cnt}개 앱이 열려 있습니다 (오클릭 방지 2클릭)` : '열린 모든 앱을 종료합니다';
    btn.dataset.zTipKbd = '2클릭';
    btn.dataset.zTipColor = '#e11d48';
  }

  /* ---------- 각 버튼 UI 동기화 ---------- */
  function syncHeaderButtonsUi() {
    const activeId = safeActiveAppId();
    const activeColor = getAppAccent(activeId);
    const activeApp = safeAppsList().find((a) => a.id === activeId);

    /* 현재 앱 닫기 */
    if (roles.closeCurrent) {
      const { ui } = ensureSrcAndUi(roles.closeCurrent);
      roles.closeCurrent.style.setProperty('--z-v87-active-color', activeColor);
      const html = `<span class="z-v87-cur-dot"></span><span class="z-v87-x-icon">${SVG.x}</span><span>현재</span>`;
      if (ui.innerHTML !== html) ui.innerHTML = html;
      roles.closeCurrent.removeAttribute('title');
      roles.closeCurrent.dataset.zTipTitle = activeApp ? `${activeApp.name} 닫기` : '현재 앱 닫기';
      roles.closeCurrent.dataset.zTipSub = '현재 보고 있는 탭만 닫습니다 (탭 휠 클릭도 가능)';
      roles.closeCurrent.dataset.zTipKbd = 'Ctrl+W';
      roles.closeCurrent.dataset.zTipColor = activeColor;
    }

    /* 전체 닫기 */
    if (roles.closeAll) {
      const cnt = getCloseAllCount();
      if (cnt !== lastCloseAllCount) {
        lastCloseAllCount = cnt;
        if (roles.closeAll.getAttribute('data-z-v87-armed') === '1') disarmCloseAll();
      }
      renderCloseAllUi();
    }

    /* 닫기 캡슐 가시성 동기화 */
    const capsule = document.getElementById('z-v87-close-capsule');
    if (capsule) {
      const vL = isVisible(roles.closeCurrent);
      const vR = isVisible(roles.closeAll);
      const mode = (vL && vR) ? 'both' : (vL ? 'single-left' : (vR ? 'single-right' : 'empty'));
      if (capsule.getAttribute('data-z-v87-capsule') !== mode) {
        capsule.setAttribute('data-z-v87-capsule', mode);
      }
    }

    /* 절전 버튼 (선형 Zz SVG) */
    if (roles.sleep) {
      const { ui } = ensureSrcAndUi(roles.sleep);
      const html = `${SVG.sleep}<span>절전</span>`;
      if (ui.innerHTML !== html) ui.innerHTML = html;
      roles.sleep.removeAttribute('title');
      roles.sleep.dataset.zTipTitle = '비활성 앱 절전';
      roles.sleep.dataset.zTipSub = '현재 보고 있지 않은 탭을 절전 모드로 전환해 메모리를 절약합니다';
      roles.sleep.dataset.zTipKbd = '';
      roles.sleep.dataset.zTipColor = '#6366f1';
    }

    /* 다크/라이트 모드 버튼 (아이콘 전용) */
    if (roles.theme) {
      roles.theme.setAttribute('data-z-v87-icon-only', '1');
      const { ui } = ensureSrcAndUi(roles.theme);
      const dark = isDarkNow();
      const html = dark ? SVG.sun : SVG.moon;
      if (ui.innerHTML !== html) ui.innerHTML = html;
      roles.theme.removeAttribute('title');
      roles.theme.dataset.zTipTitle = dark ? '라이트 모드로 전환' : '다크 모드로 전환';
      roles.theme.dataset.zTipSub = '런처와 열린 모든 앱의 테마를 함께 전환합니다';
      roles.theme.dataset.zTipKbd = '';
      roles.theme.dataset.zTipColor = dark ? '#f59e0b' : '#6366f1';
    }

    /* 프리셋 버튼 */
    if (roles.preset) {
      roles.preset.dataset.zTipTitle = '워크스페이스 프리셋';
      roles.preset.dataset.zTipSub = '자주 쓰는 업무 앱 조합을 한 번에 실행·저장합니다';
      roles.preset.dataset.zTipKbd = '세트';
      roles.preset.dataset.zTipColor = '#8b5cf6';
    }

    /* 커맨드 팔레트 버튼 */
    if (roles.cmd) {
      roles.cmd.dataset.zTipTitle = '빠른 실행 팔레트';
      roles.cmd.dataset.zTipSub = '앱 검색(초성 지원) · 프리셋 · 런처 기능을 즉시 실행합니다';
      roles.cmd.dataset.zTipKbd = 'Ctrl+K';
      roles.cmd.dataset.zTipColor = '#0ea5e9';
    }

    /* 설정 버튼 */
    if (roles.settings) {
      roles.settings.setAttribute('data-z-v87-icon-only', '1');
      const { ui } = ensureSrcAndUi(roles.settings);
      if (ui.innerHTML !== SVG.settings) ui.innerHTML = SVG.settings;
      roles.settings.removeAttribute('title');
      roles.settings.dataset.zTipTitle = '런처 설정';
      roles.settings.dataset.zTipSub = '앱 업데이트 확인, 테마 색상, 데이터·다운로드 경로 관리';
      roles.settings.dataset.zTipKbd = '';
      roles.settings.dataset.zTipColor = '#64748b';
    }

    /* 폴더 버튼 */
    if (roles.folder) {
      roles.folder.setAttribute('data-z-v87-icon-only', '1');
      const { ui } = ensureSrcAndUi(roles.folder);
      if (ui.innerHTML !== SVG.folder) ui.innerHTML = SVG.folder;
      roles.folder.removeAttribute('title');
      roles.folder.dataset.zTipTitle = '데이터 폴더 열기';
      roles.folder.dataset.zTipSub = 'ZALNET 로컬 데이터 저장 폴더를 탐색기에서 엽니다';
      roles.folder.dataset.zTipKbd = '';
      roles.folder.dataset.zTipColor = '#f59e0b';
    }

    /* 전체화면 버튼 */
    if (roles.fullscreen) {
      roles.fullscreen.setAttribute('data-z-v87-icon-only', '1');
      const { ui } = ensureSrcAndUi(roles.fullscreen);
      const isFs = !!document.fullscreenElement || /해제|창모드|축소/.test(readOriginalText(roles.fullscreen));
      const html = isFs ? SVG.exitFs : SVG.fullscreen;
      if (ui.innerHTML !== html) ui.innerHTML = html;
      roles.fullscreen.removeAttribute('title');
      roles.fullscreen.dataset.zTipTitle = isFs ? '전체화면 해제' : '전체화면 전환';
      roles.fullscreen.dataset.zTipSub = '작업 공간을 최대화합니다';
      roles.fullscreen.dataset.zTipKbd = 'F11';
      roles.fullscreen.dataset.zTipColor = '#0f172a';
    }
  }

  /* ---------- 탭 리치 툴팁 + 절전 아이콘(💤) + 크롬식 드래그·휠클릭 바인딩 ---------- */
  let dragAppId = '';
  let dragColor = '#6366f1';

  function enhanceQuickTabs() {
    const tabsBar = document.getElementById('quick-tabs');
    if (!tabsBar) return;

    const tabs = Array.from(tabsBar.querySelectorAll(':scope > [data-z-v85="tab"]'));
    const apps = safeAppsList();
    tabs.forEach((tab, idx) => {
      const appId = tab.dataset.appId || '';
      const app = apps.find((a) => a.id === appId);
      const isSleeping = tab.getAttribute('data-z-v85-sleeping') === '1';
      const isActive = tab.getAttribute('data-z-v85-active') === '1';
      const color = tab.dataset.appColor || getAppAccent(appId);
      const name = (app && app.name) || (tab.textContent || '').replace(/[×✕✖🌙💤]/g, '').trim();

      /* 절전 탭 달 아이콘이 혹시 남아있으면 💤로 교체 */
      const spans = tab.querySelectorAll('span');
      for (let i = 0; i < spans.length; i++) {
        if (spans[i].textContent && spans[i].textContent.trim() === '🌙') {
          spans[i].textContent = '💤';
        }
      }

      /* 기본 title 제거 후 리치 툴팁 데이터 주입 */
      const mainBtn = tab.querySelector(':scope > button:first-child');
      if (mainBtn && mainBtn.hasAttribute('title')) mainBtn.removeAttribute('title');
      if (tab.hasAttribute('title')) tab.removeAttribute('title');

      tab.dataset.zTipTitle = name;
      tab.dataset.zTipSub = isSleeping
        ? '절전 중 · 클릭해 즉시 복구 · 휠클릭 닫기 · 드래그 이동'
        : (isActive ? '현재 활성 탭 · 휠클릭 닫기 · 드래그로 순서 변경' : '실행 중 · 클릭해 전환 · 휠클릭 닫기 · 드래그 이동');
      tab.dataset.zTipKbd = idx < 9 ? `Ctrl+${idx + 1}` : '';
      tab.dataset.zTipColor = color;

      /* 드래그 가능 활성화 */
      if (!tab.draggable) tab.draggable = true;
    });

    if (tabsBar.dataset.zV87TabOps !== '1') {
      tabsBar.dataset.zV87TabOps = '1';

      /* 마우스 휠 클릭(가운데 버튼) 닫기 */
      tabsBar.addEventListener('mousedown', (e) => {
        if (e.button === 1 && e.target.closest('[data-z-v85="tab"]')) {
          e.preventDefault();
        }
      });
      tabsBar.addEventListener('auxclick', (e) => {
        if (e.button !== 1) return;
        const tab = e.target.closest('[data-z-v85="tab"]');
        if (!tab) return;
        e.preventDefault();
        e.stopPropagation();
        const closeBtn = tab.querySelector('[data-z-v85="tab-close"], :scope > button:last-child');
        if (closeBtn) closeBtn.click();
      });

      /* 크롬식 탭 드래그 순서 변경 */
      tabsBar.addEventListener('dragstart', (e) => {
        const tab = e.target.closest('[data-z-v85="tab"]');
        if (!tab) return;
        dragAppId = tab.dataset.appId || '';
        dragColor = tab.dataset.appColor || '#6366f1';
        tabsBar.style.setProperty('--z-v87-drag-color', dragColor);
        tab.classList.add('z-v87-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', dragAppId);
        }
        hideTooltip();
      });

      tabsBar.addEventListener('dragover', (e) => {
        if (!dragAppId) return;
        const target = e.target.closest('[data-z-v85="tab"]');
        if (!target || target.dataset.appId === dragAppId) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        clearDropIndicators(tabsBar);
        const rect = target.getBoundingClientRect();
        const isAfter = (e.clientX - rect.left) > (rect.width / 2);
        target.classList.add(isAfter ? 'z-v87-drop-after' : 'z-v87-drop-before');
      });

      tabsBar.addEventListener('dragleave', (e) => {
        const target = e.target.closest('[data-z-v85="tab"]');
        if (target && !target.contains(e.relatedTarget)) {
          target.classList.remove('z-v87-drop-before', 'z-v87-drop-after');
        }
      });

      tabsBar.addEventListener('drop', (e) => {
        if (!dragAppId) return;
        const target = e.target.closest('[data-z-v85="tab"]');
        clearDropIndicators(tabsBar);
        if (!target || target.dataset.appId === dragAppId) return;
        e.preventDefault();

        const targetId = target.dataset.appId || '';
        const rect = target.getBoundingClientRect();
        const isAfter = (e.clientX - rect.left) > (rect.width / 2);

        try {
          if (typeof openTabOrder !== 'undefined' && Array.isArray(openTabOrder)) {
            const fromIdx = openTabOrder.indexOf(dragAppId);
            const toIdx = openTabOrder.indexOf(targetId);
            if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
              openTabOrder.splice(fromIdx, 1);
              let insertIdx = openTabOrder.indexOf(targetId);
              if (isAfter) insertIdx += 1;
              openTabOrder.splice(insertIdx, 0, dragAppId);
              if (typeof renderQuickTabs === 'function') renderQuickTabs();
            }
          }
        } catch (_) {}
      });

      tabsBar.addEventListener('dragend', () => {
        dragAppId = '';
        tabsBar.querySelectorAll('.z-v87-dragging').forEach((el) => el.classList.remove('z-v87-dragging'));
        clearDropIndicators(tabsBar);
      });
    }
  }

  function clearDropIndicators(tabsBar) {
    tabsBar.querySelectorAll('.z-v87-drop-before, .z-v87-drop-after').forEach((el) => {
      el.classList.remove('z-v87-drop-before', 'z-v87-drop-after');
    });
  }

  /* [v87 툴팁 엔진 제거됨 - v50/v75 대체] */
function hideTooltip() {}
function bindTooltipEvents() {}

/* ---------- 워크스페이스 프리셋 (기본 3종 + 커스텀 저장/삭제) ---------- */
  function getDefaultPresets() {
    const ids = new Set(safeAppsList().map((a) => a.id));
    const defs = [
      { id: 'preset_logistics', name: '출고 · 물류 세트', appIds: ['coupang', 'balju', 'beurer'], builtin: true },
      { id: 'preset_analytics', name: '매출 · 마케팅 세트', appIds: ['report', 'ad', 'margin'], builtin: true },
      { id: 'preset_cs',        name: 'CS · 고객응대 세트', appIds: ['qna', 'beurer', 'coupang'], builtin: true }
    ];
    return defs.map((d) => ({ ...d, appIds: d.appIds.filter((id) => ids.size === 0 || ids.has(id)) }))
               .filter((d) => d.appIds.length > 0);
  }

  function loadCustomPresets() {
    try {
      const raw = localStorage.getItem(PRESET_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) { return []; }
  }

  function saveCustomPresets(list) {
    try { localStorage.setItem(PRESET_KEY, JSON.stringify(list)); } catch (_) {}
  }

  function getAllPresets() {
    return [...getDefaultPresets(), ...loadCustomPresets()];
  }

  function runPreset(preset) {
    if (!preset || !Array.isArray(preset.appIds) || preset.appIds.length === 0) return;
    closePresetPopover();
    const validIds = new Set(safeAppsList().map((a) => a.id));
    const list = preset.appIds.filter((id) => validIds.size === 0 || validIds.has(id));
    if (list.length === 0) return;

    list.forEach((appId, idx) => {
      setTimeout(() => {
        try { if (typeof openOrSwitchApp === 'function') openOrSwitchApp(appId, false); } catch (_) {}
      }, idx * 95);
    });
    setTimeout(() => {
      try {
        if (typeof openOrSwitchApp === 'function') openOrSwitchApp(list[0], false);
        if (typeof showToast === 'function') showToast(`'${preset.name}' (${list.length}개 앱)을 열었습니다.`);
      } catch (_) {}
    }, list.length * 95 + 60);
  }

  let presetPopEl = null;

  function ensurePresetPopover() {
    if (presetPopEl) return presetPopEl;
    presetPopEl = document.createElement('div');
    presetPopEl.id = 'z-v87-preset-popover';
    document.body.appendChild(presetPopEl);
    return presetPopEl;
  }

  function renderPresetPopover() {
    const pop = ensurePresetPopover();
    const apps = safeAppsList();
    const appMap = new Map(apps.map((a) => [a.id, a]));
    const presets = getAllPresets();
    const openCount = safeOpenTabs().length;

    const listHtml = presets.map((p) => {
      const names = p.appIds.map((id) => (appMap.get(id) && appMap.get(id).name) || id).join(' · ');
      const dots = p.appIds.map((id) => `<span style="background:${escHtml(getAppAccent(id))}"></span>`).join('');
      const delBtn = p.builtin ? '' : `<button type="button" class="z-preset-del" data-del-preset="${escHtml(p.id)}" title="프리셋 삭제">${SVG.x}</button>`;
      return `
        <div class="z-preset-item" data-run-preset="${escHtml(p.id)}">
          <div style="min-width:0;flex:1;">
            <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(p.name)}</div>
            <div style="font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(names)}</div>
            <div class="z-preset-dots">${dots}</div>
          </div>
          ${delBtn}
        </div>`;
    }).join('');

    pop.innerHTML = `
      <div class="z-preset-title">
        <span>워크스페이스 프리셋</span>
        <span style="font-size:10px;font-weight:500;color:#64748b;">원클릭 세트 실행</span>
      </div>
      <div>${listHtml}</div>
      <div class="z-preset-save-row">
        <input type="text" id="z-v87-preset-name" placeholder="${openCount > 0 ? `현재 열린 ${openCount}개 탭 세트 이름` : '앱을 먼저 열어주세요'}" ${openCount === 0 ? 'disabled' : ''} />
        <button type="button" id="z-v87-preset-save" ${openCount === 0 ? 'disabled style="opacity:0.45;cursor:not-allowed;"' : ''}>저장</button>
      </div>`;

    pop.querySelectorAll('[data-run-preset]').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-del-preset]')) return;
        const found = getAllPresets().find((p) => p.id === row.dataset.runPreset);
        if (found) runPreset(found);
      });
    });

    pop.querySelectorAll('[data-del-preset]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const next = loadCustomPresets().filter((p) => p.id !== btn.dataset.delPreset);
        saveCustomPresets(next);
        renderPresetPopover();
      });
    });

    const saveBtn = pop.querySelector('#z-v87-preset-save');
    const nameInp = pop.querySelector('#z-v87-preset-name');
    if (saveBtn && nameInp) {
      const doSave = () => {
        const currentIds = [...safeOpenTabs()];
        if (currentIds.length === 0) return;
        const name = (nameInp.value || '').trim() || `내 업무 세트 (${currentIds.length}개)`;
        const custom = loadCustomPresets();
        custom.push({ id: 'custom_' + Date.now(), name, appIds: currentIds, builtin: false });
        saveCustomPresets(custom);
        try { if (typeof showToast === 'function') showToast(`'${name}' 프리셋이 저장되었습니다.`); } catch (_) {}
        renderPresetPopover();
      };
      saveBtn.addEventListener('click', doSave);
      nameInp.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSave(); });
    }
  }

  function closePresetPopover() {
    if (presetPopEl) presetPopEl.classList.remove('open');
  }

  function togglePresetPopover(anchorBtn) {
    const pop = ensurePresetPopover();
    if (pop.classList.contains('open')) {
      closePresetPopover();
      return;
    }
    hideTooltip();
    renderPresetPopover();
    pop.classList.add('open');
    const rect = anchorBtn.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - 308, rect.right - 300));
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(rect.bottom + 8) + 'px';
  }

  /* [v87 커맨드 팔레트 제거됨 - v50 대체] */
function openCommandPalette() {}
function closeCommandPalette() {}

/* ---------- 통합 동기화 ---------- */
  let rafId = 0;
  let headerObserver = null;

  function syncAll() {
    if (isSyncing) return;
    isSyncing = true;
    try {
      const header = document.querySelector('header');
      if (!header) return;
      classifyHeaderButtons(header);
      arrangeHeaderControls(header);
      syncHeaderButtonsUi();
      enhanceQuickTabs();
    } finally {
      if (headerObserver) headerObserver.takeRecords();
      isSyncing = false;
    }
  }

  function scheduleSync() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      syncAll();
    });
  }

  function initV87() {
    syncAll();
    setTimeout(syncAll, 160);
    setTimeout(syncAll, 500);
    bindTooltipEvents();

    const header = document.querySelector('header');
    if (header) {
      /* 전체 닫기 2클릭 오클릭 방지 (캡처 단계에서 1차 클릭 가로채기) */
      header.addEventListener('click', (e) => {
        const allBtn = e.target && e.target.closest ? e.target.closest('[data-z-v87-role="close-all"]') : null;
        if (!allBtn) return;
        if (allBtn.getAttribute('data-z-v87-armed') !== '1') {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          armCloseAll();
        } else {
          disarmCloseAll();
        }
      }, true);

      if (typeof MutationObserver !== 'undefined') {
        headerObserver = new MutationObserver(() => {
          if (!isSyncing) scheduleSync();
        });
        headerObserver.observe(header, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ['class', 'style', 'data-z-v85-active', 'data-z-v85-sleeping']
        });
      }
    }

    /* 외부 클릭 시 프리셋 팝오버 / 전체닫기 확인 해제 */
    document.addEventListener('mousedown', (e) => {
      if (presetPopEl && presetPopEl.classList.contains('open')) {
        if (!presetPopEl.contains(e.target) && (!roles.preset || !roles.preset.contains(e.target))) {
          closePresetPopover();
        }
      }
      if (roles.closeAll && roles.closeAll.getAttribute('data-z-v87-armed') === '1') {
        if (!roles.closeAll.contains(e.target)) disarmCloseAll();
      }
    }, true);

    /* 테마/전체화면/앱 전환 시 즉시 동기화 */
    document.addEventListener('fullscreenchange', scheduleSync);
    document.addEventListener('click', () => setTimeout(syncAll, 60), true);

    /* Ctrl+K 단축키 (런처 본창 + 자식 iframe 전달 메시지 모두 지원) */
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
        e.preventDefault();
        if (cmdBackdrop && cmdBackdrop.classList.contains('open')) closeCommandPalette();
        else openCommandPalette();
      } else if (e.key === 'Escape') {
        closePresetPopover();
        closeCommandPalette();
        disarmCloseAll();
      }
    });

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg && msg.type === 'ZALNET_SHORTCUT' && msg.ctrlOrMeta && String(msg.key || '').toLowerCase() === 'k') {
        if (cmdBackdrop && cmdBackdrop.classList.contains('open')) closeCommandPalette();
        else openCommandPalette();
      }
    });

    /* 다크모드 클래스 변경 감시 */
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(scheduleSync).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'data-theme']
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initV87);
  else initV87();
})();
