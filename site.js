{
  // Light/dark switch: dark by default, choice remembered on this device
  const root = document.documentElement;
  const mode = document.getElementById('mode');
  const isLight = () => root.dataset.mode === 'light';
  mode.setAttribute('aria-checked', String(isLight()));
  mode.addEventListener('click', () => {
    const light = !isLight();
    if (light) root.dataset.mode = 'light'; else delete root.dataset.mode;
    mode.setAttribute('aria-checked', String(light));
    try { localStorage.setItem('citrus-mode', light ? 'light' : 'dark'); } catch (e) {}
  });

  // Sign-up form (contact page): not connected to an email service yet
  const form = document.getElementById('join');
  if (form) {
    const msg = document.getElementById('joinmsg');
    form.addEventListener('submit', e => {
      e.preventDefault();
      msg.textContent = "Thanks! This sign-up form isn't connected yet, so nothing was sent. Hook it up to a free email service before launch.";
    });
  }

  // Parallax (home page): as you scroll, far layers slide down faster than near ones,
  // so the hills bunch together and the citrus sun sinks behind them.
  const art = document.querySelector('.art');
  if (art) {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const layers = [['sun', 240], ['cloud', 190], ['mtn', 150], ['far', 115], ['mid', 70], ['near', 25]]
      .map(([id, k]) => [document.getElementById('L-' + id), k]);
    let queued = false;
    const move = () => {
      queued = false;
      const r = art.getBoundingClientRect();
      const p = still.matches ? 0 : Math.min(1, Math.max(0, scrollY / (r.bottom + scrollY)));
      for (const [el, k] of layers) el.style.transform = 'translateY(' + (p * k).toFixed(1) + 'px)';
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(move); } }, { passive: true });
    addEventListener('resize', move);
    move();
    // the waving flag is an SVG animation; hold it still for people who turn motion off
    if (still.matches) art.pauseAnimations();
  }
}
