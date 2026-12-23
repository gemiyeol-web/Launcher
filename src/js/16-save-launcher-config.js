async function saveLauncherConfig() {
      try {
        window.localStorage.setItem(LAUNCHER_CONFIG_KEY, JSON.stringify(appsList));
      } catch (e) {}

      if (!isTauriEnv()) return;
      try {
        const cfgPath = await getFilePath('launcher_config.json');
        const payload = {
          apps: appsList,
          settings: launcherSettings,
          updatedAt: new Date().toISOString()
        };
        await nativeWriteText(cfgPath, JSON.stringify(payload, null, 2));
      } catch (e) {}
    }

    /* 앱별 LocalStorage 독립 스토리지 읽기/쓰기 (EXE 디스크 단일 진실 공급원) */
    async function preloadAppStorage(appId) {
      if (launcherSettings.sandboxMode) {
        if (!sandboxCache[appId]) {
          sandboxCache[appId] = JSON.parse(JSON.stringify(storageCache[appId] || {}));
        }
        return sandboxCache[appId];
      }

      if (storageCache[appId]) return storageCache[appId];

      if (isTauriEnv()) {
        let raw = '';
        try {
          const filePath = await getFilePath(`${appId}_storage.json`);
          raw = await nativeReadText(filePath);
        } catch (_) {
          storageCache[appId] = {};
          return storageCache[appId];
        }
        try {
          storageCache[appId] = (raw && raw.trim()) ? (JSON.parse(raw) || {}) : {};
          corruptReadGuard.delete(`storage:${appId}`);
          return storageCache[appId];
        } catch (parseErr) {
          corruptReadGuard.add(`storage:${appId}`);
          try {
            const bakPath = await getFilePath(`${appId}_storage_corrupt_${Date.now()}.json`);
            await nativeWriteText(bakPath, raw);
          } catch (_) {}
          showToast(`[${appId}] 저장 파일 파손 감지: 원본을 보존하고 자동 덮어쓰기를 차단했습니다.`, 'error');
          storageCache[appId] = {};
          return storageCache[appId];
        }
      } else {
        try {
          const idbObj = await readWebPersistValue(`storage_${appId}`);
          if (idbObj && typeof idbObj === 'object') {
            storageCache[appId] = idbObj;
            return storageCache[appId];
          }
          const raw = window.localStorage.getItem(`zalnet_app_data_${appId}`);
          storageCache[appId] = raw ? JSON.parse(raw) : {};
        } catch (e) {
          storageCache[appId] = {};
        }
      }
      return storageCache[appId];
    }

    function scheduleAppStorageSave(appId) {
      if (launcherSettings.sandboxMode) return;
      clearTimeout(saveTimers[appId]);
      saveTimers[appId] = setTimeout(() => {
        writeAppStorageNow(appId);
      }, 300);
      if (!isBackupExcludedApp(appId)) {
        isDirtyForBackup = true;
        scheduleAutoDailyBackupRefresh();
      }
    }

    async function writeAppStorageNow(appId) {
      if (launcherSettings.sandboxMode) return;
      if (corruptReadGuard.has(`storage:${appId}`)) return;
      const data = storageCache[appId] || {};
      const serialized = JSON.stringify(data, null, 2);
      recordAppDataSize(appId, 'storage', serialized.length);
      beginSaveIndicator();
      let savedOk = true;
      try {
        if (isTauriEnv()) {
          const filePath = await getFilePath(`${appId}_storage.json`);
          await nativeWriteText(filePath, serialized);
          window.notifyDeskStockSaved?.(appId);
          return;
        }
        await writeWebPersistValue(`storage_${appId}`, data);
        try {
          window.localStorage.setItem(`zalnet_app_data_${appId}`, serialized);
        } catch (_) {
          try { window.localStorage.removeItem(`zalnet_app_data_${appId}`); } catch (__) {}
        }
      } catch (e) {
        savedOk = false;
        console.warn(`[ZALNET] ${appId} 네이티브 디스크 저장 오류:`, e);
      } finally {
        endSaveIndicator(savedOk);
      }
    }

    /* 앱별 IndexedDB 독립 스냅샷 읽기/쓰기 ({appId}_idb.json) */
    async function preloadAppIdb(appId) {
      if (launcherSettings.sandboxMode) {
        if (!sandboxIdbCache[appId]) {
          let baseData = idbCache[appId];
          if (!baseData) {
            if (isTauriEnv()) {
              try {
                const filePath = await getFilePath(`${appId}_idb.json`);
                const raw = await nativeReadText(filePath);
                baseData = (raw && raw.trim()) ? (JSON.parse(raw) || {}) : {};
              } catch (_) { baseData = {}; }
            } else {
              try {
                const idbObj = await readWebPersistValue(`idb_${appId}`);
                baseData = (idbObj && typeof idbObj === 'object')
                  ? idbObj
                  : JSON.parse(window.localStorage.getItem(`zalnet_app_idb_${appId}`) || '{}');
              } catch (_) { baseData = {}; }
            }
          }
          sandboxIdbCache[appId] = JSON.parse(JSON.stringify(baseData || {}));
        }
        return sandboxIdbCache[appId];
      }

      if (idbCache[appId]) return idbCache[appId];

      if (isTauriEnv()) {
        let raw = '';
        try {
          const filePath = await getFilePath(`${appId}_idb.json`);
          raw = await nativeReadText(filePath);
        } catch (_) {
          idbCache[appId] = {};
          return idbCache[appId];
        }
        try {
          idbCache[appId] = (raw && raw.trim()) ? (JSON.parse(raw) || {}) : {};
          corruptReadGuard.delete(`idb:${appId}`);
          if (getIdbStats(idbCache[appId]).recordCount > 0) {
            existingDiskIdbAppIds.add(appId);
            const sig = computeTextQuickSig(raw);
            if (getStoredIdbSig(appId) !== sig) {
              pendingForceIdbRestore.add(appId);
              pendingDiskIdbSigs[appId] = sig;
            }
          }
          return idbCache[appId];
        } catch (parseErr) {
          corruptReadGuard.add(`idb:${appId}`);
          try {
            const bakPath = await getFilePath(`${appId}_idb_corrupt_${Date.now()}.json`);
            await nativeWriteText(bakPath, raw);
          } catch (_) {}
          showToast(`[${appId}] 대용량 DB 파일 파손 감지: 원본을 보존하고 자동 덮어쓰기를 차단했습니다.`, 'error');
          idbCache[appId] = {};
          return idbCache[appId];
        }
      } else {
        try {
          const idbObj = await readWebPersistValue(`idb_${appId}`);
          if (idbObj && typeof idbObj === 'object') {
            idbCache[appId] = idbObj;
            return idbCache[appId];
          }
          const raw = window.localStorage.getItem(`zalnet_app_idb_${appId}`);
          idbCache[appId] = raw ? JSON.parse(raw) : {};
        } catch (e) {
          idbCache[appId] = {};
        }
      }
      return idbCache[appId];
    }

    function scheduleAppIdbSave(appId) {
      if (launcherSettings.sandboxMode) return;
      clearTimeout(idbSaveTimers[appId]);
      idbSaveTimers[appId] = setTimeout(() => {
        writeAppIdbNow(appId);
      }, 450);
      if (!isBackupExcludedApp(appId)) {
        isDirtyForBackup = true;
        scheduleAutoDailyBackupRefresh();
      }
    }

    async function writeAppIdbNow(appId, markHydrated = true) {
      if (launcherSettings.sandboxMode) return;
      if (corruptReadGuard.has(`idb:${appId}`)) return;
      const data = idbCache[appId] || {};
      const serialized = JSON.stringify(data);
      recordAppDataSize(appId, 'idb', serialized.length);
      beginSaveIndicator();
      let savedOk = true;
      try {
        if (isTauriEnv()) {
          const filePath = await getFilePath(`${appId}_idb.json`);
          await nativeWriteText(filePath, serialized);
          const hasRows = getIdbStats(data).recordCount > 0;
          if (hasRows) {
            existingDiskIdbAppIds.add(appId);
          } else {
            existingDiskIdbAppIds.delete(appId);
          }
          if (markHydrated) {
            saveStoredIdbSig(appId, computeTextQuickSig(serialized));
            delete pendingDiskIdbSigs[appId];
          } else {
            saveStoredIdbSig(appId, '');
            if (hasRows) pendingDiskIdbSigs[appId] = computeTextQuickSig(serialized);
          }
          return;
        }
        await writeWebPersistValue(`idb_${appId}`, data);
        try {
          window.localStorage.setItem(`zalnet_app_idb_${appId}`, serialized);
        } catch (_) {
          try { window.localStorage.removeItem(`zalnet_app_idb_${appId}`); } catch (__) {}
        }
      } catch (e) {
        savedOk = false;
        console.warn(`[ZALNET] ${appId} IndexedDB 디스크 저장 오류:`, e);
      } finally {
        endSaveIndicator(savedOk);
      }
    }

    /* IndexedDB 스냅샷 통계 계산 */
    function getIdbStats(idbSnapshot) {
      let storeCount = 0;
      let recordCount = 0;
      if (!idbSnapshot || typeof idbSnapshot !== 'object') {
        return { storeCount: 0, recordCount: 0 };
      }
      for (const dbName of Object.keys(idbSnapshot)) {
        const dbObj = idbSnapshot[dbName];
        if (!dbObj || !dbObj.stores || typeof dbObj.stores !== 'object') continue;
        for (const storeName of Object.keys(dbObj.stores)) {
          const st = dbObj.stores[storeName];
          const recs = Array.isArray(st && st.records) ? st.records : [];
          if (recs.length > 0) {
            storeCount++;
            recordCount += recs.length;
          }
        }
      }
      return { storeCount, recordCount };
    }

    function formatStorageSummaryLabel(storeObj, idbObj, appId = '') {
      const keyCount = Object.keys(storeObj || {}).length;
      const idbStats = getIdbStats(idbObj);
      const parts = [];
      if (keyCount > 0) parts.push(`Local JSON: ${keyCount} keys`);
      if (idbStats.storeCount > 0) {
        parts.push(`IDB: ${idbStats.storeCount} stores (${idbStats.recordCount} rows)`);
      } else if (appId && !launcherSettings.sandboxMode && !idbCache[appId] && existingDiskIdbAppIds.has(appId)) {
        parts.push('IDB: Disk Saved (실행 시 로드)');
      }
      return parts.length > 0 ? parts.join(' · ') : 'Local JSON: Empty';
    }

    async function flushAllPendingSavesAsync() {
      for (const appId of Object.keys(saveTimers)) {
        clearTimeout(saveTimers[appId]);
        delete saveTimers[appId];
        await writeAppStorageNow(appId);
      }
      for (const appId of Object.keys(idbSaveTimers)) {
        clearTimeout(idbSaveTimers[appId]);
        delete idbSaveTimers[appId];
        await writeAppIdbNow(appId);
      }
    }

    function requestSyncSnapshotsFromRunningApps(targetIds = null) {
      const ids = Array.isArray(targetIds)
        ? targetIds.filter(id => runningAppIds.has(id))
        : Array.from(runningAppIds);

      if (ids.length === 0) return Promise.resolve();

      const requestId = `sync_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const expected = new Set();

      for (const appId of ids) {
        const frame = document.getElementById(`frame-${appId}`);
        if (frame && frame.contentWindow) {
          expected.add(appId);
        }
      }

      if (expected.size === 0) return Promise.resolve();

      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          pendingSnapshotRequests.delete(requestId);
          resolve();
        }, 15000);

        pendingSnapshotRequests.set(requestId, {
          expected,
          done: () => {
            clearTimeout(timer);
            pendingSnapshotRequests.delete(requestId);
            resolve();
          }
        });

        for (const appId of expected) {
          const frame = document.getElementById(`frame-${appId}`);
          if (frame && frame.contentWindow) {
            try {
              frame.contentWindow.postMessage({
                type: 'ZALNET_REQUEST_SYNC_SNAPSHOT',
                requestId
              }, '*');
            } catch (e) {
              expected.delete(appId);
            }
          }
        }

        if (expected.size === 0) {
          clearTimeout(timer);
          pendingSnapshotRequests.delete(requestId);
          resolve();
        }
      });
    }

    