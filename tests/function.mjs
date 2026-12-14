// Checks the functions without the network: /api/ask's request handling (no key, no model call), and /api/github's
// reading of GitHub's calendar markup (a copy built below; tests/github-live.mjs reads the real page).
// Usage: npm ci && node tests/function.mjs
import handler, { config } from '../netlify/functions/ask.mjs';
import github, { config as ghConfig, parseCalendar, USER } from '../netlify/functions/github.mjs';

delete process.env.SCALEMAX_API_KEY;
const failures = [];
const call = (init, origin = 'https://naishadh.tech') =>
  handler(new Request('https://naishadh.tech/api/ask', { ...init, headers: { 'content-type': 'application/json', origin, ...(init.headers || {}) } }));
const expect = async (label, res, status) => {
  if (res.status !== status) failures.push(`${label}: expected ${status}, got ${res.status} ${await res.text()}`);
};

if (config.path !== '/api/ask') failures.push(`path is ${config.path}`);
const rl = config.rateLimit;
if (!rl || !(rl.windowSize <= 180)) failures.push('rate limit missing, or its window is longer than Netlify allows (180 s)');
else if (rl.windowLimit / rl.windowSize * 60 > 10) failures.push('rate limit too loose: more than 10 requests a minute sustained');
else if (rl.windowLimit < 12) failures.push('rate limit too tight: a visitor trying the examples and a few questions would be blocked');
await expect('GET', await call({ method: 'GET' }), 405);
await expect('other site', await call({ method: 'POST', body: JSON.stringify({ mode: 'ask', text: 'hi' }) }, 'https://example.com'), 403);
await expect('no origin', await call({ method: 'POST', body: JSON.stringify({ mode: 'ask', text: 'hi' }) }, ''), 403);
await expect('deploy preview', await call({ method: 'POST', body: JSON.stringify({ mode: 'ask', text: 'hi' }) }, 'https://deploy-preview-2--naishadh.netlify.app'), 503);
await expect('not JSON', await call({ method: 'POST', body: 'hello' }), 400);
await expect('unknown mode', await call({ method: 'POST', body: JSON.stringify({ mode: 'chat', text: 'hi' }) }), 400);
await expect('empty text', await call({ method: 'POST', body: JSON.stringify({ mode: 'ask', text: '   ' }) }), 400);
await expect('question too long', await call({ method: 'POST', body: JSON.stringify({ mode: 'ask', text: 'x'.repeat(501) }) }), 413);
await expect('job description too long', await call({ method: 'POST', body: JSON.stringify({ mode: 'fit', text: 'x'.repeat(6001) }) }), 413);
await expect('no key configured', await call({ method: 'POST', body: JSON.stringify({ mode: 'fit', text: 'ML engineer, PyTorch' }) }), 503);

