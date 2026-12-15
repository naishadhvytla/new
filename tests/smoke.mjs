// CI-only smoke test. The deployed site has no build step and does not ship this file's dependencies.
// Usage: node tests/smoke.mjs http://127.0.0.1:8080/
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:8080/';
const PAGES = ['', 'research/', 'research/calibration/', 'research/btfusevit/', 'research/lung-histopathology/', 'research/hgrl-atn/', 'notes/calibration-floor/', 'notes/duplicate-audit/', 'notes/lab-shift/', 'online/', '404.html'];
// How many of the paper's own figures each research page shows.
const PAPER_FIGS = { 'research/calibration/': 3, 'research/btfusevit/': 3, 'research/lung-histopathology/': 2, 'research/hgrl-atn/': 2 };
const failures = [];
const fail = (where, msg) => failures.push(`[${where}] ${msg}`);
const checkedLinks = new Map();

// The static test server has no functions, so /api/github is answered with this year of made-up contributions.
const GH_DAYS = Array.from({ length: 366 }, (_, i) => {
  const n = i % 9 === 0 ? (i % 4) * 3 + 1 : i % 13 === 0 ? 12 : 0;
  return [new Date(Date.UTC(2025, 11, 14) + i * 864e5).toISOString().slice(0, 10), n, n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 9 ? 3 : 4];
});
const GH = { user: 'naishadhvytla', total: GH_DAYS.reduce((s, d) => s + d[1], 0), days: GH_DAYS, fetched: '2026-12-14T06:00:00.000Z' };

