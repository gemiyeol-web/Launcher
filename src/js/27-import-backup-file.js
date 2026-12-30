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
          `백업 파일  ${fileNameHint}\n대상 앱  ${targetNames}\n\n현재 데이터를 이 백업으로 덮어씁니다. 실행 중인 앱은 다시 시작됩니다. 복원할까요?`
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
      if (!payload || (!payload.appsData && !payload.appsIdbData)) return showToast('복원 가능한 데이터가 없습니다.','warning');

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
          <input type="checkbox" value="${escapeHtml(appId)}" checked class="bk-check" />
          <span>${escapeHtml(labelName)}</span>
          <span class="font-mono text-[10px] text-inkmuted">${metaTxt}</span>
        `;
        listDiv.appendChild(lbl);
      }
      if(!listDiv.children.length)return showToast('복원 가능한 앱이 없습니다.','warning');
      panel.classList.remove('hidden');
    }

    async function restoreSelectedFromSnapshot(fileName, panelId) {
      const panel = document.getElementById(panelId);
      if (!panel) return;
      const checked = Array.from(panel.querySelectorAll('input[type="checkbox"]:checked')).map(cb => cb.value);
      if(!checked.length)return showToast('복원할 앱을 선택하세요.','warning');
      const payload = await getSnapshotPayload(fileName);
      await applyBackupPayload(payload, checked, fileName, true);
    }

    async function runBackupTask(button,task) {
      if(button.disabled)return;
      const original=button.textContent;
      button.disabled=true;
      button.textContent='처리 중…';
      try {await task()}
      catch(error){console.error(error);showToast('백업을 처리하지 못했습니다. 파일과 저장 위치를 확인하세요.','error')}
      finally{button.disabled=false;button.textContent=original}
    }
    const backupTabs=document.getElementById('bk-tabs');
    let backupKind='all';
    function setBackupKind(kind){
      backupKind=kind;
      for(const button of backupTabs.children)button.setAttribute('aria-pressed',String(kind===button.dataset.kind));
      let count=0;
      const items=document.querySelectorAll('#backup-list [data-backup-kind]');
      for(const item of items){
        item.hidden=kind!=='all' && item.dataset.backupKind!==kind;
        if(!item.hidden) count++;
      }
      document.getElementById('bk-count').textContent=count+'개';
      const empty=document.getElementById('bk-empty');
      if(empty)empty.hidden=count>0;
    }
    backupTabs.onclick=e=>{
      if(e.target.dataset.kind)setBackupKind(e.target.dataset.kind);
    };
    async function renderBackupList() {
      const listEl = document.getElementById('backup-list');
      let fileNames = [], info=Object.create(null);

      if (isTauriEnv()) {
        const dataDir = await getDataDir();
        const backupDir = await getBackupDir(false);
        const subFiles = await nativeListJson(backupDir);
        const rootFiles = (await nativeListJson(dataDir)).filter(f =>
          /^zalnet_(?:auto|backup|preupdate|suite_backup|exit_backup)_.*\.json$/i.test(f)
        );
        fileNames = Array.from(new Set([...subFiles, ...rootFiles]));
        const stats=dir=>getTauri().core.invoke('backup_file_info',{dir}).catch(()=>({}));
        const [root,sub]=await Promise.all([stats(dataDir),stats(backupDir)]);
        Object.assign(info,root,sub);
      } else {
        const existing = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
        fileNames = Object.keys(existing);
        for(const name of fileNames)info[name]=[new Blob([JSON.stringify(existing[name])]).size,Date.parse(existing[name]?.createdAt)];
      }

      const stamp=name=>info[name]?.[1]||extractBackupTimestamp(name);
      fileNames.sort((a,b)=>stamp(b)-stamp(a));
      listEl.innerHTML='<p id="bk-empty">표시할 백업이 없습니다. 전체 백업을 만들거나 JSON 파일을 불러오세요.</p>';
      fileNames.forEach((fileName, idx) => {
        const kind=fileName.startsWith('zalnet_exit_backup_')?'exit':fileName.startsWith('zalnet_auto_')?'auto':fileName.startsWith('zalnet_preupdate_')?'preupdate':'manual';
        const badgeLabel={auto:'자동',exit:'종료 시',preupdate:'업데이트 전',manual:'수동'}[kind];
        const date=stamp(fileName)?new Date(stamp(fileName)).toLocaleString('ko-KR',{year:'numeric',month:'2-digit',day:'2-digit',...((info[fileName]?.[1]||kind!=='auto')?{hour:'2-digit',minute:'2-digit',hour12:false}:{})}):'날짜 미상';
        const size=info[fileName]?formatFileSizeShort(info[fileName][0]):'';
        const panelId = `selective-panel-${idx}`;
        const safeName = escapeHtml(fileName);
        const item = document.createElement('div');
        item.dataset.backupKind=kind;
        item.className='bk-item';
        item.innerHTML=`<div class="bk-file">
            <span class="bk-badge">${badgeLabel}</span>
            <div><strong>${date}</strong><small>${size}</small>
              <p title="${safeName}">${safeName}</p>
            </div>
            <div class="bk-actions">
              <button type="button" data-toggle-sel aria-expanded="false" aria-controls="${panelId}">선택 복원</button>
              <button type="button" data-restore-all>전체 복원</button>
              <button type="button" data-delete-snap aria-label="${safeName} 삭제">삭제</button>
            </div>
          </div>
          <div id="${panelId}" class="bk-select hidden">
            <div class="selective-items"></div>
            <button type="button" class="pref-primary" data-restore-sel>선택한 앱 복원</button>
          </div>`;
        item.querySelector('[data-restore-all]').onclick = e=>runBackupTask(e.currentTarget,()=>restoreSnapshot(fileName));
        item.querySelector('[data-toggle-sel]').onclick = async e=>{
          const btn=e.currentTarget;
          await runBackupTask(btn,()=>toggleSelectivePanel(fileName,panelId));
          btn.setAttribute('aria-expanded',String(!item.querySelector('.bk-select').classList.contains('hidden')));
        };
        item.querySelector('[data-delete-snap]').onclick = e=>runBackupTask(e.currentTarget,()=>deleteSnapshot(fileName));
        item.querySelector('[data-restore-sel]').onclick = e=>runBackupTask(e.currentTarget,()=>restoreSelectedFromSnapshot(fileName,panelId));

        listEl.appendChild(item);
      });
      setBackupKind(backupKind);
    }

    async function restoreSnapshot(fileName) {
      const payload = await getSnapshotPayload(fileName);
      if(!payload)throw Error('Invalid backup');
      await applyBackupPayload(payload, null, fileName, true);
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

    