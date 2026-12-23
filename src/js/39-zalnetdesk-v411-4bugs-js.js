
(function(){
  const SUN_SVG="<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/></svg>";
  const MOON_SVG="<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z\"/></svg>";
  const COPY_SVG="<svg width=\"12\" height=\"12\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"9\" y=\"9\" width=\"13\" height=\"13\" rx=\"2\"/><path d=\"M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1\"/></svg>";

  function isLauncherDark(){
    if(typeof isDarkThemeActive==="function")return Boolean(isDarkThemeActive());
    return document.documentElement.classList.contains("theme-dark");
  }
  function syncThemeButtonIcon(){
    const dark=isLauncherDark();
    const btn=document.querySelector("header button[data-z-v87-role=\"theme\"], #btn-theme-toggle, header button[onclick*=\"toggleTheme\"], header button[onclick*=\"Theme\"]");
    if(!btn)return;
    const nextState=dark?"dark":"light";
    const tip=dark?"라이트 모드로 전환":"다크 모드로 전환";
    btn.dataset.zTipTitle=tip;
    btn.setAttribute("aria-label",tip);
    if(!btn.hasAttribute("data-z-v87-role"))btn.title=tip;
    if(btn.dataset.zV411ThemeIcon!==nextState||!btn.querySelector("svg")){
      btn.dataset.zV411ThemeIcon=nextState;
      btn.innerHTML=dark?SUN_SVG:MOON_SVG;
    }
  }
  window.syncThemeButtonIcon=syncThemeButtonIcon;
  function copyCompanyTextV411(label,val,focusEl){
    const text=String(val||"").trim();
    if(!text){
      if(focusEl&&typeof focusEl.focus==="function")focusEl.focus();
      if(typeof showToast==="function")showToast(`${label||"항목"}의 복사할 내용이 비어 있습니다. 먼저 내용을 입력해 주세요.`);
      return;
    }
    const done=()=>{if(typeof showToast==="function")showToast(`📋 ${label||"회사 정보"} 복사됨: ${text}`);};
    const fallback=()=>{
      const ta=document.createElement("textarea");
      ta.value=text;
      ta.setAttribute("readonly","");
      ta.style.cssText="position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none;";
      document.body.appendChild(ta);
      ta.focus({preventScroll:true});
      ta.select();
      ta.setSelectionRange(0,text.length);
      let ok=false;
      try{ok=document.execCommand("copy");}catch(_){}
      ta.remove();
      if(ok)done();
      else if(typeof showToast==="function")showToast("클립보드 복사에 실패했습니다. 텍스트를 직접 복사해 주세요.","error");
    };
    if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function"&&window.isSecureContext){
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    }else{
      fallback();
    }
  }
  window.copyCompanyTextV411=copyCompanyTextV411;
  function enhanceCompanyEditorRows(){
    ["#settings-company-editor > div"].forEach(sel=>{
      document.querySelectorAll(sel).forEach(row=>{
        const valInp=row.querySelector(".ci-value");
        const lblInp=row.querySelector(".ci-label");
        if(valInp){
          valInp.placeholder="내용 입력 (우측 복사 버튼 클릭)";
          if(!valInp.dataset.zDblCopyBound){
            valInp.dataset.zDblCopyBound="1";
            valInp.addEventListener("dblclick",()=>{
              if(String(valInp.value||"").trim())copyCompanyTextV411(lblInp?.value||"회사 정보",valInp.value,valInp);
            });
          }
        }
        if(!row.querySelector(".z-ci-copy-btn")){
          const delBtn=row.querySelector("button:last-of-type");
          const copyBtn=document.createElement("button");
          copyBtn.type="button";
          copyBtn.className="z-ci-copy-btn";
          copyBtn.title="현재 입력된 내용 즉시 복사";
          copyBtn.innerHTML=COPY_SVG+"<span>복사</span>";
          copyBtn.onclick=()=>copyCompanyTextV411(lblInp?.value||"회사 정보",valInp?.value||"",valInp);
          if(delBtn)row.insertBefore(copyBtn,delBtn);
          else row.appendChild(copyBtn);
        }
      });
    });
    document.querySelectorAll("#settings-company-copy-chips .z-set-info-chip").forEach(chip=>{
      if(chip.dataset.zV411CopyBound==="1")return;
      chip.dataset.zV411CopyBound="1";
      const kEl=chip.querySelector(".k");
      const vEl=chip.querySelector("span:last-child");
      const label=kEl?kEl.textContent.trim():"회사 정보";
      const val=vEl?vEl.textContent.trim():"";
      chip.onclick=()=>copyCompanyTextV411(label,val);
    });

  }
  ["applyTheme","toggleTheme","cycleTheme","loadSettingsSync"].forEach(fnName=>{
    const orig=window[fnName];
    if(typeof orig==="function"&&!orig.__zV411ThemeWrapped){
      const w=function(){const r=orig.apply(this,arguments);setTimeout(syncThemeButtonIcon,20);return r;};
      w.__zV411ThemeWrapped=true;
      window[fnName]=w;
    }
  });
  ["renderSettingsDockManager","addSettingsCompanyRow"].forEach(fnName=>{
    const orig=window[fnName];
    if(typeof orig==="function"&&!orig.__zV411CopyWrapped){
      const w=function(){const r=orig.apply(this,arguments);enhanceCompanyEditorRows();return r;};
      w.__zV411CopyWrapped=true;
      window[fnName]=w;
    }
  });
  if(typeof MutationObserver!=="undefined"){
    new MutationObserver(()=>setTimeout(syncThemeButtonIcon,25)).observe(document.documentElement,{attributes:true,attributeFilter:["class","data-theme"]});
  }
  const bootV411=()=>{
    syncThemeButtonIcon();

    setTimeout(syncThemeButtonIcon,350);
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>setTimeout(bootV411,180));
  else setTimeout(bootV411,180);
})();
