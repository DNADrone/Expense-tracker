// Layout check: every screen must be exactly as wide as the phone (no zoom-out), with the menu bar flush at the
// bottom, at phone widths from 320 to 412px and with the largest text size.
// Needs Playwright (npm i -D playwright) and a running server (npm run serve).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/home/claude/.npm-global/lib/node_modules/playwright')); }
const BASE = process.env.APP_URL || 'http://localhost:5173/';
const b = await chromium.launch();
const routes = ['#/', '#/transactions', '#/transactions/charts', '#/transactions/recurring', '#/alltime', '#/budget', '#/settings', '#/appearance', '#/categories', '#/add', '#/add?type=income', '#/backups', '#/currency'];
let bad = 0, checked = 0;
for (const scale of ['1', '1.3']) for (const w of [320, 360, 384, 412]) {
  const page = await b.newPage({ viewport: { width: w, height: 760 }, isMobile: true, hasTouch: true });
  await page.goto(BASE + '?today=2027-03-18#/'); await page.waitForTimeout(600);
  await page.getByText('Explore with sample data').click(); await page.waitForTimeout(700);
  for (const r of routes) {
    await page.evaluate((r) => { location.hash = r; }, r); await page.waitForTimeout(300);
    await page.evaluate((sc) => document.documentElement.style.setProperty('--scale', sc), scale); await page.waitForTimeout(100);
    const info = await page.evaluate(() => {
      const de = document.documentElement;
      // Intrinsic overflow: any element sticking out past the screen's right edge, ignoring clipping.
      const out = [...document.querySelectorAll('#app *')].filter((el) => { const rc = el.getBoundingClientRect(); return rc.width > 0 && rc.right > de.clientWidth + 0.5 && !el.closest('.scroll, .bars, svg'); })
        .slice(0, 2).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}"${(el.textContent || '').trim().slice(0, 20)}"`);
      const nav = document.querySelector('.nav')?.getBoundingClientRect();
      return { sw: de.scrollWidth, cw: de.clientWidth, vv: visualViewport.scale, navOk: !nav || (Math.round(nav.bottom) === innerHeight && Math.round(nav.width) === Math.min(de.clientWidth, 560)), out };
    });
    checked++;
    if (info.sw > info.cw || info.vv !== 1 || !info.navOk || info.out.length) { bad++; console.log(scale, w, r, JSON.stringify(info)); }
  }
  await page.close();
}
await b.close();
console.log(`checked ${checked} screen/size combinations, ${bad} with problems`);
if (bad) process.exit(1);
