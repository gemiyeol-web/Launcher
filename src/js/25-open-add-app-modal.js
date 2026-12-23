function openAddAppModal() {
      const rbBtn = document.getElementById('btn-rollback-source');
      if (rbBtn) rbBtn.classList.add('hidden');
      document.getElementById('edit-modal-title').innerText = '새 HTML 프로그램 추가';
      document.getElementById('edit-app-id').value = '';
      document.getElementById('edit-app-url').value = '';
      document.getElementById('edit-app-name').value = '';
      document.getElementById('edit-app-category').value = 'CUSTOM';
      document.getElementById('edit-app-subtitle').value = '';
      document.getElementById('edit-app-desc').value = '';
      document.getElementById('edit-app-version').value = 'AUTO';
      document.getElementById('edit-app-exclude-backup').checked = false;
      renderColorPicker('rose');
      document.getElementById('btn-reload-source').style.display = 'none';
      document.getElementById('btn-delete-app').style.display = 'none';
      openModal('edit-modal');
    }

    async function autoFillFromGitHubUrl() {
      const rawUrl = toRawGitHubUrl(document.getElementById('edit-app-url').value);
      if (!rawUrl) {
        showToast('먼저 GitHub 주소를 입력해 주세요.', 'error');
        return;
      }
      document.getElementById('edit-app-url').value = rawUrl;
      showToast('GitHub에서 파일 정보를 읽어오는 중...');
      try {
        const res = await fetchWithTimeout(`${rawUrl}${rawUrl.includes('?')?'&':'?'}t=${Date.now()}`, { cache: 'no-store' }, 8000);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = checkAppDocument(await res.text());
        const detectedTitle = extractTitleFromHtml(html);
        const detectedVer = detectVersionFromHtml(html, rawUrl);

        if (detectedTitle && !document.getElementById('edit-app-name').value.trim()) {
          document.getElementById('edit-app-name').value = detectedTitle;
        }
        if (detectedVer) {
          document.getElementById('edit-app-version').value = detectedVer;
        }
        showToast('프로그램 제목과 버전 정보를 자동으로 채웠습니다.');
      } catch (e) {
        showToast(`자동 인식 실패: ${e.message}`, 'error');
      }
    }

    async function saveAppEdit() {
      const id = document.getElementById('edit-app-id').value;
      const rawUrl = toRawGitHubUrl(document.getElementById('edit-app-url').value);
      const name = stripVersionFromName(document.getElementById('edit-app-name').value.trim());
      const category = (document.getElementById('edit-app-category').value.trim() || 'CUSTOM').toUpperCase();
      const accentColor = document.getElementById('edit-app-color').value || 'indigo';
      const subtitle = document.getElementById('edit-app-subtitle').value.trim();
      const desc = document.getElementById('edit-app-desc').value.trim();
      const versionInput = document.getElementById('edit-app-version').value.trim() || 'AUTO';
      const excludeFromBackup = document.getElementById('edit-app-exclude-backup').checked;
      const versionManual = versionInput.toUpperCase() !== 'AUTO';

      if (!name || !rawUrl) {
        showToast('프로그램 이름과 GitHub 주소를 입력해 주세요.', 'error');
        return;
      }

      if (id) {
        const app = appsList.find(a => a.id === id);
        if (app) {
          const urlChanged = toRawGitHubUrl(app.rawUrl) !== rawUrl;
          app.name = name;
          app.category = category;
          app.accentColor = accentColor;
          setTimeout(() => { if (typeof broadcastThemeToRunningApps === 'function') broadcastThemeToRunningApps(); }, 50);
          app.subtitle = subtitle;
          app.desc = desc;
          app.versionManual = versionManual;
          app.excludeFromBackup = excludeFromBackup;
          app.version = versionManual ? versionInput : (app.version || 'CHECKING...');
          app.rawUrl = rawUrl;

          if (urlChanged) {
            if(!versionManual)app.version='CHECKING...'; app.lastUpdated=''; delete appLastCheckedAt[app.id];
            await removeAppHtmlCache(app.id);
            delete appUpdateAvailable[app.id];
          }
        }
      } else {
        appsList.push({
          id: 'app_' + Date.now(),
          name,
          category,
          accentColor,
          subtitle: subtitle || 'Custom Web Module',
          desc: desc || 'GitHub에서 연동된 사용자 정의 업무 프로그램입니다.',
          version: versionManual ? versionInput : 'CHECKING...',
          versionManual,
          excludeFromBackup,
          lastUpdated: '',
          iconType: 'custom',
          rawUrl
        });
      }

      await saveLauncherConfig();
      closeModal('edit-modal');
      renderQuickTabs(); await renderDashboard();
      await syncAllMetadataFromGitHub(false);
      showToast(`'${name}' 프로그램이 저장되었습니다.`);
    }

    async function deleteAppFromModal() {
      const id = document.getElementById('edit-app-id').value;
      const app = appsList.find(a => a.id === id);
      if (!app) return;

      const ok = await showConfirm('프로그램 삭제', `'${app.name}' 카드를 런처 목록에서 제거할까요?\n(저장 폴더의 데이터 파일은 삭제되지 않습니다.)`);
      if (!ok) return;

      appsList = appsList.filter(a => a.id !== id);
      runningAppIds.delete(id);
      openTabOrder = openTabOrder.filter(item => item !== id);
      delete appUpdateAvailable[id];
      const frame = document.getElementById(`frame-${id}`);
      if (frame) frame.remove();

      await saveLauncherConfig();
      closeModal('edit-modal');
      updateHeaderViewControls();
      renderQuickTabs();
      await renderDashboard();
      showToast(`'${app.name}' 항목이 삭제되었습니다.`);
    }

    async function reloadAppFromModal() {
      const id = document.getElementById('edit-app-id').value;
      if (!id) return;
      const ok = await showConfirm('최신 코드 재시작', '현재 화면을 닫고 GitHub에서 최신 코드를 다시 불러올까요?');
      if (!ok) return;
      closeModal('edit-modal');
      await openOrSwitchApp(id, true);
    }

    /* =========================================================================
       15. 실시간 자동 백업 · 구버전/개별 JSON 백업 호환 복원 엔진
       ========================================================================= */
    function isBackupExcludedApp(appId) {
      if (!appId) return false;
      if (appId === 'folder') return true;
      const matched = appsList.find(a => a.id === appId);
      return !!(matched && matched.excludeFromBackup);
    }

    async function getBackupDir(ensureExists = true) {
      const backupDir = await getFilePath('backups');
      if (ensureExists && isTauriEnv()) {
        const tauri = getTauri();
        try {
          await tauri.core.invoke('open_folder_silent_ensure', { path: backupDir });
        } catch (e) {
          if (tauri.fs && tauri.fs.mkdir) {
            try { await tauri.fs.mkdir(backupDir, { recursive: true }); } catch (_) {}
          }
        }
      }
      return backupDir;
    }

    function countBackupPayloadData(payload) {
      let totalKeys = 0;
      let totalIdbRecords = 0;
      if (!payload || typeof payload !== 'object') {
        return { totalKeys: 0, totalIdbRecords: 0, hasAnyData: false };
      }
      if (payload.appsData && typeof payload.appsData === 'object') {
        for (const appId of Object.keys(payload.appsData)) {
          if (isBackupExcludedApp(appId)) continue;
          const obj = payload.appsData[appId];
          if (obj && typeof obj === 'object') {
            totalKeys += Object.keys(obj).length;
          }
        }
      }
      if (payload.appsIdbData && typeof payload.appsIdbData === 'object') {
        for (const appId of Object.keys(payload.appsIdbData)) {
          if (isBackupExcludedApp(appId)) continue;
          const st = getIdbStats(payload.appsIdbData[appId]);
          totalIdbRecords += st.recordCount;
        }
      }
      return {
        totalKeys,
        totalIdbRecords,
        hasAnyData: totalKeys > 0 || totalIdbRecords > 0
      };
    }

    /* 백업 파일명에서 날짜/시각 추출 (실제 최신순 정렬용) */
    function extractBackupTimestamp(fileName) {
      const mDateTime = String(fileName || '').match(/(\d{4})[-_](\d{2})[-_](\d{2})[T_-](\d{2})[-_](\d{2})[-_](\d{2})/);
      if (mDateTime) {
        return Date.UTC(
          Number(mDateTime[1]),
          Number(mDateTime[2]) - 1,
          Number(mDateTime[3]),
          Number(mDateTime[4]),
          Number(mDateTime[5]),
          Number(mDateTime[6])
        );
      }
      const mDate = String(fileName || '').match(/(\d{4})[-_](\d{2})[-_](\d{2})/);
      if (mDate) {
        return Date.UTC(Number(mDate[1]), Number(mDate[2]) - 1, Number(mDate[3]), 23, 59, 59);
      }
      return 0;
    }

    function resolveCanonicalAppId(rawKey, extraValidIds = null) {
      const clean = String(rawKey || '').trim().toLowerCase();
      if (!clean) return null;

      if (extraValidIds && extraValidIds.has(clean)) {
        return clean;
      }

      const byExactId = appsList.find(a => a.id.toLowerCase() === clean);
      if (byExactId) return byExactId.id;

      const noSpace = clean.replace(/[\s_-]+/g, '');
      const byName = appsList.find(a => a.name.toLowerCase().replace(/[\s_-]+/g, '') === noSpace);
      if (byName) return byName.id;

      const aliasMap = {
        beurer: 'beurer',
        보이러: 'beurer',
        보이러관리: 'beurer',
        coupang: 'coupang',
        쿠팡: 'coupang',
        쿠팡관리: 'coupang',
        ad: 'ad',
        ads: 'ad',
        광고: 'ad',
        광고관리: 'ad',
        margin: 'margin',
        마진: 'margin',
        마진관리: 'margin',
        마진시뮬레이터: 'margin',
        qna: 'qna',
        cs: 'qna',
        문의: 'qna',
        문의관리: 'qna',
        balju: 'balju',
        order: 'balju',
        발주: 'balju',
        발주관리: 'balju',
        report: 'report',
        sales: 'report',
        매출: 'report',
        매출분석: 'report',
        매출분석기: 'report',
        folder: 'folder',
        문서: 'folder',
        문서관리: 'folder',
        폴더관리: 'folder'
      };
      return aliasMap[noSpace] || null;
    }

    function coerceStorageEntryMap(rawObj) {
      const out = {};
      if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return out;
      for (const [k, v] of Object.entries(rawObj)) {
        if (v === undefined || v === null) continue;
        out[k] = typeof v === 'string' ? v : JSON.stringify(v);
      }
      return out;
    }

    /* 구버전 백업 JSON 및 개별 앱 파일(beurer_storage.json, beurer_idb.json 등) 호환 파서 */
    function normalizeBackupPayload(rawJson, fileNameHint = '') {
      if (!rawJson || typeof rawJson !== 'object') return null;

      const configIds = new Set();
      if (Array.isArray(rawJson.launcherConfig)) {
        rawJson.launcherConfig.forEach(item => {
          if (item && item.id) configIds.add(String(item.id).toLowerCase());
        });
      }

      const result = {
        formatVersion: 2,
        createdAt: rawJson.createdAt || new Date().toISOString(),
        launcherConfig: Array.isArray(rawJson.launcherConfig) ? rawJson.launcherConfig : [],
        appsData: {},
        appsIdbData: {},
        detectedFormat: 'unknown'
      };

      const cleanFileName = String(fileNameHint || '').trim();
      const lowerFileName = cleanFileName.toLowerCase();

      // 0) 개별 앱 저장소 파일명 최우선 판별 (beurer_storage.json, beurer_idb_2026-12-02.json, beurer_storage (1).json 등)
      const singleFileMatch = lowerFileName.match(
        /^([a-z0-9_-]+)_(storage|idb)(?:[-_]?\d{4}[-_]?\d{2}[-_]?\d{2})?(?:\s*\(\d+\))?\.json$/
      );
      if (singleFileMatch) {
        const rawPrefix = singleFileMatch[1];
        const fileKind = singleFileMatch[2];
        const targetAppId = resolveCanonicalAppId(rawPrefix, configIds) || rawPrefix;
        if (fileKind === 'idb') {
          result.appsIdbData[targetAppId] = rawJson;
          result.detectedFormat = `single-app-idb:${targetAppId}`;
        } else {
          result.appsData[targetAppId] = coerceStorageEntryMap(rawJson);
          result.detectedFormat = `single-app-storage:${targetAppId}`;
        }
        return result;
      }

      // Case A: 표준 v2 포맷 (appsData / appsIdbData)
      if ((rawJson.appsData && typeof rawJson.appsData === 'object') || (rawJson.appsIdbData && typeof rawJson.appsIdbData === 'object')) {
        if (rawJson.appsData && typeof rawJson.appsData === 'object') {
          for (const [k, v] of Object.entries(rawJson.appsData)) {
            const appId = resolveCanonicalAppId(k, configIds) || k;
            if (v && typeof v === 'object') {
              result.appsData[appId] = coerceStorageEntryMap(v);
            }
          }
        }
        if (rawJson.appsIdbData && typeof rawJson.appsIdbData === 'object') {
          for (const [k, v] of Object.entries(rawJson.appsIdbData)) {
            const appId = resolveCanonicalAppId(k, configIds) || k;
            if (v && typeof v === 'object') {
              result.appsIdbData[appId] = v;
            }
          }
        }
        result.detectedFormat = 'v2-standard';
        return result;
      }

      // Case B: 구버전 래퍼 포맷 ({ data: {...} } 또는 { storage: {...} } 또는 { apps: {...} })
      const wrapperObj = (rawJson.data && typeof rawJson.data === 'object' && !Array.isArray(rawJson.data))
        ? rawJson.data
        : (rawJson.storage && typeof rawJson.storage === 'object' && !Array.isArray(rawJson.storage))
          ? rawJson.storage
          : (rawJson.apps && typeof rawJson.apps === 'object' && !Array.isArray(rawJson.apps))
            ? rawJson.apps
            : null;

      if (wrapperObj) {
        let foundInWrapper = 0;
        for (const [k, v] of Object.entries(wrapperObj)) {
          const appId = resolveCanonicalAppId(k, configIds);
          if (appId && v && typeof v === 'object') {
            result.appsData[appId] = coerceStorageEntryMap(v);
            foundInWrapper++;
          }
        }
        if (foundInWrapper > 0) {
          result.detectedFormat = 'v1-wrapper';
          return result;
        }
      }

      // Case C: 최상위 키가 앱 ID/이름인 구버전 평면 구조 ({ beurer: {...}, coupang: {...} })
      const metaKeys = new Set(['formatversion', 'createdat', 'updatedat', 'launcherconfig', 'reason', 'updatedapps', 'settings']);
      const matchedAppKeys = [];
      for (const [k, v] of Object.entries(rawJson)) {
        if (metaKeys.has(k.toLowerCase())) continue;
        const appId = resolveCanonicalAppId(k, configIds);
        if (appId && v && typeof v === 'object' && !Array.isArray(v)) {
          matchedAppKeys.push({ appId, val: v });
        }
      }

      if (matchedAppKeys.length > 0) {
        for (const item of matchedAppKeys) {
          result.appsData[item.appId] = coerceStorageEntryMap(item.val);
        }
        result.detectedFormat = 'v1-flat-apps';
        return result;
      }

      // Case D: 파일명에서 앱 ID를 추출할 수 있는 개별 데이터 JSON
      if (lowerFileName) {
        const stem = lowerFileName.replace(/\.json$/, '').replace(/(_storage|_idb|_backup|_data|\s*\(\d+\))/g, '');
        const byStem = resolveCanonicalAppId(stem, configIds);
        if (byStem) {
          const looksLikeIdb = Object.values(rawJson).some(v => v && typeof v === 'object' && v.stores && typeof v.stores === 'object');
          if (looksLikeIdb) {
            result.appsIdbData[byStem] = rawJson;
            result.detectedFormat = `single-app-idb:${byStem}`;
          } else {
            result.appsData[byStem] = coerceStorageEntryMap(rawJson);
            result.detectedFormat = `single-app-storage:${byStem}`;
          }
          return result;
        }
      }

      return null;
    }

    /* 폴더 내 최신 백업 파일에서 비어 있는 앱만 안전하게 보완 복원 (기존 최신 데이터 보호) */
    