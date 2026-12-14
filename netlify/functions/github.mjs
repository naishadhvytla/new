// GET /api/github: Naishadh's public GitHub contributions for the last year, as JSON for the home page's calendar.
// Reads the calendar GitHub shows on his profile (no token needed). Netlify's CDN keeps each answer for six hours
// and can serve it for two more days while it refreshes, so GitHub is asked a few times a day at most.
export const config = {
  path: '/api/github',
  // The CDN answers almost every request; this only stops someone using the function to hammer GitHub.
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};

export const USER = 'naishadhvytla';
const SOURCE = `https://github.com/users/${USER}/contributions`;

const noStore = { 'Cache-Control': 'no-store', 'Netlify-CDN-Cache-Control': 'no-store' };
const cached = {
  'Cache-Control': 'public, max-age=900',
  'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=21600, stale-while-revalidate=172800',
};

const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? m[1] : null;
};

// GitHub's calendar is a table: each day is a <td> with data-date and data-level (0-4), and the day's count is in
// the text of the <tool-tip> whose "for" names that cell ("No contributions on …", "1 contribution on …",
// "1,024 contributions on …"). Returns the days in date order, or throws if the page no longer looks like that.
export function parseCalendar(html) {
  const cells = new Map();
  for (const [tag] of html.matchAll(/<td\b[^>]*\sdata-date="[^"]*"[^>]*>/g)) {
    const id = attr(tag, 'id'), date = attr(tag, 'data-date'), level = attr(tag, 'data-level');
    if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[0-4]$/.test(level || '')) throw new Error(`unexpected day cell: ${tag.slice(0, 160)}`);
    cells.set(id, { date, level: Number(level) });
  }
  const counts = new Map();
  for (const [, tagAttrs, text] of html.matchAll(/<tool-tip\b([^>]*)>([^<]*)<\/tool-tip>/g)) {
    const id = attr(tagAttrs, 'for');
    if (!id || !cells.has(id)) continue;
    const t = text.trim();
    const m = t.match(/^([\d,]+) contributions? on /);
    if (m) counts.set(id, Number(m[1].replace(/,/g, '')));
    else if (/^No contributions on /.test(t)) counts.set(id, 0);
  }
  if (cells.size < 350 || cells.size > 371) throw new Error(`expected about a year of days, found ${cells.size}`);
  const days = [...cells].map(([id, { date, level }]) => {
    if (!counts.has(id)) throw new Error(`no count for ${date}`);
    return [date, counts.get(id), level];
  }).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  for (let i = 1; i < days.length; i++) {
    if (Date.parse(days[i][0]) - Date.parse(days[i - 1][0]) !== 86400000) throw new Error(`days are not consecutive at ${days[i][0]}`);
  }
  return { total: days.reduce((s, d) => s + d[1], 0), days };
}

export default async (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return Response.json({ error: 'Use GET.' }, { status: 405, headers: noStore });
  let html;
  try {
    const res = await fetch(SOURCE, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; naishadh.tech contribution calendar)', Accept: 'text/html', 'X-Requested-With': 'XMLHttpRequest' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    html = await res.text();
  } catch (err) {
    console.error('github: fetch failed', err);
    return Response.json({ error: 'GitHub could not be reached.' }, { status: 502, headers: noStore });
  }
  try {
    return Response.json({ user: USER, ...parseCalendar(html), fetched: new Date().toISOString() }, { headers: cached });
  } catch (err) {
    console.error('github: calendar not understood', err);
    return Response.json({ error: 'GitHub’s calendar could not be read.' }, { status: 502, headers: noStore });
  }
};
