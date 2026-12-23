
(function(){

  function updateTabsScrollUI(){
    const nav=document.getElementById("quick-tabs");
    if(!nav)return;
    nav.classList.remove("max-w-[52vw]");
    Array.from(nav.children).forEach(el=>{
      el.style.width="";
      el.style.minWidth="";
      el.style.maxWidth="";
      el.classList.remove("w-[132px]","w-[120px]","w-[110px]");
    });
    const leftBtn=document.getElementById("z-tabs-left");
    const rightBtn=document.getElementById("z-tabs-right");
    const hasOverflow=nav.scrollWidth>nav.clientWidth+4;
    if(leftBtn)leftBtn.classList.toggle("is-visible",hasOverflow&&nav.scrollLeft>2);
    if(rightBtn)rightBtn.classList.toggle("is-visible",hasOverflow&&(nav.scrollLeft+nav.clientWidth<nav.scrollWidth-2));
  }
  function setupTopTabsShell(){
    const nav=document.getElementById("quick-tabs");
    if(!nav||nav.dataset.zTabsShellReady==="1")return;
    nav.dataset.zTabsShellReady="1";
    const hdr=document.getElementById("top-header");
    if(hdr){
      hdr.querySelectorAll("span").forEach(sp=>{
        if(/DESK APP SUITE|WORK APP SUITE/i.test(sp.textContent||""))sp.classList.add("z-header-suite-label");
      });
    }
    const shell=document.createElement("div");
    shell.className="z-tabs-shell";
    const leftBtn=document.createElement("button");
    leftBtn.type="button";leftBtn.id="z-tabs-left";leftBtn.className="z-tabs-nav-btn";leftBtn.title="이전 탭 보기";leftBtn.textContent="‹";
    const rightBtn=document.createElement("button");
    rightBtn.type="button";rightBtn.id="z-tabs-right";rightBtn.className="z-tabs-nav-btn";rightBtn.title="다음 탭 보기";rightBtn.textContent="›";
    leftBtn.onclick=()=>{nav.scrollLeft-=180;setTimeout(updateTabsScrollUI,180);};
    rightBtn.onclick=()=>{nav.scrollLeft+=180;setTimeout(updateTabsScrollUI,180);};
    nav.parentNode.insertBefore(shell,nav);
    shell.appendChild(leftBtn);
    shell.appendChild(nav);
    shell.appendChild(rightBtn);
    nav.addEventListener("scroll",updateTabsScrollUI,{passive:true});
    nav.addEventListener("wheel",(e)=>{
      if(nav.scrollWidth>nav.clientWidth+4&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){
        e.preventDefault();
        nav.scrollLeft+=e.deltaY;
        updateTabsScrollUI();
      }
    },{passive:false});
    window.addEventListener("resize",()=>setTimeout(updateTabsScrollUI,60));
    updateTabsScrollUI();
  }

  const origRenderTabs=window.renderQuickTabs;
  if(typeof origRenderTabs==="function"){
    window.renderQuickTabs=function(){
      const r=origRenderTabs.apply(this,arguments);
      setupTopTabsShell();
      updateTabsScrollUI();
      const nav=document.getElementById("quick-tabs");
      const activeTab=nav&&nav.querySelector("[data-active=\"1\"], .btn-solid, .is-active");
      if(activeTab&&activeTab.scrollIntoView)try{activeTab.scrollIntoView({behavior:"smooth",inline:"nearest",block:"nearest"});}catch(_){}
      return r;
    };
  }


  const bootV407=()=>{

    setupTopTabsShell();
    updateTabsScrollUI();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(bootV407,180));
  else setTimeout(bootV407,180);
})();
