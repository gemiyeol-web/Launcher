async function importBackupFile(event) {
      const file = event.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const rawParsed = JSON.parse(text);
        await applyBackupPayload(rawParsed, null, file.name, true);
      } catch (e) {
        showToast(`유효하지 않은 백업 파일입니다: ${e.message}`, 'error');
      }
      event.target.value = '';
    }

    async function applyBackupPayload(rawPayload, selectedAppIds = null, fileNameHint = '', askConfirm = true) {
      if (launcherSettings.sandboxMode) {
        showToast('샌드박스 모드에서는 백업 복원을 실행할 수 없습니다. 설정에서 테스트 모드를 먼저 해제해 주세요.', 'error');
        return;
      }

      const payload = (rawPayload && rawPayload.detectedFormat)
        ? rawPayload
        : normalizeBackupPayload(rawPayload, fileNameHint);

      if (!payload || (!payload.appsData && !payload.appsIdbData)) {
        showToast('백업 데이터 형식을 인식할 수 없습니다. (ZALNET 백업 JSON 또는 {앱ID}_storage.json 파일 지원)', 'error');
        return;
      }

      const allPayloadAppIds = Array.from(new Set([
        ...Object.keys(payload.appsData || {}),
        ...Object.keys(payload.appsIdbData || {})
      ]));

      const targetIds = (selectedAppIds
        ? allPayloadAppIds.filter(id => selectedAppIds.includes(id))
        : allPayloadAppIds
      ).filter(id => !isBackupExcludedApp(id));

      if (targetIds.length === 0) {
        showToast('복원할 프로그램 데이터가 파일에 포함되어 있지 않습니다.', 'error');
        return;
      }

      const targetNames = targetIds
        .map(id => {
          const found = appsList.find(a => a.id === id);
          return found ? found.name : id;
        })
        .join(', ');

      if (askConfirm) {
        const ok = await showConfirm(
          '백업 데이터 복원',
          `대상 프로그램: ${targetNames}\n\n선택한 백업 데이터(LocalStorage + Excel IndexedDB)를 복원할까요?\n(실행 중인 프로그램은 새 데이터 반영을 위해 백그라운드에서 재시작됩니다.)`
        );
        if (!ok) return;
      }

      for (const appId of targetIds) {
        markAppExplicitlyReset(appId, false);

        if (payload.appsData && Object.prototype.hasOwnProperty.call(payload.appsData, appId)) {
          corruptReadGuard.delete(`storage:${appId}`);
          const data = payload.appsData[appId] || {};
          storageCache[appId] = JSON.parse(JSON.stringify(data));
          await writeAppStorageNow(appId);
        }

        if (payload.appsIdbData && Object.prototype.hasOwnProperty.call(payload.appsIdbData, appId)) {
          corruptReadGuard.delete(`idb:${appId}`);
          idbCache[appId] = JSON.parse(JSON.stringify(payload.appsIdbData[appId] || {}));
          await writeAppIdbNow(appId, false);
          pendingForceIdbRestore.add(appId);
        }

        if (runningAppIds.has(appId)) {
          await openOrSwitchApp(appId, true, true, true);
        }
      }

      if (!selectedAppIds && Array.isArray(payload.launcherConfig) && payload.launcherConfig.length > 0) {
        appsList = mergeDefaultApps(payload.launcherConfig);
        await saveLauncherConfig();
      }

      renderQuickTabs();
      await renderDashboard();
      closeModal('backup-modal');
      showToast(`[${targetNames}] 데이터 복원이 완료되었습니다.`);
    }

    async function getSnapshotPayload(fileName) {
      if (loadedSnapshotsCache[fileName]) return loadedSnapshotsCache[fileName];
      if (isTauriEnv()) {
        const tauri = getTauri();
        const backupDir = await getBackupDir(false);
        const subPath = await tauri.path.join(backupDir, fileName);
        let raw = '';
        try {
          raw = await nativeReadText(subPath);
        } catch (_) {
          const rootPath = await getFilePath(fileName);
          raw = await nativeReadText(rootPath);
        }
        loadedSnapshotsCache[fileName] = normalizeBackupPayload(JSON.parse(raw), fileName);
      } else {
        const existing = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
        loadedSnapshotsCache[fileName] = normalizeBackupPayload(existing[fileName], fileName);
      }
      return loadedSnapshotsCache[fileName];
    }

    async function toggleSelectivePanel(fileName, panelId) {
      const panel = document.getElementById(panelId);
      if (!panel) return;
      if (!panel.classList.contains('hidden')) {
        panel.classList.add('hidden');
        return;
      }
      const payload = await getSnapshotPayload(fileName);
      if (!payload || (!payload.appsData && !payload.appsIdbData)) return;

      const listDiv = panel.querySelector('.selective-items');
      listDiv.innerHTML = '';
      const allIds = Array.from(new Set([
        ...Object.keys(payload.appsData || {}),
        ...Object.keys(payload.appsIdbData || {})
      ]));

      for (const appId of allIds) {
        if (isBackupExcludedApp(appId)) continue;
        const matchedApp = appsList.find(a => a.id === appId) || (payload.launcherConfig || []).find(a => a.id === appId);
        const labelName = matchedApp ? matchedApp.name : appId;
        const keyCount = Object.keys((payload.appsData && payload.appsData[appId]) || {}).length;
        const idbStats = getIdbStats(payload.appsIdbData && payload.appsIdbData[appId]);
        const metaTxt = idbStats.storeCount > 0
          ? `(${keyCount}키 · IDB ${idbStats.recordCount}건)`
          : `(${keyCount}항목)`;

        const lbl = document.createElement('label');
        lbl.className = 'flex items-center gap-1.5 text-xs text-ink cursor-pointer';
        lbl.innerHTML = `
          <input type="checkbox" value="${escapeHtml(appId)}" checked class="accent-ink" />
          <span>${escapeHtml(labelName)}</span>
          <span class="font-mono text-[10px] text-inkmuted">${metaTxt}</span>
        `;
        listDiv.appendChild(lbl);
      }
      panel.classList.remove('hidden');
    }

    async function restoreSelectedFromSnapshot(fileName, panelId) {
      const panel = document.getElementById(panelId);
      if (!panel) return;
      const checked = Array.from(panel.querySelectorAll('input[type="checkbox"]:checked')).map(cb => cb.value);
      const payload = await getSnapshotPayload(fileName);
      await applyBackupPayload(payload, checked, fileName, true);
    }

    async function renderBackupList() {
      const listEl = document.getElementById('backup-list');
      let fileNames = [];

      if (isTauriEnv()) {
        const dataDir = await getDataDir();
        const backupDir = await getBackupDir(false);
        const subFiles = await nativeListJson(backupDir);
        const rootFiles = (await nativeListJson(dataDir)).filter(f =>
          /^zalnet_(?:auto|backup|preupdate|suite_backup)_.*\.json$/i.test(f)
        );
        fileNames = Array.from(new Set([...subFiles, ...rootFiles]));
      } else {
        const existing = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
        fileNames = Object.keys(existing);
      }

      fileNames.sort((a, b) => extractBackupTimestamp(b) - extractBackupTimestamp(a));

      if (fileNames.length === 0) {
        listEl.innerHTML = `<p class="text-inkmuted text-xs py-3">아직 생성된 백업 스냅샷이 없습니다. [🔍 기존 폴더 찾기] 또는 [📥 백업 파일 불러오기]로 기존 자료를 복원할 수 있습니다.</p>`;
        return;
      }

      listEl.innerHTML = '';
      fileNames.forEach((fileName, idx) => {
        const isAuto = fileName.startsWith('zalnet_auto_');
        const isPreUpdate = fileName.startsWith('zalnet_preupdate_');
        const badgeLabel = isAuto ? 'AUTO DAILY' : isPreUpdate ? 'PRE-UPDATE' : 'MANUAL';
        const badgeStyle = isAuto
          ? 'bg-artbluebg text-artblue border border-artblue/30'
          : isPreUpdate
            ? 'bg-amber-500/15 text-amber-600 border border-amber-500/35'
            : 'bg-subtle text-inksec border border-linelight';
        const panelId = `selective-panel-${idx}`;
        const safeName = escapeHtml(fileName);
        const item = document.createElement('div');
        item.className = 'border border-line px-3 py-2.5 flex flex-col bg-canvas gap-2 rounded';
        item.innerHTML = `
          <div class="flex justify-between items-center gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="font-mono text-[9px] px-1.5 py-0.5 rounded ${badgeStyle} font-bold shrink-0">
                  ${badgeLabel}
                </span>
                <span class="font-mono text-xs font-semibold text-ink truncate">${safeName}</span>
              </div>
            </div>
            <div class="flex gap-1.5 shrink-0">
              <button type="button" data-restore-all="1" class="h-7 px-2 btn-solid text-[11px] rounded">전체복원</button>
              <button type="button" data-toggle-sel="1" class="h-7 px-2 bg-surface border border-line text-ink text-[11px] hover:bg-subtle rounded">선택복원</button>
              <button type="button" data-delete-snap="1" class="h-7 px-2 bg-surface border border-line text-ink text-[11px] hover:bg-subtle rounded">삭제</button>
            </div>
          </div>
          <div id="${panelId}" class="hidden pt-2 border-t border-linelight flex flex-col gap-2">
            <div class="selective-items grid grid-cols-2 gap-1.5"></div>
            <div class="flex justify-end">
              <button type="button" data-restore-sel="1" class="h-7 px-3 bg-artblue text-white text-[11px] font-medium hover:opacity-90 rounded">
                선택한 프로그램만 복원 실행
              </button>
            </div>
          </div>
        `;

        item.querySelector('[data-restore-all]').onclick = () => restoreSnapshot(fileName);
        item.querySelector('[data-toggle-sel]').onclick = () => toggleSelectivePanel(fileName, panelId);
        item.querySelector('[data-delete-snap]').onclick = () => deleteSnapshot(fileName);
        item.querySelector('[data-restore-sel]').onclick = () => restoreSelectedFromSnapshot(fileName, panelId);

        listEl.appendChild(item);
      });
    }

    async function restoreSnapshot(fileName) {
      const payload = await getSnapshotPayload(fileName);
      if (payload) await applyBackupPayload(payload, null, fileName, true);
    }

    async function deleteSnapshot(fileName) {
      const ok = await showConfirm('백업 삭제', `${fileName} 백업을 삭제할까요?`);
      if (!ok) return;

      delete loadedSnapshotsCache[fileName];
      if (isTauriEnv()) {
        const tauri = getTauri();
        const backupDir = await getBackupDir(false);
        const fullPath = await tauri.path.join(backupDir, fileName);
        await nativeRemoveFile(fullPath);
        const rootPath = await getFilePath(fileName);
        await nativeRemoveFile(rootPath);
      } else {
        const existing = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
        delete existing[fileName];
        window.localStorage.setItem('zalnet_snapshots', JSON.stringify(existing));
      }
      await renderBackupList();
      showToast('백업 스냅샷이 삭제되었습니다.');
    }

    