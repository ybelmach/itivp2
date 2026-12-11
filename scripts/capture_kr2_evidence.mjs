import playwright from '/Users/ybelmach/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.js';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const { chromium } = playwright;
const outputDir = resolve(process.argv[2] ?? 'reports/kr2_evidence');
await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  args: ['--no-first-run', '--no-default-browser-check'],
});

const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const requests = [];
page.on('request', (request) => {
  if (request.url().includes('/api/')) requests.push({ method: request.method(), url: request.url() });
});

await page.goto('https://itivp.ybelmach.ru/', { waitUntil: 'networkidle', timeout: 30_000 });
await page.screenshot({ path: resolve(outputDir, '01-catalog.png'), fullPage: true });

await page.goto('https://itivp.ybelmach.ru/materials/15', { waitUntil: 'networkidle', timeout: 30_000 });
await page.locator('article.detail').waitFor({ state: 'visible', timeout: 15_000 });
await page.screenshot({ path: resolve(outputDir, '02-material-details.png'), fullPage: true });

await page.goto('https://itivp.ybelmach.ru/login', { waitUntil: 'networkidle', timeout: 30_000 });
await page.screenshot({ path: resolve(outputDir, '03-login-form.png'), fullPage: true });

await page.goto('https://itivp.ybelmach.ru/?search=zzzzzzzzzzzzzzzzzzzz', { waitUntil: 'networkidle', timeout: 30_000 });
await page.screenshot({ path: resolve(outputDir, '04-empty-search.png'), fullPage: true });

await page.goto('https://itivp.ybelmach.ru/materials/999999', { waitUntil: 'networkidle', timeout: 30_000 });
await page.locator('[role="alert"]').waitFor({ state: 'visible', timeout: 15_000 });
await page.screenshot({ path: resolve(outputDir, '06-not-found-error.png'), fullPage: true });

const formPage = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
await formPage.goto('https://itivp.ybelmach.ru/login', { waitUntil: 'networkidle', timeout: 30_000 });
await formPage.getByLabel('Email').fill('admin@example.com');
await formPage.getByLabel('Пароль').fill(process.env.KR2_TEST_PASSWORD ?? '');
await Promise.all([
  formPage.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 15_000 }),
  formPage.getByRole('button', { name: 'Войти' }).click(),
]);
await formPage.goto('https://itivp.ybelmach.ru/materials/new', { waitUntil: 'networkidle', timeout: 30_000 });
await formPage.getByRole('heading', { name: 'Новый материал' }).waitFor({ state: 'visible', timeout: 15_000 });
await formPage.screenshot({ path: resolve(outputDir, '07-new-material-form.png'), fullPage: true });

// Delay only this browser's production response to make the existing loading UI observable.
// No server data or application state is changed.
const loadingPage = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
await loadingPage.route('**/api/materials?**', async (route) => {
  await new Promise((resolveDelay) => setTimeout(resolveDelay, 1_500));
  await route.continue();
});
const loadingNavigation = loadingPage.goto('https://itivp.ybelmach.ru/', { waitUntil: 'networkidle', timeout: 30_000 });
await loadingPage.locator('.skeleton').first().waitFor({ state: 'visible', timeout: 10_000 });
await loadingPage.screenshot({ path: resolve(outputDir, '08-loading-state.png'), fullPage: true });
await loadingNavigation;

const debouncePage = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const debounceRequests = [];
debouncePage.on('request', (request) => {
  if (request.url().includes('/api/materials?')) debounceRequests.push({
    atMs: Date.now(), method: request.method(), url: request.url(),
  });
});
await debouncePage.goto('https://itivp.ybelmach.ru/', { waitUntil: 'networkidle', timeout: 30_000 });
debounceRequests.length = 0;
const search = debouncePage.getByLabel('Поиск');
const startedAt = Date.now();
await search.fill('r');
await debouncePage.waitForTimeout(100);
await search.fill('re');
await debouncePage.waitForTimeout(100);
await search.fill('rea');
await debouncePage.waitForTimeout(700);
await debouncePage.screenshot({ path: resolve(outputDir, '05-debounce-search.png'), fullPage: true });
const assets = await debouncePage.evaluate(() => performance.getEntriesByType('resource')
  .map((entry) => entry.name)
  .filter((url) => url.includes('/assets/')));

await writeFile(resolve(outputDir, 'network-trace.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  origin: 'https://itivp.ybelmach.ru',
  requests,
  debounce: {
    typed: [{ value: 'r', atMs: 0 }, { value: 're', atMs: 100 }, { value: 'rea', atMs: 200 }],
    requests: debounceRequests.map((item) => ({ ...item, afterStartMs: item.atMs - startedAt })),
  },
  productionAssetsObserved: assets,
}, null, 2));
await browser.close();
