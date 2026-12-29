async function syncAndFlushBeforeBackup(targetIds = null) {
      await requestSyncSnapshotsFromRunningApps(targetIds);
      await flushAllPendingSavesAsync();
    }

    /* =========================================================================
       7. 자식 iframe 통신 브릿지 (ES6 Proxy LocalStorage + IDB 대기/버전 보호 + 공용 엑셀)
       ========================================================================= */
    window.addEventListener('message', async (event) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'ZALNET_STORAGE_SET' && msg.appId) {
        const targetStore = launcherSettings.sandboxMode
          ? (sandboxCache[msg.appId] = sandboxCache[msg.appId] || {})
          : (storageCache[msg.appId] = storageCache[msg.appId] || {});
        targetStore[msg.key] = String(msg.value);
        markAppExplicitlyReset(msg.appId, false);
        scheduleAppStorageSave(msg.appId);
      } else if (msg.type === 'ZALNET_STORAGE_REMOVE' && msg.appId) {
        const targetStore = launcherSettings.sandboxMode
          ? (sandboxCache[msg.appId] = sandboxCache[msg.appId] || {})
          : (storageCache[msg.appId] = storageCache[msg.appId] || {});
        delete targetStore[msg.key];
        scheduleAppStorageSave(msg.appId);
      } else if (msg.type === 'ZALNET_STORAGE_CLEAR' && msg.appId) {
        if (launcherSettings.sandboxMode) {
          sandboxCache[msg.appId] = {};
        } else {
          storageCache[msg.appId] = {};
          scheduleAppStorageSave(msg.appId);
        }
      } else if (msg.type === 'ZALNET_IDB_SNAPSHOT' && msg.appId && msg.snapshot && typeof msg.snapshot === 'object') {
        if (launcherSettings.sandboxMode) {
          sandboxIdbCache[msg.appId] = msg.snapshot;
        } else {
          idbCache[msg.appId] = msg.snapshot;
          if (getIdbStats(msg.snapshot).recordCount > 0) {
            markAppExplicitlyReset(msg.appId, false);
          }
          scheduleAppIdbSave(msg.appId);
        }
      } else if (msg.type === 'ZALNET_SYNC_SNAPSHOT_REPLY' && msg.appId) {
        if (!launcherSettings.sandboxMode) {
          if (msg.localStorage && typeof msg.localStorage === 'object') {
            storageCache[msg.appId] = { ...msg.localStorage };
            await writeAppStorageNow(msg.appId);
          }
          if (msg.idbSnapshot && typeof msg.idbSnapshot === 'object') {
            const incomingStats = getIdbStats(msg.idbSnapshot);
            const currentStats = getIdbStats(idbCache[msg.appId]);
            if (incomingStats.recordCount > 0 || currentStats.recordCount === 0) {
              idbCache[msg.appId] = msg.idbSnapshot;
              await writeAppIdbNow(msg.appId);
            }
          }
        }
        const pending = msg.requestId ? pendingSnapshotRequests.get(msg.requestId) : null;
        if (pending) {
          pending.expected.delete(msg.appId);
          if (pending.expected.size === 0) {
            pending.done();
          }
        }
      } else if (msg.type === 'ZALNET_BRIDGE_READY' && msg.appId) {
        const pending = pendingHydratePayloads[msg.appId];
        delete pendingHydratePayloads[msg.appId];
        const frame = document.getElementById(`frame-${msg.appId}`);
        const targetWin = event.source || (frame && frame.contentWindow);
        if (targetWin) {
          try {
            targetWin.postMessage({
              type: 'ZALNET_HYDRATE_IDB',
              appId: msg.appId,
              idbData: (pending && pending.idbData) || {},
              forceRestore: !!(pending && pending.forceRestore)
            }, '*');
            if (!launcherSettings.sandboxMode && pendingDiskIdbSigs[msg.appId]) {
              saveStoredIdbSig(msg.appId, pendingDiskIdbSigs[msg.appId]);
              delete pendingDiskIdbSigs[msg.appId];
            }
          } catch (_) {}
        }
      } else if (msg.type === 'ZALNET_THEME_REQUEST' && msg.appId) {
        const frame = document.getElementById(`frame-${msg.appId}`);
        const targetWin = event.source || (frame && frame.contentWindow);
        if (targetWin) {
          try { targetWin.postMessage(getThemePayloadForApp(msg.appId), '*'); } catch (_) {}
        }
      } else if (msg.type === 'ZALNET_OPEN_EXTERNAL' && msg.url) {
        await openExternalUrl(msg.url);
      } else if (msg.type === 'ZALNET_SHORTCUT') {
        handleLauncherShortcut(msg.key, msg.ctrlOrMeta);
      } else if (msg.type === 'ZALNET_DOWNLOAD_FILE') {
        await handleChildDownloadMessage(msg);
      } else if (msg.type === 'ZALNET_BRIDGE_PICK_SAVE' && msg.requestId) {
        const targetWin = event.source;
        const safeName = String(msg.fileName || `export_${Date.now()}.bin`).replace(/[\\/:*?"<>|]/g, '_');
        try {
          if (!(await canUseNativeWrite())) {
            if (targetWin) {
              targetWin.postMessage({
                type: 'ZALNET_BRIDGE_PICK_SAVE_RESULT',
                requestId: msg.requestId,
                ok: false,
                cancelled: false,
                error: 'NATIVE_WRITE_UNAVAILABLE'
              }, '*');
            }
            return;
          }
          const resolved = await resolveNativeSaveTargetPath(safeName);
          if (targetWin) {
            targetWin.postMessage({
              type: 'ZALNET_BRIDGE_PICK_SAVE_RESULT',
              requestId: msg.requestId,
              ok: !resolved.cancelled,
              cancelled: !!resolved.cancelled,
              path: resolved.path || '',
              picked: !!resolved.picked
            }, '*');
          }
        } catch (e) {
          if (targetWin) {
            targetWin.postMessage({
              type: 'ZALNET_BRIDGE_PICK_SAVE_RESULT',
              requestId: msg.requestId,
              ok: false,
              error: e && e.message ? e.message : String(e)
            }, '*');
          }
        }
      } else if (msg.type === 'ZALNET_BRIDGE_WRITE_FILE' && msg.requestId) {
        const targetWin = event.source;
        try {
          const saved = await writeNativeBase64File(msg.path, msg.base64 || '');
          showSavedDownload(saved || msg.path);
          if (targetWin) {
            targetWin.postMessage({
              type: 'ZALNET_BRIDGE_WRITE_FILE_RESULT',
              requestId: msg.requestId,
              ok: true
            }, '*');
          }
        } catch (e) {
          if (targetWin) {
            targetWin.postMessage({
              type: 'ZALNET_BRIDGE_WRITE_FILE_RESULT',
              requestId: msg.requestId,
              ok: false,
              error: e && e.message ? e.message : String(e)
            }, '*');
          }
        }
      } else if (msg.type === 'ZALNET_EXCEL_FILE_CAPTURED' && msg.appId) {
        await handleCapturedExcelFile(msg);
      } else if (msg.type === 'ZALNET_ARMED_INJECT_SUCCESS' && msg.appId && msg.slotId) {
        await handleArmedInjectSuccess(msg);
      } else if ((msg.type === 'ZALNET_INJECT_RESULT' || msg.type === 'ZALNET_SCAN_INPUTS_RESULT') && msg.requestId) {
        const req = pendingExcelBridgeRequests.get(msg.requestId);
        if (req) {
          clearTimeout(req.timer);
          pendingExcelBridgeRequests.delete(msg.requestId);
          req.resolve(msg);
        }
      }
    });

    function buildSaveDialogFilters(fileName) {
      const clean = String(fileName || '');
      const dotIdx = clean.lastIndexOf('.');
      const ext = dotIdx > 0 ? clean.slice(dotIdx + 1).toLowerCase() : '';
      const map = {
        xlsx: { name: 'Excel 통합 문서', extensions: ['xlsx'] },
        xls:  { name: 'Excel 97-2003', extensions: ['xls'] },
        csv:  { name: 'CSV 파일', extensions: ['csv'] },
        json: { name: 'JSON 백업 파일', extensions: ['json'] },
        html: { name: 'HTML 문서', extensions: ['html', 'htm'] },
        htm:  { name: 'HTML 문서', extensions: ['htm', 'html'] },
        pptx: { name: 'PowerPoint 프레젠테이션', extensions: ['pptx'] },
        pdf:  { name: 'PDF 문서', extensions: ['pdf'] },
        txt:  { name: '텍스트 파일', extensions: ['txt'] }
      };
      return map[ext] ? [map[ext]] : [];
    }

    /* ZALNET_V78_NATIVE_WRITE_GUARD_START */
    let __zalnetNativeWriteOk = null;
    async function canUseNativeWrite() {
      if (__zalnetNativeWriteOk !== null) return __zalnetNativeWriteOk;
      if (!isTauriEnv()) { __zalnetNativeWriteOk = false; return false; }
      const tauri = getTauri();
      __zalnetNativeWriteOk = Boolean(tauri && tauri.core && typeof tauri.core.invoke === "function");
      return __zalnetNativeWriteOk;
    }
    /* ZALNET_V78_NATIVE_WRITE_GUARD_END */
    async function writeNativeBase64File(targetPath, base64, opts = {}) {
      const tauri = getTauri();
      const usePrompt = Boolean(opts && opts.prompt === true);
      const payload = usePrompt
        ? { filename: (opts && opts.fileName) || targetPath, base64, prompt: true }
        : { path: targetPath, base64, prompt: false };
      try {
        return await tauri.core.invoke("fs_write_bytes", payload);
      } catch (invokeErr) {
        if (String(invokeErr).includes("CANCELLED")) throw invokeErr;
        if (tauri && tauri.fs && (typeof tauri.fs.writeFile === "function" || typeof tauri.fs.writeBinaryFile === "function")) {
          const binary = atob(base64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          if (typeof tauri.fs.writeFile === "function") {
            await tauri.fs.writeFile(targetPath, bytes);
          } else {
            await tauri.fs.writeBinaryFile(targetPath, bytes);
          }
          return targetPath;
        }
        throw invokeErr;
      }
    }

    async function resolveNativeSaveTargetPath(fileName) {
      const tauri = getTauri();
      const dlDir = await getDownloadDir();
      const sep = dlDir.includes("\\") ? "\\" : "/";
      const defaultPath = `${dlDir.replace(/[\\/]+$/, "")}${sep}${fileName}`;

      if (launcherSettings.promptSavePath !== false && tauri && tauri.dialog && typeof tauri.dialog.save === "function") {
        try {
          const filters = buildSaveDialogFilters(fileName);
          const selected = await tauri.dialog.save({
            defaultPath,
            filters: filters.length > 0 ? filters : undefined
          });
          if (!selected) {
            return { cancelled: true, path: "" };
          }
          return { cancelled: false, path: String(selected), picked: true };
        } catch (dialogErr) {
          console.warn("[ZALNET] dialog.save 폴백 -> Rust 단일 저장 창 사용:", dialogErr);
          return { cancelled: false, path: defaultPath, picked: false, dialogFallback: true };
        }
      }
      const needRustPrompt = launcherSettings.promptSavePath !== false;
      return { cancelled: false, path: defaultPath, picked: false, dialogFallback: needRustPrompt };
    }

    