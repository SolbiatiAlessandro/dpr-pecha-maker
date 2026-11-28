const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const base=process.argv[2]||'http://127.0.0.1:61833/rebuild/';
const out=path.resolve(process.argv[3]||'rebuild/test-output/cross-page-selection');
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[],results=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.type()==='beforeunload'?d.accept():d.dismiss());
 const fixture='<p><b>ABCD</b></p><p data-hard-break="true"></p><p><i>EFGH</i></p>';
 async function open(html=fixture){
  await page.goto(base);
  const doc=await page.evaluate(async html=>{const d=(await import('./document.js')).newDocument();d.html=html;d.compact=true;return d;},html);
  await page.locator('#open-file').setInputFiles({name:'Selection.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  await page.evaluate(()=>document.fonts.ready);
 }
 async function select(backward=false,start=2,end=2,endPage=1){
  return page.evaluate(({backward,start,end,endPage})=>{
   const es=[...document.querySelectorAll('.page-editor')];es[0].focus();
   function point(e,at){const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);while(w.nextNode()){if(at<=w.currentNode.length)return [w.currentNode,at];at-=w.currentNode.length;}}
   const a=point(es[0],start),b=point(es[endPage],end);
   getSelection().setBaseAndExtent(...(backward?b:a),...(backward?a:b));
   return es[0].textContent.length+end;
  },{backward,start,end,endPage});
 }
 async function save(){const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Save document',exact:true}).click();return JSON.parse(await fs.readFile(await (await pending).path(),'utf8'));}
 async function state(){const d=await save();return page.evaluate(html=>{const h=document.createElement('div');h.innerHTML=html;return {html,paragraphs:[...h.children].map(p=>p.textContent),hard:h.querySelectorAll('[data-hard-break]').length};},d.html);}
 async function clipboard(type,plain='',html=''){
  return page.evaluate(({type,plain,html})=>{const data=new DataTransfer();data.setData('text/plain',plain);if(html)data.setData('text/html',html);const event=new ClipboardEvent(type,{bubbles:true,cancelable:true,clipboardData:data});document.querySelector('.page-editor').dispatchEvent(event);return {plain:data.getData('text/plain'),html:data.getData('text/html'),prevented:event.defaultPrevented};},{type,plain,html});
 }
 async function menu(name,item){await page.getByRole('button',{name,exact:true}).click();await page.getByRole('menuitem',{name:item,exact:true}).click();}
 async function test(name,fn){try{await fn();results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.message});}}
 try{
  for(const backward of [false,true]){
   await test('typing '+(backward?'backward':'forward')+' selection',async()=>{
    await open();await select(backward);await page.keyboard.type('XY');const s=await state();assert.deepEqual(s.paragraphs,['ABXYGH']);assert.equal(s.hard,0);assert.match(s.html,/<b[^>]*>AB<\/b>/);assert.match(s.html,/<i[^>]*>GH<\/i>/);
    await page.keyboard.press('Control+z');await page.keyboard.press('Control+z');assert.equal((await state()).hard,1);
    const endpoints=await page.evaluate(()=>{const s=getSelection();return {a:s.anchorNode.textContent,f:s.focusNode.textContent};});
    assert.deepEqual(endpoints,backward?{a:'EFGH',f:'ABCD'}:{a:'ABCD',f:'EFGH'});
    await page.keyboard.press('Control+Shift+z');await page.keyboard.press('Control+Shift+z');assert.deepEqual((await state()).paragraphs,['ABXYGH']);
   });
  }
  for(const key of ['Backspace','Delete'])await test(key+' across pages',async()=>{await open();await select();await page.keyboard.press(key);assert.deepEqual((await state()).paragraphs,['ABGH']);});
  await test('menu Delete across pages',async()=>{await open();await select();await menu('Edit','Delete');assert.deepEqual((await state()).paragraphs,['ABGH']);});
  await test('Enter across pages',async()=>{await open();await select();await page.keyboard.press('Enter');assert.deepEqual((await state()).paragraphs,['AB','GH']);await page.keyboard.insertText('X');assert.deepEqual((await state()).paragraphs,['AB','XGH']);});
  await test('soft line across pages',async()=>{await open();await select();await page.keyboard.press('Shift+Enter');assert.deepEqual((await state()).paragraphs,['AB\nGH']);});
  await test('hard page break replaces range',async()=>{await open();await select();await page.keyboard.press('Control+Enter');const s=await state();assert.deepEqual(s.paragraphs,['AB','','GH']);assert.equal(s.hard,1);await page.keyboard.insertText('X');assert.deepEqual((await state()).paragraphs,['AB','','XGH']);});
  await test('plain multiline paste inherits insertion style',async()=>{await open();await select();await clipboard('paste','X\n\nབོད་');const s=await state();assert.deepEqual(s.paragraphs,['ABX','','བོད་GH']);assert.match(s.html,/<b[^>]*>X<\/b>/);assert.match(s.html,/<b[^>]*>བོད་<\/b>/);await page.keyboard.press('Control+z');assert.equal((await state()).hard,1);});
  await test('rich paste preserves styles and sanitizes markup',async()=>{await open();await select();await clipboard('paste','XY','<p><strong>X</strong><script>window.badPaste=true</script></p><p><span style="color:red" onclick="window.badPaste=true">Y</span></p>');const s=await state();assert.deepEqual(s.paragraphs,['ABX','YGH']);assert.match(s.html,/<strong[^>]*>X<\/strong>/);assert.match(s.html,/color: red/);assert(!s.html.includes('script'));assert(!s.html.includes('onclick'));assert.equal(await page.evaluate(()=>!!window.badPaste),false);});
  await test('copy and cut exclude page UI',async()=>{await open();await select(true);let clip=await clipboard('copy');assert(clip.prevented);assert.equal(clip.plain,'CD\n\nEF');assert.match(clip.html,/<b[^>]*>CD<\/b>/);assert.match(clip.html,/<i[^>]*>EF<\/i>/);assert(!clip.html.includes('page-number'));assert.equal((await state()).hard,1);clip=await clipboard('cut');assert.equal(clip.plain,'CD\n\nEF');assert.deepEqual((await state()).paragraphs,['ABGH']);await page.keyboard.press('Control+z');assert.equal((await state()).hard,1);});
  await test('continued styled paragraph copy and replacement',async()=>{const original='བོད་ ALPHA '.repeat(120);await open('<p><b>'+original+'</b></p>');const end=await select(false,2,3);const clip=await clipboard('copy');assert.equal(clip.plain,original.slice(2,end));await page.keyboard.insertText('Z');assert.deepEqual((await state()).paragraphs,[original.slice(0,2)+'Z'+original.slice(end)]);assert(await page.locator('.page-editor p').evaluateAll(ps=>ps.every(p=>[...p.childNodes].every(n=>n.nodeType===1&&n.tagName==='B'))));});
  await test('select all replaces entire document',async()=>{await open();await menu('Edit','Select All');await page.keyboard.insertText('Replacement');assert.deepEqual((await state()).paragraphs,['Replacement']);assert.equal(await page.locator('.page-editor').count(),1);});
  await test('three-page selection removes middle content',async()=>{await open('<p>ABCD</p><p data-hard-break="true"></p><p>MIDDLE</p><p data-hard-break="true"></p><p>EFGH</p>');await select(false,2,2,2);await page.keyboard.insertText('X');assert.deepEqual((await state()).paragraphs,['ABXGH']);});
  await test('select all includes empty paragraphs and breaks',async()=>{await open('<p><br></p><p data-hard-break="true"></p><p><br></p>');await menu('Edit','Select All');await page.keyboard.insertText('Replacement');assert.deepEqual((await state()).paragraphs,['Replacement']);assert.equal((await state()).hard,0);});
  await test('modifier deletion removes the full selection',async()=>{await open();await select();await page.keyboard.press('Control+Backspace');assert.deepEqual((await state()).paragraphs,['ABGH']);});
  await test('editor element range endpoints',async()=>{await open();await page.evaluate(()=>{const es=document.querySelectorAll('.page-editor');es[0].focus();getSelection().setBaseAndExtent(es[0],0,es[1],es[1].childNodes.length);});const clip=await clipboard('copy');assert.equal(clip.plain,'ABCD\n\nEFGH');await page.keyboard.insertText('X');assert.deepEqual((await state()).paragraphs,['X']);});
  await test('highlight spans both pages',async()=>{await open();await select();await page.waitForFunction(()=>CSS.highlights.get('pecha-selection')?.size===2);await page.screenshot({path:path.join(out,'selection.png')});await page.keyboard.insertText('བོད་');assert.deepEqual((await state()).paragraphs,['ABབོད་GH']);await page.screenshot({path:path.join(out,'replacement.png')});assert.equal(await page.evaluate(()=>CSS.highlights.has('pecha-selection')),false);});
  assert.deepEqual(errors,[]);
 }finally{await fs.writeFile(path.join(out,'results.json'),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
 console.log(JSON.stringify(results,null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
})();
