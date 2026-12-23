function showToast(message,type){
 const raw=String(message??'').trim()
 if(!raw||!document.body)return
 const kind=({danger:'error',error:'error',warn:'warning',warning:'warning',success:'success'})[type]||
 (/^(❌|🚫)|실패|오류|하지 못했/.test(raw)?'error':/^⚠|없습니다|해 주세요|해주세요/.test(raw)?'warning':/^✅|완료|되었습니다|했습니다|복사됨/.test(raw)?'success':'info')
 const msg=raw.replace(/^(?:✅|❌|⚠|ℹ|🚫|✔|📋|📂|💾|🎉|⏳|🔄|📥|📤|📝|📁|❗)\uFE0F?\s*/u,'')||raw
 let host=document.getElementById('zd-notices')
 if(!host?.shadowRoot){
  host?.remove()
  host=document.createElement('div')
  host.id='zd-notices'
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>
   :host{all:initial!important;position:fixed!important;inset:auto 0 var(--notice-bottom,20px)!important;margin:auto!important;width:min(460px,calc(100vw - 32px))!important;height:auto!important;overflow:visible!important;pointer-events:none!important;z-index:2147483647!important;display:grid!important;gap:8px!important;justify-items:center!important;font:600 14px/1.5 Pretendard,"Malgun Gothic",sans-serif!important}
   .note{display:flex;align-items:center;gap:10px;box-sizing:border-box;max-width:100%;min-width:0;padding:11px 18px 11px 12px;border-radius:23px;background:linear-gradient(145deg,#fffffff2,#eff7ffce);border:1px solid #ffffffef;box-shadow:inset 0 1px 1px #fff9,0 6px 22px #122b5326,0 1px 4px #162f5715;backdrop-filter:blur(22px) saturate(155%);color:#172941;--tone:#245fcc;animation:appear .23s cubic-bezier(.2,.8,.25,1) both}
   .success{--tone:#07805d}.warning{--tone:#aa5900}.error{--tone:#c82d49}
   :host([data-night]) .note{background:linear-gradient(145deg,#273b55ef,#111e32df);border-color:#dceaff45;box-shadow:inset 0 1px 1px #fff2,0 6px 24px #0004;color:#f5faff;--tone:#8ebaff}
   :host([data-night]) .success{--tone:#63e3b4}:host([data-night]) .warning{--tone:#ffcd76}:host([data-night]) .error{--tone:#ff95a6}
   svg{flex:none;width:18px;height:18px;padding:4px;color:var(--tone);background:color-mix(in srgb,currentColor 12%,transparent);border-radius:50%}
   span{min-width:0;overflow-wrap:anywhere;word-break:keep-all;white-space:pre-line;max-height:22vh;overflow:auto;pointer-events:auto;user-select:text}
   .out{animation:appear .16s ease-in reverse both}
   @keyframes appear{from{opacity:0;transform:translateY(8px) scale(.97)}to{opacity:1;transform:none}}
   @media(prefers-reduced-motion:reduce){.note{animation:none}}
  </style>`
  document.body.append(host)
  const place=()=>{
   const html=document.documentElement,bar=document.getElementById('zalnet-utility-footer')
   const h=bar?.offsetHeight?Math.max(0,innerHeight-bar.getBoundingClientRect().top):parseFloat(getComputedStyle(html).paddingBottom)||0
   host.style.setProperty('--notice-bottom',h+20+'px')
   host.toggleAttribute('data-night',!!document.querySelector('html:is(.theme-dark,.dark,.zalnet-dark,[data-theme="dark"]),body:is(.theme-dark,.dark,.zalnet-dark,[data-theme="dark"])'))
  }
  const ro=new ResizeObserver(place),mo=new MutationObserver(place)
  ro.observe(document.documentElement)
  const footer=document.getElementById('zalnet-utility-footer')
  if(footer)ro.observe(footer)
  for(const el of [document.documentElement,document.body])mo.observe(el,{attributes:true,attributeFilter:['class','data-theme']})
  window.addEventListener('resize',place)
  host.dispose=()=>{ro.disconnect();mo.disconnect();window.removeEventListener('resize',place);host.remove()}
  place()
 }
 const root=host.shadowRoot
 if(host.showPopover){
  host.popover='manual'
  if(host.matches(':popover-open'))host.hidePopover()
  host.showPopover()
 }
 const note=document.createElement('div')
 note.className='note '+kind
 note.setAttribute('role',kind==='error'?'alert':'status')
 const path={success:'M5 12l5 5L20 7',warning:'M12 7v6m0 4v.1',info:'M12 11v6m0-10v.1',error:'M7 7l10 10M7 17 17 7'}[kind]
 note.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg><span></span>`
 note.lastChild.textContent=msg
 for(const old of root.querySelectorAll('.note'))if(old.textContent===msg)old.remove()
 root.append(note)
 while(root.childElementCount>4||root.childElementCount>2&&host.offsetHeight>innerHeight*.55)root.children[1].remove()
 let timer
 const start=()=>{timer=setTimeout(()=>{
   note.classList.add('out')
   setTimeout(()=>{note.remove();if(!root.querySelector('.note'))host.dispose()},170)
 },Math.min(12000,Math.max(kind==='error'?5000:3200,msg.length*75)))}
 note.onmouseenter=()=>clearTimeout(timer)
 note.onmouseleave=start
 start()
}
/* 커스텀 확인 대화상자 */
    function showConfirm(title, message) {
      return new Promise((resolve) => {
        const modal = document.getElementById('confirm-modal');
        document.getElementById('confirm-title').innerText = title;
        document.getElementById('confirm-message').innerText = message;
        modal.classList.remove('hidden');
        modal.classList.add('flex');

        const okBtn = document.getElementById('confirm-ok-btn');
        const cancelBtn = document.getElementById('confirm-cancel-btn');

        const cleanup = (result) => {
          modal.classList.add('hidden');
          modal.classList.remove('flex');
          okBtn.onclick = null;
          cancelBtn.onclick = null;
          resolve(result);
        };

        okBtn.onclick = () => cleanup(true);
        cancelBtn.onclick = () => cleanup(false);
      });
    }

    function getTauri() {
      return window.__TAURI__ || null;
    }

    function isTauriEnv() {
      const t = getTauri();
      return !!(t && t.core && t.core.invoke && t.path);
    }

    /* 타임아웃 적용 fetch 헬퍼 */
    async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await fetch(url, { ...options, signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
    }

    async function openExternalUrl(url) {
      const cleanUrl = (url || '').trim();
      if (!cleanUrl) return;
      if (isTauriEnv()) {
        try {
          await getTauri().core.invoke('open_external_url', { url: cleanUrl });
          return;
        } catch (e) {
          console.warn('open_external_url fallback:', e);
        }
      }
      window.open(cleanUrl, '_blank', 'noopener,noreferrer');
    }

    function formatNowTimeHMS() {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');
      return `${hh}:${mm}:${ss}`;
    }

    function getTodayDateString() {
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }

    function updateAutoBackupStatusUI(timeLabel) {
      if (timeLabel) {
        lastAutoBackupLabel = timeLabel;
        try {
          window.localStorage.setItem(LAST_AUTO_BACKUP_TIME_KEY, JSON.stringify({
            date: getTodayDateString(),
            time: timeLabel
          }));
        } catch (e) {}
      } else if (!lastAutoBackupLabel) {
        try {
          const raw = window.localStorage.getItem(LAST_AUTO_BACKUP_TIME_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.date === getTodayDateString() && parsed.time) {
              lastAutoBackupLabel = parsed.time;
            }
          }
        } catch (e) {}
      }

      const displayText = lastAutoBackupLabel
        ? `AUTO BACKUP: ${lastAutoBackupLabel}`
        : 'AUTO BACKUP: READY';

      const dashEl = document.getElementById('auto-backup-status');
      if (dashEl) dashEl.innerText = displayText;

      const modalEl = document.getElementById('modal-auto-backup-status');
      if (modalEl) modalEl.innerText = displayText;
    }

    function getExplicitlyResetApps() {
      try {
        const raw = window.localStorage.getItem(EXPLICITLY_RESET_APPS_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr : []);
      } catch (e) {
        return new Set();
      }
    }

    function markAppExplicitlyReset(appId, isReset) {
      try {
        const set = getExplicitlyResetApps();
        if (isReset) set.add(appId);
        else set.delete(appId);
        window.localStorage.setItem(EXPLICITLY_RESET_APPS_KEY, JSON.stringify(Array.from(set)));
      } catch (e) {}
    }

    /* =========================================================================
       3. 런처 설정 및 테마 관리
       ========================================================================= */
    function loadSettingsSync() {
      try {
        const raw = window.localStorage.getItem(SETTINGS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          launcherSettings = {
            ...DEFAULT_SETTINGS,
            ...parsed,
            sharedExcelEnabled: parsed.sharedExcelEnabled !== false,
            sharedExcelInputMappings: (parsed.sharedExcelInputMappings && typeof parsed.sharedExcelInputMappings === 'object')
              ? parsed.sharedExcelInputMappings
              : {},
            sharedExcelTargetMappings: (parsed.sharedExcelTargetMappings && typeof parsed.sharedExcelTargetMappings === 'object')
              ? parsed.sharedExcelTargetMappings
              : {},
            fastCacheLaunch: parsed.fastCacheLaunch !== false,
            promptSavePath: parsed.promptSavePath !== false,
            restoreLastTabs: !!parsed.restoreLastTabs,
            autoSleepInactive: !!parsed.autoSleepInactive,
            autoSleepMinutes: Number(parsed.autoSleepMinutes) || 30,
            sharedExcelExcludeKeywords: Array.isArray(parsed.sharedExcelExcludeKeywords) ? parsed.sharedExcelExcludeKeywords : [],
            lastSessionTabs: Array.isArray(parsed.lastSessionTabs) ? parsed.lastSessionTabs : [],
            lastActiveViewId: parsed.lastActiveViewId || 'dashboard',
            quickLinks: Array.isArray(parsed.quickLinks)
              ? parsed.quickLinks
              : JSON.parse(JSON.stringify(DEFAULT_QUICK_LINKS))
          };
        }
      } catch (e) {}
      applyTheme(launcherSettings.theme);
      applySandboxBadge();
      applyViewModeUI(launcherSettings.viewMode || 'grid');
      updateAutoBackupStatusUI();
    }

    