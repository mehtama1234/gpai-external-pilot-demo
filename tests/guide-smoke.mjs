// Playwright smoke test for the Guide pages. Run: node tests/guide-smoke.mjs
// Serves the repo root, opens each page at 1440 and 390 wide, checks 0 console
// errors, no horizontal scroll, and drives the four states (loading, empty,
// error + retry, populated) by intercepting the real data requests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.md': 'text/plain', '.jsonl': 'text/plain' };
const server = createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try { const b = await readFile(join(ROOT, p.endsWith('/') ? p + 'index.html' : p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end('not found'); }
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}/guide/`;
const PAGES = ['index.html', 'scenario.html?g=1', 'scenario.html?g=3', 'scenario.html?g=9', 'evidence.html'];
let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) fails++; };

const browser = await chromium.launch();
try {
  for (const width of [1440, 390]) {
    for (const p of PAGES) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const errs = [];
      page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
      page.on('pageerror', (e) => errs.push(e.message));
      await page.goto(base + p, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => !document.querySelector('[aria-busy=true]'));
      const pop = await page.locator('[data-state=populated]').count();
      const sw = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(errs.length === 0, `${width} ${p}: 0 console errors ${errs.join(' | ')}`);
      check(pop > 0, `${width} ${p}: populated (${pop} panels)`);
      check(sw <= 0, `${width} ${p}: no horizontal scroll (${sw})`);
      await page.close();
    }
  }
  // loading, error + retry, empty: intercept the real manifest request.
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let mode = 'hold', release;
  const held = new Promise((r) => { release = r; });
  await page.route('**/guide/data/manifest.json', async (route) => {
    if (mode === 'hold') { await held; return route.continue(); }
    if (mode === 'fail') return route.fulfill({ status: 500, body: 'boom' });
    if (mode === 'empty') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ gates: [], bundles: [], outputs: [], envelopes: [] }) });
    return route.continue();
  });
  page.goto(base + 'index.html');
  await page.waitForSelector('#floor [data-state=loading]');
  check(true, 'loading state shown while manifest is pending');
  mode = 'fail'; release();
  await page.goto(base + 'index.html', { waitUntil: 'networkidle' });
  check(await page.locator('#gates-body [data-state=error] [data-retry]').count() === 1, 'error state with Retry button');
  mode = 'live';
  await page.click('#gates-body [data-retry]');
  await page.waitForSelector('#gates-body[data-state=populated]');
  check(true, 'Retry recovers to populated');
  mode = 'empty';
  await page.goto(base + 'index.html', { waitUntil: 'networkidle' });
  check(await page.locator('#gates-body [data-state=empty]').count() === 1, 'empty state shown');
} finally {
  await browser.close();
  server.close();
}
if (fails) { console.error(`${fails} check(s) failed`); process.exit(1); }
console.log('all Guide smoke checks passed');
