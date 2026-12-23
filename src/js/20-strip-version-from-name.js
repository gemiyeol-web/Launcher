function stripVersionFromName(rawName) {
      return (rawName || '').replace(/\s*(?:ver(?:sion)?\.?\s*|v)\d+(?:[._]\d+)+$/i, '').trim();
    }

    function extractTitleFromHtml(htmlCode) {
      const titleMatch = htmlCode.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (titleMatch && titleMatch[1]) {
        return stripVersionFromName(titleMatch[1].replace(/<[^>]+>/g, '').trim());
      }
      return '';
    }

    function detectVersionFromHtml(htmlCode, rawUrl) {
      const metaMatch = htmlCode.match(/<meta[^>]+name=["']version["'][^>]+content=["']([^"']+)["']/i);
      if (metaMatch && metaMatch[1]) {
        const clean = metaMatch[1].trim().replace(/^v/i, '');
        return 'V' + clean.toUpperCase();
      }

      const titleMatch = htmlCode.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (titleMatch) {
        const verInTitle = titleMatch[1].match(/(?:ver(?:sion)?\.?\s*|v)(\d+(?:[._]\d+)+)/i);
        if (verInTitle) {
          return 'V' + verInTitle[1].replace(/_/g, '.');
        }
      }

      const headerBlocks = htmlCode.match(/<(?:h1|h2|h3|header|span|div)[^>]*>[\s\S]{0,120}?<\/(?:h1|h2|h3|header|span|div)>/gi) || [];
      for (const block of headerBlocks.slice(0, 40)) {
        const textOnly = block.replace(/<[^>]+>/g, ' ').trim();
        const verMatch = textOnly.match(/(?:ver(?:sion)?\.?\s*|v)(\d+(?:[._]\d+)+)/i);
        if (verMatch) {
          return 'V' + verMatch[1].replace(/_/g, '.');
        }
      }

      try {
        const decodedUrl = decodeURIComponent(rawUrl);
        const fileName = decodedUrl.split('/').pop() || '';
        const fileVer = fileName.match(/(?:ver(?:sion)?\.?\s*|v)(\d+(?:[._]\d+)+)/i);
        if (fileVer) {
          return 'V' + fileVer[1].replace(/_/g, '.');
        }
      } catch (e) {}

      return null;
    }

    function toRawGitHubUrl(url) {
      let clean = (url || '').trim();
      if (clean.includes('github.com/') && clean.includes('/blob/')) {
        clean = clean
          .replace('https://github.com/', 'https://raw.githubusercontent.com/')
          .replace('http://github.com/', 'https://raw.githubusercontent.com/')
          .replace('/blob/', '/');
      }
      return clean;
    }

    function toWebGitHubUrl(url) {
      const clean = (url || '').trim();
      const match = clean.match(/^https?:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
      if (match) {
        return `https://github.com/${match[1]}/${match[2]}/blob/${match[3]}/${match[4]}`;
      }
      return clean;
    }

    function openAppGitHub(appId) {
      const app = appsList.find(a => a.id === appId);
      if (!app || !app.rawUrl) {
        showToast('등록된 GitHub 주소가 없습니다.', 'error');
        return;
      }
      openExternalUrl(toWebGitHubUrl(app.rawUrl));
    }

    /* GitHub 메타데이터 병렬 조회 (8초 타임아웃) + 오프라인 대비 CDN 사전 캐싱 */
    let manualUpdateCheck = null;

    function showUpdateStatus(message, failed = false) {
      const result = document.getElementById('settings-update-result');
      result.hidden = false;
      result.textContent = message;
      showToast(message, failed ? 'error' : 'info');
    }

    function setUpdateBusy(busy) {
      const label = document.getElementById('settings-update-label');
      label.textContent = busy ? '확인 중…' : '업데이트 지금 확인';
      for (const id of ['settings-check-updates', 'btn-sync-all']) {
        const button = document.getElementById(id);
        button.disabled = busy;
        button.setAttribute('aria-busy', String(busy));
      }
      document.getElementById('btn-sync-all').classList.toggle('animate-spin', busy);
    }

    async function checkAllApps(manual) {
      const ids = appsList.map(app => app.id);
      const result = [];
      // Check one repository first so the rest can respect a shared rate limit.
      for (let i=0; i<ids.length;) {
        const batch=ids.slice(i,i+(i ? 3 : 1));
        result.push(...await Promise.all(batch.map(id=>checkAppUpdateInBackground(id,manual))));
        i+=batch.length;
      }
      const ok = result.filter(Boolean).length;
      const failures = ids.flatMap((id,i)=>result[i]?[]:[(appsList.find(a=>a.id===id)?.name||id)+' · '+(updateErrors.get(id)||'주소 확인 필요')]);
      const summary = { time: Date.now(), ok, total: ids.length, failures };
      window.__deskSync = summary;
      refreshAppUpdateReadyBanner();
      await renderDashboard();
      return summary;
    }

    async function checkDesktopAndApps() {
      if (isOfflineNow()) {
        showUpdateStatus('오프라인 상태입니다. 인터넷 연결 후 다시 확인해 주세요.', true);
        return;
      }
      setUpdateBusy(true);
      try {
        showUpdateStatus('GitHub에서 런처와 앱 업데이트를 확인하고 있습니다.');
        const [desktop, apps] = await Promise.allSettled([
          Promise.resolve().then(() => window.checkDesktopLauncherUpdate?.(true)),
          checkAllApps(true)
        ]);
        const state = desktop.status === 'fulfilled' ? desktop.value : 'unavailable';
        const launcherMessage = {
          saved: '새 런처를 저장했습니다. 완전히 종료한 뒤 다시 실행하면 적용됩니다.',
          current: '런처가 최신 상태입니다.',
          unavailable: '런처 확인에 실패했습니다. 잠시 후 다시 시도해 주세요.'
        }[state] || '런처 자체 업데이트는 데스크톱 앱에서 확인할 수 있습니다.';
        const failed = !['saved', 'current'].includes(state) ||
          apps.status === 'rejected' || apps.value.ok !== apps.value.total;
        const available = Object.keys(appUpdateAvailable).length;
        const appMessage = apps.status === 'fulfilled'
          ? `앱 ${apps.value.ok}/${apps.value.total}개 확인 · 업데이트 가능 ${available}개`
          : '앱 업데이트 확인에 실패했습니다.';
        const api=window.deskGitHubRevisions;
        const details = [...api.errors].filter(([url])=>url.includes('/Launcher/')).map(([,message])=>message);
        const note=api.usedFallback() ? 'GitHub 원본으로 대체 확인' : '';
        const failures=apps.status==='fulfilled' ? apps.value.failures : [api.describe(apps.reason)];
        const reason=state==='unavailable' && !details.length ? '런처 파일 검증 또는 로컬 저장 상태를 확인해 주세요.' : '';
        const extra=[note,api.limitNotice(),reason,...(failed ? [...failures,...details].map(msg=>msg.replace(api.limitNotice()+' · ','')) : [])].filter(Boolean);
        showUpdateStatus(launcherMessage + ' ' + appMessage + (extra.length?' · '+[...new Set(extra)].join(' / '):''), failed);
      } catch (error) {
        console.error('업데이트 확인 오류', error);
        showUpdateStatus('업데이트 확인 중 오류가 발생했습니다. 다시 시도해 주세요.', true);
      } finally {
        setUpdateBusy(false);
      }
    }

    function syncAllMetadataFromGitHub(showFeedback = false) {
      if (manualUpdateCheck) return manualUpdateCheck;
      if (!showFeedback) return isOfflineNow() ? Promise.resolve() : checkAllApps(false);
      manualUpdateCheck = checkDesktopAndApps().finally(() => { manualUpdateCheck = null; });
      return manualUpdateCheck;
    }

    async function closeRunningAppSilently(appId) {
      runningAppIds.delete(appId);
      openTabOrder = openTabOrder.filter(id => id !== appId);
      const frame = document.getElementById(`frame-${appId}`);
      if (frame) frame.remove();
      if (blobUrls[appId]) {
        URL.revokeObjectURL(blobUrls[appId]);
        delete blobUrls[appId];
      }
      if (activeViewId === appId) {
        activeViewId = 'dashboard';
        document.getElementById('dashboard-view').classList.remove('hidden');

      }
    }

    async function createPreUpdateBackup(labelId, targetAppIds = []) {
      try {
        await syncAndFlushBeforeBackup(targetAppIds);
        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const safeLabel = String(labelId || 'batch').replace(/[^a-zA-Z0-9_-]/g, '_');
        const fileName = `zalnet_preupdate_${safeLabel}_${stamp}.json`;
        const payload = await buildBackupPayload();
        payload.reason = 'pre-update-auto-backup';
        payload.updatedApps = targetAppIds;

        if (isTauriEnv()) {
          const tauri = getTauri();
          const backupDir = await getBackupDir(true);
          const fullPath = await tauri.path.join(backupDir, fileName);
          await nativeWriteText(fullPath, JSON.stringify(payload));
          const allFiles = await nativeListJson(backupDir);
          const preFiles = allFiles
            .filter(name => name.startsWith('zalnet_preupdate_') && name.endsWith('.json'))
            .sort((a, b) => extractBackupTimestamp(b) - extractBackupTimestamp(a));
          for (const oldFile of preFiles.slice(10)) {
            await nativeRemoveFile(await tauri.path.join(backupDir, oldFile));
          }
        } else {
          const existing = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
          existing[fileName] = payload;
          window.localStorage.setItem('zalnet_snapshots', JSON.stringify(existing));
        }
      } catch (e) {
        console.warn('[ZALNET] 업데이트 전 자동 백업 경고:', e);
      }
    }

    async function updateSingleAppCache(appId, btnEl) {
      const app = appsList.find(a => a.id === appId);
      if (!app || updatingAppLocks.has(appId)) return;

      updatingAppLocks.add(appId);
      if (btnEl) {
        btnEl.disabled = true;
        btnEl.innerText = 'UPDATING...';
      }

      let updateSucceeded = false;
      let wasRunning = false;
      let errorMsg = '';

      try {
        const rawUrl = toRawGitHubUrl(app.rawUrl);
        let cached = await readAppHtmlCache(app.id);
        if (!appUpdateAvailable[app.id] && cached) {
          await checkAppUpdateInBackground(app.id, true);
        }
        const ready = appUpdateAvailable[app.id];
        if (!ready && cached) {
          const reason=updateErrors.get(app.id);
          showToast('['+app.name+'] '+(reason||'최신 버전입니다.'),reason?'error':'info');
          return;
        }
        const htmlCode = ready?.rawUrl === rawUrl ? ready.cachedHtml :
          await window.deskGitHubRevisions.download(rawUrl, await window.deskGitHubRevisions.revision(rawUrl));

        if (runningAppIds.has(app.id)) {
          wasRunning = true;
          await createPreUpdateBackup(app.id, [app.id]);
          await closeRunningAppSilently(app.id);
        }

        await writeAppHtmlCache(app.id, htmlCode);
        precacheAppVendorAssets(htmlCode);
        if (!app.versionManual) {
          const detectedVer = detectVersionFromHtml(htmlCode, rawUrl);
          if (detectedVer) {
            app.version = detectedVer;
          } else if (app.version === 'CHECKING...' || app.version === 'AUTO') {
            app.version = 'LATEST';
          }
        }
        app.lastUpdated = getTodayDateString();
        delete appUpdateAvailable[app.id];

        await saveLauncherConfig();
        updateSucceeded = true;
      } catch (err) {
        errorMsg = err && err.message ? err.message : String(err);
      } finally {
        updatingAppLocks.delete(appId);
        updateHeaderViewControls();
        renderQuickTabs();
        await renderDashboard();
      }

      if (updateSucceeded) {
        if (wasRunning) {
          showToast(`[${app.name}] 기존 데이터를 자동 백업하고 종료한 뒤 업데이트가 완료되었습니다.`);
        } else {
          showToast(`[${app.name}] 업데이트가 완료되었습니다.`);
        }
      } else {
        showToast(`[${app.name}] 업데이트 실패: ${errorMsg}`, 'error');
      }
    }

    