const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(require.resolve('playwright-core',{paths:[process.cwd(),__dirname]}));
const root = path.resolve(__dirname,'../..');
const assets = process.env.DESK_TEST_ASSETS || path.resolve(root,'../../.care-ui-test');
const chrome = process.env.DESK_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
function html(app) {
  const dir = path.join(root,app);
  const file = fs.readdirSync(dir).find(name=>name.endsWith('desk.html'));
  return fs.readFileSync(path.join(dir,file),'utf8');
}
async function fixtures(route) {
  const url = route.request().url();
  const files = {'cdn.tailwindcss.com':'ad-tw.js','lucide':'ad-icons.js',
    'xlsx-js-style':'cp21xlsx.js','xlsx.full.min.js':'order-xlsx.js'};
  const match = Object.keys(files).find(key=>url.includes(key));
  if (match) return route.fulfill({path:path.join(assets,files[match]),contentType:'application/javascript'});
  return route.abort();
}
async function stress(browser) {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  try {
    await page.setContent('<div id="wrap" style="height:400px;overflow:auto"><table><tbody id="rows"></tbody></table></div>');
    await page.addScriptTag({path:path.join(__dirname,'../shared/windowed-rows.js')});
    await page.evaluate(async()=>{
      const body=document.getElementById('rows'),wrap=document.getElementById('wrap');
      const data=Array.from({length:10000},(_,i)=>i);
      const wait=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const draw=i=>'<tr data-i="'+i+'" style="height:'+(32+i%5*4)+'px"><td><input value="'+i+'"></td></tr>'+(i%7?'':'<tr><td>detail</td></tr>');
      const expect=(ok,msg)=>{if(!ok)throw Error(msg)};
      deskRows.render(body,data,draw,44);
      await wait();
      const editor=body.querySelector('input');
      editor.focus();
      editor.value='draft';
      wrap.scrollTop=wrap.scrollHeight;
      await wait();
      expect(body.querySelector('[data-i="9999"]') && body.rows.length<100,'end');
      expect(document.activeElement===editor && editor.value==='draft','editor');
      editor.blur();
      deskRows.at(body,3456).scrollIntoView({block:'center'});
      await wait();
      expect(body.querySelector('[data-i="3456"]'),'keyboard target');
      document.documentElement.toggleAttribute('data-desk-paused',true);
      wrap.scrollTop=0;
      await wait();
      expect(!body.querySelector('[data-i="0"]'),'paused');
      document.documentElement.removeAttribute('data-desk-paused');
      window.dispatchEvent(new Event('desk-resume'));
      await wait();
      expect(body.querySelector('[data-i="0"]'),'resumed');
      deskRows.render(body,[11,12],draw);
      await wait();
      expect(body.rows.length===2 && body.rows[0].dataset.i==='11','filter');
    });
  } finally {await page.close()}
  console.log('10k variable rows, focus, keyboard, pause/resume and filter OK');
}

async function checkFrameState(page) {
  await page.evaluate(async()=>{
    const frames=['left','right','background'].map(id=>{
      const frame=document.createElement('iframe');
      frame.id='frame-'+id;
      frame.className='app-frame';
      observeDeskFrame(frame);
      document.body.append(frame);
      syncDeskFrame(frame);
      return frame;
    });
    const paused=f=>f.contentDocument.documentElement.hasAttribute('data-desk-paused');
    try {
      const [left,right,other]=frames;
      left.classList.add('active');
      right.classList.add('active');
      await new Promise(resolve=>setTimeout(resolve,40));
      if(paused(left)||paused(right)||!paused(other)||!isDeskVisible('right'))throw Error('split '+[paused(left),paused(right),paused(other),isDeskVisible('right'),document.hidden,left.className,right.className]);
      let resumed=0;
      other.contentWindow.addEventListener('desk-resume',()=>resumed++);
      left.classList.remove('active');
      other.classList.add('active');
      await new Promise(resolve=>setTimeout(resolve,40));
      if(!paused(left)||paused(other)||resumed!==1)throw Error('switch');
    } finally {frames.forEach(f=>f.remove())}
  });
}

