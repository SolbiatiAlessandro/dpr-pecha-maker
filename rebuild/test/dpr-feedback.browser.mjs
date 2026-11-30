import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.BASE_URL||'http://127.0.0.1:8767/rebuild/';
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
const out=new URL('../test-output/dpr-feedback/',import.meta.url);await fs.mkdir(out,{recursive:true});
const load=async d=>{await page.locator('#open-file').setInputFiles({name:'DPR test.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.waitForFunction(()=>document.querySelector('#open-file').value==='');};
const save=async()=>{const download=page.waitForEvent('download');await page.getByRole('button',{name:'Save document',exact:true}).click();return JSON.parse(await fs.readFile(await(await download).path(),'utf8'));};
try{
  await page.goto(base);await page.evaluate(()=>document.fonts.ready);
  const d=await page.evaluate(async()=>{const d=(await import('./document.js')).newDocument();d.name='DPR test';d.font='Jomolhari';d.size=18;d.folio.title=true;d.number.title=true;d.number.firstTitle=true;d.number.start=101;d.types.title.style='single';d.types.fancy.style='double';d.html=Array.from({length:8},(_,i)=>`<p data-text-style="${i===2?'commentary':'main'}">${i+1}. བོད་ཡིག་ text paragraph</p>`).join('<p data-hard-break="true"><br></p>');return d;});
  await load(d);await page.evaluate(()=>document.fonts.ready);assert.equal(await page.locator('#pages .paper').count(),8);
  await page.getByRole('button',{name:'Texts in volume',exact:true}).click();
  for(const [i,start,name]of [[0,1,'First text'],[1,5,'Second text']]){
    await page.getByRole('button',{name:'Add a text',exact:true}).click();const row=page.locator('#volume-rows fieldset').nth(i);
    await row.locator('[name=name]').fill(name);await row.locator('[name=start]').fill(String(start));await row.locator('[name=title]').fill('1');await row.locator('[name=fancy]').fill('1');
  }
  await page.locator('#volume-texts [name=orientation]').selectOption('inward');await page.getByRole('button',{name:'Save volume',exact:true}).click();
  assert.deepEqual(await page.locator('#pages .page-number').allTextContents(),Array.from({length:8},(_,i)=>String(i+101)));
  const folios=await page.locator('#pages .folio-number').allTextContents();assert.equal(folios.length,4);assert.equal(folios[0],folios[2]);assert.equal(folios[1],folios[3]);assert.notEqual(folios[0],folios[1]);
  assert.deepEqual(await page.locator('#pages .paper').evaluateAll(a=>a.map(p=>p.dataset.type)),['title','fancy','body','body','title','fancy','body','body']);
  assert.equal(await page.locator('#pages .text-end-label').count(),16);assert.equal(await page.locator('#pages .paper').nth(4).locator('.text-end-label.left').textContent(),'Second text');
  assert.equal(await page.locator('#pages .paper').nth(0).locator('.frame-inner').count(),0);assert.equal(await page.locator('#pages .paper').nth(1).locator('.frame-inner').count(),1);
  // Shared styles resize all tagged text, with a distinct bold commentary role.
  await page.getByRole('button',{name:'Text styles',exact:true}).click();await page.locator('#text-styles [name=baseSize]').fill('24');await page.locator('[data-role=commentary] [name=bold]').check();await page.getByRole('button',{name:'Save styles',exact:true}).click();
  let sizes=await page.locator('#pages [data-text-style]').evaluateAll(a=>a.map(p=>({size:parseFloat(getComputedStyle(p).fontSize),weight:getComputedStyle(p).fontWeight})));
  assert.equal(sizes[0].size,32);assert.equal(sizes[2].size,27.2);assert.equal(sizes[2].weight,'700');assert.equal(sizes[0].weight,'400');
  // Applying a role to a real editor selection persists across save/open.
  await page.locator('#pages .page-editor').nth(1).click();await page.locator('#text-role').selectOption('commentary');
  let saved=await save();assert.equal((saved.html.match(/data-text-style="commentary"/g)||[]).length,2);assert.equal(saved.volume.sections.length,2);
  const content=await page.evaluate(async d=>(await import('./content-file.js')).contentFile(d),saved);
  const roundtrip=await page.evaluate(async({d,c})=>(await import('./content-file.js')).applyContentFile(d,c),{d:saved,c:content});assert.deepEqual(roundtrip.volume,saved.volume);assert.deepEqual(roundtrip.textStyles,saved.textStyles);
  const rtf=await page.evaluate(async d=>(await import('./rtf-export.js')).exportRTF(d).rtf,saved);assert(rtf.includes('\\fs48\\b0'));assert(rtf.includes('\\fs41\\b1'));
  await load(saved);assert.equal(await page.locator('#pages .text-end-label').count(),16);
  // Printed styles must survive physical-page wrapping and CSS replacement.
  await page.evaluate(()=>{window.print=()=>{};});await page.getByRole('button',{name:'Print or save PDF',exact:true}).click();await page.locator('#print-options [value=print]').click();
  const printSizes=await page.locator('#print-pages [data-text-style]').evaluateAll(a=>a.map(p=>parseFloat(getComputedStyle(p).fontSize)));assert.equal(printSizes[0],32);assert.equal(printSizes[1],27.2);assert.equal(await page.locator('#print-pages .text-end-label').count(),16);
  await page.pdf({path:new URL('dpr-volume.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  // Invalid starts fail without mutating the saved document.
  await page.getByRole('button',{name:'Texts in volume',exact:true}).click();await page.locator('#volume-rows [name=start]').nth(1).fill('1');await page.getByRole('button',{name:'Save volume',exact:true}).click();assert.match(await page.locator('#volume-texts .dpr-error').textContent(),/increasing/);await page.locator('#volume-texts [data-cancel]').click();assert.equal((await save()).volume.sections[1].start,5);
  // Backward compatibility: older web documents/content gain default settings.
  const old=structuredClone(saved);delete old.textStyles;delete old.volume;
  const normalized=await page.evaluate(async d=>(await import('./document.js')).loadDocument(d),old);assert.equal(normalized.volume.sections.length,0);
  // Feedback follows real form flow; only explicit Send transmits, failed sends retry same ID.
  let requests=[],fail=true;
  await page.route('https://pecha-feedback.lessand-ro.chatgpt.site/feedback',async route=>{requests.push(route.request().postDataJSON());await route.fulfill({status:fail?503:201,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(fail?{error:'Temporarily unavailable'}:{ok:true,id:requests.at(-1).id})});});
  await page.locator('#feedback-launcher').click();await page.getByRole('button',{name:'Report a bug',exact:true}).click();await page.locator('#feedback-answer').fill('Synthetic release test — no user feedback');await page.locator('#feedback-next').click();await page.locator('#feedback-answer').fill('Expected a preview. A blank page appeared.');await page.locator('#feedback-next').click();await page.locator('#feedback-next').click();assert.equal(requests.length,0);
  await page.getByRole('button',{name:'Send feedback',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#feedback-status').textContent.includes('draft is kept'));assert.equal(requests.length,1);
  assert.equal(Object.hasOwn(requests[0],'html'),false);fail=false;await page.getByRole('button',{name:'Send feedback',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#feedback-status').textContent==='Report received.');assert.equal(requests[0].id,requests[1].id);
  await page.screenshot({path:new URL('studio-and-assistant.png',out).pathname});
  await page.setViewportSize({width:390,height:844});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));assert(await page.locator('#feedback-close').isVisible());const box=await page.locator('#pecha-assistant').boundingBox();assert(box.x>=0&&box.x+box.width<=390);await page.screenshot({path:new URL('assistant-mobile.png',out).pathname});
  assert.deepEqual(errors,[]);console.log('PASS: per-text folios, continuous volume count, labels, frames, reusable styles, save/content round trips, print, invalid settings, feedback privacy/retry and mobile.');
}finally{await browser.close();}
