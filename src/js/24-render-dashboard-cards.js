function renderDashboardCards() {
      const searchEl = document.getElementById('search-input');
      const sortEl = document.getElementById('sort-select');
      const keyword = searchEl ? searchEl.value.trim().toLowerCase() : '';
      const sortBy = sortEl ? sortEl.value : 'custom';

      const totalEl = document.getElementById('total-count');
      const runningEl = document.getElementById('running-count');
      if (totalEl) totalEl.innerText = appsList.length;
      if (runningEl) runningEl.innerText = runningAppIds.size;
      updateUpdateModePill();
      updateAutoBackupStatusUI();

      const getFilteredApps = () => {
        let list = appsList.filter(app => {
          if (currentFilter === 'running' && !runningAppIds.has(app.id)) return false;
          if (
            keyword &&
            !app.name.toLowerCase().includes(keyword) &&
            !(app.desc || '').toLowerCase().includes(keyword) &&
            !(app.category || '').toLowerCase().includes(keyword) && !(app.subtitle || '').toLowerCase().includes(keyword)
          ) return false;
          return true;
        });
        if (sortBy === 'name') {
          list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'ko'));
        }
        return list;
      };

      const initialFiltered = getFilteredApps();
      renderAppCardsDOM(initialFiltered, sortBy, keyword);
      return initialFiltered;
    }

    async function renderDashboard() {
      const renderToken=++dashboardRenderSeq;
      if (activeViewId!=='dashboard') return;
      const initialFiltered=renderDashboardCards();
      try {

        await refreshExistingDiskIdbList();
        let needsCardRefresh = false;
        for (const app of initialFiltered) {
          if (renderToken!==dashboardRenderSeq || activeViewId!=='dashboard') return;
          const hadStoreCache = !!(launcherSettings.sandboxMode ? sandboxCache[app.id] : storageCache[app.id]);
          await preloadAppStorage(app.id);
          if (!hadStoreCache) needsCardRefresh = true;
        }

        if (renderToken !== dashboardRenderSeq || activeViewId!=='dashboard') return;
        if (needsCardRefresh) {
          renderDashboardCards();
        }
      } catch (e) {}
    }

    async function moveAppOrder(appId, delta) {
      const idx = appsList.findIndex(a => a.id === appId);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= appsList.length) return;
      const [moved] = appsList.splice(idx, 1);
      appsList.splice(targetIdx, 0, moved);
      await saveLauncherConfig();
      renderQuickTabs();
      await renderDashboard();
    }

    function setFilter(filter) {
      currentFilter = filter;
      const tabAll = document.getElementById('tab-all');
      const tabRun = document.getElementById('tab-running');
      if (filter === 'all') {
        tabAll.className = 'h-8 px-3.5 font-mono text-[11px] font-semibold border btn-solid tracking-[0.04em] rounded';
        tabRun.className = 'h-8 px-3.5 font-mono text-[11px] font-semibold border border-line bg-surface text-inksec hover:text-ink tracking-[0.04em] rounded';
      } else {
        tabRun.className = 'h-8 px-3.5 font-mono text-[11px] font-semibold border btn-solid tracking-[0.04em] rounded';
        tabAll.className = 'h-8 px-3.5 font-mono text-[11px] font-semibold border border-line bg-surface text-inksec hover:text-ink tracking-[0.04em] rounded';
      }
      renderDashboardCards();
    }

    function applyViewModeUI(mode) {
      const grid = document.getElementById('apps-grid');
      const btnGrid = document.getElementById('btn-view-grid');
      const btnList = document.getElementById('btn-view-list');
      if (!grid) return;

      if (mode === 'list') {
        grid.className = 'grid grid-cols-1 gap-3';
        if (btnList) btnList.className = 'h-8 w-8 border border-l-0 border-line btn-solid flex items-center justify-center text-xs transition-colors rounded-r';
        if (btnGrid) btnGrid.className = 'h-8 w-8 border border-line bg-surface text-inksec hover:bg-subtle flex items-center justify-center text-xs transition-colors rounded-l';
      } else {
        grid.className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4';
        if (btnGrid) btnGrid.className = 'h-8 w-8 border border-line btn-solid flex items-center justify-center text-xs transition-colors rounded-l';
        if (btnList) btnList.className = 'h-8 w-8 border border-l-0 border-line bg-surface text-inksec hover:bg-subtle flex items-center justify-center text-xs transition-colors rounded-r';
      }
    }

    async function toggleViewMode(mode) {
      launcherSettings.viewMode = mode;
      applyViewModeUI(mode);
      renderDashboardCards();
      await saveSettings();
    }

    async function openDataFolder() {
      const dataDir = await getDataDir();
      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          await tauri.core.invoke('open_folder', { path: dataDir });
          showToast('저장 폴더를 열었습니다.');
          return;
        } catch (e) {
          showToast(`폴더 열기 오류: ${e}`, 'error');
          return;
        }
      }
      showToast('현재 웹 프리뷰 모드입니다. EXE 설치 시 저장 폴더가 열립니다.');
    }

    async function toggleFocusFullscreen(forceState) {
      const isCurrentlyFull = document.body.classList.contains('focus-fullscreen');
      const nextState = typeof forceState === 'boolean' ? forceState : !isCurrentlyFull;
      document.body.classList.toggle('focus-fullscreen', nextState);

      try {
        const tauri = getTauri();
        if (tauri && tauri.window) {
          const win = tauri.window.getCurrentWindow();
          await win.setFullscreen(nextState);
        }
      } catch (e) {}
    }

    function handleLauncherShortcut(key, ctrlOrMeta) {
      if (key === 'F11') {
        toggleFocusFullscreen();
      } else if (key === 'Escape') {
        const openModalIds = ['confirm-modal', 'excel-target-modal', 'edit-modal', 'backup-modal'];
        for (const mId of openModalIds) {
          const mEl = document.getElementById(mId);
          if (mEl && !mEl.classList.contains('hidden')) {
            closeModal(mId);
            return;
          }
        }
        if (pendingClassification) {
          dismissPendingExcelClassification();
          return;
        }
        if (document.body.classList.contains('focus-fullscreen')) {
          toggleFocusFullscreen(false);
        }
      } else if (ctrlOrMeta && key === '0') {
        showDashboard();
      } else if (ctrlOrMeta && key >= '1' && key <= '9') {
        const idx = parseInt(key, 10) - 1;
        const targetId = openTabOrder[idx];
        if (targetId) {
          openOrSwitchApp(targetId, false);
        }
      }
    }

    window.addEventListener('keydown', (e) => {
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      if (e.key === 'F11' || (ctrlOrMeta && e.key >= '0' && e.key <= '9')) {
        e.preventDefault();
      }
      handleLauncherShortcut(e.key, ctrlOrMeta);
    });

    /* =========================================================================
       14. 모달 제어 및 프로그램 추가·수정·삭제
       ========================================================================= */
    function openModal(id) {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.remove('hidden');
      el.classList.add('flex');
    }

    function closeModal(id) {
      const el = document.getElementById(id);
      if (!el) return;
      if(id==='confirm-modal'&&document.getElementById('confirm-cancel-btn').onclick){
        document.getElementById('confirm-cancel-btn').click();return;
      }
      el.classList.add('hidden');
      el.classList.remove('flex');
      if(id==='backup-modal')el.returnTo?.focus?.({preventScroll:true});
      if (id === 'excel-target-modal' && pendingTargetSelection && pendingTargetSelection.appId) {
        disarmDynamicExcelInjectForApp(pendingTargetSelection.appId);
        pendingTargetSelection = null;
      }
    }

    ['edit-modal', 'backup-modal', 'confirm-modal', 'excel-target-modal'].forEach(modalId => {
      const overlay = document.getElementById(modalId);
      if (overlay) {
        overlay.addEventListener('click', (e) => {
          if (e.target === overlay) closeModal(modalId);
        });
      }
    });

    function renderColorPicker(selectedKey) {
      const container = document.getElementById('edit-app-color-picker');
      const hiddenInput = document.getElementById('edit-app-color');
      const activeKey = APP_COLOR_PALETTE[selectedKey] ? selectedKey : 'indigo';
      hiddenInput.value = activeKey;
      container.innerHTML = '';

      Object.entries(APP_COLOR_PALETTE).forEach(([key, pal]) => {
        const isSelected = key === activeKey;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.title = pal.label;
        btn.className = `w-7 h-7 rounded-[7px] flex items-center justify-center transition-transform ${
          isSelected ? 'ring-2 ring-offset-2 ring-ink scale-105' : 'opacity-80 hover:opacity-100 hover:scale-105'
        }`;
        btn.style.background = pal.iconBg;
        btn.innerHTML = isSelected ? '<span class="text-white text-xs font-bold">✓</span>' : '';
        btn.onclick = () => renderColorPicker(key);
        container.appendChild(btn);
      });
    }

    function openAppEditModal(appId) {
      const app = appsList.find(a => a.id === appId);
      if (!app) return;
      document.getElementById('edit-modal-title').innerText = '프로그램 정보·컬러 및 이름 변경';
      document.getElementById('edit-app-id').value = app.id;
      document.getElementById('edit-app-url').value = app.rawUrl;
      document.getElementById('edit-app-name').value = app.name;
      document.getElementById('edit-app-category').value = app.category || 'CUSTOM';
      document.getElementById('edit-app-subtitle').value = app.subtitle || '';
      document.getElementById('edit-app-desc').value = app.desc || '';
      document.getElementById('edit-app-version').value = app.versionManual ? (app.version || 'V1.0') : 'AUTO';
      document.getElementById('edit-app-exclude-backup').checked = isBackupExcludedApp(app.id);
      renderColorPicker(app.accentColor || 'indigo');
      document.getElementById('btn-reload-source').style.display = 'inline-block';
      document.getElementById('btn-delete-app').style.display = 'inline-block';
      const rbBtn = document.getElementById('btn-rollback-source');
      if (rbBtn) {
        rbBtn.classList.add('hidden');
        readAppPrevHtmlCache(app.id).then((prev) => {
          if (document.getElementById('edit-app-id').value === app.id && prev) {
            rbBtn.classList.remove('hidden');
          }
        }).catch(() => {});
      }
      openModal('edit-modal');
    }

    