{{shared:toast.js}}
// Only offer actions for an actual, completed desktop save.
function showSavedDownload(path,appId){
 if(typeof path!=='string'||!path||!isTauriEnv())return
 const name=path.split(/[\\/]/).pop()
 const run=command=>async()=>{
  try{
   await getTauri().core.invoke(command,{path})
   return true
  }catch(err){
   console.warn(command,err)
   showToast(command==='hub_open_folder'?'파일 위치를 확인할 수 없습니다.':'파일을 열 수 없습니다. 파일 위치와 기본 앱을 확인해 주세요.','error')
   return false
  }
 }
 const actions=[{label:'폴더에서 보기',run:run('hub_open_folder')}]
 if(/\.(xlsx?|xlsm|xlsb|csv|tsv|pptx?|docx?|pdf|txt|json|html?|zip|png|jpe?g|webp|gif|svg|bmp|xml|ods|rtf|md)$/i.test(name)){
  actions.push({label:'열기',style:'primary',run:run('hub_open_path')})
 }
 const compact=appId==='beurer' && /\.xlsx?$/i.test(name)
 showToast('파일 다운로드됨','success',{key:path,detail:name,actions,compact,durationMs:compact?3500:8500})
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
      } else {
        lastAutoBackupLabel='';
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
      const status=launcherSettings.sandboxMode?'테스트 모드 · 자동 백업 중지':lastAutoBackupLabel?'오늘 '+lastAutoBackupLabel+' 갱신':'오늘 백업 대기 중';
      if (modalEl) modalEl.textContent=status;
      const summary=document.getElementById('pref-backup-time');
      if(summary)summary.textContent=status;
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

    