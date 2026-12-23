async function reloadAllAppsFromCurrentDir(forceIdb = true) {
      for (const key of Object.keys(storageCache)) delete storageCache[key];
      for (const key of Object.keys(idbCache)) delete idbCache[key];
      for (const key of Object.keys(loadedSnapshotsCache)) delete loadedSnapshotsCache[key];
      corruptReadGuard.clear();

      await loadLauncherConfig();
      await loadSharedExcelMeta();
      await refreshExistingDiskIdbList();
      for (const app of appsList) {
        await preloadAppStorage(app.id);
        if (forceIdb) pendingForceIdbRestore.add(app.id);
        if (runningAppIds.has(app.id)) {
          await preloadAppIdb(app.id);
          await openOrSwitchApp(app.id, true, true, true);
        }
      }
    }

    async function findExistingDataFolders() {
      if (!isTauriEnv()) {
        await promptBrowserFolderRestore();
        return;
      }

      const tauri = getTauri();
      const candidates = new Set();

      try {
        const resDir = (await tauri.path.resourceDir()).replace(/^\\\\\?\\/, '');
        candidates.add(await tauri.path.join(resDir, 'data'));
        candidates.add(resDir);
      } catch (_) {}

      try {
        const localDir = (await tauri.path.appLocalDataDir()).replace(/^\\\\\?\\/, '');
        candidates.add(await tauri.path.join(localDir, 'data'));
        candidates.add(localDir);
      } catch (_) {}

      try {
        if (tauri.path.desktopDir) {
          const desk = (await tauri.path.desktopDir()).replace(/^\\\\\?\\/, '');
          candidates.add(await tauri.path.join(desk, 'data'));
          candidates.add(await tauri.path.join(desk, 'ZALNET', 'data'));
        }
      } catch (_) {}

      try {
        if (tauri.path.documentDir) {
          const doc = (await tauri.path.documentDir()).replace(/^\\\\\?\\/, '');
          candidates.add(await tauri.path.join(doc, 'data'));
          candidates.add(await tauri.path.join(doc, 'ZALNET', 'data'));
        }
      } catch (_) {}

      const foundFolders = [];
      for (const dir of candidates) {
        if (!dir) continue;
        try {
          const rootFiles = await nativeListJson(dir);
          const backupSubDir = await tauri.path.join(dir, 'backups');
          const backupFiles = await nativeListJson(backupSubDir);
          const totalJsonCount = rootFiles.length + backupFiles.length;
          if (totalJsonCount > 0) {
            foundFolders.push({
              dir,
              rootCount: rootFiles.length,
              backupCount: backupFiles.length
            });
          }
        } catch (_) {}
      }

      if (foundFolders.length === 0) {
        const manualPick = await showConfirm(
          '기존 폴더 자동 탐색 결과',
          '기본 경로·바탕화면·문서 폴더에서 기존 ZALNET 데이터/백업 폴더를 찾지 못했습니다.\n직접 탐색기에서 이전 data 폴더를 선택할까요?'
        );
        if (manualPick) {
          await changeDataFolder();
        }
        return;
      }

      foundFolders.sort((a, b) => (b.rootCount + b.backupCount) - (a.rootCount + a.backupCount));
      const best = foundFolders[0];
      const ok = await showConfirm(
        '기존 데이터·백업 폴더 발견',
        `다음 경로에서 기존 작업 데이터(${best.rootCount}개) 및 백업 파일(${best.backupCount}개)을 찾았습니다.\n\n경로: ${best.dir}\n\n이 폴더로 연결하고 기존 데이터와 백업 파일을 불러올까요?`
      );
      if (!ok) return;

      window.localStorage.setItem(CUSTOM_DIR_KEY, best.dir);
      await reloadAllAppsFromCurrentDir(true);
      const restoredFromBackup = await loadLatestBackupFromDirIfNeeded(best.dir, false);

      renderQuickTabs();
      await renderDashboard();
      await syncSettingsViewData();
      const modalPathEl = document.getElementById('modal-data-path');
      if (modalPathEl) modalPathEl.innerText = await getDataDir();
      await renderBackupList();
      await renderAppResetList();

      if (restoredFromBackup) {
        showToast(`기존 폴더 연결 및 최신 백업(${restoredFromBackup}) 복원 완료!`);
      } else {
        showToast('기존 데이터 폴더 및 백업 파일 목록을 성공적으로 불러왔습니다.');
      }
    }

    async function promptBrowserFolderRestore() {
      const picker = document.createElement('input');
      picker.type = 'file';
      picker.multiple = true;
      picker.setAttribute('webkitdirectory', '');
      picker.setAttribute('directory', '');
      picker.onchange = async (ev) => {
        const files = Array.from(ev.target.files || []).filter(f => f.name && f.name.toLowerCase().endsWith('.json'));
        if (files.length === 0) {
          showToast('선택한 폴더에 JSON 데이터 또는 백업 파일이 없습니다.', 'error');
          return;
        }

        let importedAppCount = 0;
        let importedSnapshotCount = 0;
        const snapshots = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
        const backupCandidates = [];

        for (const f of files) {
          try {
            const text = await f.text();
            const parsed = JSON.parse(text);
            const normalized = normalizeBackupPayload(parsed, f.name);
            if (!normalized) continue;

            if (/^zalnet_(?:auto|backup|preupdate|suite_backup)_/i.test(f.name)) {
              snapshots[f.name] = normalized;
              loadedSnapshotsCache[f.name] = normalized;
              importedSnapshotCount++;
              backupCandidates.push({ fileName: f.name, payload: normalized });
            } else if (/^([a-z0-9_-]+)_(?:storage|idb)(?:[-_]?\d{4}[-_]?\d{2}[-_]?\d{2})?(?:\s*\(\d+\))?\.json$/i.test(f.name)) {
              for (const [appId, dataObj] of Object.entries(normalized.appsData || {})) {
                if (isBackupExcludedApp(appId)) continue;
                storageCache[appId] = { ...(storageCache[appId] || {}), ...dataObj };
                await writeAppStorageNow(appId);
                markAppExplicitlyReset(appId, false);
                importedAppCount++;
              }
              for (const [appId, idbObj] of Object.entries(normalized.appsIdbData || {})) {
                if (isBackupExcludedApp(appId)) continue;
                idbCache[appId] = { ...(idbCache[appId] || {}), ...idbObj };
                await writeAppIdbNow(appId);
                pendingForceIdbRestore.add(appId);
                markAppExplicitlyReset(appId, false);
                importedAppCount++;
              }
            } else {
              backupCandidates.push({ fileName: f.name, payload: normalized });
            }
          } catch (_) {}
        }

        try {
          window.localStorage.setItem('zalnet_snapshots', JSON.stringify(snapshots));
        } catch (_) {}

        if (backupCandidates.length > 0) {
          backupCandidates.sort((a, b) => extractBackupTimestamp(b.fileName) - extractBackupTimestamp(a.fileName));
          await applyBackupPayload(backupCandidates[0].payload, null, backupCandidates[0].fileName, false);
          return;
        }

        for (const app of appsList) {
          if (runningAppIds.has(app.id)) {
            await openOrSwitchApp(app.id, true, true, true);
          }
        }
        await renderDashboard();
        await renderBackupList();
        await renderAppResetList();
        showToast(`폴더에서 앱 데이터 ${importedAppCount}건, 백업 스냅샷 ${importedSnapshotCount}개를 불러왔습니다.`);
      };
      picker.click();
    }

    async function changeDataFolder() {
      if (!isTauriEnv()) {
        await promptBrowserFolderRestore();
        return;
      }
      const tauri = getTauri();
      if (!tauri.dialog || !tauri.dialog.open) {
        showToast('폴더 선택 대화상자를 사용할 수 없습니다.', 'error');
        return;
      }

      try {
        const selected = await tauri.dialog.open({
          directory: true,
          multiple: false,
          title: '데이터 저장 폴더 선택 (구글 드라이브, 원드라이브, 기존 data 폴더 등)'
        });
        if (!selected || typeof selected !== 'string') return;

        await syncAndFlushBeforeBackup();
        const prevAppsData = {};
        const prevAppsIdbData = {};
        for (const app of appsList) {
          await preloadAppStorage(app.id);
          await preloadAppIdb(app.id);
          prevAppsData[app.id] = storageCache[app.id] || {};
          prevAppsIdbData[app.id] = idbCache[app.id] || {};
        }

        window.localStorage.setItem(CUSTOM_DIR_KEY, selected);

        for (const key of Object.keys(storageCache)) delete storageCache[key];
        for (const key of Object.keys(idbCache)) delete idbCache[key];
        for (const key of Object.keys(loadedSnapshotsCache)) delete loadedSnapshotsCache[key];

        const existingRootFiles = await nativeListJson(selected);
        const backupSubDir = await tauri.path.join(selected, 'backups');
        const existingBackupFiles = await nativeListJson(backupSubDir);

        if (existingRootFiles.length === 0 && existingBackupFiles.length === 0) {
          await saveLauncherConfig();
          for (const [appId, data] of Object.entries(prevAppsData)) {
            storageCache[appId] = data;
            await writeAppStorageNow(appId);
          }
          for (const [appId, idbData] of Object.entries(prevAppsIdbData)) {
            idbCache[appId] = idbData;
            await writeAppIdbNow(appId);
          }
          showToast('새 저장 폴더로 기존 데이터를 복사하고 연결했습니다.');
        } else {
          await reloadAllAppsFromCurrentDir(true);
          const restoredFromBackup = await loadLatestBackupFromDirIfNeeded(selected, false);
          if (restoredFromBackup) {
            showToast(`폴더 연결 및 백업(${restoredFromBackup})에서 누락 데이터를 보완했습니다.`);
          } else {
            showToast('선택한 폴더의 기존 데이터와 백업 목록을 불러왔습니다.');
          }
        }

        renderQuickTabs();
        await renderDashboard();
        await syncSettingsViewData();
        const modalPathEl = document.getElementById('modal-data-path');
        if (modalPathEl) modalPathEl.innerText = await getDataDir();
        await renderBackupList();
        await renderAppResetList();
      } catch (e) {
        showToast(`저장 경로 변경 오류: ${e}`, 'error');
      }
    }

    async function resetDataFolder() {
      const ok = await showConfirm('기본 저장 경로 복원', '데이터 저장 위치를 기본 저장 폴더로 되돌릴까요?');
      if (!ok) return;

      await syncAndFlushBeforeBackup();
      window.localStorage.removeItem(CUSTOM_DIR_KEY);
      resolvedDefaultDataDirCache = '';
      await reloadAllAppsFromCurrentDir(true);

      renderQuickTabs();
      await renderDashboard();
      await syncSettingsViewData();
      const modalPathEl = document.getElementById('modal-data-path');
      if (modalPathEl) modalPathEl.innerText = await getDataDir();
      await renderBackupList();
      await renderAppResetList();
      showToast('기본 저장 경로로 복원되었습니다.');
    }

    /* =========================================================================
       9. GitHub 버전 감지 · 캐시 전용 UPDATE 흐름 · 업데이트 전 자동 백업
       ========================================================================= */
    