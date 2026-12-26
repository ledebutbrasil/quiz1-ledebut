import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = new URL(process.env.QUIZ_BASE_URL || 'http://127.0.0.1:8080');
const activeTime = new Date('2026-12-26T12:00:00-03:00');
const end = Date.parse('2027-01-16T00:00:00-03:00');
const campaignURL = '/?utm_source=meta&utm_campaign=verao-quiz-ci&utm_content=cachos-1l&fbclid=teste-ci';
const productURL = 'https://ledebut.com.br/products/cachos-creme-de-pentear-1l-copy';
const checkoutRoot = 'https://seguro.ledebut.com.br/r/4VIS42E627:';
const extras = [
  { key: 'shampoo', variant: '48975939043615', code: 'MV9JY0BNO2', regular: '39.99', price: 3694 },
  { key: 'reparador', variant: '48975996223775', code: 'G463TA6VX6', regular: '49.9', price: 3990 },
  { key: 'heal', variant: '50798127382815', code: '8RHSZKTNL4', regular: '69.94', price: 5999 },
];
const brl = cents => (cents / 100).toFixed(2).replace('.', ',');
const offers = [
  { qty: 1, total: '59,99', unit: '59,99', old: '110,00', value: 59.99, percent: 45, saved: '50,01' },
  { qty: 2, total: '109,98', unit: '54,99', old: '220,00', value: 109.98, percent: 50, saved: '110,02' },
  { qty: 3, total: '158,97', unit: '52,99', old: '330,00', value: 158.97, percent: 52, saved: '171,03' },
];

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];

async function openQuiz(viewport, options = {}, stock = 'available') {
  const page = await browser.newPage({ viewport, ...options });
  page.on('pageerror', error => errors.push(String(error)));
  const context = page.context();
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === base.origin) {
      if (/\.mp4$/i.test(url.pathname)) errors.push('Vídeo solicitado antes da reprodução: ' + url.pathname);
      return route.continue();
    }
    if (url.href === 'https://bddf99-3.myshopify.com/api/2026-10/graphql.json') {
      if (stock === 'offline') return route.abort();
      const data = {};
      for (const item of extras) {
        const available = stock !== 'limited' || item.key !== 'shampoo';
        const price = stock === 'limited' && item.key === 'heal' ? '72.00' : item.regular;
        data[item.key] = {
          availableForSale: available,
          variants: { nodes: [{
            id: 'gid://shopify/ProductVariant/' + item.variant, availableForSale: available,
            price: { amount: price, currencyCode: 'BRL' },
          }] },
        };
      }
      return route.fulfill({ json: { data }, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    return route.abort();
  });
  await context.addInitScript(() => {
    window.quizEvents = [];
    window.checkoutClicks = [];
    window.fbq = (...args) => window.quizEvents.push(args);
    document.addEventListener('click', event => {
      const checkout = event.target.closest('a[data-checkout]');
      if (checkout) {
        event.preventDefault();
        window.checkoutClicks.push(checkout.href);
      }
    });
  });
  await page.clock.install({ time: activeTime });
  page.setDefaultTimeout(10000);
  return page;
}

async function goTo(page, path) {
  await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
}

async function checkLayout(page) {
  const fits = await page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
  );
  assert.ok(fits, 'Conteúdo excede a largura da tela em ' + new URL(page.url()).pathname);
}

async function checkScrollingRibbon(page) {
  const ribbon = page.locator('.black-ribbon');
  const track = ribbon.locator('.black-track');
  const timer = track.getByRole('timer');
  await timer.waitFor();
  assert.equal(await ribbon.getByRole('timer').count(), 1);
  assert.equal(await ribbon.locator('button').count(), 0);
  await ribbon.hover();
  // Measure motion after the display font has settled into its final width.
  await page.evaluate(() => document.fonts.ready);

  // Compare physical positions while the pointer stays over the ribbon.
  const positions = () => track.evaluate(el => [
    el.getBoundingClientRect().left,
    el.querySelector('[role=timer]').getBoundingClientRect().left,
    el.querySelector('.black-item').getBoundingClientRect().left,
  ]);
  const before = await positions();
  await page.waitForFunction(start =>
    Math.abs(document.querySelector('.black-track').getBoundingClientRect().left - start) > 4,
    before[0]);
  const after = await positions();
  const travel = after[0] - before[0];
  for (const index of [1, 2]) {
    assert.ok(Math.abs(after[index] - before[index] - travel) < 2, 'Texto e relógio devem acompanhar a faixa');
  }
  await checkLayout(page);
}

