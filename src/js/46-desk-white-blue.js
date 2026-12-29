(()=>{
  'use strict';
  const el=id=>document.getElementById('wall-'+id);
  const key='zalnet.desktop.gallery.v1', legacy='zalnet.desktop.whiteBlue';
  const defaults={brightness:100,blur:0,fade:0};
  const styleId='desk-white-blue-palette';
  const native=window.zalnetDesktopAppearance;
  const presets=new Map();
  function gradient(id,label,light,dark){
    const pair=[light,dark].map((colors,n)=>{
      const [a,b,c,d]=colors.split(' ');
      return `radial-gradient(ellipse at ${n?18:15}% 0%,${a},transparent ${n?58:55}%),linear-gradient(${n?144:142}deg,${b},${c} ${n?59:54}%,${d})`;
    });
    presets.set(id,{label,pair});
  }
  function scene(id,label,light,dark){presets.set(id,{label,pair:[light,dark]})}
  gradient('gray','화이트 & 그레이','#ffffff #f5f6f8 #d2d5da #9ba1aa','#646971 #40454c #272b31 #17191d');
  scene('whiteBlue','화이트 & 블루',
    'radial-gradient(ellipse at 88% 0%,#fff 0%,transparent 62%),radial-gradient(ellipse at 0% 22%,#edf8ff,transparent 60%),linear-gradient(150deg,#fff 4%,#e8f4ff 44%,#bddcff 76%,#80b4fb)',
    'radial-gradient(ellipse at 8% 5%,#395d8e,transparent 67%),linear-gradient(145deg,#1a385c,#0c1d36)');
  gradient('blue','코발트 블루','#b3d8ff #8cc5ff #378bff #164be4','#1857c7 #123575 #102345 #08152f');
  gradient('teal','청록','#b5f6ef #80e5db #19b5ac #087b87','#087f82 #104f54 #103436 #081e24');
  gradient('violet','바이올렛','#ded4ff #c4b1ff #9265fa #5534cc','#623bc1 #392574 #271d47 #17102c');
  gradient('rose','로즈','#ffdee9 #ffb1cc #f26796 #c83471','#ae3264 #682343 #44192f #280e20');
  gradient('amber','앰버','#ffebc5 #ffd489 #f6a32d #ce6812','#af6216 #653813 #432613 #26170c');
  scene('coast','바다 안개',
    'radial-gradient(ellipse at 85% 22%,#fff8df,transparent 48%),radial-gradient(ellipse at 12% 80%,#75d7ca,transparent 64%),linear-gradient(143deg,#d8eeff,#83b2e7)',
    'radial-gradient(ellipse at 88% 12%,#648a9e,transparent 54%),radial-gradient(ellipse at 15% 80%,#116260,transparent 56%),linear-gradient(130deg,#2d4667,#101935)');
  scene('dusk','저녁 노을',
    'radial-gradient(ellipse at 82% 79%,#ffb985,transparent 49%),radial-gradient(ellipse at 4% 14%,#aebdfa,transparent 60%),linear-gradient(145deg,#ffd5ec,#ffebcc)',
    'radial-gradient(ellipse at 85% 93%,#934942,transparent 54%),radial-gradient(ellipse at 10% 0%,#463c89,transparent 59%),linear-gradient(150deg,#5f385c,#24192e)');
  if(native){
    const ribbon=mode=>'url("'+new URL('./bundled/ribbon-'+mode+'.webp',location.href).href+'")';
    scene('original','오리지널 리본',ribbon('light'),ribbon('dark'));
  }
  const photos=new Map(), urls=new Map(), loading=new Map();
  const state={id:'gray',...defaults};
  let mounted=false,raf=0;
  const invoke=window.ZALNET_NATIVE?.invoke||window.__TAURI__?.core?.invoke;
  const filename='desktop-gallery.json';
  let revision=0, writes=Promise.resolve(), changed=false;
  function readPhotos(saved){
    for(const p of Array.isArray(saved.photos)?saved.photos:[]){
      if(/^picture-[a-f0-9-]+$/.test(p?.id)&&typeof p.label==='string')photos.set(p.id,{id:p.id,label:p.label});
    }
  }
  function restore(saved){
    photos.clear();
    readPhotos(saved);
    state.id=presets.has(saved.id)||photos.has(saved.id)?saved.id:'gray';
    for(const k of Object.keys(defaults)){
      state[k]=Number.isFinite(saved[k])?Math.min(+el(k).max,Math.max(+el(k).min,saved[k])):defaults[k];
    }
    revision=Number.isSafeInteger(saved.updatedAt)?saved.updatedAt:0;
  }
  // Paint the cached value immediately, then reconcile newer disk or offline saves.
  try{
    const prior=localStorage.getItem(legacy)==='1'?'whiteBlue':localStorage.getItem('zalnet.desktop.wallpaper');
    restore({id:prior});
  }catch{}
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(typeof saved?.id==='string')restore(saved);
  }catch{}
  async function recover(){
    const initialRevision=revision;
    const sources=[imageStore('get',key)];
    if(invoke)sources.push((async()=>JSON.parse(await invoke('fs_read_json',{filename})))());
    for(const result of await Promise.allSettled(sources)){
      const saved=result.value;
      if(typeof saved?.id!=='string'||!Number.isSafeInteger(saved.updatedAt)||saved.updatedAt<=revision)continue;
      if(changed){
        // Keep input made while storage was loading, but preserve the saved gallery.
        revision=saved.updatedAt;
        photos.clear();readPhotos(saved);
      }else restore(saved);
    }
    if(revision===initialRevision)return;
    if(mounted){
      el('photos').replaceChildren();
      photos.forEach((_,id)=>tile(id,el('photos')));
    }
    preview();apply();
  }
  function saveMessage(err,subject='배경 설정을'){
    if(err?.name==='QuotaExceededError')return '저장 한도를 초과해 '+subject+' 저장하지 못했습니다.';
    if(['NotAllowedError','SecurityError'].includes(err?.name))return '저장 권한이 없어 '+subject+' 저장하지 못했습니다.';
    return subject+' 저장하지 못했습니다. 다시 시도해 주세요.';
  }
  async function persist(){
    changed=true;
    await ready;
    revision=Math.max(Date.now(),revision+1);
    const saved={...state,photos:[...photos.values()],updatedAt:revision};
    const content=JSON.stringify(saved);
    let cached=false;
    try{localStorage.setItem(key,content);cached=true}catch{}
    // Compatibility with older clients must never determine save success.
    try{
      if(saved.id==='whiteBlue')localStorage.setItem(legacy,'1');else localStorage.removeItem(legacy);
    }catch{}
    writes=writes.then(async()=>{
      if(invoke){
        try{await invoke('fs_write_json',{filename,content});return true}
        catch(err){console.warn('[Wallpaper] 파일 저장 실패',err)}
      }
      if(cached)return true;
      try{await imageStore('put',key,saved);return true}
      catch(err){
        console.warn('[Wallpaper] 대체 저장 실패',err);
        if(saved.updatedAt===revision)showToast(saveMessage(err),'error');
        return false;
      }
    });
    return writes;
  }
  const label=id=>(presets.get(id)||photos.get(id))?.label||'화이트 & 그레이';
  function pair(id){
    const url=urls.get(id);
    if(url){
      const img='url("'+url+'")';
      return [img,'linear-gradient(#08142c66,#08142c66),'+img];
    }
    return (presets.get(id)||presets.get('gray')).pair;
  }
  function rules(app){
    const [day,night]=pair(state.id);
    const base='html:root:root:root',dark=base+':is(.theme-dark,.dark,.zalnet-dark,[data-theme=dark])';
    const target=app==='launcher'?' #z-v66-wallpaper':app==='beurer'?' body::after':app==='report'?' body::before':'::before';
    const opacity=1-state.fade/100;
    const filter='brightness('+state.brightness+'%) blur('+state.blur+'px)';
    const pad=state.blur*2;
    return `@layer deskWallpaper{
      ${base}{--zalnet-desktop-wallpaper:${day}!important;--ribbon:var(--zalnet-desktop-wallpaper)!important;background-color:#eaf2ff!important}
      ${dark}{--zalnet-desktop-wallpaper:${night}!important;background-color:#132238!important}
      ${target==='::before'?`${base} body{background:none!important}
        ${base}::before{content:"";position:fixed;pointer-events:none;z-index:-999;inset:0;background:var(--zalnet-desktop-wallpaper) center/cover no-repeat}`:''}
      ${base}${target}{filter:${filter}!important;opacity:${opacity}!important;inset:-${pad}px!important;width:auto!important;height:auto!important;transform:none!important}
      ${app==='launcher'?`${base} body:has(iframe.app-frame.active) :is(#top-header,#zalnet-utility-footer)::after{opacity:${opacity*.32}!important;filter:${filter}!important;background-size:cover!important}`:''}
    }`;
  }
  window.deskWallpaperHead=app=>'<style id="'+styleId+'">'+rules(app)+'</style>';
  function paint(doc,app){
    if(!doc?.head)return;
    let style=doc.getElementById(styleId);
    if(!style){
      style=doc.createElement('style');style.id=styleId;
      doc.head.prepend(style);
    }
    const css=rules(app);
    if(style.textContent!==css)style.textContent=css;
  }
  window.refreshDeskPalette=frame=>{
    try{paint(frame.contentDocument,frame.id.replace(/^frame-/,''))}catch{}
  };
  function apply(){
    cancelAnimationFrame(raf);
    raf=0;
    paint(document,'launcher');
    document.querySelectorAll('iframe.app-frame').forEach(window.refreshDeskPalette);
  }
  function sample(node,id){
    const [light,dark]=pair(id);
    node.style.setProperty('--wall-light',light);
    node.style.setProperty('--wall-dark',dark);
  }
  function preview(){
    el('current').textContent=el('title').textContent=label(state.id);
    if(!mounted)return;
    const view=el('scene');
    sample(view,state.id);
    view.style.filter='brightness('+state.brightness+'%) blur('+state.blur/3+'px)';
    view.style.inset='-'+(state.blur+1)+'px';
    view.style.opacity=1-state.fade/100;
    for(const k of Object.keys(defaults)){
      el(k).value=state[k];
      el(k).nextElementSibling.value=state[k]+(k==='blur'?'px':'%');
    }
    el('delete').hidden=!photos.has(state.id);
    document.querySelectorAll('.wall-grid button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.wall===state.id)));
  }
  function commit(){
    preview();
    apply();
    persist();
  }
  function choose(id){
    state.id=id;
    commit();
  }
  function tile(id,container){
    const button=document.createElement('button');
    button.type='button';button.dataset.wall=id;button.title=label(id);
    const art=document.createElement('i'),caption=document.createElement('span');
    art.setAttribute('aria-hidden','true');
    caption.textContent=label(id);
    button.append(art,caption);container.append(button);
    button.onclick=()=>choose(id);
    if(photos.has(id)&&!urls.has(id)){
      button.disabled=true;
      loadPhoto(id).then(ok=>{
        if(ok)sample(art,id);
        else caption.textContent='불러오기 실패';
        button.disabled=false;
      });
    }else sample(art,id);
    return button;
  }
  window.openWallpaperGallery=()=>{
    if(mounted)return;
    mounted=true;
    presets.forEach((_,id)=>tile(id,el('presets')));
    photos.forEach((_,id)=>tile(id,el('photos')));
    preview();
  };
  for(const k of Object.keys(defaults)){
    // Keep the drag local to the preview. Paint all app frames once on release.
    el(k).oninput=()=>{
      changed=true;
      state[k]=+el(k).value;
      preview();
      if(!raf)raf=requestAnimationFrame(()=>{raf=0;paint(document,'launcher')});
    };
    el(k).onchange=commit;
  }
  el('reset').onclick=()=>{Object.assign(state,defaults);commit()};
  // Store normalized images outside app data and HTML caches. Share one URL per photo.
  function imageStore(operation,id,blob){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('zalnet_launcher_wallpapers',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('images');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        try{
          const tx=db.transaction('images',operation==='get'?'readonly':'readwrite');
          const store=tx.objectStore('images');
          const task=operation==='put'?store.put(blob,id):store[operation](id);
          tx.oncomplete=()=>resolve(task.result);
          tx.onabort=()=>reject(tx.error);
        }catch(err){reject(err)}finally{db.close()}
      };
    });
  }
  function loadPhoto(id){
    if(!loading.has(id))loading.set(id,imageStore('get',id).then(blob=>{
      if(!(blob instanceof Blob)||!photos.has(id))return false;
      urls.set(id,URL.createObjectURL(blob));
      return true;
    }).catch(()=>false).finally(()=>loading.delete(id)));
    return loading.get(id);
  }
  async function optimize(file){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024)throw Error('format');
    const img=await createImageBitmap(file);
    const canvas=document.createElement('canvas');
    try{
      const ratio=Math.min(1,2560/Math.max(img.width,img.height));
      canvas.width=Math.max(1,Math.round(img.width*ratio));
      canvas.height=Math.max(1,Math.round(img.height*ratio));
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
    }finally{img.close()}
    return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('encode')),'image/webp',.9));
  }
  el('add').onclick=()=>el('file').click();
  el('file').onchange=async e=>{
    const file=e.target.files[0];
    e.target.value='';
    if(!file)return;
    el('add').disabled=true;
    const note=el('note');
    note.textContent='이미지를 준비하고 있습니다.';
    let blob;
    try{
      await ready;
      blob=await optimize(file);
      const id='picture-'+[...crypto.getRandomValues(new Uint32Array(4))].map(n=>n.toString(16)).join('-');
      await imageStore('put',id,blob);
      const previous=state.id;
      photos.set(id,{id,label:file.name.replace(/\.[^.]+$/,'').slice(0,90)||'내 이미지'});
      state.id=id;
      if(!await persist()){
        if(state.id===id)state.id=previous;
        photos.delete(id);
        await imageStore('delete',id).catch(()=>{});
        note.textContent='이미지를 추가하지 못했습니다.';
        preview();apply();return;
      }
      urls.set(id,URL.createObjectURL(blob));
      tile(id,el('photos'));
      preview();apply();
      note.textContent='이미지를 이 기기에 저장했습니다.';
    }catch(err){
      note.textContent=blob?saveMessage(err,'이미지를'):'25MB 이하의 JPG, PNG, WebP 이미지를 선택해 주세요.';
      showToast(note.textContent,'error');
    }finally{el('add').disabled=false}
  };
  el('delete').onclick=async()=>{
    await ready;
    const id=state.id;
    if(!photos.has(id)||!await showConfirm('배경 이미지 삭제','갤러리에서 선택한 이미지를 삭제할까요? 원본 파일은 유지됩니다.'))return;
    try{await imageStore('delete',id)}catch{showToast('이미지를 삭제하지 못했습니다.','error');return}
    photos.delete(id);
    el('photos').querySelector('[data-wall="'+id+'"]')?.remove();
    if(state.id===id)choose('gray');else commit();
    if(urls.has(id))URL.revokeObjectURL(urls.get(id));
    urls.delete(id);
    el('note').textContent='갤러리에서 이미지를 삭제했습니다.';
    el('add').focus();
  };
  preview();apply();
  const ready=recover();
  ready.then(()=>{
    if(!photos.has(state.id))return;
    const id=state.id;
    loadPhoto(id).then(ok=>{
      if(state.id!==id)return;
      if(!ok)el('note').textContent='이미지를 불러오지 못해 기본 배경으로 표시합니다.';
      preview();apply();
    });
  });
})();