const browser = await chromium.launch();
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: vp });
    // Seed the saved theme once per tab, so a reload keeps whatever the toggle chose.
    await ctx.addInitScript((t) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('nv-theme', t); sessionStorage.setItem('seeded', '1'); } } catch (e) {} }, theme);
    await ctx.route('**/api/github', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(GH) }));
    const page = await ctx.newPage();
    let where = '';
    let expectApiError = false; // set while the test deliberately makes /api/ask or /api/github fail
    const isExpected = (text) => expectApiError && /api\/(ask|github)|status of (502|503|429)/.test(text);
    page.on('pageerror', (e) => fail(where, `page error: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !isExpected(m.text() + (m.location()?.url || ''))) fail(where, `console error: ${m.text()}`); });
    page.on('response', (r) => { if (r.url().startsWith(BASE) && r.status() >= 400 && !isExpected(r.url())) fail(where, `HTTP ${r.status()} ${r.url()}`); });
    // A request cancelled by the page navigating away (net::ERR_ABORTED) is not a failure.
    page.on('requestfailed', (r) => { if (r.url().startsWith(BASE) && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) fail(where, `request failed ${r.url()}: ${r.failure()?.errorText}`); });

    for (const path of PAGES) {
      where = `${vp.width}px ${theme} /${path}`;
      await page.goto(BASE + path, { waitUntil: 'networkidle' });
      await page.waitForTimeout(900); // let the load-in finish before measuring contrast

      const dom = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
        const h1 = [...document.querySelectorAll('h1')];
        return {
          dupes: ids.filter((id, i) => ids.indexOf(id) !== i),
          h1: h1.length, h1Name: h1[0] && h1[0].textContent.trim(),
          unnamed: [...document.querySelectorAll('button, a')].filter((b) => !(b.getAttribute('aria-label') || b.textContent.trim())).map((b) => b.outerHTML.slice(0, 80)),
          overflow: document.documentElement.scrollWidth > innerWidth,
          theme: document.documentElement.dataset.theme || 'light',
          links: [...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => h.startsWith(location.origin)),
        };
      });
      if (dom.dupes.length) fail(where, `duplicate ids: ${dom.dupes.join(', ')}`);
      if (dom.h1 !== 1 || !dom.h1Name) fail(where, 'expected exactly one named h1');
      if (dom.unnamed.length) fail(where, `controls without a name: ${dom.unnamed.join(' | ')}`);
      if (dom.overflow) fail(where, 'page scrolls sideways');
      if (dom.theme !== theme) fail(where, `saved ${theme} theme not applied`);

      // Every internal link resolves, and its #fragment exists on the target page.
      for (const href of dom.links) {
        const u = new URL(href);
        const key = u.origin + u.pathname;
        if (!checkedLinks.has(key)) {
          const res = await page.request.get(key);
          checkedLinks.set(key, { ok: res.ok(), html: res.ok() && (res.headers()['content-type'] || '').includes('html') ? await res.text() : '' });
        }
        const target = checkedLinks.get(key);
        if (!target.ok) fail(where, `link ${href} does not resolve`);
        else if (u.hash.length > 1 && target.html && !target.html.includes(`id="${decodeURIComponent(u.hash.slice(1))}"`)) fail(where, `link ${href} points at a missing anchor`);
      }

      // Paper pages show the paper's own figures: each one loads, fits the column, has alt text,
      // and its caption names the same figure number as its file (fig-N.webp).
      const paperFigs = await page.evaluate(async () => {
        const all = [...document.querySelectorAll('.paper-fig')];
        const imgs = all.map((f) => f.querySelector('img'));
        imgs.forEach((i) => { if (i) i.loading = 'eager'; });
        await Promise.all(imgs.map((i) => i && i.decode().catch(() => null)));
        const col = document.querySelector('.prose')?.getBoundingClientRect().width || 0;
        return all.map((f, k) => {
          const i = imgs[k];
          return {
            file: i && i.getAttribute('src').match(/fig-(\d+)\.webp$/)?.[1],
            loaded: !!i && i.complete && i.naturalWidth > 0,
            alt: (i && i.alt.trim().length) || 0,
            cap: f.querySelector('figcaption')?.textContent.match(/^Figure (\d+) in the (paper|manuscript)\. \S/)?.[1],
            fits: !!i && i.getBoundingClientRect().width <= col + 0.5,
          };
        });
      });
      if (paperFigs.length !== (PAPER_FIGS[path] || 0)) fail(where, `expected ${PAPER_FIGS[path] || 0} paper figures, found ${paperFigs.length}`);
      paperFigs.forEach((f, k) => {
        if (!f.loaded) fail(where, `paper figure ${k + 1} did not load`);
        if (f.alt < 60) fail(where, `paper figure ${k + 1} has no real alt text`);
        if (!f.file || f.cap !== f.file) fail(where, `paper figure ${k + 1}: caption says Figure ${f.cap}, file is fig-${f.file}`);
        if (!f.fits) fail(where, `paper figure ${k + 1} is wider than the text column`);
      });

      if (vp.width === 1440) {
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        axe.violations.filter((v) => ['serious', 'critical'].includes(v.impact))
          .forEach((v) => fail(where, `axe ${v.impact}: ${v.id} (${v.nodes.length} nodes) ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; ')}`));
      }
    }

    // Home page behaviour
    where = `${vp.width}px ${theme} home behaviour`;
    await page.goto(BASE, { waitUntil: 'networkidle' });
    const order = await page.evaluate(() => [...document.querySelectorAll('main > section')].map((s) => s.id).join(' > '));
    if (order !== 'work > research > about > github > ask') fail(where, `sections in the wrong order: ${order}`);
    // The work-card figures: 240 experiments with 14 filled (calibration, Table 3), and audit bars as long as their numbers say (BTFuseViT, Table 7).
    const figs = await page.evaluate(() => ({
      squares: document.querySelectorAll('.waf-row i').length,
      filled: document.querySelectorAll('.waf-row i.on').length,
      bars: [...document.querySelectorAll('.au-row')].map((r) => [r.querySelector('b').textContent, r.querySelector('.au-bar i').getBoundingClientRect().width / r.querySelector('.au-bar').getBoundingClientRect().width]),
      labels: [...document.querySelectorAll('.card-art.is-fig .fig')].map((f) => f.getAttribute('role') === 'img' && (f.getAttribute('aria-label') || '').length > 60),
      inside: [...document.querySelectorAll('.card-art.is-fig')].every((a) => { const f = a.querySelector('.fig').getBoundingClientRect(), r = a.getBoundingClientRect(); return f.left >= r.left && f.right <= r.right; }),
    }));
    if (figs.squares !== 240 || figs.filled !== 14) fail(where, `calibration figure has ${figs.filled} of ${figs.squares} squares filled`);
    if (figs.bars.length !== 3 || figs.bars.some(([pc, w]) => Math.abs(parseFloat(pc) / 100 - w) > 0.01)) fail(where, `audit bars don't match their numbers: ${JSON.stringify(figs.bars)}`);
    if (figs.labels.length !== 2 || !figs.labels.every(Boolean)) fail(where, 'a work-card figure has no text alternative');
    if (!figs.inside) fail(where, 'a work-card figure is wider than its card');
    // The section nav stays on screen, fits on one line, and a section it jumps to isn't hidden under it.
    await page.click('.home-nav a[href="#research"]');
    await page.waitForFunction(() => Math.abs(document.getElementById('research').getBoundingClientRect().top - 72) < 4, null, { timeout: 3000 })
      .catch(() => fail(where, 'the nav link did not bring Research to the top'));
    const nav = await page.evaluate(() => {
      const n = document.querySelector('.home-nav').getBoundingClientRect();
      return { top: n.top, height: n.height, heading: document.getElementById('research-h').getBoundingClientRect().top };
    });
    if (nav.top !== 0) fail(where, 'the section nav scrolled away');
    if (nav.height > 64) fail(where, `the section nav wraps (${nav.height}px tall)`);
    if (nav.heading < nav.height) fail(where, 'the Research heading is hidden under the nav');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'Triage' }).click();
    await page.waitForTimeout(200);
    if ((await page.textContent('#illo-name')) !== 'Decision threshold · Illustration') fail(where, 'illustration tab did not switch its label');
    if ((await page.getAttribute('.illo-tab[data-shape="triage"]', 'aria-pressed')) !== 'true') fail(where, 'illustration tab not marked pressed');
    await page.click('.illo-info');
    if (await page.isHidden('#illo-pop')) fail(where, 'illustration note did not open');
    await page.keyboard.press('Escape');
    if (!(await page.isHidden('#illo-pop'))) fail(where, 'Escape did not close the illustration note');
    await page.click('.panel > summary');
    if (!(await page.evaluate(() => document.querySelector('.panel').open))) fail(where, 'project archive did not open');

    // "On GitHub": drawn from the made-up year above; narrow screens show only the latest weeks.
    const gh = await page.evaluate(() => {
      const s = document.getElementById('github');
      return {
        hidden: s.hidden, days: s.querySelectorAll('.cal-grid i[data-d]').length, today: s.querySelectorAll('.cal-grid i.is-today').length,
        months: s.querySelectorAll('.cal-months span').length, note: document.getElementById('gh-note').textContent,
        range: document.getElementById('gh-range').textContent, label: document.getElementById('gh-cal').getAttribute('aria-label'),
      };
    });
    if (gh.hidden) fail(where, 'GitHub section did not appear');
    if (gh.note !== `${GH.total} contributions in the last year`) fail(where, `GitHub note reads "${gh.note}"`);
    if (gh.today !== 1) fail(where, 'GitHub calendar does not mark today');
    if (gh.months < (vp.width > 900 ? 11 : 3)) fail(where, `GitHub calendar has ${gh.months} month labels`);
    if (vp.width > 900 ? gh.days !== GH_DAYS.length || !gh.range.includes('–') : !/^Last \d+ weeks · \d+ contributions$/.test(gh.range)) fail(where, `GitHub calendar shows ${gh.days} days, "${gh.range}"`);
    if (!gh.label.startsWith(`GitHub contribution calendar: ${GH.total} contributions between`)) fail(where, `GitHub calendar label: ${gh.label}`);
    await page.hover('#gh-cal .cal-grid i.is-today');
    const tip = await page.evaluate(() => { const t = document.querySelector('#gh-cal .cal-tip'); return t.hidden ? '' : t.textContent; });
    if (!/^(No contributions|\d+ contributions?) · Mon,? 14 Dec 2026$/.test(tip)) fail(where, `GitHub tooltip reads "${tip}"`);
    // Without data (GitHub down, or no function on this copy of the site) the section stays out of the way.
    expectApiError = true;
    await page.route('**/api/github', (route) => route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ error: 'GitHub could not be reached.' }) }));
    await page.reload({ waitUntil: 'networkidle' });
    if (!(await page.isHidden('#github'))) fail(where, 'GitHub section shown without data');
    await page.unroute('**/api/github');
    expectApiError = false;
    await page.reload({ waitUntil: 'networkidle' });

    // "Ask about my work": the static test server has no function, so /api/ask is answered by the test.
    if (await page.isHidden('#ask')) fail(where, 'assistant section did not appear');
    await page.route('**/api/ask', (route) => route.fulfill({
      status: 200, contentType: 'text/plain; charset=utf-8',
      body: 'He built the ViT-B/16 classifier on [BTFuseViT](https://naishadh.tech/research/btfusevit/).\n\n- one\n- two <script>x</script> [elsewhere](https://example.com/)',
    }));
    await page.getByRole('button', { name: 'What did he do on BTFuseViT?' }).click();
    await page.waitForSelector('#ask-answer[aria-busy="false"]', { timeout: 5000 }).catch(() => fail(where, 'assistant answer never finished'));
    const ans = await page.evaluate(() => {
      const a = document.getElementById('ask-answer');
      return { links: [...a.querySelectorAll('a')].map((x) => x.getAttribute('href')), items: a.querySelectorAll('li').length, scripts: a.querySelectorAll('script').length, text: a.textContent };
    });
    if (!ans.links.includes('/research/btfusevit/')) fail(where, `answer link not rendered: ${ans.links}`);
    if (ans.links.some((h) => h.includes('example.com'))) fail(where, 'answer kept a link to another site');
    if (ans.items !== 2 || ans.scripts !== 0 || !ans.text.includes('<script>')) fail(where, 'answer markdown not rendered safely');
    await page.getByRole('button', { name: 'Check fit for a role' }).click();
    if ((await page.getAttribute('#ask-input', 'maxlength')) !== '6000') fail(where, 'fit mode did not raise the length limit');
    // The hero's illustration tabs share a style with the assistant's mode buttons, but must not change them.
    await page.getByRole('button', { name: 'Retrieve' }).click();
    if ((await page.getAttribute('[data-ask-mode="fit"]', 'aria-pressed')) !== 'true') fail(where, 'choosing an illustration tab unselected the assistant mode');
    await page.unroute('**/api/ask');
    expectApiError = true;
    await page.route('**/api/ask', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'The assistant isn’t set up yet.' }) }));
    await page.fill('#ask-input', 'Senior ML engineer, PyTorch, RAG.');
    await page.click('#ask-send');
    await page.waitForSelector('#ask-answer .ask-error', { timeout: 5000 }).catch(() => fail(where, 'assistant error not shown'));
    await page.waitForTimeout(100);
    // Netlify's own rate limiter answers 429 with no JSON body; the page must say what happened.
    await page.unroute('**/api/ask');
    await page.route('**/api/ask', (route) => route.fulfill({ status: 429, contentType: 'text/html', body: '<html><body>Too Many Requests</body></html>' }));
    await page.click('#ask-send');
    await page.waitForFunction(() => /your network/.test(document.querySelector('#ask-answer .ask-error')?.textContent || ''), null, { timeout: 5000 })
      .catch(async () => fail(where, `rate-limit message unclear: ${await page.textContent('#ask-answer')}`));
    await page.waitForTimeout(100);
    expectApiError = false;
    await page.unroute('**/api/ask');

    const other = theme === 'dark' ? 'light' : 'dark';
    await page.click('.home-nav [data-theme-toggle]');
    await page.waitForTimeout(400); // the other theme's screenshot starts loading here
    if ((await page.evaluate(() => document.documentElement.dataset.theme || 'light')) !== other) fail(where, 'theme toggle did not switch the theme');
    await page.reload({ waitUntil: 'networkidle' });
    if ((await page.evaluate(() => document.documentElement.dataset.theme || 'light')) !== other) fail(where, 'theme choice was not kept after a reload');
    const label = await page.getAttribute('.home-nav [data-theme-toggle]', 'aria-label');
    if (label !== `Switch to ${theme} theme`) fail(where, `theme toggle label is "${label}"`);
    await ctx.close();
  }
}
// With no saved choice, the site follows the system's light or dark setting.
for (const scheme of ['dark', 'light']) {
  const ctx = await browser.newContext({ colorScheme: scheme });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  const shown = await page.evaluate(() => document.documentElement.dataset.theme || 'light');
  if (shown !== scheme) fail(`system ${scheme}`, `with no saved choice the page is ${shown}`);
  await ctx.close();
}
await browser.close();

if (failures.length) {
  console.error(`${failures.length} problem(s):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log(`Smoke test passed (${PAGES.length} pages, ${checkedLinks.size} internal URLs).`);