async function followQuiz(page) {
  await goTo(page, campaignURL);
  await page.getByText(/no final.*oferta de verão/i).first().waitFor();
  const cover = page.locator('.funnel-cover img');
  await cover.evaluate(img => img.decode());
  assert.ok((await cover.getAttribute('src')).endsWith('/verao-cachos.webp'));
  assert.doesNotMatch(await page.locator('#root').innerText(), /natal|black friday/i);
  await checkScrollingRibbon(page);
  await page.getByRole('button', { name: 'Começar o quiz' }).click();
  const answers = [/^Crespo/i, /^Fino/i, /^Todos os dias/i, /^Frizz/i];
  for (const [index, answer] of answers.entries()) {
    await page.waitForURL('**/pergunta-' + (index + 1));
    await checkLayout(page);
    await page.getByRole('button', { name: answer }).click();
  }
  await page.waitForURL('**/resultado', { timeout: 18000 });
  await page.goBack();
  await page.waitForURL('**/pergunta-4');
  const previous = page.getByRole('button', { name: /^Frizz/i });
  assert.equal(await previous.getAttribute('aria-pressed'), 'true');
  await previous.click();
  await page.waitForURL('**/resultado');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /controlar o frizz/i }).waitFor();
  const profile = page.locator('dl[aria-label="Suas respostas"]');
  assert.match(await profile.innerText(), /crespo/i);
  assert.match(await profile.innerText(), /fino/i);
  await checkLayout(page);
  await page.getByRole('button', { name: 'Ver minha oferta de Verão' }).click();
  await page.waitForURL('**/oferta');
  await page.getByText(/52,99 por frasco/).waitFor();
  assert.match(await page.locator('.sale-deadline').innerText(), /15\/01 às 23h59/);
  await checkLayout(page);
  await page.getByRole('button', { name: 'Escolher minha quantidade' }).first().click();
  await page.waitForURL('**/comprar');
  const completions = await page.evaluate(() => window.quizEvents.filter(e => e[1] === 'CompleteRegistration').length);
  assert.equal(completions, 1, 'Conclusão do quiz');
  await page.reload({ waitUntil: 'domcontentloaded' });
}

const normalize = text => text.replace(/\s+/g, ' ');
async function checkOffers(page) {
  const radios = page.getByRole('radio');
  await radios.first().waitFor({ state: 'attached' });
  assert.equal(await radios.count(), offers.length);
  await page.locator('.sale-extras').waitFor();
  assert.equal(await page.locator('.sale-extras input:checked').count(), 0);
  for (const { qty, total, unit, old, value, percent, saved } of offers) {
    const label = page.locator('label[for="qty-' + qty + '"]');
    const radio = page.locator('input[name="quiz-quantity"][value="' + qty + '"]');
    assert.ok(normalize(await label.locator('del').innerText()).includes('R$ ' + old));
    assert.ok(normalize(await label.locator('[data-total]').innerText()).includes('R$ ' + total));
    assert.ok(normalize(await label.locator('[data-unit]').innerText()).includes('R$ ' + unit));
    assert.ok((await label.locator('.sale-discount').innerText()).startsWith(percent + '% OFF'));
    await label.click();
    assert.equal(await radio.isChecked(), true);
    assert.ok(normalize(await page.locator('.sale-savings').innerText()).includes('R$ ' + saved));
    const cta = page.getByRole('link', { name: new RegExp('Comprar ' + qty + ' frasco', 'i') });
    assert.ok(normalize(await cta.innerText()).includes('R$ ' + total));
    await cta.click();
    const { checkoutClicks, events } = await page.evaluate(() => ({
      checkoutClicks: window.checkoutClicks,
      events: window.quizEvents.filter(e => e[1] === 'InitiateCheckout'),
    }));
    assert.equal(events.length, qty);
    assert.equal(checkoutClicks.length, qty);
    const target = new URL(checkoutClicks.at(-1));
    assert.equal(target.origin + target.pathname, checkoutRoot + qty);
    assert.equal(target.searchParams.get('utm_source'), 'meta');
    assert.equal(target.searchParams.get('utm_campaign'), 'verao-quiz-ci');
    assert.equal(target.searchParams.get('utm_content'), 'cachos-1l');
    assert.equal(target.searchParams.get('fbclid'), 'teste-ci');
    const event = events.at(-1)[2];
    assert.equal(event.variant, qty + 'un');
    assert.equal(event.num_items, qty);
    assert.equal(event.currency, 'BRL');
    assert.equal(event.value, value);
  }
}

async function checkExtras(page) {
  const boxes = page.getByRole('checkbox');
  const cta = page.locator('a[data-checkout]');
  assert.equal(await boxes.count(), 3);
  for (const offer of offers) {
    const radio = page.locator('#qty-' + offer.qty);
    await radio.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await radio.check();
    // Gray code visits all subsets with one change per step, then returns to no extras.
    for (const mask of [0, 1, 3, 2, 6, 7, 5, 4, 0]) {
      const chosen = extras.filter((extra, index) => mask & (1 << index));
      for (let i = 0; i < extras.length; i++) {
        const box = page.locator('input[name=extra][value=' + extras[i].key + ']');
        if ((await box.isChecked()) === chosen.includes(extras[i])) continue;
        await box.evaluate(el => el.scrollIntoView({ block: 'center' }));
        await box.setChecked(chosen.includes(extras[i]));
      }
      const total = chosen.reduce((amount, extra) => amount + extra.price, Math.round(offer.value * 100));
      const link = new URL(await cta.getAttribute('href'));
      assert.equal(link.origin + link.pathname, checkoutRoot + offer.qty + chosen.map(e => ',' + e.code + ':1').join(''));
      assert.equal(link.searchParams.get('utm_content'), 'cachos-1l');
      assert.equal(link.searchParams.get('fbclid'), 'teste-ci');
      assert.ok(normalize(await cta.innerText()).includes('R$ ' + brl(total)));
      if (mask === 7) {
        await cta.click();
        const event = await page.evaluate(() => window.quizEvents.filter(e => e[1] === 'InitiateCheckout').at(-1)[2]);
        assert.equal(event.value, total / 100);
        assert.equal(event.num_items, offer.qty + 3);
      }
    }
  }
}

