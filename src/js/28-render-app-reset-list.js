async function renderAppResetList() {
      const listEl = document.getElementById('app-reset-list');
      if (!listEl) return;
      listEl.innerHTML = '';

      await refreshExistingDiskIdbList();
      for (const app of appsList) {
        await preloadAppStorage(app.id);
        const keyCount = Object.keys(storageCache[app.id] || {}).length;
        const idbStats = getIdbStats(idbCache[app.id]);
        const hasDiskIdb = existingDiskIdbAppIds.has(app.id);
        const hasAny = keyCount > 0 || idbStats.storeCount > 0 || hasDiskIdb;
        const pal = getAppPalette(app);
        const isExcluded = isBackupExcludedApp(app.id);
        const countSummary = idbStats.storeCount > 0
          ? `(${keyCount}키 · IDB ${idbStats.storeCount}스토어/${idbStats.recordCount}건)`
          : hasDiskIdb
            ? `(${keyCount}키 · IDB 디스크 저장됨)`
            : `(${keyCount} 항목 저장됨)`;

        const row = document.createElement('div');
        row.className = 'px-3 py-2 flex justify-between items-center bg-surface text-xs gap-2';
        row.innerHTML = `
          <div class="flex items-center gap-2 flex-wrap min-w-0">
            <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${pal.swatch};"></span>
            <span class="font-medium text-ink">${escapeHtml(app.name)}</span>
            <span class="font-mono text-[10px] text-inkmuted">${countSummary}</span>
            ${isExcluded ? '<span class="font-mono text-[9.5px] px-1.5 py-0.5 bg-subtle border border-line text-inksec rounded">백업 제외됨</span>' : ''}
          </div>
          <button data-desk-reset="data" type="button" data-reset-app="${escapeHtml(app.id)}" ${!hasAny ? 'disabled' : ''} class="h-6 px-2 border border-red-400 text-red-600 text-[11px] hover:bg-red-600 hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors rounded shrink-0">데이터 초기화</button>
        `;
        row.querySelector('[data-reset-app]').onclick = () => resetSingleAppData(app.id);
        listEl.appendChild(row);
      }
    }

    async function deleteHostIndexedDatabases(dbNames, appId = '') {
      if (!window.indexedDB) return;
      const toDelete = new Set();
      const prefix = appId ? `__zalnet_app_${appId}__` : '';
      if (Array.isArray(dbNames)) {
        dbNames.forEach((n) => {
          if (!n || n.startsWith('zalnet_launcher_')) return;
          if (prefix) toDelete.add(prefix + n);
        });
      }
      if (prefix && typeof window.indexedDB.databases === 'function') {
        try {
          const dbs = await window.indexedDB.databases();
          (dbs || []).forEach((d) => {
            if (d && d.name && d.name.startsWith(prefix)) toDelete.add(d.name);
          });
        } catch (_) {}
      }
      for (const dbName of toDelete) {
        await new Promise((resolve) => {
          try {
            const req = window.indexedDB.deleteDatabase(dbName);
            req.onsuccess = () => resolve();
            req.onerror = () => resolve();
            req.onblocked = () => resolve();
          } catch (_) {
            resolve();
          }
        });
      }
    }

    async function resetSingleAppData(appId) {
      if (launcherSettings.sandboxMode) {
        showToast('샌드박스 모드에서는 데이터 초기화를 실행할 수 없습니다. 설정에서 테스트 모드를 먼저 해제해 주세요.', 'error');
        return;
      }

      const app = appsList.find(a => a.id === appId);
      if (!app) return;

      const ok = await showConfirm(
        '개별 프로그램 데이터 초기화',
        `'${app.name}'에 저장된 로컬 데이터(LocalStorage + IndexedDB)를 모두 비울까요?\n(필요하다면 먼저 상단에서 백업을 생성해 주세요.)`
      );
      if (!ok) return;

      await preloadAppIdb(appId);
      const existingDbNames = Object.keys(idbCache[appId] || {});

      if (runningAppIds.has(appId)) {
        await closeRunningAppSilently(appId);
        updateHeaderViewControls();
        renderQuickTabs();
      }

      await deleteHostIndexedDatabases(existingDbNames, appId);

      corruptReadGuard.delete(`storage:${appId}`);
      corruptReadGuard.delete(`idb:${appId}`);
      storageCache[appId] = {};
      idbCache[appId] = {};
      existingDiskIdbAppIds.delete(appId);
      markAppExplicitlyReset(appId, true);
      await writeAppStorageNow(appId);
      await writeAppIdbNow(appId);

      await renderAppResetList();
      await renderDashboard();
      showToast(`[${app.name}] 데이터가 완전히 초기화되었습니다.`);
    }

    /* =========================================================================
       15.5. 공용 엑셀 원본 보관소 (Raw Excel Vault)
       ========================================================================= */
    async function computeBase64Hash(base64) {
      const str = String(base64 || '');
      try {
        if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
          const buf = new TextEncoder().encode(str);
          const digest = await window.crypto.subtle.digest('SHA-256', buf);
          return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
        }
      } catch (_) {}
      let h1 = 0x811c9dc5;
      let h2 = 0x1000193;
      for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= (ch + i);
        h2 = Math.imul(h2, 0x85ebca6b);
      }
      return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}_${str.length}`;
    }

    function formatFileSizeShort(bytes) {
      const n = Number(bytes) || 0;
      if (n < 1024) return `${n} B`;
      if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
      return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    }

    function openVaultBrowserIdb() {
      return new Promise((resolve) => {
        if (!window.indexedDB) {
          resolve(null);
          return;
        }
        try {
          const req = window.indexedDB.open(SHARED_EXCEL_IDB_NAME, 1);
          req.onupgradeneeded = (ev) => {
            const db = ev.target.result;
            if (!db.objectStoreNames.contains(SHARED_EXCEL_IDB_STORE)) {
              db.createObjectStore(SHARED_EXCEL_IDB_STORE);
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch (_) {
          resolve(null);
        }
      });
    }

    async function writeVaultBrowserPayload(slotId, base64) {
      const db = await openVaultBrowserIdb();
      if (!db) return;
      await new Promise((resolve) => {
        try {
          const tx = db.transaction([SHARED_EXCEL_IDB_STORE], 'readwrite');
          tx.objectStore(SHARED_EXCEL_IDB_STORE).put(base64, slotId);
          tx.oncomplete = () => { try { db.close(); } catch (_) {} resolve(); };
          tx.onerror = () => { try { db.close(); } catch (_) {} resolve(); };
        } catch (_) {
          try { db.close(); } catch (__) {}
          resolve();
        }
      });
    }

    async function readVaultBrowserPayload(slotId) {
      const db = await openVaultBrowserIdb();
      if (!db) return '';
      return await new Promise((resolve) => {
        try {
          const tx = db.transaction([SHARED_EXCEL_IDB_STORE], 'readonly');
          const req = tx.objectStore(SHARED_EXCEL_IDB_STORE).get(slotId);
          req.onsuccess = () => {
            const val = typeof req.result === 'string' ? req.result : '';
            try { db.close(); } catch (_) {}
            resolve(val);
          };
          req.onerror = () => { try { db.close(); } catch (_) {} resolve(''); };
        } catch (_) {
          try { db.close(); } catch (__) {}
          resolve('');
        }
      });
    }

    async function deleteVaultBrowserPayload(slotId) {
      const db = await openVaultBrowserIdb();
      if (!db) return;
      await new Promise((resolve) => {
        try {
          const tx = db.transaction([SHARED_EXCEL_IDB_STORE], 'readwrite');
          tx.objectStore(SHARED_EXCEL_IDB_STORE).delete(slotId);
          tx.oncomplete = () => { try { db.close(); } catch (_) {} resolve(); };
          tx.onerror = () => { try { db.close(); } catch (_) {} resolve(); };
        } catch (_) {
          try { db.close(); } catch (__) {}
          resolve();
        }
      });
    }

    async function getSharedExcelDir() {
      const tauri = getTauri();
      const dir = await getFilePath('shared_excel');
      try {
        await tauri.core.invoke('open_folder_silent_ensure', { path: dir });
      } catch (e) {
        if (tauri.fs && tauri.fs.mkdir) {
          try { await tauri.fs.mkdir(dir, { recursive: true }); } catch (_) {}
        }
      }
      return dir;
    }

    async function loadSharedExcelMeta() {
      const fallback = { delivery: null, inventory: null };
      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          const dir = await getSharedExcelDir();
          const metaPath = await tauri.path.join(dir, 'shared_excel_meta.json');
          const raw = await nativeReadText(metaPath);
          const parsed = JSON.parse(raw);
          sharedExcelMeta = {
            delivery: parsed && parsed.delivery ? parsed.delivery : null,
            inventory: parsed && parsed.inventory ? parsed.inventory : null
          };
          try { window.localStorage.setItem(SHARED_EXCEL_META_KEY, JSON.stringify(sharedExcelMeta)); } catch (_) {}
          return;
        } catch (_) {}
      }

      try {
        const raw = window.localStorage.getItem(SHARED_EXCEL_META_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          sharedExcelMeta = {
            delivery: parsed && parsed.delivery ? parsed.delivery : null,
            inventory: parsed && parsed.inventory ? parsed.inventory : null
          };
          return;
        }
      } catch (_) {}
      sharedExcelMeta = fallback;
    }

    async function saveSharedExcelMeta() {
      const serialized = JSON.stringify(sharedExcelMeta, null, 2);
      try {
        window.localStorage.setItem(SHARED_EXCEL_META_KEY, serialized);
      } catch (_) {}

      if (!isTauriEnv()) return;
      try {
        const tauri = getTauri();
        const dir = await getSharedExcelDir();
        const metaPath = await tauri.path.join(dir, 'shared_excel_meta.json');
        await nativeWriteText(metaPath, serialized);
      } catch (e) {
        console.warn('[ZALNET] shared_excel_meta.json 저장 오류:', e);
      }
    }

    async function computeBytesHash(uint8Arr) {
      try {
        if (window.crypto && window.crypto.subtle) {
          const digest = await window.crypto.subtle.digest('SHA-256', uint8Arr);
          return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
        }
      } catch (_) {}
      let h1 = 0x811c9dc5;
      let h2 = 0x1000193;
      const step = Math.max(1, Math.floor(uint8Arr.length / 65536));
      for (let i = 0; i < uint8Arr.length; i += step) {
        const b = uint8Arr[i];
        h1 ^= b;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= (b + i);
        h2 = Math.imul(h2, 0x85ebca6b);
      }
      return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}_${uint8Arr.length}`;
    }

    