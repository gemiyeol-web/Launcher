
(function(){
  const ARTCRAFT_ICONS={"beurer": "<svg viewBox=\"0 0 44 44\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"44\" height=\"44\" rx=\"7\" fill=\"#EA580C\"/><rect x=\"1.5\" y=\"1.5\" width=\"41\" height=\"41\" rx=\"5.5\" stroke=\"#FFFFFF\" stroke-opacity=\"0.22\"/><rect x=\"7\" y=\"8\" width=\"30\" height=\"28\" rx=\"4\" fill=\"#FFF7ED\" stroke=\"#18181B\" stroke-width=\"1.6\"/><circle cx=\"22\" cy=\"21\" r=\"7.5\" fill=\"#FDBA74\" stroke=\"#18181B\" stroke-width=\"1.5\"/><circle cx=\"22\" cy=\"21\" r=\"3\" fill=\"#EA580C\" stroke=\"#18181B\" stroke-width=\"1.4\"/><path d=\"M22 10.5V12.5M22 29.5V31.5M11.5 21H13.5M30.5 21H32.5M14.6 13.6L16 15M28 27L29.4 28.4M29.4 13.6L28 15M16 27L14.6 28.4\" stroke=\"#18181B\" stroke-width=\"1.5\" stroke-linecap=\"round\"/><rect x=\"13\" y=\"32.5\" width=\"18\" height=\"2.2\" rx=\"1.1\" fill=\"#18181B\" fill-opacity=\"0.75\"/></svg>", "coupang": "<svg viewBox=\"0 0 44 44\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"44\" height=\"44\" rx=\"7\" fill=\"#0284C7\"/><rect x=\"1.5\" y=\"1.5\" width=\"41\" height=\"41\" rx=\"5.5\" stroke=\"#FFFFFF\" stroke-opacity=\"0.22\"/><path d=\"M22 8L35 14.5V29.5L22 36L9 29.5V14.5L22 8Z\" fill=\"#F0F9FF\" stroke=\"#18181B\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><path d=\"M22 8L35 14.5L22 21L9 14.5L22 8Z\" fill=\"#BAE6FD\" stroke=\"#18181B\" stroke-width=\"1.5\" stroke-linejoin=\"round\"/><path d=\"M22 21V36\" stroke=\"#18181B\" stroke-width=\"1.6\"/><path d=\"M15.5 11.2L28.5 17.7\" stroke=\"#0284C7\" stroke-width=\"2.2\" stroke-linecap=\"round\"/><path d=\"M26 27.5L31.5 24.8M26 30.8L30 28.8\" stroke=\"#18181B\" stroke-width=\"1.5\" stroke-linecap=\"round\"/></svg>", "ad": "<svg viewBox=\"0 0 44 44\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"44\" height=\"44\" rx=\"7\" fill=\"#7C3AED\"/><rect x=\"1.5\" y=\"1.5\" width=\"41\" height=\"41\" rx=\"5.5\" stroke=\"#FFFFFF\" stroke-opacity=\"0.22\"/><rect x=\"7\" y=\"8\" width=\"30\" height=\"28\" rx=\"4\" fill=\"#F5F3FF\" stroke=\"#18181B\" stroke-width=\"1.6\"/><circle cx=\"17.5\" cy=\"19.5\" r=\"6.5\" fill=\"#DDD6FE\" stroke=\"#18181B\" stroke-width=\"1.5\"/><circle cx=\"17.5\" cy=\"19.5\" r=\"2.6\" fill=\"#7C3AED\" stroke=\"#18181B\" stroke-width=\"1.3\"/><path d=\"M26 27V18M30.5 27V13.5M12 31.5H32\" stroke=\"#18181B\" stroke-width=\"1.8\" stroke-linecap=\"round\"/><path d=\"M25.5 14L31 11.5L31.5 17\" stroke=\"#7C3AED\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>", "margin": "<svg viewBox=\"0 0 44 44\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"44\" height=\"44\" rx=\"7\" fill=\"#15803D\"/><rect x=\"1.5\" y=\"1.5\" width=\"41\" height=\"41\" rx=\"5.5\" stroke=\"#FFFFFF\" stroke-opacity=\"0.22\"/><rect x=\"8\" y=\"7\" width=\"28\" height=\"30\" rx=\"3.5\" fill=\"#F0FDF4\" stroke=\"#18181B\" stroke-width=\"1.6\"/><rect x=\"11.5\" y=\"10.5\" width=\"21\" height=\"6.5\" rx=\"1.5\" fill=\"#86EFAC\" stroke=\"#18181B\" stroke-width=\"1.4\"/><path d=\"M11.5 21H32.5M11.5 26.5H32.5M11.5 32H32.5M18.5 21V32M25.5 21V32\" stroke=\"#18181B\" stroke-width=\"1.4\"/><rect x=\"25.5\" y=\"26.5\" width=\"7\" height=\"5.5\" fill=\"#16A34A\"/><circle cx=\"29\" cy=\"13.8\" r=\"1.4\" fill=\"#18181B\"/></svg>", "qna": "<svg viewBox=\"0 0 44 44\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"44\" height=\"44\" rx=\"7\" fill=\"#D97706\"/><rect x=\"1.5\" y=\"1.5\" width=\"41\" height=\"41\" rx=\"5.5\" stroke=\"#FFFFFF\" stroke-opacity=\"0.22\"/><path d=\"M8 10.5C8 9.1 9.1 8 10.5 8H33.5C34.9 8 36 9.1 36 10.5V26.5C36 27.9 34.9 29 33.5 29H19L11.5 35.5V29H10.5C9.1 29 8 27.9 8 26.5V10.5Z\" fill=\"#FFFBEB\" stroke=\"#18181B\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><path d=\"M14 15.5H30M14 20.5H24\" stroke=\"#18181B\" stroke-width=\"1.8\" stroke-linecap=\"round\"/><circle cx=\"29.5\" cy=\"22\" r=\"4\" fill=\"#FDE68A\" stroke=\"#18181B\" stroke-width=\"1.4\"/><path d=\"M27.8 22L29.1 23.3L31.4 20.8\" stroke=\"#18181B\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>", "balju": "<svg viewBox=\"0 0 44 44\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"44\" height=\"44\" rx=\"7\" fill=\"#0F766E\"/><rect x=\"1.5\" y=\"1.5\" width=\"41\" height=\"41\" rx=\"5.5\" stroke=\"#FFFFFF\" stroke-opacity=\"0.22\"/><rect x=\"9\" y=\"9\" width=\"26\" height=\"28\" rx=\"3.5\" fill=\"#F0FDFA\" stroke=\"#18181B\" stroke-width=\"1.6\"/><rect x=\"15.5\" y=\"6.5\" width=\"13\" height=\"5\" rx=\"2\" fill=\"#5EEAD4\" stroke=\"#18181B\" stroke-width=\"1.5\"/><path d=\"M14 18.5L16 20.5L19.5 16.5M22.5 18.5H30\" stroke=\"#18181B\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14 25.5L16 27.5L19.5 23.5M22.5 25.5H30\" stroke=\"#18181B\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M14 31.5H26\" stroke=\"#0F766E\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>", "report": "<svg viewBox=\"0 0 44 44\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"44\" height=\"44\" rx=\"7\" fill=\"#4338CA\"/><rect x=\"1.5\" y=\"1.5\" width=\"41\" height=\"41\" rx=\"5.5\" stroke=\"#FFFFFF\" stroke-opacity=\"0.22\"/><rect x=\"7\" y=\"8\" width=\"30\" height=\"21\" rx=\"3\" fill=\"#EEF2FF\" stroke=\"#18181B\" stroke-width=\"1.6\"/><rect x=\"11.5\" y=\"19\" width=\"4.2\" height=\"6.5\" rx=\"0.8\" fill=\"#A5B4FC\" stroke=\"#18181B\" stroke-width=\"1.2\"/><rect x=\"18.2\" y=\"15.5\" width=\"4.2\" height=\"10\" rx=\"0.8\" fill=\"#818CF8\" stroke=\"#18181B\" stroke-width=\"1.2\"/><rect x=\"24.9\" y=\"12\" width=\"4.2\" height=\"13.5\" rx=\"0.8\" fill=\"#4F46E5\" stroke=\"#18181B\" stroke-width=\"1.2\"/><path d=\"M22 29V35.5M15.5 35.5H28.5\" stroke=\"#FFFFFF\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg>", "folder": "<svg viewBox=\"0 0 44 44\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"44\" height=\"44\" rx=\"7\" fill=\"#BE123C\"/><rect x=\"1.5\" y=\"1.5\" width=\"41\" height=\"41\" rx=\"5.5\" stroke=\"#FFFFFF\" stroke-opacity=\"0.22\"/><path d=\"M7.5 13C7.5 11.3 8.8 10 10.5 10H18.5L21.5 13.5H33.5C35.2 13.5 36.5 14.8 36.5 16.5V32.5C36.5 34.2 35.2 35.5 33.5 35.5H10.5C8.8 35.5 7.5 34.2 7.5 32.5V13Z\" fill=\"#FFF1F2\" stroke=\"#18181B\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/><rect x=\"12\" y=\"18\" width=\"20\" height=\"12.5\" rx=\"2\" fill=\"#FECDD3\" stroke=\"#18181B\" stroke-width=\"1.4\"/><path d=\"M15.5 22.5H28.5M15.5 26.5H24.5\" stroke=\"#18181B\" stroke-width=\"1.6\" stroke-linecap=\"round\"/></svg>", "custom": "<svg viewBox=\"0 0 44 44\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><rect width=\"44\" height=\"44\" rx=\"7\" fill=\"#334155\"/><rect x=\"1.5\" y=\"1.5\" width=\"41\" height=\"41\" rx=\"5.5\" stroke=\"#FFFFFF\" stroke-opacity=\"0.22\"/><rect x=\"9\" y=\"9\" width=\"26\" height=\"26\" rx=\"4\" fill=\"#F8FAFC\" stroke=\"#18181B\" stroke-width=\"1.6\"/><path d=\"M16 17H28M16 22H28M16 27H23\" stroke=\"#18181B\" stroke-width=\"1.8\" stroke-linecap=\"round\"/></svg>"};
  const LINK_ICONS={"groupware": "<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M9 4v16M14 9h4M14 13h4M6 9h.01M6 13h.01\"/></svg>", "coupang": "<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z\"/><path d=\"M3.3 7L12 12l8.7-5M12 22V12\"/></svg>", "smartstore": "<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 19V5l14 14V5\"/></svg>", "gmarket": "<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z\"/><path d=\"M3 6h18M16 10a4 4 0 0 1-8 0\"/></svg>", "instagram": "<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"2.5\" y=\"2.5\" width=\"19\" height=\"19\" rx=\"5.5\" ry=\"5.5\"/><circle cx=\"12\" cy=\"12\" r=\"4.2\"/><circle cx=\"17.5\" cy=\"6.5\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/></svg>", "navermail": "<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.95\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"2\" y=\"4.5\" width=\"20\" height=\"15\" rx=\"2.8\"/><path d=\"M3 6.8l9 6.2 9-6.2\"/><path d=\"M8.5 16.5v-4.2l7 4.2v-4.2\" stroke-width=\"1.75\"/></svg>", "github": "<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22\"/></svg>", "sabangnet": "<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/></svg>", "defaultLink": "<svg width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 4H5.5A2.5 2.5 0 0 0 3 6.5v12A2.5 2.5 0 0 0 5.5 21h12a2.5 2.5 0 0 0 2.5-2.5V14\"/><path d=\"M14 4h6v6\"/><path d=\"M20 4L11 13\"/><circle cx=\"7.5\" cy=\"16.5\" r=\"1.5\" fill=\"currentColor\" stroke=\"none\"/></svg>"};
  const DEFAULT_V4_LINKS=[
    {label:"그룹웨어",url:"http://intra.venta.co.kr/Main",primary:true},
    {label:"쿠팡 서플라이",url:"https://supplier.coupang.com",primary:false},
    {label:"스마트스토어",url:"https://sell.smartstore.naver.com",primary:false},
    {label:"지마켓 판매자",url:"https://www.esmplus.com",primary:false}
  ];
  const DEFAULT_V4_COMPANY=[
    {label:"사업자번호",value:""},
    {label:"연락처",value:""},
    {label:"회사 주소",value:""},
    {label:"서비스센터",value:""}
  ];
  let lastCheckedAt=Date.now();
  if(typeof SVG_ICONS==="object"&&SVG_ICONS){void 0;}
  const isMailLink = item => !!item && /^https?:\/\/mail\.naver\.com(?:[/?#]|$)/i.test(String(item.url).trim());
  function ensureV4Settings(){
    if(typeof launcherSettings==="undefined"||!launcherSettings)return;
    if(!Array.isArray(launcherSettings.companyInfo)||launcherSettings.companyInfo.length===0){
      launcherSettings.companyInfo=DEFAULT_V4_COMPANY.map(x=>({...x}));
    }
    const ql=launcherSettings.quickLinks;
    const isLegacyDefault=Array.isArray(ql)&&ql.length===3&&ql[0]&&ql[0].label==="GITHUB REPO"&&ql[1]&&ql[1].label==="COUPANG WING";
    if(!Array.isArray(ql)||(isLegacyDefault&&!launcherSettings.dockLinksVersion)){
      launcherSettings.quickLinks=DEFAULT_V4_LINKS.map(x=>({...x}));
    }
    const links=launcherSettings.quickLinks;
    const mail=links.find(isMailLink);
    if(mail){
      if(!String(mail.label||'').trim())mail.label='네이버 메일';
    }else if(launcherSettings.hideNaverMail!==true){
      links.push({label:"네이버 메일",url:"https://mail.naver.com",primary:false});
    }
    if(launcherSettings.dockLinksVersion!==2){
      if(!launcherSettings._v407InstaAdded&&!links.some(x=>x && /insta|인스타/i.test(x.url+" "+x.label)))
        links.push({label:"인스타그램",url:"https://www.instagram.com",primary:false});
      launcherSettings.dockLinksVersion=2;
    }
  }
  function pickLinkMeta(item){
    if(isMailLink(item))return {icon:LINK_ICONS.navermail,accent:"#03a64a"};
    const s=(String(item&&item.label||"")+" "+String(item&&item.url||"")).toLowerCase();
    if(/intra|venta|그룹웨어/.test(s))return {icon:LINK_ICONS.groupware,accent:"#2563eb"};
    if(/coupang|쿠팡/.test(s))return {icon:LINK_ICONS.coupang,accent:"#e11d48"};
    if(/mail\.naver\.com|네이버\s*메일|naver\s*mail/.test(s))return {icon:LINK_ICONS.navermail,accent:"#03a64a"};
    if(/insta|인스타/.test(s))return {icon:LINK_ICONS.instagram,accent:"#e1306c"};
    if(/smartstore|스마트스토어/.test(s))return {icon:LINK_ICONS.smartstore,accent:"#03c75a"};
    if(/esmplus|gmarket|지마켓/.test(s))return {icon:LINK_ICONS.gmarket,accent:"#059669"};
    if(/github/.test(s))return {icon:LINK_ICONS.github,accent:"#6366f1"};
    if(/sabang|사방넷/.test(s))return {icon:LINK_ICONS.sabangnet,accent:"#0284c7"};
    return {icon:LINK_ICONS.defaultLink,accent:"#6366f1"};
  }
  function formatCheckedAgo(){
    const result=window.__deskSync;
    if(!result)return (navigator.onLine?'CHECK FOR UPDATES':'OFFLINE')+' · USING ZALNETDESK AND GITHUB';
    if(result.ok<result.total)return 'CHECKED '+result.ok+' / '+result.total+' · USING ZALNETDESK AND GITHUB';
    lastCheckedAt=result.time;
    const mins=Math.max(0,Math.floor((Date.now()-lastCheckedAt)/60000));
    return "CHECKED "+(mins===0?"JUST NOW":(mins+" MIN AGO"))+" · USING ZALNETDESK AND GITHUB";
  }
  function copyCompanyValue(label,val){
    const text=String(val||"").trim();
    if(!text){window.openUtilityDockModal("company");return;}
    const done=()=>{if(typeof showToast==="function")showToast(`${label} 복사됨: ${text}`);};
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(done).catch(()=>{
        const ta=document.createElement("textarea");ta.value=text;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");}catch(_){}ta.remove();done();
      });
    }else{
      const ta=document.createElement("textarea");ta.value=text;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");}catch(_){}ta.remove();done();
    }
  }
  function renderUtilityFooter(){
    ensureV4Settings();
    const cBox=document.getElementById("footer-company-strip");
    if(cBox){

      let st=document.getElementById("footer-status-text");
      if(!st||st.parentElement!==cBox){
        cBox.innerHTML="";
        st=document.createElement("span");
        st.id="footer-status-text";
        st.title="클릭하여 GitHub 최신 버전 다시 확인";
        st.onclick = () => syncAllMetadataFromGitHub(true);
        cBox.appendChild(st);
      }
      const label=formatCheckedAgo(); if(st.textContent!==label)st.textContent=label;
    }
    const lBox=document.getElementById("footer-quick-links");
    if(lBox&&typeof launcherSettings!=="undefined"&&launcherSettings){
      const signature=JSON.stringify(launcherSettings.quickLinks);
      if((!launcherSettings.quickLinks.some(isMailLink)||lBox.querySelector('[data-z-ql-brand="navermail"] svg')) && lBox.dataset.links===signature && lBox.childElementCount===launcherSettings.quickLinks.length)return;
      lBox.innerHTML="";
      (launcherSettings.quickLinks||[]).forEach(item=>{
        if(!item||!item.label||!item.url)return;
        const meta=pickLinkMeta(item);
        const btn=document.createElement("button");
        btn.type="button";
        btn.className="z-v4-icon-link";
        if(meta.icon===LINK_ICONS.navermail)btn.dataset.zQlBrand="navermail";
        btn.style.setProperty("--link-accent",meta.accent);
        btn.setAttribute("aria-label",item.label);
        btn.innerHTML=`${meta.icon}<span class="z-tip">${escapeHtml(item.label)}</span>`;
        btn.onclick=()=>{if(typeof openExternalUrl==="function")openExternalUrl(item.url);else window.open(item.url,"_blank");};
        lBox.appendChild(btn);
      });
      lBox.dataset.links=signature;
    }
  }
  window.renderUtilityFooter=renderUtilityFooter;
  function appendLinkInputRow(containerId,label,url){
    const list=document.getElementById(containerId);
    if(!list)return;
    const meta=pickLinkMeta({label,url});
    const row=document.createElement("div");
    row.className="flex items-center gap-1.5";
    row.innerHTML=`<span class="w-7 h-8 flex items-center justify-center border border-line bg-subtle rounded shrink-0 text-inksec" title="자동 적용 아이콘">${meta.icon}</span><input type="text" aria-label="사이트명" placeholder="사이트명" value="${escapeHtml(label||"")}" class="dl-label w-32 h-8 px-2 border border-line bg-surface text-ink font-mono text-xs rounded" /><input type="text" aria-label="https://..." placeholder="https://..." value="${escapeHtml(url||"")}" class="dl-url flex-1 h-8 px-2 border border-line bg-surface text-ink font-mono text-xs rounded" /><button type="button" aria-label="행 삭제" onclick="this.parentElement.remove()" class="h-8 w-8 border border-line bg-surface hover:bg-subtle text-xs rounded shrink-0">✕</button>`;
    row.addEventListener("input",()=>{
      row.querySelector("span").innerHTML=pickLinkMeta({label:row.querySelector(".dl-label").value,url:row.querySelector(".dl-url").value}).icon;
    });
    list.appendChild(row);
  }
  function appendCompanyInputRow(containerId,label,value){
    const list=document.getElementById(containerId);
    if(!list)return;
    const row=document.createElement("div");
    row.className="flex items-center gap-1.5";
    row.innerHTML=`<input type="text" aria-label="항목명 (예: 사업자번호)" placeholder="항목명 (예: 사업자번호)" value="${escapeHtml(label||"")}" class="ci-label w-32 h-8 px-2 border border-line bg-surface text-ink font-mono text-xs rounded" /><input type="text" aria-label="내용 입력 (클릭 시 복사)" placeholder="내용 입력 (클릭 시 복사)" value="${escapeHtml(value||"")}" class="ci-value flex-1 h-8 px-2 border border-line bg-surface text-ink text-xs rounded" /><button type="button" aria-label="행 삭제" onclick="this.parentElement.remove()" class="h-8 w-8 border border-line bg-surface hover:bg-subtle text-xs rounded shrink-0">✕</button>`;
    list.appendChild(row);
  }
  window.addSettingsDockLinkRow=()=>{
    appendLinkInputRow("settings-dock-links-editor","","");
    document.querySelector("#settings-dock-links-editor > div:last-child .dl-label").focus();
  };
  window.addSettingsCompanyRow=()=>{
    appendCompanyInputRow("settings-company-editor","","");
    document.querySelector("#settings-company-editor > div:last-child .ci-label").focus();
  };
  function renderSettingsDockManager(){
    ensureV4Settings();
    const btnBox=document.getElementById("quick-links-buttons");
    if(btnBox){
      btnBox.innerHTML="";
      (launcherSettings.quickLinks||[]).forEach(item=>{
        if(!item||!item.label||!item.url)return;
        const meta=pickLinkMeta(item);
        const btn=document.createElement("button");
        btn.type="button";

        btn.innerHTML=`<span class="inline-flex items-center">${meta.icon}</span><span>${escapeHtml(item.label)}</span>`;
        btn.onclick=()=>{if(typeof openExternalUrl==="function")openExternalUrl(item.url);else window.open(item.url,"_blank");};
        btnBox.appendChild(btn);
      });
    }
    const lEdit=document.getElementById("settings-dock-links-editor");
    if(lEdit){
      lEdit.innerHTML="";
      (launcherSettings.quickLinks||[]).forEach(it=>appendLinkInputRow("settings-dock-links-editor",it.label,it.url));
    }
    const cChips=document.getElementById("settings-company-copy-chips");
    if(cChips){
      cChips.innerHTML="";
      const filled=(launcherSettings.companyInfo||[]).filter(it=>it&&it.label&&String(it.value||"").trim());
      if(filled.length===0){
        cChips.innerHTML="<span class=\"text-[11px] text-inkmuted\">저장된 회사 정보가 없습니다.</span>";
      }else{
        filled.forEach(it=>{
          const b=document.createElement("button");
          b.type="button";
          b.className="z-set-info-chip";
          b.title=`클릭하여 복사: ${it.label} - ${it.value}`;
          b.innerHTML=`<span class="k">${escapeHtml(it.label)}</span><span>${escapeHtml(it.value)}</span>`;
          b.onclick=()=>copyCompanyValue(it.label,it.value);
          cChips.appendChild(b);
        });
      }
    }
    const cEdit=document.getElementById("settings-company-editor");
    if(cEdit){
      cEdit.innerHTML="";
      (launcherSettings.companyInfo||[]).forEach(it=>appendCompanyInputRow("settings-company-editor",it.label,it.value));
    }
  }
  window.renderSettingsDockManager=renderSettingsDockManager;
  window.saveSettingsDockManager=async function(){
    if(!prefState.dock)return;
    const cSelector='#settings-company-editor > div',lSelector='#settings-dock-links-editor > div';
    for(const row of document.querySelectorAll(lSelector)){
      const label=row.querySelector('.dl-label'),url=row.querySelector('.dl-url');
      if(!!label.value.trim()!==!!url.value.trim()){
        selectSettingsPage('links');
        (label.value.trim()?url:label).focus();
        showToast('사이트 이름과 주소를 모두 입력해 주세요.','error');
        return;
      }
    }
    for(const row of document.querySelectorAll(cSelector)){
      const label=row.querySelector('.ci-label');
      if(!label.value.trim()&&row.querySelector('.ci-value').value.trim()){
        selectSettingsPage('company');
        label.focus();
        showToast('회사 정보의 항목 이름을 입력해 주세요.','error');
        return;
      }
    }
    const newComp=[];
    document.querySelectorAll(cSelector).forEach(r=>{
      const label=(r.querySelector(".ci-label")?.value||"").trim();
      const value=(r.querySelector(".ci-value")?.value||"").trim();
      if(label)newComp.push({label,value});
    });
    const newLinks=[];
    document.querySelectorAll(lSelector).forEach((r,idx)=>{
      const label=(r.querySelector(".dl-label")?.value||"").trim();
      const url=(r.querySelector(".dl-url")?.value||"").trim();
      if(label&&url)newLinks.push({label,url,primary:idx===0});
    });
    launcherSettings.companyInfo=newComp.length?newComp:DEFAULT_V4_COMPANY.map(x=>({...x}));
    launcherSettings.hideNaverMail=!newLinks.some(isMailLink);
    launcherSettings.quickLinks=newLinks;
    launcherSettings.dockLinksVersion=2;
    if(typeof saveSettings==="function")await saveSettings();
    prefState.dirty=false;
    window.renderSettingsDockManager();
    renderUtilityFooter();

    if(typeof showToast==="function")showToast("외부 링크 및 회사 정보가 로컬에 저장되었습니다.");
  };
  window.openUtilityDockModal=section=>showSettingsView(section==='links'?'links':'company');
  function isListViewMode(){return typeof launcherSettings!=="undefined"&&launcherSettings&&launcherSettings.viewMode==="list";}
  function syncGridModeAttrs(){
    const grid=document.getElementById("apps-grid");
    if(!grid)return;
    const listMode=isListViewMode();
    grid.setAttribute("data-z-v4-mode",listMode?"list":"grid");
    if(listMode){
      grid.className="z-view-list flex flex-col gap-0";

    }else{
      grid.className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4";
    }
  }
  function makeSecHead(text,count,isRun){
    const h=document.createElement("div");
    h.className="z-v4-sec-head col-span-full";
    h.innerHTML=`<span class="z-v4-sec-label ${isRun?"is-run":""}">${isRun?"<span class=\"w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse\"></span>":""}<span>${text} (${count})</span></span>`;
    if(!isListViewMode()){h.dataset.zV57SecRow="1";h.dataset.zV57SecLbl="1";}
    return h;
  }
  function buildListRow(app,isRunning){
    const updateInfo=(launcherSettings.notifyUpdates!==false&&typeof appUpdateAvailable!=="undefined")?appUpdateAvailable[app.id]:null;
    const hasNewUpdate=!!updateInfo;
    const isUpdating=typeof updatingAppLocks!=="undefined"&&updatingAppLocks.has(app.id);
    const curVer=escapeHtml(app.version==="CHECKING..."?"버전 미확인":app.version||"V1.0");
    const nextVer=hasNewUpdate?escapeHtml(updateInfo.nextVersion||"NEW"):"";
    const showUpdateBtn=hasNewUpdate&&launcherSettings.updateMode==="manual";
    const primaryLabel=isUpdating?"UPDATING...":(showUpdateBtn?"UPDATE":(isRunning?"RESUME":"OPEN"));
    const primaryCls=(showUpdateBtn||isRunning)?"btn-solid":"btn-open-card";
    const row=document.createElement("article");
    row.className=`app-card z-list-row ${isRunning?"is-running":""}`;
    row.setAttribute("style",typeof getCardThemeStyleVars==="function"?getCardThemeStyleVars(app,isRunning):"");
    const statusHtml=isRunning
      ?`<span class="badge-running inline-flex items-center gap-1.5 font-mono text-[9.5px] font-bold tracking-[0.06em] px-2 py-0.5 rounded"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span><span>RUNNING</span></span>`
      :(hasNewUpdate
        ?`<span class="badge-update inline-flex items-center font-mono text-[9.5px] font-bold tracking-[0.06em] px-2 py-0.5 rounded">UPDATE READY</span>`
        :`<span class="z-list-standby-pill">STANDBY</span>`);
    const verHtml=hasNewUpdate?`<span>${curVer}</span> <span class="text-inkmuted">→</span> <span style="color:var(--card-accent-text);font-weight:700;">${nextVer}</span>`:curVer;
    const iconHtml=(typeof SVG_ICONS!=="undefined"&&(SVG_ICONS[app.iconType]||SVG_ICONS.custom))||"";
    row.innerHTML=`
      <div class="flex items-center gap-3 min-w-0 cursor-pointer" data-row-launch="1">
        <div class="app-icon-squircle w-9 h-9 rounded-[6px] flex items-center justify-center shrink-0 text-white">${iconHtml}</div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 min-w-0">
            <span class="truncate">${typeof formatAppTitleHtml==="function"?formatAppTitleHtml(app.name):escapeHtml(app.name)}</span>
            
          </div>
          <div class="text-[11px] text-inksec truncate mt-0.5">${escapeHtml(app.subtitle||app.desc||"")}</div>
        </div>
      </div>
      <div class="flex items-center">${statusHtml}</div>
      <div class="font-mono text-[11px] text-inksec truncate">${verHtml}</div>
      <div class="z-list-col-upd font-mono text-[11px] text-inkmuted truncate">${escapeHtml(app.lastUpdated||"-")}</div>
      <div class="z-list-col-auth font-mono text-[11px] text-inksec truncate">Zalnet</div>
      <div class="flex items-center justify-end gap-1.5">
        <button type="button" data-primary-action="${escapeHtml(app.id)}" ${isUpdating?"disabled":""} class="flex-1 h-8 px-3 font-mono text-[11px] font-semibold tracking-[0.08em] border rounded ${primaryCls}">${primaryLabel}</button>
        ${isRunning?`<button type="button" data-close-app="${escapeHtml(app.id)}" title="프로그램 닫기" class="h-8 px-2 bg-red-500/10 border border-red-400/50 text-red-600 font-mono text-[10.5px] font-semibold hover:bg-red-600 hover:text-white rounded">✕</button>`:``}
        <button type="button" data-open-folder="1" title="저장 폴더 열기" class="w-8 h-8 bg-surface border border-line hover:bg-subtle flex items-center justify-center text-xs rounded shrink-0">📁</button>
        <button type="button" data-edit-app="${escapeHtml(app.id)}" title="프로그램 설정" class="w-8 h-8 bg-surface border border-line hover:bg-subtle flex items-center justify-center text-xs rounded shrink-0">⋯</button>
      </div>`;
    const launchFn=()=>{if(showUpdateBtn&&typeof updateSingleAppCache==="function")updateSingleAppCache(app.id,row.querySelector("[data-primary-action]"));else if(typeof openOrSwitchApp==="function")openOrSwitchApp(app.id,false);};
    const pBtn=row.querySelector("[data-primary-action]");if(pBtn)pBtn.onclick=launchFn;
    const rClick=row.querySelector("[data-row-launch]");if(rClick)rClick.ondblclick=launchFn;
    const cBtn=row.querySelector("[data-close-app]");if(cBtn)cBtn.onclick=(ev)=>{if(typeof closeRunningApp==="function")closeRunningApp(app.id,ev);};
    const fBtn=row.querySelector("[data-open-folder]");if(fBtn)fBtn.onclick=()=>{if(typeof openDataFolder==="function")openDataFolder();};
    const eBtn=row.querySelector("[data-edit-app]");if(eBtn)eBtn.onclick=()=>{if(typeof openAppEditModal==="function")openAppEditModal(app.id);};
    return row;
  }
  const origApplyView=window.applyViewModeUI;
  window.applyViewModeUI=function(mode){if(typeof origApplyView==="function")origApplyView.call(this,mode);syncGridModeAttrs();};

  const origRenderCards=window.renderAppCardsDOM;
  if(typeof origRenderCards==="function"){
    window.renderAppCardsDOM=function(filtered,sortBy,keyword){
      syncGridModeAttrs();
      const grid=document.getElementById("apps-grid");
      if(!grid)return;
      if(!Array.isArray(filtered)||filtered.length===0){
        if(isListViewMode()){grid.innerHTML="<div class=\"p-10 text-center text-xs text-inkmuted\">조건에 일치하는 프로그램이 없습니다.</div>";return;}
        return origRenderCards.call(this,filtered,sortBy,keyword);
      }
      const runningList=filtered.filter(a=>typeof runningAppIds!=="undefined"&&runningAppIds.has(a.id));
      const standbyList=filtered.filter(a=>!(typeof runningAppIds!=="undefined"&&runningAppIds.has(a.id)));
      if(isListViewMode()){
        grid.innerHTML="";
        const thead=document.createElement("div");
        thead.className="z-list-thead";
        thead.innerHTML="<span>APP</span><span>STATUS</span><span>VERSION</span><span class=\"z-list-col-upd\">UPDATED</span><span class=\"z-list-col-auth\">AUTHOR</span><span class=\"text-right\">ACTION</span>";
        grid.appendChild(thead);
        if(runningList.length>0){grid.appendChild(makeSecHead("RUNNING",runningList.length,true));runningList.forEach(a=>grid.appendChild(buildListRow(a,true)));}
        if(standbyList.length>0){grid.appendChild(makeSecHead("STANDBY",standbyList.length,false));standbyList.forEach(a=>grid.appendChild(buildListRow(a,false)));}
        return;
      }
      const ordered=[...runningList,...standbyList];
      origRenderCards.call(this,ordered,sortBy,keyword);
      const cards=Array.from(grid.querySelectorAll(":scope > article.app-card"));
      if(cards.length===0)return;
      if(runningList.length>0){
        grid.insertBefore(makeSecHead("RUNNING",runningList.length,true),cards[0]);
        if(standbyList.length>0&&cards[runningList.length]){grid.insertBefore(makeSecHead("STANDBY",standbyList.length,false),cards[runningList.length]);}
      }else if(standbyList.length>0){
        grid.insertBefore(makeSecHead("STANDBY",standbyList.length,false),cards[0]);
      }
    };
  }
  const origShowDash=window.showDashboard;
  if(typeof origShowDash==="function"){
    window.showDashboard=function(){
      const dv=document.getElementById("dashboard-view");

      if(dv)dv.style.display="";

      origShowDash.apply(this,arguments);
      renderUtilityFooter();
    };
  }

  const origOpenApp=window.openOrSwitchApp;
  if(typeof origOpenApp==="function"){
    window.openOrSwitchApp=async function(appId,forceReload,skipPreSync,backgroundOnly){
      if(!appsList.some(app=>app.id===appId))return; if(openingAppLocks.has(appId))return; if(!backgroundOnly){
        const dv=document.getElementById("dashboard-view");

        if(dv){dv.classList.add("hidden");dv.style.display="none";}

      }
      const unlockTimer=setTimeout(()=>{try{if(typeof openingAppLocks!=="undefined")openingAppLocks.delete(appId);}catch(_){}},12000);
      try{
        const res=await origOpenApp.apply(this,arguments);
        if(!backgroundOnly){
          const fr=document.getElementById("frame-"+appId);
          if(fr && activeViewId===appId){fr.classList.add("active");fr.style.visibility="visible";fr.style.opacity="1";fr.style.pointerEvents="auto";}
        }
        return res;
      }finally{clearTimeout(unlockTimer);renderUtilityFooter();}
    };
  }
  const origLoadSync=window.loadSettingsSync;
  if(typeof origLoadSync==="function"){window.loadSettingsSync=function(){origLoadSync.apply(this,arguments);renderUtilityFooter();};}
  const origLoadCfg=window.loadLauncherConfig;
  if(typeof origLoadCfg==="function"){window.loadLauncherConfig=async function(){const r=await origLoadCfg.apply(this,arguments);renderUtilityFooter();return r;};}
  const origSync=window.syncAllMetadataFromGitHub;
  if(typeof origSync==="function"){window.syncAllMetadataFromGitHub=async function(){const r=await origSync.apply(this,arguments);lastCheckedAt=Date.now();renderUtilityFooter();return r;};}

  // Only the elapsed time changes while idle. Rebuild shortcuts on settings changes.
  function refreshCheckedAge(){
    if(document.hidden)return;
    const el=document.getElementById('footer-status-text');
    if(el){const label=formatCheckedAgo();if(el.textContent!==label)el.textContent=label;}
  }
  let ageTimer;
  function watchCheckedAge(){
    clearInterval(ageTimer);
    if(document.hidden)return;
    refreshCheckedAge();
    ageTimer=setInterval(refreshCheckedAge,30000);
  }
  watchCheckedAge();
  document.addEventListener('visibilitychange',watchCheckedAge);
  window.addEventListener('online',refreshCheckedAge);
  window.addEventListener('offline',refreshCheckedAge);
  syncGridModeAttrs();
})();