async function checkExpired(page) {
  const shop = page.getByRole('link', { name: 'Ver preço na loja' });
  await shop.waitFor();
  const url = new URL(await shop.getAttribute('href'), base);
  assert.equal(url.origin + url.pathname, productURL);
  assert.equal(await page.getByRole('radio').count(), 0);
  assert.equal(await page.getByRole('checkbox').count(), 0);
  assert.equal(await page.locator('a[data-checkout]').count(), 0);
  assert.equal(await page.locator('.black-ribbon').count(), 0);
  assert.doesNotMatch(await page.locator('#root').innerText(), /59,99|109,98|158,97|52,99|54,99|oferta de verão|natal|black friday/i);
}

try {
  const mobile = await openQuiz({ width: 390, height: 844 });
  await followQuiz(mobile);
  await checkOffers(mobile);
  await checkExtras(mobile);
  for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 1440, height: 900 }]) {
    await mobile.setViewportSize(viewport);
    await checkLayout(mobile);
    const checkout = mobile.locator('a[data-checkout]');
    await checkout.scrollIntoViewIfNeeded();
    await checkout.click({ trial: true });
  }
  await goTo(mobile, '/comprar?utm_source=meta&utm_campaign=segunda-visita');
  const directCheckout = new URL(await mobile.locator('a[data-checkout]').getAttribute('href'));
  assert.equal(directCheckout.searchParams.get('utm_campaign'), 'segunda-visita');
  assert.equal(directCheckout.searchParams.has('fbclid'), false, 'Não reutilizar o clique da visita anterior');
  await mobile.context().close();

  for (const condition of ['limited', 'offline']) {
    const fallback = await openQuiz({ width: 360, height: 740 }, {}, condition);
    const settled = fallback.waitForEvent(condition === 'offline' ? 'requestfailed' : 'requestfinished',
      request => request.url().includes('myshopify.com/api/'));
    await goTo(fallback, '/comprar');
    await settled;
    if (condition === 'limited') await fallback.getByRole('checkbox', { name: /Reparador/ }).waitFor();
    assert.equal(await fallback.getByRole('checkbox').count(), condition === 'limited' ? 1 : 0);
    assert.equal(await fallback.locator('a[data-checkout]').getAttribute('href'), checkoutRoot + '3');
    await fallback.context().close();
  }

  const desktop = await openQuiz({ width: 1440, height: 900 });
  await followQuiz(desktop);
  await checkOffers(desktop);
  await checkExtras(desktop);
  const ribbon = desktop.locator('.black-ribbon');
  const timer = ribbon.getByRole('timer');
  await desktop.emulateMedia({ reducedMotion: 'reduce' });
  await timer.waitFor();
  assert.equal(await timer.count(), 1);
  const timerBox = await timer.boundingBox();
  assert.ok(timerBox && timerBox.x >= 0 && timerBox.x + timerBox.width <= desktop.viewportSize().width,
    'O relógio deve ficar visível por inteiro com movimento reduzido');
  const moving = await ribbon.evaluate(el => el.getAnimations({ subtree: true })
    .some(anim => anim.playState === 'running' && anim.effect.getTiming().iterations === Infinity));
  assert.equal(moving, false, 'A faixa deve respeitar movimento reduzido');
  await desktop.clock.pauseAt(new Date(end - 2000));
  assert.match(await timer.getAttribute('aria-label'), /0 dias, 0 horas, 0 minutos e 2 segundos/);
  await desktop.clock.runFor(1000);
  assert.match(await timer.getAttribute('aria-label'), /0 dias, 0 horas, 0 minutos e 1 segundo/);
  await desktop.clock.runFor(1000);
  await checkExpired(desktop);
  await desktop.reload({ waitUntil: 'domcontentloaded' });
  await checkExpired(desktop);
  await goTo(desktop, '/');
  await desktop.getByRole('button', { name: 'Começar o quiz' }).waitFor();
  assert.doesNotMatch(await desktop.locator('#root').innerText(), /oferta de verão|verão ledebut|natal|oferta black|black friday/i);
  await desktop.context().close();
  assert.deepEqual(errors, []);
  console.log('Quiz, layout, 24 combinações, estoque, checkout Yampi, eventos Meta, atribuição e fim da campanha conferidos.');
} finally {
  await browser.close();
}
