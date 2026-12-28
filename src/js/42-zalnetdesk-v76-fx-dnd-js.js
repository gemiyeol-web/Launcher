
(function(){
  const CARD_ORDER_KEY = "zalnet_v76_card_order_v1";
  const TAB_ORDER_KEY  = "zalnet_v76_tab_order_v1";
  const INK_ON_KEY     = "zalnet_v76_ink_enabled_v1";

  const loadList = k => {
    try { const s = localStorage.getItem(k); if (s) { const a = JSON.parse(s); if (Array.isArray(a)) return a; } } catch (_) {}
    try { const s = sessionStorage.getItem(k); if (s) { const a = JSON.parse(s); if (Array.isArray(a)) return a; } } catch (_) {}
    return [];
  };
  const saveList = (k, arr) => {
    try { sessionStorage.setItem(k, JSON.stringify(arr)); } catch (_) {}
    try { localStorage.setItem(k, JSON.stringify(arr)); } catch (_) {}
  };

  let inkEnabled = false;
  try {
    const v = localStorage.getItem(INK_ON_KEY) ?? sessionStorage.getItem(INK_ON_KEY);
    inkEnabled = v === "1" || v === "true";
  } catch (_) {}

  const APP_SIG_COLORS = [
    [/beurer|보이러/i,   [249, 115, 22]],
    [/coupang|쿠팡/i,    [14, 165, 233]],
    [/ad\s*desk|광고/i,  [139, 92, 246]],
    [/sales|매출/i,      [79, 70, 229]],
    [/care|문의|cs/i,    [245, 158, 11]],
    [/order|발주/i,      [13, 148, 136]],
    [/margin|마진/i,     [16, 185, 129]],
    [/doc|문서/i,        [225, 29, 72]]
  ];

  function parseColorToRgb(str) {
    if (!str) return null;
    const s = String(str).trim();
    const hex = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (hex) {
      let h = hex[1];
      if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
      return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
    }
    const rgb = s.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) return [+rgb[1], +rgb[2], +rgb[3]];
    return null;
  }

  function isChromatic(rgb) {
    if (!rgb) return false;
    return (Math.max(rgb[0], rgb[1], rgb[2]) - Math.min(rgb[0], rgb[1], rgb[2])) >= 28;
  }

  function getCardSignatureRgb(card) {
    if (!card) return null;
    if (card.__zV761Rgb) return card.__zV761Rgb;
    let rgb = null;
    try {
      const rawAccent = card.style.getPropertyValue("--card-accent") || getComputedStyle(card).getPropertyValue("--card-accent");
      const parsed = parseColorToRgb(rawAccent);
      if (isChromatic(parsed)) rgb = parsed;
    } catch (_) {}
    if (!rgb) {
      const txt = (card.textContent || "").slice(0, 120);
      for (const [re, col] of APP_SIG_COLORS) { if (re.test(txt)) { rgb = col; break; } }
    }
    if (!rgb) {
      const icon = card.querySelector('[data-z-v61-app-icon="1"]');
      if (icon) {
        const bg = getComputedStyle(icon).backgroundColor || "";
        const p = parseColorToRgb(bg);
        if (isChromatic(p)) rgb = p;
      }
    }
    if (rgb) card.__zV761Rgb = rgb;
    return rgb;
  }

  let inkController = null;

  /* 1. 또렷한 수채화 번짐 + 카드 시그니처 컬러 연동 */
  function initWatercolorInk() {
    if (window.__zV761InkInit) return;
    window.__zV761InkInit = true;

    let cv = document.getElementById("z-v76-ink-canvas");
    if (!cv) {
      cv = document.createElement("canvas");
      cv.id = "z-v76-ink-canvas";
      cv.setAttribute("aria-hidden", "true");
      const wp = document.getElementById("z-v66-wallpaper");
      if (wp && wp.parentNode) wp.parentNode.insertBefore(cv, wp.nextSibling);
      else document.body.insertBefore(cv, document.body.firstChild);
    }
    const ctx = cv.getContext("2d", { alpha: true });
    if (!ctx) return;

    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      if(!inkEnabled)return;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.max(1, Math.floor(W * dpr));
      cv.height = Math.max(1, Math.floor(H * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    const BG_LIGHT_PALETTE = [
      [108, 122, 152],
      [130, 120, 158],
      [96, 134, 148],
      [138, 126, 142]
    ];
    const BG_DARK_PALETTE = [
      [56, 189, 248],
      [129, 140, 248],
      [45, 212, 191],
      [167, 139, 250]
    ];

    const blooms = [];
    let rafId = 0, lastX = null, lastY = null, colorIdx = 0, lastSpawn = 0;

    const clearAll = () => {
      blooms.length = 0;
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      ctx.clearRect(0, 0, W, H);
      lastX = null; lastY = null;
    };

    const setEnabled = on => {
      inkEnabled = !!on;
      document.documentElement.classList.toggle("z-v76-ink-off", !inkEnabled);
      try { sessionStorage.setItem(INK_ON_KEY, inkEnabled ? "1" : "0"); } catch (_) {}
      try { localStorage.setItem(INK_ON_KEY, inkEnabled ? "1" : "0"); } catch (_) {}
      listen(inkEnabled);
      if(inkEnabled)resize();
      else{clearAll();cv.width=cv.height=1;}
      const cb = document.getElementById("z-v761-ink-toggle");
      if (cb && cb.checked !== inkEnabled) cb.checked = inkEnabled;
    };
    inkController = { setEnabled, isEnabled: () => inkEnabled, clearAll };
    document.documentElement.classList.toggle("z-v76-ink-off", !inkEnabled);

    const isDashboardVisible = () => {
      if (!inkEnabled) return false;
      const dv = document.getElementById("dashboard-view");
      if (!dv || dv.classList.contains("hidden")) return false;
      if (document.documentElement.classList.contains("z-v69-settings-open")) return false;
      return true;
    };

    // One stationary wash. Use the same clock for every input and refresh rate.
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const tick = time => {
      rafId = 0;
      if (!isDashboardVisible() || reduced.matches || document.hidden) { clearAll(); return; }
      ctx.clearRect(0, 0, W, H);
      for (let i = blooms.length - 1; i >= 0; i--) {
        const b = blooms[i], t = Math.max(0, (time-b.start)/1850);
        if (t >= 1) { blooms.splice(i, 1); continue; }
        const spread = 1-Math.pow(1-t, 2.6), r = 12 + b.radius*spread;
        const opacity = Math.min(1,t*7) * Math.pow(1-t,1.45);
        ctx.save();
        ctx.translate(b.x,b.y);
        ctx.rotate(b.angle);
        ctx.scale(1, .82+.15*spread);
        const wash = ctx.createRadialGradient(0,0,0,0,0,r);
        const tint = v=>"rgba("+b.rgb.join(",")+","+v*opacity+")";
        wash.addColorStop(0, tint(.23));
        wash.addColorStop(.28, tint(.17));
        wash.addColorStop(.52, tint(.095));
        wash.addColorStop(.63, tint(.103));
        wash.addColorStop(.79, tint(.035));
        wash.addColorStop(1, tint(0));
        ctx.fillStyle = wash;
        ctx.beginPath();
        for(let n=0;n<72;n++){
          const a=n*Math.PI/36, edge=r*(.905+.05*Math.cos(5*a+b.angle)+.03*Math.sin(7*a+t)+.014*Math.cos(13*a));
          ctx.lineTo(Math.cos(a)*edge, Math.sin(a)*edge);
        }
        ctx.closePath();ctx.fill();
        ctx.restore();
      }
      if (blooms.length) rafId = requestAnimationFrame(tick);
    };
    function diffuse(e) {
      if (!e.isPrimary || reduced.matches || document.hidden || !isDashboardVisible()) return;
      const now = performance.now(), x = e.clientX, y = e.clientY;
      if (e.type==="pointermove" && e.buttons) return;
      const repeatClick = e.type==="pointerdown" && now-lastSpawn >= 1850;
      if (lastX !== null && !repeatClick && (now-lastSpawn < 760 || Math.hypot(x-lastX,y-lastY)<108)) return;
      if (blooms.length >= 2 || e.target.closest?.("button,input,select,a,[role=dialog]")) return;
      const card = e.target.closest?.("#apps-grid article.app-card, #apps-grid .z-v4-list-row");
      const palette = document.documentElement.classList.contains("theme-dark") ? BG_DARK_PALETTE : BG_LIGHT_PALETTE;
      const rgb = getCardSignatureRgb(card) || palette[colorIdx++ % palette.length];
      blooms.push({x,y,rgb,start:now,radius:152+Math.random()*26,angle:Math.random()*Math.PI});
      lastSpawn = now; lastX = x; lastY = y;
      if (!rafId) rafId = requestAnimationFrame(tick);
    }
    function listen(on) {
      for(const type of ["pointermove","pointerdown"]) {
        if(on) window.addEventListener(type,diffuse,{passive:true});
        else window.removeEventListener(type,diffuse);
      }
    }
    listen(inkEnabled);
    document.addEventListener("visibilitychange", clearAll);
    reduced.addEventListener?.("change", clearAll);


  }


  /* 3. 카드뷰 · 상단 앱탭 드래그 순서 변경 */
  let lastDownTarget = null;
  document.addEventListener("pointerdown", e => { lastDownTarget = e.target; }, true);

  function getCardKey(card) {
    if (!card) return "";
    const d = card.dataset && (card.dataset.appId || card.dataset.id || card.dataset.app);
    if (d) return String(d).trim();
    const titleEl = card.querySelector('[data-z-v61-app-title="1"], h2, h3');
    if (titleEl) { const tx = (titleEl.textContent || "").replace(/\s+/g, "").trim(); if (tx) return tx; }
    const m = (card.textContent || "").match(/\b([A-Za-z][A-Za-z0-9]{1,20}Desk)\b/i);
    return m ? m[1] : "";
  }

  function getTabKey(tab) {
    if (!tab) return "";
    const d = tab.dataset && (tab.dataset.appId || tab.dataset.id || tab.dataset.app);
    if (d) return String(d).trim();
    const clone = tab.cloneNode(true);
    clone.querySelectorAll('[data-z-v65-tab-close="1"], button[title*="닫"], button[aria-label*="닫"]').forEach(x => x.remove());
    return (clone.textContent || "").replace(/[×✕]/g, "").replace(/\s+/g, "").trim();
  }

  function isDefaultSortSelected() {
    return document.getElementById("sort-select")?.value!=="name";
  }

  function applySavedCardOrder() {
    const gr = document.getElementById("apps-grid");
    if (!gr || gr.getAttribute("data-z-v4-mode") === "list" || gr.getAttribute("data-z-v75-list-mode") === "1") return;
    if (!isDefaultSortSelected()) return;
    const saved = loadList(CARD_ORDER_KEY);
    if (!saved.length) return;

    const children = Array.from(gr.children);
    let i = 0;
    while (i < children.length) {
      if (children[i].tagName !== "ARTICLE" || !children[i].classList.contains("app-card")) { i++; continue; }
      const run = [];
      let j = i;
      while (j < children.length && children[j].tagName === "ARTICLE" && children[j].classList.contains("app-card")) {
        run.push(children[j]); j++;
      }
      if (run.length > 1) {
        const anchor = children[j] || null;
        const sorted = run.slice().sort((a, b) => {
          const ia = saved.indexOf(getCardKey(a)), ib = saved.indexOf(getCardKey(b));
          return (ia < 0 ? 9999 : ia) - (ib < 0 ? 9999 : ib);
        });
        let changed = false;
        for (let k = 0; k < sorted.length; k++) { if (sorted[k] !== run[k]) { changed = true; break; } }
        if (changed) sorted.forEach(card => gr.insertBefore(card, anchor));
      }
      i = j;
    }
  }

  function syncAppsListOrder(order) {
    try {
      if (typeof appsList !== "undefined" && Array.isArray(appsList) && order.length) {
        appsList.sort((a, b) => {
          const ka = String(a.id || a.name || "").replace(/\s+/g, "");
          const kb = String(b.id || b.name || "").replace(/\s+/g, "");
          const ia = order.findIndex(x => x === ka || x === a.id || x === a.name);
          const ib = order.findIndex(x => x === kb || x === b.id || x === b.name);
          return (ia < 0 ? 9999 : ia) - (ib < 0 ? 9999 : ib);
        });
      }
    } catch (_) {}
  }

  let dragCard = null;
  function bindCardDrag() {
    const gr = document.getElementById("apps-grid");
    if (!gr || gr.getAttribute("data-z-v4-mode") === "list" || gr.getAttribute("data-z-v75-list-mode") === "1") return;
    Array.from(gr.querySelectorAll(":scope > article.app-card")).forEach(card => {
      card.setAttribute("draggable", "true");
      if (card.dataset.zV76Cd === "1") return;
      card.dataset.zV76Cd = "1";

      card.addEventListener("dragstart", e => {
        if (!isDefaultSortSelected()) {e.preventDefault();return}
        if (lastDownTarget && lastDownTarget.closest && lastDownTarget.closest("button, a, input, select")) { e.preventDefault(); return; }
        dragCard = card;
        card.classList.add("z-v76-dragging");
        try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", getCardKey(card)); } catch (_) {}
      });
      card.addEventListener("drop", e=>{if(dragCard){e.preventDefault();e.stopPropagation()}});
      card.addEventListener("dragover", e => {
        if (!dragCard || dragCard === card) return;
        e.preventDefault();
        try { e.dataTransfer.dropEffect = "move"; } catch (_) {}
        const r = card.getBoundingClientRect();
        const before = (e.clientX < r.left + r.width / 2);
        if (before) { if (card.previousElementSibling !== dragCard) gr.insertBefore(dragCard, card); }
        else { if (card.nextElementSibling !== dragCard) gr.insertBefore(dragCard, card.nextSibling); }
      });
      card.addEventListener("dragend", () => {
        if (!dragCard) return;
        dragCard.classList.remove("z-v76-dragging");
        gr.querySelectorAll(".z-v76-drop-over").forEach(x => x.classList.remove("z-v76-drop-over"));
        const newOrder = Array.from(gr.querySelectorAll(":scope > article.app-card")).map(getCardKey).filter(Boolean);
        const prev = loadList(CARD_ORDER_KEY);
        const merged = [...newOrder, ...prev.filter(k => !newOrder.includes(k))];
        saveList(CARD_ORDER_KEY, merged);
        syncAppsListOrder(merged);
        dragCard = null;
        saveLauncherConfig().catch(console.warn);
      });
    });
  }

  let dragTab = null;
  function applySavedTabOrder() {
    const qt = document.getElementById("quick-tabs");
    if (!qt || dragTab) return;
    const saved = loadList(TAB_ORDER_KEY);
    if (!saved.length) return;
    const tabs = Array.from(qt.querySelectorAll(':scope > [data-z-v72-qtab="1"]'));
    if (tabs.length < 2) return;
    const sorted = tabs.slice().sort((a, b) => {
      const ia = saved.indexOf(getTabKey(a)), ib = saved.indexOf(getTabKey(b));
      return (ia < 0 ? 9999 : ia) - (ib < 0 ? 9999 : ib);
    });
    let changed = false;
    for (let i = 0; i < sorted.length; i++) { if (sorted[i] !== tabs[i]) { changed = true; break; } }
    if (changed) sorted.forEach(t => qt.appendChild(t));
  }

  function bindTabDrag() {
    const qt = document.getElementById("quick-tabs");
    if (!qt) return;
    Array.from(qt.querySelectorAll(':scope > [data-z-v72-qtab="1"]')).forEach(tab => {
      tab.setAttribute("draggable", "true");
      if (tab.dataset.zV76Td === "1") return;
      tab.dataset.zV76Td = "1";

      tab.addEventListener("dragstart", e => {
        if (lastDownTarget && lastDownTarget.closest && lastDownTarget.closest('[data-z-v65-tab-close="1"]')) { e.preventDefault(); return; }
        dragTab = tab;
        tab.classList.add("z-v76-dragging");
        try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", getTabKey(tab)); } catch (_) {}
      });
      tab.addEventListener("dragover", e => {
        if (!dragTab || dragTab === tab) return;
        e.preventDefault();
        try { e.dataTransfer.dropEffect = "move"; } catch (_) {}
        const r = tab.getBoundingClientRect();
        const before = (e.clientX < r.left + r.width / 2);
        tab.classList.toggle("z-v76-tab-before", before);
        tab.classList.toggle("z-v76-tab-after", !before);
        if (before) { if (tab.previousElementSibling !== dragTab) qt.insertBefore(dragTab, tab); }
        else { if (tab.nextElementSibling !== dragTab) qt.insertBefore(dragTab, tab.nextSibling); }
      });
      tab.addEventListener("dragleave", () => { tab.classList.remove("z-v76-tab-before", "z-v76-tab-after"); });
      tab.addEventListener("dragend", () => {
        if (!dragTab) return;
        dragTab.classList.remove("z-v76-dragging");
        qt.querySelectorAll(".z-v76-tab-before,.z-v76-tab-after").forEach(x => x.classList.remove("z-v76-tab-before", "z-v76-tab-after"));
        const order = Array.from(qt.querySelectorAll(':scope > [data-z-v72-qtab="1"]')).map(getTabKey).filter(Boolean);
        saveList(TAB_ORDER_KEY, order);
        dragTab = null;
      });
    });
  }

  function boot(){
    const toggle=document.getElementById("z-v761-ink-toggle");
    toggle.checked=inkEnabled;
    if(inkEnabled)initWatercolorInk();
    toggle.addEventListener("change",()=>{
      if(toggle.checked&&!inkController)initWatercolorInk();
      inkController?.setEnabled(toggle.checked);
    });
    function watchOrder(id,dragging,sort,bind){
      const list=document.getElementById(id);
      let frame=0;
      const observer=new MutationObserver(()=>{
        if(frame||dragging())return;
        frame=requestAnimationFrame(()=>{
          frame=0;
          if(!dragging())refresh();
        });
      });
      function refresh(){sort();bind();observer.takeRecords()}
      observer.observe(list,{childList:true});
      refresh();
    }
    watchOrder('apps-grid',()=>dragCard,applySavedCardOrder,bindCardDrag);
    watchOrder('quick-tabs',()=>dragTab,applySavedTabOrder,bindTabDrag);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
