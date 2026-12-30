async function saveSettings() {
      try {
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(launcherSettings));
      } catch (e) {}
      await saveLauncherConfig();
    }

    function applyTheme(mode) {
      const root = document.documentElement;
      let isDark = false;
      if (mode === 'dark') {
        isDark = true;
      } else if (mode === 'system') {
        isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
      root.classList.toggle('theme-dark', isDark);

      for(const key of ['system','dark','light']){
        document.getElementById('theme-btn-'+key).setAttribute('aria-pressed',String(key===mode));
      }

      updateQuickThemeButtonUI(isDark);
      broadcastThemeToRunningApps(isDark ? 'dark' : 'light');

      if (appsList.length) renderDashboardCards();
    }

    function updateQuickThemeButtonUI(isDark) {
      const btn = document.getElementById('btn-quick-theme');
      const iconEl = document.getElementById('quick-theme-icon');
      const labelEl = document.getElementById('quick-theme-label');
      if (iconEl) iconEl.innerText = isDark ? '☀' : '🌙';
      if (labelEl) labelEl.innerText = isDark ? '라이트' : '다크';
      if (btn) btn.title = isDark ? '라이트 모드로 전환 (실행 중인 모든 앱 동시 반영)' : '다크 모드로 전환 (실행 중인 모든 앱 동시 반영)';
    }

    async function toggleQuickLauncherTheme() {
      const nextTheme = isDarkThemeActive() ? 'light' : 'dark';
      await updateLauncherSetting('theme', nextTheme);
    }

    function getResolvedLauncherTheme() {
      return isDarkThemeActive() ? 'dark' : 'light';
    }

    function getThemePayloadForApp(appId, resolvedTheme) {
      const app = appsList.find(a => a.id === appId);
      const pal = getAppPalette(app);
      const theme = resolvedTheme || getResolvedLauncherTheme();
      return {
        type: 'ZALNET_THEME_SYNC',
        appId: appId || '',
        theme,
        launcherSetting: launcherSettings.theme || 'light',
        accent: pal.swatch,
        accentRgb: pal.rgb,
        accentTextLight: pal.lightText,
        accentTextDark: pal.darkText,
        iconBg: pal.iconBg
      };
    }

    function broadcastThemeToRunningApps(resolvedTheme) {
      const theme = resolvedTheme || getResolvedLauncherTheme();
      document.querySelectorAll('.app-frame').forEach((frame) => {
        if (!frame || !frame.contentWindow) return;
        const appId = String(frame.id || '').replace(/^frame-/, '');
        try {
          frame.contentWindow.postMessage(getThemePayloadForApp(appId, theme), '*');
        } catch (_) {}
      });
    }

    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (launcherSettings.theme === 'system') applyTheme('system');
      });
    }

    function applySandboxBadge() {
      const badge = document.getElementById('sandbox-header-badge');
      if (badge) {
        badge.classList.toggle('hidden', !launcherSettings.sandboxMode);
      }
    }

    async function updateLauncherSetting(key, value) {
      launcherSettings[key] = value;
      await saveSettings();

      if (key === 'theme') {
        applyTheme(value);
        showToast(({light:'라이트',dark:'다크',system:'시스템 설정'})[value]+' 테마를 적용했습니다.');
      } else if (key === 'updateMode') {
        updateUpdateModePill();
        renderDashboardCards();
        showToast(value === 'auto' ? '자동 업데이트 모드로 전환되었습니다.' : '수동 업데이트 모드로 전환되었습니다.');
      } else if (key === 'notifyUpdates') {
        renderDashboardCards();
      } else if (key === 'sharedExcelEnabled') {
        refreshSharedExcelBanner();
        renderSharedExcelSettingsUI();
        showToast(value ? '공용 엑셀 원본 공유 기능이 활성화되었습니다.' : '공용 엑셀 원본 공유 기능이 비활성화되었습니다.');
      } else if (key === 'fastCacheLaunch') {
        showToast(value ? '스마트 업데이트(캐시 선실행 + 변경 시만 갱신)를 켰습니다.' : '스마트 업데이트 선실행을 껐습니다.');
      } else if (key === 'restoreLastTabs') {
        showToast(value ? '다음 실행부터 마지막 열린 탭을 자동 복원합니다.' : '마지막 열린 탭 자동 복원을 해제했습니다.');
      } else if (key === 'promptSavePath') {
        showToast(value ? '저장 시 매번 경로 선택 창을 띄웁니다.' : '지정된 다운로드 폴더에 즉시 자동 저장합니다.');
      } else if (key === 'autoSleepInactive') {
        startAutoSleepWatcher();
        showToast(value ? '30분 미사용 비활성 탭 자동 절전이 켜졌습니다.' : '비활성 탭 자동 절전이 해제되었습니다.');
      } else if (key === 'sandboxMode') {
        applySandboxBadge();
        for (const k of Object.keys(sandboxCache)) delete sandboxCache[k];
        for (const k of Object.keys(sandboxIdbCache)) delete sandboxIdbCache[k];
        if (value) {
          for (const app of appsList) {
            await preloadAppStorage(app.id);
          }
        }
        await renderDashboard();
        const runningNotice = runningAppIds.size > 0
          ? '\n(이미 실행 중인 앱은 새로고침 시 변경된 모드가 적용됩니다.)'
          : '';
        showToast(
          value
            ? `샌드박스 테스트 모드가 켜졌습니다. 실제 데이터와 IndexedDB는 변경되지 않습니다.${runningNotice}`
            : `샌드박스 모드가 해제되었습니다. 실제 데이터 저장이 재개됩니다.${runningNotice}`
        );
      }
    }

    function updateUpdateModePill() {
      const pill = document.getElementById('update-mode-pill');
      if (pill) {
        pill.innerText = launcherSettings.updateMode === 'manual' ? 'UPDATE: MANUAL' : 'UPDATE: AUTOMATIC';
      }
    }

    /* =========================================================================
       4. 네이티브 트레이 최소화 & 윈도우 자동 실행
       ========================================================================= */
    async function syncTraySettingToRust(enabled) {
      if (!isTauriEnv()) return false;
      try {
        await getTauri().core.invoke('set_keep_in_tray', { enabled: !!enabled });
        return true;
      } catch (e) {
        return false;
      }
    }

    async function toggleKeepInTraySetting(checked) {
      launcherSettings.keepInTray = !!checked;
      await saveSettings();
      const ok = await syncTraySettingToRust(checked);
      if (ok) {
        showToast(checked ? '창 닫기 시 트레이 아이콘으로 최소화됩니다.' : '창 닫기 시 프로그램이 완전히 종료됩니다.');
      } else {
        showToast('설정이 저장되었습니다. (트레이 기능은 EXE 환경에서 작동합니다.)');
      }
    }

    async function refreshAutostartStateFromNative() {
      const tauri = getTauri();
      if (tauri && tauri.autostart && typeof tauri.autostart.isEnabled === 'function') {
        try {
          const enabled = await tauri.autostart.isEnabled();
          launcherSettings.autostart = !!enabled;
          const cb = document.getElementById('setting-autostart');
          if (cb) cb.checked = launcherSettings.autostart;
        } catch (e) {}
      }
    }

    async function toggleAutostartSetting(checked) {
      const tauri = getTauri();
      if (!tauri || !tauri.autostart) {
        launcherSettings.autostart = !!checked;
        await saveSettings();
        showToast('설정이 저장되었습니다. (윈도우 자동 실행은 EXE 환경에서 작동합니다.)');
        return;
      }

      try {
        if (checked) {
          await tauri.autostart.enable();
        } else {
          await tauri.autostart.disable();
        }
        const actual = await tauri.autostart.isEnabled();
        launcherSettings.autostart = !!actual;
        const cb = document.getElementById('setting-autostart');
        if (cb) cb.checked = launcherSettings.autostart;
        await saveSettings();
        showToast(
          launcherSettings.autostart
            ? '윈도우 로그인 시 ZALNET Suite 자동 실행이 등록되었습니다.'
            : '윈도우 시작 시 자동 실행이 해제되었습니다.'
        );
      } catch (e) {
        showToast(`자동 실행 설정 오류: ${e}`, 'error');
        const cb = document.getElementById('setting-autostart');
        if (cb) cb.checked = !checked;
      }
    }

    /* =========================================================================
       5. 데이터 저장 폴더 · 다운로드 폴더 · HTML 캐시 파일 저장소
       ========================================================================= */
    async function getDefaultDataDir() {
      if (!isTauriEnv()) return 'Browser LocalStorage (Web Preview Mode)';
      if (resolvedDefaultDataDirCache) return resolvedDefaultDataDirCache;
      const tauri = getTauri();

      try {
        let localBase = await tauri.path.appLocalDataDir();
        localBase = localBase.replace(/^\\\\\?\\/, '');
        const localDataDir = await tauri.path.join(localBase, 'data');
        resolvedDefaultDataDirCache = localDataDir;
        return localDataDir;
      } catch (_) {}

      try {
        let base = await tauri.path.resourceDir();
        base = base.replace(/^\\\\\?\\/, '');
        const resDataDir = await tauri.path.join(base, 'data');
        resolvedDefaultDataDirCache = resDataDir;
        return resDataDir;
      } catch (_) {}

      return 'Browser LocalStorage (Fallback)';
    }

    async function getDataDir() {
      if (!isTauriEnv()) return 'Browser LocalStorage (Web Preview Mode)';
      const customDir = (window.localStorage.getItem(CUSTOM_DIR_KEY) || '').trim();
      const targetDir = customDir || (await getDefaultDataDir());
      if (targetDir.startsWith('Browser LocalStorage')) return targetDir;
      try {
        await getTauri().core.invoke('open_folder_silent_ensure', { path: targetDir });
      } catch (e) {
        if (getTauri().fs && getTauri().fs.mkdir) {
          try { await getTauri().fs.mkdir(targetDir, { recursive: true }); } catch (_) {}
        }
      }
      return targetDir;
    }

    async function getDefaultDownloadDir() {
      if (!isTauriEnv()) return 'Browser Default Downloads (Web Preview Mode)';
      const tauri = getTauri();
      try {
        if (tauri.path && typeof tauri.path.downloadDir === 'function') {
          const dl = await tauri.path.downloadDir();
          return dl.replace(/^\\\\\?\\/, '');
        }
      } catch (e) {}
      return await getDataDir();
    }

    async function getDownloadDir() {
      if (!isTauriEnv()) return 'Browser Default Downloads (Web Preview Mode)';
      const customDlDir = (window.localStorage.getItem(CUSTOM_DOWNLOAD_DIR_KEY) || '').trim();
      const targetDir = customDlDir || (await getDefaultDownloadDir());
      if (targetDir.startsWith('Browser Default Downloads')) return targetDir;
      try {
        await getTauri().core.invoke('open_folder_silent_ensure', { path: targetDir });
      } catch (e) {
        if (getTauri().fs && getTauri().fs.mkdir) {
          try { await getTauri().fs.mkdir(targetDir, { recursive: true }); } catch (_) {}
        }
      }
      return targetDir;
    }

    async function openDownloadFolder() {
      const downloadDir = await getDownloadDir();
      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          await tauri.core.invoke('open_folder', { path: downloadDir });
          showToast('다운로드 폴더를 열었습니다.');
          return;
        } catch (e) {
          showToast(`다운로드 폴더 열기 오류: ${e}`, 'error');
          return;
        }
      }
      showToast('현재 웹 프리뷰 모드입니다. EXE 설치 시 지정된 다운로드 폴더가 열립니다.');
    }

    
