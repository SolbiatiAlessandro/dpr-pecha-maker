const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:61834/rebuild/';
const out = path.resolve('rebuild/test-output/font-toolbar');
(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [], results = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.type() === 'beforeunload' ? d.accept() : d.dismiss());
  const size = page.locator('#font-size');
  async function open() {
    await page.goto(base);
    const doc = await page.evaluate(async () => {
      const d = (await import('./document.js')).newDocument();
      d.html = '<p><b>ABCD</b></p><p data-hard-break="true"></p><p><span style="font-family:Jomolhari">བོད་</span> EFGH</p>';
      d.compact = true;
      return d;
    });
    await page.locator('#open-file').setInputFiles({ name: 'Font.pecha-web', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
    await page.waitForFunction(() => document.querySelector('#open-file').value === '');
    await page.evaluate(() => document.fonts.ready);
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Select All', exact: true }).click();
  }
  async function runs() {
    return page.locator('#pages').evaluate(root => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), result = [];
      while (w.nextNode()) if (w.currentNode.parentElement.closest('.page-editor')) {
        const s = getComputedStyle(w.currentNode.parentElement);
        for (const text of w.currentNode.textContent) result.push({ text, size: s.fontSize, weight: s.fontWeight, family: s.fontFamily });
      }
      return result;
    });
  }
  async function test(name, fn) {
    try { await fn(); results.push({ name, passed: true }); }
    catch (e) { results.push({ name, passed: false, error: e.message }); }
  }
  try {
    await test('Enter commits selected size, preserves styles and restores range; one undo', async () => {
      await open(); const before = await runs();
      await size.fill('24'); await size.press('Enter');
      const after = await runs(); assert(after.every(r => r.size === '32px'));
      assert.deepEqual(after.map(({ size, ...r }) => r), before.map(({ size, ...r }) => r));
      assert(await page.evaluate(() => document.activeElement.classList.contains('page-editor') && !getSelection().isCollapsed));
      await page.keyboard.press('Control+z'); assert.deepEqual(await runs(), before);
      assert(await page.locator('[data-command="undo"]').isDisabled());
      await page.keyboard.press('Control+Shift+z'); assert.deepEqual(await runs(), after);
    });
    await test('Escape discards pending size without document or history change', async () => {
      await open(); const before = await runs();
      await size.fill('24'); await size.press('Escape');
      await page.getByRole('button', { name: 'Edit', exact: true }).click();
      assert.deepEqual(await runs(), before);
      assert(await page.locator('[data-command="undo"]').isDisabled());
      assert.equal(await size.inputValue(), '12');
    });
    for (const value of ['3', '145', '']) await test('invalid Enter keeps focus and content: ' + JSON.stringify(value), async () => {
      await open(); const before = await runs();
      await size.fill(value); await size.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'font-size');
      assert.deepEqual(await runs(), before); assert(await page.locator('[data-command="undo"]').isDisabled());
      await size.fill('18'); await size.press('Enter'); assert((await runs()).every(r => r.size === '24px'));
    });
    await test('Tab commits valid value and preserves mixed fonts', async () => {
      await open(); const before = await runs(); await size.fill('18'); await size.press('Tab');
      const after = await runs(); assert(after.every(r => r.size === '24px'));
      assert.deepEqual(after.map(({ size, ...r }) => r), before.map(({ size, ...r }) => r));
    });
    await test('invalid blur restores displayed value without editing', async () => {
      await open(); const before = await runs(); await size.fill('200'); await size.press('Tab');
      assert.equal(await size.inputValue(), '12'); assert.deepEqual(await runs(), before);
      assert(await page.locator('[data-command="undo"]').isDisabled());
    });
    await test('Enter at caret sets font for subsequent typing', async () => {
      await open(); await page.evaluate(() => { const p = document.querySelector('.page-editor p'); p.parentElement.focus(); getSelection().collapse(p.firstChild.firstChild, 4); });
      await size.fill('24'); await size.press('Enter'); await page.keyboard.insertText('Z');
      const r = (await runs()).find(r => r.text === 'Z'); assert.equal(r?.size, '32px'); assert.equal(r?.weight, '700');
    });
    await open(); await size.fill('24'); await size.press('Enter');
    await page.screenshot({ path: path.join(out, 'font-size-keyboard.png') });
  } finally {
    await fs.writeFile(path.join(out, 'results.json'), JSON.stringify({ browser: browser.version(), results, errors }, null, 2));
    await browser.close();
  }
  console.log(JSON.stringify(results, null, 2));
  if (errors.length || results.some(r => !r.passed)) process.exitCode = 1;
})();
