// Browser smoke test: clicks through every screen in headless Chrome, in light and dark mode,
// adds/edits/deletes entries and exports the workbook. Usage: node tests/ui/smoke.mjs [baseUrl] [outDir]
// Needs Playwright (npm i -D playwright) and a running server (npm run serve).
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/home/claude/.npm-global/lib/node_modules/playwright')); }

const base = process.argv[2] || 'http://localhost:5173/';
const out = process.argv[3] || 'build-test/screens';
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, acceptDownloads: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/frankfurter|Failed to load resource/i.test(m.text())) errors.push('console: ' + m.text()); });
const shot = async (name, full = true) => { await page.waitForTimeout(250); await page.screenshot({ path: `${out}/${name}.png`, fullPage: full }); };
const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(200); };
const fail = (msg) => { errors.push('check: ' + msg); };

await page.goto(base + '?today=2027-03-18#/');
await page.waitForSelector('text=Welcome');
await shot('01-welcome');
await page.click('text=Explore with sample data');
await page.waitForSelector('text=Top categories');
await shot('02-dashboard');

// Add an expense
await page.click('a.fab');
await page.waitForSelector('#amount');
await page.fill('#amount', '18.05');
await page.fill('#note', 'Smoke test shop');
await shot('03-add-expense', false);
await page.click('text=Save expense');
await page.waitForSelector('.cb-wrap');
if (!(await page.isVisible('.cb-wrap >> text=Smoke test shop'))) fail('the save animation does not show the new expense');
await page.waitForTimeout(1200);
await shot('03b-receipt', false);
await page.click('.cb-actions >> text=Done');
await go('#/transactions');
if (!(await page.isVisible('text=Smoke test shop'))) fail('new entry not listed');

// Undo straight from the save animation
await go('#/add');
await page.waitForSelector('#amount');
await page.fill('#amount', '3.50');
await page.fill('#note', 'Undo me please');
await page.click('text=Save expense');
await page.waitForSelector('.cb-wrap');
await page.click('.cb-actions >> text=Undo');
await page.waitForTimeout(300);
await go('#/transactions');
if (await page.isVisible('text=Undo me please')) fail('Undo did not remove the entry');
await shot('04-transactions');

// Edit it, then delete with undo
await page.click('text=Smoke test shop');
await page.waitForSelector('text=Edit expense');
await page.fill('#amount', '20.00');
await page.click('text=Save changes');
await page.waitForTimeout(300);
await go('#/transactions');
if (!(await page.isVisible('text=£20.00'))) fail('edited amount not shown');
await page.click('text=Smoke test shop');
await page.click('[aria-label="Delete this entry"]');
await page.waitForSelector('.snackbar');
await page.click('.snackbar button');
await page.waitForTimeout(300);
await go('#/transactions');
if (!(await page.isVisible('text=Smoke test shop'))) fail('undo did not restore the entry');
const count = await page.locator('text=Smoke test shop').count();
if (count !== 1) fail(`entry appears ${count} times`);

// Income with counts-towards-next-month
await go('#/add?type=income&date=2027-03-27');
await page.waitForSelector('text=Counts towards');
await page.fill('#amount', '100');
await page.click('text=April 2027');
await shot('05-add-income', false);
await page.click('text=Save income');
await page.waitForSelector('.cb-wrap');
if (!(await page.isVisible('.cb-wrap >> text=Left over this month'))) fail('income save animation missing its summary');
await page.waitForTimeout(1500);
await shot('05b-income-saved', false);
await page.click('.cb-actions >> text=Done');

// Recurring payment instance sheet
await go('#/transactions');
await page.click('button.entry >> nth=0');
await page.waitForSelector('text=Just this month');
await shot('06-recurring-sheet', false);
await page.keyboard.press('Escape');

await go('#/transactions/recurring'); await shot('07-recurring');
await page.click('a.entry >> nth=0'); await page.waitForSelector('text=Edit recurring payment'); await shot('08-edit-recurring');
await go('#/transactions/charts'); await shot('09-charts-monthly');
await page.click('role=radio[name="Weekly"]'); await shot('10-charts-weekly');
await go('#/alltime'); await shot('11-alltime');
await go('#/budget'); await shot('12-budget');
await go('#/categories'); await shot('13-categories');
await go('#/settings'); await shot('14-settings');
await go('#/appearance'); await shot('15-appearance');

// Over-income month: a big expense makes the dashboard turn red
await go('#/add?date=2027-03-16');
await page.waitForSelector('#amount');
await page.fill('#amount', '2600');
await page.fill('#note', 'New laptop');
await page.click('text=Save expense');
await page.waitForSelector('.cb-wrap');
await page.click('.cb-actions >> text=Done');
await go('#/');
if (!(await page.isVisible('text=Spending above income'))) fail('alarm mode not shown');
await page.waitForTimeout(3400);
await shot('16-dashboard-alarm');
await go('#/budget');
if (!(await page.isVisible('.alarm-strip'))) fail('alarm strip missing on other pages');
await go('#/');

// Dark mode, another accent
await go('#/appearance');
await page.click('role=radio[name="Dark"]');
await page.click('role=radio[name="Teal"]');
await go('#/'); await shot('17-dashboard-dark-alarm');
await go('#/transactions'); await shot('18-transactions-dark');
await go('#/add'); await shot('19-add-dark', false);
await go('#/budget'); await shot('20-budget-dark');

// Excel export
await go('#/settings');
const [download] = await Promise.all([page.waitForEvent('download'), page.click('text=Export to Excel (v2 layout)')]);
await download.saveAs('build-test/ui-export.xlsx');

await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('UI smoke test passed');
