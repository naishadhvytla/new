/* Naishadh Vytla portfolio: theme toggle and the hero wireframe illustration. */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const calmMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMQ = (mq, fn) => (mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener && mq.addListener(fn));
  // One failing block must not take the rest of the page down with it.
  const safe = (name, fn) => { try { fn(); } catch (e) { console.error(`[${name}]`, e); } };

  /* ---------- Theme (light by default; a choice is remembered) ---------- */
  const themeListeners = [];
  const isDark = () => root.dataset.theme === 'dark';
  function syncTheme() {
    $$('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme'));
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = isDark() ? '#0a0a0a' : '#ffffff';
    themeListeners.forEach((fn) => fn());
  }
  safe('theme', () => {
    $$('[data-theme-toggle]').forEach((btn) => btn.addEventListener('click', () => {
      if (isDark()) delete root.dataset.theme; else root.dataset.theme = 'dark';
      try { localStorage.setItem('nv-theme', isDark() ? 'dark' : 'light'); } catch (e) { /* storage blocked */ }
      syncTheme();
    }));
    syncTheme();
  });

  /* ---------- Hero illustration ----------
     A wireframe surface drawn on a canvas. Each tab reshapes it; nothing here is data. */
  safe('illustration', () => {
    const canvas = $('#illo');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const tabs = $$('.illo-tab');
    const label = $('#illo-name');
    const caption = $('#illo-caption');

    const g = (x, z, cx, cz, s, h) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
    const SHAPES = {
      // Calibrate: a broad ridge of confidence with a lower shoulder
      calibrate: (x, z, t) => g(x, z, -.1, -.15, .32, 1) + g(x, z, .45, .25, .22, .55) + g(x, z, -.55, .4, .2, .35)
        + .1 * Math.sin(3.2 * x + t) * Math.cos(2.6 * z - t * .7),
      // Retrieve: separate clusters, like documents grouped in an embedding space
      retrieve: (x, z, t) => g(x, z, -.45, -.3, .17, .85) + g(x, z, .35, -.4, .15, .7) + g(x, z, .1, .35, .2, .95) + g(x, z, -.5, .45, .14, .5)
        + .08 * Math.sin(4 * z + t * .8) * Math.cos(3 * x + t * .5),
      // Triage: a plateau that rises sharply past a threshold
      triage: (x, z, t) => .9 / (1 + Math.exp(-9 * (x + .15 * Math.sin(2.2 * z + t * .4)))) - .15
        + g(x, z, .55, -.2, .18, .3) + .06 * Math.sin(5 * z - t) * Math.cos(2 * x),
    };
    const N = 46;
    let current = 'calibrate', from = 'calibrate', mix = 1, mixStart = 0;
    let colors = {}, W = 534, H = 356, dpr = 1, raf = 0, visible = true, t0 = performance.now();

    function readColors() {
      const s = getComputedStyle(root);
      colors.fg = s.getPropertyValue('--fg').trim() || '#111';
    }
    function resize() {
      const r = canvas.getBoundingClientRect();
      W = Math.max(200, r.width); H = Math.max(140, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    function height(x, z, t) {
      const a = SHAPES[from](x, z, t), b = SHAPES[current](x, z, t);
      const k = mix < 1 ? (1 - Math.cos(Math.PI * mix)) / 2 : 1;
      return a + (b - a) * k;
    }

    function draw(time) {
      const t = time / 1600;
      // a quarter-turn view of the grid, looking down at it
      const yaw = -.785 + .14 * Math.sin(time / 9000);
      const pitch = .46;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const scale = Math.min(W / 2.7, H / 1.95);
      const base = H * .62;
      const proj = new Array(N * N);
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const x = (i / (N - 1)) * 2 - 1, z = (j / (N - 1)) * 2 - 1;
          const y = height(x, z, t) * .82;
          const rx = x * cy - z * sy, rz = x * sy + z * cy;
          const up = y * cp + rz * sp;          // farther and higher points sit higher on screen
          const depth = rz * cp - y * sp;       // positive is farther from the viewer
          const persp = 3.6 / (3.6 + depth);
          proj[i * N + j] = [W / 2 + rx * scale * persp, base - up * scale * persp, depth];
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = colors.fg;
      ctx.lineWidth = .7;
      const seg = (a, b) => {
        const d = (a[2] + b[2]) / 2; // nearer lines are darker
        ctx.globalAlpha = Math.max(.1, Math.min(.9, .5 - d * .3));
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      };
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const p = proj[i * N + j];
          if (i < N - 1) seg(p, proj[(i + 1) * N + j]);
          if (j < N - 1) seg(p, proj[i * N + j + 1]);
        }
      }
      ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = 0;
      if (mix < 1) mix = Math.min(1, (now - mixStart) / 700);
      draw(now - t0);
      schedule();
    }
    function schedule() {
      if (raf || !visible || document.hidden) return;
      if (calmMQ.matches && mix >= 1) return;
      raf = requestAnimationFrame(frame);
    }
    function still() { cancelAnimationFrame(raf); raf = 0; mix = 1; draw(0); }

    function select(btn, animate) {
      const key = btn.dataset.shape;
      if (!SHAPES[key] || key === current) return;
      tabs.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      from = current; current = key;
      mix = animate && !calmMQ.matches ? 0 : 1; mixStart = performance.now();
      label.textContent = btn.dataset.label;
      caption.textContent = btn.dataset.caption;
      if (calmMQ.matches) still(); else schedule();
    }
    tabs.forEach((btn) => btn.addEventListener('click', () => select(btn, true)));

    // "What is this?" popover next to the label
    const info = $('.illo-info'), pop = $('#illo-pop');
    if (info && pop) {
      const close = () => { pop.hidden = true; info.setAttribute('aria-expanded', 'false'); };
      info.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; info.setAttribute('aria-expanded', String(!pop.hidden)); });
      document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target)) close(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { close(); info.focus(); } });
    }

    themeListeners.push(() => { readColors(); draw(performance.now() - t0); });
    onMQ(calmMQ, () => (calmMQ.matches ? still() : schedule()));
    window.addEventListener('resize', () => { resize(); draw(performance.now() - t0); });
    document.addEventListener('visibilitychange', schedule);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; schedule(); }).observe(canvas);
    }
    readColors(); resize();
    if (calmMQ.matches) still(); else { draw(0); schedule(); }
  });
})();
