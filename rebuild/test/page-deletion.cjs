const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:61833/rebuild/';
const out = path.resolve(process.argv[3] || 'rebuild/test-output/page-deletion');
(async () => {
  await fs.mkdir(out, {recursive:true});
  const browser = await chromium.launch({channel:'chrome', headless:true});
  const page = await browser.newPage({viewport:{width:1440,height:1000}});
  page.on('dialog', d => d.type() === 'beforeunload' ? d.accept() : d.dismiss());
  const errors = [], results = [];
  page.on('pageerror', e => errors.push(e.message));
  async function open(html, oneLine=false) {
    await page.goto(base);
    const doc = await page.evaluate(async ({html,oneLine}) => {
      const d = (await import('./document.js')).newDocument(); d.html=html;
      if (oneLine) for (const t of Object.values(d.types)) t.lines=1;
      return d;
    }, {html,oneLine});
    await page.locator('#open-file').setInputFiles({name:'Boundary test.pecha-web', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(doc))});
    await page.evaluate(() => document.fonts.ready);
  }
  async function caret(index, end=false) {
    return page.evaluate(({index,end})=>{
      const editors=[...document.querySelectorAll('.page-editor')];
      const e=editors[index]; e.focus();
      const p=end ? [...e.children].findLast(p=>!p.dataset.hardBreak) : e.firstElementChild;
      const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT), nodes=[];
      while(walker.nextNode()) nodes.push(walker.currentNode);
      const n=end ? nodes.at(-1) : nodes[0];
      getSelection().setBaseAndExtent(n||p,end ? n?.length||0 : 0,n||p,end ? n?.length||0 : 0);
      return editors.slice(0,index).reduce((n,e)=>n+e.textContent.length,0)+(end?e.textContent.length:0);
    },{index,end});
  }
  async function saved() {
    const download=page.waitForEvent('download');
    await page.getByRole('button',{name:'Save document',exact:true}).click();
    return JSON.parse(await fs.readFile(await (await download).path(),'utf8'));
  }
  async function paragraphs() {
    const d=await saved();
    return page.evaluate(html=>{const h=document.createElement('div');h.innerHTML=html;return [...h.children].map(p=>({text:p.textContent,hard:!!p.dataset.hardBreak}));},d.html);
  }
  async function test(name, fn) {
    try {await fn(); results.push({name,passed:true});}
    catch(e) {results.push({name,passed:false,error:e.message});}
  }
  try {
    for(const direction of ['backward','forward']) {
      const back=direction==='backward', key=back?'Backspace':'Delete';
      await test('hard break '+direction,async()=>{
        await open('<p>AB</p><p data-hard-break="true"></p><p>CD</p>');
        await caret(back?1:0,!back);await page.keyboard.press(key);
        assert.deepEqual(await paragraphs(),[{text:'AB',hard:false},{text:'CD',hard:false}]);
        await page.keyboard.press('Control+z');
        assert.equal(await page.locator('.page-editor').count(),2);
        await page.keyboard.press(key); // Undo restores the original caret, not just content.
        assert.deepEqual(await paragraphs(),[{text:'AB',hard:false},{text:'CD',hard:false}]);
        await page.keyboard.press('Control+z');await page.keyboard.press('Control+Shift+z');
        assert.equal(await page.locator('.page-editor').count(),1);
      });
      await test('paragraph boundary '+direction,async()=>{
        await open('<p><b>AB</b></p><p><i>CD</i></p>',true);
        assert.equal(await page.locator('.page-editor').count(),2);
        await caret(back?1:0,!back);await page.keyboard.press(key);
        const d=await saved();assert.deepEqual(await paragraphs(),[{text:'ABCD',hard:false}]);
        assert.match(d.html,/<b[^>]*>AB<\/b>/);assert.match(d.html,/<i[^>]*>CD<\/i>/);
        await page.keyboard.insertText('X');assert.deepEqual(await paragraphs(),[{text:'ABXCD',hard:false}]);
      });
      await test('continued paragraph '+direction,async()=>{
        const original='ALPHA '.repeat(160)+'བོད་ ཡིག་ END';
        await open('<p>'+original+'</p>');assert((await page.locator('.page-editor').count())>1);
        const at=await caret(back?1:0,!back);
        const expected=back?original.slice(0,at-1)+original.slice(at):original.slice(0,at)+original.slice(at+1);
        await page.keyboard.press(key);
        assert.deepEqual(await paragraphs(),[{text:expected,hard:false}]);
        await page.keyboard.press('Control+z');assert.deepEqual(await paragraphs(),[{text:original,hard:false}]);
        await page.keyboard.press('Control+Shift+z');assert.deepEqual(await paragraphs(),[{text:expected,hard:false}]);
      });
      await test('empty paragraph '+direction,async()=>{
        await open(back?'<p>AB</p><p><br></p>':'<p><br></p><p>CD</p>',true);
        assert.equal(await page.locator('.page-editor').count(),2);
        await caret(back?1:0,!back);await page.keyboard.press(key);
        assert.deepEqual(await paragraphs(),[{text:back?'AB':'CD',hard:false}]);
      });
      for (const [label,unit] of [['emoji','👩‍💻'],['Tibetan','བོ']]) {
        await test(label+' grapheme boundary '+direction,async()=>{
          const original=unit.repeat(300);
          await open('<p>'+original+'</p>',true);
          assert((await page.locator('.page-editor').count())>1);
          const at=await caret(back?1:0,!back);
          const offsets=[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(original)].map(s=>s.index).concat(original.length);
          assert(offsets.includes(at),'Page must split at a grapheme boundary');
          const start=back?offsets.findLast(n=>n<at):at, end=back?at:offsets.find(n=>n>at);
          await page.keyboard.press(key);
          assert.deepEqual(await paragraphs(),[{text:original.slice(0,start)+original.slice(end),hard:false}]);
        });
      }
    }
    await test('normal in-page deletion and caret undo',async()=>{
      await open('<p>བོད་ ABC</p>');await caret(0,true);await page.keyboard.press('Backspace');
      assert.deepEqual(await paragraphs(),[{text:'བོད་ AB',hard:false}]);
      await page.keyboard.press('Control+z');await page.keyboard.insertText('D');
      assert.deepEqual(await paragraphs(),[{text:'བོད་ ABCD',hard:false}]);
    });
    await test('backward selection survives undo',async()=>{
      await open('<p>ABCD</p>');
      await page.evaluate(()=>{const e=document.querySelector('.page-editor'),n=e.firstElementChild.firstChild;e.focus();getSelection().setBaseAndExtent(n,3,n,1);});
      await page.keyboard.insertText('X');assert.deepEqual(await paragraphs(),[{text:'AXD',hard:false}]);
      await page.keyboard.press('Control+z');
      assert.deepEqual(await page.evaluate(()=>({text:getSelection().toString(),anchor:getSelection().anchorOffset,focus:getSelection().focusOffset})),{text:'BC',anchor:3,focus:1});
      await page.keyboard.insertText('Y');assert.deepEqual(await paragraphs(),[{text:'AYD',hard:false}]);
    });
    await page.screenshot({path:path.join(out,'editing.png')});
    assert.deepEqual(errors,[]);
  } finally {await fs.writeFile(path.join(out,'results.json'),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
  console.log(JSON.stringify(results,null,2));
  if(results.some(r=>!r.passed)||errors.length) process.exitCode=1;
})();
