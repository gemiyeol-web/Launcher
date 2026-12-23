function computeTextQuickSig(str) {
      const s = String(str || '');
      const len = s.length;
      if (len === 0) return '0';
      return `${len}:${s.slice(0, 128)}:${s.slice(Math.max(0, Math.floor(len / 2) - 64), Math.floor(len / 2) + 64)}:${s.slice(-128)}`;
    }

    function getStoredIdbSig(appId) {
      try {
        const map = JSON.parse(window.localStorage.getItem(IDB_SYNC_SIG_KEY) || '{}');
        return map[appId] || '';
      } catch (_) { return ''; }
    }

    function saveStoredIdbSig(appId, sig) {
      try {
        const map = JSON.parse(window.localStorage.getItem(IDB_SYNC_SIG_KEY) || '{}');
        map[appId] = sig;
        window.localStorage.setItem(IDB_SYNC_SIG_KEY, JSON.stringify(map));
      } catch (_) {}
    }

    async function refreshExistingDiskIdbList() {
      if (!isTauriEnv()) return;
      try {
        const dataDir = await getDataDir();
        const files = await nativeListJson(dataDir);
        existingDiskIdbAppIds.clear();
        for (const f of files) {
          const m = f.match(/^(.+)_idb\.json$/i);
          if (m && m[1]) existingDiskIdbAppIds.add(m[1]);
        }
      } catch (_) {}
    }
    let autoBackupRefreshTimer = null;
    let isAutoBackupRunning = false;
    let isDirtyForBackup = false;
    let lastAutoBackupLabel = '';
    let resolvedDefaultDataDirCache = '';
    let currentFilter = 'all';
    let dashboardRenderSeq = 0;
    let isSuiteBooted = false;
    const sleepingAppIds = new Set();
    const appLastActiveAt = {};
    const appLastCheckedAt = {};
    const dismissedUpdateBannerFor = {};
    const APP_CHECK_COOLDOWN_MS = 10 * 60 * 1000;
    const PREV_HTML_CACHE_PREFIX = 'zalnet_app_prev_html_';
    const STORAGE_SIZES_KEY = 'zalnet_storage_sizes_v1';
    const VENDOR_MANIFEST_KEY = 'zalnet_vendor_manifest_v1';
    let appSizeTracker = {};
    let activeSaveCount = 0;
    let lastSavedTimeStr = '';
    let saveShowDelayTimer = null;
    let saveAutoHideTimer = null;
    let saveBadgeShownDuringBatch = false;
    let autoSleepIntervalId = null;

    /* 12-A. 저자극 저장 상태 표시기 (0.6초 이상 대용량 저장 시만 표시 후 2초 뒤 자동 숨김) */
    function updateSaveStatusBadge(mode, text) {
      const el = document.getElementById('save-status-badge');
      if (!el) return;
      if (!text) {
        el.classList.add('hidden');
        return;
      }
      el.innerText = text;
      el.classList.remove(
        'hidden',
        'bg-emerald-500/12', 'text-emerald-700', 'dark:text-emerald-400', 'border-emerald-500/35',
        'bg-amber-500/15', 'text-amber-700', 'dark:text-amber-300', 'border-amber-500/40',
        'bg-red-500/15', 'text-red-600', 'border-red-500/40'
      );
      if (mode === 'saving') {
        el.classList.add('bg-amber-500/15', 'text-amber-700', 'dark:text-amber-300', 'border-amber-500/40');
      } else if (mode === 'error') {
        el.classList.add('bg-red-500/15', 'text-red-600', 'border-red-500/40');
      } else {
        el.classList.add('bg-emerald-500/12', 'text-emerald-700', 'dark:text-emerald-400', 'border-emerald-500/35');
      }
    }

    function beginSaveIndicator() {
      if (launcherSettings.sandboxMode) return;
      activeSaveCount++;
      clearTimeout(saveAutoHideTimer);
      if (activeSaveCount === 1 && !saveBadgeShownDuringBatch) {
        clearTimeout(saveShowDelayTimer);
        saveShowDelayTimer = setTimeout(() => {
          if (activeSaveCount > 0) {
            saveBadgeShownDuringBatch = true;
            updateSaveStatusBadge('saving', '저장 중...');
          }
        }, 600);
      }
    }

    function endSaveIndicator(ok = true) {
      if (launcherSettings.sandboxMode) return;
      activeSaveCount = Math.max(0, activeSaveCount - 1);
      if (!ok) {
        clearTimeout(saveShowDelayTimer);
        clearTimeout(saveAutoHideTimer);
        saveBadgeShownDuringBatch = false;
        updateSaveStatusBadge('error', '⚠ 저장 오류');
        return;
      }
      if (activeSaveCount === 0) {
        clearTimeout(saveShowDelayTimer);
        lastSavedTimeStr = formatNowTimeHMS();
        const el = document.getElementById('save-status-badge');
        if (el) el.title = `최근 저장 시각: ${lastSavedTimeStr}`;
        if (saveBadgeShownDuringBatch) {
          saveBadgeShownDuringBatch = false;
          updateSaveStatusBadge('saved', '✓ 저장됨');
          clearTimeout(saveAutoHideTimer);
          saveAutoHideTimer = setTimeout(() => {
            if (activeSaveCount === 0) updateSaveStatusBadge('', '');
          }, 2000);
        } else if (el && !el.classList.contains('hidden')) {
          clearTimeout(saveAutoHideTimer);
          saveAutoHideTimer = setTimeout(() => {
            if (activeSaveCount === 0) updateSaveStatusBadge('', '');
          }, 1500);
        }
      }
    }

    /* 12-B. 경량 저장 용량 트래커 및 캐시 정리 도구 */
    function loadAppSizeTracker() {
      try {
        const raw = window.localStorage.getItem(STORAGE_SIZES_KEY);
        appSizeTracker = raw ? (JSON.parse(raw) || {}) : {};
      } catch (_) {
        appSizeTracker = {};
      }
    }

    function saveAppSizeTracker() {
      try {
        window.localStorage.setItem(STORAGE_SIZES_KEY, JSON.stringify(appSizeTracker));
      } catch (_) {}
    }

    function recordAppDataSize(appId, kind, byteLength) {
      if (!appId) return;
      appSizeTracker[appId] = appSizeTracker[appId] || { storage: 0, idb: 0, html: 0 };
      appSizeTracker[appId][kind] = Math.max(0, Number(byteLength) || 0);
      saveAppSizeTracker();
    }

    function getVendorManifest() {
      try {
        const raw = window.localStorage.getItem(VENDOR_MANIFEST_KEY);
        const obj = raw ? JSON.parse(raw) : {};
        return (obj && typeof obj === 'object') ? obj : {};
      } catch (_) {
        return {};
      }
    }

    function saveVendorManifestEntry(url, ext, bytes) {
      try {
        const manifest = getVendorManifest();
        manifest[`${ext}:${url}`] = { url, ext, bytes: Number(bytes) || 0 };
        window.localStorage.setItem(VENDOR_MANIFEST_KEY, JSON.stringify(manifest));
      } catch (_) {}
    }

    async function renderStorageCleanerUI() {
      const sumEl = document.getElementById('settings-storage-summary');
      const listEl = document.getElementById('settings-storage-apps-list');
      if (!sumEl || !listEl) return;

      let totalStorage = 0;
      let totalIdb = 0;
      let totalHtml = 0;
      const rows = [];

      for (const app of appsList) {
        const rec = appSizeTracker[app.id] || {};
        const stBytes = rec.storage || (storageCache[app.id] ? JSON.stringify(storageCache[app.id]).length : 0);
        const idbBytes = rec.idb || (idbCache[app.id] ? JSON.stringify(idbCache[app.id]).length : 0);
        const htmlBytes = rec.html || 0;
        totalStorage += stBytes;
        totalIdb += idbBytes;
        totalHtml += htmlBytes;
        rows.push({ app, stBytes, idbBytes, htmlBytes, total: stBytes + idbBytes + htmlBytes });
      }

      const vendorEntries = Object.values(getVendorManifest());
      const vendorBytes = vendorEntries.reduce((acc, item) => acc + (Number(item.bytes) || 0), 0);

      let backupCount = 0;
      try {
        if (isTauriEnv()) {
          const backupDir = await getBackupDir(false);
          backupCount = (await nativeListJson(backupDir)).length;
        } else {
          backupCount = Object.keys(JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}')).length;
        }
      } catch (_) {}

      sumEl.innerText =
        `앱 데이터: ${formatFileSizeShort(totalStorage + totalIdb)} (JSON ${formatFileSizeShort(totalStorage)} · IDB ${formatFileSizeShort(totalIdb)})\n` +
        `오프라인 캐시: HTML ${formatFileSizeShort(totalHtml)} · CDN ${vendorEntries.length}개 (${formatFileSizeShort(vendorBytes)}) · 백업 스냅샷 ${backupCount}개`;

      rows.sort((a, b) => b.total - a.total);
      listEl.innerHTML = '';
      rows.forEach((r) => {
        const item = document.createElement('div');
        item.className = 'flex items-center justify-between gap-2 bg-canvas border border-linelight px-2.5 py-1 rounded font-mono text-[10px]';
        const idbTxt = r.idbBytes > 0
          ? formatFileSizeShort(r.idbBytes)
          : (existingDiskIdbAppIds.has(r.app.id) ? '디스크 보관' : '0 B');
        item.innerHTML = `
          <span class="text-ink font-sans font-medium truncate">${escapeHtml(r.app.name)}</span>
          <span class="text-inkmuted shrink-0">JSON ${formatFileSizeShort(r.stBytes)} · IDB ${idbTxt} · 캐시 ${formatFileSizeShort(r.htmlBytes)}</span>
        `;
        listEl.appendChild(item);
      });
    }

    async function clearHtmlCachesAction() {
      const ok = await showConfirm('HTML 캐시 정리', '모든 앱의 로컬 HTML 캐시와 직전 버전 롤백 캐시를 정리할까요?\n(작업 데이터와 백업은 삭제되지 않으며, 다음 실행 시 GitHub에서 다시 내려받습니다.)');
      if (!ok) return;
      for (const app of appsList) {
        await removeAppHtmlCache(app.id);
        await removeAppPrevHtmlCache(app.id);
        recordAppDataSize(app.id, 'html', 0);
        delete appLastCheckedAt[app.id];
      }
      await renderStorageCleanerUI();
      showToast('모든 앱의 HTML 캐시를 정리했습니다.');
    }

    async function clearVendorCachesAction() {
      const ok = await showConfirm('CDN 라이브러리 캐시 정리', '오프라인용으로 저장된 외부 라이브러리(SheetJS·Chart.js 등) 캐시를 모두 비울까요?\n(온라인에서 앱을 실행하면 자동으로 다시 채워집니다.)');
      if (!ok) return;
      const manifest = getVendorManifest();
      for (const item of Object.values(manifest)) {
        if (!item || !item.url || !item.ext) continue;
        if (isTauriEnv()) {
          try {
            const p = await getVendorCacheFilePath(item.url, item.ext);
            await nativeRemoveFile(p);
          } catch (_) {}
        }
      }
      VENDOR_CACHE_MEM.clear();
      try { window.localStorage.removeItem(VENDOR_MANIFEST_KEY); } catch (_) {}
      await renderStorageCleanerUI();
      showToast('외부 CDN 라이브러리 캐시를 모두 정리했습니다.');
    }

    async function pruneOldBackupsAction() {
      const ok = await showConfirm('오래된 백업 정리', '업데이트 전 자동백업(preupdate)을 모두 지우고, 일일 자동백업은 최근 5일치만 남길까요?\n(직접 생성한 수동 백업은 삭제되지 않습니다.)');
      if (!ok) return;
      let removed = 0;
      if (isTauriEnv()) {
        const tauri = getTauri();
        const backupDir = await getBackupDir(false);
        const files = await nativeListJson(backupDir);
        const preFiles = files.filter(f => f.startsWith('zalnet_preupdate_'));
        const autoFiles = files
          .filter(f => f.startsWith('zalnet_auto_'))
          .sort((a, b) => extractBackupTimestamp(b) - extractBackupTimestamp(a))
          .slice(5);
        for (const f of [...preFiles, ...autoFiles]) {
          await nativeRemoveFile(await tauri.path.join(backupDir, f));
          delete loadedSnapshotsCache[f];
          removed++;
        }
      } else {
        const existing = JSON.parse(window.localStorage.getItem('zalnet_snapshots') || '{}');
        const keys = Object.keys(existing);
        const preKeys = keys.filter(k => k.startsWith('zalnet_preupdate_'));
        const autoKeys = keys
          .filter(k => k.startsWith('zalnet_auto_'))
          .sort((a, b) => extractBackupTimestamp(b) - extractBackupTimestamp(a))
          .slice(5);
        for (const k of [...preKeys, ...autoKeys]) {
          delete existing[k];
          delete loadedSnapshotsCache[k];
          removed++;
        }
        try { window.localStorage.setItem('zalnet_snapshots', JSON.stringify(existing)); } catch (_) {}
      }
      await renderStorageCleanerUI();
      showToast(removed > 0 ? `오래된 백업 파일 ${removed}개를 정리했습니다.` : '정리할 오래된 백업 파일이 없습니다.');
    }

    /* 12-C. 직전 버전 1클릭 롤백 ({appId}.prev.html) */
    