async function loadPackagedApp(app, rawUrl, diskHtml) {
      const bundle = window.deskPackagedApps?.[app.id];
      if (!bundle || rawUrl !== bundle.url || app.packagedSource === bundle.build) return diskHtml;
      try {
        const packagedHtml = await bundle.read();
        if (diskHtml && window.deskGitHubRevisions) {
          const localVersion = detectVersionFromHtml(diskHtml, rawUrl);
          const candidateVersion = detectVersionFromHtml(packagedHtml, rawUrl);
          if (localVersion && candidateVersion && localVersion.localeCompare(candidateVersion, undefined, { numeric: true }) > 0) {
            return diskHtml;
          }
        }
        await writeAppHtmlCache(app.id, packagedHtml, !!diskHtml);
        app.packagedSource = bundle.build;
        if (!app.versionManual) app.version = detectVersionFromHtml(packagedHtml, rawUrl) || app.version;
        delete app.pendingSourceRefresh;
        await saveLauncherConfig();
        return packagedHtml;
      } catch (_) {
        return diskHtml;
      }
    }

    function refreshAppUpdateReadyBanner() {
      const banner = document.getElementById('app-update-ready-banner');
      const textEl = document.getElementById('app-update-ready-text');
      if (!banner || !textEl) return;

      const isAppView = activeViewId !== 'dashboard' && activeViewId !== 'settings';
      const info = isAppView ? appUpdateAvailable[activeViewId] : null;
      if (!isAppView || !info || dismissedUpdateBannerFor[activeViewId]) {
        banner.classList.add('hidden');
        banner.classList.remove('flex');
        return;
      }

      const app = appsList.find(a => a.id === activeViewId);
      const verHint = info.nextVersion && info.nextVersion !== 'NEW' ? ` (${info.nextVersion})` : '';
      textEl.innerText = `[${app ? app.name : activeViewId}] GitHub에 새 버전${verHint}이 준비되었습니다. 작업을 저장한 뒤 바로 적용할 수 있습니다.`;
      banner.classList.remove('hidden');
      banner.classList.add('flex');
    }

    function dismissAppUpdateReadyBanner() {
      if (activeViewId && activeViewId !== 'dashboard' && activeViewId !== 'settings') {
        dismissedUpdateBannerFor[activeViewId] = true;
      }
      refreshAppUpdateReadyBanner();
    }

    async function applyBackgroundUpdateForActiveApp() {
      const appId = activeViewId;
      const app = appsList.find(a => a.id === appId);
      const info = appUpdateAvailable[appId];
      if (!app || !info || !info.cachedHtml) return;

      await createPreUpdateBackup(appId, [appId]);
      await closeRunningAppSilently(appId);
      await writeAppHtmlCache(appId, info.cachedHtml, true);
      precacheAppVendorAssets(info.cachedHtml);

      if (!app.versionManual) {
        const ver = detectVersionFromHtml(info.cachedHtml, toRawGitHubUrl(app.rawUrl));
        if (ver) app.version = ver;
      }
      app.lastUpdated = getTodayDateString();
      delete appUpdateAvailable[appId];
      appLastCheckedAt[appId] = Date.now();
      await saveLauncherConfig();

      await openOrSwitchApp(appId, false);
      showToast(`[${app.name}] 최신 버전이 안전하게 적용되었습니다.`);
    }

    /* 12-E. 비활성 탭 원클릭 절전 및 자동 절전 */
    async function sleepApp(appId, silent = false) {
      if (!runningAppIds.has(appId)) return false;
      const app = appsList.find(a => a.id === appId);

      await syncAndFlushBeforeBackup([appId]);
      if (silent && isDeskVisible(appId)) return false;
      runningAppIds.delete(appId);
      sleepingAppIds.add(appId);

      const frame = document.getElementById(`frame-${appId}`);
      if (frame) frame.remove();
      if (blobUrls[appId]) {
        URL.revokeObjectURL(blobUrls[appId]);
        delete blobUrls[appId];
      }
      delete pendingHydratePayloads[appId];

      if (activeViewId === appId) {
        const fallbackId = openTabOrder.find(id => id !== appId && runningAppIds.has(id));
        if (fallbackId) {
          await openOrSwitchApp(fallbackId, false);
        } else {
          showDashboard();
        }
      } else {
        updateHeaderViewControls();
        renderQuickTabs();
        if (activeViewId === 'dashboard') await renderDashboard();
      }
      saveLastSessionState();
      if (!silent && app) {
        showToast(`[${app.name}] 탭을 절전(메모리 해제)했습니다. 클릭 시 즉시 복구됩니다.`);
      }
      return true;
    }

    async function sleepInactiveApps() {
      const targets = Array.from(runningAppIds).filter(id => !isDeskVisible(id));
      if (targets.length === 0) {
        showToast('절전할 비활성 실행 탭이 없습니다.');
        return;
      }
      let slept=0;
      for (const id of targets) {
        if(await sleepApp(id, true)) slept++;
      }
      updateHeaderViewControls();
      renderQuickTabs();
      if (activeViewId === 'dashboard') await renderDashboard();
      showToast(`비활성 탭 ${slept}개를 절전(메모리 해제)했습니다. 탭을 누르면 즉시 다시 열립니다.`);
    }

    function startAutoSleepWatcher() {
      clearInterval(autoSleepIntervalId);
      if (!launcherSettings.autoSleepInactive) return;
      autoSleepIntervalId = setInterval(async () => {
        if (!launcherSettings.autoSleepInactive) return;
        const limitMs = Math.max(5, Number(launcherSettings.autoSleepMinutes) || 30) * 60 * 1000;
        const now = Date.now();
        for (const appId of Array.from(runningAppIds)) {
          if (isDeskVisible(appId)) { appLastActiveAt[appId]=now; continue; }
          const lastAt = appLastActiveAt[appId] || now;
          if ((now - lastAt) >= limitMs) {
            await sleepApp(appId, true);
          }
        }
      }, 60000);
    }

    /* 12-F. 마지막 열린 탭 세션 복원 */
    function saveLastSessionState() {
      try {
        launcherSettings.lastSessionTabs = [...openTabOrder];
        launcherSettings.lastActiveViewId = activeViewId;
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(launcherSettings));
      } catch (_) {}
    }

    /* 12-G. 공용 엑셀 제외 키워드 저장 및 최근 3개 이력 복원 */
    async function saveSharedExcelExcludeKeywordsFromUI() {
      const input = document.getElementById('setting-shared-excel-excludes');
      if (!input) return;
      const list = input.value
        .split(/[,，\n]+/)
        .map(s => s.trim())
        .filter(Boolean);
      launcherSettings.sharedExcelExcludeKeywords = Array.from(new Set(list));
      await saveSettings();
      showToast(
        launcherSettings.sharedExcelExcludeKeywords.length > 0
          ? `공용 엑셀 제외 키워드 ${launcherSettings.sharedExcelExcludeKeywords.length}개를 저장했습니다.`
          : '공용 엑셀 제외 키워드를 비웠습니다.'
      );
    }

    async function saveSharedExcelHistoryPayload(slotId, sha256, base64) {
      const shortHash = String(sha256 || '').slice(0, 12);
      if (!shortHash || !base64) return;
      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          const dir = await getSharedExcelDir();
          await nativeWriteText(await tauri.path.join(dir, `${slotId}_hist_${shortHash}.b64`), base64);
          return;
        } catch (_) {}
      }
      await writeVaultBrowserPayload(`hist_${slotId}_${shortHash}`, base64);
    }

    async function loadSharedExcelHistoryPayload(slotId, sha256) {
      const shortHash = String(sha256 || '').slice(0, 12);
      if (!shortHash) return '';
      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          const dir = await getSharedExcelDir();
          const b64 = await nativeReadText(await tauri.path.join(dir, `${slotId}_hist_${shortHash}.b64`));
          if (b64) return b64;
        } catch (_) {}
      }
      return await readVaultBrowserPayload(`hist_${slotId}_${shortHash}`);
    }

    async function deleteSharedExcelHistoryPayload(slotId, sha256) {
      const shortHash = String(sha256 || '').slice(0, 12);
      if (!shortHash) return;
      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          const dir = await getSharedExcelDir();
          await nativeRemoveFile(await tauri.path.join(dir, `${slotId}_hist_${shortHash}.b64`));
        } catch (_) {}
      }
      await deleteVaultBrowserPayload(`hist_${slotId}_${shortHash}`);
    }

    async function restoreSharedExcelFromHistory(slotId, sha256) {
      const meta = sharedExcelMeta[slotId];
      const hist = (meta && Array.isArray(meta.history)) ? meta.history : [];
      const item = hist.find(h => h.sha256 === sha256);
      if (!item) return;

      const base64 = await loadSharedExcelHistoryPayload(slotId, sha256);
      if (!base64) {
        showToast('선택한 이력의 원본 파일을 찾을 수 없습니다.', 'error');
        return;
      }

      await registerSharedExcelToSlot(slotId, {
        appId: '',
        sourceLabel: `이력 복원 (${item.sourceAppName || '이전'})`,
        fileName: item.fileName,
        mimeType: item.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: item.size || 0,
        base64,
        sha256: item.sha256,
        inputKey: '',
        inputLabel: ''
      }, false);
    }

    /* =========================================================================
       2. 유틸리티 및 테마 색상 계산
       ========================================================================= */
    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function isDarkThemeActive() {
      return document.documentElement.classList.contains('theme-dark');
    }

    function getAppPalette(app) {
      const key = app && app.accentColor && APP_COLOR_PALETTE[app.accentColor] ? app.accentColor : 'indigo';
      return APP_COLOR_PALETTE[key];
    }

    function getCardThemeStyleVars(app, isRunning) {
      const pal = getAppPalette(app);
      const dark = isDarkThemeActive();
      const accentText = dark ? pal.darkText : pal.lightText;

      const borderHoverAlpha = dark ? 0.52 : 0.45;
      const borderRunningAlpha = dark ? 0.72 : 0.65;
      const iconShadowAlpha = dark ? 0.42 : 0.28;

      return [
        `--card-accent: ${pal.swatch}`,
        `--card-accent-text: ${accentText}`,
        `--card-icon-bg: ${pal.iconBg}`,
        `--card-icon-shadow: rgba(${pal.rgb}, ${iconShadowAlpha})`,

        `--card-border-hover: rgba(${pal.rgb}, ${borderHoverAlpha})`,
        `--card-border-running: rgba(${pal.rgb}, ${isRunning ? borderRunningAlpha : borderHoverAlpha})`
      ].join('; ');
    }

    function formatAppTitleHtml(rawName) {
      const clean = String(rawName || "").trim();
      const deskMatch = clean.match(/^(.+?)(Desk)$/i);
      if (deskMatch && deskMatch[1].trim()) {
        return `<span class="z-desk-title-main" style="color: var(--card-accent-text);">${escapeHtml(deskMatch[1])}</span><span class="z-desk-title-suffix">${escapeHtml(deskMatch[2])}</span>`;
      }
      const parts = clean.split(/\s+/);
      if (parts.length > 1) {
        return `<span class="z-desk-title-main" style="color: var(--card-accent-text);">${escapeHtml(parts[0])}</span> <span class="z-desk-title-suffix">${escapeHtml(parts.slice(1).join(" "))}</span>`;
      }
      return `<span class="z-desk-title-main" style="color: var(--card-accent-text);">${escapeHtml(clean)}</span>`;
    }

    
    