async function checkLedgerPreview(page) {
  const result=await page.evaluate(()=>{
    const a={'물류센터':'이천4','SKU 번호':'101','SKU 이름':'회귀 검사','발주번호':'A','확정수량':8,'납품단가':1000,__resolvedDate:'2026-12-05'};
    const b={...a,'발주번호':'B'};
    uploadedListRows=[a];
    centerActualBoxOverrides={'이천4':8};
    saveCenterActualBoxOverrides();
    processFiles({skipLedgerUpsert:true});
    markOrderRowsSettled([a],true);
    isCurrentOrderStockSettled=true;
    dateLedgerRecords=computeDateRecordsFromRows([b]);
    saveDateLedger();
    switchTab('dateSummaryTab');
    document.querySelector('#tabDateSummaryTable .clickable-date-link').click();
    const backup=buildCurrentStatePayload();
    const unchanged=backup.currentSession.uploadedListRows[0]['발주번호']==='A' &&
      backup.centerActualBoxOverrides['이천4']===8 && isCurrentOrderStockSettled &&
      !isOrderRowsSettled([b]) && !isOrderRowsSettled([{...a,'발주번호':''}]);
    const preview=uploadedListRows[0]===a && !document.getElementById('historyPreviewPanel').hidden &&
      document.getElementById('converterTab').classList.contains('cp-history-preview');
    switchTab('dateSummaryTab');
    return [preview,unchanged,uploadedListRows[0]===a,isCurrentOrderStockSettled,
      centerActualBoxOverrides['이천4'],JSON.parse(localStorage.getItem('jalnet_coupang_center_box_overrides_v52'))['이천4'],
      document.querySelectorAll('#z-v73-quick-bar button').length];
  });
  assert.deepEqual(result,[true,true,true,true,8,8,1],'delivery preview must preserve the working order');
}

