(()=> {
  'use strict';
  function boot(){
    const by=id=>document.getElementById(id);
    const grid=by('apps-grid'), first=by('tab-all'), second=by('tab-running');
    if(!grid||!first||!second||by('desk-filter'))return;
    const bar=document.createElement('div');
    bar.id='desk-filter';bar.className='desk-filter';bar.setAttribute('role','group');bar.setAttribute('aria-label','앱 상태 필터');
    first.before(bar);bar.append(first,second);
    function setLabel(el,label){
      const n=[...el.childNodes].filter(n=>n.nodeType===3);if(!n.length)return;
      n.forEach((node,i)=>node.nodeValue=i?'':label);
    }
    setLabel(first,'전체 앱');setLabel(second,'실행 중');
    const search=by('search-input');
    search.placeholder='앱 검색';search.setAttribute('aria-label','앱 검색');
    search.addEventListener('keydown',e=>{if(e.key==='Escape'&&search.value){e.stopPropagation();search.value='';renderDashboardCards()}});
    by('sort-select').setAttribute('aria-label','앱 정렬');
    by('btn-sync-all').setAttribute('aria-label','업데이트 확인');
    by('btn-view-list').setAttribute('aria-label','목록 보기');
    by('btn-view-grid').setAttribute('aria-label','카드 보기');
    // Native fullscreen does not necessarily dispatch a viewport resize.
    let focused=document.body.classList.contains('focus-fullscreen');
    new MutationObserver(()=>{
      const next=document.body.classList.contains('focus-fullscreen');
      if(next!==focused){focused=next;requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')))}
    }).observe(document.body,{attributes:true,attributeFilter:['class']});
    const styleQuery=matchMedia('(prefers-reduced-motion:reduce)');
    const pairs=[[first,second],[by('btn-view-grid'),by('btn-view-list')]];
    for(const group of pairs){
      for(const [idx,b] of group.entries()) {
        b.addEventListener('keydown',e=>{
          if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
          e.preventDefault();
          const next=group[e.key==='Home'?0:e.key==='End'?1:1-idx];next.focus();next.click();
        });
      }
    }
    const refresh=()=>{
      pairs.flat().forEach(b=>b.setAttribute('aria-pressed',b.classList.contains('btn-solid')));
      const pending=launcherSettings.notifyUpdates===false?0:appsList.filter(app=>!!appUpdateAvailable[app.id]).length;
      const count=by('update-all-count');
      if(count&&count.textContent!==String(pending))count.textContent=pending;
      by('btn-update-all')?.classList.toggle('hidden',!pending);
      for(const card of grid.querySelectorAll('article.app-card')){
        const primary=card.querySelector('[data-primary-action]'), key=primary?.dataset.primaryAction;
        const app=appsList.find(a=>a.id===key);if(!app)continue;
        const subtitle=card.querySelector('.app-icon-squircle + div > .truncate');
        if(subtitle&&app.subtitle&&app.subtitle.includes(' · ')){
           subtitle.title=app.subtitle;
           subtitle.setAttribute('data-short-label',app.subtitle.split(' · ')[0]);
        }
        card.querySelector('[data-edit-app]')?.setAttribute('aria-label',app.name+' 설정');
        card.querySelector('[data-open-folder]')?.setAttribute('aria-label','저장 폴더 열기');
        if(primary)primary.setAttribute('aria-label',app.name+' '+primary.textContent.trim());
        const details=card.querySelector('.card-layer .mt-auto');
        if(details&&app.category)details.setAttribute('data-category',app.category);
      }
    };
    refresh();
    new MutationObserver(refresh).observe(grid,{childList:true});
    // Local optical displacement on the edges of the two small moving lenses.
    if(!styleQuery.matches && CSS.supports('backdrop-filter','url(#desk-refraction)')){
      const c=document.createElement('canvas');c.width=160;c.height=64;
      const ctx=c.getContext('2d'),field=ctx?.createImageData(c.width,c.height);
      if(field){
        for(let y=0;y<64;y++)for(let x=0;x<160;x++){
          let dx=x-79.5,dy=y-31.5;
          dx-=Math.max(-48,Math.min(48,dx));
          const r=Math.hypot(dx,dy),t=Math.max(0,Math.min(1,(r-17)/15));
          const bend=Math.sin(t*Math.PI*.86)*113/(r||1),i=(y*160+x)*4;
          field.data.set([128-dx*bend,128-dy*bend,128,255],i);
        }
        ctx.putImageData(field,0,0);
        const optics=document.createElementNS('http://www.w3.org/2000/svg','svg');
        optics.setAttribute('width','0');optics.setAttribute('height','0');optics.style.position='absolute';optics.setAttribute('aria-hidden','true');
        optics.innerHTML='<defs><filter id="desk-refraction" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage href="'+c.toDataURL()+'" preserveAspectRatio="none" result="field"/><feDisplacementMap in="SourceGraphic" in2="field" scale="12" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
        document.body.appendChild(optics);bar.classList.add('desk-lens');
      }
    }
    let last=null;
    const move=e=>{
      if(styleQuery.matches||e.pointerType==='touch')return;
      const card=e.target.closest('.app-card');
      if(card){
        const r=card.getBoundingClientRect();card.style.setProperty('--gx',e.clientX-r.left+'px');card.style.setProperty('--gy',e.clientY-r.top+'px');
      }
      const b=e.target.closest('#top-header button[data-z-v57-glass],#apps-grid [data-primary-action],#apps-grid [data-edit-app],#apps-grid [data-open-folder],#btn-sync-all');
      if(last&&last!==b){last.removeAttribute('data-prism');last=null}
      if(!b||b.disabled)return;
      const r=b.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
      b.style.setProperty('--px',(x*100).toFixed(1)+'%');b.style.setProperty('--py',(y*100).toFixed(1)+'%');
      b.style.setProperty('--dx',(3*(x-.5)).toFixed(2)+'px');b.style.setProperty('--dy',(3*(y-.5)).toFixed(2)+'px');
      if(b!==last){b.setAttribute('data-prism','');last=b}
    };
    document.addEventListener('pointermove',move,{passive:true});
    document.addEventListener('pointerout',e=>{if(last&&!last.contains(e.relatedTarget)){last.removeAttribute('data-prism');last=null}},{passive:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();

