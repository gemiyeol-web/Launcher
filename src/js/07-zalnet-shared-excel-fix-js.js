
(function () {
  if (window.__ZALNET_SHARED_EXCEL_FIX_V1__) return;
  window.__ZALNET_SHARED_EXCEL_FIX_V1__ = true;

  /* 1. file:// 비보안 컨텍스트에서도 해시 실패하지 않도록 폴백 제공 */
  function fallbackHashBytes(bytes) {
    var h1 = 0xdeadbeef ^ bytes.length;
    var h2 = 0x41c6ce57 ^ bytes.length;
    for (var i = 0; i < bytes.length; i++) {
      var ch = bytes[i];
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return ("00000000" + (h2 >>> 0).toString(16)).slice(-8) +
           ("00000000" + (h1 >>> 0).toString(16)).slice(-8) +
           "_" + bytes.length.toString(16);
  }

  function installExcelFixes() {
    if (!(window.crypto && window.crypto.subtle)) {
      if (typeof window.computeBytesHash === "function" && !window.computeBytesHash.__zFb) {
        window.computeBytesHash = async function (bytes) { return fallbackHashBytes(bytes || new Uint8Array(0)); };
        window.computeBytesHash.__zFb = true;
      }
      if (typeof window.computeBase64Hash === "function" && !window.computeBase64Hash.__zFb) {
        window.computeBase64Hash = async function (b64) {
          var s = String(b64 || "");
          var arr = new Uint8Array(s.length);
          for (var i = 0; i < s.length; i++) arr[i] = s.charCodeAt(i) & 255;
          return fallbackHashBytes(arr);
        };
        window.computeBase64Hash.__zFb = true;
      }
    }

    /* 2. 이력 파일 저장 실패가 원본 등록 전체를 중단시키지 않도록 보호 */
    if (typeof window.saveSharedExcelHistoryPayload === "function" && !window.saveSharedExcelHistoryPayload.__zSafe) {
      var origSaveHist = window.saveSharedExcelHistoryPayload;
      window.saveSharedExcelHistoryPayload = async function () {
        try { return await origSaveHist.apply(this, arguments); }
        catch (err) { console.warn("[SharedExcel] history payload skip:", err); }
      };
      window.saveSharedExcelHistoryPayload.__zSafe = true;
    }

    /* 3. 런처 직접 업로드/드롭 시 appId 누락으로 무음 증발하던 버그 수정 */
    if (typeof window.handleCapturedExcelFile === "function" && !window.handleCapturedExcelFile.__zFix) {
      var origHandle = window.handleCapturedExcelFile;
      window.handleCapturedExcelFile = async function (msg) {
        if (msg && (!msg.appId || msg.appId === "launcher" || msg.sourceAppId === "launcher")) {
          var allSlots = (typeof SHARED_EXCEL_SLOTS !== "undefined") ? Object.values(SHARED_EXCEL_SLOTS) : [];
          if (allSlots.length > 0 && typeof window.showExcelClassificationPrompt === "function") {
            var b64 = msg.base64 || msg.dataBase64 || "";
            var sha = msg.sha256 || "";
            if (!sha && b64 && typeof window.computeBase64Hash === "function") {
              try { sha = await window.computeBase64Hash(b64); } catch (_) { sha = String(Date.now()); }
            }
            window.showExcelClassificationPrompt({
              appId: "",
              sourceLabel: msg.sourceAppName || "런처 직접 등록",
              fileName: msg.fileName || msg.name || "excel_upload.xlsx",
              mimeType: msg.mimeType || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              size: msg.size || 0,
              extraFileCount: msg.extraFileCount || 0,
              base64: b64,
              sha256: sha,
              inputKey: "",
              inputLabel: "보관할 슬롯을 선택하세요",
              allowedSlots: allSlots
            });
            return;
          }
        }
        return origHandle.apply(this, arguments);
      };
      window.handleCapturedExcelFile.__zFix = true;
    }

    /* 4. 등록 완료 시 설정 UI & 앱 상단 배너 즉시 갱신 */
    if (typeof window.registerSharedExcelToSlot === "function" && !window.registerSharedExcelToSlot.__zFix) {
      var origReg = window.registerSharedExcelToSlot;
      window.registerSharedExcelToSlot = async function () {
        var res = await origReg.apply(this, arguments);
        if (typeof window.__ZALNET_WAKE_ENGINE__ === "function") window.__ZALNET_WAKE_ENGINE__();
        try { if (typeof window.renderSharedExcelSettingsUI === "function") window.renderSharedExcelSettingsUI(); } catch (_) {}
        try { if (typeof window.refreshSharedExcelBanner === "function") window.refreshSharedExcelBanner(); } catch (_) {}
        return res;
      };
      window.registerSharedExcelToSlot.__zFix = true;
    }

    /* 5. 앱 전환/설정 열기 시 배너·보관소 상태 자동 동기화 */
    ["openOrSwitchApp", "showDashboard"].forEach(function (fn) {
      var orig = window[fn];
      if (typeof orig === "function" && !orig.__zExcelBannerSync) {
        window[fn] = function () {
          var res = orig.apply(this, arguments);
          var sync = function () {
            if (typeof window.refreshSharedExcelBanner === "function") window.refreshSharedExcelBanner();
          };
          if (res && typeof res.then === "function") res.then(sync, sync);
          setTimeout(sync, 120);
          setTimeout(sync, 500);
          return res;
        };
        window[fn].__zExcelBannerSync = true;
      }
    });

    ["__zalnetOpenSettingsAsModal", "openSettings", "showSettings"].forEach(function (fn) {
      var orig = window[fn];
      if (typeof orig === "function" && !orig.__zExcelSetSync) {
        window[fn] = function () {
          var res = orig.apply(this, arguments);
          setTimeout(function () {
            if (typeof window.renderSharedExcelSettingsUI === "function") window.renderSharedExcelSettingsUI();
          }, 50);
          return res;
        };
        window[fn].__zExcelSetSync = true;
      }
    });

    /* 6. toWebGitHubUrl도 앱별 정확한 /blob/main/*desk.html 경로로 통일 */
    var EXACT_REPO_FILE_MAP = deskGitHubSources;
    if (typeof window.toWebGitHubUrl === "function" && !window.toWebGitHubUrl.__zMapFix) {
      var origToWeb = window.toWebGitHubUrl;
      window.toWebGitHubUrl = function (url) {
        var m = String(url || "").match(/(?:github\.com|raw\.githubusercontent\.com)\/gemiyeol-web\/([^\/?#]+)/i);
        if (m && EXACT_REPO_FILE_MAP[m[1].toLowerCase()]) {
          return EXACT_REPO_FILE_MAP[m[1].toLowerCase()];
        }
        return origToWeb.apply(this, arguments);
      };
      window.toWebGitHubUrl.__zMapFix = true;
    }
  }

  /* 설정 내 직접 등록 input의 onchange 누락 시 안전 폴백 */
  document.addEventListener("change", function (e) {
    var inp = e.target;
    if (!inp || !inp.matches || !inp.matches('input[type="file"][data-manual-vault-upload]')) return;
    if (typeof inp.onchange === "function") return;
    var slotId = inp.getAttribute("data-manual-vault-upload");
    if (slotId && typeof window.handleManualVaultUpload === "function") {
      window.handleManualVaultUpload(slotId, e);
    }
  }, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", installExcelFixes, { once: true });
  } else {
    installExcelFixes();
  }
  window.addEventListener("load", function () {
    installExcelFixes();
    setTimeout(installExcelFixes, 600);
  });
})();
