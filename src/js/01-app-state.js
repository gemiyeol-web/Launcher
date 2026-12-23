
(() => {
  'use strict';
  const requests = new Map();
  const maximumHtmlBytes = 32 * 1024 * 1024;
  function sourceInfo(rawUrl) {
    const url = new URL(rawUrl);
    if (url.origin !== 'https://raw.githubusercontent.com') return null;
    const [owner, repo, branch, ...parts] = url.pathname.slice(1).split('/');
    if (!owner || !repo || !branch || !parts.length) return null;
    return { api: 'https://api.github.com/repos/' + owner + '/' + repo + '/git/trees/' + branch + '?recursive=1',
      path: parts.map(decodeURIComponent).join('/') };
  }

  const downloads = new Map(), errors = new Map();
  const limitKey = 'desk.github.retryAt';
  let retryAt = 0, fallbackUntil = 0;
  try { retryAt = Number(localStorage.getItem(limitKey)) || 0; } catch {}
  function shared(map, key, ttl, run) {
    const previous = map.get(key);
    if (previous) return previous;
    const task = Promise.resolve().then(run);
    map.set(key, task);
    const clear = () => { if (map.get(key) === task) map.delete(key); };
    task.then(() => setTimeout(clear, ttl), clear);
    return task;
  }
  function limitNotice() {
    if (retryAt <= Date.now()) return '';
    const time = new Date(retryAt).toLocaleString('ko-KR', {timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
    return 'GitHub API 요청 한도 도달 · 한국 시간 ' + time + ' 이후 API 재시도';
  }
  function describe(e) {
    if (e.name === 'TimeoutError' || e.name === 'AbortError') return '연결 시간 초과';
    if (e instanceof TypeError) return '네트워크 연결 실패';
    return e.message || '파일 확인 실패';
  }
  async function tree(api) {
    const response = await fetch(api, {cache:'no-cache', signal:AbortSignal.timeout(8000)});
    const now = Date.now();
    if (response.headers.get('x-ratelimit-remaining') === '0' || response.status === 429 || (response.status===403 && response.headers.has('retry-after'))) {
      const reset = Number(response.headers.get('x-ratelimit-reset')) * 1000;
      const wait = Number(response.headers.get('retry-after')) * 1000;
      retryAt = Math.max(retryAt, reset > now ? reset + 1000 : now + 60000, now + (wait || 0));
      try { localStorage.setItem(limitKey, String(retryAt)); } catch {}
    }
    if (!response.ok) throw new Error('GitHub API HTTP ' + response.status);
    const data = await response.json();
    if (!Array.isArray(data.tree)) throw new Error('GitHub 파일 목록 오류');
    return data.tree;
  }
  async function revision(rawUrl) {
    const source = sourceInfo(rawUrl);
    if (!source) return null;
    errors.delete(rawUrl);
    let reason = limitNotice();
    if (!reason) {
      try {
        const files = await shared(requests, source.api, 60000, () => tree(source.api));
        const file = files.find(item => item.path === source.path && item.type === 'blob');
        if (!file || !/^[a-f\d]{40}$/.test(file.sha) || file.size > maximumHtmlBytes)
          throw new Error('GitHub 파일 경로 또는 크기 오류');
        return file.sha;
      } catch (e) {
        reason = limitNotice() || describe(e);
      }
    }
    fallbackUntil = Date.now() + 60000;
    try {
      const html = await download(rawUrl, null);
      return await hashBytes(new TextEncoder().encode(html));
    } catch (e) {
      const message = reason + ' · 원본 확인 실패 (' + describe(e) + ')';
      errors.set(rawUrl,message);
      throw new Error(message);
    }
  }

  async function hashBytes(bytes) {
    const header = new TextEncoder().encode('blob ' + bytes.byteLength + '\0');
    const gitObject = new Uint8Array(header.length + bytes.byteLength);
    gitObject.set(header);
    gitObject.set(bytes, header.length);
    const hash = await crypto.subtle.digest('SHA-1', gitObject);
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function download(rawUrl, expectedRevision) {
    try {
      const file = await shared(downloads, rawUrl, 30000, () => readHtml(rawUrl));
      if (expectedRevision && file.sha !== expectedRevision) {
        downloads.delete(rawUrl);
        requests.delete(sourceInfo(rawUrl)?.api);
        throw new Error('GitHub 배포 파일 반영 중 · 1분 후 다시 확인해 주세요.');
      }
      errors.delete(rawUrl);
      return file.html;
    } catch (e) {
      errors.set(rawUrl,describe(e));
      throw e;
    }
  }
  async function readHtml(rawUrl) {
    const response = await fetch(rawUrl, {
      cache: 'no-cache', signal: AbortSignal.timeout(25000)
    });
    if (!response.ok) throw new Error('앱 다운로드 실패 (HTTP ' + response.status + ')');
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > maximumHtmlBytes) throw new Error('앱 HTML이 너무 큽니다.');
    const html = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
    if (!/<html[\s>]/i.test(html) || !/<\/html\s*>/i.test(html)) {
      throw new Error('실행할 HTML 문서를 받지 못했습니다.');
    }
    return {html, sha:await hashBytes(bytes)};
  }

  window.deskGitHubRevisions = Object.freeze({
    revision, download, errors, limitNotice, describe,
    usedFallback:()=>fallbackUntil>Date.now(), hash: html => hashBytes(new TextEncoder().encode(html))
  });
})();
