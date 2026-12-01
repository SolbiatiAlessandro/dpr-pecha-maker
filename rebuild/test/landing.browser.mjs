import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.SITE_URL||'http://127.0.0.1:8767/';
const out=new URL('../test-output/landing/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],failed=[];
page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))failed.push(r.url());});
try {
 await page.goto(base);await page.evaluate(()=>document.fonts.ready);
 assert.equal(new URL(page.url()).pathname,new URL(base).pathname);
 assert.equal(await page.locator('h1').textContent(),'MakePecha');
 assert.equal(await page.locator('.welcome-intro p').textContent(),'Drop a PDF of a Tibetan text here. It comes back as a pecha, ready to print.');
 assert(await page.locator('.welcome-credit').textContent().then(t=>t.includes('Dzogchen Ponlop Rinpoche')&&t.includes('Alessandro Solbiati and Yudi Xia')));
 await page.screenshot({path:new URL('landing-desktop.png',out).pathname,fullPage:true});
 // Direct PDF selection remains a user action; no hidden upload or server hand-off.
 const picker=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Choose a PDF',exact:true}).click();await picker;
 await page.getByRole('button',{name:'See an example',exact:true}).click();
 await page.waitForFunction(()=>!document.getElementById('work').hidden&&document.querySelector('#table svg'));
 assert(await page.locator('#text').inputValue().then(t=>/[\u0f00-\u0fff]/.test(t)));
 assert.match(await page.locator('#sampleNote').textContent(),/Lotsawa House/);
 // The preserved public example generates a real PDF; import it through the landing picker.
 const example=await page.pdf({preferCSSPageSize:true,printBackground:true});
 assert(example.length>10000);await fs.writeFile(new URL('example.pdf',out),example);
 await page.goto(base);await page.evaluate(()=>document.fonts.ready);
 await page.locator('#openFile').setInputFiles({name:'Dorje Chang Tungma test.pdf',mimeType:'application/pdf',buffer:example});
 await page.waitForFunction(()=>!document.getElementById('work').hidden&&document.querySelector('#table svg'),{},{timeout:45000});
 assert(await page.locator('#text').inputValue().then(t=>/[\u0f00-\u0fff]/.test(t)));
 await page.screenshot({path:new URL('pdf-import.png',out).pathname});
 await page.getByRole('link',{name:'MakePecha home',exact:true}).click();
 await page.getByRole('link',{name:'Start a blank pecha',exact:true}).click();
 await page.waitForSelector('#pages .page-editor');
 assert.equal(new URL(page.url()).pathname,new URL('rebuild/',base).pathname);
 assert.equal((await page.locator('#pages .page-editor').allTextContents()).join('').trim(),'');
 assert.match(await page.title(),/MakePecha/);
 await page.locator('#feedback-launcher').click();assert.equal(await page.locator('#assistant-title').textContent(),'MakePecha Assistant');
 await page.screenshot({path:new URL('studio-desktop.png',out).pathname});
 await page.locator('#feedback-close').click();await page.getByRole('link',{name:'MakePecha home',exact:true}).click();
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert((await page.locator('.welcome-brand span').boundingBox()).height<50,'Tibetan wordmark stays on one line');
  for(const selector of ['#startBlank','#choosePdf','#tryExample'])assert(await page.locator(selector).isVisible());
  await page.screenshot({path:new URL(`landing-${width}.png`,out).pathname,fullPage:true});
 }
 // The longstanding sample URL still opens exactly the original example.
 await page.goto(new URL('?sample',base).href);await page.waitForFunction(()=>!document.getElementById('work').hidden);
 assert.match(await page.locator('#sampleNote').textContent(),/Lotsawa House/);
 await page.goto(new URL('classic/?sample',base).href);await page.waitForFunction(()=>!document.getElementById('work').hidden);
 assert.match(await page.locator('#sampleNote').textContent(),/Lotsawa House/);
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 console.log('PASS: landing, credits, real PDF picker/conversion, original demo/print, empty modern editor, home navigation, assistant, mobile widths, legacy sample links and assets.');
}finally{await browser.close();}
