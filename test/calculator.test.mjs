import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

let browser;
const url = new URL('../index.html', import.meta.url).href;
before(async () => {
  browser = await chromium.launch({channel: 'chromium', args: ['--disable-accelerated-2d-canvas']});
});
after(async () => { await browser?.close(); });

async function openCalculator(t, options) {
  const page = await browser.newPage(options);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(url);
  await page.locator('#math-field textarea').waitFor({state: 'attached'});
  return page;
}

test('the bundled editor plots all presets and evaluates a typed function', async t => {
  const page = await openCalculator(t, {viewport: {width: 1440, height: 900}});
  for (const [id, label] of Object.entries({sine: 'sin(x)', quadratic: 'x²', cubic: 'x³', absolute: 'abs(x)'})) {
    await page.locator(`[data-preset="${id}"]`).click();
    assert.equal(await page.locator('#plot-expression').textContent(), 'f(x) = ' + label);
  }
  await page.locator('.equation-box').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('3x+2');
  await page.keyboard.press('Enter');
  await page.locator('#derivative').check();
  await page.waitForFunction(() => document.querySelector('#tangent').textContent === 'y = 3x + 2');
  assert.equal(await page.locator('#tCoordinate').textContent(), '(0, 2)');
  await page.locator('#integral').check();
  // Fifty left-endpoint rectangles for 3x + 2 on [0, 3].
  await page.waitForFunction(() => document.querySelector('#area').textContent === 'Area ≈ 19.23');

  await page.locator('.equation-box').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('z');
  assert.ok(await page.locator('#equation-error').isVisible());
  await page.locator('[data-preset="sine"]').click();
  assert.ok(await page.locator('#equation-error').isHidden());
  await page.waitForFunction(() => document.querySelector('#tangent').textContent === 'y = 1x + 0');
});

test('the mobile layout supports tapping controls, changing bounds, and resetting the view', async t => {
  const page = await openCalculator(t, {viewport: {width: 320, height: 740}, isMobile: true, hasTouch: true});
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  const xMax = page.locator('#xMax');
  const original = await xMax.inputValue();
  await page.locator('#zoom-in').tap();
  assert.ok(Number(await xMax.inputValue()) < Number(original));
  await page.locator('.settings summary').tap();
  await xMax.fill('8');
  await xMax.press('Tab');
  assert.equal(await xMax.inputValue(), '8');
  await page.locator('#xMin').fill('10');
  await page.locator('#xMin').press('Tab');
  assert.ok(await page.locator('#settings-error').isVisible());
  await page.locator('#reset').tap();
  assert.equal(await xMax.inputValue(), original);
  assert.ok(await page.locator('#settings-error').isHidden());
  await page.getByRole('button', {name: 'Quick guide'}).tap();
  assert.ok(await page.locator('dialog').isVisible());
  await page.getByRole('button', {name: 'Close guide'}).tap();
  assert.ok(await page.locator('dialog').isHidden());
});