const restoreKeyControl=(()=>{
 const mod=document.getElementById('restore-mod'), key=document.getElementById('restore-key');
 const help=document.getElementById('restore-key-note'),normal=help.textContent;
 const apply=document.getElementById('restore-apply');
 let saved='',busy=false,retry=false;
 for(let n=1;n<=11;n++)key.add(new Option('F'+n,'F'+n));
 function display(message){
   retry=!!message && !saved;
   const parts=saved.split('+');
   key.value=parts.pop();
   mod.value=parts.join('+');
   key.disabled=false;
   mod.disabled=false; apply.disabled=!retry;
   help.textContent=message||normal;
 }
 async function refresh(){
   if(busy)return;
   busy=apply.disabled=mod.disabled=key.disabled=true;
   try{
     const [value,warning]=await getTauri().core.invoke('restore_shortcut',{shortcut:null});
     saved=value;
     display(warning);
   }catch{
     help.textContent='Windows용 잘넷데스크 0.1.33 이상에서 지원합니다.';
   }finally{busy=false}
 }
 async function update(){
   if(busy)return;
   const value=key.value?[mod.value,key.value].filter(Boolean).join('+'):'';
   busy=apply.disabled=key.disabled=mod.disabled=true;
   try{
     [saved]=await getTauri().core.invoke('restore_shortcut',{shortcut:value});
     display();
     showToast(saved?saved+' 단축키를 설정했습니다.':'창 열기 단축키를 해제했습니다.','success');
   }catch(error){
     const message=String(error)+(value==='F7'?' Ctrl+F7 또는 Alt+F7을 시도해 보세요.':'');
     display(message);
     showToast(message,'error');
   }finally{busy=false}
 }
 key.onchange=mod.onchange=()=>{
   apply.disabled=key.value?[mod.value,key.value].filter(Boolean).join('+')===saved:!saved&&!retry;
   help.textContent=apply.disabled?normal:'적용을 누르면 단축키가 변경됩니다.';
 };
 apply.onclick=update;
 return {refresh};
})();
