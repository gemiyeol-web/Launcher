
(function(){
  const LAST_USED_KEY="zalnet_v50_last_used_v1";
  const SPLIT_RATIO_KEY="zalnet_v50_split_ratio_v1";
  const SPLIT_ZOOM_KEY="zalnet_v51_split_zoom_v1";
  const ACCENT_HEX={orange:"#ea580c",sky:"#0284c7",emerald:"#059669",amber:"#d97706",violet:"#7c3aed",pink:"#db2777",indigo:"#4f46e5",rose:"#e11d48",teal:"#0d9488",blue:"#2563eb"};
  const splitState={active:false,leftId:null,rightId:null,loadingIds:new Set(),ratio:Math.max(35,Math.min(65,Number(localStorage.getItem(SPLIT_RATIO_KEY))||50)),zoomMode:localStorage.getItem(SPLIT_ZOOM_KEY)||"auto"};

  let draggedTabEl=null;
  let draggedTabColor="#2563eb";
  let splitSyncBusy=false;
  let cmdItems=[];
  let cmdIdx=0;
  let dropDepth=0;
  function getApps(){return (typeof appsList!=="undefined"&&Array.isArray(appsList))?appsList:[];}
  function getAppColor(app){return (app&&ACCENT_HEX[app.accentColor])||"#2563eb";}
  function esc(s){return String(s||"").replace(/[&<>"\x27]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","\x27":"&#39;"}[c]));}
  function notify(msg,type){if(typeof showToast==="function")showToast(msg,type||"info");}
  function loadLastUsed(){try{return JSON.parse(localStorage.getItem(LAST_USED_KEY)||"{}")||{};}catch(_){return {};}}
  function markLastUsed(appId){
    if(!appId)return;
    try{const m=loadLastUsed();m[appId]=Date.now();localStorage.setItem(LAST_USED_KEY,JSON.stringify(m));}catch(_){}
  }
  function formatRelativeUsed(ts,isRunning){
    if(isRunning)return {text:"현재 실행 중",cls:"is-running"};
    if(!ts)return {text:"대기 중",cls:""};
    const diffMin=Math.max(0,Math.floor((Date.now()-ts)/60000));
    if(diffMin<2)return {text:"방금 사용",cls:"is-recent"};
    if(diffMin<60)return {text:diffMin+"분 전 사용",cls:"is-recent"};
    const diffHr=Math.floor(diffMin/60);
    if(diffHr<24)return {text:diffHr+"시간 전 사용",cls:""};
    const diffDay=Math.floor(diffHr/24);
    return {text:diffDay+"일 전 사용",cls:""};
  }

  function suppressHeaderHoverPopups(){
    const hdr=document.getElementById("top-header")||document.querySelector("header");
    if(hdr){
      hdr.querySelectorAll("button, [data-z-v85=\"tab\"], a, [title]").forEach(el=>{
        if(el.hasAttribute("title"))el.removeAttribute("title");
        ["data-z-tip-title","data-z-tip-sub","data-z-tip-kbd","data-z-tip-color"].forEach(a=>{if(el.hasAttribute(a))el.removeAttribute(a);});
      });
    }
    document.querySelectorAll("#z-v87-tooltip, .z-v87-tooltip").forEach(el=>{el.style.setProperty("display","none","important");});
  }
  function clearTabDropVisuals(){
    const qt=document.getElementById("quick-tabs");
    if(!qt)return;
    qt.querySelectorAll("[data-z-v85=\"tab\"]").forEach(t=>{
      t.removeAttribute("data-z-v54-drop");
      t.classList.remove("z-v54-tab-dragging");
      t.style.removeProperty("--z-drop-color");
    });
  }
  function bindTabInteractions(){
    const qt=document.getElementById("quick-tabs");
    if(!qt||qt.dataset.zV55TabBound==="1")return;
    qt.dataset.zV55TabBound="1";
    qt.addEventListener("pointermove",e=>{
      const tab=e.target&&e.target.closest?e.target.closest("[data-z-v85=\"tab\"]"):null;
      if(!tab)return;
      const r=tab.getBoundingClientRect();
      tab.style.setProperty("--z-tx",(e.clientX-r.left).toFixed(1)+"px");
      tab.style.setProperty("--z-ty",(e.clientY-r.top).toFixed(1)+"px");
    });
    qt.addEventListener("dragstart",e=>{
      const tab=e.target&&e.target.closest?e.target.closest("[data-z-v85=\"tab\"]"):null;
      if(!tab)return;
      draggedTabEl=tab;
      draggedTabColor=tab.dataset.appColor||tab.style.getPropertyValue("--z-app-color")||"#2563eb";
      tab.classList.add("z-v54-tab-dragging");
    },true);
    qt.addEventListener("dragover",e=>{
      if(!draggedTabEl)return;
      const tab=e.target&&e.target.closest?e.target.closest("[data-z-v85=\"tab\"]"):null;
      if(!tab||tab===draggedTabEl){
        qt.querySelectorAll("[data-z-v54-drop]").forEach(n=>n.removeAttribute("data-z-v54-drop"));
        return;
      }
      const r=tab.getBoundingClientRect();
      const side=(e.clientX-r.left)>(r.width/2)?"right":"left";
      qt.querySelectorAll("[data-z-v54-drop]").forEach(n=>{if(n!==tab)n.removeAttribute("data-z-v54-drop");});
      tab.style.setProperty("--z-drop-color",draggedTabColor);
      if(tab.getAttribute("data-z-v54-drop")!==side)tab.setAttribute("data-z-v54-drop",side);
    },true);
    qt.addEventListener("dragleave",e=>{
      if(!draggedTabEl)return;
      if(!e.relatedTarget||!qt.contains(e.relatedTarget)){
        qt.querySelectorAll("[data-z-v54-drop]").forEach(n=>n.removeAttribute("data-z-v54-drop"));
      }
    },true);
    qt.addEventListener("drop",()=>{draggedTabEl=null;clearTabDropVisuals();},true);
    qt.addEventListener("dragend",()=>{draggedTabEl=null;clearTabDropVisuals();},true);
  }

  function getCompanyInfoList(){
    const res=[];
    const seen=new Set();
    const pushItem=(lbl,val)=>{
      const l=String(lbl||"").trim(),v=String(val||"").trim();
      if(!v)return;
      const key=l+"::"+v;
      if(seen.has(key))return;
      seen.add(key);
      res.push({label:l||"회사 정보",value:v});
    };
    try{
      if(typeof launcherSettings!=="undefined"&&launcherSettings){
        ["companyInfo","companyInfos","companyItems","dockCompanyInfo"].forEach(k=>{
          const arr=launcherSettings[k];
          if(Array.isArray(arr))arr.forEach(c=>{if(c)pushItem(c.label||c.key||c.title||c.name,c.value||c.text||c.content);});
        });
      }
      if(!res.length){
        for(let i=0;i<localStorage.length;i++){
          const k=localStorage.key(i);
          if(!k||!/company|dock|utility/i.test(k))continue;
          try{
            const raw=JSON.parse(localStorage.getItem(k)||"null");
            const arr=Array.isArray(raw)?raw:(raw&&Array.isArray(raw.companyInfo)?raw.companyInfo:(raw&&Array.isArray(raw.company)?raw.company:null));
            if(arr)arr.forEach(c=>{if(c)pushItem(c.label||c.key||c.title||c.name,c.value||c.text||c.content);});
          }catch(_){}
        }
      }

    }catch(_){}
    return res;
  }
  function ensureCompanyPopover(){
    let pop=document.getElementById("z-v51-company-popover");
    if(pop)return pop;
    pop=document.createElement("div");
    pop.id="z-v51-company-popover";
    pop.setAttribute("role","dialog");
    document.body.appendChild(pop);
    return pop;
  }
  function closeCompanyPopover(){
    const pop=document.getElementById("z-v51-company-popover");
    const btn=document.getElementById("z-v51-company-btn");
    if(pop)pop.classList.remove("open");
    if(btn)btn.classList.remove("is-open");
  }
  function renderCompanyPopover(){
    const pop=ensureCompanyPopover();
    const list=getCompanyInfoList();
    let rowsHtml="";
    if(list.length){
      rowsHtml=list.map((c,i)=>"<button type=\"button\" class=\"z-v51-co-row\" data-co-idx=\""+i+"\"><div style=\"min-width:0;flex:1;\"><div class=\"z-v51-co-lbl\">"+esc(c.label)+"</div><div class=\"z-v51-co-val\">"+esc(c.value)+"</div></div><span class=\"z-v51-co-tag\">복사</span></button>").join("");
    }else{
      rowsHtml="<div style=\"padding:22px 12px;text-align:center;font-size:12px;color:#64748b;\">등록된 회사 정보가 없습니다.<br><button type=\"button\" id=\"z-v51-co-add-empty\" class=\"z-v51-co-hbtn\" style=\"margin-top:10px;\">✎ 회사 정보 등록하기</button></div>";
    }
    pop.innerHTML="<div class=\"z-v51-co-head\"><span class=\"z-v51-co-title\"><svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><path d=\"M9 7h6M9 11h6M9 15h4\"/></svg>회사 정보 · 1클릭 복사</span><div style=\"display:flex;align-items:center;gap:5px;\"><button type=\"button\" id=\"z-v51-co-edit\" class=\"z-v51-co-hbtn\">✎ 편집</button><button type=\"button\" id=\"z-v51-co-close\" class=\"z-v51-co-hbtn\">✕</button></div></div><div class=\"z-v51-co-list\">"+rowsHtml+"</div>";
    const editBtn=pop.querySelector("#z-v51-co-edit");
    if(editBtn)editBtn.onclick=()=>{closeCompanyPopover();if(typeof openUtilityDockModal==="function")openUtilityDockModal("company");};
    const addEmpty=pop.querySelector("#z-v51-co-add-empty");
    if(addEmpty)addEmpty.onclick=()=>{closeCompanyPopover();if(typeof openUtilityDockModal==="function")openUtilityDockModal("company");};
    const clsBtn=pop.querySelector("#z-v51-co-close");
    if(clsBtn)clsBtn.onclick=()=>closeCompanyPopover();
    pop.querySelectorAll("[data-co-idx]").forEach(row=>{
      row.onclick=async()=>{
        const item=list[Number(row.dataset.coIdx)];
        if(!item)return;
        try{
          await navigator.clipboard.writeText(item.value);
          row.classList.add("copied");
          const tag=row.querySelector(".z-v51-co-tag");
          if(tag)tag.textContent="복사됨 ✓";
          notify("["+item.label+"] 복사 완료: "+item.value);
          setTimeout(()=>{row.classList.remove("copied");if(tag)tag.textContent="복사";},1200);
        }catch(_){notify("클립보드 복사 실패","error");}
      };
    });
  }
  function toggleCompanyPopover(){
    const pop=ensureCompanyPopover();
    const btn=document.getElementById("z-v51-company-btn");
    if(pop.classList.contains("open")){closeCompanyPopover();return;}
    renderCompanyPopover();
    pop.classList.add("open");
    if(btn)btn.classList.add("is-open");
  }
  function ensureFooterCompanyIcon(){
    const foot=document.getElementById("zalnet-utility-footer");
    if(!foot)return;
    const right=foot.querySelector(".z-v4-foot-right");
    const qLinks=document.getElementById("footer-quick-links");
    if(!right||!qLinks)return;
    let btn=document.getElementById("z-v51-company-btn");
    if(!btn){
      btn=document.createElement("button");
      btn.type="button";
      btn.id="z-v51-company-btn";
      btn.setAttribute("aria-label","회사 정보 보기 · 1클릭 복사");
      btn.innerHTML="<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 21h18\"/><path d=\"M5 21V7l8-4v18\"/><path d=\"M19 21V11l-6-4\"/><path d=\"M9 9h.01M9 13h.01M9 17h.01\"/></svg><span class=\"z-v52-tip\">회사 정보 · 1클릭 복사</span>";
      btn.onclick=e=>{e.stopPropagation();toggleCompanyPopover();};
    }
    btn.removeAttribute("title");
    if(btn.parentElement!==right||btn.nextElementSibling!==qLinks){
      right.insertBefore(btn,qLinks);
    }
  }
  function ensureSplitDom(){
    const ws=document.getElementById("workspaces-container");
    if(!ws)return null;
    if(!document.getElementById("z-v50-split-bar")){
      const bar=document.createElement("div");
      bar.id="z-v50-split-bar";
      bar.innerHTML="<div style=\"display:flex;align-items:center;gap:7px;min-width:0;\"><span style=\"font-family:JetBrains Mono,monospace;font-size:10px;font-weight:700;color:#2563eb;letter-spacing:0.06em;white-space:nowrap;\">SPLIT VIEW</span><select id=\"z-v50-sel-left\" class=\"z-v50-split-sel\"></select><button type=\"button\" id=\"z-v50-swap-btn\" class=\"z-v50-split-act\">⇄</button><select id=\"z-v50-sel-right\" class=\"z-v50-split-sel\"></select></div><div style=\"display:flex;align-items:center;gap:6px;flex-shrink:0;\"><select id=\"z-v51-split-zoom\" class=\"z-v50-split-sel\"><option value=\"auto\">화면: 자동 맞춤 (권장)</option><option value=\"0.85\">배율: 85%</option><option value=\"0.75\">배율: 75%</option><option value=\"0.65\">배율: 65%</option><option value=\"1\">배율: 100% (원본)</option></select><button type=\"button\" id=\"z-v50-ratio-reset\" class=\"z-v50-split-act\">50:50</button><button type=\"button\" id=\"z-v50-split-close\" class=\"z-v50-split-act\">✕ 분할 종료</button></div>";
      ws.appendChild(bar);
      const div=document.createElement("div");
      div.id="z-v50-split-divider";
      ws.appendChild(div);
      const ph=document.createElement("div");
      ph.id="z-v50-split-placeholder";
      ph.addEventListener("click",e=>{
        const btn=e.target&&e.target.closest?e.target.closest("[data-pick-right]"):null;
        if(!btn)return;
        e.preventDefault();
        e.stopPropagation();
        const id=btn.getAttribute("data-pick-right");
        if(id)setSplitPane("right",id);
      });
      ws.appendChild(ph);
      let shield=document.getElementById("z-v50-drag-shield");
      if(!shield){shield=document.createElement("div");shield.id="z-v50-drag-shield";document.body.appendChild(shield);}
      let dragging=false,rafDrag=0;
      div.addEventListener("mousedown",e=>{e.preventDefault();dragging=true;div.classList.add("is-dragging");shield.classList.add("active");});
      div.addEventListener("dblclick",()=>{splitState.ratio=50;localStorage.setItem(SPLIT_RATIO_KEY,"50");layoutSplitGeometry();});
      window.addEventListener("mousemove",e=>{
        if(!dragging)return;
        const r=ws.getBoundingClientRect();
        if(r.width<=0)return;
        const pct=Math.max(35,Math.min(65,((e.clientX-r.left)/r.width)*100));
        splitState.ratio=Math.round(pct*10)/10;
        if(!rafDrag){rafDrag=requestAnimationFrame(()=>{rafDrag=0;layoutSplitGeometry();});}
      });
      window.addEventListener("mouseup",()=>{
        if(!dragging)return;
        dragging=false;
        div.classList.remove("is-dragging");
        shield.classList.remove("active");
        localStorage.setItem(SPLIT_RATIO_KEY,String(splitState.ratio));
        layoutSplitGeometry();
      });
      bar.querySelector("#z-v50-sel-left").onchange=e=>setSplitPane("left",e.target.value);
      bar.querySelector("#z-v50-sel-right").onchange=e=>setSplitPane("right",e.target.value);
      const zSel=bar.querySelector("#z-v51-split-zoom");
      zSel.value=splitState.zoomMode;
      zSel.onchange=e=>{splitState.zoomMode=e.target.value;localStorage.setItem(SPLIT_ZOOM_KEY,splitState.zoomMode);layoutSplitGeometry();};
      bar.querySelector("#z-v50-swap-btn").onclick=()=>{const t=splitState.leftId;splitState.leftId=splitState.rightId;splitState.rightId=t;applySplitLayout();};
      bar.querySelector("#z-v50-ratio-reset").onclick=()=>{splitState.ratio=50;localStorage.setItem(SPLIT_RATIO_KEY,"50");layoutSplitGeometry();};
      bar.querySelector("#z-v50-split-close").onclick=()=>exitSplitView();
      if(typeof ResizeObserver!=="undefined"){
        new ResizeObserver(()=>{if(splitState.active)layoutSplitGeometry();}).observe(ws);
      }
    }
    return ws;
  }
    const SPLIT_STYLE_PROPS=["position","inset","top","left","right","bottom","width","height","min-width","max-width","min-height","max-height","transform","transform-origin","display","visibility","opacity","pointer-events","z-index","border","margin","padding","background"];
  function clearIframeSplitInline(f){
    if(!f)return;
    f.removeAttribute("data-z-v51-split-pane");
    SPLIT_STYLE_PROPS.forEach(p=>f.style.removeProperty(p));
  }
  function hideNonSplitIframe(f){
    if(!f)return;
    f.removeAttribute("data-z-v51-split-pane");
    f.classList.remove("active");
    f.style.setProperty("display","none","important");
    f.style.setProperty("visibility","hidden","important");
    f.style.setProperty("opacity","0","important");
    f.style.setProperty("pointer-events","none","important");
    f.style.setProperty("z-index","-1","important");
  }
  function positionScaledPane(frame,x,y,boxW,boxH,paneName){
    if(!frame||boxW<=0||boxH<=0)return;
    let s=1;
    if(splitState.zoomMode==="auto"){
      const targetVirtualW=1280;
      s=boxW<targetVirtualW?Math.max(0.54,Math.min(1,boxW/targetVirtualW)):1;
    }else{
      s=Math.max(0.5,Math.min(1,Number(splitState.zoomMode)||1));
    }
    const vW=Math.floor(boxW/s);
    const vH=Math.floor(boxH/s);
    const isDark=document.documentElement.classList.contains("theme-dark");
    frame.classList.remove("hidden");
    frame.classList.add("active");
    frame.setAttribute("data-z-v51-split-pane",paneName);
    frame.style.setProperty("display","block","important");
    frame.style.setProperty("visibility","visible","important");
    frame.style.setProperty("opacity","1","important");
    frame.style.setProperty("pointer-events","auto","important");
    frame.style.setProperty("position","absolute","important");
    frame.style.setProperty("inset","auto","important");
    frame.style.setProperty("top",y+"px","important");
    frame.style.setProperty("left",x+"px","important");
    frame.style.setProperty("right","auto","important");
    frame.style.setProperty("bottom","auto","important");
    frame.style.setProperty("width",vW+"px","important");
    frame.style.setProperty("height",vH+"px","important");
    frame.style.setProperty("min-width","0","important");
    frame.style.setProperty("max-width","none","important");
    frame.style.setProperty("min-height","0","important");
    frame.style.setProperty("max-height","none","important");
    frame.style.setProperty("margin","0","important");
    frame.style.setProperty("padding","0","important");
    frame.style.setProperty("border","0","important");
    frame.style.setProperty("z-index",paneName==="right"?"23":"22","important");
    frame.style.setProperty("background",isDark?"#0f1218":"#ffffff","important");
    frame.style.setProperty("transform-origin","0 0","important");
    frame.style.setProperty("transform",s<0.999?("scale("+s.toFixed(4)+")"):"none","important");
  }
  function layoutSplitGeometry(){
    if(!splitState.active)return;
    const ws=document.getElementById("workspaces-container");
    if(!ws)return;
    const W=ws.clientWidth,H=ws.clientHeight;
    if(W<=0||H<=36)return;
    const barH=36,divW=7;
    const availH=H-barH;
    const leftW=Math.max(260,Math.min(W-260-divW,Math.round((W*splitState.ratio)/100-divW/2)));
    const rightX=leftW+divW;
    const rightW=Math.max(260,W-rightX);
    const div=document.getElementById("z-v50-split-divider");
    if(div)div.style.left=leftW+"px";
    const ph=document.getElementById("z-v50-split-placeholder");
    if(ph){ph.style.left=rightX+"px";ph.style.width=rightW+"px";}
    const fL=splitState.leftId?document.getElementById("frame-"+splitState.leftId):null;
    const fR=(splitState.rightId&&splitState.rightId!==splitState.leftId)?document.getElementById("frame-"+splitState.rightId):null;
    ws.querySelectorAll("iframe").forEach(f=>{if(f!==fL&&f!==fR)hideNonSplitIframe(f);});
    if(fL)positionScaledPane(fL,0,barH,leftW,availH,"left");
    if(fR){
      positionScaledPane(fR,rightX,barH,rightW,availH,"right");
      ws.classList.remove("z-v50-need-right");
    }else{
      ws.classList.add("z-v50-need-right");
    }
  }
  function populateSplitSelects(){
    const apps=getApps();
    const selL=document.getElementById("z-v50-sel-left");
    const selR=document.getElementById("z-v50-sel-right");
    if(!selL||!selR)return;
    const optsL=apps.map(a=>"<option value=\""+esc(a.id)+"\">좌: "+esc(a.name)+"</option>").join("");
    const optsR="<option value=\"\">우측 앱 선택...</option>"+apps.map(a=>"<option value=\""+esc(a.id)+"\">우: "+esc(a.name)+"</option>").join("");
    selL.innerHTML=optsL;
    selR.innerHTML=optsR;
    if(splitState.leftId)selL.value=splitState.leftId;
    selR.value=splitState.rightId||"";
    const zSel=document.getElementById("z-v51-split-zoom");
    if(zSel)zSel.value=splitState.zoomMode;
    const ph=document.getElementById("z-v50-split-placeholder");
    if(ph){
      const candidates=apps.filter(a=>a.id!==splitState.leftId);
      ph.innerHTML="<div style=\"font-size:14px;font-weight:700;\">오른쪽에 나란히 띄울 앱을 선택하세요</div><div class=\"z-v50-split-pick-grid\">"+candidates.map(a=>{const ld=splitState.loadingIds.has(a.id);return "<button type=\"button\" class=\"z-v50-split-pick-card"+(ld?" is-loading":"")+"\" data-pick-right=\""+esc(a.id)+"\"><span style=\"width:9px;height:9px;border-radius:99px;background:"+getAppColor(a)+";flex-shrink:0;\"></span><span>"+esc(a.name)+(ld?" 불러오는 중...":"")+"</span></button>";}).join("")+"</div>";
    }
  }
  async function ensureSplitFrameLoaded(appId){
    if(!appId)return null;
    let f=document.getElementById("frame-"+appId);
    if(!f&&typeof window.openOrSwitchApp==="function"){
      await window.openOrSwitchApp(appId,false,false,true);
      f=document.getElementById("frame-"+appId);
      for(let i=0;i<10&&!f;i++){
        await new Promise(r=>setTimeout(r,120));
        f=document.getElementById("frame-"+appId);
      }
    }
    if(f&&!f.dataset.zV56LoadBound){
      f.dataset.zV56LoadBound="1";
      f.addEventListener("load",()=>{if(splitState.active)layoutSplitGeometry();});
    }
    return f;
  }
  async function setSplitPane(side,appId){
    if(!appId)return;
    if(side==="left"){
      if(splitState.rightId===appId)splitState.rightId=splitState.leftId;
      splitState.leftId=appId;
    }else{
      if(splitState.leftId===appId)splitState.leftId=splitState.rightId;
      splitState.rightId=appId;
    }
    splitState.loadingIds.add(appId);
    populateSplitSelects();
    try{
      await ensureSplitFrameLoaded(appId);
      markLastUsed(appId);
      if(typeof renderQuickTabs==="function"){try{renderQuickTabs();}catch(_){}}
      if(typeof updateHeaderViewControls==="function"){try{updateHeaderViewControls();}catch(_){}}
    }catch(err){
      notify("분할 앱 열기 실패: "+(err&&err.message||err),"error");
    }finally{
      splitState.loadingIds.delete(appId);
      applySplitLayout();
      setTimeout(applySplitLayout,150);
      setTimeout(applySplitLayout,500);
    }
  }
  function applySplitLayout(){
    if(splitSyncBusy)return;
    splitSyncBusy=true;
    try{
      const ws=ensureSplitDom();
      const btn=document.getElementById("z-v50-split-btn");
      if(!ws)return;
      if(!splitState.active){
        ws.querySelectorAll("iframe").forEach(f=>clearIframeSplitInline(f));
        ws.classList.remove("z-v50-split-active","z-v50-need-right");
        if(btn)btn.classList.remove("is-active");
        return;
      }
      const dv=document.getElementById("dashboard-view");

      if(dv)dv.classList.add("hidden");

      ws.classList.add("z-v50-split-active");
      if(btn)btn.classList.add("is-active");
      populateSplitSelects();
      layoutSplitGeometry();
    }finally{splitSyncBusy=false;}
  }
  async function toggleSplitView(forceRightId){
    if(splitState.active&&!forceRightId){exitSplitView();return;}
    const apps=getApps();
    const runIds=(typeof runningAppIds!=="undefined"&&runningAppIds)?Array.from(runningAppIds):[];
    const cur=(typeof activeViewId!=="undefined"&&activeViewId&&activeViewId!=="dashboard"&&activeViewId!=="settings")?activeViewId:null;
    splitState.leftId=cur||runIds[0]||(apps[0]&&apps[0].id)||null;
    splitState.rightId=forceRightId||runIds.find(id=>id!==splitState.leftId)||null;
    splitState.active=true;
    if(splitState.leftId){
      splitState.loadingIds.add(splitState.leftId);
      try{await ensureSplitFrameLoaded(splitState.leftId);}finally{splitState.loadingIds.delete(splitState.leftId);}
    }
    if(splitState.rightId){
      splitState.loadingIds.add(splitState.rightId);
      try{await ensureSplitFrameLoaded(splitState.rightId);}finally{splitState.loadingIds.delete(splitState.rightId);}
    }
    if(typeof renderQuickTabs==="function"){try{renderQuickTabs();}catch(_){}}
    applySplitLayout();
    setTimeout(applySplitLayout,150);
    setTimeout(applySplitLayout,500);
    notify("좌우 2분할 워크스페이스를 열었습니다.");
  }
  function exitSplitView(){
    if(!splitState.active)return;
    const keepId=splitState.leftId;
    splitState.active=false;
    splitState.loadingIds.clear();
    applySplitLayout();
    if(keepId&&typeof window.openOrSwitchApp==="function")window.openOrSwitchApp(keepId,false,true,false);
  }
  function ensureSplitHeaderButton(){
    const hdr=document.getElementById("top-header")||document.querySelector("header");
    if(!hdr||document.getElementById("z-v50-split-btn"))return;
    const anchor=hdr.querySelector("button[data-z-v87-role=\"preset\"], button[data-z-v87-role=\"cmd\"], button[data-z-v87-role=\"theme\"]");
    if(!anchor||!anchor.parentElement)return;
    const btn=document.createElement("button");
    btn.type="button";
    btn.id="z-v50-split-btn";
    btn.setAttribute("aria-label","좌우 2분할 워크스페이스");
    btn.innerHTML="<svg width=\"14\" height=\"14\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><line x1=\"12\" y1=\"4\" x2=\"12\" y2=\"20\"/></svg><span>분할</span>";
    btn.onclick=()=>toggleSplitView();
    anchor.parentElement.insertBefore(btn,anchor);
    btn.title='좌우 분할 (Ctrl+\\)';
    const pip=document.createElement('button');
    pip.type='button';pip.id='desk-stock-open';pip.title='재고 PiP · 판매량과 재고 보기';
    pip.setAttribute('aria-label','재고 PiP 열기');
    pip.setAttribute('data-z-v57-glass','1');
    pip.innerHTML='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><rect x="11" y="11" width="8" height="6" rx="1" fill="currentColor" stroke="none"/></svg>';
    pip.onclick=async()=>{try{await window.__TAURI__.core.invoke('open_stock_pip')}catch{showToast('재고 PiP는 Windows 런처 0.1.27 이상에서 사용할 수 있습니다.','error')}};
    btn.before(pip);
  }
  function buildUnifiedCommands(rawQ){
    const q=String(rawQ||"").trim().toLowerCase();
    const items=[];
    const runSet=(typeof runningAppIds!=="undefined"&&runningAppIds)?runningAppIds:new Set();
    const usedMap=loadLastUsed();
    getApps().forEach(app=>{
      const isRun=runSet.has(app.id);
      const rel=formatRelativeUsed(usedMap[app.id],isRun);
      items.push({
        group:"APPS · 앱 실행 & 전환",
        icon:"<span style=\"width:10px;height:10px;border-radius:99px;background:"+getAppColor(app)+";display:block;\"></span>",
        title:app.name,
        sub:(app.subtitle||app.desc||"")+" · "+rel.text,
        kbd:isRun?"실행 중":"Enter",
        kw:(app.name+" "+(app.subtitle||"")+" "+(app.category||"")+" "+app.id).toLowerCase(),
        run:(ev)=>{
          if(ev&&ev.shiftKey){toggleSplitView(app.id);return;}
          if(splitState.active)exitSplitView();
          if(typeof window.openOrSwitchApp==="function")window.openOrSwitchApp(app.id,false);
        }
      });
    });
    getCompanyInfoList().forEach(ci=>{
      items.push({
        group:"COMPANY INFO · 1클릭 복사",
        icon:"📋",
        title:ci.label,
        sub:ci.value,
        kbd:"복사",
        kw:("회사 정보 복사 사업자 주소 연락처 계좌 "+ci.label+" "+ci.value).toLowerCase(),
        run:async()=>{try{await navigator.clipboard.writeText(ci.value);notify("["+ci.label+"] 복사 완료: "+ci.value);}catch(_){notify("클립보드 복사 실패","error");}}
      });
    });
    const links=(typeof launcherSettings!=="undefined"&&launcherSettings&&Array.isArray(launcherSettings.quickLinks))?launcherSettings.quickLinks:[];
    links.forEach(lk=>{
      if(!lk||!lk.url)return;
      items.push({
        group:"QUICK LINKS · 외부 업무 사이트",
        icon:"↗",
        title:lk.label||lk.url,
        sub:lk.url,
        kbd:"열기",
        kw:("링크 사이트 외부 "+(lk.label||"")+" "+lk.url).toLowerCase(),
        run:()=>{if(typeof openExternalUrl==="function")openExternalUrl(lk.url);else window.open(lk.url,"_blank","noopener");}
      });
    });
    items.push(
      {group:"ACTIONS · 빠른 제어",icon:"◫",title:splitState.active?"분할 보기 종료":"좌우 2분할 워크스페이스 열기",sub:"두 앱을 한 화면에 나란히 비교 작업",kbd:"Ctrl+\\",kw:"분할 split view 듀얼 나란히",run:()=>toggleSplitView()},
      {group:"ACTIONS · 빠른 제어",icon:"🏢",title:"회사 정보 팝업 열기",sub:"사업자번호·주소·연락처 1클릭 복사",kbd:"Info",kw:"회사 정보 팝업 사업자 주소 연락처",run:()=>toggleCompanyPopover()},
      {group:"ACTIONS · 빠른 제어",icon:"📥",title:"공용 엑셀 파일 바로 올리기",sub:"납품자료 · 재고자료 보관소에 엑셀 등록",kbd:"Excel",kw:"엑셀 excel 업로드 납품 재고 보관소",run:()=>triggerManualExcelPick()},
      {group:"ACTIONS · 빠른 제어",icon:"🏠",title:"대시보드 홈으로 이동",sub:"전체 앱 목록 화면",kbd:"Home",kw:"대시보드 홈 dashboard home",run:()=>{if(splitState.active){splitState.active=false;applySplitLayout();}if(typeof showDashboard==="function")showDashboard();}},
      {group:"ACTIONS · 빠른 제어",icon:"🔄",title:"전체 앱 최신 업데이트 확인",sub:"GitHub 저장소 메타데이터 동기화",kbd:"Sync",kw:"업데이트 동기화 sync github 최신",run:()=>{if(typeof syncAllMetadataFromGitHub==="function")syncAllMetadataFromGitHub(true);}},
      {group:"ACTIONS · 빠른 제어",icon:"🌓",title:"라이트 / 다크 테마 전환",sub:"화면 테마 토글",kbd:"Theme",kw:"테마 다크 라이트 dark light theme",run:()=>{const b=document.querySelector("button[data-z-v87-role=\"theme\"], #btn-toggle-theme");if(b)b.click();}},
      {group:"ACTIONS · 빠른 제어",icon:"⚙️",title:"런처 설정 열기",sub:"백업 · 링크 · 회사정보 · 공용 엑셀 설정",kbd:"Settings",kw:"설정 settings 백업",run:()=>{const b=document.querySelector("button[data-z-v87-role=\"settings\"], #btn-open-settings");if(b)b.click();}}
    );
    if(!q)return items;
    const tokens=q.split(/\s+/).filter(Boolean);
    return items.filter(it=>tokens.every(t=>it.kw.includes(t)));
  }
  function ensureRaycastPalette(){
    let bd=document.getElementById("z-v50-cmd-backdrop");
    if(bd)return bd;
    bd=document.createElement("div");
    bd.id="z-v50-cmd-backdrop";
    bd.innerHTML="<div id=\"z-v50-cmd-modal\" role=\"dialog\" aria-modal=\"true\"><div class=\"z-v50-cmd-head\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#64748b\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"11\" cy=\"11\" r=\"8\"/><line x1=\"21\" y1=\"21\" x2=\"16.65\" y2=\"16.65\"/></svg><input id=\"z-v50-cmd-input\" type=\"text\" autocomplete=\"off\" placeholder=\"앱 실행, 회사정보 복사, 사이트 이동, 분할 보기 검색...\" /><button type=\"button\" id=\"z-v50-cmd-close\">✕ 닫기</button></div><div id=\"z-v50-cmd-list\"></div><div class=\"z-v50-cmd-foot\"><span>↑↓ 이동 · Enter 실행 · Shift+Enter 우측 분할 · ESC 닫기</span><span>ZalnetDesk Command</span></div></div>";
    document.body.appendChild(bd);
    bd.addEventListener("mousedown",e=>{if(e.target===bd)closeRaycastPalette();});
    bd.addEventListener("click",e=>{if(e.target===bd)closeRaycastPalette();});
    const closeBtn=bd.querySelector("#z-v50-cmd-close");
    if(closeBtn)closeBtn.onclick=e=>{e.preventDefault();e.stopPropagation();closeRaycastPalette();};
    const inp=bd.querySelector("#z-v50-cmd-input");
    inp.addEventListener("input",()=>{cmdIdx=0;renderRaycastList();});
    inp.addEventListener("keydown",e=>{
      if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeRaycastPalette();return;}
      if(e.key==="ArrowDown"){e.preventDefault();if(cmdItems.length){cmdIdx=(cmdIdx+1)%cmdItems.length;highlightCmdRow();}}
      else if(e.key==="ArrowUp"){e.preventDefault();if(cmdItems.length){cmdIdx=(cmdIdx-1+cmdItems.length)%cmdItems.length;highlightCmdRow();}}
      else if(e.key==="Enter"){e.preventDefault();const it=cmdItems[cmdIdx];closeRaycastPalette();if(it&&it.run)it.run(e);}
    });
    return bd;
  }
  function highlightCmdRow(){
    const list=document.getElementById("z-v50-cmd-list");
    if(!list)return;
    list.querySelectorAll(".z-v50-cmd-row").forEach(el=>{
      const on=Number(el.dataset.idx)===cmdIdx;
      el.classList.toggle("selected",on);
      if(on&&el.scrollIntoView)el.scrollIntoView({block:"nearest"});
    });
  }
  function renderRaycastList(){
    const inp=document.getElementById("z-v50-cmd-input");
    const list=document.getElementById("z-v50-cmd-list");
    if(!list)return;
    cmdItems=buildUnifiedCommands(inp?inp.value:"");
    if(cmdIdx>=cmdItems.length)cmdIdx=0;
    if(!cmdItems.length){list.innerHTML="<div style=\"padding:32px;text-align:center;font-size:12.5px;color:#64748b;\">검색 결과가 없습니다.</div>";return;}
    let html="",lastG="";
    cmdItems.forEach((it,i)=>{
      if(it.group!==lastG){lastG=it.group;html+="<div class=\"z-v50-cmd-grp\">"+esc(it.group)+"</div>";}
      html+="<div class=\"z-v50-cmd-row"+(i===cmdIdx?" selected":"")+"\" data-idx=\""+i+"\"><span class=\"z-v50-cmd-ico\">"+it.icon+"</span><span class=\"z-v50-cmd-title\">"+esc(it.title)+"</span><span class=\"z-v50-cmd-sub\">"+esc(it.sub)+"</span><span class=\"z-v50-cmd-kbd\">"+esc(it.kbd)+"</span></div>";
    });
    list.innerHTML=html;
    list.querySelectorAll(".z-v50-cmd-row").forEach(row=>{
      row.onmouseenter=()=>{cmdIdx=Number(row.dataset.idx);highlightCmdRow();};
      row.onclick=e=>{const it=cmdItems[Number(row.dataset.idx)];closeRaycastPalette();if(it&&it.run)it.run(e);};
    });
  }
  function openRaycastPalette(){
    closeCompanyPopover();
    const old=document.getElementById("z-v87-cmd-backdrop");
    if(old)old.classList.remove("open");
    const bd=ensureRaycastPalette();
    const inp=bd.querySelector("#z-v50-cmd-input");
    if(inp)inp.value="";
    cmdIdx=0;
    bd.classList.add("open");
    renderRaycastList();
    setTimeout(()=>{if(inp)inp.focus();},16);
  }
  function closeRaycastPalette(){
    const bd=document.getElementById("z-v50-cmd-backdrop");
    if(bd)bd.classList.remove("open");
    const old=document.getElementById("z-v87-cmd-backdrop");
    if(old)old.classList.remove("open");
  }
  function isExcelName(name){return /\.(?:xlsx|xls|xlsm|xlsb|csv)$/i.test(String(name||""));}
  async function sha256Hex(ab){
    try{
      const hash=await crypto.subtle.digest("SHA-256",ab);
      return Array.from(new Uint8Array(hash)).map(b=>b.toString(16).padStart(2,"0")).join("");
    }catch(_){return "f"+ab.byteLength+"_"+Date.now();}
  }
  function abToBase64(ab){
    const bytes=new Uint8Array(ab);let bin="";const step=0x8000;
    for(let i=0;i<bytes.length;i+=step){bin+=String.fromCharCode.apply(null,bytes.subarray(i,i+step));}
    return btoa(bin);
  }
  async function ingestDroppedExcelFile(file,slotChoice){
    if(!file||!isExcelName(file.name)){notify("엑셀 파일(.xlsx, .xls, .csv)만 공용 보관소에 등록할 수 있습니다.","error");return;}
    try{
      const ab=await file.arrayBuffer();
      const b64=abToBase64(ab);
      const sha=await sha256Hex(ab);
      const payload={
        fileName:file.name,name:file.name,
        mimeType:file.type||"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size:file.size,base64:b64,dataBase64:b64,sha256:sha,
        sourceAppId:"launcher",sourceAppName:"ZalnetDesk 드래그 드롭",
        capturedAt:Date.now(),descriptor:{id:"launcher-drop",name:file.name,hint:slotChoice}
      };
      if(slotChoice==="auto"){
        const lower=file.name.toLowerCase();
        const isInv=/재고|보유|현재고|가용|창고|stock|inventory/.test(lower);
        const isDel=/납품|매출|출고|판매|거래처|정산|delivery|sales|shipment/.test(lower);
        if(isInv&&!isDel)slotChoice="inventory";
        else if(isDel&&!isInv)slotChoice="delivery";
        else if(typeof handleCapturedExcelFile==="function"){await handleCapturedExcelFile(payload);return;}
        else slotChoice="delivery";
      }
      if(typeof registerSharedExcelToSlot==="function"){
        await registerSharedExcelToSlot(slotChoice,payload,false);
        const slotTitle=slotChoice==="inventory"?"재고자료":"납품자료";
        notify("["+slotTitle+"] 공용 엑셀 등록 완료: "+file.name);
      }else{
        notify("공용 엑셀 보관소 함수를 찾을 수 없습니다.","error");
      }
    }catch(err){
      notify("엑셀 파일 처리 오류: "+(err&&err.message||err),"error");
    }
  }
  function triggerManualExcelPick(){
    const inp=document.createElement("input");
    inp.type="file";
    inp.accept=".xlsx,.xls,.xlsm,.csv";
    inp.onchange=()=>{if(inp.files&&inp.files[0])ingestDroppedExcelFile(inp.files[0],"auto");};
    inp.click();
  }
  function ensureExcelDropOverlay(){
    let ov=document.getElementById("z-v50-excel-drop-overlay");
    if(ov)return ov;
    ov=document.createElement("div");
    ov.id="z-v50-excel-drop-overlay";
    ov.innerHTML="<div class=\"z-v50-drop-shell\"><div style=\"font-size:16px;font-weight:800;letter-spacing:-0.02em;\">엑셀 파일을 원하는 공용 보관소에 놓아주세요</div><div style=\"font-size:12px;color:#64748b;margin-top:4px;\">등록 즉시 관련 업무 앱(발주·매출·쿠팡)에서 공용 배너로 바로 반영할 수 있습니다</div><div class=\"z-v50-drop-zones\"><div class=\"z-v50-drop-zone\" data-slot=\"delivery\"><div class=\"z-v50-drop-zone-ico\">📦</div><div class=\"z-v50-drop-zone-t\">납품자료로 반영</div><div class=\"z-v50-drop-zone-s\">매출분석 · 발주관리 연동</div></div><div class=\"z-v50-drop-zone\" data-slot=\"inventory\"><div class=\"z-v50-drop-zone-ico\">📊</div><div class=\"z-v50-drop-zone-t\">재고자료로 반영</div><div class=\"z-v50-drop-zone-s\">발주관리 · 쿠팡관리 연동</div></div><div class=\"z-v50-drop-zone\" data-slot=\"auto\"><div class=\"z-v50-drop-zone-ico\">✨</div><div class=\"z-v50-drop-zone-t\">파일명 자동 분류</div><div class=\"z-v50-drop-zone-s\">키워드 분석 후 자동 저장</div></div></div></div>";
    document.body.appendChild(ov);
    ov.querySelectorAll(".z-v50-drop-zone").forEach(z=>{
      z.addEventListener("dragover",e=>{e.preventDefault();z.classList.add("is-hot");});
      z.addEventListener("dragleave",()=>z.classList.remove("is-hot"));
      z.addEventListener("drop",e=>{
        e.preventDefault();e.stopPropagation();
        z.classList.remove("is-hot");
        ov.classList.remove("open");dropDepth=0;
        const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];
        if(f)ingestDroppedExcelFile(f,z.dataset.slot);
      });
    });
    ov.addEventListener("dragover",e=>e.preventDefault());
    ov.addEventListener("drop",e=>{e.preventDefault();ov.classList.remove("open");dropDepth=0;});
    ov.addEventListener("click",e=>{if(e.target===ov){ov.classList.remove("open");dropDepth=0;}});
    return ov;
  }
  function hasExternalFiles(e){
    if(draggedTabEl)return false;
    const types=e.dataTransfer&&e.dataTransfer.types?Array.from(e.dataTransfer.types):[];
    return types.includes("Files")&&!types.includes("text/x-zalnet-card");
  }
  function bindGlobalEvents(){
    window.addEventListener("keydown",e=>{
      if(prefState.page)return;
      if(e.key==="Escape"){
        const bd=document.getElementById("z-v50-cmd-backdrop");
        const old=document.getElementById("z-v87-cmd-backdrop");
        const co=document.getElementById("z-v51-company-popover");
        const ov=document.getElementById("z-v50-excel-drop-overlay");
        if((bd&&bd.classList.contains("open"))||(old&&old.classList.contains("open"))){
          e.preventDefault();e.stopImmediatePropagation();closeRaycastPalette();return;
        }
        if(co&&co.classList.contains("open")){
          e.preventDefault();e.stopImmediatePropagation();closeCompanyPopover();return;
        }
        if(ov&&ov.classList.contains("open")){
          e.preventDefault();ov.classList.remove("open");dropDepth=0;return;
        }
      }else if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==="k"){
        e.preventDefault();e.stopImmediatePropagation();
        const bd=document.getElementById("z-v50-cmd-backdrop");
        if(bd&&bd.classList.contains("open"))closeRaycastPalette();
        else openRaycastPalette();
      }else if((e.ctrlKey||e.metaKey)&&e.key==="\\"){
        e.preventDefault();e.stopImmediatePropagation();
        toggleSplitView();
      }
    },true);
    document.addEventListener("click",e=>{
      const cmdBtn=e.target&&e.target.closest?e.target.closest("button[data-z-v87-role=\"cmd\"]"):null;
      if(cmdBtn){e.preventDefault();e.stopImmediatePropagation();openRaycastPalette();return;}
      const co=document.getElementById("z-v51-company-popover");
      if(co&&co.classList.contains("open")){
        const inPop=e.target&&e.target.closest&&(e.target.closest("#z-v51-company-popover")||e.target.closest("#z-v51-company-btn"));
        if(!inPop)closeCompanyPopover();
      }
    },true);
    window.addEventListener("dragenter",e=>{
      if(!hasExternalFiles(e))return;
      dropDepth++;
      ensureExcelDropOverlay().classList.add("open");
    });
    window.addEventListener("dragleave",e=>{
      if(!hasExternalFiles(e))return;
      dropDepth=Math.max(0,dropDepth-1);
      if(dropDepth===0){const ov=document.getElementById("z-v50-excel-drop-overlay");if(ov)ov.classList.remove("open");}
    });
    window.addEventListener("dragover",e=>{if(hasExternalFiles(e))e.preventDefault();});
    window.addEventListener("drop",e=>{
      if(!hasExternalFiles(e))return;
      const ov=document.getElementById("z-v50-excel-drop-overlay");
      if(ov&&ov.classList.contains("open"))return;
      e.preventDefault();dropDepth=0;
    });
  }
  function wrapHooks(){
    if(typeof window.showConfirm==="function"&&!window.showConfirm.__zV54Wrapped){
      const origConfirm=window.showConfirm;
      const wConfirm=function(title,message){
        const combined=String(title||"")+" "+String(message||"");
        if(/실행\s*중인\s*프로그램\s*전체\s*닫기|프로그램을\s*모두\s*종료할까요/.test(combined)){
          return Promise.resolve(true);
        }
        return origConfirm.apply(this,arguments);
      };
      wConfirm.__zV54Wrapped=true;
      window.showConfirm=wConfirm;
    }
    if(typeof window.openOrSwitchApp==="function"&&!window.openOrSwitchApp.__zV50Wrapped){
      const orig=window.openOrSwitchApp;
      const w=async function(appId,forceReload,skipPreSync,backgroundOnly){
        markLastUsed(appId);
        if(!backgroundOnly&&splitState.active){
          if(splitState.rightId!==appId){splitState.leftId=appId;}
          splitState.loadingIds.add(appId);
          let r;
          try{r=await orig.call(this,appId,forceReload,skipPreSync,true);}finally{splitState.loadingIds.delete(appId);}
          if(typeof renderQuickTabs==="function"){try{renderQuickTabs();}catch(_){}}
          applySplitLayout();
          setTimeout(()=>{applySplitLayout();suppressHeaderHoverPopups();},120);
          return r;
        }
        const r=await orig.apply(this,arguments);
        setTimeout(suppressHeaderHoverPopups,60);
        return r;
      };
      w.__zV50Wrapped=true;
      window.openOrSwitchApp=w;
    }
    if(typeof window.showDashboard==="function"&&!window.showDashboard.__zV50Wrapped){
      const orig=window.showDashboard;
      const w=function(){
        if(splitState.active){splitState.active=false;splitState.loadingIds.clear();applySplitLayout();}
        const r=orig.apply(this,arguments);
        setTimeout(suppressHeaderHoverPopups,40);
        return r;
      };
      w.__zV50Wrapped=true;
      window.showDashboard=w;
    }











    ["renderQuickTabs","updateHeaderViewControls","renderUtilityFooter","closeRunningApp","closeAllRunningApps"].forEach(fn=>{
      const orig=window[fn];
      if(typeof orig==="function"&&!orig.__zV50Wrapped){
        const w=function(){
          const r=orig.apply(this,arguments);
          setTimeout(()=>{
            ensureFooterCompanyIcon();

            bindTabInteractions();
            suppressHeaderHoverPopups();
            if(splitState.active&&splitState.loadingIds.size===0){
              const fL=splitState.leftId?document.getElementById("frame-"+splitState.leftId):null;
              const fR=splitState.rightId?document.getElementById("frame-"+splitState.rightId):null;
              if(!fL&&!fR){splitState.active=false;}
              else if(!fL&&fR){splitState.leftId=splitState.rightId;splitState.rightId=null;}
              else if(!fR){splitState.rightId=null;}
              applySplitLayout();
            }
          },35);
          return r;
        };
        w.__zV50Wrapped=true;
        window[fn]=w;
      }
    });
  }
  function boot(){

    bindGlobalEvents();
    wrapHooks();
    ensureSplitDom();
    bindTabInteractions();
    const run=()=>{ensureSplitHeaderButton();ensureFooterCompanyIcon();bindTabInteractions();suppressHeaderHoverPopups();};
    run();

    if(typeof MutationObserver!=="undefined"){
      const ws=document.getElementById("workspaces-container");
      if(ws)new MutationObserver(()=>{if(splitState.active&&!splitSyncBusy&&splitState.loadingIds.size===0)setTimeout(applySplitLayout,35);}).observe(ws,{childList:true});
      const qt=document.getElementById("quick-tabs");
      if(qt)new MutationObserver(()=>setTimeout(suppressHeaderHoverPopups,25)).observe(qt,{childList:true});
    }
    window.ZalnetV50={openCommand:openRaycastPalette,closeCommand:closeRaycastPalette,toggleSplit:toggleSplitView,toggleCompany:toggleCompanyPopover};
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);
  else boot();
})();
