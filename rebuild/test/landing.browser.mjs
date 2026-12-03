import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.SITE_URL||'http://127.0.0.1:8767/';
const out=new URL('../test-output/landing/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],failed=[],transmissions=[];
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))failed.push(r.url());});
page.on('request',r=>{if(['POST','PUT'].includes(r.method()))transmissions.push(r.url());});
page.on('dialog',d=>d.accept());
const settle=async()=>{await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));};
const text=async()=> (await page.locator('#pages .page-editor').allTextContents()).join('').replace(/\s/g,'');
const save=async()=>{const wait=page.waitForEvent('download');await page.getByRole('button',{name:'Save document',exact:true}).click();return JSON.parse(await fs.readFile(await (await wait).path(),'utf8'));};
const review=async()=>{await page.waitForFunction(()=>document.querySelector('#pdf-review')&&!document.querySelector('#pdf-review').hidden,{},{timeout:90000});};
try {
 await page.goto(base);await settle();
 assert.equal(await page.locator('h1').getAttribute('aria-label'),'MakePecha');
 for (const id of ['#choosePdf','#startBlank','#tryExample']) {assert.equal(await page.locator('.welcome-intro '+id+' svg').count(),1);}
 assert.equal(await page.locator('.welcome-intro p').textContent(),'Drop a PDF of a Tibetan text here. It comes back as a pecha, ready to print.');
 assert.match(await page.locator('.welcome-credit').textContent(),/Alessandro Solbiati and Yudi Xia/);
 assert.equal(await page.locator('#work').count(),0);
 await page.screenshot({path:new URL('landing-desktop.png',out).pathname,fullPage:true});
 await page.getByRole('link',{name:'Start a blank pecha',exact:true}).click();await page.waitForSelector('#pages .page-editor');assert.equal(await text(),'');
 await page.getByRole('link',{name:'MakePecha home',exact:true}).click();await page.locator('#tryExample').click();await page.waitForSelector('#pages .page-editor');await settle();
 assert.equal(new URL(page.url()).pathname,new URL('rebuild/',base).pathname);
 assert.match(await page.locator('#sample-note').textContent(),/Lotsawa House/);
 const original=await page.evaluate(()=>SAMPLE_TEXT.replace(/\{[^}]*\}/g,'').replace(/\s/g,''));
 assert.equal(await text(),original,'The entire original prayer remains unchanged');
 const saved=await save();assert.equal(saved.source,'dorje-chang-tungma-lotsawa-house');
 await page.locator('#open-file').setInputFiles({name:'prayer.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});await page.waitForFunction(()=>document.querySelector('#open-file').value==='');await settle();
 assert.equal(await text(),original);assert(await page.locator('#sample-note').isVisible());
 await page.screenshot({path:new URL('modern-example.png',out).pathname});
 const sheet=await page.locator('#pages .paper').nth(1).screenshot();await fs.writeFile(new URL('tibetan-page.png',out),sheet);
 const example=await page.pdf({preferCSSPageSize:true,printBackground:true});assert(example.length>10000);await fs.writeFile(new URL('example.pdf',out),example);
 await page.goto(base);await page.locator('#openFile').setInputFiles({name:'Dorje Chang Tungma.pdf',mimeType:'application/pdf',buffer:example});await review();
 assert.equal(new URL(page.url()).pathname,new URL('rebuild/',base).pathname);assert.equal(new URL(page.url()).search,'');
 assert.match(await page.locator('#pdf-excerpt').textContent(),/[\u0f00-\u0fff]/);
 await page.screenshot({path:new URL('pdf-review.png',out).pathname});await page.locator('#pdf-open').click();await page.waitForFunction(()=>document.querySelector('#document-state').textContent.startsWith('Unsaved'));await settle();
 const imported=await save();assert.match(imported.html,/[\u0f00-\u0fff]/);assert.equal(imported.source,'');assert.equal(await page.locator('#work').count(),0);
 await page.screenshot({path:new URL('modern-pdf-import.png',out).pathname});
 // Same-document cancellation, malformed files and late completions cannot replace work.
 const before=await text();await page.locator('#pdf-file').setInputFiles({name:'broken.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-broken')});
 await page.waitForFunction(()=>document.querySelector('#pdf-progress').textContent.includes('Could not read'));await page.locator('#pdf-cancel').click();assert.equal(await text(),before);
 await page.locator('#open-file').setInputFiles({name:'again.pdf',mimeType:'application/pdf',buffer:example});await page.locator('#pdf-cancel').click();assert.equal(await text(),before);
 // A real edit is retained when the replacement confirmation is cancelled.
 await page.locator('#pages .page-editor').first().click();await page.keyboard.press('End');await page.keyboard.insertText('KEEP');const dirtyText=await text();
 await page.locator('#pdf-file').setInputFiles({name:'again.pdf',mimeType:'application/pdf',buffer:example});await review();await page.locator('#pdf-open').click();await page.locator('#confirm-replace [value=cancel]').click();assert.equal(await text(),dirtyText);
 // Single-use handoff: independent tokens are consumed separately, never uploaded.
 const handoff=await page.evaluate(async()=>{const {stagePDF,takePDF}=await import('./pdf-handoff.js');const a=await stagePDF(new File(['first'],'one.pdf')),b=await stagePDF(new File(['second'],'two.pdf'));return [(await takePDF(a)).name,await takePDF(a),(await takePDF(b)).name];});assert.deepEqual(handoff,['one.pdf',null,'two.pdf']);
 await page.goto(new URL('rebuild/?upload=00000000-0000-0000-0000-000000000000',base).href);await page.waitForSelector('#pdf-chooser[open]');assert.match(await page.locator('#pdf-chooser-note').textContent(),/again/);await page.locator('#pdf-chooser [value=cancel]').click();
 // The File menu is a native picker in the same editor, with no new tab.
 await page.getByRole('button',{name:'File',exact:true}).click();const picker=page.waitForEvent('filechooser');await page.getByRole('menuitem',{name:'Import PDF…',exact:true}).click();await picker;
 // Real image-only PDF exercises the shipped OCR assets from the modern route.
 if(process.env.SKIP_OCR!=='1'){
  const imagePage=await browser.newPage();await imagePage.setContent(`<style>@page{size:12in 3in;margin:0}body{margin:0}img{width:11.69in}</style><img src="data:image/png;base64,${sheet.toString('base64')}">`);await imagePage.locator('img').evaluate(el=>el.decode());const scan=await imagePage.pdf({preferCSSPageSize:true,printBackground:true});await imagePage.close();
  await page.locator('#pdf-file').setInputFiles({name:'scanned-prayer.pdf',mimeType:'application/pdf',buffer:scan});await review();assert.match(await page.locator('#pdf-review-note').textContent(),/page images/);assert.match(await page.locator('#pdf-excerpt').textContent(),/[\u0f40-\u0fbc]/);await page.locator('#pdf-open').click();await page.waitForFunction(()=>document.querySelector('#window-title').value==='scanned-prayer');assert((await text()).length>20);console.log('PASS: real image-only Tibetan PDF OCR');
 }
 for(const url of ['?sample','classic/?sample','classic/?demo','rebuild/?demo']){await page.goto(new URL(url,base).href);await page.waitForSelector('#pages .page-editor');await settle();assert.equal(await text(),original);assert.equal(new URL(page.url()).pathname,new URL('rebuild/',base).pathname);}
 await page.goto(new URL('classic/',base).href);await page.waitForSelector('#pdf-chooser[open]');assert.equal(new URL(page.url()).pathname,new URL('rebuild/',base).pathname);await page.locator('#pdf-chooser [value=cancel]').click();
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});await page.goto(base);await settle();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const selector of ['#startBlank','#choosePdf','#tryExample'])assert(await page.locator(selector).isVisible());await page.screenshot({path:new URL(`landing-${width}.png`,out).pathname,fullPage:true});
  await page.locator('#tryExample').click();await page.waitForSelector('#pages .page-editor');await page.locator('#pdf-file').setInputFiles({name:'mobile.pdf',mimeType:'application/pdf',buffer:example});await review();const box=await page.locator('#pdf-import').boundingBox();assert(box.x>=0&&box.x+box.width<=width);assert(await page.locator('#pdf-cancel').isVisible());await page.screenshot({path:new URL(`pdf-mobile-${width}.png`,out).pathname});await page.locator('#pdf-cancel').click();
 }
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);assert.deepEqual(transmissions,[]);
 console.log('PASS: blank/PDF/original example all use modern editor; source/save/print, local handoff, cancellation, invalid PDF, picker, redirects, mobile, zero uploads and assets.');
} finally {await browser.close();}
