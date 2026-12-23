async function applySharedExcelToApp(appId, slotId, forceInputKey = null, rememberTarget = false) {
      const lockKey = `${appId}::${slotId}`;
      if (applyingSharedExcelLocks.has(lockKey)) return;

      const slot = SHARED_EXCEL_SLOTS[slotId];
      const meta = sharedExcelMeta[slotId];
      const app = appsList.find(a => a.id === appId);
      if (!slot || !meta || !app) return;

      const applyBtn = document.getElementById('btn-shared-excel-apply');
      applyingSharedExcelLocks.add(lockKey);
      if (applyBtn) applyBtn.disabled = true;

      try {
        const base64 = await loadSharedExcelPayload(slotId);
        if (!base64) {
          showToast(`[${slot.badge}] 보관된 엑셀 원본 파일을 찾지 못했습니다. 다시 업로드해 주세요.`, 'error');
          return;
        }

        const preferredInputKey = (launcherSettings.sharedExcelTargetMappings || {})[`${appId}::${slotId}`] || '';
        const allowedSlots = getAllowedExcelSlotsForApp(appId);
        const arrayBuffer = base64ToArrayBuffer(base64);

        const res = await postBridgeRequestToApp(appId, {
          type: 'ZALNET_INJECT_SHARED_EXCEL',
          slotId,
          fileName: meta.fileName,
          mimeType: meta.mimeType,
          arrayBuffer,
          forceInputKey: forceInputKey || '',
          preferredInputKey,
          positiveKeywords: slot.positiveKeywords,
          negativeKeywords: slot.negativeKeywords,
          singleSlotApp: allowedSlots.length === 1,
          autoTriggerUploadButton: false
        }, 8000, [arrayBuffer]);

        if (res && res.ok) {
          armedExcelBannerState = null;
          clearTimeout(armedBannerExpireTimer);
          meta.appliedBy = meta.appliedBy || {};
          meta.appliedBy[appId] = meta.sha256;
          const canonKey = resolveSlotAppKey(appId);
          if (canonKey) meta.appliedBy[canonKey] = meta.sha256;
          if (meta.ignoredBy) delete meta.ignoredBy[appId];
          await saveSharedExcelMeta();

          if (rememberTarget && res.matchedInputKey) {
            launcherSettings.sharedExcelTargetMappings = launcherSettings.sharedExcelTargetMappings || {};
            launcherSettings.sharedExcelInputMappings = launcherSettings.sharedExcelInputMappings || {};
            launcherSettings.sharedExcelTargetMappings[`${appId}::${slotId}`] = res.matchedInputKey;
            launcherSettings.sharedExcelInputMappings[`${appId}::${res.matchedInputKey}`] = slotId;
            await saveSettings();
            renderSharedExcelSettingsUI();
          }

          closeModal('excel-target-modal');
          refreshSharedExcelBanner();
          if (!res.armedTriggered) {
            showToast(`[${app.name}] 공용 ${slot.label}(${meta.fileName}) 적용을 완료했습니다.`);
          }
          return;
        }

        const candidateList = (res && res.candidates) || [];
        if (candidateList.length === 0) {
          armedExcelBannerState = { appId, slotId, fileName: meta.fileName };
          clearTimeout(armedBannerExpireTimer);
          armedBannerExpireTimer = setTimeout(() => {
            if (armedExcelBannerState && armedExcelBannerState.appId === appId) {
              armedExcelBannerState = null;
              refreshSharedExcelBanner();
            }
          }, 60000);
          refreshSharedExcelBanner();
          showToast(
            `[${app.name}] 자동 주입 대기 모드 활성화!\n60초 내에 화면의 [${slot.label} 업로드] 버튼을 클릭하면 '${meta.fileName}'이 자동으로 들어갑니다.`
          );
          return;
        }

        renderManualTargetPickerModal(appId, slotId, candidateList, (res && res.reason) || '');
      } finally {
        applyingSharedExcelLocks.delete(lockKey);
        if (applyBtn) applyBtn.disabled = false;
      }
    }

    async function openManualTargetPickerForSlot(appId, slotId) {
      const scanRes = await postBridgeRequestToApp(appId, {
        type: 'ZALNET_SCAN_EXCEL_INPUTS'
      });
      renderManualTargetPickerModal(appId, slotId, (scanRes && scanRes.candidates) || [], '');
    }

    function renderManualTargetPickerModal(appId, slotId, candidates, reason) {
      pendingTargetSelection = { appId, slotId };
      const slot = SHARED_EXCEL_SLOTS[slotId];
      const meta = sharedExcelMeta[slotId];
      const app = appsList.find(a => a.id === appId);
      if (!slot || !meta || !app) return;

      const titleEl = document.getElementById('excel-target-modal-title');
      const descEl = document.getElementById('excel-target-modal-desc');
      const listEl = document.getElementById('excel-target-candidates');
      const rememberCb = document.getElementById('excel-target-remember');
      const rescanBtn = document.getElementById('btn-excel-target-rescan');
      const dlBtn = document.getElementById('btn-excel-target-download');

      titleEl.innerText = `📥 [${app.name}] ${slot.label} 업로드 창 선택`;
      if (candidates.length === 0) {
        descEl.innerText =
          `'${app.name}'의 현재 화면에서 엑셀 업로드 창을 찾지 못했습니다.\n앱 내부에서 엑셀 업로드 탭으로 이동하거나 업로드 버튼을 눌러 활성화한 뒤 [↻ 업로드 창 다시 검색]을 눌러 주세요.`;
      } else {
        descEl.innerText =
          `'${meta.fileName}' 파일을 주입할 '${app.name}' 내부의 엑셀 업로드 창을 선택해 주세요. 한 번 기억해 두면 다음부터는 1클릭으로 자동 적용됩니다.`;
      }

      const savedKey = (launcherSettings.sharedExcelTargetMappings || {})[`${appId}::${slotId}`] || '';
      listEl.innerHTML = '';

      if (candidates.length === 0) {
        listEl.innerHTML = `
          <div class="border border-line bg-canvas p-3 text-inkmuted text-center rounded">
            감지된 엑셀 업로드 창 없음 (${escapeHtml(reason || 'NO_INPUT_FOUND')})
          </div>
        `;
      } else {
        candidates.forEach((cand) => {
          const isSaved = savedKey && cand.inputKey === savedKey;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `w-full text-left border px-3 py-2.5 rounded transition-colors flex items-center justify-between gap-2 ${
            isSaved ? 'border-artblue bg-artbluebg' : 'border-line bg-canvas hover:bg-subtle'
          }`;
          btn.innerHTML = `
            <div class="min-w-0">
              <div class="font-semibold text-ink truncate">${escapeHtml(cand.inputLabel || cand.inputKey)}</div>
              <div class="font-mono text-[10px] text-inkmuted truncate mt-0.5">
                ${escapeHtml(cand.inputKey)}${cand.accept ? ` · accept: ${escapeHtml(cand.accept)}` : ''}${isSaved ? ' · [기억됨]' : ''}
              </div>
            </div>
            <span class="font-mono text-[10px] px-2 py-1 btn-solid rounded shrink-0">여기에 적용</span>
          `;
          btn.onclick = () => {
            const remember = !!(rememberCb && rememberCb.checked);
            applySharedExcelToApp(appId, slotId, cand.inputKey, remember);
          };
          listEl.appendChild(btn);
        });
      }

      rescanBtn.onclick = () => openManualTargetPickerForSlot(appId, slotId);
      dlBtn.onclick = () => downloadSharedExcelRawFile(slotId);

      openModal('excel-target-modal');
    }

    async function downloadSharedExcelRawFile(slotId) {
      const meta = sharedExcelMeta[slotId];
      if (!meta) return;
      const base64 = await loadSharedExcelPayload(slotId);
      if (!base64) {
        showToast('원본 파일 데이터를 찾을 수 없습니다.', 'error');
        return;
      }
      await handleChildDownloadMessage({
        fileName: meta.fileName,
        mimeType: meta.mimeType,
        base64
      });
    }

    async function handleManualVaultUpload(slotId, event) {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      if (!file) return;
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const sha256 = await computeBytesHash(bytes);
        const base64 = uint8ToBase64(bytes);
        await registerSharedExcelToSlot(slotId, {
          appId: '',
          sourceLabel: '설정 직접 등록',
          fileName: file.name,
          mimeType: file.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          size: file.size || 0,
          base64,
          sha256,
          inputKey: '',
          inputLabel: ''
        }, false);
      } catch (e) {
        showToast(`원본 파일 등록 오류: ${e.message}`, 'error');
      }
    }

    async function clearAllSharedExcelMappings() {
      const ok = await showConfirm(
        '기억된 업로드 창 매핑 초기화',
        '기억해 둔 공용 엑셀 업로드 창 매핑을 모두 초기화할까요?\n(다음 업로드 또는 적용 시 다시 선택할 수 있습니다.)'
      );
      if (!ok) return;
      launcherSettings.sharedExcelInputMappings = {};
      launcherSettings.sharedExcelTargetMappings = {};
      await saveSettings();
      renderSharedExcelSettingsUI();
      showToast('공용 엑셀 업로드 창 매핑이 모두 초기화되었습니다.');
    }

    function renderSharedExcelSettingsUI() {
      if(prefState.page!=='excel')return;
      const slotsBox = document.getElementById('settings-shared-excel-slots');
      const mapBox = document.getElementById('settings-shared-excel-mappings');
      if (!slotsBox || !mapBox) return;

      slotsBox.innerHTML = '';
      Object.values(SHARED_EXCEL_SLOTS).forEach(slot => {
        const meta = sharedExcelMeta[slot.id];
        const appPairLabel = slot.apps.map(id => {
          const found = appsList.find(a => a.id === id);
          return found ? found.name : id;
        }).join(' ↔ ');

        const card = document.createElement('div');
        card.className = 'border border-line bg-canvas px-3 py-2.5 rounded flex flex-col gap-2';
        card.innerHTML = `
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="font-mono text-[9.5px] font-bold px-1.5 py-0.5 bg-artbluebg text-artblue border border-artblue/30 rounded shrink-0">${slot.badge}</span>
              <span class="text-xs font-semibold text-ink">${appPairLabel}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <label class="h-7 px-2.5 bg-surface border border-line text-[11px] font-medium hover:bg-subtle flex items-center cursor-pointer rounded">
                <span>직접 등록</span>
                <input type="file" accept=".xlsx,.xls,.xlsm,.xlsb,.csv" class="hidden" data-manual-vault-upload="${slot.id}" />
              </label>
              ${meta ? `<button type="button" data-dl-vault="${slot.id}" class="h-7 px-2.5 bg-surface border border-line text-[11px] font-medium hover:bg-subtle rounded">저장</button>` : ''}
              ${meta ? `<button type="button" data-clear-vault="${slot.id}" class="h-7 px-2.5 bg-surface border border-red-400/60 text-red-600 text-[11px] font-medium hover:bg-red-600 hover:text-white rounded">비우기</button>` : ''}
            </div>
          </div>
          <div class="font-mono text-[10.5px] text-inksec truncate">
            ${meta
              ? `${escapeHtml(meta.fileName)} · ${formatFileSizeShort(meta.size)} · ${escapeHtml(meta.sourceAppName)} (${escapeHtml(meta.uploadedTimeLabel || '')})`
              : '보관된 원본 파일 없음'}
          </div>
          ${(meta && Array.isArray(meta.history) && meta.history.length > 1) ? `
            <div class="border-t border-linelight pt-1.5 flex flex-col gap-1">
              <div class="font-mono text-[9.5px] text-inkmuted">최근 이력 (1클릭 복원):</div>
              ${meta.history.slice(1).map(h => `
                <div class="flex items-center justify-between gap-2 text-[10px] font-mono text-inksec">
                  <span class="truncate">${escapeHtml(h.fileName)} (${escapeHtml(h.uploadedTimeLabel || '')})</span>
                  <button type="button" data-restore-hist-slot="${slot.id}" data-restore-hist-hash="${escapeHtml(h.sha256)}" class="px-1.5 py-0.5 bg-surface border border-line text-ink hover:bg-subtle rounded shrink-0">복원</button>
                </div>
              `).join('')}
            </div>
          ` : ''}
        `;
        card.querySelectorAll('[data-restore-hist-slot]').forEach(btn => {
          btn.onclick = () => restoreSharedExcelFromHistory(btn.getAttribute('data-restore-hist-slot'), btn.getAttribute('data-restore-hist-hash'));
        });
        const upInput = card.querySelector('[data-manual-vault-upload]');
        if (upInput) upInput.onchange = (ev) => handleManualVaultUpload(slot.id, ev);
        const dlBtn = card.querySelector('[data-dl-vault]');
        if (dlBtn) dlBtn.onclick = () => downloadSharedExcelRawFile(slot.id);
        const clrBtn = card.querySelector('[data-clear-vault]');
        if (clrBtn) clrBtn.onclick = () => clearSharedExcelSlot(slot.id);

        slotsBox.appendChild(card);
      });

      const inMaps = launcherSettings.sharedExcelInputMappings || {};
      const tgtMaps = launcherSettings.sharedExcelTargetMappings || {};
      const entries = [];
      Object.entries(inMaps).forEach(([k, val]) => {
        const [aId, ...rest] = k.split('::');
        const iKey = rest.join('::');
        const app = appsList.find(a => a.id === aId);
        const slotLabel = val === 'ignore' ? '공유 제외' : (SHARED_EXCEL_SLOTS[val] ? SHARED_EXCEL_SLOTS[val].badge : val);
        entries.push({ kind: 'input', key: k, label: `[캡처] ${app ? app.name : aId} (${iKey}) → ${slotLabel}` });
      });
      Object.entries(tgtMaps).forEach(([k, iKey]) => {
        const [aId, sId] = k.split('::');
        const app = appsList.find(a => a.id === aId);
        const slotLabel = SHARED_EXCEL_SLOTS[sId] ? SHARED_EXCEL_SLOTS[sId].badge : sId;
        entries.push({ kind: 'target', key: k, label: `[적용] ${slotLabel} → ${app ? app.name : aId} (${iKey})` });
      });

      if (entries.length === 0) {
        mapBox.innerHTML = '<span class="text-inkmuted">아직 기억된 업로드 창 매핑이 없습니다.</span>';
      } else {
        mapBox.innerHTML = '';
        entries.forEach(entry => {
          const row = document.createElement('div');
          row.className = 'flex items-center justify-between gap-2 bg-canvas border border-linelight px-2 py-1 rounded';
          row.innerHTML = `
            <span class="font-mono text-[10px] truncate">${escapeHtml(entry.label)}</span>
            <button type="button" class="text-[10px] text-inkmuted hover:text-red-600 px-1 shrink-0">✕</button>
          `;
          row.querySelector('button').onclick = async () => {
            if (entry.kind === 'input') {
              delete launcherSettings.sharedExcelInputMappings[entry.key];
            } else {
              delete launcherSettings.sharedExcelTargetMappings[entry.key];
            }
            await saveSettings();
            renderSharedExcelSettingsUI();
          };
          mapBox.appendChild(row);
        });
      }
    }

    /* =========================================================================
       16. 런처 즉시 부트스트랩 실행
       ========================================================================= */
    