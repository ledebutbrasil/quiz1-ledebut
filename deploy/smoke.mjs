import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const base = new URL(process.env.QUIZ_BASE_URL || 'http://127.0.0.1:8080');
const require = createRequire(import.meta.url);
const umd = (name, file) => join(require.resolve(name + '/package.json'), '..', file);
const dependencies = new Map([
  ['/react@18.3.1/umd/react.production.min.js', umd('react', 'umd/react.production.min.js')],
  ['/react-dom@18.3.1/umd/react-dom.production.min.js', umd('react-dom', 'umd/react-dom.production.min.js')],
  ['/@babel/standalone@7.29.0/babel.min.js', require.resolve('@babel/standalone/babel.min.js')],
]);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === base.origin) return route.continue();
    if (url.host === 'unpkg.com' && dependencies.has(url.pathname)) {
      return route.fulfill({ contentType: 'text/javascript', body: await readFile(dependencies.get(url.pathname)) });
    }
    return route.abort();
  });
  await page.addInitScript(() => {
    window.checkoutClicks = [];
    window.quizEvents = [];
    window.open = url => { window.checkoutClicks.push(url); };
    window.fbq = (...args) => { window.quizEvents.push(args); };
  });

  await page.goto(new URL('/?utm_source=migracao&fbclid=teste-ci', base).href, { waitUntil: 'domcontentloaded' });
  await page.locator('button.btn-primary').first().click();
  for (let question = 1; question <= 4; question++) {
    await page.waitForURL('**/pergunta-' + question);
    const choices = page.locator('#root button');
    await choices.last().click();
  }
  await page.waitForURL('**/resultado', { timeout: 18000 });
  await page.locator('button.btn-primary').first().click();
  await page.waitForURL('**/oferta');
  await page.locator('button.btn-primary').first().click();
  await page.waitForURL('**/comprar');
  await page.reload({ waitUntil: 'domcontentloaded' });

  for (let qty = 1; qty <= 3; qty++) {
    await page.locator('button.card-option').nth(qty - 1).click();
    await page.getByRole('button', { name: /garantir oferta/i }).click();
    const { checkout, event } = await page.evaluate(() => ({
      checkout: window.checkoutClicks.at(-1),
      event: window.quizEvents.filter(e => e[1] === 'InitiateCheckout').at(-1),
    }));
    const checkoutUrl = new URL(checkout);
    assert.equal(checkoutUrl.host, 'seguro.ledebut.com.br');
    assert.equal(checkoutUrl.pathname, '/r/4VIS42E627:' + qty);
    assert.equal(checkoutUrl.searchParams.get('utm_source'), 'migracao');
    assert.equal(checkoutUrl.searchParams.get('fbclid'), 'teste-ci');
    assert.equal(event[2].variant, qty + 'un');
  }
  assert.deepEqual(errors, []);
  console.log('Quatro perguntas, rotas, três links e rastreamento conferidos.');
} finally {
  await browser.close();
}
