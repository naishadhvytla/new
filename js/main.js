/* Naishadh Vytla portfolio: theme toggle, section index, copy email, and the pose tile. */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const darkMQ = window.matchMedia('(prefers-color-scheme: dark)');
  const calmMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onMQ = (mq, fn) => (mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener && mq.addListener(fn));
  // One failing block must not take the rest of the page down with it.
  const safe = (name, fn) => { try { fn(); } catch (e) { console.error(`[${name}]`, e); } };

  /* ---------- Theme ---------- */
  const currentTheme = () => root.dataset.theme || (darkMQ.matches ? 'dark' : 'light');
  const themeListeners = [];
  function syncTheme() {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    $$('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-label', `Switch to ${next} theme`));
    // An explicit choice overrides both OS-keyed theme-color tags.
    if (root.dataset.theme) $$('meta[name="theme-color"]').forEach((m) => { m.content = root.dataset.theme === 'dark' ? '#0a0a0a' : '#fafafa'; });
    themeListeners.forEach((fn) => fn());
  }
  safe('theme', () => {
    $$('[data-theme-toggle]').forEach((btn) => btn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem('nv-theme', next); } catch (e) { /* storage blocked */ }
      syncTheme();
    }));
    onMQ(darkMQ, syncTheme);
    syncTheme();
  });

  /* ---------- Section index: mark the section being read ---------- */
  safe('index', () => {
    const links = $$('.index a');
    if (!links.length || !('IntersectionObserver' in window)) return;
    const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
    const setActive = (id) => links.forEach((a) => {
      const on = a === byId.get(id);
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
    }, { rootMargin: '-15% 0px -75% 0px' });
    byId.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    setActive('about');
  });

  /* ---------- Copy email ---------- */
  safe('copy', () => {
    const btn = $('#copy-email'), addr = $('#email'), status = $('#copy-status');
    if (!btn || !addr) return;
    let t = 0;
    const selectAddr = () => {
      const range = document.createRange();
      range.selectNodeContents(addr);
      const sel = window.getSelection();
      sel.removeAllRanges(); sel.addRange(range);
    };
    const report = (ok) => {
      status.textContent = ok ? 'Copied.' : 'Selected. Press Ctrl+C or Cmd+C to copy.';
      clearTimeout(t);
      t = setTimeout(() => { status.textContent = ''; }, 3000);
    };
    btn.addEventListener('click', () => {
      const text = addr.textContent.trim();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => report(true), () => { selectAddr(); report(false); });
      } else { selectAddr(); report(false); }
    });
  });

  /* ---------- Pose tile ----------
     A small skeleton graph, the input my calibration study works with, moving between a few poses.
     Decorative: it is hidden from assistive tech and holds still under reduced motion. */
  safe('pose', () => {
    const canvas = $('#pose'), label = $('#pose-label');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');

    // Joints in figure units (x right, y down), origin near the pelvis.
    const J = ['head', 'neck', 'chest', 'spine', 'pelvis',
      'lSho', 'lElb', 'lWri', 'lHan', 'rSho', 'rElb', 'rWri', 'rHan',
      'lHip', 'lKne', 'lAnk', 'lFoo', 'rHip', 'rKne', 'rAnk', 'rFoo'];
    const STAND = {
      head: [0, -.76], neck: [0, -.6], chest: [0, -.44], spine: [0, -.21], pelvis: [0, .02],
      lSho: [-.23, -.56], lElb: [-.3, -.3], lWri: [-.33, -.06], lHan: [-.34, .03],
      rSho: [.23, -.56], rElb: [.3, -.3], rWri: [.33, -.06], rHan: [.34, .03],
      lHip: [-.12, .04], lKne: [-.15, .41], lAnk: [-.16, .77], lFoo: [-.24, .82],
      rHip: [.12, .04], rKne: [.15, .41], rAnk: [.16, .77], rFoo: [.24, .82],
    };
    const POSES = [
      { name: 'stand', d: {} },
      { name: 'wave', d: { rElb: [.38, -.66], rWri: [.36, -.9], rHan: [.37, -.98], head: [.02, -.76] } },
      { name: 'point', d: { rElb: [.44, -.54], rWri: [.68, -.52], rHan: [.77, -.52], lElb: [-.25, -.3] } },
      { name: 'cheer', d: { rElb: [.36, -.74], rWri: [.31, -.92], rHan: [.3, -.99], lElb: [-.36, -.74], lWri: [-.31, -.92], lHan: [-.3, -.99], head: [0, -.78] } },
      { name: 'squat', d: {
        head: [0, -.5], neck: [0, -.34], chest: [0, -.2], spine: [0, .02], pelvis: [0, .24],
        lSho: [-.23, -.3], lElb: [-.36, -.2], lWri: [-.48, -.3], lHan: [-.54, -.34],
        rSho: [.23, -.3], rElb: [.36, -.2], rWri: [.48, -.3], rHan: [.54, -.34],
        lHip: [-.12, .26], lKne: [-.3, .5], rHip: [.12, .26], rKne: [.3, .5],
      } },
    ];
    const EDGES = [['head', 'neck'], ['neck', 'chest'], ['chest', 'spine'], ['spine', 'pelvis'],
      ['neck', 'lSho'], ['lSho', 'lElb'], ['lElb', 'lWri'], ['lWri', 'lHan'],
      ['neck', 'rSho'], ['rSho', 'rElb'], ['rElb', 'rWri'], ['rWri', 'rHan'],
      ['pelvis', 'lHip'], ['lHip', 'lKne'], ['lKne', 'lAnk'], ['lAnk', 'lFoo'],
      ['pelvis', 'rHip'], ['rHip', 'rKne'], ['rKne', 'rAnk'], ['rAnk', 'rFoo']];
    const pose = (i) => Object.assign({}, STAND, POSES[i].d);

    const HOLD = 2600, MOVE = 900;
    const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    let colors = {}, size = 96, dpr = 1;
    function readColors() {
      const s = getComputedStyle(root);
      colors = { edge: s.getPropertyValue('--muted').trim(), joint: s.getPropertyValue('--fg-strong').trim(), accent: s.getPropertyValue('--accent').trim(), floor: s.getPropertyValue('--line').trim() };
    }
    function resize() {
      size = canvas.clientWidth || 96;
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = canvas.height = Math.round(size * dpr);
    }

    function draw(from, to, k, time) {
      const u = size / 2.02, cx = size / 2, cy = size * .545;
      const P = {};
      J.forEach((j, i) => {
        const a = from[j], b = to[j];
        let x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k;
        // a little life: slow sway through the upper body
        const lift = Math.max(0, -y);
        x += Math.sin(time / 900 + i * .7) * .012 * lift;
        P[j] = [cx + x * u, cy + y * u];
      });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.lineCap = 'round';

      ctx.strokeStyle = colors.floor; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(size * .2, cy + .86 * u); ctx.lineTo(size * .8, cy + .86 * u); ctx.stroke();

      ctx.strokeStyle = colors.edge; ctx.lineWidth = 1.25;
      ctx.beginPath();
      EDGES.forEach(([a, b]) => { ctx.moveTo(P[a][0], P[a][1]); ctx.lineTo(P[b][0], P[b][1]); });
      ctx.stroke();

      J.forEach((j) => {
        const [x, y] = P[j];
        const tip = j === 'rHan';
        ctx.fillStyle = tip ? colors.accent : colors.joint;
        ctx.beginPath(); ctx.arc(x, y, j === 'head' ? u * .09 : tip ? 2.5 : 1.6, 0, Math.PI * 2); ctx.fill();
      });
    }

    let idx = 0, next = 1, phaseStart = 0, moving = false, raf = 0, visible = true;
    function frame(now) {
      raf = 0;
      if (!phaseStart) phaseStart = now;
      const el = now - phaseStart;
      let k = 0;
      if (moving) {
        k = ease(Math.min(1, el / MOVE));
        if (el >= MOVE) { idx = next; next = (idx + 1) % POSES.length; moving = false; phaseStart = now; k = 0; label.textContent = `pose::${POSES[idx].name}`; }
      } else if (el >= HOLD) { moving = true; phaseStart = now; }
      draw(pose(idx), pose(moving ? next : idx), k, now);
      schedule();
    }
    function schedule() { if (!raf && visible && !document.hidden && !calmMQ.matches) raf = requestAnimationFrame(frame); }
    function still() { cancelAnimationFrame(raf); raf = 0; idx = 0; moving = false; phaseStart = 0; label.textContent = 'pose::stand'; draw(pose(0), pose(0), 0, 0); }
    function restart() { readColors(); resize(); if (calmMQ.matches) still(); else { draw(pose(idx), pose(idx), 0, performance.now()); schedule(); } }

    themeListeners.push(() => { readColors(); if (calmMQ.matches || !raf) draw(pose(idx), pose(moving ? next : idx), 0, 0); });
    onMQ(calmMQ, restart);
    window.addEventListener('resize', restart);
    document.addEventListener('visibilitychange', schedule);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; schedule(); }).observe(canvas);
    }
    restart();
  });
})();
