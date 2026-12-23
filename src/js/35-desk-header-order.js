
(function(){
  function reorderHeaderRightIcons() {
    const header = document.querySelector('header');
    if (!header) return;

    const findRole = (roleName, fallbackRe) => {
      const byAttr = header.querySelector(`button[data-z-v87-role="${roleName}"]`);
      if (byAttr) return byAttr;
      const quickTabs = document.getElementById('quick-tabs');
      const btns = header.querySelectorAll('button');
      for (let i = 0; i < btns.length; i++) {
        const b = btns[i];
        if (quickTabs && quickTabs.contains(b)) continue;
        const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
        if (fallbackRe && fallbackRe.test(txt)) return b;
      }
      return null;
    };

    const btnTheme      = findRole('theme',      /다크|라이트|테마/);
    const btnPreset     = findRole('preset',     null);
    const btnCmd        = findRole('cmd',        null);
    const btnFolder     = findRole('folder',     /폴더/);
    const btnFullscreen = findRole('fullscreen', /전체화면|창모드|축소/);
    const btnSettings   = findRole('settings',   /설정/);

    const anchor = btnSettings || btnFolder || btnFullscreen || btnTheme;
    if (!anchor || !anchor.parentElement) return;
    const row = anchor.parentElement;

    const desired = [btnTheme, btnPreset, btnCmd, btnFolder, btnSettings, btnFullscreen]
      .filter((b) => b && b.parentElement === row);
    if (desired.length < 2) return;

    const tail = Array.from(row.children).slice(-desired.length);
    const alreadyOrdered = tail.length === desired.length && desired.every((el, idx) => tail[idx] === el);
    if (alreadyOrdered) return;

    desired.forEach((el) => row.appendChild(el));
  }

  function initHeaderOrder(){
    const header=document.getElementById('top-header');
    const observer=new MutationObserver(()=>{
      reorderHeaderRightIcons();observer.takeRecords();
    });
    reorderHeaderRightIcons();
    observer.observe(header,{childList:true,subtree:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initHeaderOrder);
  else initHeaderOrder();

})();
