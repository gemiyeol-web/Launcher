async function loadLatestBackupFromDirIfNeeded(targetDir, overwriteExisting = false) {
      if (!isTauriEnv() || !targetDir) return null;
      const tauri = getTauri();
      const explicitlyReset = getExplicitlyResetApps();

      try {
        const rootFiles = await nativeListJson(targetDir);
        const backupDir = await tauri.path.join(targetDir, 'backups');
        const subFiles = await nativeListJson(backupDir);

        const candidates = [];
        for (const f of rootFiles) {
          if (/^zalnet_(?:auto|backup|preupdate|suite_backup)_.*\.json$/i.test(f)) {
            candidates.push({ fileName: f, fullPath: await tauri.path.join(targetDir, f) });
          }
        }
        for (const f of subFiles) {
          if (f.endsWith('.json')) {
            candidates.push({ fileName: f, fullPath: await tauri.path.join(backupDir, f) });
          }
        }

        if (candidates.length === 0) return null;

        candidates.sort((a, b) => extractBackupTimestamp(b.fileName) - extractBackupTimestamp(a.fileName));

        for (const cand of candidates) {
          try {
            const raw = await nativeReadText(cand.fullPath);
            const normalized = normalizeBackupPayload(JSON.parse(raw), cand.fileName);
            const stats = countBackupPayloadData(normalized);
            if (!normalized || !stats.hasAnyData) continue;

            let restoredAny = false;
            const allBackupAppIds = new Set([
              ...Object.keys(normalized.appsData || {}),
              ...Object.keys(normalized.appsIdbData || {})
            ]);

            for (const appId of allBackupAppIds) {
              if (isBackupExcludedApp(appId)) continue;
              if (!overwriteExisting && explicitlyReset.has(appId)) continue;

              const curKeys = Object.keys(storageCache[appId] || {}).length;
              const curIdbRows = getIdbStats(idbCache[appId]).recordCount;
              const hasDiskIdb = existingDiskIdbAppIds.has(appId);

              if (overwriteExisting || (curKeys === 0 && curIdbRows === 0 && !hasDiskIdb)) {
                if (normalized.appsData && normalized.appsData[appId]) {
                  corruptReadGuard.delete(`storage:${appId}`);
                  storageCache[appId] = JSON.parse(JSON.stringify(normalized.appsData[appId]));
                  await writeAppStorageNow(appId);
                  restoredAny = true;
                }
                if (normalized.appsIdbData && normalized.appsIdbData[appId]) {
                  corruptReadGuard.delete(`idb:${appId}`);
                  idbCache[appId] = JSON.parse(JSON.stringify(normalized.appsIdbData[appId]));
                  await writeAppIdbNow(appId, false);
                  pendingForceIdbRestore.add(appId);
                  restoredAny = true;
                }
                if (restoredAny && runningAppIds.has(appId)) {
                  await openOrSwitchApp(appId, true, true, true);
                }
              }
            }

            if (restoredAny) {
              return cand.fileName;
            }
          } catch (_) {}
        }
      } catch (_) {}
      return null;
    }

    /* 데이터 변경 시 25초 뒤 당일 자동 백업 파일 갱신 예약 (EXE 프리징 완화) */
    function scheduleAutoDailyBackupRefresh() {
      if (launcherSettings.sandboxMode) return;
      clearTimeout(autoBackupRefreshTimer);
      autoBackupRefreshTimer = setTimeout(() => {
        runAutoDailyBackup(true);
      }, 25000);
    }

    async function runAutoDailyBackup(forceUpdate = false) {
      if (launcherSettings.sandboxMode) return false;
      if (isAutoBackupRunning) return false;
      isAutoBackupRunning = true;

      try {
        await syncAndFlushBeforeBackup();
        const todayFile = `zalnet_auto_${getTodayDateString()}.json`;
        if (!forceUpdate) {
          if (isTauriEnv()) {
            const backupDir = await getBackupDir(true);
            const existingList = await nativeListJson(backupDir);
            if (existingList.includes(todayFile)) {
              updateAutoBackupStatusUI();
              return false;
            }
          } else {
            const existing = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
            if (existing[todayFile] && countBackupPayloadData(existing[todayFile]).hasAnyData) {
              updateAutoBackupStatusUI();
              return false;
            }
          }
        }
        const payload = await buildBackupPayload();
        const newStats = countBackupPayloadData(payload);

        let existingPayload = null;
        if (isTauriEnv()) {
          const tauri = getTauri();
          const backupDir = await getBackupDir(true);
          const existingList = await nativeListJson(backupDir);
          if (existingList.includes(todayFile)) {
            try {
              const todayPath = await tauri.path.join(backupDir, todayFile);
              existingPayload = JSON.parse(await nativeReadText(todayPath));
            } catch (_) {}
          }

          const existingStats = countBackupPayloadData(existingPayload);
          if (existingStats.hasAnyData && !newStats.hasAnyData) {
            return false;
          }
          if (!forceUpdate && existingPayload && existingStats.hasAnyData) {
            updateAutoBackupStatusUI();
            return false;
          }
          if (!existingPayload && !newStats.hasAnyData && !forceUpdate) {
            return false;
          }

          const todayPath = await tauri.path.join(backupDir, todayFile);
          await nativeWriteText(todayPath, JSON.stringify(payload));
          delete loadedSnapshotsCache[todayFile];

          const updatedList = await nativeListJson(backupDir);
          const autoFiles = updatedList
            .filter(name => name.startsWith('zalnet_auto_') && name.endsWith('.json'))
            .sort((a, b) => extractBackupTimestamp(b) - extractBackupTimestamp(a));
          for (const oldFile of autoFiles.slice(14)) {
            const oldPath = await tauri.path.join(backupDir, oldFile);
            await nativeRemoveFile(oldPath);
          }
        } else {
          const existing = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
          existingPayload = existing[todayFile] || null;
          const existingStats = countBackupPayloadData(existingPayload);

          if (existingStats.hasAnyData && !newStats.hasAnyData) {
            return false;
          }
          if (!forceUpdate && existingPayload && existingStats.hasAnyData) {
            updateAutoBackupStatusUI();
            return false;
          }
          if (!existingPayload && !newStats.hasAnyData && !forceUpdate) {
            return false;
          }

          existing[todayFile] = payload;
          delete loadedSnapshotsCache[todayFile];

          const autoKeys = Object.keys(existing)
            .filter(k => k.startsWith('zalnet_auto_'))
            .sort((a, b) => extractBackupTimestamp(b) - extractBackupTimestamp(a));
          for (const oldKey of autoKeys.slice(14)) {
            delete existing[oldKey];
          }
          try {
            window.localStorage.setItem('zalnet_snapshots', JSON.stringify(existing));
          } catch (_) {
            for (const oldKey of autoKeys.slice(3)) {
              delete existing[oldKey];
            }
            window.localStorage.setItem('zalnet_snapshots', JSON.stringify(existing));
          }
        }

        isDirtyForBackup = false;
        updateAutoBackupStatusUI(formatNowTimeHMS());
        return true;
      } catch (e) {
        console.warn('[ZALNET] 자동 일일 백업 갱신 오류:', e);
        return false;
      } finally {
        isAutoBackupRunning = false;
      }
    }

    async function triggerManualAutoDailyRefresh() {
      if (launcherSettings.sandboxMode) {
        showToast('샌드박스 모드에서는 자동 백업을 갱신하지 않습니다.', 'error');
        return;
      }
      const updated = await runAutoDailyBackup(true);
      await renderBackupList();
      await renderAppResetList();
      if (updated) {
        showToast('오늘 자동 백업을 갱신했습니다.','success');
      } else {
        showToast('기존 당일 백업 보호 조건이 작동했거나 변경할 데이터가 없습니다.');
      }
    }

    async function openBackupModal() {
      const modal=document.getElementById('backup-modal');
      modal.returnTo=document.activeElement;
      for(const key of Object.keys(loadedSnapshotsCache))delete loadedSnapshotsCache[key];
      document.getElementById('bk-reset').open=false;
      document.getElementById('backup-list').textContent='백업을 확인하고 있습니다…';
      setBackupKind('all');
      openModal('backup-modal');
      document.getElementById('bk-close').focus();
      modal.querySelector('.bk-body').scrollTop=0;
      const modalPathEl = document.getElementById('modal-data-path');
      if (modalPathEl) modalPathEl.innerText = isTauriEnv()?await getDataDir():'이 브라우저에 저장됨';
      updateAutoBackupStatusUI();
      try {
        await syncAndFlushBeforeBackup();
        await renderBackupList();
        await renderAppResetList();
      } catch(error) {
        console.error(error);
        showToast('백업 목록을 불러올 수 없습니다. 데이터 폴더를 확인하세요.','error');
      }
    }

    async function buildBackupPayload() {
      const payload = {
        formatVersion: 2,
        createdAt: new Date().toISOString(),
        launcherConfig: appsList,
        appsData: {},
        appsIdbData: {}
      };
      for (const app of appsList) {
        if (isBackupExcludedApp(app.id)) continue;
        const wasIdbCached = !!idbCache[app.id];
        await preloadAppStorage(app.id);
        await preloadAppIdb(app.id);
        payload.appsData[app.id] = storageCache[app.id] || {};
        payload.appsIdbData[app.id] = idbCache[app.id] || {};
        if (!wasIdbCached && !runningAppIds.has(app.id)) {
          delete idbCache[app.id];
        }
      }
      return payload;
    }

    async function createFullBackup() {
      await syncAndFlushBeforeBackup();
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const fileName = `zalnet_backup_${stamp}.json`;
      const payload = await buildBackupPayload();

      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          const backupDir = await getBackupDir(true);
          const fullPath = await tauri.path.join(backupDir, fileName);
          await nativeWriteText(fullPath, JSON.stringify(payload));
        } catch (e) {
          showToast(`백업 생성 오류: ${e}`, 'error');
          return;
        }
      } else {
        try {
          const existing = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
          existing[fileName] = payload;
          window.localStorage.setItem('zalnet_snapshots', JSON.stringify(existing));
        } catch (e) {
          showToast('웹 브라우저 저장 용량 초과로 스냅샷 저장에 실패했습니다. JSON 파일로 내보내기를 이용해 주세요.', 'error');
          return;
        }
      }

      await renderBackupList();
      showToast('전체 백업을 저장했습니다.','success');
    }

    async function exportBackupFile() {
      await syncAndFlushBeforeBackup();
      const payload = await buildBackupPayload();
      const serialized = JSON.stringify(payload, null, 2);
      const fileName = `zalnet_suite_backup_${getTodayDateString()}.json`;

      if (isTauriEnv()) {
        try {
          const resolved = await resolveNativeSaveTargetPath(fileName);
          if (resolved.cancelled) {
            showToast('백업 JSON 저장을 취소했습니다.');
            return;
          }
          await nativeWriteText(resolved.path, serialized);
          showSavedDownload(resolved.path);
          return;
        } catch (e) {
          console.warn('[ZALNET] 네이티브 백업 내보내기 폴백:', e);
        }
      }

      const blob = new Blob([serialized], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('백업 JSON 파일을 다운로드했습니다.');
    }

    