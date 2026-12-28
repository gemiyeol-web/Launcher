function isDeskVisible(id) {
  return id === activeViewId || !!document.getElementById('frame-'+id)?.classList.contains('active');
}
function syncDeskFrame(frame) {
  const doc=frame.contentDocument;
  if(!frame.isConnected || !doc?.head) return;
  const paused=document.hidden || !frame.classList.contains('active');
  const root=doc.documentElement;
  const resume=!paused && root.hasAttribute('data-desk-paused');
  if(paused && !doc.getElementById('desk-pause-style')) {
    const style=doc.createElement('style');
    style.id='desk-pause-style';
    style.textContent='html[data-desk-paused] *,html[data-desk-paused] *::before,html[data-desk-paused] *::after{animation-play-state:paused!important}';
    doc.head.append(style);
  }
  root.toggleAttribute('data-desk-paused',paused);
  if(!paused) window.refreshDeskFrame?.(frame);
  if(resume) frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('desk-resume'));
}
function observeDeskFrame(frame) {
  new MutationObserver(()=>syncDeskFrame(frame)).observe(frame,{attributes:true,attributeFilter:['class']});
}
document.addEventListener('visibilitychange',()=>document.querySelectorAll('.app-frame').forEach(syncDeskFrame));

async function openOrSwitchApp(appId, forceReload = false, skipPreSync = false, backgroundOnly = false) {
      const app = appsList.find(a => a.id === appId);
      if (!app) return;

      if (openingAppLocks.has(appId)) return;
      openingAppLocks.add(appId);

      try {
        if (!backgroundOnly) {
          activeViewId = appId;
          document.getElementById('dashboard-view').classList.add('hidden');

          updateHeaderViewControls();
        }

        const container = document.getElementById('workspaces-container');
        let frame = document.getElementById(`frame-${appId}`);

        if (!frame || forceReload) {
          const priorFrame=frame;
          if (!backgroundOnly) {
            showToast(`[${app.name}] 프로그램을 준비하는 중...`);
          }
          const rawUrl = toRawGitHubUrl(app.rawUrl);
          if(firstDownloads.has(appId)) await firstDownloads.get(appId);
          const cachedHtml = await loadPackagedApp(app, rawUrl, await readAppHtmlCache(appId));
          let htmlCode = '';
          let usedOfflineFallback = false;
          let offlineInlinedCount = 0;
          if (cachedHtml) {
            htmlCode = cachedHtml;
            usedOfflineFallback = isOfflineNow();
            if (!usedOfflineFallback) {
              precacheAppVendorAssets(htmlCode);
              if (forceReload || launcherSettings.updateMode !== 'manual') {
                setTimeout(() => checkAppUpdateInBackground(appId, forceReload), 1200);
              }
            }
          } else if (isOfflineNow()) {
            throw new Error('오프라인 상태이며 로컬 캐시가 없습니다. 인터넷 연결 시 1회 이상 실행해 주세요.');
          } else {
            try {
              const reqUrl = forceReload ? `${rawUrl}${rawUrl.includes('?')?'&':'?'}t=${Date.now()}` : rawUrl;
              const reqCache = forceReload ? 'no-store' : 'no-cache';
              const res = await fetchWithTimeout(reqUrl, { cache: reqCache }, 8000);
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              htmlCode = checkAppDocument(await res.text());
              updateOfflineBadgeUI(false);
              appLastCheckedAt[appId] = Date.now();

              const changedFromCache = !cachedHtml || htmlCode !== cachedHtml;
              if (changedFromCache) {
                await writeAppHtmlCache(appId, htmlCode, true);
                app.lastUpdated = getTodayDateString();
              }
              precacheAppVendorAssets(htmlCode);
              delete appUpdateAvailable[appId];
              delete dismissedUpdateBannerFor[appId];

              let verChanged = false;
              if (!app.versionManual) {
                const detectedVer = detectVersionFromHtml(htmlCode, rawUrl);
                if (detectedVer && app.version !== detectedVer) {
                  app.version = detectedVer;
                  verChanged = true;
                }
              }
              if (changedFromCache || verChanged || app.pendingSourceRefresh) {
                delete app.pendingSourceRefresh;
                await saveLauncherConfig();
              }
            } catch (fetchErr) {
              if (cachedHtml) {
                htmlCode = cachedHtml;
                usedOfflineFallback = true;
                updateOfflineBadgeUI();
              } else {
                throw fetchErr;
              }
            }
          }

          if (usedOfflineFallback || isOfflineNow()) {
            const vendorResult = await inlineCachedVendorAssets(htmlCode);
            htmlCode = vendorResult.html;
            offlineInlinedCount = vendorResult.inlinedCount;
          }

          if (priorFrame && !priorFrame.isConnected) return;
          if (priorFrame && !skipPreSync) await syncAndFlushBeforeBackup([appId]);
          const initialStore = await preloadAppStorage(appId);
          const initialIdb = await preloadAppIdb(appId);
          const forceIdb = pendingForceIdbRestore.has(appId);
          pendingForceIdbRestore.delete(appId);

          if (Object.keys(initialIdb || {}).length > 0 || forceIdb) {
            pendingHydratePayloads[appId] = { idbData: initialIdb, forceRestore: forceIdb };
          } else {
            delete pendingHydratePayloads[appId];
          }

          const bridgedHtml = injectLauncherBridgeIntoHtml(
            htmlCode,
            appId,
            initialStore,
            initialIdb,
            forceIdb,
            !!launcherSettings.sandboxMode
          );
          const useSrcdoc = (typeof location !== "undefined" && location.protocol === "file:");
          if(priorFrame && !priorFrame.isConnected)return;
          const oldUrl=blobUrls[appId];
          frame = document.createElement("iframe");
          frame.id = `frame-${appId}`;
          frame.className = "app-frame";
          if (useSrcdoc) {
            frame.srcdoc = bridgedHtml;
          } else {
            const blob = new Blob([bridgedHtml], { type: "text/html;charset=utf-8" });
            const blobUrl = URL.createObjectURL(blob);
            blobUrls[appId] = blobUrl;
            frame.src = blobUrl;
          }
          observeDeskFrame(frame);
          frame.onload = () => {
            syncDeskFrame(frame);
            window.zalnetDesktopAppearance?.applyTo(frame.contentDocument, appId);
            window.refreshDeskPalette?.(frame);
            try {
              if (frame.contentWindow) {
                frame.contentWindow.postMessage(getThemePayloadForApp(appId), '*');
              }
            } catch (_) {}
            if (activeViewId === appId) {
              refreshSharedExcelBanner();
            }
          };
          if (priorFrame) priorFrame.remove();
          container.appendChild(frame);
          if(oldUrl){URL.revokeObjectURL(oldUrl); if(blobUrls[appId]===oldUrl)delete blobUrls[appId]}
          runningAppIds.add(appId);
          sleepingAppIds.delete(appId);
          if (!openTabOrder.includes(appId)) {
            openTabOrder.push(appId);
          }

          if (usedOfflineFallback && !backgroundOnly) {
            const libMsg = offlineInlinedCount > 0 ? ` (로컬 라이브러리 ${offlineInlinedCount}개 로드)` : '';
            showToast(`[${app.name}] 오프라인 캐시 모드로 즉시 실행했습니다.${libMsg}`);
          }
        }

        appLastActiveAt[appId] = Date.now();
        if (!backgroundOnly && activeViewId===appId) {
          document.querySelectorAll('.app-frame').forEach(f => f.classList.toggle('active',f===frame));
          updateHeaderViewControls();
          refreshSharedExcelBanner();
          refreshAppUpdateReadyBanner();
          renderQuickTabs();
          saveLastSessionState();
        } else if(!backgroundOnly){renderQuickTabs();updateHeaderViewControls();if(activeViewId==='dashboard')renderDashboard();}
      } catch (err) {
        if (!backgroundOnly && activeViewId===appId) {
          showToast(`[${app.name}] 실행 실패: ${err.message}`, 'error');
          const prior=document.getElementById('frame-'+appId);if(prior){document.querySelectorAll('.app-frame').forEach(n=>n.classList.toggle('active',n===prior));updateHeaderViewControls();renderQuickTabs();}else showDashboard();
        }
      } finally {
        openingAppLocks.delete(appId);
      }
    }

    async function closeRunningApp(appId, event) {
      if (event) event.stopPropagation();
      const app = appsList.find(a => a.id === appId);
      if (!app) return;

      await syncAndFlushBeforeBackup([appId]);
      if (!launcherSettings.sandboxMode && !isBackupExcludedApp(appId) && (isDirtyForBackup || !lastAutoBackupLabel)) {
        await runAutoDailyBackup(isDirtyForBackup);
      }

      const wasSleeping = sleepingAppIds.has(appId);
      runningAppIds.delete(appId);
      sleepingAppIds.delete(appId);
      openTabOrder = openTabOrder.filter(id => id !== appId);
      const frame = document.getElementById(`frame-${appId}`);
      if (frame) frame.remove();
      if (blobUrls[appId]) {
        URL.revokeObjectURL(blobUrls[appId]);
        delete blobUrls[appId];
      }

      if (activeViewId === appId) {
        const fallbackId = openTabOrder.find(id => runningAppIds.has(id)) || openTabOrder[openTabOrder.length - 1];
        if (fallbackId) {
          await openOrSwitchApp(fallbackId, false);
        } else {
          showDashboard();
        }
      } else {
        updateHeaderViewControls();
        renderQuickTabs();
        await renderDashboard();
      }
      saveLastSessionState();
      showToast(wasSleeping ? `[${app.name}] 절전 탭을 닫았습니다.` : `[${app.name}] 프로그램이 저장 후 종료되었습니다.`);
    }

    async function closeAllRunningApps() {
      const count = openTabOrder.length;
      if (count === 0) return;

      const ok = await showConfirm(
        '실행 중인 프로그램 전체 닫기',
        `현재 열려 있는 ${count}개의 프로그램을 모두 종료할까요?\n(작업 데이터와 당일 자동 백업이 최신 상태로 안전하게 저장됩니다.)`
      );
      if (!ok) return;

      await syncAndFlushBeforeBackup();
      if (!launcherSettings.sandboxMode && (isDirtyForBackup || !lastAutoBackupLabel)) {
        await runAutoDailyBackup(isDirtyForBackup);
      }

      for (const appId of [...openTabOrder]) {
        runningAppIds.delete(appId);
        sleepingAppIds.delete(appId);
        const frame = document.getElementById(`frame-${appId}`);
        if (frame) frame.remove();
        if (blobUrls[appId]) {
          URL.revokeObjectURL(blobUrls[appId]);
          delete blobUrls[appId];
        }
      }
      openTabOrder = [];
      saveLastSessionState();
      showDashboard();
      showToast(`실행 중이던 ${count}개 프로그램을 안전하게 닫았습니다.`);
    }

    // Move the glass independently of the app frame and the rebuilt tab buttons.
    function moveTabLens(tab) {
      const nav=tab.parentElement;
      const previous=nav.querySelector('[data-z-v85-active="1"]');
      const moving=document.getElementById('desk-tab-drop');
      const start=(moving || previous)?.getBoundingClientRect();
      moving?.getAnimations().forEach(animation=>animation.cancel());
      moving?.remove();
      nav.removeAttribute('data-gliding');
      if(!start?.width || previous===tab || matchMedia('(prefers-reduced-motion: reduce)').matches)return;

      const end=tab.getBoundingClientRect();
      if(!end.width)return;
      const dx=start.left+start.width/2-end.left-end.width/2;
      const dy=start.top+start.height/2-end.top-end.height/2;
      const distance=Math.abs(dx);
      const sign=Math.sign(dx);
      const stretch=Math.min(.54,.22+distance/1500);
      const lens=document.createElement('div');
      lens.id='desk-tab-drop';
      lens.setAttribute('aria-hidden','true');
      Object.assign(lens.style,{left:end.left+'px',top:end.top+'px',width:end.width+'px',height:end.height+'px'});
      lens.style.setProperty('--tint',getComputedStyle(tab).getPropertyValue('--z-app-color') || '#438bff');
      nav.setAttribute('data-gliding','');
      document.body.append(lens);
      const frame=(offset,x,y,sx,sy,opacity=1)=>({
        offset,transform:`translate3d(${x}px,${y}px,0) scale(${sx},${sy})`,opacity
      });
      // Use linear timeline offsets so the stretch and settling phases stay visible.
      const animation=lens.animate([
        frame(0,dx,dy,start.width/end.width,start.height/end.height),
        frame(.12,dx*.965,dy*.96,1.10,.97),
        frame(.29,dx*.78,dy*.78,1+stretch*.82,.87),
        frame(.45,dx*.46,dy*.46,1+stretch,.81),
        frame(.61,dx*.135,dy*.13,1.16,.94),
        frame(.73,-sign*4,0,.91,1.085),
        frame(.85,sign*1.5,0,1.045,.972,.95),
        frame(.93,0,0,.99,1.01,.65),
        frame(1,0,0,1,1,0)
      ],{duration:Math.min(840,670+distance*.24),easing:'linear'});
      // Let the selected tab take over before the glass fades away.
      const reveal=setTimeout(()=>{
        if(lens.isConnected)nav.removeAttribute('data-gliding');
      },animation.effect.getTiming().duration*.78);
      function finish(){
        clearTimeout(reveal);
        lens.remove();
        if(!document.getElementById('desk-tab-drop'))nav.removeAttribute('data-gliding');
        nav.removeEventListener('scroll',stop);
        window.removeEventListener('resize',stop);
      }
      function stop(){animation.cancel();finish()}
      nav.addEventListener('scroll',stop,{once:true});
      window.addEventListener('resize',stop,{once:true});
      animation.onfinish=animation.oncancel=finish;
    }

