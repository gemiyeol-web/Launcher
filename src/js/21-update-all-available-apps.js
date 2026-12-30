async function updateAllAvailableApps() {
      const targetIds = Object.keys(appUpdateAvailable).filter(id => !!appUpdateAvailable[id]);
      if (targetIds.length === 0) return syncAllMetadataFromGitHub(true);

      const batchBtn = document.getElementById('btn-update-all');
      if (batchBtn) batchBtn.disabled = true;

      showToast(`${targetIds.length}개 프로그램의 최신 버전을 일괄 업데이트하는 중...`);
      let successCount = 0;
      let closedCount = 0;

      const runningTargets = targetIds.filter(id => runningAppIds.has(id));
      if (runningTargets.length > 0) {
        try {
          await createPreUpdateBackup('batch', runningTargets);
        } catch (error) {
          if (batchBtn) batchBtn.disabled = false;
          showToast('업데이트 전 백업에 실패했습니다. ' + error.message, 'error');
          return;
        }
      }

      for (const appId of targetIds) {
        if (updatingAppLocks.has(appId)) continue;
        updatingAppLocks.add(appId);
        const app = appsList.find(a => a.id === appId);
        if (!app) {
          updatingAppLocks.delete(appId);
          continue;
        }
        try {
          const rawUrl = toRawGitHubUrl(app.rawUrl);
          const ready = appUpdateAvailable[app.id];
          if (!ready || ready.rawUrl !== rawUrl) continue;
          const html = ready.cachedHtml;

          if (runningAppIds.has(app.id)) {
            await closeRunningAppSilently(app.id);
            closedCount++;
          }

          await writeAppHtmlCache(app.id, html);
          precacheAppVendorAssets(html);
          if (!app.versionManual) {
            const detectedVer = detectVersionFromHtml(html, rawUrl);
            if (detectedVer) app.version = detectedVer;
          }
          app.lastUpdated = getTodayDateString();
          delete appUpdateAvailable[app.id];
          successCount++;
        } catch (e) {
        } finally {
          updatingAppLocks.delete(appId);
        }
      }

      if (batchBtn) batchBtn.disabled = false;
      await saveLauncherConfig();
      updateHeaderViewControls();
      renderQuickTabs();
      await renderDashboard();

      if (successCount > 0) {
        if (closedCount > 0) {
          showToast(`${successCount}개 업데이트 완료 (실행 중이던 ${closedCount}개 앱은 자동 백업 후 종료됨)`);
        } else {
          showToast(`${successCount}개 프로그램의 업데이트가 완료되었습니다.`);
        }
      } else {
        showToast('업데이트 중 오류가 발생했습니다.', 'error');
      }
    }

    /* =========================================================================
       10. 뷰 전환 (대시보드 / 설정 / 앱 워크스페이스)
       ========================================================================= */
    function updateHeaderViewControls() {
      const isAppView = activeViewId !== 'dashboard' && activeViewId !== 'settings';
      const showCloseAll = openTabOrder.length >= 2;
      const inactiveRunningCount = Array.from(runningAppIds).filter(id => id !== activeViewId).length;
      const reloadBtn = document.getElementById('btn-reload-current-app');
      const closeBtn = document.getElementById('btn-close-current-app');
      const sleepBtn = document.getElementById('btn-sleep-inactive-apps');
      const closeAllBtn = document.getElementById('btn-close-all-apps');
      const headerCountEl = document.getElementById('header-running-count');
      const settingsBtn = document.getElementById('btn-nav-settings');

      if (reloadBtn) {
        reloadBtn.classList.toggle('hidden', !isAppView);
        reloadBtn.classList.toggle('flex', isAppView);
      }
      if (closeBtn) {
        closeBtn.classList.toggle('hidden', !isAppView);
        closeBtn.classList.toggle('flex', isAppView);
      }
      if (sleepBtn) {
        sleepBtn.classList.toggle('hidden', inactiveRunningCount === 0);
        sleepBtn.classList.toggle('flex', inactiveRunningCount > 0);
      }
      if (closeAllBtn) {
        closeAllBtn.classList.toggle('hidden', !showCloseAll);
        closeAllBtn.classList.toggle('flex', showCloseAll);
      }
      if (headerCountEl) {
        headerCountEl.innerText = openTabOrder.length;
      }
      if (settingsBtn) {

          settingsBtn.className = 'h-[30px] px-2.5 bg-surface border border-line text-ink text-xs hover:bg-subtle transition-colors flex items-center gap-1.5 rounded';

      }
    }

    function showDashboard() {
      activeViewId = 'dashboard';
      document.getElementById('dashboard-view').classList.remove('hidden');

      document.querySelectorAll('.app-frame').forEach(f => f.classList.remove('active'));
      updateHeaderViewControls();
      refreshSharedExcelBanner();
      refreshAppUpdateReadyBanner();
      renderQuickTabs();
      renderDashboard();
    }

