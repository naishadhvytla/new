// CI-only smoke test. The deployed site has no build step and does not ship this file's dependencies.
// Usage: node tests/smoke.mjs http://127.0.0.1:8080/
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.argv[2] || 'http://127.0.0.1:8080/';
const failures = [];
const fail = (where, msg) => failures.push(`[${where}] ${msg}`);

const browser = await chromium.launch();
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  for (const scheme of ['light', 'dark']) {
    const where = `${vp.width}px ${scheme}`;
    const ctx = await browser.newContext({ viewport: vp, colorScheme: scheme });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => fail(where, `page error: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') fail(where, `console error: ${m.text()}`); });
    page.on('response', (r) => { if (r.url().startsWith(BASE) && r.status() >= 400) fail(where, `HTTP ${r.status()} ${r.url()}`); });
    page.on('requestfailed', (r) => { if (r.url().startsWith(BASE)) fail(where, `request failed ${r.url()}`); });

    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900); // let the load-in finish before measuring contrast

    const dom = await page.evaluate(() => {
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
      const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
      const h1 = [...document.querySelectorAll('h1')];
      const broken = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.getElementById(h.slice(1)));
      const unnamed = [...document.querySelectorAll('button, a')].filter((b) => !(b.getAttribute('aria-label') || b.textContent.trim())).map((b) => b.outerHTML.slice(0, 80));
      const bg = getComputedStyle(document.body).backgroundColor;
      return { dupes, h1: h1.length, h1Name: h1[0] && h1[0].textContent.trim(), broken, unnamed, bg, overflow: document.documentElement.scrollWidth > innerWidth };
    });
    if (dom.dupes.length) fail(where, `duplicate ids: ${dom.dupes.join(', ')}`);
    if (dom.h1 !== 1 || !dom.h1Name) fail(where, 'expected exactly one named h1');
    if (dom.broken.length) fail(where, `anchors with no target: ${dom.broken.join(', ')}`);
    if (dom.unnamed.length) fail(where, `controls without a name: ${dom.unnamed.join(' | ')}`);
    if (dom.overflow) fail(where, 'page scrolls sideways');
    // Links to files in this site (the résumé PDF) must resolve.
    const local = await page.$$eval('a[href]', (as) => [...new Set(as.map((a) => a.getAttribute('href')).filter((h) => !/^(#|https?:|mailto:)/.test(h)))]);
    for (const href of local) {
      const res = await page.request.get(new URL(href, BASE).href);
      if (!res.ok()) fail(where, `link ${href} returned HTTP ${res.status()}`);
    }
    const wantBg = scheme === 'dark' ? 'rgb(10, 10, 10)' : 'rgb(250, 250, 250)';
    if (dom.bg !== wantBg) fail(where, `page did not follow the ${scheme} OS setting (background ${dom.bg})`);

    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    axe.violations.filter((v) => ['serious', 'critical'].includes(v.impact))
      .forEach((v) => fail(where, `axe ${v.impact}: ${v.id} (${v.nodes.length} nodes) ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; ')}`));

    // Theme toggle flips the theme and the choice survives a reload.
    const other = scheme === 'dark' ? 'light' : 'dark';
    await page.click('.foot .theme-toggle');
    if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== other) fail(where, 'theme toggle did not switch the theme');
    await page.reload({ waitUntil: 'networkidle' });
    if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== other) fail(where, 'theme choice was not kept after a reload');
    const label = await page.getAttribute('.foot .theme-toggle', 'aria-label');
    if (label !== `Switch to ${scheme} theme`) fail(where, `theme toggle label is "${label}"`);

    // Copy email reports a result either way.
    await page.locator('#contact').scrollIntoViewIfNeeded();
    await page.click('#copy-email');
    await page.waitForFunction(() => document.getElementById('copy-status').textContent.trim().length > 0, null, { timeout: 2000 })
      .catch(() => fail(where, 'copy email gave no feedback'));

    // The section index marks the section in view (wide screens only).
    if (vp.width >= 1180) {
      await page.evaluate(() => document.getElementById('projects').scrollIntoView({ behavior: 'instant', block: 'start' }));
      await page.waitForTimeout(300);
      const active = await page.evaluate(() => { const a = document.querySelector('.index a.is-active'); return a && a.hash; });
      if (active !== '#projects') fail(where, `section index marks ${active} while Projects is in view`);
    }
    await ctx.close();
  }
}
await browser.close();

if (failures.length) {
  console.error(`${failures.length} problem(s):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log('Smoke test passed.');
