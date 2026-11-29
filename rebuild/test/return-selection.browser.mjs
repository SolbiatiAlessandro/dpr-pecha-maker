import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const base = process.env.BASE_URL || 'http://127.0.0.1:61845/rebuild/';
const out = new URL('../test-output/return-selection/', import.meta.url);
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true }), results = [], errors = [];
const menu = async (p, item) => {
  await p.getByRole('button', { name: 'Edit', exact: true }).click();
  await p.getByRole('menuitem', { name: item, exact: true }).click();
};
const remove = p => menu(p, 'Remove Hard Returns');
async function load(p, html) {
  const d = await p.evaluate(async () => {
    const d = (await import('./document.js')).newDocument(); d.compact = true; d.dzog.enabled = true; return d;
  });
  d.html = html;
  await p.locator('#open-file').setInputFiles({ name: 'Selection.pecha-web', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) });
  await p.waitForFunction(() => document.querySelector('#open-file').value === '');
  await p.evaluate(() => document.fonts.ready);
}
async function save(p) {
  const event = p.waitForEvent('download');
  await p.getByRole('button', { name: 'Save document', exact: true }).click();
  return JSON.parse(await fs.readFile(await (await event).path(), 'utf8'));
}
async function select(p, a, b, backward = false) {
  await p.evaluate(({ a, b, backward }) => {
    const ps = [...document.querySelectorAll('.page-editor > p')], point = ([i, n]) => [ps[i], n];
    ps[0].closest('.page-editor').focus();
    getSelection().setBaseAndExtent(...point(backward ? b : a), ...point(backward ? a : b));
  }, { a, b, backward });
}
async function selected(p) {
  return p.evaluate(() => {
    const s = getSelection(), r = s.getRangeAt(0), prefix = document.createRange();
    prefix.setStart(document.querySelector('.page-editor'), 0); prefix.setEnd(r.startContainer, r.startOffset);
    // A DOM range spanning editing hosts also encloses frame/folio siblings.
    // Count document content only, excluding the hard-page-break placeholder.
    const fragment = r.cloneContents(), editors = [...fragment.querySelectorAll('.page-editor')];
    return { text: editors.length ? editors.map(e => e.textContent).join('') : r.toString(),
      breaks: [...fragment.querySelectorAll('br')].filter(br => !br.closest('[data-hard-break]')).length,
      precedingBreaks: prefix.cloneContents().querySelectorAll('br').length, collapsed: s.isCollapsed,
      backward: s.anchorNode !== r.startContainer || s.anchorOffset !== r.startOffset };
  });
}
async function test(name, fn) {
  const c = await browser.newContext({ viewport: { width: 1100, height: 820 } }), p = await c.newPage();
  p.setDefaultTimeout(8000); p.on('dialog', d => d.accept()); p.on('pageerror', e => errors.push(e.message));
  if (process.env.BASELINE) await p.route('**/rebuild/editor.js', r => r.fulfill({ contentType: 'text/javascript', body: execFileSync('git', ['show', 'HEAD:rebuild/editor.js'], { encoding: 'utf8' }) }));
  try { await p.goto(base); await fn(p); results.push({ name, passed: true }); }
  catch (e) { results.push({ name, passed: false, error: e.stack }); }
  finally { await c.close(); }
}
try {
  for (const backward of [false, true]) await test(`remove returns preserves ${backward ? 'backward' : 'forward'} selection after an unselected BR`, async p => {
    await load(p, '<p>A<br>B<br>C</p>'); await select(p, [0, 2], [0, 4], backward); await remove(p);
    assert.deepEqual(await selected(p), { text: 'B', breaks: 0, precedingBreaks: 1, collapsed: false, backward });
    assert.match((await save(p)).html, /A<br>BC/);
  });
  await test('typing after removal cannot erase an unselected preceding return', async p => {
    await load(p, '<p>A<br>B<br>C</p>'); await select(p, [0, 2], [0, 4]); await remove(p);
    await p.keyboard.insertText('X'); assert.match((await save(p)).html, /A<br>XC/);
  });
  await test('repeating remove is a no-op and undo restores exact break selection', async p => {
    await load(p, '<p>A<br>B<br>C</p>'); const original = (await save(p)).html;
    await select(p, [0, 2], [0, 4], true); const before = await selected(p);
    await remove(p); const after = await selected(p); await remove(p);
    assert.deepEqual(await selected(p), after);
    await p.keyboard.press('Control+z'); assert.equal((await save(p)).html, original); assert.deepEqual(await selected(p), before);
    await p.keyboard.press('Control+Shift+z'); assert.deepEqual(await selected(p), after);
  });
  await test('cross-page removal preserves unselected BR and hard page break', async p => {
    await load(p, '<p>A<br>B<br>C</p><p data-hard-break="true"></p><p>D<br>E</p>');
    await select(p, [0, 2], [2, 2]); await remove(p); const s = await selected(p);
    assert.equal(s.breaks, 0); assert.equal(s.precedingBreaks, 1); assert.equal(s.text, 'BCD');
    const d = await save(p); assert.match(d.html, /A<br>BC/); assert.match(d.html, /data-hard-break="true"/); assert.match(d.html, />DE<\/p>/);
  });
  await test('nested formatting survives structural selection restoration', async p => {
    await load(p, '<p><b>A<br>B<br>C</b></p>');
    await p.evaluate(() => { const b = document.querySelector('.page-editor b'); b.closest('.page-editor').focus(); getSelection().setBaseAndExtent(b, 2, b, 4); });
    await remove(p); assert.equal((await selected(p)).breaks, 0); await p.keyboard.insertText('X');
    assert.match((await save(p)).html, /<b>A<br>XC<\/b>/);
  });
  await test('removing only one adjacent break leaves caret after the retained break', async p => {
    await load(p, '<p>A<br><br>B</p>'); await select(p, [0, 2], [0, 3]); await remove(p);
    const s = await selected(p); assert(s.collapsed); assert.equal(s.precedingBreaks, 1);
    await p.keyboard.insertText('X'); assert.match((await save(p)).html, /A<br>XB/);
  });
  await test('Select All includes leading and trailing breaks without changing content', async p => {
    await load(p, '<p><br>A<br><br></p>'); const before = (await save(p)).html;
    await menu(p, 'Select All'); const s = await selected(p);
    assert.equal(s.breaks, 3); assert.equal(s.text, 'A'); assert.equal(s.precedingBreaks, 0);
    assert.equal((await save(p)).html, before);
  });
  await test('Ctrl+A selects the placeholder in an empty paragraph', async p => {
    await load(p, '<p><br></p>'); await p.locator('.page-editor').focus(); await p.keyboard.press('Control+a');
    const s = await selected(p); assert.equal(s.breaks, 1); assert(!s.collapsed);
    await p.keyboard.insertText('X'); assert.equal((await save(p)).html.replace(/ style=""/g, ''), '<p>X</p>');
  });
  await test('Select All retains every empty paragraph boundary', async p => {
    await load(p, '<p><br></p><p><br></p><p><br></p>'); await menu(p, 'Select All');
    const s = await selected(p); assert.equal(s.breaks, 3); assert(!s.collapsed);
  });
  await test('cross-page Select All clipboard includes terminal BRs', async p => {
    await load(p, '<p><br>A</p><p data-hard-break="true"></p><p>B<br><br></p>'); await menu(p, 'Select All');
    const html = await p.locator('.page-editor').first().evaluate(e => {
      const clipboardData = new DataTransfer(); e.dispatchEvent(new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true })); return clipboardData.getData('text/html');
    });
    assert.equal((html.match(/<br>/g) || []).length, 3); assert.match(html, /B<br><br>/);
  });
  await test('Tibetan selection remains after the retained return through save and print', async p => {
    await load(p, '<p style="font-family:Jomolhari">བོད་<br>ཡིག་<br>END</p>');
    await select(p, [0, 2], [0, 4]); await remove(p); const s = await selected(p);
    assert.equal(s.text, 'ཡིག་'); assert.equal(s.breaks, 0); assert.equal(s.precedingBreaks, 1);
    await p.screenshot({ path: new URL('retained-return-selection.png', out).pathname });
    assert.match((await save(p)).html, /བོད་<br>ཡིག་END/);
    await p.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    await p.pdf({ path: new URL('return-selection.pdf', out).pathname, preferCSSPageSize: true, printBackground: true });
  });
} finally {
  await fs.writeFile(new URL(process.env.BASELINE ? 'baseline-failures.json' : 'results.json', out), JSON.stringify({ browser: browser.version(), results, errors }, null, 2));
  await browser.close();
}
console.log(JSON.stringify({ results, errors }, null, 2));
if (errors.length || results.some(r => !r.passed)) process.exitCode = 1;
