
(function () {
  if (window.__ZALNET_CLEAN_UI_FIXES_V24__) return;
  window.__ZALNET_CLEAN_UI_FIXES_V24__ = true;

  /* 1. 하단 툴팁 화면 경계 보정 */
  function clampFooterTip() {
    var tip = document.getElementById("z-v63-footer-tip");
    if (!tip || !tip.classList.contains("open")) return;
    var w = tip.offsetWidth;
    if (!w) return;
    var curLeft = parseFloat(tip.style.left);
    if (isNaN(curLeft)) { var r = tip.getBoundingClientRect(); curLeft = r.left + r.width / 2; }
    var clamped = Math.max(w / 2 + 12, Math.min(window.innerWidth - w / 2 - 12, curLeft));
    if (Math.abs(clamped - curLeft) > 0.5) tip.style.left = clamped + "px";
  }
  document.addEventListener("mouseover", function (e) {
    if (e.target && e.target.closest && e.target.closest("#zalnet-utility-footer")) {
      Promise.resolve().then(clampFooterTip);
      setTimeout(clampFooterTip, 16);
    }
  }, true);

  /* 2. 실제 실행 앱 개수 기반 닫기 캡슐(현재 닫기 + 전체 닫기) 동기화 */
  function getOpenAppCount() {
    var c1 = (typeof openTabOrder !== "undefined" && Array.isArray(openTabOrder)) ? openTabOrder.length : 0;
    var c2 = (typeof runningAppIds !== "undefined" && runningAppIds && typeof runningAppIds.size === "number") ? runningAppIds.size : 0;
    var c3 = document.querySelectorAll('#quick-tabs [data-z-v85="tab"], #quick-tabs [data-z-v72-qtab="1"]').length;
    var c4 = parseInt((document.getElementById("header-running-count") || {}).textContent || "0", 10) || 0;
    return Math.max(c1, c2, c3, c4);
  }

  function isAppViewNow() {
    if (typeof activeViewId !== "undefined") {
      return activeViewId !== "dashboard" && activeViewId !== "settings";
    }
    return !!document.querySelector("#workspaces-container .app-frame.active");
  }

  function syncCloseCapsuleState() {
    var cap = document.getElementById("z-v87-close-capsule");
    if (!cap) return;

    var count = getOpenAppCount();
    var appView = isAppViewNow();
    var btnCur = document.getElementById("btn-close-current-app") || cap.querySelector('[data-z-v87-role="close-current"]');
    var btnAll = document.getElementById("btn-close-all-apps") || cap.querySelector('[data-z-v87-role="close-all"]');

    if (count === 0) {
      cap.setAttribute("data-z-v87-capsule", "empty");
      cap.setAttribute("data-z-v414-empty", "1");
      cap.setAttribute("data-z-white-line-hidden", "1");
      cap.style.setProperty("display", "none", "important");
      if (btnCur) btnCur.classList.add("hidden");
      if (btnAll) btnAll.classList.add("hidden");
      return;
    }

    cap.removeAttribute("data-z-white-line-hidden");
    cap.removeAttribute("data-z-v414-empty");
    cap.classList.remove("hidden");
    cap.style.removeProperty("display");
    cap.setAttribute("data-z-v87-capsule", appView ? "both" : "all");

    if (btnCur) {
      btnCur.classList.toggle("hidden", !appView);
      if (appView) btnCur.style.removeProperty("display");
    }
    if (btnAll) {
      btnAll.classList.remove("hidden");
      btnAll.style.removeProperty("display");
      var badge = btnAll.querySelector(".z-v87-count-badge");
      if (badge && badge.textContent!==String(count)) badge.textContent = String(count);
    }
  }

  let capsuleFrame = 0;
  function scheduleSync() {
    if(capsuleFrame)return;
    capsuleFrame=requestAnimationFrame(()=>{capsuleFrame=0;syncCloseCapsuleState()});
  }

  function wrapAsyncLifecycle(fnName) {
    var orig = window[fnName];
    if (typeof orig !== "function" || orig.__zCloseCapV24) return;
    window[fnName] = function () {
      if (fnName === "openOrSwitchApp") {
        var appId = arguments[0];
        var forceReload = arguments[1];
        if (!appId || appId === "dashboard" || appId === "settings") {
          if (typeof window.showDashboard === "function") window.showDashboard();
          if (forceReload && typeof window.syncAllMetadataFromGitHub === "function") {
            return window.syncAllMetadataFromGitHub(true);
          }
          scheduleSync();
          return Promise.resolve();
        }
      }
      var res = orig.apply(this, arguments);
      if (res && typeof res.then === "function") {
        res.then(scheduleSync, scheduleSync);
      } else {
        scheduleSync();
      }
      return res;
    };
    window[fnName].__zCloseCapV24 = true;
  }

  function installAllHooks() {
    ["openOrSwitchApp", "closeRunningApp", "closeAllRunningApps", "sleepApp", "sleepInactiveApps", "showDashboard", "updateHeaderViewControls"].forEach(wrapAsyncLifecycle);
  }

  document.addEventListener("DOMContentLoaded", function () {
    installAllHooks();
    scheduleSync();

  }, { once: true });
  window.addEventListener("load", scheduleSync, {once:true});
})();