const prefRoot=document.getElementById('settings-view');
const prefNav=[...prefRoot.querySelectorAll('[data-pref]')];
const prefPanel=key=>document.getElementById('pref-'+key);
const prefState={page:'',focus:null,dock:false,dirty:false};
const prefSubModal=()=>['confirm-modal','excel-target-modal','backup-modal','edit-modal'].map(id=>document.getElementById(id)).find(el=>el&&!el.classList.contains('hidden'));
const isDockPage=key=>key==='company'||key==='links';

function showSettingsView(page='general'){
  if(prefRoot.classList.contains('hidden')){
    prefState.focus=document.activeElement;
    prefRoot.classList.remove('hidden');
    prefRoot.querySelectorAll('details').forEach(el=>el.open=false);
    document.documentElement.classList.add('z-v69-settings-open');
    document.getElementById('btn-nav-settings').setAttribute('aria-expanded','true');
    syncSettingsViewData();
  }
  selectSettingsPage(page);
  prefRoot.querySelector('[aria-current]').focus({preventScroll:true});
}
function selectSettingsPage(page){
  const btn=prefNav.find(b=>b.dataset.pref===page);
  if(!btn||prefState.page===page)return;
  const prev=prefState.page;
  prefState.page=page;
  prefNav.forEach(b=>{
    const active=b===btn;
    if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
    prefPanel(b.dataset.pref).hidden=!active;
  });
  const lens=prefPanel('lens');
  if(prev&&lens.offsetWidth&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    lens.style.transition='transform .42s cubic-bezier(.22,1.12,.36,1)';
    lens.classList.remove('moving');
    void lens.offsetWidth;
    lens.classList.add('moving');
  }else lens.style.transition='none';
  lens.style.transform='translateY('+btn.offsetTop+'px)';
  btn.scrollIntoView({block:'nearest',inline:'nearest'});
  prefPanel('title').textContent=btn.textContent;
  prefRoot.querySelector('.pref-scroll').scrollTop=0;
  prefPanel('save').hidden=!isDockPage(page);
  prefPanel('hint').textContent=isDockPage(page)?'바로가기와 회사 정보를 함께 저장합니다.':page==='excel'?'제외 키워드는 입력 후 저장하세요.':page==='storage'?'':page==='general'?'단축키는 적용을 누르면 저장됩니다.':'변경 사항은 바로 적용됩니다.';
  if(page==='wallpaper')window.openWallpaperGallery();
  if(page==='storage')renderStorageCleanerUI();
  if(page==='files'){refreshSettingsPaths();updateAutoBackupStatusUI()}
  if(page==='excel')renderSharedExcelSettingsUI();
  if(isDockPage(page)&&!prefState.dock){
    window.renderSettingsDockManager();
    prefState.dock=true;
  }
}
async function refreshSettingsPaths(){
  const [data,download]=await Promise.all([getDataDir(),getDownloadDir()]);
  document.getElementById('settings-data-path').textContent=isTauriEnv()?data:'이 브라우저에 저장됨';
  document.getElementById('settings-download-path').textContent=isTauriEnv()?download:'브라우저 기본 다운로드 폴더';
}
async function closeSettingsModal(){
  if(!prefState.page||prefSubModal())return;
  if(prefState.dirty&&!await showConfirm('저장하지 않은 변경 사항','바로가기와 회사 정보 변경 사항을 저장하지 않고 닫을까요?'))return;
  prefRoot.classList.add('hidden');
  document.documentElement.classList.remove('z-v69-settings-open');
  document.getElementById('btn-nav-settings').setAttribute('aria-expanded','false');
  prefState.page='';prefState.dock=false;prefState.dirty=false;
  prefState.focus?.focus({preventScroll:true});
  prefState.focus=null;
}
prefRoot.addEventListener('click',event=>{
  if(event.target===prefRoot){closeSettingsModal();return}
  const nav=event.target.closest('[data-pref]');
  if(nav)selectSettingsPage(nav.dataset.pref);
  if(isDockPage(prefState.page)&&event.target.closest('.pref-editor button:last-child,.pref-line button'))prefState.dirty=true;
},true);
prefRoot.addEventListener('input',event=>{
  if(event.target.closest('.pref-editor'))prefState.dirty=true;
});
const prefSize=matchMedia('(max-width:720px)');
prefSize.addEventListener('change',()=>{
  const btn=prefRoot.querySelector('[aria-current]');
  if(!btn||!prefState.page)return;
  const lens=prefPanel('lens');
  lens.style.transition='none';
  lens.style.transform='translateY('+btn.offsetTop+'px)';
  btn.scrollIntoView({block:'nearest',inline:'nearest'});
});
document.addEventListener('keydown',e=>{
  if(!prefState.page)return;
  const child=prefSubModal();
  if(e.key==='Escape'){
    e.preventDefault();e.stopPropagation();
    if(child)closeModal(child.id);else closeSettingsModal();
    return;
  }
  if((e.ctrlKey||e.metaKey)&&/^(?:[0-9]|k)$/i.test(e.key)){e.preventDefault();e.stopPropagation();return}
  if(child)return;
  if(e.key==='Tab'){
    const focusable=[...prefRoot.querySelectorAll('input,button,select,summary')].filter(el=>el.getClientRects().length&&!el.disabled&&el.tabIndex>=0);
    const last=focusable.at(-1),first=focusable[0];
    if(!prefRoot.contains(e.target)||e.target===(e.shiftKey?first:last)){e.preventDefault();(e.shiftKey?last:first)?.focus()}
    return;
  }
  const i=prefNav.indexOf(e.target);
  if(i===-1)return;
  const delta={ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(!delta)return;
  e.preventDefault();
  const next=prefNav[(i+delta+prefNav.length)%prefNav.length];
  selectSettingsPage(next.dataset.pref);
  next.focus({preventScroll:true});
},true);
    async function syncSettingsViewData() {
      if(!prefState.page||prefState.page==='general')restoreKeyControl.refresh();
      if(prefState.page==='files')await refreshSettingsPaths();
      const modeSel = document.getElementById('setting-update-mode');
      if (modeSel) modeSel.value = launcherSettings.updateMode || 'auto';

      const notifyCb = document.getElementById('setting-notify-update');
      if (notifyCb) notifyCb.checked = launcherSettings.notifyUpdates !== false;

      const sandboxCb = document.getElementById('setting-sandbox-mode');
      if (sandboxCb) sandboxCb.checked = !!launcherSettings.sandboxMode;

      const sharedExcelCb = document.getElementById('setting-shared-excel-enabled');
      if (sharedExcelCb) sharedExcelCb.checked = launcherSettings.sharedExcelEnabled !== false;

      const trayCb = document.getElementById('setting-keep-tray');
      if (trayCb) trayCb.checked = launcherSettings.keepInTray !== false;

      const autoCb = document.getElementById('setting-autostart');
      if (autoCb) autoCb.checked = !!launcherSettings.autostart;

      const status=document.getElementById('native-status-note');
      status.hidden=isTauriEnv();
      status.textContent='자동 실행과 트레이 최소화는 Windows 앱에서 사용할 수 있습니다.';

      const fastCb = document.getElementById('setting-fast-cache-launch');
      if (fastCb) fastCb.checked = launcherSettings.fastCacheLaunch !== false;

      const restoreCb = document.getElementById('setting-restore-tabs');
      if (restoreCb) restoreCb.checked = !!launcherSettings.restoreLastTabs;

      const sleepCb = document.getElementById('setting-auto-sleep');
      if (sleepCb) sleepCb.checked = !!launcherSettings.autoSleepInactive;

      const promptSaveCb = document.getElementById('setting-prompt-save-path');
      if (promptSaveCb) promptSaveCb.checked = launcherSettings.promptSavePath !== false;

      const exclInput = document.getElementById('setting-shared-excel-excludes');
      if (exclInput) exclInput.value = (launcherSettings.sharedExcelExcludeKeywords || []).join(', ');


    }



    /* =========================================================================
       12. 앱 실행 · 오프라인 캐시 폴백 · 백그라운드 전환
       ========================================================================= */
    