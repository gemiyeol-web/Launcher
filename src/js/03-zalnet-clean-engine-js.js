
(function () {
  if (window.__ZALNET_CLEAN_ENGINE_V24__) return;
  window.__ZALNET_CLEAN_ENGINE_V24__ = true;

  /* A. 초기 깨짐(FOUC) 방지 마스크 */
  var root = document.documentElement;
  root.classList.add("z-booting");
  var revealed = false;
  var reveal = function () {
    if (revealed) return;
    revealed = true;
    root.classList.remove("z-booting");
  };
  var bootAt = Date.now();
  var checkBoot = function () {
    if (revealed) return;
    var hdr = document.getElementById("top-header");
    var grid = document.getElementById("apps-grid");
    var twOk = hdr && window.getComputedStyle(hdr).display === "flex";
    var cardsOk = grid && grid.children.length > 0;
    if (twOk && cardsOk) { setTimeout(reveal, 50); return; }
    if (Date.now() - bootAt > 1800) { reveal(); return; }
    setTimeout(checkBoot, 30);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", checkBoot, { once: true });
  else checkBoot();
  setTimeout(reveal, 2000);

  /* B. CPU 폭주 차단 가드 (유휴 0~1% CPU + 화면·탭·캡슐 변경 즉시 통과) */
  var diag = (window.__ZALNET_CPU_DIAG__ = {
    observers: [], intervals: [], rafCalls: 0,
    throttledObservers: 0, circuitBroken: 0, structuralWakes: 0
  });

  var lastActivityAt = Date.now();
  var activityVersion = 0;
  var markActivity = function () {
    lastActivityAt = Date.now();
    activityVersion++;
  };
  window.__ZALNET_WAKE_ENGINE__ = markActivity;
  ["pointerdown", "click", "keydown", "input", "change", "drop", "resize", "hashchange", "message", "focus", "visibilitychange"].forEach(function (ev) {
    window.addEventListener(ev, markActivity, { passive: true, capture: true });
  });

  var TRANSITION_IDS = new Set([
    "dashboard-view", "settings-view", "confirm-modal", "backup-modal",
    "edit-modal", "excel-target-modal",
    "workspaces-container", "quick-tabs", "apps-grid", "top-header",
    "z-v87-close-capsule", "btn-close-current-app", "btn-close-all-apps",
    "header-running-count", "running-count", "total-count",
    "btn-view-grid", "btn-view-list"
  ]);

  function isRealTransitionRecord(r) {
    var t = r.target;
    if (!t) return false;
    if (t.nodeType === 3 && t.parentElement && TRANSITION_IDS.has(t.parentElement.id)) return true;
    if (t.nodeType !== 1) return false;
    var id = t.id || "";
    if (r.type === "attributes") {
      if (t === document.documentElement && r.attributeName === "class") return true;
      if (id === "apps-grid" && (r.attributeName === "class" || r.attributeName === "data-z-v4-mode" || r.attributeName === "data-z-v75-list-mode")) return true;
      if (r.attributeName === "class" && TRANSITION_IDS.has(id)) return true;
      if (r.attributeName === "class" && t.classList && (t.classList.contains("app-frame") || t.classList.contains("app-card"))) return true;
    }
    if (r.type === "childList" && (r.addedNodes.length > 0 || r.removedNodes.length > 0)) {
      if (TRANSITION_IDS.has(id) || t === document.body) {
        for (var i = 0; i < r.addedNodes.length; i++) {
          var n = r.addedNodes[i];
          if (n.nodeType === 3 && TRANSITION_IDS.has(id)) return true;
          if (n.nodeType === 1 && !/^(STYLE|SCRIPT|LINK)$/.test(n.nodeName)) return true;
        }
        for (var j = 0; j < r.removedNodes.length; j++) {
          var rn = r.removedNodes[j];
          if (rn.nodeType === 3 && TRANSITION_IDS.has(id)) return true;
          if (rn.nodeType === 1 && !/^(STYLE|SCRIPT|LINK)$/.test(rn.nodeName)) return true;
        }
      }
    }
    return false;
  }

  var NativeMO = window.MutationObserver;
  if (typeof NativeMO === "function") {
    window.MutationObserver = function ZalnetGuardedMO(callback) {
      var stack = (new Error().stack || "").split("\n").slice(1, 4).join(" | ");
      var isTailwind = /tailwindcss/i.test(stack);
      var meta = { id: diag.observers.length + 1, isTailwind: isTailwind, calls: 0, throttled: 0, circuitBroken: 0, stack: stack };
      diag.observers.push(meta);

      var pending = [];
      var timer = null;
      var idleRuns = 0;
      var currentDelay = isTailwind ? 80 : 20;
      var structWinStart = Date.now();
      var structRuns = 0;
      var nativeObs = null;

      var seenActivity = activityVersion;

      var isNoiseRecord = function (r) {
        var t = r.target;
        var tag = t && t.nodeName ? t.nodeName.toUpperCase() : "";
        if (tag === "STYLE" || tag === "HEAD" || tag === "SCRIPT" || tag === "LINK") return true;
        if (isTailwind) {
          if (r.type === "attributes" && r.attributeName !== "class") return true;
          if (r.type === "characterData") return true;
        }
        return false;
      };

      var flush = function (forceImmediate) {
        timer = null;
        if (!pending.length) return;
        var batch = pending;
        pending = [];
        if (!forceImmediate) {
          var idleMs = Date.now() - lastActivityAt;
          if (idleMs > 900) {
            idleRuns++;
            if (idleRuns > 4) {
              meta.circuitBroken++;
              diag.circuitBroken++;
              return;
            }
            currentDelay = Math.min(800, currentDelay * 2);
            meta.throttled++;
            diag.throttledObservers++;
          } else {
            idleRuns = 0;
          }
        }
        meta.calls++;
        try { callback.call(nativeObs, batch, nativeObs); }
        catch (err) { console.warn("[ZALNET OPT] Observer err:", err); }
        finally {
          try { nativeObs.takeRecords(); } catch (_) {}
          if (forceImmediate) currentDelay = isTailwind ? 80 : 20;
        }
      };

      nativeObs = new NativeMO(function (records) {
        if (seenActivity !== activityVersion) {
          seenActivity = activityVersion;
          idleRuns = 0;
          currentDelay = isTailwind ? 80 : 20;
        }
        var added = 0;
        var hasTransition = false;
        for (var i = 0; i < records.length && pending.length < 250; i++) {
          var r = records[i];
          if (!isNoiseRecord(r)) {
            pending.push(r);
            added++;
            if (!isTailwind && isRealTransitionRecord(r)) hasTransition = true;
          }
        }
        if (!added) return;

        if (hasTransition) {
          var now = Date.now();
          if (now - structWinStart > 1500) { structWinStart = now; structRuns = 0; }
          if (structRuns < 8) {
            structRuns++;
            idleRuns = 0;
            lastActivityAt = now;
            diag.structuralWakes++;
            if (timer) { clearTimeout(timer); timer = null; }
            timer = setTimeout(function () { flush(true); }, 0);
            return;
          }
        }
        if (idleRuns > 4 && (Date.now() - lastActivityAt) > 900) {
          pending = [];
          meta.circuitBroken++;
          diag.circuitBroken++;
          return;
        }
        if (!timer) {
          var delay = document.hidden ? 1500 : (performance.now() < 2000 ? 0 : currentDelay);
          timer = setTimeout(function () { flush(false); }, delay);
        }
      });

      var origDisconnect = nativeObs.disconnect.bind(nativeObs);
      nativeObs.disconnect = function () {
        if (timer) { clearTimeout(timer); timer = null; }
        pending = [];
        return origDisconnect();
      };
      return nativeObs;
    };
    window.MutationObserver.prototype = NativeMO.prototype;
  }

  var nativeSetInterval = window.setInterval.bind(window);
  window.setInterval = function (fn, ms) {
    var args = Array.prototype.slice.call(arguments, 2);
    var rawMs = Number(ms) || 0;
    var safeMs = rawMs < 250 ? 250 : rawMs;
    diag.intervals.push({ rawMs: rawMs, safeMs: safeMs });
    if (typeof fn === "function") {
      return nativeSetInterval(function () {
        if (document.hidden) return;
        return fn.apply(this, args);
      }, safeMs);
    }
    return nativeSetInterval(fn, safeMs);
  };

  var nativeRAF = window.requestAnimationFrame.bind(window);
  var nativeCancelRAF = window.cancelAnimationFrame.bind(window);
  var lastPointerAt = Date.now();
  var markPointer = function () { lastPointerAt = Date.now(); };
  ["mousemove", "mousedown", "keydown", "wheel", "touchstart", "scroll"].forEach(function (ev) {
    window.addEventListener(ev, markPointer, { passive: true, capture: true });
  });
  var rafMap = new Map();
  var vIdSeq = 1000000;
  window.requestAnimationFrame = function (cb) {
    diag.rafCalls++;
    if (document.hidden) {
      var vid = ++vIdSeq;
      var onVis = function () {
        if (!document.hidden) {
          document.removeEventListener("visibilitychange", onVis);
          rafMap.delete(vid);
          nativeRAF(cb);
        }
      };
      rafMap.set(vid, onVis);
      document.addEventListener("visibilitychange", onVis);
      return vid;
    }
    var inkOff = document.documentElement.classList.contains("z-v76-ink-off");
    var dashEl = document.getElementById("dashboard-view");
    var dashHidden = !!(dashEl && dashEl.classList.contains("hidden"));
    var idleMs = Date.now() - lastPointerAt;
    if ((inkOff || dashHidden) && idleMs > 1200) {
      var vid2 = ++vIdSeq;
      var tid2 = setTimeout(function () { rafMap.delete(vid2); cb(performance.now()); }, 500);
      rafMap.set(vid2, tid2);
      return vid2;
    }
    if (idleMs > 3500) {
      var vid3 = ++vIdSeq;
      var tid3 = setTimeout(function () { rafMap.delete(vid3); cb(performance.now()); }, 250);
      rafMap.set(vid3, tid3);
      return vid3;
    }
    return nativeRAF(cb);
  };
  window.cancelAnimationFrame = function (id) {
    if (rafMap.has(id)) {
      var entry = rafMap.get(id);
      rafMap.delete(id);
      if (typeof entry === "function") document.removeEventListener("visibilitychange", entry);
      else clearTimeout(entry);
      return;
    }
    return nativeCancelRAF(id);
  };
})();
