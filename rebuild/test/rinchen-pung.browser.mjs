import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/';
const out=new URL('../test-output/rinchen-pung/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage({viewport:{width:1100,height:820}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
async function save(){const download=page.waitForEvent('download');await page.getByRole('button',{name:'Save document',exact:true}).click();return JSON.parse(await fs.readFile(await(await download).path(),'utf8'));}
try {
 await page.goto(base);
 const d=await page.evaluate(async()=>{const d=(await import('./document.js')).newDocument();d.font='Jomolhari';d.html='<p>བོད། །</p><p>བོད་<span data-hard-shad="true">།</span></p>';d.compact=true;return d;});
 await page.locator('#open-file').setInputFiles({name:'Rule specimens.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await page.evaluate(()=>document.fonts.ready);
 const before=await save();
 const checks=await page.evaluate(async()=>{
  const {rinchenCandidates,rinchenEvents,rinchenVowelCount}=await import('./rinchen-pung.js');
  const e=document.querySelector('.page-editor');e.focus();const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);
  const original=e.innerHTML,selected=getSelection().toString(),text=e.textContent;
  const pairs=rinchenCandidates(rinchenEvents('བོད། །'),{eligible:true});
  const hard=rinchenCandidates(rinchenEvents('བོད་།',{hardShads:[4]}),{eligible:true});
  const disabled=rinchenCandidates(rinchenEvents('བོད།'),{});
  return {pairs,hard,disabled,vowels:rinchenVowelCount('ཱི'),sourceUnchanged:e.innerHTML===original,selectionUnchanged:getSelection().toString()===selected,text,renderedRinchen:document.querySelector('.page-editor').textContent.includes('༑')};
 });
 assert.deepEqual(checks.pairs,[3,5]);assert.deepEqual(checks.hard,[]);assert.deepEqual(checks.disabled,[]);assert.equal(checks.vowels,1);assert(checks.sourceUnchanged&&checks.selectionUnchanged);assert.equal(checks.renderedRinchen,false);
 const saved=await save();assert.deepEqual(saved,before);assert(!saved.html.includes('༑'));
 await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));const printed=await page.locator('#print-pages .page-editor').allTextContents();assert.equal(printed.join(''),checks.text);
 await page.screenshot({path:new URL('rule-specimens.png',out).pathname});await page.pdf({path:new URL('rule-specimens.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});
 assert.deepEqual(errors,[]);await fs.writeFile(new URL('results.json',out),JSON.stringify({checks,saveUnchanged:true,printUnchanged:true,errors},null,2));
 console.log('PASS: browser ESM rules, source/selection invariance, save and PDF preservation; conversion UI remains disconnected.');
}finally{await browser.close();}
