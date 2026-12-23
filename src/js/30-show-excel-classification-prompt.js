function showExcelClassificationPrompt(capturedObj) {
      pendingClassification = capturedObj;
      const bar = document.getElementById('shared-excel-classify-bar');
      const descEl = document.getElementById('classify-bar-desc');
      const actionsEl = document.getElementById('classify-bar-actions');
      const rememberWrap = document.getElementById('classify-remember-wrap');
      const rememberCb = document.getElementById('classify-remember-checkbox');
      const hintEl = document.getElementById('classify-input-hint');
      if (!bar || !descEl || !actionsEl) return;

      const app = appsList.find(a => a.id === capturedObj.appId);
      const appName = app ? app.name : capturedObj.appId;
      descEl.innerText = `[${appName}]에서 업로드한 '${capturedObj.fileName}' (${formatFileSizeShort(capturedObj.size)})을 공용 엑셀로 공유할까요?`;

      if (rememberWrap && rememberCb) {
        const hasKey = !!capturedObj.inputKey && !capturedObj.inputKey.startsWith('lbl:파일업로드창');
        rememberWrap.classList.toggle('hidden', !hasKey);
        rememberWrap.classList.toggle('flex', hasKey);
        rememberCb.checked = hasKey;
      }
      if (hintEl) {
        hintEl.innerText = capturedObj.inputLabel ? `창: ${capturedObj.inputLabel}` : '';
      }

      actionsEl.innerHTML = '';
      capturedObj.allowedSlots.forEach(slot => {
        const peerText = slot.apps.map(id => {
          const found = appsList.find(a => a.id === id);
          return found ? found.name.replace(/\s.*/, '') : id;
        }).join('↔');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'h-7 px-3 btn-solid border text-[11px] font-semibold rounded';
        btn.innerText = `${slot.label} 공용 등록 (${peerText})`;
        btn.onclick = () => {
          const remember = !!(rememberCb && rememberCb.checked && capturedObj.inputKey);
          registerSharedExcelToSlot(slot.id, capturedObj, remember);
        };
        actionsEl.appendChild(btn);
      });

      if (capturedObj.inputKey && !capturedObj.inputKey.startsWith('lbl:파일업로드창')) {
        const neverBtn = document.createElement('button');
        neverBtn.type = 'button';
        neverBtn.className = 'h-7 px-2.5 bg-surface border border-red-400/50 text-red-600 text-[11px] font-medium hover:bg-red-600 hover:text-white rounded';
        neverBtn.innerText = '이 창은 공유 제외';
        neverBtn.onclick = async () => {
          launcherSettings.sharedExcelInputMappings = launcherSettings.sharedExcelInputMappings || {};
          launcherSettings.sharedExcelInputMappings[`${capturedObj.appId}::${capturedObj.inputKey}`] = 'ignore';
          await saveSettings();
          dismissPendingExcelClassification();
          renderSharedExcelSettingsUI();
          showToast('이 업로드 창을 공용 엑셀 공유에서 영구 제외했습니다. (설정에서 해제 가능)');
        };
        actionsEl.appendChild(neverBtn);
      }

      const ignoreBtn = document.createElement('button');
      ignoreBtn.type = 'button';
      ignoreBtn.className = 'h-7 px-2.5 bg-surface border border-line text-inksec text-[11px] hover:bg-subtle rounded';
      ignoreBtn.innerText = '이번엔 공유 안 함';
      ignoreBtn.onclick = () => {
        dismissPendingExcelClassification();
      };
      actionsEl.appendChild(ignoreBtn);

      bar.classList.remove('hidden');
      bar.classList.add('flex');
    }

    function dismissPendingExcelClassification() {
      pendingClassification = null;
      const bar = document.getElementById('shared-excel-classify-bar');
      if (bar) {
        bar.classList.add('hidden');
        bar.classList.remove('flex');
      }
    }

    function getPendingSharedExcelSlotsForApp(appId) {
      if (launcherSettings.sharedExcelEnabled === false) return [];
      if (!appId || appId === 'dashboard' || appId === 'settings') return [];

      const allowed = getAllowedExcelSlotsForApp(appId);
      const canonKey = resolveSlotAppKey(appId);
      const pending = [];
      for (const slot of allowed) {
        const meta = sharedExcelMeta[slot.id];
        if (!meta || !meta.sha256) continue;
        if (meta.appliedBy && (meta.appliedBy[appId] === meta.sha256 || (canonKey && meta.appliedBy[canonKey] === meta.sha256))) continue;
        if (meta.ignoredBy && (meta.ignoredBy[appId] === meta.sha256 || (canonKey && meta.ignoredBy[canonKey] === meta.sha256))) continue;
        pending.push({ slot, meta });
      }
      pending.sort((a, b) => (b.meta.uploadedAt || '').localeCompare(a.meta.uploadedAt || ''));
      return pending;
    }

    function refreshSharedExcelBanner() {
      const banner = document.getElementById('shared-excel-banner');
      if (!banner) return;

      const badgeEl = document.getElementById('shared-excel-banner-badge');
      const textEl = document.getElementById('shared-excel-banner-text');
      const applyBtn = document.getElementById('btn-shared-excel-apply');
      const pickBtn = document.getElementById('btn-shared-excel-pick-input');
      const cancelArmBtn = document.getElementById('btn-shared-excel-cancel-arm');
      const ignoreBtn = document.getElementById('btn-shared-excel-ignore');

      /* 현재 화면에서 동적 업로드 클릭 대기(ARMED) 중인 경우 안내 상태 표시 */
      if (armedExcelBannerState && armedExcelBannerState.appId === activeViewId) {
        const slot = SHARED_EXCEL_SLOTS[armedExcelBannerState.slotId];
        const meta = slot ? sharedExcelMeta[slot.id] : null;
        const currentApp = appsList.find(a => a.id === activeViewId);
        const currentAppName = currentApp ? currentApp.name : activeViewId;

        if (slot && meta) {
          badgeEl.innerText = `⏳ ${slot.badge} 대기 중`;
          textEl.innerText = `아래 [${currentAppName}] 화면에서 [${slot.label} 업로드] 버튼을 클릭하면 '${meta.fileName}'이 자동으로 주입됩니다.`;
          applyBtn.classList.add('hidden');
          pickBtn.classList.add('hidden');
          ignoreBtn.classList.add('hidden');
          if (cancelArmBtn) {
            cancelArmBtn.classList.remove('hidden');
            cancelArmBtn.onclick = () => {
              disarmDynamicExcelInjectForApp(activeViewId);
              armedExcelBannerState = null;
              refreshSharedExcelBanner();
              showToast('공용 엑셀 자동 주입 대기를 취소했습니다.');
            };
          }
          banner.classList.remove('hidden');
          banner.classList.add('flex');
          return;
        }
        armedExcelBannerState = null;
      }

      applyBtn.classList.remove('hidden');
      pickBtn.classList.remove('hidden');
      ignoreBtn.classList.remove('hidden');
      if (cancelArmBtn) cancelArmBtn.classList.add('hidden');

      const pendingList = getPendingSharedExcelSlotsForApp(activeViewId);
      if (pendingList.length === 0) {
        banner.classList.add('hidden');
        banner.classList.remove('flex');
        return;
      }

      const { slot, meta } = pendingList[0];
      const currentApp = appsList.find(a => a.id === activeViewId);
      const currentAppName = currentApp ? currentApp.name : activeViewId;
      const extraHint = pendingList.length > 1 ? ` (+${pendingList.length - 1}건 대기)` : '';

      badgeEl.innerText = slot.badge;
      textEl.innerText =
        `${meta.sourceAppName}에서 새 ${slot.label}(${meta.fileName} · ${meta.uploadedTimeLabel || ''})가 준비되었습니다.${extraHint}`;

      applyBtn.innerText = `${currentAppName}에 적용`;
      applyBtn.onclick = () => applySharedExcelToApp(activeViewId, slot.id, null, false);

      pickBtn.onclick = () => openManualTargetPickerForSlot(activeViewId, slot.id);

      ignoreBtn.onclick = () => ignoreSharedExcelForApp(activeViewId, slot.id);

      banner.classList.remove('hidden');
      banner.classList.add('flex');
    }

    async function ignoreSharedExcelForApp(appId, slotId) {
      if (armedExcelBannerState && armedExcelBannerState.appId === appId) {
        disarmDynamicExcelInjectForApp(appId);
        armedExcelBannerState = null;
      }
      const meta = sharedExcelMeta[slotId];
      if (!meta) return;
      meta.ignoredBy = meta.ignoredBy || {};
      meta.ignoredBy[appId] = meta.sha256;
      await saveSharedExcelMeta();
      refreshSharedExcelBanner();
      showToast('이번 공용 엑셀 알림을 무시했습니다. (새 파일 업로드 시 다시 안내됩니다.)');
    }

    function postBridgeRequestToApp(appId, payload, timeoutMs = 4000, transferables = []) {
      const frame = document.getElementById(`frame-${appId}`);
      if (!frame || !frame.contentWindow) {
        return Promise.resolve({ ok: false, reason: 'FRAME_NOT_READY', candidates: [] });
      }
      const requestId = `excel_req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          pendingExcelBridgeRequests.delete(requestId);
          resolve({ ok: false, reason: 'TIMEOUT', candidates: [] });
        }, timeoutMs);

        pendingExcelBridgeRequests.set(requestId, { resolve, timer });
        try {
          if (Array.isArray(transferables) && transferables.length > 0) {
            frame.contentWindow.postMessage({ ...payload, requestId }, '*', transferables);
          } else {
            frame.contentWindow.postMessage({ ...payload, requestId }, '*');
          }
        } catch (e) {
          clearTimeout(timer);
          pendingExcelBridgeRequests.delete(requestId);
          resolve({ ok: false, reason: e.message || 'POST_ERROR', candidates: [] });
        }
      });
    }

    async function armDynamicExcelInjectForApp(appId, slotId) {
      const meta = sharedExcelMeta[slotId];
      if (!meta) return;
      const base64 = await loadSharedExcelPayload(slotId);
      if (!base64) return;
      const frame = document.getElementById(`frame-${appId}`);
      if (!frame || !frame.contentWindow) return;
      try {
        frame.contentWindow.postMessage({
          type: 'ZALNET_ARM_EXCEL_INJECT',
          slotId,
          fileName: meta.fileName,
          mimeType: meta.mimeType,
          base64
        }, '*');
      } catch (_) {}
    }

    function disarmDynamicExcelInjectForApp(appId) {
      if (armedExcelBannerState && armedExcelBannerState.appId === appId) {
        armedExcelBannerState = null;
        clearTimeout(armedBannerExpireTimer);
      }
      const frame = document.getElementById(`frame-${appId}`);
      if (!frame || !frame.contentWindow) return;
      try {
        frame.contentWindow.postMessage({ type: 'ZALNET_DISARM_EXCEL_INJECT' }, '*');
      } catch (_) {}
    }

    async function handleArmedInjectSuccess(msg) {
      const { appId, slotId, matchedInputKey } = msg;
      const slot = SHARED_EXCEL_SLOTS[slotId];
      const meta = sharedExcelMeta[slotId];
      const app = appsList.find(a => a.id === appId);
      if (armedExcelBannerState && armedExcelBannerState.appId === appId) {
        armedExcelBannerState = null;
        clearTimeout(armedBannerExpireTimer);
      }
      if (!slot || !meta || !app) return;

      meta.appliedBy = meta.appliedBy || {};
      meta.appliedBy[appId] = meta.sha256;
      const canonKey = resolveSlotAppKey(appId);
      if (canonKey) meta.appliedBy[canonKey] = meta.sha256;
      if (meta.ignoredBy) delete meta.ignoredBy[appId];
      await saveSharedExcelMeta();

      if (matchedInputKey && !matchedInputKey.startsWith('lbl:파일업로드창')) {
        launcherSettings.sharedExcelTargetMappings = launcherSettings.sharedExcelTargetMappings || {};
        launcherSettings.sharedExcelInputMappings = launcherSettings.sharedExcelInputMappings || {};
        launcherSettings.sharedExcelTargetMappings[`${appId}::${slotId}`] = matchedInputKey;
        launcherSettings.sharedExcelInputMappings[`${appId}::${matchedInputKey}`] = slotId;
        await saveSettings();
        renderSharedExcelSettingsUI();
      }

      closeModal('excel-target-modal');
      refreshSharedExcelBanner();
      showToast(`[${app.name}] 공용 ${slot.label}(${meta.fileName}) 자동 주입 완료!`);
    }

    