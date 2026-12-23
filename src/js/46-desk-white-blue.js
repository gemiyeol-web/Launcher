
(()=>{
 const key='zalnet.desktop.whiteBlue',value='whiteBlue';
 let active=false;
 try{active=localStorage.getItem(key)==='1'}catch{}
 function paint(doc){
   if(!doc?.head)return;
   let style=doc.getElementById('desk-white-blue-palette');
   if(!active){style?.remove();return}
   if(!style){
     style=doc.createElement('style');style.id='desk-white-blue-palette';
     style.textContent=`
     html:root:root:root{--zalnet-desktop-wallpaper:radial-gradient(ellipse at 88% 0%,#fff 0%,transparent 62%),radial-gradient(ellipse at 0% 22%,#edf8ff,transparent 60%),linear-gradient(150deg,#fff 4%,#e8f4ff 44%,#bddcff 76%,#80b4fb)!important;--ribbon:var(--zalnet-desktop-wallpaper)!important}
     html:root:root:root:is(.theme-dark,.dark,.zalnet-dark){--zalnet-desktop-wallpaper:radial-gradient(ellipse at 8% 5%,#395d8e,transparent 67%),linear-gradient(145deg,#1a385c,#0c1d36)!important}
     `;
     doc.head.append(style);
   }
 }
 function framePaint(frame){try{paint(frame.contentDocument)}catch{}}
 window.refreshDeskPalette=framePaint;
 function apply(){
   paint(document);document.querySelectorAll('iframe.app-frame').forEach(framePaint);
 }
 function mount(){
   const picker=document.getElementById('zalnet-wallpaper-picker');
   if(!picker||picker.querySelector('option[value="whiteBlue"]'))return;
   picker.add(new Option('화이트 & 블루',value));
   if(active)picker.value=value;
   picker.addEventListener('change',()=>{
     active=picker.value===value;
     try{if(active)localStorage.setItem(key,'1');else localStorage.removeItem(key)}catch{}
     apply()
   });
 }
 document.addEventListener('load',e=>{if(e.target?.matches?.('iframe.app-frame'))framePaint(e.target)},true);
const slot=document.querySelector('#settings-view .z-set-modal-body');
if(slot&&!document.getElementById('zalnet-wallpaper-picker')){
  const pickerObserver=new MutationObserver(()=>{
    if(document.getElementById('zalnet-wallpaper-picker')){mount();pickerObserver.disconnect()}
  });
  pickerObserver.observe(slot,{childList:true});
}
apply();mount();
})();
