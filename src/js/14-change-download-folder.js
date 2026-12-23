async function changeDownloadFolder() {
      if (!isTauriEnv()) {
        showToast('웹 프리뷰 모드에서는 브라우저 기본 다운로드를 사용합니다. EXE 설치 후 경로 지정이 가능합니다.');
        return;
      }
      const tauri = getTauri();
      if (!tauri.dialog || !tauri.dialog.open) {
        showToast('폴더 선택 대화상자를 사용할 수 없습니다.', 'error');
        return;
      }

      try {
        const selected = await tauri.dialog.open({
          directory: true,
          multiple: false,
          title: '다운로드 파일(엑셀·PPT·백업) 저장 폴더 선택'
        });
        if (!selected || typeof selected !== 'string') return;

        window.localStorage.setItem(CUSTOM_DOWNLOAD_DIR_KEY, selected);
        await syncSettingsViewData();
        showToast('다운로드 폴더 경로가 변경되었습니다.');
      } catch (e) {
        showToast(`다운로드 폴더 변경 오류: ${e}`, 'error');
      }
    }

    async function resetDownloadFolder() {
      const ok = await showConfirm('기본 다운로드 폴더 복원', '다운로드 위치를 윈도우 기본 다운로드 폴더로 되돌릴까요?');
      if (!ok) return;

      window.localStorage.removeItem(CUSTOM_DOWNLOAD_DIR_KEY);
      await syncSettingsViewData();
      showToast('기본 다운로드 폴더로 복원되었습니다.');
    }

    async function getFilePath(subPath) {
      const tauri = getTauri();
      const dataDir = await getDataDir();
      return await tauri.path.join(dataDir, subPath);
    }

    async function nativeReadText(fullPath) {
      const tauri = getTauri();
      try {
        return await tauri.core.invoke('fs_read_text', { path: fullPath });
      } catch (e) {
        if (tauri.fs && tauri.fs.exists && await tauri.fs.exists(fullPath)) {
          return await tauri.fs.readTextFile(fullPath);
        }
        throw e;
      }
    }

    async function nativeWriteText(fullPath, content) {
      const tauri = getTauri();
      try {
        await tauri.core.invoke('fs_write_text', { path: fullPath, content });
      } catch (e) {
        if (tauri.fs && tauri.fs.writeTextFile) {
          await tauri.fs.writeTextFile(fullPath, content);
          return;
        }
        throw e;
      }
    }

    /* 읽기 전용 JSON 파일 목록 조회 (없는 폴더를 임의로 생성하지 않음) */
    async function nativeListJson(dirPath) {
      const tauri = getTauri();
      try {
        const list = await tauri.core.invoke('fs_list_json', { dir: dirPath });
        return Array.isArray(list) ? list : [];
      } catch (e) {
        if (tauri.fs && tauri.fs.readDir && tauri.fs.exists) {
          if (!(await tauri.fs.exists(dirPath))) {
            return [];
          }
          const entries = await tauri.fs.readDir(dirPath);
          return entries.filter(item => item.name && item.name.endsWith('.json')).map(item => item.name);
        }
        return [];
      }
    }

    async function nativeRemoveFile(fullPath) {
      const tauri = getTauri();
      try {
        await tauri.core.invoke('fs_remove_file', { path: fullPath });
      } catch (e) {
        if (tauri.fs && tauri.fs.remove && await tauri.fs.exists(fullPath)) {
          await tauri.fs.remove(fullPath);
        }
      }
    }

    /* 웹 프리뷰용 IndexedDB 대용량 영속 저장소 */
    function openWebPersistIdb() {
      return new Promise((resolve) => {
        if (!window.indexedDB) {
          resolve(null);
          return;
        }
        try {
          const req = window.indexedDB.open(WEB_PERSIST_IDB_NAME, 1);
          req.onupgradeneeded = (ev) => {
            const db = ev.target.result;
            if (!db.objectStoreNames.contains(WEB_PERSIST_IDB_STORE)) {
              db.createObjectStore(WEB_PERSIST_IDB_STORE);
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch (_) {
          resolve(null);
        }
      });
    }

    async function writeWebPersistValue(key, value) {
      const db = await openWebPersistIdb();
      if (!db) return;
      await new Promise((resolve) => {
        try {
          const tx = db.transaction([WEB_PERSIST_IDB_STORE], 'readwrite');
          tx.objectStore(WEB_PERSIST_IDB_STORE).put(value, key);
          tx.oncomplete = () => { try { db.close(); } catch (_) {} resolve(); };
          tx.onerror = () => { try { db.close(); } catch (_) {} resolve(); };
        } catch (_) {
          try { db.close(); } catch (__) {}
          resolve();
        }
      });
    }

    async function readWebPersistValue(key) {
      const db = await openWebPersistIdb();
      if (!db) return null;
      return await new Promise((resolve) => {
        try {
          const tx = db.transaction([WEB_PERSIST_IDB_STORE], 'readonly');
          const req = tx.objectStore(WEB_PERSIST_IDB_STORE).get(key);
          req.onsuccess = () => {
            const val = req.result !== undefined ? req.result : null;
            try { db.close(); } catch (_) {}
            resolve(val);
          };
          req.onerror = () => { try { db.close(); } catch (_) {} resolve(null); };
        } catch (_) {
          try { db.close(); } catch (__) {}
          resolve(null);
        }
      });
    }

    /* HTML 스냅샷 캐시 안전 입출력 */
    async function getAppHtmlCachePath(appId) {
      const tauri = getTauri();
      const cacheDir = await getFilePath('cache');
      try {
        await tauri.core.invoke('open_folder_silent_ensure', { path: cacheDir });
      } catch (e) {
        if (tauri.fs && tauri.fs.mkdir) {
          try { await tauri.fs.mkdir(cacheDir, { recursive: true }); } catch (_) {}
        }
      }
      return await tauri.path.join(cacheDir, `${appId}.html`);
    }

    async function readAppHtmlCache(appId) {
      if (isTauriEnv()) {
        try {
          const cacheFile = await getAppHtmlCachePath(appId);
          const diskHtml = await nativeReadText(cacheFile);
          if (diskHtml) return diskHtml;
        } catch (e) {}
      }
      try {
        return await deskCacheRead(`${HTML_CACHE_PREFIX}${appId}`);
      } catch (e) {
        return '';
      }
    }

    async function writeAppHtmlCache(appId, htmlContent, savePrev = true) {
      if (!htmlContent) return;
      if (savePrev) {
        try {
          const existingHtml = await readAppHtmlCache(appId);
          if (existingHtml && existingHtml !== htmlContent) {
            await writeAppPrevHtmlCache(appId, existingHtml);
          }
        } catch (_) {}
      }
      recordAppDataSize(appId, 'html', htmlContent.length);
      if (isTauriEnv()) {
        try {
          const cacheFile = await getAppHtmlCachePath(appId);
          await nativeWriteText(cacheFile, htmlContent);
          try { await deskCacheClear(`${HTML_CACHE_PREFIX}${appId}`); } catch (_) {}
          return;
        } catch (e) {
          console.warn(`[ZALNET] ${appId} 디스크 캐시 저장 실패:`, e);
        }
      }
      await deskCacheWrite(`${HTML_CACHE_PREFIX}${appId}`,htmlContent);
    }

    async function removeAppHtmlCache(appId) {
      try {
        await deskCacheClear(`${HTML_CACHE_PREFIX}${appId}`);
      } catch (e) {}
      if (isTauriEnv()) {
        try {
          const cacheFile = await getAppHtmlCachePath(appId);
          await nativeRemoveFile(cacheFile);
        } catch (e) {}
      }
    }

    /* 오프라인 네트워크 상태 감지 및 자식 앱 외부 CDN 로컬 캐시 (data/cache/vendor) */
    const VENDOR_CACHE_MEM = new Map();
    const VENDOR_FETCH_INFLIGHT = new Map();
    const VENDOR_MAX_BYTES = 10 * 1024 * 1024;
    const VENDOR_SKIP_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
    let isNetworkOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

    function isOfflineNow() {
      return (typeof navigator !== 'undefined' && navigator.onLine === false) || isNetworkOffline;
    }

    function updateOfflineBadgeUI(forceState = null) {
      if (typeof forceState === 'boolean') {
        isNetworkOffline = forceState;
      } else if (typeof navigator !== 'undefined') {
        isNetworkOffline = navigator.onLine === false;
      }
      const badge = document.getElementById('offline-header-badge');
      if (badge) {
        badge.classList.toggle('hidden', !isOfflineNow());
      }
    }

    function initOfflineNetworkMonitor() {
      updateOfflineBadgeUI();
      window.addEventListener('offline', () => {
        updateOfflineBadgeUI(true);
        showToast('인터넷 연결이 끊겼습니다. 저장된 로컬 캐시(오프라인 모드)로 동작합니다.', 'error');
      });
      window.addEventListener('online', () => {
        updateOfflineBadgeUI(false);
        showToast('인터넷 연결이 복구되었습니다.');
      });
    }

    function shouldSkipVendorUrl(url) {
      /* ZALNET_SKIP_TW_CORS */ if (/cdn\.tailwindcss\.com/i.test(String(url || ""))) return true;
      const lower = String(url || '').toLowerCase();
      if (!lower.startsWith('http://') && !lower.startsWith('https://')) return true;
      return VENDOR_SKIP_HOSTS.some(h => lower.includes(h));
    }

    function hashVendorUrl(url) {
      const str = String(url || '');
      let h1 = 0x811c9dc5;
      let h2 = 0x01000193;
      for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        h1 ^= c;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= (c + i);
        h2 = Math.imul(h2, 0x85ebca6b);
      }
      const tail = (str.split('/').pop() || '').split('?')[0].replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 32) || 'asset';
      return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}_${tail}`;
    }

    async function getVendorCacheFilePath(url, ext) {
      const tauri = getTauri();
      const cacheDir = await getFilePath('cache');
      const vendorDir = await tauri.path.join(cacheDir, 'vendor');
      try {
        await tauri.core.invoke('open_folder_silent_ensure', { path: vendorDir });
      } catch (e) {
        if (tauri.fs && tauri.fs.mkdir) {
          try { await tauri.fs.mkdir(vendorDir, { recursive: true }); } catch (_) {}
        }
      }
      const key = hashVendorUrl(url);
      return await tauri.path.join(vendorDir, `${key}.${ext}`);
    }

    async function readVendorCache(url, ext) {
      const memKey = `${ext}:${url}`;
      if (VENDOR_CACHE_MEM.has(memKey)) return VENDOR_CACHE_MEM.get(memKey);
      if (isTauriEnv()) {
        try {
          const filePath = await getVendorCacheFilePath(url, ext);
          const content = await nativeReadText(filePath);
          if (content) {
            VENDOR_CACHE_MEM.set(memKey, content);
            return content;
          }
        } catch (_) {}
      } else {
        try {
          const val = await readWebPersistValue(`vendor_${hashVendorUrl(url)}_${ext}`);
          if (typeof val === 'string' && val) {
            VENDOR_CACHE_MEM.set(memKey, val);
            return val;
          }
        } catch (_) {}
      }
      return '';
    }

    