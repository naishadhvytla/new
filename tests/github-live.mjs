// Reads the real GitHub calendar, to catch GitHub changing its page. Needs the network.
// CI runs it as a warning only: a failure here means the next deploy keeps the last calendar it published.
// Usage: node tests/github-live.mjs
import { readCalendar } from '../tools/github-calendar.mjs';

try {
  const data = await readCalendar();
  const active = data.days.filter((d) => d[1] > 0).length;
  console.log(`Read GitHub's calendar for ${data.user}: ${data.total} contributions on ${active} days, ${data.days[0][0]} to ${data.days.at(-1)[0]} (${data.days.length} days).`);
} catch (err) {
  console.log(`::warning title=GitHub calendar::Could not read GitHub's calendar (${err.message}). Deploys will keep the last calendar they published until this is fixed.`);
  process.exit(1);
}
