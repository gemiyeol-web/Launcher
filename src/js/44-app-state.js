
(() => {
  function mount() {
    const view = document.getElementById('dashboard-view');
    const grid = document.getElementById('apps-grid');
    if (!view || !grid) return;
    const rail = document.createElement('div');
    rail.id = 'dashboard-scrollbar';
    rail.tabIndex = 0;
    rail.hidden = true;
    rail.setAttribute('role', 'scrollbar');
    rail.setAttribute('aria-label', '앱 목록 스크롤');
    rail.setAttribute('aria-controls', view.id);
    rail.setAttribute('aria-orientation', 'vertical');
    rail.setAttribute('aria-valuemin', '0');
    const thumb = document.createElement('span');
    thumb.className = 'dashboard-scroll-thumb';
    rail.append(thumb);
    document.body.append(rail);
    view.dataset.glassScroll = '';
    let maximum = 0;
    let travel = 0;
    let frame = 0;
    let drag = null;
    function sync() {
      frame = 0;
      const header = document.getElementById('top-header');
      const footer = document.getElementById('zalnet-utility-footer');
      const top = header?.getBoundingClientRect().bottom || 0;
      const footY = footer?.getBoundingClientRect().top || innerHeight;
      rail.style.top = (top + 8) + 'px';
      rail.style.bottom = (innerHeight - footY + 8) + 'px';
      maximum = Math.max(0, view.scrollHeight - view.clientHeight);
      rail.hidden = view.classList.contains('hidden') || maximum < 2 ||
        document.documentElement.classList.contains('z-v69-settings-open');
      if (rail.hidden) return;
      const height = rail.clientHeight;
      const size = Math.min(height, Math.max(34, height * view.clientHeight / view.scrollHeight));
      travel = Math.max(0, height - size);
      thumb.style.height = size + 'px';
      thumb.style.transform = 'translateY(' + (view.scrollTop / maximum * travel) + 'px)';
      rail.setAttribute('aria-valuemax', String(Math.round(maximum)));
      rail.setAttribute('aria-valuenow', String(Math.round(Math.max(0, view.scrollTop))));
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(sync);
    }
    function moveTo(y, offset) {
      if (!travel) return;
      const position = y - rail.getBoundingClientRect().top - offset;
      view.scrollTop = position / travel * maximum;
    }
    rail.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !travel) return;
      const bounds = thumb.getBoundingClientRect();
      drag = { id: event.pointerId, offset: event.target === thumb ? event.clientY - bounds.top : bounds.height / 2 };
      rail.setPointerCapture(event.pointerId);
      moveTo(event.clientY, drag.offset);
    });
    rail.addEventListener('pointermove', event => {
      if (drag?.id === event.pointerId) moveTo(event.clientY, drag.offset);
    });
    rail.addEventListener('lostpointercapture', () => { drag = null; });
    rail.addEventListener('keydown', event => {
      const steps = { ArrowUp: -44, ArrowDown: 44, PageUp: -view.clientHeight, PageDown: view.clientHeight,
        Home: -maximum, End: maximum };
      if (!Object.hasOwn(steps, event.key)) return;
      event.preventDefault();
      view.scrollTop += steps[event.key];
    });
    rail.addEventListener('wheel', event => {
      view.scrollTop += event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? view.clientHeight : 1);
      event.preventDefault();
    }, { passive: false });
    const resize = new ResizeObserver(schedule);
    resize.observe(view);
    resize.observe(grid);
    new MutationObserver(schedule).observe(view, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    view.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
