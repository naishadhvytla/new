// Reads Naishadh's public GitHub contribution calendar (the one on his profile; no token needed) and writes it as
// JSON for the home page's "On GitHub" section. The Pages deploy workflow runs this on every deploy and every few
// hours, so the calendar stays current without a server.
// Usage: node tools/github-calendar.mjs <out.json>
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

export const USER = 'naishadhvytla';
export const SOURCE = `https://github.com/users/${USER}/contributions`;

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

// Fetches and parses the calendar; throws with a short reason if GitHub can't be reached or its page has changed.
export async function readCalendar(fetchImpl = fetch) {
  const res = await fetchImpl(SOURCE, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; naishadh.tech contribution calendar)', Accept: 'text/html', 'X-Requested-With': 'XMLHttpRequest' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return { user: USER, ...parseCalendar(await res.text()), fetched: new Date().toISOString() };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const out = process.argv[2];
  if (!out) { console.error('Usage: node tools/github-calendar.mjs <out.json>'); process.exit(2); }
  try {
    const data = await readCalendar();
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, JSON.stringify(data));
    const active = data.days.filter((d) => d[1] > 0).length;
    console.log(`Wrote ${out}: ${data.total} contributions on ${active} days, ${data.days[0][0]} to ${data.days.at(-1)[0]}.`);
  } catch (err) {
    console.error(`Could not read GitHub's calendar: ${err.message}`);
    process.exit(1);
  }
}
