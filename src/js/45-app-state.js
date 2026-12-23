
(()=>{
 let timer,channel;
 window.notifyDeskStockSaved=id=>{
   if(id!=='coupang'&&id!=='balju')return;
   clearTimeout(timer);
   timer=setTimeout(()=>{
     channel??=new BroadcastChannel('zd-stock27');
     channel.postMessage(window.stockPipEvents?'changed':'read');
   },180);
 };
})();
