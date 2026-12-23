
(function () {
  if (window.__ZALNET_GH_FOOTER_FIX_V2__) return;
  window.__ZALNET_GH_FOOTER_FIX_V2__ = true;

  var LAUNCHER_GH_WEB = deskGitHubSources.launcher;
  var LAUNCHER_GH_RAW = new URL(LAUNCHER_GH_WEB).href
    .replace('https://github.com/', 'https://raw.githubusercontent.com/').replace('/blob/', '/');
  var APP_GH_WEB_MAP = deskGitHubSources;

  function normalizeWebUrl(rawUrl) {
    var u = String(rawUrl || "").trim();
    if (!u) return "";
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    var rawM = u.match(/^https?:\/\/raw\.githubusercontent\.com\/([^\/]+)\/([^\/]+)\/([^\/]+)\/(.+)$/i);
    if (rawM) {
      return "https://github.com/" + rawM[1] + "/" + rawM[2] + "/blob/" + rawM[3] + "/" + rawM[4];
    }
    return u;
  }

  function resolveAppGitHubUrl(appId) {
    var key = String(appId || "").trim().toLowerCase();
    if (APP_GH_WEB_MAP[key]) return APP_GH_WEB_MAP[key];

    var app = (typeof appsList !== "undefined" && Array.isArray(appsList))
      ? appsList.find(function (a) { return String(a.id || "").toLowerCase() === key; })
      : null;

    var raw = app && (app.rawUrl || app.githubUrl || app.url);
    if (raw) {
      var repoM = String(raw).match(/(?:github\.com|raw\.githubusercontent\.com)\/gemiyeol-web\/([^\/?#]+)/i);
      if (repoM && APP_GH_WEB_MAP[repoM[1].toLowerCase()]) {
        return APP_GH_WEB_MAP[repoM[1].toLowerCase()];
      }
      return normalizeWebUrl(raw);
    }
    return LAUNCHER_GH_WEB;
  }

  async function safeOpenExternalUrl(rawUrl) {
    var url = normalizeWebUrl(rawUrl);
    if (!url) {
      if (typeof window.showToast === "function") window.showToast("열 수 있는 주소가 없습니다.", "error");
      return;
    }
    try {
      var tauri = typeof window.getTauri === "function" ? window.getTauri() : window.__TAURI__;
      if (tauri) {
        var inv = (tauri.core && tauri.core.invoke) || tauri.invoke;
        if (typeof inv === "function") {
          try { await inv("open_external_url", { url: url }); return; } catch (_) {}
        }
        if (tauri.shell && typeof tauri.shell.open === "function") {
          try { await tauri.shell.open(url); return; } catch (_) {}
        }
      }
    } catch (_) {}

    var win = null;
    try { win = window.open(url, "_blank", "noopener,noreferrer"); } catch (_) {}
    if (!win) {
      var a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { a.remove(); }, 120);
    }
  }

  function runLauncherAndAppsUpdate() {
    return window.syncAllMetadataFromGitHub(true);
  }

  function enhanceFooterLinks() {
    var nodes = document.querySelectorAll("#z-v56-footer-meta, #footer-status-text, #zalnet-utility-footer span, #zalnet-utility-footer div, #dashboard-view footer span, #dashboard-view footer div");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.querySelector && el.querySelector(".z-foot-act-link")) continue;
      if (el.children && el.children.length > 0 && el.id !== "z-v56-footer-meta") continue;
      var txt = el.textContent || "";
      if (!/CHECKED\s+.+?(?:NOW|AGO)|USING\s+ZALNETDESK\s+AND\s+GITHUB/i.test(txt)) continue;

      var escaped = txt.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      var htmlStr = escaped
        .replace(/(CHECKED\s+[^|·]+?(?:NOW|AGO))/i, '<button type="button" class="z-foot-act-link" data-z-foot-act="update-all" title="클릭하여 런처 및 앱 업데이트 확인">$1</button>')
        .replace(/(USING\s+ZALNETDESK\s+AND\s+GITHUB)/i, '<button type="button" class="z-foot-act-link" data-z-foot-act="open-launcher-gh" title="클릭하여 런처 GitHub 파일 열기">$1</button>');

      if (htmlStr !== escaped) {
        el.innerHTML = htmlStr;
      }
    }
  }

  function installHooks() {
    window.getLauncherGitHubRepoUrl = function () { return LAUNCHER_GH_WEB; };
    window.getLauncherGitHubRawUrl  = function () { return LAUNCHER_GH_RAW; };
    window.openExternalUrl = safeOpenExternalUrl;
    window.openAppGitHub = function (appId) {
      return safeOpenExternalUrl(resolveAppGitHubUrl(appId));
    };
  }

  document.addEventListener("click", function (e) {
    var actBtn = e.target && e.target.closest && e.target.closest(".z-foot-act-link");
    if (actBtn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var act = actBtn.getAttribute("data-z-foot-act");
      if (act === "update-all") runLauncherAndAppsUpdate();
      else if (act === "open-launcher-gh") safeOpenExternalUrl(LAUNCHER_GH_WEB);
      return;
    }
    var metaEl = e.target && e.target.closest && e.target.closest("#z-v56-footer-meta");
    if (metaEl && !metaEl.querySelector(".z-foot-act-link")) {
      enhanceFooterLinks();
    }
  }, true);

  function boot() {
    installHooks();
    enhanceFooterLinks();
    setTimeout(function () { installHooks(); enhanceFooterLinks(); }, 500);
    setTimeout(function () { installHooks(); enhanceFooterLinks(); }, 1800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
  window.addEventListener("load", boot);
})();
