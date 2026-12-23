async function bootZalnetSuite() {
      if (isSuiteBooted) return;
      isSuiteBooted = true;

      const headerVerEl = document.getElementById('header-launcher-version');
      if (headerVerEl) headerVerEl.innerText = LAUNCHER_VERSION;

      initOfflineNetworkMonitor();
      loadAppSizeTracker();
      loadSettingsSync();
      loadLauncherConfigSync();
      renderQuickTabs();
      renderDashboardCards();
      startAutoSleepWatcher();

      try {
        await loadLauncherConfig();
        await loadSharedExcelMeta();
        await refreshExistingDiskIdbList();
        for (const app of appsList) {
          await preloadAppStorage(app.id);
        }

        if (isTauriEnv()) {
          const currentDataDir = await getDataDir();
          const hasAnyAppData = appsList.some(app => {
            if (isBackupExcludedApp(app.id)) return false;
            return Object.keys(storageCache[app.id] || {}).length > 0 || existingDiskIdbAppIds.has(app.id);
          });
          if (!hasAnyAppData) {
            const restoredFile = await loadLatestBackupFromDirIfNeeded(currentDataDir, false);
            if (restoredFile) {
              showToast(`기존 백업(${restoredFile})에서 데이터를 자동 복구했습니다.`);
            }
          }
        }

        await syncTraySettingToRust(launcherSettings.keepInTray !== false);
        await refreshAutostartStateFromNative();
        installMissingApps().catch(console.warn);
        window.addEventListener("online",()=>installMissingApps().catch(console.warn));
        renderQuickTabs();
        renderDashboardCards();

        if (launcherSettings.restoreLastTabs && Array.isArray(launcherSettings.lastSessionTabs) && launcherSettings.lastSessionTabs.length > 0) {
          const validRestoreIds = launcherSettings.lastSessionTabs.filter(id => appsList.some(a => a.id === id));
          if (validRestoreIds.length > 0) {
            const targetActive = validRestoreIds.includes(launcherSettings.lastActiveViewId)
              ? launcherSettings.lastActiveViewId
              : validRestoreIds[0];
            for (const id of validRestoreIds) {
              if (!openTabOrder.includes(id)) openTabOrder.push(id);
              if (id !== targetActive) sleepingAppIds.add(id);
            }
            await openOrSwitchApp(targetActive, false);
          }
        }

        setTimeout(() => { runAutoDailyBackup(false); }, 3000);
      } catch (e) {
        renderDashboardCards();
        console.warn('초기 디스크/네트워크 동기화 경고:', e);
      }

      if (window.__TAURI__ && window.__TAURI__.window) {
        try {
          const appWindow = window.__TAURI__.window.getCurrentWindow();
          let isClosingGracefully = false;
          await appWindow.onCloseRequested(async (event) => {
            if (isClosingGracefully) return;
            if (launcherSettings.keepInTray !== false) {
              await syncAndFlushBeforeBackup();
              return;
            }
            event.preventDefault();
            isClosingGracefully = true;
            try {
              await syncAndFlushBeforeBackup();
              if (!launcherSettings.sandboxMode && (isDirtyForBackup || !lastAutoBackupLabel)) {
                await runAutoDailyBackup(isDirtyForBackup);
              }
            } catch (err) {
              console.warn('[ZALNET] 종료 전 저장 오류:', err);
            } finally {
              try {
                await appWindow.destroy();
              } catch (_) {
                try { await appWindow.close(); } catch (__) {}
              }
            }
          });
        } catch (e) {}
      }
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootZalnetSuite);
    } else {
      bootZalnetSuite();
    }
  