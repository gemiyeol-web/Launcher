function uint8ToBase64(bytes) {
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
      }
      return btoa(binary);
    }

    function base64ToArrayBuffer(b64) {
      const binary = atob(String(b64 || ''));
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
      return bytes.buffer;
    }

    async function saveSharedExcelPayload(slotId, base64, sha256) {
      delete sharedExcelMemoryPayloads[slotId];
      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          const dir = await getSharedExcelDir();
          const filePath = await tauri.path.join(dir, `${slotId}_latest.b64`);
          await nativeWriteText(filePath, base64);
          return;
        } catch (e) {
          console.warn(`[ZALNET] ${slotId} 공용 엑셀 디스크 저장 오류:`, e);
        }
      }
      await writeVaultBrowserPayload(slotId, base64);
    }

    async function loadSharedExcelPayload(slotId) {
      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          const dir = await getSharedExcelDir();
          const filePath = await tauri.path.join(dir, `${slotId}_latest.b64`);
          const b64 = await nativeReadText(filePath);
          if (b64) return b64;
        } catch (_) {}
      }
      return await readVaultBrowserPayload(slotId);
    }

    async function clearSharedExcelSlot(slotId) {
      const slot = SHARED_EXCEL_SLOTS[slotId];
      if (!slot) return;
      sharedExcelMeta[slotId] = null;
      delete sharedExcelMemoryPayloads[slotId];
      await saveSharedExcelMeta();
      if (isTauriEnv()) {
        try {
          const tauri = getTauri();
          const dir = await getSharedExcelDir();
          const filePath = await tauri.path.join(dir, `${slotId}_latest.b64`);
          await nativeRemoveFile(filePath);
        } catch (_) {}
      }
      await deleteVaultBrowserPayload(slotId);
      refreshSharedExcelBanner();
      renderSharedExcelSettingsUI();
      showToast(`[${slot.badge}] 보관된 공용 엑셀 파일을 비웠습니다.`);
    }

    function resolveSlotAppKey(appId) {
      if (!appId) return '';
      if (appId === 'report' || appId === 'balju' || appId === 'coupang') return appId;
      const app = appsList.find(a => a.id === appId);
      if (!app) return appId;
      if (app.iconType === 'report' || app.iconType === 'balju' || app.iconType === 'coupang') {
        return app.iconType;
      }
      const url = String(app.rawUrl || '').toLowerCase();
      if (url.includes('/coupang/')) return 'coupang';
      if (url.includes('/balju/')) return 'balju';
      if (url.includes('/report/')) return 'report';
      return appId;
    }

    function getAllowedExcelSlotsForApp(appId) {
      const canonical = resolveSlotAppKey(appId);
      return Object.values(SHARED_EXCEL_SLOTS).filter(slot => slot.apps.includes(appId) || slot.apps.includes(canonical));
    }

    function resolveSharedExcelSlotAutomatically(appId, fileName, descriptor, allowedSlots) {
      const allowedIds = allowedSlots.map(s => s.id);
      const inputKey = descriptor && descriptor.inputKey ? descriptor.inputKey : '';

      if (descriptor && descriptor.explicitSlot && allowedIds.includes(descriptor.explicitSlot)) {
        return { action: 'slot', slotId: descriptor.explicitSlot };
      }

      const customExcludes = Array.isArray(launcherSettings.sharedExcelExcludeKeywords)
        ? launcherSettings.sharedExcelExcludeKeywords
        : [];
      if (customExcludes.length > 0) {
        const checkHay = `${fileName || ''} ${(descriptor && descriptor.inputLabel) || ''}`.toLowerCase();
        if (customExcludes.some(kw => kw && checkHay.includes(String(kw).toLowerCase()))) {
          return { action: 'ignore' };
        }
      }

      if (inputKey && launcherSettings.sharedExcelInputMappings) {
        const mapped = launcherSettings.sharedExcelInputMappings[`${appId}::${inputKey}`];
        if (mapped === 'ignore') return { action: 'ignore' };
        if (mapped && allowedIds.includes(mapped)) {
          return { action: 'slot', slotId: mapped };
        }
      }

      const haystack = `${(descriptor && descriptor.id) || ''} ${(descriptor && descriptor.name) || ''} ${(descriptor && descriptor.inputLabel) || ''} ${fileName || ''}`.toLowerCase();
      const scored = allowedSlots.map(slot => {
        let pos = 0;
        let neg = 0;
        for (const kw of slot.positiveKeywords) {
          if (haystack.includes(kw.toLowerCase())) pos++;
        }
        for (const kw of slot.negativeKeywords) {
          if (haystack.includes(kw.toLowerCase())) neg++;
        }
        return { slotId: slot.id, pos, neg, netScore: (pos * 10) - (neg * 15) };
      }).sort((a, b) => b.netScore - a.netScore);

      /* 단일 슬롯 앱: 반대 키워드만 일치하면 공유 대상이 아니므로 팝업 없이 자동 무시 */
      if (allowedSlots.length === 1 && scored[0]) {
        if (scored[0].neg > 0 && scored[0].pos === 0) {
          return { action: 'ignore' };
        }
        if (scored[0].pos > 0 && scored[0].neg === 0) {
          return { action: 'slot', slotId: scored[0].slotId };
        }
      }

      /* 복수 슬롯 앱(발주 관리)은 점수 우세 슬롯을 자동 등록 */
      const top = scored[0];
      const second = scored[1];
      if (top && top.pos > 0 && top.netScore > 0 && (!second || top.netScore > second.netScore)) {
        return { action: 'slot', slotId: top.slotId };
      }

      return { action: 'ask' };
    }

    async function handleCapturedExcelFile(msg) {
      if (launcherSettings.sharedExcelEnabled === false) return;
      if (launcherSettings.sandboxMode) return;

      const appId = msg.appId;
      const allowedSlots = getAllowedExcelSlotsForApp(appId);
      if (allowedSlots.length === 0) return;

      let base64 = msg.base64 || '';
      let bytes = null;
      let sha256 = '';
      if (msg.arrayBuffer instanceof ArrayBuffer) {
        bytes = new Uint8Array(msg.arrayBuffer);
        if (bytes.byteLength === 0) return;
        sha256 = await computeBytesHash(bytes);
      } else if (base64) {
        sha256 = await computeBase64Hash(base64);
      } else {
        return;
      }

      const descriptor = msg.descriptor || { inputKey: '', inputLabel: '', explicitSlot: '' };

      const alreadyAppliedSame = allowedSlots.some(slot => {
        const m = sharedExcelMeta[slot.id];
        if (!m || m.sha256 !== sha256) return false;
        const allPeersApplied = slot.apps.every(id => m.appliedBy && m.appliedBy[id] === sha256);
        return allPeersApplied;
      });
      if (alreadyAppliedSame) return;

      const decision = resolveSharedExcelSlotAutomatically(appId, msg.fileName, descriptor, allowedSlots);
      if (decision.action === 'ignore') return;

      if (!base64 && bytes) {
        base64 = uint8ToBase64(bytes);
      }

      const capturedObj = {
        appId,
        fileName: msg.fileName || 'excel_upload.xlsx',
        mimeType: msg.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: msg.size || 0,
        extraFileCount: msg.extraFileCount || 0,
        base64,
        sha256,
        inputKey: descriptor.inputKey || '',
        inputLabel: descriptor.inputLabel || '',
        allowedSlots
      };

      if (decision.action === 'slot' && decision.slotId) {
        await registerSharedExcelToSlot(decision.slotId, capturedObj, false);
        return;
      }

      showExcelClassificationPrompt(capturedObj);
    }

    async function registerSharedExcelToSlot(slotId, capturedObj, rememberMapping = false) {
      const slot = SHARED_EXCEL_SLOTS[slotId];
      if (!slot || !capturedObj) return;

      const sourceApp = appsList.find(a => a.id === capturedObj.appId);
      const sourceAppName = sourceApp ? sourceApp.name : (capturedObj.sourceLabel || '직접 등록');
      const now = new Date();
      const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      await saveSharedExcelPayload(slotId, capturedObj.base64, capturedObj.sha256);

      const prevMeta = sharedExcelMeta[slotId];
      const isSameContent = !!(prevMeta && prevMeta.sha256 === capturedObj.sha256);
      const appliedBy = isSameContent ? { ...(prevMeta.appliedBy || {}) } : {};
      const ignoredBy = isSameContent ? { ...(prevMeta.ignoredBy || {}) } : {};
      if (capturedObj.appId) {
        appliedBy[capturedObj.appId] = capturedObj.sha256;
        const canonKey = resolveSlotAppKey(capturedObj.appId);
        if (canonKey) appliedBy[canonKey] = capturedObj.sha256;
        delete ignoredBy[capturedObj.appId];
      }

      await saveSharedExcelHistoryPayload(slotId, capturedObj.sha256, capturedObj.base64);
      const prevHistory = (prevMeta && Array.isArray(prevMeta.history)) ? prevMeta.history : [];
      const newHistEntry = {
        sha256: capturedObj.sha256,
        fileName: capturedObj.fileName,
        mimeType: capturedObj.mimeType,
        size: capturedObj.size,
        sourceAppName,
        uploadedAt: now.toISOString(),
        uploadedTimeLabel: timeLabel
      };
      const mergedHistory = [newHistEntry, ...prevHistory.filter(h => h && h.sha256 !== capturedObj.sha256)];
      const keptHistory = mergedHistory.slice(0, 3);
      for (const dropped of mergedHistory.slice(3)) {
        if (dropped && dropped.sha256) {
          await deleteSharedExcelHistoryPayload(slotId, dropped.sha256);
        }
      }

      sharedExcelMeta[slotId] = {
        slotId,
        fileName: capturedObj.fileName,
        mimeType: capturedObj.mimeType,
        size: capturedObj.size,
        sha256: capturedObj.sha256,
        uploadedAt: now.toISOString(),
        uploadedTimeLabel: timeLabel,
        sourceAppId: capturedObj.appId || 'manual',
        sourceAppName,
        appliedBy,
        ignoredBy,
        history: keptHistory
      };
      await saveSharedExcelMeta();

      if (rememberMapping && capturedObj.appId && capturedObj.inputKey) {
        launcherSettings.sharedExcelInputMappings = launcherSettings.sharedExcelInputMappings || {};
        launcherSettings.sharedExcelTargetMappings = launcherSettings.sharedExcelTargetMappings || {};
        launcherSettings.sharedExcelInputMappings[`${capturedObj.appId}::${capturedObj.inputKey}`] = slotId;
        launcherSettings.sharedExcelTargetMappings[`${capturedObj.appId}::${slotId}`] = capturedObj.inputKey;
        await saveSettings();
      }

      dismissPendingExcelClassification();
      refreshSharedExcelBanner();
      renderSharedExcelSettingsUI();

      const selfCanon = resolveSlotAppKey(capturedObj.appId);
      const peerNames = slot.apps
        .filter(id => id !== capturedObj.appId && id !== selfCanon)
        .map(id => {
          const found = appsList.find(a => a.id === id);
          return found ? found.name : id;
        })
        .join(', ');

      const multiNotice = capturedObj.extraFileCount > 0 ? `\n(다중 업로드 중 첫 번째 파일만 공유됨 · 나머지 ${capturedObj.extraFileCount}개 제외)` : '';
      showToast(`[${slot.badge}] '${capturedObj.fileName}' 원본 저장 완료${peerNames ? ` (${peerNames} 전환 시 적용 가능)` : ''}${multiNotice}`);
    }

    