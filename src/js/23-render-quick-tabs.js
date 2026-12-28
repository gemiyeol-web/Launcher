function renderQuickTabs() {
      document.documentElement.toggleAttribute('data-multiple-tabs',openTabOrder.length>1);
      const nav = document.getElementById('quick-tabs');
      if (!nav) return;
      const signature = JSON.stringify([activeViewId,openTabOrder.map(id=>{
        const app=appsList.find(a=>a.id===id);
        const pal=app && getAppPalette(app);
        return [id,app?.name,pal?.swatch,pal?.rgb,sleepingAppIds.has(id),runningAppIds.has(id)];
      })]);
      if(nav.__tabsKey===signature && nav.firstElementChild) return;
      nav.__tabsKey=signature;
      nav.innerHTML = '';

      if (openTabOrder.length === 0) {
        nav.innerHTML = '<span class="font-mono text-[11px] text-inkmuted px-2">실행 중인 프로그램 없음</span>';
        return;
      }

      openTabOrder.forEach((appId, idx) => {
        const app = appsList.find(a => a.id === appId);
        if (!app) return;
        const pal = getAppPalette(app);
        const isActive = activeViewId === app.id;
        const isSleeping = sleepingAppIds.has(app.id) && !runningAppIds.has(app.id);
        const wrap = document.createElement('div');
        /* ZALNET_V85_TAB_META */
        wrap.dataset.appId = app.id;
        wrap.dataset.appColor = (pal && pal.swatch) ? pal.swatch : '';
        wrap.dataset.appRgb = (pal && pal.rgb) ? pal.rgb : '';
        wrap.setAttribute('data-z-v85', 'tab');
        wrap.setAttribute('data-z-v85-active', isActive ? '1' : '0');
        wrap.setAttribute('data-z-v85-sleeping', isSleeping ? '1' : '0');
        if (pal && pal.swatch) wrap.style.setProperty('--z-app-color', pal.swatch);
        if (pal && pal.rgb) wrap.style.setProperty('--z-app-rgb', pal.rgb);
        wrap.className = `inline-flex items-center justify-between border rounded shrink-0 transition-colors overflow-hidden ${
          isActive
            ? 'btn-solid'
            : isSleeping
              ? 'bg-canvas border-line text-inksec tab-sleeping hover:border-inksec'
              : 'bg-subtle border-line text-ink hover:border-inksec'
        }`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'flex-1 min-w-0 h-[28px] px-2 text-[11.5px] font-medium flex items-center gap-1.5 text-left';
        btn.title = isSleeping
          ? `${app.name} (절전 중 · 클릭하여 즉시 복구, Ctrl+${idx + 1})`
          : `${app.name} 전환 (Ctrl+${idx + 1})`;
        btn.innerHTML = isSleeping
          ? `<span class="text-[10px] shrink-0">💤</span><span class="truncate">${escapeHtml(app.name)}</span>`
          : `<span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${pal.swatch}; box-shadow: 0 0 0 1px rgba(255,255,255,0.25);"></span><span class="truncate">${escapeHtml(app.name)}</span>`;
        btn.onclick = () => { moveTabLens(wrap); openOrSwitchApp(app.id, false); };
        wrap.appendChild(btn);

        const closeX = document.createElement('button');
        closeX.type = 'button';
        closeX.className = 'h-[28px] w-6 shrink-0 flex items-center justify-center text-[10px] opacity-65 hover:opacity-100';
        closeX.title = '닫기';
        closeX.innerText = '✕';
        closeX.onclick = (e) => closeRunningApp(app.id, e);
        wrap.appendChild(closeX);

        nav.appendChild(wrap);
      });
    }

    /* =========================================================================
       13. 대시보드 카드 렌더링
       ========================================================================= */
    function renderAppCardsDOM(filtered, sortBy, keyword) {
      const grid = document.getElementById('apps-grid');
      if (!grid) return;

      const updateBtn = document.getElementById('btn-update-all');
      const updateCountEl = document.getElementById('update-all-count');
      const pendingUpdatesCount = launcherSettings.notifyUpdates !== false
        ? appsList.filter(a => !!appUpdateAvailable[a.id]).length
        : 0;

      if (updateBtn && updateCountEl) {
        updateCountEl.innerText = pendingUpdatesCount;
        updateBtn.classList.toggle('hidden', pendingUpdatesCount === 0);
        updateBtn.classList.toggle('inline-flex', pendingUpdatesCount > 0);
      }

      if (filtered.length === 0) {
        grid.innerHTML = `
          <div class="col-span-full bg-surface border border-line p-10 text-center text-xs text-inkmuted rounded-md">
            조건에 일치하는 프로그램이 없습니다.
          </div>
        `;
        return;
      }

      const canReorder = sortBy === 'custom' && !keyword && currentFilter === 'all';
      grid.innerHTML = '';

      for (const app of filtered) {
        const isRunning = runningAppIds.has(app.id);
        const updateInfo = launcherSettings.notifyUpdates !== false ? appUpdateAvailable[app.id] : null;
        const hasNewUpdate = !!updateInfo;
        const isUpdating = updatingAppLocks.has(app.id);
        const appIndex = appsList.findIndex(a => a.id === app.id);
        const storeObj = launcherSettings.sandboxMode ? (sandboxCache[app.id] || {}) : (storageCache[app.id] || {});
        const idbObj = launcherSettings.sandboxMode ? (sandboxIdbCache[app.id] || {}) : (idbCache[app.id] || {});
        const storageSummary = formatStorageSummaryLabel(storeObj, idbObj, app.id);
        const curVer = escapeHtml(app.version==='CHECKING...'?'버전 미확인':app.version||'V1.0');
        const nextVer = hasNewUpdate ? escapeHtml(updateInfo.nextVersion || 'NEW') : '';
        const showUpdateBtn = hasNewUpdate && launcherSettings.updateMode === 'manual';

        const primaryLabel = isUpdating
          ? 'UPDATING...'
          : showUpdateBtn
            ? 'UPDATE'
            : isRunning
              ? 'RESUME'
              : 'OPEN';

        const primaryClass = (showUpdateBtn || isRunning) ? 'btn-solid' : 'btn-open-card';

        const card = document.createElement('article');
        card.className = `app-card flex flex-col ${isRunning ? 'is-running' : ''}`;
        card.setAttribute('style', getCardThemeStyleVars(app, isRunning));

        card.innerHTML = `


          <div class="card-layer px-3.5 py-2 border-b border-linelight flex items-center justify-between gap-2 font-mono text-[10px] text-inkmuted">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="font-semibold text-inksec">${curVer}</span>
              ${hasNewUpdate ? `
                <span class="text-inkmuted">→</span>
                <span class="font-bold" style="color: var(--card-accent-text);">${nextVer}</span>
              ` : ''}
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <span class="z-v50-drag-hint" title="드래그하여 카드 순서 변경" aria-hidden="true">⋮⋮</span>
              ${canReorder ? `
                <button type="button" data-move-prev="${escapeHtml(app.id)}" ${appIndex === 0 ? 'disabled' : ''} title="앞으로 이동" class="px-1 border border-linelight bg-canvas/80 hover:bg-subtle disabled:opacity-30 rounded">◀</button>
                <button type="button" data-move-next="${escapeHtml(app.id)}" ${appIndex === appsList.length - 1 ? 'disabled' : ''} title="뒤로 이동" class="px-1 border border-linelight bg-canvas/80 hover:bg-subtle disabled:opacity-30 rounded">▶</button>
              ` : ''}
              <button type="button" data-open-gh="${escapeHtml(app.id)}" title="GitHub 저장소 페이지 열기" class="hover:text-ink hover:underline ml-1 tracking-[0.04em]">GITHUB ↗</button>
            </div>
          </div>

          <div class="card-layer p-4 flex-1 flex flex-col gap-3">
            <div class="flex items-start gap-3">
              <div class="app-icon-squircle w-11 h-11 rounded-[10px] flex items-center justify-center shrink-0 text-white">
                ${SVG_ICONS[app.iconType] || SVG_ICONS.custom}
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[16px] font-extrabold tracking-[-0.02em] leading-snug">${formatAppTitleHtml(app.name)}</span>
                  
                </div>
                <div class="text-xs text-inksec mt-0.5 truncate">${escapeHtml(app.subtitle || 'Web Automation Tool')}</div>
              </div>
            </div>

            ${(isRunning || hasNewUpdate) ? `
              <div class="flex items-center gap-1.5 flex-wrap -mt-0.5">
                ${isRunning ? `
                  <span class="badge-running inline-flex items-center gap-1.5 font-mono text-[9.5px] font-bold tracking-[0.06em] px-2 py-0.5 rounded">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>RUNNING</span>
                  </span>
                ` : ''}
                ${hasNewUpdate ? `
                  <span class="badge-update inline-flex items-center font-mono text-[9.5px] font-bold tracking-[0.06em] px-2 py-0.5 rounded">
                    UPDATE AVAILABLE
                  </span>
                ` : ''}
              </div>
            ` : ''}

            <p class="text-xs text-inksec leading-relaxed">${escapeHtml(app.desc || '')}</p>

            <div class="mt-auto pt-1 flex flex-col gap-0.5 font-mono text-[10px] text-inkmuted">
              <span class="truncate" title="${escapeHtml(storageSummary)}">${escapeHtml(storageSummary)}</span>
              ${app.lastUpdated ? `<span>Last updated: ${escapeHtml(app.lastUpdated)}</span>` : ''}
            </div>
          </div>

          <div data-desk-actions class="card-layer px-3.5 pb-3.5 flex gap-1.5">
            <button type="button" data-primary-action="${escapeHtml(app.id)}" ${isUpdating ? 'disabled' : ''} class="flex-1 h-8 font-mono text-[11px] font-semibold tracking-[0.08em] border rounded ${primaryClass}">
              ${primaryLabel}
            </button>
            ${isRunning ? `
              <button type="button" data-close-app="${escapeHtml(app.id)}" title="실행 중인 프로그램 닫기" class="h-8 px-2.5 bg-red-500/10 border border-red-400/50 text-red-600 font-mono text-[11px] font-semibold hover:bg-red-600 hover:text-white hover:border-red-600 transition-colors rounded">
                CLOSE
              </button>
            ` : ''}
            <button type="button" data-open-folder="1" title="저장 폴더 열기" class="w-8 h-8 bg-surface border border-line hover:bg-subtle flex items-center justify-center text-xs transition-colors rounded">📁</button>
            <button type="button" data-edit-app="${escapeHtml(app.id)}" title="프로그램 설정·컬러 및 이름 변경" class="w-8 h-8 bg-surface border border-line hover:bg-subtle flex items-center justify-center text-xs transition-colors rounded">•••</button>
          </div>
        `;

        const prevBtn = card.querySelector('[data-move-prev]');
        if (prevBtn) prevBtn.onclick = () => moveAppOrder(app.id, -1);

        const nextBtn = card.querySelector('[data-move-next]');
        if (nextBtn) nextBtn.onclick = () => moveAppOrder(app.id, 1);

        const ghBtn = card.querySelector('[data-open-gh]');
        if (ghBtn) ghBtn.onclick = () => openAppGitHub(app.id);

        const primaryBtn = card.querySelector('[data-primary-action]');
        if (primaryBtn) {
          primaryBtn.onclick = () => {
            if (showUpdateBtn) {
              updateSingleAppCache(app.id, primaryBtn);
            } else {
              openOrSwitchApp(app.id, false);
            }
          };
        }

        const closeAppBtn = card.querySelector('[data-close-app]');
        if (closeAppBtn) closeAppBtn.onclick = (ev) => closeRunningApp(app.id, ev);

        const folderBtn = card.querySelector('[data-open-folder]');
        if (folderBtn) folderBtn.onclick = () => openDataFolder();

        const editBtn = card.querySelector('[data-edit-app]');
        if (editBtn) editBtn.onclick = () => openAppEditModal(app.id);

        grid.appendChild(card);
      }
    }

    