// ---------- /api/github ----------
// The shape of GitHub's calendar: a row per weekday, a <td> per day with data-date and data-level (attribute order
// varies), blank padding cells, and a <tool-tip> per day whose text holds the count.
function calendarHtml(counts = {}, { start = '2025-12-14', days = 366, skipTip = '' } = {}) {
  const t0 = Date.parse(`${start}T00:00:00Z`), lead = new Date(t0).getUTCDay();
  const rows = Array.from({ length: 7 }, (_, r) => [`<td class="ContributionCalendar-label"><span class="sr-only">Day ${r}</span></td>`]);
  for (let r = 0; r < lead; r++) rows[r].push('<td class="ContributionCalendar-day"></td>');
  const tips = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(t0 + i * 864e5), date = d.toISOString().slice(0, 10), row = d.getUTCDay(), col = Math.floor((i + lead) / 7);
    const id = `contribution-day-component-${row}-${col}`, n = counts[date] || 0;
    const level = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
    rows[row].push(i % 2
      ? `<td tabindex="0" data-ix="${col}" aria-selected="false" aria-describedby="contribution-graph-legend-level-${level}" style="width: 10px" data-date="${date}" id="${id}" data-level="${level}" role="gridcell" data-view-component="true" class="ContributionCalendar-day"></td>`
      : `<td id="${id}" class="ContributionCalendar-day" data-level="${level}" data-date="${date}" role="gridcell"></td>`);
    if (date === skipTip) continue;
    const text = n ? `${n.toLocaleString('en-US')} contribution${n === 1 ? '' : 's'} on ${date}.` : `No contributions on ${date}.`;
    tips.push(`<tool-tip id="tooltip-${i}" for="${id}" popover="manual" data-direction="n" data-type="label" data-view-component="true" class="sr-only position-absolute">${text}</tool-tip>`);
  }
  return `<div class="js-yearly-contributions"><h2 id="js-contribution-activity-description" class="f4 text-normal mb-2">\n  1,042 contributions\n  in the last year\n</h2>`
    + `<table class="ContributionCalendar-grid js-calendar-graph-table"><tbody>${rows.map((r) => `<tr style="height: 10px">${r.join('')}</tr>`).join('\n')}</tbody></table>\n${tips.join('\n')}</div>`;
}
const COUNTS = { '2025-12-16': 8, '2026-01-07': 1, '2026-12-02': 1024, '2026-12-13': 9 };
try {
  const cal = parseCalendar(calendarHtml(COUNTS));
  if (cal.days.length !== 366) failures.push(`github: expected 366 days, got ${cal.days.length}`);
  if (cal.days[0][0] !== '2025-12-14' || cal.days.at(-1)[0] !== '2026-12-14') failures.push(`github: days not in date order (${cal.days[0][0]} … ${cal.days.at(-1)[0]})`);
  if (cal.total !== 1042) failures.push(`github: total ${cal.total}, expected 1042`);
  const dec2 = cal.days.find((d) => d[0] === '2026-12-02');
  if (!dec2 || dec2[1] !== 1024 || dec2[2] !== 4) failures.push(`github: "1,024 contributions" read as ${dec2}`);
  if (cal.days.find((d) => d[0] === '2026-01-07')[1] !== 1) failures.push('github: "1 contribution" misread');
} catch (err) { failures.push(`github: a well-formed calendar was rejected: ${err.message}`); }
const rejects = (label, html) => { try { parseCalendar(html); failures.push(`github: accepted ${label}`); } catch { /* expected */ } };
rejects('a page with no calendar', '<html><body>Sign in to GitHub</body></html>');
rejects('a day without a count', calendarHtml(COUNTS, { skipTip: '2026-06-01' }));
rejects('a calendar with a missing day', calendarHtml(COUNTS).replace(/<td[^>]*data-date="2026-03-03"[^>]*><\/td>/, ''));
rejects('a day with no level', calendarHtml(COUNTS).replace(/(data-date="2026-04-04"[^>]*?) data-level="\d"/, '$1'));

if (ghConfig.path !== '/api/github') failures.push(`github: path is ${ghConfig.path}`);
if (!ghConfig.rateLimit || !(ghConfig.rateLimit.windowSize <= 180)) failures.push('github: rate limit missing or longer than Netlify allows');
const realFetch = globalThis.fetch, realError = console.error;
const withGitHub = async (answer) => {
  const seen = [];
  globalThis.fetch = async (url) => { seen.push(String(url)); if (answer instanceof Error) throw answer; return answer.clone(); };
  console.error = () => {};
  try { return { res: await github(new Request('https://naishadh.tech/api/github')), seen }; } finally { globalThis.fetch = realFetch; console.error = realError; }
};
{
  const { res, seen } = await withGitHub(new Response(calendarHtml(COUNTS), { status: 200, headers: { 'content-type': 'text/html' } }));
  const body = await res.json();
  if (seen[0] !== `https://github.com/users/${USER}/contributions`) failures.push(`github: fetched ${seen[0]}`);
  if (res.status !== 200 || body.total !== 1042 || body.days.length !== 366) failures.push(`github: good page answered ${res.status} ${JSON.stringify(body).slice(0, 120)}`);
  const cdn = res.headers.get('netlify-cdn-cache-control') || '';
  if (!/durable/.test(cdn) || !/s-maxage=\d+/.test(cdn) || !/stale-while-revalidate=\d+/.test(cdn)) failures.push(`github: success not cached by the CDN (${cdn})`);
}
for (const [label, answer] of [['GitHub down', new Response('oops', { status: 503 })], ['network error', new Error('ECONNRESET')], ['page changed', new Response('<html>new design</html>', { status: 200 })]]) {
  const { res } = await withGitHub(answer);
  if (res.status !== 502) failures.push(`github: ${label} answered ${res.status}, expected 502`);
  if (!/no-store/.test(res.headers.get('netlify-cdn-cache-control') || '')) failures.push(`github: ${label} answer could be cached`);
}
if ((await github(new Request('https://naishadh.tech/api/github', { method: 'POST' }))).status !== 405) failures.push('github: POST not refused');

if (failures.length) {
  console.error(`${failures.length} problem(s):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log('Function checks passed.');
