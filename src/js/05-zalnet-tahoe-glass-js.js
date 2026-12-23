
(function () {
  if (window.__ZALNET_TAHOE_GLASS_V2__) return;
  window.__ZALNET_TAHOE_GLASS_V2__ = true;

  /* 대시보드 상단 Soft Scroll Edge (스크롤 시에만 표시) */
  function ensureTopScrollEdge() {
    var edge = document.getElementById("z-tahoe-top-edge");
    if (!edge) {
      edge = document.createElement("div");
      edge.id = "z-tahoe-top-edge";
      edge.setAttribute("aria-hidden", "true");
      document.body.appendChild(edge);
    }
    var hdr = document.getElementById("top-header");
    if (hdr) {
      var hdrZ = parseInt(window.getComputedStyle(hdr).zIndex, 10);
      edge.style.zIndex = String(isNaN(hdrZ) ? 35 : Math.max(1, hdrZ - 1));
    }
    return edge;
  }

  function syncScrollEdge() {
    var edge = ensureTopScrollEdge();
    var dash = document.getElementById("dashboard-view");
    var isDashVisible = !!(dash && !dash.classList.contains("hidden") && window.getComputedStyle(dash).display !== "none");
    edge.classList.toggle("is-visible", isDashVisible && dash.scrollTop > 4);
  }

  function hookLifecycle() {
    var dash = document.getElementById("dashboard-view");
    if (dash && !dash.__zTahoeScrollBound) {
      dash.__zTahoeScrollBound = true;
      dash.addEventListener("scroll", syncScrollEdge, { passive: true });
    }
    ["updateHeaderViewControls", "showDashboard", "openOrSwitchApp", "closeRunningApp", "closeAllRunningApps"].forEach(function (fn) {
      var orig = window[fn];
      if (typeof orig === "function" && !orig.__zTahoeHookedV2) {
        window[fn] = function () {
          var res = orig.apply(this, arguments);
          syncScrollEdge();
          return res;
        };
        window[fn].__zTahoeHookedV2 = true;
      }
    });
  }

  function boot() {
    hookLifecycle();
    syncScrollEdge();
    setTimeout(function () { hookLifecycle(); syncScrollEdge(); }, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
  window.addEventListener("load", boot);
})();
