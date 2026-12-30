async function handleChildDownloadMessage(data) {
      const fileName = String(data.fileName || `export_${Date.now()}.bin`).replace(/[\\/:*?"<>|]/g, "_");
      const base64 = data.base64;
      const mimeType = data.mimeType || "application/octet-stream";
      if (!base64) return 'cancelled';

      if (isTauriEnv() && (await canUseNativeWrite())) {
        try {
          const resolved = await resolveNativeSaveTargetPath(fileName);
          if (resolved.cancelled) {
            showToast("파일 저장을 취소했습니다.");
            return "cancelled";
          }
          const needRustDialog = Boolean(resolved.dialogFallback && launcherSettings.promptSavePath !== false);
          const savedRes = await writeNativeBase64File(resolved.path, base64, {
            prompt: needRustDialog,
            fileName
          });
          showSavedDownload(savedRes || resolved.path,data.appId);
          return "saved";
        } catch (err) {
          if (String(err).includes("CANCELLED")) {
            showToast("파일 저장을 취소했습니다.");
            return "cancelled";
          }
          if(data.confirmSave){
            console.warn("저장 실패",err);
            showToast("파일을 저장하지 못했습니다. 경로와 파일 사용 여부를 확인해 주세요.","error");
            return "cancelled";
          }
          console.warn("[ZALNET] 네이티브 파일 저장 폴백:", err);
        }
      }

      try {
        const binary = atob(base64);
        const len = binary.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
        const blob = new Blob([bytes], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.dataset.zalnetSkipIntercept = "1";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        showToast(data.appId==='beurer'?'파일 다운로드를 시작했습니다.':`파일 다운로드 시작: ${fileName}`);
      } catch (fallbackErr) {
        showToast(`파일 저장 실패: ${fallbackErr.message}`, "error");
      }
    }

    /* 자식 HTML에 안전한 독립 LocalStorage + IndexedDB + 공용 엑셀 브릿지 주입 */
    function injectLauncherBridgeIntoHtml(rawHtml, appId, initialStorage, initialIdbData, forceRestoreIdb = false, isSandbox = false) {
      const safeStoreJson = JSON.stringify(initialStorage || {}).replace(/<\/script>/gi, '<\\/script>');
      const safeThemeJson = JSON.stringify(getThemePayloadForApp(appId)).replace(/<\/script>/gi, '<\\/script>');
      const initialDbNames = Object.keys(initialIdbData || {});
      const needHydrateIdb = initialDbNames.length > 0 || !!forceRestoreIdb;
      const bridgeScript = `
<script>
window.__ZALNET_INITIAL_THEME__ = ${safeThemeJson};
(function() {
  const APP_ID = ${JSON.stringify(appId)};
  const memStore = ${safeStoreJson};
  let INITIAL_IDB = {};
  const NEED_HYDRATE_IDB = ${JSON.stringify(needHydrateIdb)};
  let FORCE_RESTORE_IDB = ${JSON.stringify(!!forceRestoreIdb)};
  const IS_SANDBOX = ${JSON.stringify(!!isSandbox)};
  const APP_DB_PREFIX = '__zalnet_app_' + APP_ID + '__';
  const SANDBOX_DB_PREFIX = '__zalnet_sandbox_' + APP_ID + '__';
  const MAX_BINARY_BYTES = 10 * 1024 * 1024;
  const touchedDbNames = new Set(${JSON.stringify(initialDbNames)});
  const knownDbVersions = new Map();

  const HTTP_URL_RE = new RegExp('^https?://', 'i');
  const HANDLE_CTOR_RE = new RegExp('Handle$|Window|Document|Element|Node|Event|IDB|Worker|Port', 'i');
  const EXCEL_EXT_RE = new RegExp('\\\\.(xlsx|xls|xlsm|xlsb|csv)$', 'i');
  const EXCEL_MIME_RE = new RegExp('(spreadsheetml|ms-excel|text/csv|application/csv)', 'i');
  const ACCEPT_EXCEL_RE = new RegExp('(\\\\.xls|\\\\.xlsx|\\\\.xlsm|\\\\.xlsb|\\\\.csv|excel|spreadsheet|csv|\\\\*/\\\\*)', 'i');
  const ACCEPT_NON_EXCEL_RE = new RegExp('(image/|audio/|video/|\\\\.json|\\\\.pdf|\\\\.png|\\\\.jpg|\\\\.jpeg|\\\\.webp|\\\\.txt)', 'i');
  const WS_RE = new RegExp('\\\\s+', 'g');
  const NORM_KEY_RE = new RegExp('[^a-z0-9가-힣]', 'g');

  function toPhysicalDbName(logicalName) {
    if (typeof logicalName !== 'string' || !logicalName) return logicalName;
    if (IS_SANDBOX) {
      if (logicalName.startsWith(SANDBOX_DB_PREFIX)) return logicalName;
      return SANDBOX_DB_PREFIX + logicalName;
    }
    if (logicalName.startsWith(APP_DB_PREFIX)) return logicalName;
    return APP_DB_PREFIX + logicalName;
  }

  /* 1) ES6 Proxy 기반 독립 LocalStorage 프록시 */
  const storageMethods = {
    get length() { return Object.keys(memStore).length; },
    key(index) { return Object.keys(memStore)[index] ?? null; },
    getItem(k) { return Object.prototype.hasOwnProperty.call(memStore, k) ? memStore[k] : null; },
    setItem(k, v) {
      const strVal = String(v);
      memStore[k] = strVal;
      try { window.parent.postMessage({ type: 'ZALNET_STORAGE_SET', appId: APP_ID, key: k, value: strVal }, '*'); } catch (e) {}
    },
    removeItem(k) {
      delete memStore[k];
      try { window.parent.postMessage({ type: 'ZALNET_STORAGE_REMOVE', appId: APP_ID, key: k }, '*'); } catch (e) {}
    },
    clear() {
      for (const k of Object.keys(memStore)) delete memStore[k];
      try { window.parent.postMessage({ type: 'ZALNET_STORAGE_CLEAR', appId: APP_ID }, '*'); } catch (e) {}
    }
  };

  const proxyStorage = new Proxy(storageMethods, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof prop === 'string' && Object.prototype.hasOwnProperty.call(memStore, prop)) {
        return memStore[prop];
      }
      return undefined;
    },
    set(target, prop, value) {
      if (typeof prop === 'string' && !(prop in target)) {
        target.setItem(prop, value);
        return true;
      }
      target[prop] = value;
      return true;
    },
    deleteProperty(target, prop) {
      if (typeof prop === 'string' && !(prop in target)) {
        target.removeItem(prop);
        return true;
      }
      return delete target[prop];
    },
    ownKeys() {
      return Object.keys(memStore);
    },
    getOwnPropertyDescriptor(target, prop) {
      if (typeof prop === 'string' && Object.prototype.hasOwnProperty.call(memStore, prop)) {
        return { enumerable: true, configurable: true, writable: true, value: memStore[prop] };
      }
      return Object.getOwnPropertyDescriptor(target, prop);
    }
  });

  try {
    Object.defineProperty(window, 'localStorage', { value: proxyStorage, configurable: true });
  } catch (e) {}

  /* 2) 비직렬화 객체 필터링 */
  function isNonSerializableObject(val) {
    if (!val || typeof val !== 'object') return false;
    try {
      const ctorName = val.constructor && val.constructor.name ? val.constructor.name : '';
      if (HANDLE_CTOR_RE.test(ctorName)) return true;
      if (typeof FileSystemHandle !== 'undefined' && val instanceof FileSystemHandle) return true;
      if (typeof Node !== 'undefined' && val instanceof Node) return true;
      if (typeof Blob !== 'undefined' && val instanceof Blob) return true;
      if (val instanceof ArrayBuffer || ArrayBuffer.isView(val)) {
        if ((val.byteLength || 0) > MAX_BINARY_BYTES) return true;
        return false;
      }
    } catch (e) {
      return true;
    }
    return false;
  }

  function bytesToBase64Chunked(bytes) {
    let bin = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    }
    return btoa(bin);
  }

  function base64ToUint8(b64) {
    const bin = atob(String(b64 || ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function reviveValue(val, depth) {
    if (!val || typeof val !== 'object' || depth > 16) return val;
    if (val.__zalnetType === 'Date' && typeof val.iso === 'string') {
      return new Date(val.iso);
    }
    if (val.__zalnetType === 'Uint8Array' && typeof val.b64 === 'string') {
      return base64ToUint8(val.b64);
    }
    if (val.__zalnetType === 'ArrayBuffer' && typeof val.b64 === 'string') {
      return base64ToUint8(val.b64).buffer;
    }
    if (Array.isArray(val)) {
      return val.map(function(item) { return reviveValue(item, depth + 1); });
    }
    const keys = Object.keys(val);
    const out = {};
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      out[k] = reviveValue(val[k], depth + 1);
    }
    return out;
  }

  function sanitizeValue(val, depth, seen) {
    if (val === null || val === undefined) return val;
    const t = typeof val;
    if (t === 'string' || t === 'number' || t === 'boolean') return val;
    if (t === 'function' || t === 'symbol') return undefined;
    if (t === 'bigint') return String(val);
    if (depth > 14) return undefined;
    if (val instanceof Date) return isNaN(val.getTime()) ? null : { __zalnetType: 'Date', iso: val.toISOString() };
    if (val instanceof ArrayBuffer) {
      if (val.byteLength > MAX_BINARY_BYTES) return undefined;
      return { __zalnetType: 'ArrayBuffer', b64: bytesToBase64Chunked(new Uint8Array(val)) };
    }
    if (ArrayBuffer.isView(val)) {
      if (val.byteLength > MAX_BINARY_BYTES) return undefined;
      return { __zalnetType: 'Uint8Array', b64: bytesToBase64Chunked(new Uint8Array(val.buffer, val.byteOffset, val.byteLength)) };
    }
    if (isNonSerializableObject(val)) return undefined;
    if (seen.has(val)) return undefined;
    seen.add(val);

    if (Array.isArray(val)) {
      const arr = [];
      for (let i = 0; i < val.length; i++) {
        const cleanItem = sanitizeValue(val[i], depth + 1, seen);
        if (cleanItem !== undefined) arr.push(cleanItem);
      }
      return arr;
    }

    const out = {};
    let hasKeys = false;
    try {
      const keys = Object.keys(val);
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const cleanV = sanitizeValue(val[k], depth + 1, seen);
        if (cleanV !== undefined) {
          out[k] = cleanV;
          hasKeys = true;
        }
      }
    } catch (e) {
      return undefined;
    }
    return hasKeys ? out : {};
  }

  const origIdbOpen = window.indexedDB && window.indexedDB.open ? window.indexedDB.open : null;
  const origIdbDelete = window.indexedDB && window.indexedDB.deleteDatabase ? window.indexedDB.deleteDatabase : null;
  const origStorePut = typeof IDBObjectStore !== 'undefined' ? IDBObjectStore.prototype.put : null;
  const origStoreAdd = typeof IDBObjectStore !== 'undefined' ? IDBObjectStore.prototype.add : null;
  const origStoreDelete = typeof IDBObjectStore !== 'undefined' ? IDBObjectStore.prototype.delete : null;
  const origStoreClear = typeof IDBObjectStore !== 'undefined' ? IDBObjectStore.prototype.clear : null;

  /* 3) IndexedDB 안전 스냅샷 덤프 (빈 스토어 스키마·인덱스도 보존) */
  function readSingleDatabase(logicalDbName) {
    return new Promise((resolve) => {
      try {
        const physicalName = toPhysicalDbName(logicalDbName);
        const req = origIdbOpen.call(window.indexedDB, physicalName);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
        req.onsuccess = () => {
          const db = req.result;
          try {
            const storeNames = Array.from(db.objectStoreNames || []);
            if (storeNames.length === 0) {
              db.close();
              resolve(null);
              return;
            }
            const dbDump = { version: db.version, stores: {} };
            let remaining = storeNames.length;
            const finishStore = () => {
              remaining--;
              if (remaining <= 0) {
                try { db.close(); } catch (_) {}
                resolve(dbDump);
              }
            };

            const tx = db.transaction(storeNames, 'readonly');
            tx.onerror = () => {
              try { db.close(); } catch (_) {}
              resolve(dbDump);
            };

            storeNames.forEach((sName) => {
              try {
                const store = tx.objectStore(sName);
                const indexes = [];
                try {
                  Array.from(store.indexNames || []).forEach((idxName) => {
                    try {
                      const idx = store.index(idxName);
                      indexes.push({
                        name: idx.name,
                        keyPath: idx.keyPath,
                        unique: !!idx.unique,
                        multiEntry: !!idx.multiEntry
                      });
                    } catch (_) {}
                  });
                } catch (_) {}

                const meta = {
                  keyPath: store.keyPath,
                  autoIncrement: !!store.autoIncrement,
                  indexes: indexes,
                  records: []
                };
                const cursorReq = store.openCursor();
                cursorReq.onsuccess = (ev) => {
                  const cursor = ev.target.result;
                  if (cursor) {
                    try {
                      const cleanVal = sanitizeValue(cursor.value, 0, new WeakSet());
                      if (cleanVal !== undefined) {
                        const cleanKey = sanitizeValue(cursor.primaryKey, 0, new WeakSet());
                        meta.records.push({ key: cleanKey, value: cleanVal });
                      }
                    } catch (_) {}
                    cursor.continue();
                  } else {
                    dbDump.stores[sName] = meta;
                    finishStore();
                  }
                };
                cursorReq.onerror = () => {
                  dbDump.stores[sName] = meta;
                  finishStore();
                };
              } catch (_) {
                finishStore();
              }
            });
          } catch (e) {
            try { db.close(); } catch (_) {}
            resolve(null);
          }
        };
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function dumpAppIndexedDB() {
    const result = {};
    if (!window.indexedDB || !origIdbOpen) return result;
    try {
      const candidateNames = new Set(touchedDbNames);
      if (typeof window.indexedDB.databases === 'function') {
        try {
          const dbs = await window.indexedDB.databases();
          const existingPhysical = new Set((dbs || []).map(d => d && d.name).filter(Boolean));
          for (const name of Array.from(candidateNames)) {
            if (!existingPhysical.has(toPhysicalDbName(name))) {
              candidateNames.delete(name);
            }
          }
        } catch (_) {}
      }

      for (const logicalName of candidateNames) {
        const dump = await readSingleDatabase(logicalName);
        if (dump && dump.stores && Object.keys(dump.stores).length > 0) {
          result[logicalName] = dump;
        }
      }
    } catch (e) {}
    return result;
  }

  /* 4) 백업/디스크 스냅샷에서 IndexedDB 안전 복원 (버전 상향 + 빈 스토어 강제 초기화 지원) */
  function writeStoresIntoOpenDb(db, dbData, storeNames, resolve) {
    try {
      const validStores = storeNames.filter(s => db.objectStoreNames.contains(s));
      if (validStores.length === 0) {
        db.close();
        resolve();
        return;
      }
      const tx = db.transaction(validStores, 'readwrite');
      tx.oncomplete = () => { try { db.close(); } catch (_) {} resolve(); };
      tx.onerror = () => { try { db.close(); } catch (_) {} resolve(); };
      tx.onabort = () => { try { db.close(); } catch (_) {} resolve(); };

      validStores.forEach((sName) => {
        try {
          const store = tx.objectStore(sName);
          const meta = dbData.stores[sName] || {};
          const records = Array.isArray(meta.records) ? meta.records : [];

          if (records.length === 0) {
            if (FORCE_RESTORE_IDB) {
              try { origStoreClear.call(store); } catch (_) {}
            }
            return;
          }

          const countReq = store.count();
          countReq.onsuccess = () => {
            const existingCount = countReq.result || 0;
            if (!FORCE_RESTORE_IDB && existingCount > 0) return;

            const writeRecords = () => {
              for (let i = 0; i < records.length; i++) {
                try {
                  const rec = records[i];
                  if (!rec || rec.value === undefined) continue;
                  const revivedVal = reviveValue(rec.value, 0);
                  if (store.keyPath !== null && store.keyPath !== undefined) {
                    origStorePut.call(store, revivedVal);
                  } else if (rec.key !== undefined && rec.key !== null) {
                    origStorePut.call(store, revivedVal, reviveValue(rec.key, 0));
                  } else {
                    origStorePut.call(store, revivedVal);
                  }
                } catch (_) {}
              }
            };

            if (FORCE_RESTORE_IDB && existingCount > 0) {
              try {
                const clearReq = origStoreClear.call(store);
                clearReq.onsuccess = writeRecords;
              } catch (_) {
                writeRecords();
              }
            } else {
              writeRecords();
            }
          };
        } catch (_) {}
      });
    } catch (e) {
      try { db.close(); } catch (_) {}
      resolve();
    }
  }

  async function deletePhysicalDbsByPrefix(prefix, keepSet) {
    if (!window.indexedDB || typeof window.indexedDB.databases !== 'function') return;
    try {
      const dbs = await window.indexedDB.databases();
      for (const d of (dbs || [])) {
        if (d && d.name && d.name.startsWith(prefix) && (!keepSet || !keepSet.has(d.name))) {
          await new Promise((res) => {
            try {
              const delReq = origIdbDelete ? origIdbDelete.call(window.indexedDB, d.name) : window.indexedDB.deleteDatabase(d.name);
              delReq.onsuccess = () => res();
              delReq.onerror = () => res();
              delReq.onblocked = () => res();
            } catch (_) { res(); }
          });
        }
      }
    } catch (_) {}
  }

  async function restoreInitialIdb() {
    if (!window.indexedDB || !origIdbOpen) return;
    const dbNames = (INITIAL_IDB && typeof INITIAL_IDB === 'object') ? Object.keys(INITIAL_IDB) : [];
    const prefix = IS_SANDBOX ? SANDBOX_DB_PREFIX : APP_DB_PREFIX;
    if (dbNames.length === 0) {
      if (FORCE_RESTORE_IDB) await deletePhysicalDbsByPrefix(prefix, null);
      return;
    }
    if (FORCE_RESTORE_IDB) {
      const keepPhysical = new Set(dbNames.map(n => toPhysicalDbName(n)));
      await deletePhysicalDbsByPrefix(prefix, keepPhysical);
    }

    let existingVersionMap = new Map();
    if (typeof window.indexedDB.databases === 'function') {
      try {
        const dbs = await window.indexedDB.databases();
        (dbs || []).forEach(d => {
          if (d && d.name) existingVersionMap.set(d.name, Number(d.version) || 1);
        });
      } catch (_) {}
    }

    for (const logicalDbName of dbNames) {
      const dbData = INITIAL_IDB[logicalDbName];
      if (!dbData || !dbData.stores || typeof dbData.stores !== 'object') continue;
      const storeNames = Object.keys(dbData.stores);
      if (storeNames.length === 0) continue;

      const physicalDbName = toPhysicalDbName(logicalDbName);

      await new Promise((resolve) => {
        try {
          const backupVer = Math.max(1, Number(dbData.version) || 1);
          const curVer = existingVersionMap.get(physicalDbName) || 0;
          const targetVersion = Math.max(backupVer, curVer);

          const openWithVersion = (ver) => {
            const req = origIdbOpen.call(window.indexedDB, physicalDbName, ver);
            req.onupgradeneeded = (ev) => {
              const db = ev.target.result;
              for (const sName of storeNames) {
                if (!db.objectStoreNames.contains(sName)) {
                  try {
                    const meta = dbData.stores[sName] || {};
                    const opts = {};
                    if (meta.keyPath !== null && meta.keyPath !== undefined) opts.keyPath = meta.keyPath;
                    if (meta.autoIncrement) opts.autoIncrement = true;
                    const createdStore = db.createObjectStore(sName, opts);
                    if (Array.isArray(meta.indexes)) {
                      meta.indexes.forEach((idx) => {
                        try {
                          if (idx && idx.name && !createdStore.indexNames.contains(idx.name)) {
                            createdStore.createIndex(idx.name, idx.keyPath, {
                              unique: !!idx.unique,
                              multiEntry: !!idx.multiEntry
                            });
                          }
                        } catch (_) {}
                      });
                    }
                  } catch (_) {}
                }
              }
            };
            req.onerror = () => resolve();
            req.onblocked = () => resolve();
            req.onsuccess = () => {
              const db = req.result;
              knownDbVersions.set(physicalDbName, db.version);
              const missingStores = storeNames.filter(s => !db.objectStoreNames.contains(s));
              if (missingStores.length > 0) {
                const nextVer = db.version + 1;
                db.close();
                openWithVersion(nextVer);
                return;
              }
              writeStoresIntoOpenDb(db, dbData, storeNames, resolve);
            };
          };

          openWithVersion(targetVersion);
        } catch (e) {
          resolve();
        }
      });
    }
  }

  /* 5) IndexedDB 변경 감지(덤프 락 포함) 및 부모 비동기 복원 완료 동기화 */
  let idbSnapTimer = null;
  let isDumpingIdb = false;
  let needsAnotherDump = false;
  function scheduleIdbSnapshotPush() {
    clearTimeout(idbSnapTimer);
    idbSnapTimer = setTimeout(async () => {
      if (isDumpingIdb) {
        needsAnotherDump = true;
        return;
      }
      isDumpingIdb = true;
      try {
        const snapshot = await dumpAppIndexedDB();
        window.parent.postMessage({
          type: 'ZALNET_IDB_SNAPSHOT',
          appId: APP_ID,
          snapshot: snapshot
        }, '*');
      } catch (_) {
      } finally {
        isDumpingIdb = false;
        if (needsAnotherDump) {
          needsAnotherDump = false;
          scheduleIdbSnapshotPush();
        }
      }
    }, 2500);
  }

  let idbRestoreDone = !NEED_HYDRATE_IDB;
  const idbReadyPromise = !NEED_HYDRATE_IDB
    ? Promise.resolve()
    : new Promise((resolve) => {
        let settled = false;
        const finish = (idbData, forceFlag) => {
          if (settled) return;
          settled = true;
          clearTimeout(waitTimer);
          window.removeEventListener('message', onHydrateMsg);
          INITIAL_IDB = idbData || {};
          if (typeof forceFlag === 'boolean') FORCE_RESTORE_IDB = forceFlag;
          Object.keys(INITIAL_IDB).forEach(k => touchedDbNames.add(k));
          restoreInitialIdb().catch(() => {}).finally(() => {
            idbRestoreDone = true;
            resolve();
          });
        };
        const waitTimer = setTimeout(() => finish({}, false), 15000);
        function onHydrateMsg(ev) {
          const m = ev.data;
          if (m && m.type === 'ZALNET_HYDRATE_IDB' && m.appId === APP_ID) {
            finish(m.idbData || {}, !!m.forceRestore);
          }
        }
        window.addEventListener('message', onHydrateMsg);
        try {
          window.parent.postMessage({ type: 'ZALNET_BRIDGE_READY', appId: APP_ID }, '*');
        } catch (_) {
          finish({}, false);
        }
      });

  try {
    if (origIdbDelete) {
      window.indexedDB.deleteDatabase = function(name) {
        const logicalName = typeof name === 'string' ? name : '';
        if (logicalName) touchedDbNames.delete(logicalName);
        return origIdbDelete.call(window.indexedDB, toPhysicalDbName(logicalName));
      };
    }
    if (origIdbOpen) {
      window.indexedDB.open = function(name, version) {
        const logicalName = typeof name === 'string' ? name : '';
        if (logicalName) touchedDbNames.add(logicalName);
        const physicalName = toPhysicalDbName(logicalName);
        const hasVersionArg = arguments.length > 1;

        if (idbRestoreDone) {
          const knownVer = knownDbVersions.get(physicalName) || 0;
          if (hasVersionArg && knownVer > Number(version)) {
            return origIdbOpen.call(window.indexedDB, physicalName);
          }
          return hasVersionArg
            ? origIdbOpen.call(window.indexedDB, physicalName, version)
            : origIdbOpen.call(window.indexedDB, physicalName);
        }

        const listeners = { success: [], error: [], upgradeneeded: [], blocked: [] };
        let currentStatus = null;
        let currentResult = null;
        let currentError = null;

        const proxyReq = {
          get result() { return currentResult; },
          get error() { return currentError; },
          get readyState() { return currentStatus ? 'done' : 'pending'; },
          transaction: null,
          source: null,
          onsuccess: null,
          onerror: null,
          onupgradeneeded: null,
          onblocked: null,
          addEventListener(type, fn) {
            if (listeners[type] && typeof fn === 'function') listeners[type].push(fn);
          },
          removeEventListener(type, fn) {
            if (listeners[type]) listeners[type] = listeners[type].filter(f => f !== fn);
          },
          dispatchEvent(ev) {
            const type = ev && ev.type;
            if (type && typeof proxyReq['on' + type] === 'function') {
              proxyReq['on' + type].call(proxyReq, ev);
            }
            if (type && listeners[type]) {
              listeners[type].forEach(fn => { try { fn.call(proxyReq, ev); } catch (_) {} });
            }
            return true;
          }
        };

        idbReadyPromise.then(() => {
          const knownVer = knownDbVersions.get(physicalName) || 0;
          const realReq = (hasVersionArg && knownVer <= Number(version))
            ? origIdbOpen.call(window.indexedDB, physicalName, version)
            : origIdbOpen.call(window.indexedDB, physicalName);

          realReq.onupgradeneeded = (ev) => {
            currentResult = realReq.result;
            proxyReq.transaction = realReq.transaction;
            proxyReq.dispatchEvent(ev);
          };
          realReq.onblocked = (ev) => {
            proxyReq.dispatchEvent(ev);
          };
          realReq.onsuccess = (ev) => {
            currentStatus = 'success';
            currentResult = realReq.result;
            proxyReq.transaction = realReq.transaction;
            if (currentResult && physicalName) {
              knownDbVersions.set(physicalName, currentResult.version);
            }
            proxyReq.dispatchEvent(ev);
          };
          realReq.onerror = (ev) => {
            currentStatus = 'error';
            currentError = realReq.error;
            proxyReq.dispatchEvent(ev);
          };
        });

        return proxyReq;
      };
    }

    if (origStorePut) {
      IDBObjectStore.prototype.put = function() {
        const res = origStorePut.apply(this, arguments);
        scheduleIdbSnapshotPush();
        return res;
      };
    }
    if (origStoreAdd) {
      IDBObjectStore.prototype.add = function() {
        const res = origStoreAdd.apply(this, arguments);
        scheduleIdbSnapshotPush();
        return res;
      };
    }
    if (origStoreDelete) {
      IDBObjectStore.prototype.delete = function() {
        const res = origStoreDelete.apply(this, arguments);
        scheduleIdbSnapshotPush();
        return res;
      };
    }
    if (origStoreClear) {
      IDBObjectStore.prototype.clear = function() {
        const res = origStoreClear.apply(this, arguments);
        scheduleIdbSnapshotPush();
        return res;
      };
    }
  } catch (e) {}

  /* 6) 부모 런처의 스냅샷 동기화 요청 응답 */
  window.addEventListener('message', async function(ev) {
    const msg = ev.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'ZALNET_REQUEST_SYNC_SNAPSHOT') {
      let idbSnap = {};
      try {
        await idbReadyPromise;
        idbSnap = await dumpAppIndexedDB();
      } catch (_) {}
      window.parent.postMessage({
        type: 'ZALNET_SYNC_SNAPSHOT_REPLY',
        requestId: msg.requestId || '',
        appId: APP_ID,
        localStorage: Object.assign({}, memStore),
        idbSnapshot: idbSnap
      }, '*');
    }
  });

  /* 7) 파일 다운로드 가로채기 (EXE 다운로드 폴더로 직접 저장) */
  const nativeDownloads = ${isTauriEnv()};
  // Let callers that record orders await the actual desktop save or cancellation.
  if(nativeDownloads && window.parent!==window){
    window.zdSaveDownload=async function(fileName,blob){
      const bytes=new Uint8Array(await blob.arrayBuffer());
      return window.parent.handleChildDownloadMessage({
        appId:APP_ID,fileName,mimeType:blob.type,base64:bytesToBase64Chunked(bytes),confirmSave:true
      });
    };
  }
  const blobRegistry = new Map();
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const origCreateObjectURL = URL.createObjectURL.bind(URL);
    const origRevokeObjectURL = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = function(obj) {
      const url = origCreateObjectURL(obj);
      if (obj instanceof Blob) {
        if (blobRegistry.size >= 20) {
          const oldestKey = blobRegistry.keys().next().value;
          if (oldestKey) blobRegistry.delete(oldestKey);
        }
        blobRegistry.set(url, obj);
        setTimeout(function() { blobRegistry.delete(url); }, 60000);
      }
      return url;
    };
    URL.revokeObjectURL = function(url) {
      setTimeout(function() { blobRegistry.delete(url); }, 5000);
      return origRevokeObjectURL(url);
    };
  }

  function relayBlobToParent(blob, fileName) {
    if (!blob) return false;
    try {
      const reader = new FileReader();
      reader.onload = function() {
        const dataUrl = String(reader.result || '');
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
        if (base64) {
          window.parent.postMessage({
            type: 'ZALNET_DOWNLOAD_FILE',
            appId: APP_ID,
            fileName: fileName || ('export_' + Date.now() + '.bin'),
            mimeType: blob.type || 'application/octet-stream',
            base64: base64
          }, '*');
        }
      };
      reader.readAsDataURL(blob);
      if(nativeDownloads)window.__zdRelayUntil=performance.now()+800;
      return true;
    } catch (_) {
      return false;
    }
  }

  function tryInterceptAnchorDownload(anchor) {
    if (!anchor || anchor.tagName !== 'A') return false;
    if (anchor.__zalnetDlHandled) return true;
    const hasDownload = anchor.hasAttribute('download');
    const href = anchor.getAttribute('href') || anchor.href || '';
    if (!hasDownload && !href.startsWith('blob:') && !href.startsWith('data:')) return false;

    const fileName = anchor.getAttribute('download') || ('export_' + Date.now() + '.bin');
    if (href.startsWith('blob:')) {
      const blob = blobRegistry.get(href);
      if (blob && relayBlobToParent(blob, fileName)) {
        anchor.__zalnetDlHandled = true;
        setTimeout(function() { try { delete anchor.__zalnetDlHandled; } catch (_) {} }, 1500);
        return true;
      }
    } else if (href.startsWith('data:')) {
      const commaIdx = href.indexOf(',');
      if (commaIdx >= 0) {
        const header = href.slice(5, commaIdx);
        const mimeType = header.split(';')[0] || 'application/octet-stream';
        const isBase64 = header.includes(';base64');
        const rawPart = href.slice(commaIdx + 1);
        if(nativeDownloads)window.__zdRelayUntil=performance.now()+800;
        let base64 = '';
        if (isBase64) {
          base64 = rawPart;
        } else {
          const decodedText = decodeURIComponent(rawPart);
          base64 = (typeof TextEncoder !== 'undefined')
            ? bytesToBase64Chunked(new TextEncoder().encode(decodedText))
            : btoa(unescape(encodeURIComponent(decodedText)));
        }
        window.parent.postMessage({
          type: 'ZALNET_DOWNLOAD_FILE',
          appId: APP_ID,
          fileName: fileName,
          mimeType: mimeType,
          base64: base64
        }, '*');
        return true;
      }
    }
    return false;
  }

  const origAnchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function() {
    if (tryInterceptAnchorDownload(this)) {
      return;
    }
    return origAnchorClick.apply(this, arguments);
  };

  /* 8) 외부 링크 및 단축키 부모 런처 전달 */
  document.addEventListener('click', function(e) {
    const anchor = e.target && e.target.closest ? e.target.closest('a') : null;
    if (!anchor) return;
    if (tryInterceptAnchorDownload(anchor)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const href = anchor.getAttribute('href') || '';
    const target = (anchor.getAttribute('target') || '').toLowerCase();
    if (HTTP_URL_RE.test(href) && (target === '_blank' || target === '_top' || target === '_parent')) {
      e.preventDefault();
      e.stopPropagation();
      window.parent.postMessage({ type: 'ZALNET_OPEN_EXTERNAL', url: anchor.href || href }, '*');
    }
  }, true);

  const origWindowOpen = window.open;
  window.open = function(url, target, features) {
    const strUrl = typeof url === 'string' ? url.trim() : '';
    if (HTTP_URL_RE.test(strUrl)) {
      window.parent.postMessage({ type: 'ZALNET_OPEN_EXTERNAL', url: strUrl }, '*');
      return null;
    }
    return origWindowOpen ? origWindowOpen.apply(this, arguments) : null;
  };

  function hasVisibleChildOverlay() {
    try {
      const sels = [
        '#custom-modal', '#quick-nav-overlay', '#floatingHoverPopup',
        '#confirmModal', '#versionNotesModal', '#logisticsInfoModal',
        '.modal-backdrop', '.zalnet-logo-modal-backdrop',
        '[role="dialog"]', '[aria-modal="true"]', '.fixed.inset-0'
      ];
      for (let i = 0; i < sels.length; i++) {
        const list = document.querySelectorAll(sels[i]);
        for (let j = 0; j < list.length; j++) {
          const el = list[j];
          if (!el || el.classList.contains('hidden')) continue;
          const cs = window.getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0' || cs.pointerEvents === 'none') continue;
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return true;
        }
      }
    } catch (_) {}
    return false;
  }

  window.addEventListener('keydown', function(e) {
    const ctrlOrMeta = e.ctrlKey || e.metaKey;
    if (e.key === 'F11' || (ctrlOrMeta && e.key >= '0' && e.key <= '9')) {
      e.preventDefault();
      window.parent.postMessage({
        type: 'ZALNET_SHORTCUT',
        key: e.key,
        ctrlOrMeta: ctrlOrMeta
      }, '*');
      return;
    }
    if (e.key === 'Escape') {
      if (e.defaultPrevented || hasVisibleChildOverlay()) return;
      setTimeout(function() {
        if (e.defaultPrevented) return;
        window.parent.postMessage({
          type: 'ZALNET_SHORTCUT',
          key: 'Escape',
          ctrlOrMeta: false
        }, '*');
      }, 0);
    }
  }, true);

  /* 9) 공용 엑셀 원본 파일 비침습 캡처 & DataTransfer 안전 주입 (동적 input + <label> + 자동 버튼 트리거 지원) */
  const MAX_SHARED_EXCEL_BYTES = 35 * 1024 * 1024;
  const TRIGGER_MEMORY_MS = 60000;
  const DOWNLOAD_EXCLUDE_RE = new RegExp('(다운로드|양식|샘플|템플릿|내보내기|download|template|sample|export)', 'i');
  const UPLOAD_TRIGGER_RE = new RegExp('(업로드|불러오기|파일\\\\s*선택|파일\\\\s*첨부|엑셀|가져오기|등록|upload|import|browse|choose\\\\s*file|excel|xlsx)', 'i');
  let lastTriggerButtonText = '';
  let lastTriggerTimestamp = 0;
  let armedSharedExcelPayload = null;
  let armedExpireTimer = null;

  document.addEventListener('pointerdown', function(e) {
    try {
      const interactive = e.target && e.target.closest
        ? e.target.closest('button, label, [role="button"], a, .btn, [onclick]')
        : null;
      const targetEl = interactive || (e.target && e.target.closest ? e.target.closest('span, strong, div') : e.target);
      if (targetEl) {
        const txt = String(targetEl.textContent || targetEl.innerText || '').replace(WS_RE, ' ').trim();
        const maxAllowedLen = interactive ? 60 : 36;
        if (txt && txt.length <= maxAllowedLen) {
          lastTriggerButtonText = txt;
          lastTriggerTimestamp = Date.now();
        }
      }
    } catch (_) {}
  }, true);

  function isExcelLikeFile(file) {
    if (!file) return false;
    if (file.name && EXCEL_EXT_RE.test(file.name)) return true;
    if (file.type && EXCEL_MIME_RE.test(file.type)) return true;
    return false;
  }

  function isExcelCompatibleInput(inputEl) {
    if (!inputEl || inputEl.tagName !== 'INPUT' || inputEl.type !== 'file') return false;
    const acc = (inputEl.getAttribute('accept') || '').toLowerCase();
    if (!acc) return true;
    if (ACCEPT_EXCEL_RE.test(acc)) return true;
    if (ACCEPT_NON_EXCEL_RE.test(acc)) return false;
    return true;
  }

  function cleanTextSnippet(txt, maxLen) {
    return String(txt || '').replace(WS_RE, ' ').trim().slice(0, maxLen || 80);
  }

  function extractInputLabelText(inputEl, fallbackIndex) {
    const pieces = [];
    try {
      if (inputEl.id) {
        const lbl = document.querySelector('label[for="' + CSS.escape(inputEl.id) + '"]');
        if (lbl) pieces.push(cleanTextSnippet(lbl.textContent || lbl.innerText, 50));
      }
      const parentLabel = inputEl.closest ? inputEl.closest('label') : null;
      if (parentLabel) pieces.push(cleanTextSnippet(parentLabel.textContent || parentLabel.innerText, 50));

      const aria = inputEl.getAttribute('aria-label') || inputEl.getAttribute('title') || '';
      if (aria) pieces.push(cleanTextSnippet(aria, 45));

      const prevEl = inputEl.previousElementSibling;
      if (prevEl) {
        const prevTxt = cleanTextSnippet(prevEl.textContent || prevEl.innerText, 45);
        if (prevTxt) pieces.push(prevTxt);
      }
      const nextEl = inputEl.nextElementSibling;
      if (nextEl) {
        const nextTxt = cleanTextSnippet(nextEl.textContent || nextEl.innerText, 45);
        if (nextTxt) pieces.push(nextTxt);
      }

      if (pieces.length === 0 && inputEl.closest) {
        const scopedBox = inputEl.closest('.upload-box, .file-box, .drop-zone, td, li, .form-group, .input-group, section');
        if (scopedBox && scopedBox.querySelectorAll('input[type="file"]').length === 1) {
          const heading = scopedBox.querySelector('h1, h2, h3, h4, button, label, .title, .label, strong');
          if (heading && heading !== inputEl) {
            const hTxt = cleanTextSnippet(heading.textContent || heading.innerText, 50);
            if (hTxt) pieces.push(hTxt);
          }
        }
      }

      if (pieces.length === 0) {
        let container = inputEl.parentElement;
        for (let d = 0; d < 2 && container; d++) {
          const siblingInputs = container.querySelectorAll('input[type="file"]');
          if (siblingInputs.length > 1) break;
          const heading = container.querySelector('h1, h2, h3, h4, button, label, .title, .label, strong');
          if (heading && heading !== inputEl) {
            const hTxt = cleanTextSnippet(heading.textContent || heading.innerText, 50);
            if (hTxt) pieces.push(hTxt);
          }
          const rawTxt = cleanTextSnippet(container.textContent || '', 65);
          if (rawTxt && rawTxt.length <= 65) pieces.push(rawTxt);
          if (pieces.length > 0) break;
          container = container.parentElement;
        }
      }

      if (pieces.length === 0 && lastTriggerButtonText && (Date.now() - lastTriggerTimestamp) < TRIGGER_MEMORY_MS) {
        pieces.push(lastTriggerButtonText);
      }
    } catch (_) {}

    const unique = [];
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (p && !unique.includes(p)) unique.push(p);
    }
    if (unique.length > 0) return unique.slice(0, 2).join(' · ').slice(0, 80);
    if (inputEl.id) return '#' + inputEl.id;
    if (inputEl.name) return inputEl.name;
    return '파일 업로드 창 #' + (fallbackIndex + 1);
  }

  function buildInputDescriptor(inputEl, indexAmongAll) {
    const allInputs = Array.from(document.querySelectorAll('input[type="file"]'));
    const idx = typeof indexAmongAll === 'number' ? indexAmongAll : Math.max(0, allInputs.indexOf(inputEl));
    const label = extractInputLabelText(inputEl, idx);
    let inputKey = '';
    if (inputEl.id) {
      inputKey = 'id:' + inputEl.id;
    } else if (inputEl.name) {
      inputKey = 'name:' + inputEl.name;
    } else {
      const normLbl = label.toLowerCase().replace(NORM_KEY_RE, '').slice(0, 28);
      inputKey = normLbl ? ('lbl:' + normLbl) : ('idx:' + idx);
    }
    const visible = !!(inputEl.offsetParent !== null || (inputEl.parentElement && inputEl.parentElement.offsetParent !== null));
    return {
      inputKey: inputKey,
      inputLabel: label,
      explicitSlot: (inputEl.getAttribute('data-zalnet-slot') || '').trim().toLowerCase(),
      id: inputEl.id || '',
      name: inputEl.name || '',
      accept: inputEl.getAttribute('accept') || '',
      visible: visible,
      domIndex: idx
    };
  }

  async function notifyParentCapturedExcel(file, descriptor, extraFileCount) {
    if (!file || !isExcelLikeFile(file)) return;
    if (file.size > MAX_SHARED_EXCEL_BYTES) return;
    try {
      const arrayBuffer = await file.arrayBuffer();
      window.parent.postMessage({
        type: 'ZALNET_EXCEL_FILE_CAPTURED',
        appId: APP_ID,
        fileName: file.name || 'excel_upload.xlsx',
        mimeType: file.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: file.size || 0,
        extraFileCount: extraFileCount || 0,
        arrayBuffer: arrayBuffer,
        descriptor: descriptor || { inputKey: '', inputLabel: '드래그 앤 드롭', explicitSlot: '', id: '', name: '' }
      }, '*', [arrayBuffer]);
    } catch (_) {}
  }

  const processedInputs = new WeakMap();
  function processCapturedFileInput(target, ev) {
    if (!target || target.tagName !== 'INPUT' || target.type !== 'file') return;
    if (target.__zalnetInjecting) return;
    if (ev && processedInputs.get(target) === ev.timeStamp) return;
    if (ev) processedInputs.set(target, ev.timeStamp);

    const files = target.files;
    if (!files || files.length === 0) return;
    const excelFiles = Array.from(files).filter(isExcelLikeFile);
    if (excelFiles.length === 0) return;
    const descriptor = buildInputDescriptor(target);
    notifyParentCapturedExcel(excelFiles[0], descriptor, excelFiles.length - 1);
  }

  document.addEventListener('change', function(e) {
    processCapturedFileInput(e.target, e);
  }, true);

  document.addEventListener('drop', function(e) {
    try {
      const files = e.dataTransfer && e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
      const excelFiles = files.filter(isExcelLikeFile);
      if (excelFiles.length === 0) return;
      const dropEl = e.target && e.target.closest ? e.target.closest('section, div, form, main') : null;
      const nearbyInput = dropEl ? dropEl.querySelector('input[type="file"]') : null;
      const descriptor = nearbyInput
        ? buildInputDescriptor(nearbyInput)
        : {
            inputKey: '',
            inputLabel: cleanTextSnippet((e.target && (e.target.textContent || e.target.innerText)) || '드래그 앤 드롭 영역', 55),
            explicitSlot: '',
            id: '',
            name: ''
          };
      notifyParentCapturedExcel(excelFiles[0], descriptor, excelFiles.length - 1);
    } catch (_) {}
  }, true);

  const dynamicFileInputs = new Set();
  const origCreateElement = document.createElement.bind(document);
  document.createElement = function(tagName, options) {
    const el = origCreateElement(tagName, options);
    if (typeof tagName === 'string' && tagName.toLowerCase() === 'input') {
      el.addEventListener('change', function(ev) {
        if (el.type === 'file') {
          dynamicFileInputs.add(el);
          processCapturedFileInput(el, ev);
        }
      }, true);
    }
    return el;
  };

  function clearArmedSharedExcel() {
    armedSharedExcelPayload = null;
    clearTimeout(armedExpireTimer);
  }

  function buildFileFromPayload(fileName, mimeType, dataPayload) {
    let bytes;
    if (dataPayload instanceof ArrayBuffer) {
      bytes = new Uint8Array(dataPayload);
    } else if (ArrayBuffer.isView(dataPayload)) {
      bytes = new Uint8Array(dataPayload.buffer, dataPayload.byteOffset, dataPayload.byteLength);
    } else {
      const binary = atob(String(dataPayload || ''));
      const len = binary.length;
      bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], fileName || 'shared_excel.xlsx', {
      type: mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      lastModified: Date.now()
    });
  }

  function injectExcelIntoInputElement(inputEl, fileName, mimeType, dataPayload) {
    const file = buildFileFromPayload(fileName, mimeType, dataPayload);
    const dt = new DataTransfer();
    dt.items.add(file);
    inputEl.__zalnetInjecting = true;
    try {
      inputEl.files = dt.files;
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    } finally {
      setTimeout(function() {
        inputEl.__zalnetInjecting = false;
      }, 800);
    }
  }

  function handleArmedInputTrigger(inputEl) {
    if (!armedSharedExcelPayload || !inputEl || !isExcelCompatibleInput(inputEl)) return false;
    const payload = armedSharedExcelPayload;
    clearArmedSharedExcel();

    const meta = buildInputDescriptor(inputEl);
    setTimeout(function() {
      injectExcelIntoInputElement(inputEl, payload.fileName, payload.mimeType, payload.arrayBuffer || payload.base64);
      window.parent.postMessage({
        type: 'ZALNET_ARMED_INJECT_SUCCESS',
        appId: APP_ID,
        slotId: payload.slotId,
        fileName: payload.fileName,
        matchedInputKey: meta.inputKey,
        matchedLabel: meta.inputLabel
      }, '*');
    }, 0);
    return true;
  }

  /* File System Access API (showOpenFilePicker) 캡처 및 자동 주입 지원 */
  if (typeof window.showOpenFilePicker === 'function') {
    const origShowOpenFilePicker = window.showOpenFilePicker.bind(window);
    window.showOpenFilePicker = async function(options) {
      if (armedSharedExcelPayload) {
        const payload = armedSharedExcelPayload;
        clearArmedSharedExcel();
        const file = buildFileFromPayload(payload.fileName, payload.mimeType, payload.arrayBuffer || payload.base64);
        const mockHandle = {
          kind: 'file',
          name: file.name,
          getFile: async function() { return file; },
          isSameEntry: async function() { return false; },
          queryPermission: async function() { return 'granted'; },
          requestPermission: async function() { return 'granted'; }
        };
        window.parent.postMessage({
          type: 'ZALNET_ARMED_INJECT_SUCCESS',
          appId: APP_ID,
          slotId: payload.slotId,
          fileName: payload.fileName,
          matchedInputKey: 'picker:showOpenFilePicker',
          matchedLabel: '파일 선택기(showOpenFilePicker)'
        }, '*');
        return [mockHandle];
      }

      const handles = await origShowOpenFilePicker(options);
      try {
        if (Array.isArray(handles)) {
          handles.forEach(function(h) {
            if (h && typeof h.getFile === 'function' && !h.__zalnetWrapped) {
              h.__zalnetWrapped = true;
              const origGetFile = h.getFile.bind(h);
              h.getFile = async function() {
                const f = await origGetFile();
                if (f && isExcelLikeFile(f)) {
                  const lbl = (lastTriggerButtonText && (Date.now() - lastTriggerTimestamp) < TRIGGER_MEMORY_MS)
                    ? lastTriggerButtonText
                    : '파일 선택기';
                  const normLbl = lbl.toLowerCase().replace(NORM_KEY_RE, '').slice(0, 28);
                  notifyParentCapturedExcel(f, {
                    inputKey: normLbl ? ('lbl:' + normLbl) : 'picker:showOpenFilePicker',
                    inputLabel: lbl,
                    explicitSlot: '',
                    id: '',
                    name: ''
                  });
                }
                return f;
              };
            }
          });
        }
      } catch (_) {}
      return handles;
    };
  }

  /* <label for="..."> 및 내부 <input type="file"> 클릭 가로채기 */
  document.addEventListener('click', function(e) {
    if (!armedSharedExcelPayload) return;
    const lbl = e.target && e.target.closest ? e.target.closest('label') : null;
    if (!lbl) return;
    let targetInput = null;
    if (lbl.htmlFor) {
      targetInput = document.getElementById(lbl.htmlFor);
    } else {
      targetInput = lbl.querySelector('input[type="file"]');
    }
    if (targetInput && isExcelCompatibleInput(targetInput)) {
      e.preventDefault();
      e.stopPropagation();
      handleArmedInputTrigger(targetInput);
    }
  }, true);

  const origInputClick = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function() {
    if (this.type === 'file') {
      dynamicFileInputs.add(this);
      if (handleArmedInputTrigger(this)) {
        return;
      }
    }
    return origInputClick.apply(this, arguments);
  };

  /* 동적 파일 업로드 버튼 자동 탐색 및 클릭 트리거 */
  function findAndTriggerDynamicUploadButton(slotId, posWords, negWords, singleSlotApp) {
    try {
      const clickables = Array.from(document.querySelectorAll('button, label, [role="button"], a, .btn, [onclick]'));
      const scored = [];

      for (let i = 0; i < clickables.length; i++) {
        const el = clickables[i];
        if (!el || el.disabled) continue;
        if (el.offsetParent === null && (!el.parentElement || el.parentElement.offsetParent === null)) continue;

        const txt = cleanTextSnippet(el.textContent || el.innerText || '', 60);
        const attrHay = ((el.id || '') + ' ' + (el.className || '') + ' ' + (el.getAttribute('title') || '') + ' ' + (el.getAttribute('aria-label') || '')).toLowerCase();
        const hay = (txt + ' ' + attrHay).toLowerCase();

        if (!txt && !attrHay.trim()) continue;
        if (DOWNLOAD_EXCLUDE_RE.test(hay)) continue;

        let score = 0;
        let negHit = 0;
        if (UPLOAD_TRIGGER_RE.test(hay)) score += 20;

        for (let p = 0; p < posWords.length; p++) {
          if (hay.includes(posWords[p].toLowerCase())) score += 25;
        }
        for (let n = 0; n < negWords.length; n++) {
          if (hay.includes(negWords[n].toLowerCase())) {
            score -= 60;
            negHit++;
          }
        }

        if (negHit === 0 && score >= 20) {
          scored.push({ el: el, score: score });
        }
      }

      scored.sort(function(a, b) { return b.score - a.score; });
      const best = scored[0];
      const second = scored[1];
      if (!best) return false;

      const canClick = singleSlotApp
        ? (scored.length === 1 || !second || (best.score - second.score) >= 10)
        : (best.score >= 40 && (!second || (best.score - second.score) >= 15));

      if (canClick) {
        best.el.click();
        return true;
      }
    } catch (_) {}
    return false;
  }

  function collectExcelInputCandidates() {
    const domInputs = Array.from(document.querySelectorAll('input[type="file"]'));
    const merged = [...domInputs];
    dynamicFileInputs.forEach(function(el) {
      if (!el || !el.isConnected) {
        dynamicFileInputs.delete(el);
        return;
      }
      if (el.type === 'file' && !merged.includes(el)) {
        merged.push(el);
      }
    });

    const list = [];
    merged.forEach(function(el, idx) {
      if (!isExcelCompatibleInput(el)) return;
      list.push({ element: el, meta: buildInputDescriptor(el, idx) });
    });
    return list;
  }

  window.addEventListener('message', function(ev) {
    const msg = ev.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ZALNET_ARM_EXCEL_INJECT') {
      armedSharedExcelPayload = {
        slotId: msg.slotId,
        fileName: msg.fileName,
        mimeType: msg.mimeType,
        base64: msg.base64,
        arrayBuffer: msg.arrayBuffer || null
      };
      clearTimeout(armedExpireTimer);
      armedExpireTimer = setTimeout(function() {
        armedSharedExcelPayload = null;
      }, 60000);
      return;
    }

    if (msg.type === 'ZALNET_DISARM_EXCEL_INJECT') {
      clearArmedSharedExcel();
      return;
    }

    if (msg.type === 'ZALNET_SCAN_EXCEL_INPUTS') {
      const candidates = collectExcelInputCandidates().map(function(item) { return item.meta; });
      window.parent.postMessage({
        type: 'ZALNET_SCAN_INPUTS_RESULT',
        requestId: msg.requestId || '',
        appId: APP_ID,
        candidates: candidates
      }, '*');
      return;
    }

    if (msg.type === 'ZALNET_INJECT_SHARED_EXCEL') {
      try {
        const candidates = collectExcelInputCandidates();
        const candidateMetas = candidates.map(function(item) { return item.meta; });
        const posWords = Array.isArray(msg.positiveKeywords) ? msg.positiveKeywords : [];
        const negWords = Array.isArray(msg.negativeKeywords) ? msg.negativeKeywords : [];

        if (candidates.length === 0) {
          armedSharedExcelPayload = {
            slotId: msg.slotId,
            fileName: msg.fileName,
            mimeType: msg.mimeType,
            base64: msg.base64,
            arrayBuffer: msg.arrayBuffer || null
          };
          clearTimeout(armedExpireTimer);
          armedExpireTimer = setTimeout(function() {
            armedSharedExcelPayload = null;
          }, 60000);

          const autoClicked = msg.autoTriggerUploadButton === true
            ? findAndTriggerDynamicUploadButton(msg.slotId, posWords, negWords, !!msg.singleSlotApp)
            : false;

          setTimeout(function() {
            const consumed = !armedSharedExcelPayload;
            window.parent.postMessage({
              type: 'ZALNET_INJECT_RESULT',
              requestId: msg.requestId || '',
              appId: APP_ID,
              ok: consumed,
              armedTriggered: consumed,
              reason: consumed ? '' : (autoClicked ? 'ARMED_WAITING_CLICK' : 'NO_INPUT_FOUND'),
              candidates: []
            }, '*');
          }, 120);
          return;
        }

        let chosen = null;

        if (msg.forceInputKey) {
          chosen = candidates.find(function(c) { return c.meta.inputKey === msg.forceInputKey; }) || null;
          if (!chosen) {
            window.parent.postMessage({
              type: 'ZALNET_INJECT_RESULT',
              requestId: msg.requestId || '',
              appId: APP_ID,
              ok: false,
              reason: 'FORCED_INPUT_NOT_FOUND',
              candidates: candidateMetas
            }, '*');
            return;
          }
        } else {
          const scored = candidates.map(function(c) {
            let score = 0;
            const hay = (c.meta.id + ' ' + c.meta.name + ' ' + c.meta.inputLabel).toLowerCase();
            if (c.meta.explicitSlot && c.meta.explicitSlot === msg.slotId) score += 120;
            if (msg.preferredInputKey && c.meta.inputKey === msg.preferredInputKey) score += 100;

            let negHit = 0;
            for (let i = 0; i < posWords.length; i++) {
              if (hay.includes(posWords[i].toLowerCase())) score += 25;
            }
            for (let i = 0; i < negWords.length; i++) {
              if (hay.includes(negWords[i].toLowerCase())) {
                score -= 60;
                negHit++;
              }
            }
            if (candidates.length === 1 && msg.singleSlotApp && negHit === 0) {
              score += 20;
            }
            return { item: c, score: score };
          }).sort(function(a, b) { return b.score - a.score; });

          const top = scored[0];
          const second = scored[1];
          const isClearWinner = top && top.score >= 20 && (!second || (top.score - second.score) >= 15);
          if (isClearWinner) {
            chosen = top.item;
          }
        }

        if (!chosen) {
          window.parent.postMessage({
            type: 'ZALNET_INJECT_RESULT',
            requestId: msg.requestId || '',
            appId: APP_ID,
            ok: false,
            reason: 'AMBIGUOUS',
            candidates: candidateMetas
          }, '*');
          return;
        }

        clearArmedSharedExcel();
        injectExcelIntoInputElement(chosen.element, msg.fileName, msg.mimeType, msg.arrayBuffer || msg.base64);
        window.parent.postMessage({
          type: 'ZALNET_INJECT_RESULT',
          requestId: msg.requestId || '',
          appId: APP_ID,
          ok: true,
          matchedInputKey: chosen.meta.inputKey,
          matchedLabel: chosen.meta.inputLabel
        }, '*');
      } catch (err) {
        window.parent.postMessage({
          type: 'ZALNET_INJECT_RESULT',
          requestId: msg.requestId || '',
          appId: APP_ID,
          ok: false,
          reason: err && err.message ? err.message : 'INJECT_ERROR',
          candidates: []
        }, '*');
      }
    }
  });
})();
<\/script>`;

      const appearance = (window.zalnetDesktopAppearance?.headMarkup() || '') + (window.deskWallpaperHead?.(appId) || '');
      if (/<head[^>]*>/i.test(rawHtml)) {
        return rawHtml.replace(/<head[^>]*>/i, (match) => `${match}${appearance}\n${bridgeScript}`);
      }
      return `${appearance}${bridgeScript}\n${rawHtml}`;
    }

    /* =========================================================================
       8. 데이터 저장 폴더 변경 · 기존 폴더 자동 찾기 · 복원
       ========================================================================= */
    