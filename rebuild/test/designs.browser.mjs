import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.SITE_URL||'http://127.0.0.1:8767/';
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
const out=new URL('../test-output/designs/',import.meta.url);await fs.mkdir(out,{recursive:true});
try {
for(const design of ['folio','saffron','library','quiet']) for(const view of ['landing','editor']) for(const width of [1440,390,320]) {
 await page.setViewportSize({width,height:width>700?1000:844});await page.goto(new URL(`designs/mock.html?design=${design}&view=${view}`,base).href);await page.evaluate(()=>document.fonts.ready);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${design} ${view} ${width} overflow`);
 await page.screenshot({path:new URL(`${design}-${view}-${width}.jpg`,out).pathname,type:'jpeg',quality:85,fullPage:true});
 if(view==='editor'&&width===390){
  await page.getByRole('spinbutton',{name:'Text size'}).fill('28');assert.equal(await page.locator('.pages').evaluate(e=>e.style.getPropertyValue('--text-size')),'28px');
  await page.locator('.settings-toggle').click();assert(await page.locator('.inspector').isVisible());await page.getByRole('button',{name:'Close settings'}).click();
  await page.locator('.assistant-toggle').click();assert(await page.locator('#feedback').isVisible());await page.getByRole('button',{name:'Close assistant'}).click();
 }
}
assert.deepEqual(errors,[]);console.log('PASS: eight design views, desktop/390/320 widths, type controls, settings and assistant.');
}finally{await browser.close();}
