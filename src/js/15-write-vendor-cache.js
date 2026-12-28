async function writeVendorCache(url, ext, content) {
      if (!content || content.length > VENDOR_MAX_BYTES) return;
      const memKey = `${ext}:${url}`;
      VENDOR_CACHE_MEM.set(memKey, content);
      saveVendorManifestEntry(url, ext, content.length);
      if (isTauriEnv()) {
        try {
          const filePath = await getVendorCacheFilePath(url, ext);
          await nativeWriteText(filePath, content);
        } catch (_) {}
      } else {
        await writeWebPersistValue(`vendor_${hashVendorUrl(url)}_${ext}`, content);
      }
    }

    function extractExternalVendorAssets(rawHtml) {
      const assets = [];
      const seen = new Set();
      if (!rawHtml) return assets;

      const scriptRe = /<script\b([^>]*?)\bsrc\s*=\s*(?:"(https?:\/\/[^"]+)"|'(https?:\/\/[^']+)')([^>]*)>\s*<\/script>/gi;
      let m;
      while ((m = scriptRe.exec(rawHtml)) !== null) {
        const url = m[2] || m[3];
        if (!url || shouldSkipVendorUrl(url) || seen.has(`js:${url}`)) continue;
        seen.add(`js:${url}`);
        assets.push({ url, ext: 'js' });
      }

      const linkRe = /<link\b([^>]*?)>/gi;
      const relRe = /\brel\s*=\s*(?:"[^"]*\bstylesheet\b[^"]*"|'[^']*\bstylesheet\b[^']*')/i;
      const hrefRe = /\bhref\s*=\s*(?:"(https?:\/\/[^"]+)"|'(https?:\/\/[^']+)')/i;
      while ((m = linkRe.exec(rawHtml)) !== null) {
        const attrs = m[1] || '';
        if (!relRe.test(attrs)) continue;
        const hm = hrefRe.exec(attrs);
        const url = hm && (hm[1] || hm[2]);
        if (!url || shouldSkipVendorUrl(url) || seen.has(`css:${url}`)) continue;
        seen.add(`css:${url}`);
        assets.push({ url, ext: 'css' });
      }
      return assets;
    }

    async function cacheSingleVendorAsset(url, ext) {
      if (isOfflineNow() || shouldSkipVendorUrl(url)) return false;
      const lockKey = `${ext}:${url}`;
      if (VENDOR_FETCH_INFLIGHT.has(lockKey)) return VENDOR_FETCH_INFLIGHT.get(lockKey);

      const job = (async () => {
        try {
          const existing = await readVendorCache(url, ext);
          if (existing) return true;
          const res = await fetchWithTimeout(url, { mode: 'cors', cache: 'force-cache' }, 8000);
          if (!res.ok) return false;
          const text = await res.text();
          if (!text || text.length > VENDOR_MAX_BYTES) return false;
          await writeVendorCache(url, ext, text);
          return true;
        } catch (_) {
          return false;
        } finally {
          VENDOR_FETCH_INFLIGHT.delete(lockKey);
        }
      })();

      VENDOR_FETCH_INFLIGHT.set(lockKey, job);
      return job;
    }

    async function precacheAppVendorAssets(rawHtml) {
      if (isOfflineNow() || !rawHtml) return;
      const assets = extractExternalVendorAssets(rawHtml);
      if (assets.length === 0) return;
      await Promise.allSettled(assets.map(item => cacheSingleVendorAsset(item.url, item.ext)));
    }

    async function inlineCachedVendorAssets(rawHtml) {
      let out = String(rawHtml || '');
      let inlinedCount = 0;
      let missingCount = 0;

      // 1) 외부 <script src="..."> 인라인 치환 (minified 코드의 $ 문자 보호를 위해 슬라이스 조립)
      const scriptRe = /<script\b([^>]*?)\bsrc\s*=\s*(?:"(https?:\/\/[^"]+)"|'(https?:\/\/[^']+)')([^>]*)>\s*<\/script>/gi;
      const typeRe = /\btype\s*=\s*(?:"([^"]+)"|'([^']+)')/i;
      let parts = [];
      let lastIdx = 0;
      let m;
      while ((m = scriptRe.exec(out)) !== null) {
        const beforeAttrs = m[1] || '';
        const url = m[2] || m[3];
        const afterAttrs = m[4] || '';
        const allAttrs = `${beforeAttrs} ${afterAttrs}`;
        const tm = typeRe.exec(allAttrs);
        const typeVal = (tm && (tm[1] || tm[2]) || '').trim().toLowerCase();
        const isJsType = !typeVal || typeVal === 'module' || typeVal.includes('javascript');

        if (!isJsType || shouldSkipVendorUrl(url)) continue;

        const cachedJs = await readVendorCache(url, 'js');
        if (cachedJs) {
          const safeJs = cachedJs.replace(/<\/script/gi, '<\\/script');
          const tagOpen = typeVal === 'module' ? '<script type="module">' : '<script>';
          parts.push(out.slice(lastIdx, m.index));
          parts.push(`${tagOpen}\n/* ZALNET OFFLINE VENDOR: ${url} */\n${safeJs}\n<` + `/script>`);
          lastIdx = scriptRe.lastIndex;
          inlinedCount++;
        } else {
          missingCount++;
        }
      }
      if (parts.length > 0) {
        parts.push(out.slice(lastIdx));
        out = parts.join('');
      }

      // 2) 외부 <link rel="stylesheet" href="..."> 인라인 치환
      const linkRe = /<link\b([^>]*?)>/gi;
      const relRe = /\brel\s*=\s*(?:"[^"]*\bstylesheet\b[^"]*"|'[^']*\bstylesheet\b[^']*')/i;
      const hrefRe = /\bhref\s*=\s*(?:"(https?:\/\/[^"]+)"|'(https?:\/\/[^']+)')/i;
      parts = [];
      lastIdx = 0;
      while ((m = linkRe.exec(out)) !== null) {
        const attrs = m[1] || '';
        if (!relRe.test(attrs)) continue;
        const hm = hrefRe.exec(attrs);
        const url = hm && (hm[1] || hm[2]);
        if (!url || shouldSkipVendorUrl(url)) continue;

        const cachedCss = await readVendorCache(url, 'css');
        if (cachedCss) {
          const safeCss = cachedCss.replace(/<\/style/gi, '<\\/style');
          parts.push(out.slice(lastIdx, m.index));
          parts.push(`<style>\n/* ZALNET OFFLINE VENDOR: ${url} */\n${safeCss}\n<` + `/style>`);
          lastIdx = linkRe.lastIndex;
          inlinedCount++;
        } else {
          missingCount++;
        }
      }
      if (parts.length > 0) {
        parts.push(out.slice(lastIdx));
        out = parts.join('');
      }

      return { html: out, inlinedCount, missingCount };
    }

    /* =========================================================================
       6. 런처 구성 · 앱별 엄격 독립 저장소 ({appId}_storage.json & {appId}_idb.json)
       ========================================================================= */
    function mergeDefaultApps(savedList) {
      const list = Array.isArray(savedList) && savedList.length > 0
        ? JSON.parse(JSON.stringify(savedList))
        : JSON.parse(JSON.stringify(DEFAULT_APPS));

      for (const item of list) {
        const source = Object.hasOwn(deskGitHubSources, item.id) && item.id !== 'launcher'
          ? toRawGitHubUrl(deskGitHubSources[item.id]) : null;
        if (source && item.defaultSource !== source) {
          item.rawUrl = source;
          item.pendingSourceRefresh = true;
          item.defaultSource = source;
        }
        const matchedDef = DEFAULT_APPS.find(
          def => def.id === item.id || toRawGitHubUrl(def.rawUrl) === toRawGitHubUrl(item.rawUrl)
        );
        if (item.id === 'folder') {
          if (item.name === '폴더 관리') item.name = '문서 관리';
          item.excludeFromBackup = true;
        }
        /* ZALNETDESK_NAME_MIGRATION */
        const DESK_MIGRATION_MAP = {
          beurer:  { name: "BeurerDesk",  subtitle: "보이러 관리 · Product & N-Delivery Hub", legacy: ["보이러 관리"] },
          coupang: { name: "CoupangDesk", subtitle: "쿠팡 관리 · Rocket Delivery & Inventory", legacy: ["쿠팡 관리"] },
          ad:      { name: "AdDesk",      subtitle: "광고 관리 · Coupang Ads & ROAS Tracker", legacy: ["광고 관리"] },
          margin:  { name: "MarginDesk",  subtitle: "마진 관리 · Margin & Cost Simulator", legacy: ["마진 시뮬레이터", "마진 관리"] },
          qna:     { name: "CareDesk",    subtitle: "문의 관리 · Customer Q&A Response Hub", legacy: ["문의 관리"] },
          balju:   { name: "OrderDesk",   subtitle: "발주 관리 · Purchase Order & Supply Chain", legacy: ["발주 관리"] },
          report:  { name: "SalesDesk",   subtitle: "매출 분석기 · Sales & Channel Analytics", legacy: ["매출 분석기"] },
          folder:  { name: "DocDesk",     subtitle: "문서 관리 · Local File & Document Hub", legacy: ["문서 관리", "폴더 관리"] }
        };
        const dm = DESK_MIGRATION_MAP[item.id];
        if (dm) {
          if (dm.legacy.includes(String(item.name || "").trim())) item.name = dm.name;
          if (!item.subtitle || !/[가-힣]/.test(item.subtitle)) item.subtitle = dm.subtitle;
        }
        /* /ZALNETDESK_NAME_MIGRATION */
        if (!item.accentColor || !APP_COLOR_PALETTE[item.accentColor]) {
          item.accentColor = matchedDef ? matchedDef.accentColor : 'indigo';
        }
        if (!item.category) {
          item.category = matchedDef ? matchedDef.category : 'CUSTOM';
        }
        if (typeof item.versionManual !== 'boolean') {
          item.versionManual = item.autoVersion === false;
        }
        if (matchedDef && matchedDef.excludeFromBackup) {
          item.excludeFromBackup = true;
        }
      }

      for (const defApp of DEFAULT_APPS) {
        const exists = list.some(
          item => item.id === defApp.id || toRawGitHubUrl(item.rawUrl) === toRawGitHubUrl(defApp.rawUrl)
        );
        if (!exists) {
          list.push({ ...JSON.parse(JSON.stringify(defApp)), defaultSource: defApp.rawUrl });
        }
      }
      return list;
    }

    function loadLauncherConfigSync() {
      try {
        const raw = window.localStorage.getItem(LAUNCHER_CONFIG_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        appsList = mergeDefaultApps(parsed);
        try { window.localStorage.setItem(LAUNCHER_CONFIG_KEY, JSON.stringify(appsList)); } catch (_) {}
      } catch (e) {
        appsList = JSON.parse(JSON.stringify(DEFAULT_APPS));
      }
    }

    async function loadLauncherConfig() {
      if (!isTauriEnv()) {
        loadLauncherConfigSync();
        startAutoSleepWatcher();
        return;
      }
      try {
        const cfgPath = await getFilePath('launcher_config.json');
        const raw = await nativeReadText(cfgPath);
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          appsList = mergeDefaultApps(parsed);
        } else if (parsed && Array.isArray(parsed.apps)) {
          appsList = mergeDefaultApps(parsed.apps);
          if (parsed.settings) {
            launcherSettings = {
              ...launcherSettings,
              ...parsed.settings,
              dockLinksVersion: Array.isArray(parsed.settings.quickLinks) ? parsed.settings.dockLinksVersion : launcherSettings.dockLinksVersion,
              sharedExcelEnabled: parsed.settings.sharedExcelEnabled !== false,
              sharedExcelInputMappings: (parsed.settings.sharedExcelInputMappings && typeof parsed.settings.sharedExcelInputMappings === 'object')
                ? parsed.settings.sharedExcelInputMappings
                : (launcherSettings.sharedExcelInputMappings || {}),
              sharedExcelTargetMappings: (parsed.settings.sharedExcelTargetMappings && typeof parsed.settings.sharedExcelTargetMappings === 'object')
                ? parsed.settings.sharedExcelTargetMappings
                : (launcherSettings.sharedExcelTargetMappings || {}),
              sharedExcelExcludeKeywords: Array.isArray(parsed.settings.sharedExcelExcludeKeywords)
                ? parsed.settings.sharedExcelExcludeKeywords
                : (launcherSettings.sharedExcelExcludeKeywords || []),
              fastCacheLaunch: parsed.settings.fastCacheLaunch !== false,
              promptSavePath: parsed.settings.promptSavePath !== false,
              restoreLastTabs: !!parsed.settings.restoreLastTabs,
              autoSleepInactive: !!parsed.settings.autoSleepInactive
            };
            applyTheme(launcherSettings.theme);
            applySandboxBadge();
            applyViewModeUI(launcherSettings.viewMode || 'grid');
          }
        }
        try { window.localStorage.setItem(LAUNCHER_CONFIG_KEY, JSON.stringify(appsList)); } catch (_) {}
      } catch (e) {
        loadLauncherConfigSync();
        await saveLauncherConfig();
      }
      startAutoSleepWatcher();
    }