async function checkApp(browser,app) {
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.dismiss());
  const url = 'https://desk.test/'+app;
  const next = html(app);
  let body = process.env.DESK_BASELINE ? fs.readFileSync(path.join(process.env.DESK_BASELINE,app+'.html'),'utf8') : next;
  await page.route('**/*',route=>route.request().url()===url ?
    route.fulfill({body,contentType:'text/html; charset=utf-8'}) : fixtures(route));
  try {
    const [write,read] = cases[app];
    const values = app==='Launcher' ? ['dark','light'] : ['sample-777','sample-888'];
    for(let pass=0;pass<3;pass++) {
      await page.goto(url);
      await page.waitForTimeout(850);
      if(app==='Launcher') await page.evaluate(()=>{
        isTauriEnv = ()=>true;
        getFilePath = async key=>key;
        nativeReadText = async key=>localStorage.getItem('mock:'+key);
        nativeWriteText = async (key,value)=>localStorage.setItem('mock:'+key,value);
        for(const {id} of appsList){delete storageCache[id];delete idbCache[id]}
      });
      if(pass) assert(await page.evaluate('(async v=>('+read+'))('+JSON.stringify(values[pass-1])+')'),app+' reload '+pass);
      if(pass<2) await page.evaluate('(async v=>{'+write+'})('+JSON.stringify(values[pass])+')');
      body = next;
    }
    if(app==='Launcher') {
      await checkFrameState(page);
      await page.evaluate(async()=>{
        const backup = JSON.parse(JSON.stringify(await buildBackupPayload()));
        if(!backup.appsData.coupang?.test) throw Error('backup');
        storageCache.coupang = {};
        idbCache.coupang = {};
        await applyBackupPayload(backup,['coupang'],'test.json',false);
        if(storageCache.coupang.test!=='lightcoupang'||idbCache.coupang.test!=='lightcoupang') throw Error('restore');
        applyTheme('dark');
        if(!document.documentElement.classList.contains('theme-dark')) throw Error('dark mode');
        applyTheme('light');
      });
    } else {
      const toggle = page.locator('#careFold,button[title^="사이드바"],button[aria-label^="사이드바"]').first();
      if(await toggle.isVisible()) {
        const pos = (await toggle.boundingBox()).x;
        await toggle.click({timeout:2200});
        await page.waitForTimeout(420);
        await toggle.click({timeout:2200});
        await page.waitForTimeout(420);
        assert(Math.abs((await toggle.boundingBox()).x-pos)<3,app+' sidebar');
      } else throw Error(app+' missing sidebar toggle');
    }
    await page.setViewportSize({width:1030,height:765});
    await page.evaluate(()=>showToast('test-ok','success'));
    await page.waitForTimeout(310);
    const rect = await page.locator('#zd-notices .success').last().boundingBox({timeout:1800});
    assert(rect && rect.y>=0 && rect.y+rect.height<=765,app+' toast');
    assert.deepEqual(errors,[]);
    if (app==='coupang') await checkLedgerPreview(page);
    console.log(app,'OK');
  } finally { await page.close() }
}
async function checkTransfer(browser) {
  const page = await browser.newPage();
  const url = 'https://desk.test/launcher';
  const errors = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('dialog', dialog=>dialog.dismiss());
  await page.route('**/*',route=>route.request().url()===url ?
    route.fulfill({body:html('Launcher'),contentType:'text/html; charset=utf-8'}) : fixtures(route));
  await page.addInitScript(()=>localStorage.setItem('zalnet.desktop.whiteBlue','1'));
  try {
    await page.goto(url);
    await page.waitForTimeout(1250);
    await page.evaluate(async sources=>{
      launcherSettings.updateMode='manual';
      launcherSettings.sharedExcelEnabled=true;
      const app=appsList.find(a=>a.id==='coupang');
      const cache={balju:sources.balju,coupang:sources.coupang+'<!-- prior build -->'};
      readAppHtmlCache=async id=>cache[id];
      writeAppHtmlCache=async (id,body)=>{cache[id]=body};
      const revisions=window.deskGitHubRevisions;
      const sha=await revisions.hash(sources.coupang);
      window.deskGitHubRevisions={...revisions,revision:async()=>sha,download:async()=>sources.coupang};
      await checkAppUpdateInBackground(app.id,true);
      if(!appUpdateAvailable.coupang) throw Error('missed update');
      await updateSingleAppCache('coupang');
      if(cache.coupang!==sources.coupang) throw Error('update cache');
      await checkAppUpdateInBackground(app.id,true);
      if(appUpdateAvailable.coupang) throw Error('repeated update');
      await openOrSwitchApp('coupang');
    },{coupang:html('coupang'),balju:html('balju')});
    const source=page.frameLocator('#frame-coupang').locator('body');
    await page.waitForTimeout(1200);
    await source.evaluate(()=>{
      if(!document.querySelector('#desk-white-blue-palette')) throw Error('whiteBlue');
      masterItems=[{skuId:'10001',itemCode:'TEST1',name:'Example',boxQty:1}];
      switchTab('masterTab');
      document.querySelector('#masterTab [data-paste="inventory"]').click();
      document.getElementById('spText').value='품목코드\t품명\t재고\t벤타재고\nTEST1\tExample\t721\t44';
      const button=document.getElementById('spApply');
      button.click();
      if(button.textContent!=='반영하기') throw Error(document.getElementById('spInfo').textContent);
      button.click();
      if(inventoryItems[0]?.stock!==721) throw Error('inventory commit');
    });
    await page.waitForFunction(()=>sharedExcelMeta.inventory?.sourceAppId==='coupang',null,{timeout:6000});
    await page.evaluate(()=>openOrSwitchApp('balju'));
    await page.waitForTimeout(1400);
    const target=page.frameLocator('#frame-balju').locator('body');
    await target.evaluate(()=>{masterProducts=[{code:'TEST1',name:'Example'}]});
    await page.evaluate(()=>applySharedExcelToApp('balju','inventory','id:fileStock'));
    await page.waitForTimeout(1200);
    const items=await target.evaluate(()=>savedStockState.items);
    assert(items.some(row=>row.code==='TEST1' && row.stock_gj===721),JSON.stringify(items).slice(0,200));
    assert.deepEqual(errors,[]);
    console.log('Launcher update, white-blue, paste, shared Excel upload OK');
  } finally { await page.close() }
}
const cases={
Launcher:["launcherSettings.theme=v;await saveSettings();for(const id of appsList.map(a=>a.id)){storageCache[id]={test:v+id};idbCache[id]={test:v+id};await writeAppStorageNow(id);await writeAppIdbNow(id)}","launcherSettings.theme===v && (await Promise.all(appsList.map(async a=>(await preloadAppStorage(a.id)).test===v+a.id&&(await preloadAppIdb(a.id)).test===v+a.id))).every(Boolean)"],
beurer:["selectedNDeliveryIds.add(v);saveCartStatesToStorage()","JSON.parse(localStorage.getItem(STORAGE_KEY_NDELIVERY_SELECTED)).includes(v)"],
coupang:["inventoryItems=[{code:v,name:v,qty:77}];saveInventoryItems()","inventoryItems[0]?.code===v"],
folder:["state.pinned.add(v);saveState()","state.pinned.has(v)"],
qna:["qaData.push({id:Date.now(),question:v,answer:v,category:'기타',product:'공통',tags:[]});saveToStorage()","qaData.some(x=>x.question===v)"],
ad:["productMetaDb[v]={memo:v};saveStateToStorage()","productMetaDb[v]?.memo===v"],
balju:["saveMfgColors({[v]:'#123456'})","getSavedMfgColors()[v]==='#123456'"],
margin:["categories.push({name:v,color:'#123456'});saveCategoriesToStorage()","categories.some(x=>x.name===v)"],
report:["await saveStateToIndexedDB([{code:v,name:v,year:'2026',ym:'2026-01',mm:'01',day:'01',date:'2026-01-01',rawClient:v,group:'보이러',rawGroup:'보이러',qty:2,supplyAmt:10000}],{})","(await loadStateFromIndexedDB()).rows[0].code===v"]
}
async function main(){
  const browser = await chromium.launch({executablePath:chrome});
  try {
    const args = process.argv.slice(2);
    if(!args.length || args.includes('Launcher')) await stress(browser);
    if(!args.length || args.includes('transfer')) await checkTransfer(browser);
    if(args.includes('transfer')) return;
    const queue = args.length ? args : Object.keys(cases);
    async function worker(){
      while(queue.length){
        const app = queue.shift();
        try {await checkApp(browser,app)}
        catch(error){console.error(app,error.message.slice(0,310));process.exitCode=1}
      }
    }
    await Promise.all([worker(),worker()]);
  } finally {await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
