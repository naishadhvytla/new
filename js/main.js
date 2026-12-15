/* Naishadh Vytla portfolio: theme toggle, the hero wireframe illustration, the GitHub calendar, and the copy-email button. */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const calmMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMQ = (mq, fn) => (mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener && mq.addListener(fn));
  // One failing block must not take the rest of the page down with it.
  const safe = (name, fn) => { try { fn(); } catch (e) { console.error(`[${name}]`, e); } };

  /* ---------- Theme (follows the system setting until the visitor chooses; a choice is remembered) ---------- */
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
    // With no saved choice, keep following the system if it switches between light and dark.
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    onMQ(systemDark, () => {
      let saved = null;
      try { saved = localStorage.getItem('nv-theme'); } catch (e) { /* storage blocked */ }
      if (saved) return;
      if (systemDark.matches) root.dataset.theme = 'dark'; else delete root.dataset.theme;
      syncTheme();
    });
    syncTheme();
  });

  /* ---------- Hero illustration ----------
     A wireframe surface drawn on a canvas. Each tab reshapes it; nothing here is data. */
  safe('illustration', () => {
    const canvas = $('#illo');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const tabs = $$('.illo-tab[data-shape]'); // only the illustration's own tabs; the assistant's mode buttons share the style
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

  /* ---------- On GitHub ----------
     Draws the contribution calendar from data/github.json, which the deploy workflow writes from GitHub's public
     calendar every few hours, fitting as many recent weeks as the width allows. The section stays hidden if the
     file is missing or can't be read. */
  safe('github', () => {
    const section = $('#github');
    if (!section || !window.fetch) return;
    const cal = $('#gh-cal'), grid = $('.cal-grid', cal), months = $('.cal-months', cal), tip = $('.cal-tip', cal);
    const DAY = 864e5;
    const fmt = (t, o) => new Date(t).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
    const LONG = { day: 'numeric', month: 'short', year: 'numeric' };
    const count = (n) => `${n.toLocaleString('en-IN')} contribution${n === 1 ? '' : 's'}`;
    const at = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
    const cells = [];
    let today = 0, drawn = '';

    function draw() {
      const width = cal.clientWidth - 32;              // less the weekday labels
      const total = cells.length / 7;
      const weeks = Math.min(total, Math.max(13, Math.floor(width / 13)));
      const gap = weeks >= 53 && width > 700 ? 4 : 3;
      if (`${weeks}/${gap}` === drawn) return;
      drawn = `${weeks}/${gap}`;
      const shown = cells.slice(cells.length - weeks * 7);
      cal.style.setProperty('--weeks', weeks);
      cal.style.setProperty('--gap', gap + 'px');
      grid.innerHTML = shown.map((c) => (c.n === null ? '<i class="is-empty"></i>'
        : `<i data-l="${c.l}" data-n="${c.n}" data-d="${c.t}"${c.t === today ? ' class="is-today"' : ''}></i>`)).join('');
      // A month's label sits over the first week that starts in it; a part-month at the left edge gives way.
      const labels = [];
      for (let w = 0; w < weeks; w++) {
        const m = new Date(shown[w * 7].t).getUTCMonth();
        if (w && m === new Date(shown[(w - 1) * 7].t).getUTCMonth()) continue;
        const last = labels[labels.length - 1];
        if (last && w - last.w < 3) { if (last.w === 0) labels.pop(); else continue; }
        if (w <= weeks - 2) labels.push({ w, text: new Date(shown[w * 7].t).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short' }) });
      }
      months.innerHTML = labels.map((l) => `<span style="left:${((l.w / weeks) * 100).toFixed(3)}%">${l.text}</span>`).join('');
      const first = shown.find((c) => c.n !== null);
      const sum = shown.reduce((s, c) => s + (c.n || 0), 0);
      $('#gh-range').textContent = weeks === total ? `${fmt(first.t, LONG)} – ${fmt(today, LONG)}` : `Last ${weeks} weeks · ${count(sum)}`;
    }

    cal.addEventListener('pointerover', (e) => {
      const c = e.target.closest('i[data-d]');
      if (!c) { tip.hidden = true; return; }
      const n = +c.dataset.n;
      tip.innerHTML = `<b>${n ? count(n) : 'No contributions'}</b> · ${fmt(+c.dataset.d, { weekday: 'short', ...LONG })}`;
      tip.hidden = false;
      const a = c.getBoundingClientRect(), b = cal.getBoundingClientRect(), half = tip.offsetWidth / 2;
      tip.style.left = Math.min(Math.max(a.left - b.left + a.width / 2, half), b.width - half) + 'px'; // stays inside the card
      tip.style.top = (a.top - b.top) + 'px';
    });
    cal.addEventListener('pointerleave', () => { tip.hidden = true; });

    fetch('data/github.json', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`GitHub calendar: HTTP ${res.status}`))))
      .then((data) => {
        const days = (Array.isArray(data && data.days) ? data.days : [])
          .filter((d) => Array.isArray(d) && /^\d{4}-\d{2}-\d{2}$/.test(d[0])).sort((a, b) => (a[0] < b[0] ? -1 : 1));
        if (days.length < 7) throw new Error('GitHub calendar: no days');
        const byDate = new Map(days.map((d) => [at(d[0]), d]));
        const start = at(days[0][0]);
        today = at(days[days.length - 1][0]);
        // Whole weeks, Sunday to Saturday; days outside the year are left blank.
        for (let t = start - new Date(start).getUTCDay() * DAY; t <= today + (6 - new Date(today).getUTCDay()) * DAY; t += DAY) {
          const d = byDate.get(t);
          const n = d ? Math.max(0, Math.round(+d[1]) || 0) : null;
          const l = d ? (n === 0 ? 0 : /^[1-4]$/.test(String(d[2])) ? +d[2] : n <= 2 ? 1 : n <= 5 ? 2 : n <= 9 ? 3 : 4) : 0;
          cells.push({ t, n, l });
        }
        const past = cells.filter((c) => c.n !== null);
        const total = past.reduce((s, c) => s + c.n, 0);
        const top = past.reduce((m, c) => (c.n > m.n ? c : m), past[0]);
        $('#gh-note').textContent = `${count(total)} in the last year`;
        cal.setAttribute('aria-label', `GitHub contribution calendar: ${count(total)} between ${fmt(start, LONG)} and ${fmt(today, LONG)}`
          + (top.n ? `; the busiest day was ${fmt(top.t, LONG)}, with ${count(top.n)}.` : '.'));
        section.hidden = false;
        draw();
        // Redraw on the next frame, so a resize never changes the observed box inside its own callback.
        if ('ResizeObserver' in window) new ResizeObserver(() => requestAnimationFrame(draw)).observe(cal);
        else window.addEventListener('resize', draw);
      })
      .catch((err) => console.warn(err.message || err));
  });

  /* ---------- Copy email ----------
     Shown only where the clipboard can be written; says "Copied" for a moment and tells screen readers too. */
  safe('copy', () => {
    const btn = $('[data-copy]');
    if (!btn || !navigator.clipboard || !window.isSecureContext) return;
    const label = $('[data-copy-label]', btn), status = $('[data-copy-status]');
    let timer = 0;
    btn.hidden = false;
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.dataset.copy).then(() => true, () => false).then((ok) => {
        label.textContent = ok ? 'Copied' : 'Couldn’t copy';
        if (status) status.textContent = ok ? 'Email address copied' : 'Couldn’t copy the email address';
        clearTimeout(timer);
        timer = setTimeout(() => { label.textContent = 'Copy email'; if (status) status.textContent = ''; }, 2000);
      });
    });
  });
})();
