
(function(){

  function syncHeaderDeskAccent(){
    const hasRunning=typeof runningAppIds!=="undefined"&&runningAppIds&&runningAppIds.size>0;
    const isDark=typeof isDarkThemeActive==="function"?isDarkThemeActive():document.documentElement.classList.contains("theme-dark");
    let accent=isDark?"#60a5fa":"#2563eb";
    if(typeof activeViewId!=="undefined"&&activeViewId&&activeViewId!=="dashboard"&&activeViewId!=="settings"&&typeof appsList!=="undefined"&&typeof getAppPalette==="function"){
      const curApp=appsList.find(a=>a.id===activeViewId);
      if(curApp){
        const pal=getAppPalette(curApp);
        if(pal)accent=isDark?(pal.darkText||pal.swatch):(pal.lightText||pal.swatch);
      }
    }else if(hasRunning&&typeof openTabOrder!=="undefined"&&Array.isArray(openTabOrder)&&openTabOrder.length>0&&typeof appsList!=="undefined"&&typeof getAppPalette==="function"){
      const lastId=openTabOrder[openTabOrder.length-1];
      const runApp=appsList.find(a=>a.id===lastId);
      if(runApp){
        const pal=getAppPalette(runApp);
        if(pal)accent=isDark?(pal.darkText||pal.swatch):(pal.lightText||pal.swatch);
      }
    }
    document.body.classList.toggle("z-launcher-active",Boolean(hasRunning));
    document.documentElement.style.setProperty("--z-header-desk-accent",accent);
  }
  window.syncHeaderDeskAccent=syncHeaderDeskAccent;

  ["renderQuickTabs","renderDashboard","showDashboard","applyTheme","closeRunningApp"].forEach(fnName=>{
    const orig=window[fnName];
    if(typeof orig==="function"&&!orig.__zV408Wrapped){
      const w=function(){const r=orig.apply(this,arguments);syncHeaderDeskAccent();return r;};
      w.__zV408Wrapped=true;
      window[fnName]=w;
    }
  });
  const origOpenApp=window.openOrSwitchApp;
  if(typeof origOpenApp==="function"&&!origOpenApp.__zV408Wrapped){
    const w=async function(){const r=await origOpenApp.apply(this,arguments);syncHeaderDeskAccent();return r;};
    w.__zV408Wrapped=true;
    window.openOrSwitchApp=w;
  }
  const bootV408=()=>{

    syncHeaderDeskAccent();
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(bootV408,240));
  else setTimeout(bootV408,240);
})();
