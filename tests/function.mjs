// Checks the /api/ask function's request handling without calling the model (no key, no network).
// Usage: npm ci && node tests/function.mjs
import handler, { config } from '../netlify/functions/ask.mjs';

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

if (failures.length) {
  console.error(`${failures.length} problem(s):\n${failures.join('\n')}`);
  process.exit(1);
}
console.log('Function checks passed.');
