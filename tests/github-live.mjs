// Reads the real GitHub calendar through the /api/github function, to catch GitHub changing its page.
// Needs the network. CI runs it as a warning only: a failure here means the home page's calendar will stay hidden.
// Usage: node tests/github-live.mjs
import github from '../netlify/functions/github.mjs';

const res = await github(new Request('https://naishadh.tech/api/github'));
const body = await res.json();
if (res.status !== 200) {
  console.log(`::warning title=GitHub calendar::The function could not read GitHub's calendar (${res.status}: ${body.error}). The home page will hide the section until this is fixed.`);
  process.exit(1);
}
const active = body.days.filter((d) => d[1] > 0).length;
console.log(`Read GitHub's calendar for ${body.user}: ${body.total} contributions on ${active} days, ${body.days[0][0]} to ${body.days.at(-1)[0]} (${body.days.length} days).`);
