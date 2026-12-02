import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);globalThis.PechaImages=require('../../src/images');globalThis.Folio=require('../../src/folio');
const P=require('../../src/pxp'),E=require('../../src/engine'),T=require('../../src/legacy-table');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-sambhota/',import.meta.url);await fs.mkdir(out,{recursive:true});
function fixture(kind,name='Drutsa-a') {
 const d=E.defaultDoc();d.text=kind==='stack'?'ཀྐ':'{font:family:Georgia}A';d.flow=false;d.yigo.enabled=false;
 d.notes.sets['body.front'].inL={on:true,text:'{font:family:Georgia}A',rich:true,size:12,inset:.1};
 for(const type of Object.values(d.types))type.baseline=.4;
 return Buffer.from(Buffer.from((kind==='note'?P.writeAnnotations:kind==='content'?P.writeContent:P.writeDocument)(d,E,T).bytes).toString('latin1').replaceAll(kind==='stack'?'TibetanMachineSkt1':'Georgia',name),'latin1');
}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){const p=await browser.newPage({viewport:{width:1100,height:850}});p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await p.close();}}
async function save(p){const[dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await dl.path(),'utf8'));}
try{
await test('unsupported Sambhota PXP PXC and PXA imports preserve document and saved baseline',async p=>{
 await p.goto(base);const before=await save(p),view=await p.locator('.page-editor').evaluateAll(es=>es.map(e=>e.innerHTML));
 for(const name of ['Drutsa-a','Khamdris-b','Ume-vowa','Dedris-h','Ededris-h3'])for(const kind of ['active','stack','content','note']){
  await p.locator('#open-file').setInputFiles({name:'Unmapped.'+(kind==='note'?'pxa':kind==='content'?'pxc':'pxp'),mimeType:'application/octet-stream',buffer:fixture(kind,name)});await p.waitForFunction(()=>!document.querySelector('#open-file').value);
  assert.match(await p.locator('#status').textContent(),/Sambhota.*no Unicode mapping/);assert.deepEqual(await p.locator('.page-editor').evaluateAll(es=>es.map(e=>e.innerHTML)),view);assert(!((await p.locator('#document-state').textContent()).includes('Unsaved')));
 }
 await p.screenshot({path:new URL('unsupported-import.png',out).pathname});assert.deepEqual(await save(p),before);
});
for(const kind of ['active','stack','note'])await test('classic '+kind+' glyphs show replacements and a mapping warning',async p=>{
 await p.goto(new URL('../classic/?sample',base).href);await p.waitForFunction(()=>!document.querySelector('#work').hidden);
 await p.locator('#openFile').setInputFiles({name:'Unmapped.'+(kind==='note'?'pxa':'pxp'),mimeType:'application/octet-stream',buffer:fixture(kind)});
 await p.waitForFunction(()=>document.querySelector('#importMessages').textContent.includes('Sambhota'));assert((await p.locator('#table').textContent()).includes('�'));
 await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));assert((await p.locator('#printRoot').textContent()).includes('�'));
 const[dl]=await Promise.all([p.waitForEvent('download'),p.locator('#saveDoc').click()]);assert((await fs.readFile(await dl.path(),'utf8')).includes('�'));
 if(kind==='stack')await p.screenshot({path:new URL('classic-unmapped.png',out).pathname,fullPage:true});
});
await test('supported Dedris and Ededris native inputs retain Tibetan editing and interchange',async p=>{
 await p.goto(base);
 for(const name of ['Dedris-a','Ededris-a','dEdRiS-a']){
  await p.locator('#open-file').setInputFiles({name:'Supported.pxp',mimeType:'application/octet-stream',buffer:fixture('active',name)});await p.waitForFunction(()=>!document.querySelector('#open-file').value);await p.evaluate(()=>document.fonts.ready);
  const d=await save(p);assert(d.html.includes(T['Dedris-a'][65]));assert(d.html.includes('Jomolhari'));
  const r=await p.evaluate(async d=>{const w=(await import('./native-document-export.js')).writeNativeDocument(d);return (await import('./native-document-import.js')).readNativeDocument(w.bytes).doc;},d);assert(r.html.includes(T['Dedris-a'][65]));
  await p.locator('.page-editor').first().click();await p.keyboard.insertText('བོད་ ');await p.keyboard.press('Control+z');assert.deepEqual(await save(p),d);
 }
 await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));await p.screenshot({path:new URL('supported-sambhota.png',out).pathname});await p.pdf({path:new URL('supported-sambhota.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});
});
await test('native export rejects unmapped Sambhota font names without losing the web document',async p=>{
 await p.goto(base);const r=await p.evaluate(async()=>{const d=(await import('./document.js')).newDocument();d.html='<p style="font-family: Drutsa-a">A</p>';let error;try{(await import('./native-document-export.js')).writeNativeDocument(d);}catch(e){error=e.message;}return{error,html:d.html};});assert.match(r.error,/Sambhota.*no Unicode mapping/);assert.equal(r.html,'<p style="font-family: Drutsa-a">A</p>');
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
