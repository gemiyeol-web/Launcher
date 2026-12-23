async function getAppPrevHtmlCachePath(appId) {
      const tauri = getTauri();
      const cacheDir = await getFilePath('cache');
      try {
        await tauri.core.invoke('open_folder_silent_ensure', { path: cacheDir });
      } catch (e) {
        if (tauri.fs && tauri.fs.mkdir) {
          try { await tauri.fs.mkdir(cacheDir, { recursive: true }); } catch (_) {}
        }
      }
      return await tauri.path.join(cacheDir, `${appId}.prev.html`);
    }

/* Tauri keeps using its disk cache. Browser preview can outgrow the localStorage quota. */
async function deskCache(op,key,value) {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('zalnet_launch_assets_v1',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('pages');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      try {
        const tx=db.transaction('pages',op==='get'?'readonly':'readwrite');
        const store=tx.objectStore('pages');
        const task=op==='put'?store.put(value,key):store[op](key);
        tx.oncomplete=()=>{db.close();resolve(task.result)};
        tx.onabort=()=>{db.close();reject(tx.error)};
      } catch(e){db.close();reject(e)}
    }
  });
}
async function deskCacheRead(key){
  try{const found=localStorage.getItem(key);if(found)return found}catch(_){}
  try{return await deskCache('get',key)||''}catch(_){return ''}
}
async function deskCacheWrite(key,html){
  try{
    await deskCache('put',key,html);
    localStorage.removeItem(key);
  }catch(_){
    try{localStorage.setItem(key,html)}catch(e){
      console.warn('[ZalnetDesk] HTML 캐시 저장 실패',e);
      if(!deskCacheWrite.warned){deskCacheWrite.warned=true;showToast('앱 캐시 저장 공간이 부족합니다. 기존 앱 캐시는 유지됩니다.','error')}
    }
  }
}
async function deskCacheClear(key){
  try{localStorage.removeItem(key)}catch(_){}
  try{await deskCache('delete',key)}catch(_){}
}
function checkAppDocument(html){
 if(!/<(?:!doctype\s+html|html|head|body|script|main|div|section)\b/i.test(html))throw new Error('앱 HTML을 받지 못했습니다. 저장소 주소와 연결을 확인하세요.');
 return html;
}

    async function readAppPrevHtmlCache(appId) {
      if (isTauriEnv()) {
        try {
          const prevFile = await getAppPrevHtmlCachePath(appId);
          const diskHtml = await nativeReadText(prevFile);
          if (diskHtml) return diskHtml;
        } catch (_) {}
      }
      try {
        return await deskCacheRead(`${PREV_HTML_CACHE_PREFIX}${appId}`);
      } catch (_) {
        return '';
      }
    }

    async function writeAppPrevHtmlCache(appId, htmlContent) {
      if (!htmlContent) return;
      if (isTauriEnv()) {
        try {
          const prevFile = await getAppPrevHtmlCachePath(appId);
          await nativeWriteText(prevFile, htmlContent);
          return;
        } catch (_) {}
      }
      try {
        await deskCacheWrite(`${PREV_HTML_CACHE_PREFIX}${appId}`,htmlContent);
      } catch (_) {}
    }

    async function removeAppPrevHtmlCache(appId) {
      try { await deskCacheClear(`${PREV_HTML_CACHE_PREFIX}${appId}`); } catch (_) {}
      if (isTauriEnv()) {
        try {
          const prevFile = await getAppPrevHtmlCachePath(appId);
          await nativeRemoveFile(prevFile);
        } catch (_) {}
      }
    }

    async function rollbackAppFromModal() {
      const appId = document.getElementById('edit-app-id').value;
      const app = appsList.find(a => a.id === appId);
      if (!app) return;

      const prevHtml = await readAppPrevHtmlCache(appId);
      if (!prevHtml) {
        showToast('복구할 직전 버전 캐시가 없습니다.', 'error');
        return;
      }

      const ok = await showConfirm(
        '직전 버전으로 롤백',
        `'${app.name}' 프로그램을 업데이트 직전 버전으로 되돌릴까요?\n(저장된 작업 데이터는 유지되며, 현재 버전은 다시 되돌릴 수 있게 교체 보관됩니다.)`
      );
      if (!ok) return;

      const curHtml = await readAppHtmlCache(appId);
      if (runningAppIds.has(appId)) {
        await syncAndFlushBeforeBackup([appId]);
        await closeRunningAppSilently(appId);
      }

      await writeAppHtmlCache(appId, prevHtml, false);
      if (curHtml && curHtml !== prevHtml) {
        await writeAppPrevHtmlCache(appId, curHtml);
      }

      if (!app.versionManual) {
        const ver = detectVersionFromHtml(prevHtml, toRawGitHubUrl(app.rawUrl));
        if (ver) app.version = ver;
      }
      delete appUpdateAvailable[appId];
      appLastCheckedAt[appId] = Date.now();
      await saveLauncherConfig();

      closeModal('edit-modal');
      await openOrSwitchApp(appId, false);
      showToast(`[${app.name}] 직전 버전으로 롤백 완료!`);
    }

    /* 12-D. 백그라운드 업데이트 확인 및 알림 배너 */
    const updateChecks = new Map();

    const updateErrors = new Map();
    async function checkAppRevision(app) {
      updateErrors.delete(app.id);
      const appId = app.id;
      const rawUrl = toRawGitHubUrl(app.rawUrl);
      if (!rawUrl) return false;
      const cache = await readAppHtmlCache(appId);
      const revisions = window.deskGitHubRevisions;
      const sha = await revisions.revision(rawUrl);
      if (rawUrl !== toRawGitHubUrl(app.rawUrl)) return false;
      appLastCheckedAt[appId] = Date.now();
      try {
        localStorage.setItem('desk.remoteCheck.' + appId, JSON.stringify({ url: rawUrl, time: Date.now() }));
      } catch (_) {}
      if (!cache) return true;
      if (sha && await revisions.hash(cache) === sha) {
        delete appUpdateAvailable[appId];
        return true;
      }
      if (sha && appUpdateAvailable[appId]?.sha === sha && appUpdateAvailable[appId].rawUrl === rawUrl) return true;
      const html = await revisions.download(rawUrl, sha);
      if (rawUrl !== toRawGitHubUrl(app.rawUrl)) return false;
      if (html !== cache) {
        const version = app.versionManual ? null : detectVersionFromHtml(html, rawUrl);
        appUpdateAvailable[appId] = {
          nextVersion: version && version !== app.version ? version : 'NEW',
          cachedHtml: html, sha, rawUrl
        };
        delete dismissedUpdateBannerFor[appId];
      } else {
        delete appUpdateAvailable[appId];
      }
      return true;
    }

    function checkAppUpdateInBackground(appId, manual = false) {
      const app = appsList.find(item => item.id === appId);
      if (!app || isOfflineNow()) return Promise.resolve(false);
      let last;
      try { last = JSON.parse(localStorage.getItem('desk.remoteCheck.' + appId)); } catch (_) {}
      if (!manual && (!/^https:\/\/raw\.githubusercontent\.com\//i.test(toRawGitHubUrl(app.rawUrl)) ||
          (last?.url === toRawGitHubUrl(app.rawUrl) && Date.now() - last.time < 6 * 60 * 60 * 1000))) {
        return Promise.resolve(true);
      }
      if (!updateChecks.has(appId)) {
        const check = checkAppRevision(app).then(async ok => {
          if (ok) {
            updateOfflineBadgeUI(false);
            refreshAppUpdateReadyBanner();
            if (activeViewId === 'dashboard' && !manual) await renderDashboard();
          }
          return ok;
        }).catch(error => {
          updateErrors.set(appId, window.deskGitHubRevisions.describe(error));
          try { localStorage.removeItem('desk.remoteCheck.'+appId); } catch {}
          return false;
        }).finally(() => updateChecks.delete(appId));
        updateChecks.set(appId, check);
      }
      return updateChecks.get(appId);
    }

    function chooseDeskHtml() {
      const picker = document.createElement('input');
      picker.type = 'file';
      picker.accept = '.html,.htm';
      picker.onchange = () => {
        if (picker.files[0]) installDeskHtml(picker.files[0]).catch(err => showToast(err.message));
      };
      picker.click();
    }

    async function installDeskHtml(file) {
      const name = file.name.replace(/ \(\d+\)(?=\.html?$)/i,'').toLowerCase();
      const matches = appsList.filter(app => {
        try { return new URL(toRawGitHubUrl(app.rawUrl)).pathname.split('/').pop().toLowerCase() === name; }
        catch (_) { return false; }
      });
      if (matches.length !== 1) throw Error('등록된 앱의 GitHub 원본 파일명으로 선택하세요. 예: beurerdesk.html');
      const app = matches[0], id = app.id;
      if (file.size > 32*1024*1024) throw Error('32MB 이하의 HTML 파일을 선택하세요.');
      const html = checkAppDocument(await file.text());
      if (!/<html\b/i.test(html) || !/<script\b/i.test(html) || /<meta[^>]+(?:github-request-id|octolytics-host)/i.test(html))
        throw Error('GitHub 파일 화면에서 Download raw file로 받은 앱 HTML을 선택하세요.');
      if (!await showConfirm('앱 HTML 설치', app.name+'에 '+file.name+'을 설치합니다. 앱 데이터에 접근할 수 있으므로 신뢰하는 원본만 설치하세요. 기존 업무 데이터는 유지됩니다.')) return;
      if (document.getElementById('frame-'+id) || updatingAppLocks.has(id))
        throw Error('해당 앱을 종료하고 업데이트가 끝난 후 다시 시도하세요.');
      updatingAppLocks.add(id);
      try {
        await writeAppHtmlCache(id, html, true);
        if (await readAppHtmlCache(id) !== html) throw Error('설치 파일을 저장하지 못했습니다.');
        if (window.deskPackagedApps?.[id]) app.packagedSource = window.deskPackagedApps[id].build;
        if (!app.versionManual) app.version = detectVersionFromHtml(html,app.rawUrl) || 'LOCAL';
        app.lastUpdated = getTodayDateString();
        delete app.pendingSourceRefresh;
        delete appUpdateAvailable[id];
        await saveLauncherConfig();
        await renderDashboard();
        showToast(app.name+' 설치 완료');
      } finally { updatingAppLocks.delete(id); }
    }

    const firstDownloads = new Map();
    async function installMissingApps() {
      if (!isTauriEnv() || !navigator.onLine) return;
      const queue = appsList.filter(a=>Object.hasOwn(deskGitHubSources,a.id) &&
        toRawGitHubUrl(a.rawUrl)===toRawGitHubUrl(deskGitHubSources[a.id]));
      let installed=0,failed=0;
      async function worker(){
        while(queue.length){
          const app=queue.shift(), id=app.id, url=toRawGitHubUrl(app.rawUrl);
          if(firstDownloads.has(id)) continue;
          const job=(async()=>{
            if(await readAppHtmlCache(id) || updatingAppLocks.has(id))return;
            const api=window.deskGitHubRevisions;
            const html=await api.download(url,await api.revision(url));
            if(updatingAppLocks.has(id)||!appsList.includes(app)||toRawGitHubUrl(app.rawUrl)!==url||await readAppHtmlCache(id))return;
            await writeAppHtmlCache(id,html,false);
            if(!app.versionManual)app.version=detectVersionFromHtml(html,url)||'LATEST';
            app.lastUpdated=getTodayDateString();
            delete app.pendingSourceRefresh;
            installed++;
          })().catch(()=>{failed++}).finally(()=>firstDownloads.delete(id));
          firstDownloads.set(id,job);
          await job;
        }
      }
      await Promise.all([worker(),worker()]);
      if(installed){await saveLauncherConfig();if(activeViewId==='dashboard')await renderDashboard();}
      if(failed)showToast(`기본 앱 ${failed}개를 받지 못했습니다. 해당 앱을 열면 다시 시도합니다.`);
    }

    