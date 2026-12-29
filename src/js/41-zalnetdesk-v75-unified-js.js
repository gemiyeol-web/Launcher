
(function(){
  const ZK="zalnet_v60_app_zoom_v1", SZK="zalnet_v72_split_zoom_map_v1", SBK="zalnet_v75_safe_bar_dismissed", DZ=1.00, STEP=0.05;
  let hudT=0, hudH=false, lastW=0, busy=false, deb=0;

  const ld=k=>{
    try{const s=localStorage.getItem(k);if(s){const o=JSON.parse(s);if(o&&typeof o==="object")return o;}}catch(_){}
    try{const s=sessionStorage.getItem(k);if(s){const o=JSON.parse(s);if(o&&typeof o==="object")return o;}}catch(_){}
    return {};
  };
  const memZ = Object.assign({}, ld(ZK));
  const memSZ = Object.assign({}, ld(SZK));
  const sv=(k,m)=>{try{sessionStorage.setItem(k,JSON.stringify(m));}catch(_){}try{localStorage.setItem(k,JSON.stringify(m));}catch(_){}};
  const cl=(v,a,b)=>Math.round(Math.max(a,Math.min(b,Number(v)||DZ))*100)/100;
  const getZ=id=>(id&&typeof memZ[id]==="number")?cl(memZ[id],0.50,1.50):DZ;
  const getSZ=id=>(id&&typeof memSZ[id]==="number")?cl(memSZ[id],0.40,1.30):null;
  const appNm=id=>{try{if(typeof appsList!=="undefined"&&Array.isArray(appsList)){const a=appsList.find(x=>x.id===id);if(a&&a.name)return a.name;}}catch(_){}return id||"App";};
  const hdrH=()=>{const h=document.getElementById("top-header");return(h&&h.offsetHeight>20)?h.offsetHeight:54;};
  const ftH=()=>{const f=document.getElementById("zalnet-utility-footer");return(f&&f.offsetHeight>16)?f.offsetHeight:36;};

  const isSp=()=>{const w=document.getElementById("workspaces-container");return !!(w&&w.classList.contains("z-v50-split-active"));};
  const spBox=p=>{const w=document.getElementById("workspaces-container");if(!w)return null;const W=w.clientWidth,H=w.clientHeight,bH=36,dW=7,aH=Math.max(100,H-bH),d=document.getElementById("z-v50-split-divider"),lW=d&&d.offsetLeft>0?d.offsetLeft:Math.round(W/2-dW/2);return p==="left"?{x:0,y:bH,w:lW,h:aH}:{x:lW+dW,y:bH,w:Math.max(200,W-lW-dW),h:aH};};
  const curSc=f=>{const m=f&&String(f.style.transform||"").match(/scale\(([\d.]+)\)/);return m?Number(m[1]):1;};
  const apSp=(f,sc)=>{
    if(!f||!isSp())return;
    const p=f.getAttribute("data-z-v51-split-pane");if(!p)return;
    const b=spBox(p);if(!b||b.w<=0||b.h<=0)return;
    const s=cl(sc,0.40,1.30), sig="sp|"+b.x+"|"+b.y+"|"+b.w+"|"+b.h+"|"+s.toFixed(4);
    if(f.dataset.zV75Geo===sig)return;
    f.dataset.zV75Geo=sig;
    f.style.setProperty("top",b.y+"px","important");
    f.style.setProperty("left",b.x+"px","important");
    f.style.setProperty("width",Math.floor(b.w/s)+"px","important");
    f.style.setProperty("height",Math.floor(b.h/s)+"px","important");
    f.style.setProperty("transform-origin","0 0","important");
    f.style.setProperty("transform",s<0.999?"scale("+s.toFixed(4)+")":"none","important");
  };
  const apAllSp=()=>{if(!isSp())return;document.querySelectorAll("#workspaces-container > iframe[data-z-v51-split-pane]").forEach(f=>{if(!f.id||!f.id.startsWith("frame-"))return;const ov=getSZ(f.id.slice(6));if(typeof ov==="number")apSp(f,ov);});};
  const padChild=(f,scale)=>{
    try{
      const d=f&&f.contentDocument;if(!d||!d.head)return;
      const s=Math.max(0.4,Number(scale)||DZ),pb=Math.ceil(ftH()/s);
      let st=d.getElementById("z-v70-child-pad");
      if(!st){st=d.createElement("style");st.id="z-v70-child-pad";d.head.prepend(st);}
      const overlay=!isSp()&&!document.body.classList.contains("focus-fullscreen");
      const top=overlay?Math.ceil(hdrH()/s):0, bottom=overlay?pb:0;
      const txt=`@layer launcherInsets {
        html:root {scroll-padding-block:${top}px ${bottom}px!important;padding-block:${top}px ${bottom}px!important;box-sizing:border-box!important;}
        html:root:is(.cp-ready,:has(#careRail)) {
          --space:14px!important;--gap:14px!important;
          --cp-top:${top}px!important;--host-top:${top}px!important;
          --cp-bottom:${bottom}px!important;--host-bottom:${bottom}px!important;
        }
        html:root body:has(>#careRail,>#cp-rail) {
          position:relative!important;margin:0!important;padding-block:14px!important;
          box-sizing:border-box!important;height:auto!important;min-height:calc(100dvh - ${top+bottom}px)!important;
          overflow:visible!important;
        }
        html:root body:has(>#careRail)::before,html:root body>.cp-shell-frame {
          position:absolute!important;inset:14px!important;height:auto!important;
        }
        html:root body:has(>#careRail,>#cp-rail)>.container {
          margin-block:0!important;padding-top:15px!important;overflow:visible!important;height:auto!important;
        }
        html:root body:has(>#careRail) .care-heading,html:root body #cp-heading {
          position:static!important;margin-top:0!important;min-height:40px!important;
        }
        @media(min-width:851px){
          html:root body:has(>#careRail) .question-list {height:max(370px,calc(100dvh - ${bottom}px - 40px))!important}
        }
        html:root body:is(#sales-desktop,:has(#z-lg-shell)) {min-height:calc(100dvh - ${top+bottom}px)!important}
        html:root body #z-lg-shell {min-height:calc(100dvh - ${top+bottom}px - 2 * var(--space))!important}
        html:root body #z-lg-shell #z-lg-rail {top:calc(${top}px + var(--space))!important;height:calc(100dvh - ${top+bottom}px - 2 * var(--space))!important}
        html:root body:has(#sales-navigation)>header {top:calc(${top}px + var(--sd-space))!important;bottom:calc(${bottom}px + var(--sd-space))!important}
      }`;
      if(st.textContent!==txt)st.textContent=txt;
    }catch(_){}
  };

  const apZ=(f,ex)=>{
    if(!f||!f.id||!f.id.startsWith("frame-"))return;
    if(isSp()&&f.hasAttribute("data-z-v51-split-pane")){padChild(f,curSc(f));return;}
    const z=cl(typeof ex==="number"?ex:getZ(f.id.slice(6)),0.50,1.50);
    const ws=document.getElementById("workspaces-container");
    const W=(ws&&ws.clientWidth>80)?ws.clientWidth:window.innerWidth;
    const H=(ws&&ws.clientHeight>80)?ws.clientHeight:Math.max(200,window.innerHeight-hdrH());
    const tW=Math.ceil(W/z), tH=Math.ceil(H/z), tr=Math.abs(z-1)>0.001?("scale("+z.toFixed(4)+")"):"none";
    const sig="sg|"+document.body.classList.contains("focus-fullscreen")+"|"+tW+"|"+tH+"|"+tr+"|"+hdrH()+"|"+ftH();
    if(f.dataset.zV75Geo===sig&&f.style.transform===tr&&f.style.width===(tW+"px"))return;
    f.dataset.zV75Geo=sig;
    f.style.setProperty("--z-app-scale",z.toFixed(4));
    f.style.setProperty("--z-app-inv",(100/z).toFixed(4)+"%");
    f.style.setProperty("position","absolute","important");
    f.style.setProperty("top","0px","important");
    f.style.setProperty("left","0px","important");
    f.style.setProperty("right","auto","important");
    f.style.setProperty("bottom","auto","important");
    f.style.setProperty("width",tW+"px","important");
    f.style.setProperty("height",tH+"px","important");
    f.style.setProperty("max-width","none","important");
    f.style.setProperty("max-height","none","important");
    f.style.setProperty("transform-origin","0 0","important");
    f.style.setProperty("transform",tr,"important");
    padChild(f,z);
  };

  const actId=()=>{
    const dv=document.getElementById("dashboard-view");
    if((dv&&!dv.classList.contains("hidden"))||isSp())return "";
    let a=document.querySelector("#workspaces-container > iframe.app-frame.active")||document.querySelector("#workspaces-container > iframe.active");
    if(!a){
      const all=Array.from(document.querySelectorAll("#workspaces-container iframe"));
      a=all.find(f=>{const cs=getComputedStyle(f);return f.id&&f.id.startsWith("frame-")&&cs.display!=="none"&&cs.visibility!=="hidden"&&f.offsetWidth>40;});
    }
    return a&&a.id&&a.id.startsWith("frame-")?a.id.slice(6):"";
  };

  function syncFootZoomPill(){
    const ft=document.getElementById("zalnet-utility-footer");if(!ft)return;
    const right=ft.querySelector(".z-v4-foot-right")||ft.lastElementChild;if(!right)return;
    let pz=document.getElementById("z-v73-foot-zoom");
    if(!pz){
      pz=document.createElement("div");pz.id="z-v73-foot-zoom";
      pz.innerHTML='<button type="button" data-za="m" title="축소 (Ctrl+-)">−</button><button type="button" data-za="r" id="z-v73-fz-pct" title="기본 배율(90%)">100%</button><button type="button" data-za="p" title="확대 (Ctrl++)">+</button>';
      pz.addEventListener("click",e=>{
        const b=e.target&&e.target.closest?e.target.closest("[data-za]"):null;if(!b)return;
        const id=actId();if(!id)return;
        const a=b.getAttribute("data-za");
        if(a==="m")stZ(id,-STEP);else if(a==="p")stZ(id,STEP);else setZ(id,DZ);
      });
      right.insertBefore(pz,right.firstChild);
    }
    const id=actId();
    if(id&&!isSp()){
      const pctEl=document.getElementById("z-v73-fz-pct");
      const txt=Math.round(getZ(id)*100)+"%";
      if(pctEl&&pctEl.textContent!==txt)pctEl.textContent=txt;
      pz.classList.add("show");
    }else{pz.classList.remove("show");}
  }

  const hideHud=()=>{clearTimeout(hudT);hudT=setTimeout(()=>{if(!hudH){const h=document.getElementById("z-v60-zoom-hud");if(h)h.classList.remove("open");}},1900);};
  const hud=()=>{let h=document.getElementById("z-v60-zoom-hud");if(h)return h;h=document.createElement("div");h.id="z-v60-zoom-hud";h.innerHTML='<span id="z-v60-zh-name" style="max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span><button type="button" class="z-v60-zh-btn" data-a="m">−</button><span id="z-v60-zh-pct" class="z-v60-zh-pct">90%</span><button type="button" class="z-v60-zh-btn" data-a="p">+</button><button type="button" class="z-v60-zh-btn" data-a="r" id="z-v60-zh-reset">100%</button>';document.body.appendChild(h);h.addEventListener("mouseenter",()=>{hudH=true;clearTimeout(hudT);});h.addEventListener("mouseleave",()=>{hudH=false;hideHud();});h.addEventListener("click",e=>{const b=e.target&&e.target.closest?e.target.closest("[data-a]"):null;if(!b||!h.dataset.id)return;const a=b.getAttribute("data-a"),id=h.dataset.id;if(h.dataset.m==="split"){if(a==="m")stSp(id,-STEP);else if(a==="p")stSp(id,STEP);else rstSp(id);}else{if(a==="m")stZ(id,-STEP);else if(a==="p")stZ(id,STEP);else setZ(id,DZ);}});return h;};
  const shHud=(id,z,m,pl)=>{const h=hud();h.dataset.id=id;h.dataset.m=m||"single";h.querySelector("#z-v60-zh-name").textContent=(pl?"["+pl+"] ":"")+appNm(id);h.querySelector("#z-v60-zh-pct").textContent=Math.round(z*100)+"%";h.querySelector("#z-v60-zh-reset").textContent=m==="split"?"자동":"100%";h.classList.add("open");hideHud();syncFootZoomPill();};
  function setZ(id,v){if(!id)return;const z=cl(v,0.50,1.50);memZ[id]=z;sv(ZK,memZ);apZ(document.getElementById("frame-"+id),z);shHud(id,z,"single","");}
  function stZ(id,d){setZ(id,getZ(id)+d);}
  function setSp(id,v){const f=document.getElementById("frame-"+id);if(!f)return;const p=f.getAttribute("data-z-v51-split-pane");if(!p)return;const z=cl(v,0.40,1.30);memSZ[id]=z;sv(SZK,memSZ);apSp(f,z);padChild(f,z);shHud(id,z,"split",p==="left"?"좌":"우");}
  function stSp(id,d){const f=document.getElementById("frame-"+id),s=getSZ(id);setSp(id,(typeof s==="number"?s:Math.round(curSc(f)*20)/20)+d);}
  function rstSp(id){if(id)delete memSZ[id];sv(SZK,memSZ);const f0=document.getElementById("frame-"+id);if(f0)delete f0.dataset.zV75Geo;const sel=document.getElementById("z-v51-split-zoom");if(sel)sel.dispatchEvent(new Event("change"));setTimeout(()=>{const f=document.getElementById("frame-"+id);if(f)shHud(id,curSc(f),"split",f.getAttribute("data-z-v51-split-pane")==="left"?"좌":"우");},50);}
  const spIdAt=x=>{const w=document.getElementById("workspaces-container");if(!w||!isSp())return "";const d=document.getElementById("z-v50-split-divider"),r=w.getBoundingClientRect(),sx=d&&d.offsetLeft>0?r.left+d.offsetLeft:r.left+r.width/2,f=w.querySelector('iframe[data-z-v51-split-pane="'+(x<sx?"left":"right")+'"]');return f&&f.id&&f.id.startsWith("frame-")?f.id.slice(6):"";};
  const onWh=(e,id)=>{if(!(e.ctrlKey||e.metaKey)||!id)return;e.preventDefault();e.stopPropagation();if(e.stopImmediatePropagation)e.stopImmediatePropagation();const now=Date.now();if(now-lastW<40)return;lastW=now;const d=e.deltaY<0?STEP:-STEP;if(isSp())stSp(id,d);else stZ(id,d);};
  const onKd=(e,id)=>{if(!(e.ctrlKey||e.metaKey)||e.altKey||!id)return;const sp=isSp();if(e.key==="0"){e.preventDefault();e.stopPropagation();if(sp)rstSp(id);else setZ(id,DZ);}else if(e.key==="="||e.key==="+"){e.preventDefault();e.stopPropagation();if(sp)stSp(id,STEP);else stZ(id,STEP);}else if(e.key==="-"){e.preventDefault();e.stopPropagation();if(sp)stSp(id,-STEP);else stZ(id,-STEP);}};
  const bindIn=f=>{
    if(!f||!f.id||!f.id.startsWith("frame-"))return;
    const id=f.id.slice(6);
    if(!f.classList.contains("active"))return;
    apZ(f);
    try{
      const w=f.contentWindow,d=f.contentDocument;if(!w||!d||d.__zV75Z)return;
      d.__zV75Z=true;
      const wh=e=>onWh(e,id), kd=e=>onKd(e,id);
      w.addEventListener("wheel",wh,{passive:false,capture:true});
      w.addEventListener("keydown",kd,true);
    }catch(_){}
  };
  window.refreshDeskFrame=bindIn;
  const bindAll=()=>{
    document.querySelectorAll("#workspaces-container iframe").forEach(f=>{
      if(!f.id||!f.id.startsWith("frame-"))return;

      if(!f.dataset.zV75H){f.dataset.zV75H="1";f.addEventListener("load",()=>{delete f.dataset.zV75Geo;bindIn(f);apAllSp();syncFootZoomPill();});}
      bindIn(f);
    });
    apAllSp();syncFootZoomPill();
  };
  const addGlow=(el,sel)=>{if(!el||el.dataset.zV75G==="1")return;el.dataset.zV75G="1";el.addEventListener("pointermove",e=>{const t=e.target&&e.target.closest?e.target.closest(sel):null;if(!t)return;const r=t.getBoundingClientRect();t.style.setProperty("--z-hx",(e.clientX-r.left).toFixed(1)+"px");t.style.setProperty("--z-hy",(e.clientY-r.top).toFixed(1)+"px");});};

  function ensureOptics(){
    if(!document.getElementById("z-v66-optics-svg")){
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.id="z-v66-optics-svg";svg.setAttribute("aria-hidden","true");
      svg.style.cssText="position:fixed;width:0;height:0;pointer-events:none;opacity:0;";
      svg.innerHTML='<defs><filter id="z-v66-liquid-lens" x="-4%" y="-4%" width="108%" height="108%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.0045 0.0045" numOctaves="2" seed="11" result="noise"/><feGaussianBlur in="noise" stdDeviation="5" result="softNoise"/><feDisplacementMap in="SourceGraphic" in2="softNoise" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
      document.body.appendChild(svg);
    }
    let wp=document.getElementById("z-v66-wallpaper");
    if(!wp){wp=document.createElement("div");wp.id="z-v66-wallpaper";wp.setAttribute("aria-hidden","true");document.body.insertBefore(wp,document.body.firstChild);}
    if(wp.dataset.zVer!=="75"){wp.dataset.zVer="75";wp.innerHTML="";}
  }
  function syncBars(){
    const hh=hdrH(), fh=ftH(), hdr=document.getElementById("top-header"), dv=document.getElementById("dashboard-view");
    document.documentElement.style.setProperty("--z-hdr-h",hh+"px");
    document.documentElement.style.setProperty("--z-ft-h",fh+"px");
    if(dv){
      const zoom = Number.parseFloat(getComputedStyle(dv).zoom) || 1;
      dv.style.setProperty("padding-top",(hh / zoom + 14)+"px","important");
      dv.style.setProperty("padding-bottom",(fh / zoom + 24)+"px","important");
      if(hdr)hdr.classList.toggle("z-v69-scrolled",dv.scrollTop>6);
      if(dv.dataset.zV75Sc!=="1"){
        dv.dataset.zV75Sc="1";
        dv.addEventListener("scroll",()=>{const h=document.getElementById("top-header");if(h)h.classList.toggle("z-v69-scrolled",dv.scrollTop>6);},{passive:true});
      }
    }
  }
  function unifyHeader(){
    const hdr=document.getElementById("top-header")||document.querySelector("header");if(!hdr)return;
    let ver=null;
    hdr.querySelectorAll("button,span,a,div").forEach(el=>{
      if(!el.closest("#quick-tabs")&&el.children.length===0&&/^v\d+\.\d+(?:\.\d+)?$/i.test((el.textContent||"").trim())){
        el.setAttribute("data-z-v57-version","1");
        if(/^v4\.0\.0$/i.test((el.textContent||"").trim()))el.textContent="v4.5.0";
        ver=el;
      }
    });
    let logo=hdr.querySelector("#btn-home,#btn-dashboard-home,[data-home-logo]");
    if(!logo&&ver){const pv=ver.previousElementSibling;if(pv&&(pv.tagName==="BUTTON"||pv.tagName==="A"||pv.querySelector("svg,img")))logo=pv;}
    if(!logo){const fb=hdr.querySelector("button");if(fb&&!fb.closest("#quick-tabs,#z-v87-close-capsule"))logo=fb;}
    if(logo){logo.removeAttribute("data-z-v57-glass");logo.setAttribute("data-z-v58-logo","1");}
    const cap=document.getElementById("z-v87-close-capsule");if(cap)cap.setAttribute("data-z-v57-glass","1");
    const sp=document.getElementById("z-v50-split-btn");if(sp)sp.setAttribute("data-z-v57-glass","1");

    hdr.querySelectorAll("span, div, hr").forEach(el=>{
      if(el.closest("button, a, #quick-tabs, #z-v87-close-capsule")||el.children.length>0)return;
      const tx=(el.textContent||"").trim();
      if(tx==="|"||tx==="│"||tx==="｜"){el.textContent="";el.setAttribute("data-z-v75-hdiv","1");return;}
      if(tx)return;
      const r=el.getBoundingClientRect();
      const cls=String(el.className||"")+" "+String(el.id||"");
      if((r.width>0&&r.width<=6&&r.height>=8&&r.height<=34)||/(?:w-px|w-\[1px\]|w-\[2px\]|divider|sep|vline)/i.test(cls)){
        el.setAttribute("data-z-v75-hdiv","1");
      }
    });

    const qt=document.getElementById("quick-tabs");
    if(qt){
      const killArrowBtn=b=>{
        if(!b||b.tagName!=="BUTTON"||b===logo||b.id==="desk-stock-open"||b.id==="z-v50-split-btn"||b.closest("#z-v87-close-capsule"))return false;
        const tx=(b.textContent||"").trim();
        const sig=String(b.id||"")+" "+String(b.className||"")+" "+String(b.getAttribute("title")||"")+" "+String(b.getAttribute("aria-label")||"");
        if(/^[<>‹›«»◀▶←→]$/.test(tx)||/(?:tab.?prev|tab.?next|tabs.?prev|tabs.?next|scroll.?left|scroll.?right|tab.?arrow|탭\s*(?:왼쪽|오른쪽|이전|다음))/i.test(sig)){b.setAttribute("data-z-v71-kill-arrow","1");return true;}
        return false;
      };
      if(qt.parentElement){
        Array.from(qt.parentElement.children).forEach(ch=>{
          if(ch===qt)return;
          if(ch.tagName==="BUTTON"&&(ch===qt.previousElementSibling||ch===qt.nextElementSibling)){const tx=(ch.textContent||"").trim();if(!tx||tx.length<=2)ch.setAttribute("data-z-v71-kill-arrow","1");}
          killArrowBtn(ch);
        });
      }
      hdr.querySelectorAll("button").forEach(killArrowBtn);
      Array.from(qt.children).forEach(tab=>{
        const rawTx=(tab.textContent||"").replace(/\s+/g," ").trim(), idCls=String(tab.id||"")+" "+String(tab.className||"");
        if(!rawTx||/(?:wave|indicator|slider|highlight|pill-bg|active-bg)/i.test(idCls)){tab.removeAttribute("data-z-v72-qtab");tab.removeAttribute("data-z-v70-empty-tab");tab.setAttribute("data-z-v72-kill-blob","1");return;}
        tab.removeAttribute("data-z-v72-kill-blob");
        if(/실행\s*중인\s*(?:프로그램|앱)\s*없음/.test(rawTx)){
          tab.removeAttribute("data-z-v72-qtab");tab.setAttribute("data-z-v70-empty-tab","1");
          if(/프로그램/.test(rawTx)){const leaf=Array.from(tab.querySelectorAll("span,div")).find(c=>c.children.length===0&&/프로그램/.test(c.textContent||""))||tab;leaf.textContent="실행 중인 앱 없음";}
          return;
        }
        tab.removeAttribute("data-z-v70-empty-tab");tab.setAttribute("data-z-v72-qtab","1");
        tab.querySelectorAll("button,span,i").forEach(el=>{
          const tx=(el.textContent||"").trim(), sig=String(el.className||"")+" "+String(el.getAttribute("title")||"")+" "+String(el.getAttribute("aria-label")||"");
          if(/^[×✕xX]$/.test(tx)||/close|닫기/i.test(sig)){el.setAttribute("data-z-v65-tab-close","1");}
          else if(el.children.length===0&&!tx){
            const cs=getComputedStyle(el),r=el.getBoundingClientRect(),bg=cs.backgroundColor||"";
            if(/dot|bullet|status/i.test(sig)||(bg&&bg!=="rgba(0, 0, 0, 0)"&&bg!=="transparent"&&r.width<=14&&r.height<=14))el.setAttribute("data-z-v72-tab-dot","1");
            else if(r.width<=3&&r.height>=8)el.setAttribute("data-z-v65-tab-sep","1");
          }
        });
      });
    }
    hdr.querySelectorAll("button").forEach(b=>{
      if(b===logo||b.getAttribute("data-z-v58-logo")==="1"||b.getAttribute("data-z-v71-kill-arrow")==="1"||b.closest("#quick-tabs,#z-v87-close-capsule")||b.getAttribute("data-z-v57-version")==="1")return;
      if(/ZALNETDESK/i.test(b.textContent||"")){b.removeAttribute("data-z-v57-glass");b.setAttribute("data-z-v58-logo","1");return;}
      b.setAttribute("data-z-v57-glass","1");
    });
    addGlow(hdr,'[data-z-v57-glass="1"],[data-z-v57-version="1"]');
  }

  function getTip(){let t=document.getElementById("z-v63-footer-tip");if(!t){t=document.createElement("div");t.id="z-v63-footer-tip";document.body.appendChild(t);}return t;}
  function hideTip(){const t=document.getElementById("z-v63-footer-tip");if(t)t.classList.remove("open");}
  function showButtonTip(button,msg,below){
    const tip=getTip(),r=button.getBoundingClientRect();
    tip.setAttribute('role','tooltip');
    tip.textContent=msg;
    tip.classList.toggle('below',below);
    const margin=tip.offsetWidth/2+8;
    tip.style.left=Math.max(margin,Math.min(innerWidth-margin,r.left+r.width/2))+'px';
    tip.style.top=(below?r.bottom+2:r.top-2)+'px';
    tip.classList.add('open');
  }
  function bindHeaderTips(){
    const hdr=document.getElementById('top-header');
    if(!hdr)return;
    const selector='button[data-z-v87-role],#desk-stock-open,#z-v50-split-btn,#btn-reload-current-app';
    function show(e){
      const b=e.target.closest(selector);
      if(!b||b.contains(e.relatedTarget))return;
      const label=b.getAttribute('aria-label');
      if(label)showButtonTip(b,label,true);
    }
    hdr.addEventListener('mouseover',show);
    hdr.addEventListener('focusin',show);
    hdr.addEventListener('mouseout',e=>{
      const b=e.target.closest(selector);
      if(b&&!b.contains(e.relatedTarget))hideTip();
    });
    hdr.addEventListener('focusout',hideTip);
    hdr.addEventListener('click',hideTip,true);
    window.addEventListener('blur',hideTip);
    window.addEventListener('resize',hideTip);
    document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
  }
  function inferLabel(el){
    if(!el)return "";
    if(el.closest("#footer-quick-links")&&el.getAttribute("aria-label"))return el.getAttribute("aria-label");
    const id=String(el.id||""),raw=el.getAttribute("data-z-v63-tip")||el.getAttribute("data-tooltip")||el.getAttribute("data-tip")||el.getAttribute("data-label")||el.getAttribute("title")||el.getAttribute("aria-label")||"";
    const href=String(el.getAttribute("href")||el.getAttribute("data-url")||el.getAttribute("onclick")||"").toLowerCase(),html=String(el.innerHTML||"").toLowerCase(),txt=(el.textContent||"").trim();
    if(id==="z-v51-company-btn"||/회사\s*정보/.test(raw))return "회사 정보";
    if(/instagram|인스타/.test(href+" "+raw+" "+id))return "인스타그램";
    if(/mail\.naver|naver.*mail|네이버\s*메일|웹메일/.test(href+" "+raw+" "+id))return "네이버 메일";
    if(txt==="+"||/add|추가/.test(id+" "+raw))return raw.trim()||"바로가기 추가";
    if(!raw){if(/<rect[^>]*rx=/.test(html)&&/<circle/.test(html))return "인스타그램";if(/envelope|mail|polyline[^>]*22,\s*6|m\s*22\s*6/i.test(html))return "네이버 메일";}
    return raw.replace(/\s*1클릭\s*복사/g,"").replace(/\s*\(클릭.*?\)/g,"").trim();
  }
  function killLegacyTips(){
    document.querySelectorAll("body > div, #zalnet-utility-footer span, #zalnet-utility-footer div").forEach(el=>{
      if(!el||/^(?:z-v63-footer-tip|z-v60-zoom-hud|z-v73-foot-zoom|toast-box|z-v51-company-popover|z-v66-wallpaper|z-v50-cmd-backdrop)$/.test(el.id||"")||el.closest("#z-v51-company-popover,#z-v50-cmd-backdrop,#z-v73-foot-zoom,[data-z-v72-preset-pop='1']"))return;
      if(/(?:tooltip|foot-tip|v4-tip|icon-tip)/i.test(String(el.id||"")+" "+String(el.className||""))){el.setAttribute("data-z-v64-kill-tip","1");return;}
      if(el.parentElement===document.body&&el.children.length===0){
        const cs=getComputedStyle(el),r=el.getBoundingClientRect();
        if(cs.position==="fixed"&&r.height>14&&r.height<42&&r.width>24&&r.width<220&&r.bottom>window.innerHeight-95&&/rgb\(\s*(?:0|1[0-9]|2[0-9]|3[0-5]),/.test(cs.backgroundColor))el.setAttribute("data-z-v64-kill-tip","1");
      }
    });
  }
  function bindFooter(){
    const ft=document.getElementById("zalnet-utility-footer");if(!ft)return;
    killLegacyTips();syncFootZoomPill();
    ft.querySelectorAll("span, div").forEach(el=>{
      if(el.closest("button,a,#z-v73-foot-zoom")||el.children.length>0)return;
      const tx=(el.textContent||"").trim();
      if(tx==="|"||tx==="│"||tx==="｜"){el.setAttribute("data-z-v70-fpipe","1");return;}
      if(!tx){const r=el.getBoundingClientRect();if(r.width>0&&r.width<=3&&r.height>=8&&r.height<=26)el.setAttribute("data-z-v70-fdiv","1");}
      if(/AUTO\s*BACKUP/i.test(tx))el.setAttribute("data-z-v69-mono-txt","1");
    });
    ft.querySelectorAll("#z-v51-company-btn, #footer-quick-links a, #footer-quick-links button, .z-v4-icon-link, .z-v4-foot-right a, .z-v4-foot-right button").forEach(el=>{
      if(el.closest("#z-v73-foot-zoom"))return;
      el.setAttribute("data-z-v63-fbtn","1");
      const lbl=inferLabel(el);
      if(lbl){el.setAttribute("data-z-v63-tip",lbl);el.removeAttribute("title");el.removeAttribute("data-tooltip");el.removeAttribute("data-tip");el.removeAttribute("data-title");}
      if(el.dataset.zV75Tip!=="1"){
        el.dataset.zV75Tip="1";
        const show=()=>{
          const pop=document.getElementById("z-v51-company-popover");
          if(el.id==="z-v51-company-btn"&&pop&&getComputedStyle(pop).display!=="none"&&!pop.classList.contains("hidden")){hideTip();return;}
          killLegacyTips();
          const msg=el.getAttribute("data-z-v63-tip")||inferLabel(el);if(!msg)return;
          showButtonTip(el,msg,false);
        };
        el.addEventListener("mouseenter",show);el.addEventListener("focus",show);
        el.addEventListener("mouseleave",hideTip);el.addEventListener("blur",hideTip);el.addEventListener("click",hideTip);
      }
    });
  }

  function tagDashboard(){
    const dv=document.getElementById("dashboard-view"),gr=document.getElementById("apps-grid");if(!dv)return;
    const isList=!!(gr&&(gr.getAttribute("data-z-v4-mode")==="list"||gr.querySelector(".z-v4-list-row,.z-v4-list-head")));
    if(gr)gr.setAttribute("data-z-v75-list-mode",isList?"1":"0");

    const tb=dv.querySelector("[data-desk-toolbar]");
    if(tb){
      tb.querySelectorAll("button").forEach(b=>{
        b.removeAttribute("data-z-v58-dash-icon");b.removeAttribute("data-z-v58-dash-pill");
        if(b.id==="tab-all"||b.id==="tab-running")return;
        const par=b.parentElement;
        if(par&&par.children.length===2&&Array.from(par.children).every(c=>c.tagName==="BUTTON")&&!par.querySelector("#tab-all")){
          par.setAttribute("data-z-v57-view-wrap","1");
          const idx=Array.from(par.children).indexOf(b);
          b.setAttribute("data-z-v70-view-active",((idx===1&&isList)||(idx===0&&!isList))?"1":"0");
          return;
        }
        if(b.closest('[data-z-v57-view-wrap="1"]'))return;
        const tx=(b.textContent||"").replace(/\s+/g," ").trim();
        b.setAttribute(!tx||tx.length<=2?"data-z-v58-dash-icon":"data-z-v58-dash-pill","1");
      });
      addGlow(tb,'#tab-all,#tab-running,[data-z-v58-dash-icon="1"],[data-z-v58-dash-pill="1"]');
    }
    if(gr&&!busy){
      busy=true;
      try{
        if(isList){
          gr.querySelectorAll("div,article,section,ul,li,tr,td,th").forEach(el=>{
            if(el.getAttribute("data-z-v61-app-icon")==="1"||el.getAttribute("data-z-v69-running-badge")==="1"||el.getAttribute("data-z-v59-standby-badge")==="1"||el.getAttribute("data-z-v70-dot")==="1"||el.closest("button"))return;
            if(el.style&&(el.style.background||el.style.backgroundColor||el.style.backgroundImage)){
              el.style.removeProperty("background");el.style.removeProperty("background-color");el.style.removeProperty("background-image");
              el.style.removeProperty("border-left-color");el.style.removeProperty("border-left");
            }
          });
        }
        gr.querySelectorAll("article.app-card,.z-v4-list-row").forEach(it=>{
          it.querySelectorAll("h1,h2,h3,h4,div,span").forEach(el=>{
            if(el.closest("button")||el.classList.contains("z-v62-tmain")||el.classList.contains("z-v62-tdesk")||el.querySelector("div,p,button,svg,img"))return;
            const tx=(el.textContent||"").trim(),m=tx.match(/^([A-Za-z][A-Za-z0-9]{1,20})(Desk)$/i);
            if(!m)return;
            const p=el.parentElement;
            if(p&&/^[A-Za-z][A-Za-z0-9]{1,20}Desk$/i.test((p.textContent||"").trim())&&!p.querySelector("div,p,button,svg,img"))return;
            if(el.getAttribute("data-z-v61-app-title")==="1"&&el.querySelector(".z-v62-tmain")&&el.querySelector(".z-v62-tdesk"))return;
            el.setAttribute("data-z-v61-app-title","1");
            el.innerHTML='<span class="z-v62-tmain">'+m[1]+'</span><span class="z-v62-tdesk">'+m[2]+'</span>';
          });
          it.querySelectorAll("svg,img").forEach(media=>{
            if(media.closest("button"))return;
            const box=media.parentElement;if(!box||box.closest("button")||box.getAttribute("data-z-v61-app-icon")==="1")return;
            const r=box.getBoundingClientRect();if(r.width>=24&&r.width<=64&&Math.abs(r.width-r.height)<=10)box.setAttribute("data-z-v61-app-icon","1");
          });
        });
        gr.querySelectorAll("button").forEach(b=>{
          if(b.hasAttribute("data-open-gh")||b.hasAttribute("data-move-prev")||b.hasAttribute("data-move-next"))return;
          const t=(b.textContent||"").replace(/\s+/g," ").trim().toUpperCase();
          if(t==="OPEN")b.setAttribute("data-z-v59-card-btn","open");
          else if(t==="RESUME")b.setAttribute("data-z-v59-card-btn","resume");
          else if(/^UPDATE\b|업데이트/.test(t))b.setAttribute("data-z-v59-card-btn","update");
          else if(/^(CLOSE|×|✕|X)$/.test(t))b.setAttribute("data-z-v59-card-btn","close");
          else b.setAttribute("data-z-v59-card-btn","icon");
          if(isList&&b.parentElement&&b.parentElement.querySelectorAll("button").length>=2)b.parentElement.setAttribute("data-z-v70-list-actions","1");
        });
        gr.querySelectorAll("[data-z-v69-running-badge]").forEach(e=>e.removeAttribute("data-z-v69-running-badge"));
        gr.querySelectorAll("span,div").forEach(el=>{
          if(el.closest("button"))return;
          const tx=(el.textContent||"").replace(/\s+/g," ").trim();
          if(el.children.length===0&&/^STANDBY$/i.test(tx)){el.setAttribute("data-z-v59-standby-badge","1");return;}
          if(/^(?:[●•]\s*)?RUNNING$/i.test(tx)&&el.offsetWidth>0&&el.offsetWidth<120&&el.offsetHeight<32){
            if(el.parentElement&&el.parentElement.closest('[data-z-v69-running-badge="1"]'))return;
            if(el.parentElement&&/^(?:[●•]\s*)?RUNNING$/i.test((el.parentElement.textContent||"").replace(/\s+/g," ").trim())&&el.parentElement.offsetWidth<130&&el.parentElement.offsetHeight<34)return;
            el.setAttribute("data-z-v69-running-badge","1");
            el.querySelectorAll("span,i,div").forEach(ch=>{
              if(ch.children.length===0&&!(ch.textContent||"").trim()){
                const cr=ch.getBoundingClientRect();if(cr.width>0&&cr.width<=12&&cr.height<=12)ch.setAttribute("data-z-v70-dot","1");
              }
            });
          }
        });
        addGlow(gr,"[data-z-v59-card-btn]");
      }finally{busy=false;}
    }

    dv.querySelectorAll("[data-z-v59-safe-bar]").forEach(e=>e.removeAttribute("data-z-v59-safe-bar"));
    let sb=null;
    dv.querySelectorAll("div,section").forEach(el=>{
      if(el.closest("#apps-grid")||el.querySelector("#apps-grid,#tab-all")||!el.querySelector("button"))return;
      const tx=(el.textContent||"").replace(/\s+/g," ").trim();
      if(/SAFE\s*STORAGE/i.test(tx)&&/OPEN\s*DATA\s*FOLDER/i.test(tx)&&tx.length<380){if(!sb||sb.contains(el))sb=el;}
    });
    if(sb){
      sb.setAttribute("data-z-v59-safe-bar","1");
      let dismissed=false;
      try{dismissed=sessionStorage.getItem(SBK)==="1"||localStorage.getItem(SBK)==="1";}catch(_){}
      if(dismissed)sb.setAttribute("data-z-v75-dismissed","1");
      sb.querySelectorAll("span,div").forEach(el=>{if(el.children.length===0&&/^SAFE\s*STORAGE$/i.test((el.textContent||"").trim()))el.setAttribute("data-z-v59-safe-badge","1");});
      sb.querySelectorAll("button").forEach(b=>{
        const t=(b.textContent||"").replace(/\s+/g," ").trim();
        if(/OPEN\s*DATA\s*FOLDER/i.test(t)){b.setAttribute("data-z-v59-safe-btn","1");b.setAttribute("data-z-v59-safe-primary","1");}
        else if(/백업/.test(t)){b.setAttribute("data-z-v59-safe-btn","1");if(/^백업\s*[·•.]\s*복구$/.test(t)&&b.textContent!=="백업 · 복구")b.textContent="백업 · 복구";}
        else{
          b.setAttribute("data-z-v59-safe-close","1");
          if(b.dataset.zV75Close!=="1"){
            b.dataset.zV75Close="1";
            b.addEventListener("click",()=>{
              sb.setAttribute("data-z-v75-dismissed","1");
              sb.classList.add("hidden");
              try{sessionStorage.setItem(SBK,"1");localStorage.setItem(SBK,"1");}catch(_){}
            });
          }
        }
      });
      addGlow(sb,'[data-z-v59-safe-btn="1"]');
    }
  }

  function glassifyPanel(panel){
    if(!panel||panel.dataset.zV75GlassDone==="1")return;
    panel.dataset.zV75GlassDone="1";
    const pr=panel.getBoundingClientRect();
    panel.querySelectorAll("div,section,header,footer,aside,nav,ul").forEach(el=>{
      if(el.closest("button")||el.tagName==="BUTTON")return;
      const r=el.getBoundingClientRect();if(r.width<30||r.height<18)return;
      const cs=getComputedStyle(el),bg=cs.backgroundColor||"",hasBg=bg&&bg!=="rgba(0, 0, 0, 0)"&&bg!=="transparent",hasBd=parseFloat(cs.borderTopWidth)>0||parseFloat(cs.borderLeftWidth)>0;
      const isBar=(r.width>=pr.width*0.88&&(el.tagName==="HEADER"||el.tagName==="FOOTER"||r.height<64||r.height>pr.height*0.72));
      if(isBar){el.setAttribute("data-z-v66-clear-wrap","1");el.removeAttribute("data-z-v66-glass-box");}
      else if(hasBg&&hasBd&&r.width>=140){el.setAttribute("data-z-v66-glass-box","1");el.removeAttribute("data-z-v66-clear-wrap");}
      else if(hasBg){el.setAttribute("data-z-v66-clear-wrap","1");}
    });
  }
  function polishExitOrGenericModal(card){
    if(!card||card.dataset.zV75Polished==="1")return;
    card.dataset.zV75Polished="1";
    card.querySelectorAll("p, span, div, small, strong, b, h1, h2, h3").forEach(el=>{
      if(el.closest("button"))return;
      if(el.children.length===0&&!(el.textContent||"").trim()){
        const r=el.getBoundingClientRect(),bg=getComputedStyle(el).backgroundColor||"";
        if(r.width>=6&&r.width<=18&&r.height>=6&&r.height<=18&&bg&&bg!=="rgba(0, 0, 0, 0)"&&bg!=="transparent")el.setAttribute("data-z-v74-dot","1");
        return;
      }
      if(el.style&&el.style.color)el.style.removeProperty("color");
      if(el.style&&el.style.opacity)el.style.removeProperty("opacity");
    });
    card.querySelectorAll("button").forEach(b=>{
      const tx=(b.textContent||"").replace(/\s+/g," ").trim();
      if(/완전\s*종료|종료하기/.test(tx))b.setAttribute("data-z-v69-solid","1");
    });
  }
  function fixModals(){
    const pop=document.getElementById("z-v51-company-popover");
    if(pop&&!pop.classList.contains("hidden")&&getComputedStyle(pop).display!=="none"){
      hideTip();glassifyPanel(pop);
      pop.querySelectorAll("button").forEach(b=>{if(/^복사$/.test((b.textContent||"").trim()))b.setAttribute("data-z-v69-copy","1");});
    }
    const cmd=document.getElementById("z-v50-cmd-backdrop");
    if(cmd&&!cmd.classList.contains("hidden")&&getComputedStyle(cmd).display!=="none"){
      cmd.setAttribute("data-z-v61-modal-backdrop","1");
      const box=Array.from(cmd.children).find(c=>c.tagName==="DIV");
      if(box){
        glassifyPanel(box);
        const inp=box.querySelector("input");
        if(inp){
          inp.setAttribute("data-z-v72-cmd-input","1");
          if(inp.parentElement){
            inp.parentElement.setAttribute("data-z-v72-cmd-hdr","1");
            const cls=Array.from(inp.parentElement.querySelectorAll("button")).find(b=>/닫기|×|✕/.test(b.textContent||""));
            if(cls)cls.setAttribute("data-z-v72-cmd-close","1");
          }
        }
        box.querySelectorAll("button").forEach(b=>{
          if(b.getAttribute("data-z-v72-cmd-close")==="1")return;
          if(b.offsetWidth>200&&b.offsetHeight>=32)b.setAttribute("data-z-v71-row","1");
        });
      }
    }
    document.querySelectorAll("body > div, #top-header div, main > div").forEach(el=>{
      if(!el||el.classList.contains("hidden")||/^(?:z-v50-cmd-backdrop|z-v50-split-bar|z-v50-split-divider|z-v50-split-placeholder|z-v50-excel-drop-overlay|z-v51-company-popover|z-v60-zoom-hud|z-v63-footer-tip|z-v66-wallpaper|z-v73-foot-zoom|toast-box|top-header|dashboard-view|settings-view|workspaces-container|zalnet-utility-footer)$/.test(el.id||""))return;
      const cs=getComputedStyle(el);if(cs.display==="none"||(cs.position!=="fixed"&&cs.position!=="absolute"))return;
      const r=el.getBoundingClientRect();if(r.width<160||r.height<80)return;
      const tx=(el.textContent||"").slice(0,220);
      if(r.width>=window.innerWidth*0.85&&r.height>=window.innerHeight*0.85){
        el.setAttribute("data-z-v61-modal-backdrop","1");
        const card=Array.from(el.children).find(c=>c.tagName==="DIV"&&!c.classList.contains("hidden"));
        if(card){
          card.setAttribute("data-z-v61-modal-card","1");
          if(/setting|option|설정|환경|백업|저장|테마|단축키/i.test(String(el.id||"")+" "+String(card.id||"")+" "+tx)&&!/종료\s*확인/.test(tx))card.setAttribute("data-z-v63-settings-panel","1");
          glassifyPanel(card);
          polishExitOrGenericModal(card);
        }
      }else if(/워크스페이스\s*프리셋|원클릭\s*세트|preset/i.test(String(el.id||"")+" "+tx)&&r.width<=520){
        el.setAttribute("data-z-v72-preset-pop","1");
        glassifyPanel(el);
        el.querySelectorAll("div").forEach(d=>{if(d!==el&&!d.closest("button"))d.setAttribute("data-z-v66-clear-wrap","1");});
        el.querySelectorAll("button").forEach(b=>{
          if(b.offsetWidth>160&&!/저장/.test(b.textContent||""))b.setAttribute("data-z-v71-row","1");
          if(/^저장$/.test((b.textContent||"").trim()))b.setAttribute("data-z-v69-solid","1");
        });
      }
    });

  }



  function runAll(){ensureOptics();syncBars();unifyHeader();tagDashboard();bindFooter();fixModals();bindAll();}

  function boot(){
    if(!window.__zV75P){
      window.__zV75P=true;
      bindHeaderTips();
      const whHost=e=>{if(prefState.page)return;if(!(e.ctrlKey||e.metaKey))return;const id=isSp()?spIdAt(e.clientX):actId();if(id)onWh(e,id);};
      const kdHost=e=>{if(prefState.page)return;if(!(e.ctrlKey||e.metaKey)||e.altKey)return;const id=isSp()?spIdAt(window.innerWidth*0.25):actId();if(id)onKd(e,id);};
      window.addEventListener("wheel",whHost,{passive:false,capture:true});
      window.addEventListener("keydown",kdHost,true);
      document.addEventListener("change",e=>{if(e.target&&e.target.id==="z-v51-split-zoom"){Object.keys(memSZ).forEach(k=>delete memSZ[k]);sv(SZK,memSZ);}},true);
      window.addEventListener("mouseup",()=>{if(isSp())setTimeout(apAllSp,30);});
      window.addEventListener("resize",()=>{syncBars();if(isSp())setTimeout(apAllSp,40);else setTimeout(bindAll,40);});
    }
    let frameRequest=0;runAll();
    ["renderDashboard","renderAppCardsDOM","setFilter","renderUtilityFooter","showDashboard","updateHeaderViewControls","renderQuickTabs","openOrSwitchApp","refreshAppUpdateReadyBanner","refreshSharedExcelBanner"].forEach(fn=>{
      const o=window[fn];
      if(typeof o==="function"&&!o.__zV75W){
        const w=function(){const r=o.apply(this,arguments);scheduleRefresh();return r;};
        w.__zV75W=true;window[fn]=w;
      }
    });
    if(typeof MutationObserver!=="undefined"){
    const ob=(el,opt,cb)=>{if(!el)return;let timer;new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(cb,35)}).observe(el,opt)};
      const gr=document.getElementById("apps-grid");
      if(gr)new MutationObserver(()=>{if(busy)return;clearTimeout(deb);deb=setTimeout(()=>{tagDashboard();},45);}).observe(gr,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["data-z-v4-mode"]});
      ob(document.getElementById("top-header"),{childList:true,subtree:true},unifyHeader);
      ob(document.getElementById("zalnet-utility-footer"),{childList:true,subtree:true},bindFooter);
      ob(document.getElementById("workspaces-container"),{childList:true,attributes:true,attributeFilter:["class"]},()=>{bindAll();syncBars();});
      ob(document.body,{childList:true,attributes:true,attributeFilter:["class"]},()=>{killLegacyTips();fixModals();bindAll();});
    }
    // Frame load, view, header and footer changes replace the idle full-page sweep.
    
    function scheduleRefresh(){
      if(frameRequest)return;
      frameRequest=requestAnimationFrame(()=>{frameRequest=0;runAll()});
    }
    window.addEventListener('load',scheduleRefresh,{once:true});
    window.addEventListener('pageshow',scheduleRefresh);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleRefresh()});
    const bars=new ResizeObserver(()=>{syncBars();bindAll()});
    for(const id of ['top-header','zalnet-utility-footer','workspaces-container']){
      const el=document.getElementById(id);if(el)bars.observe(el);
    }



    window.ZalnetZoom={get:getZ,set:setZ,step:stZ,reset:id=>setZ(id||actId(),DZ),setSplit:setSp,resetSplit:rstSp};
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
