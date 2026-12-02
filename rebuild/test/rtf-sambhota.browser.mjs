import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/rtf-sambhota/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
const fixture=(name,body='A',extra='')=>'{\\rtf1{\\fonttbl{\\f0'+extra+' '+name+';}{\\f1 Arial;}}\\f0\\fs40 '+body+'}';
async function test(name,fn){const p=await browser.newPage({viewport:{width:1100,height:850}});p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await p.goto(base);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await p.close();}}
async function save(p){const[dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await dl.path(),'utf8'));}
async function upload(p,text,id='#rtf-file'){await p.locator(id).setInputFiles({name:'Sambhota.rtf',mimeType:'application/rtf',buffer:Buffer.from(text,'latin1')});await p.waitForFunction(()=>!document.querySelector('#rtf-file').value&&!document.querySelector('#open-file').value);await p.evaluate(()=>document.fonts.ready);}
try{
await test('both RTF import routes reject unmapped glyphs without changing content save or undo',async p=>{
 await p.locator('.page-editor').first().click();await p.keyboard.insertText('Keep བོད་');const before=await save(p),view=await p.locator('.page-editor').evaluateAll(es=>es.map(e=>e.innerHTML));
 for(const name of ['Drutsa-a','Khamdris-b','Ume-vowa','Dedris-h','Ededris-h3'])for(const id of ['#rtf-file','#open-file']){
  await upload(p,fixture(name,String.fromCharCode(0x83)+'\\b A','\\cpg932'),id);assert.match(await p.locator('#status').textContent(),/RTF Sambhota.*no Unicode mapping/);
  assert.deepEqual(await p.locator('.page-editor').evaluateAll(es=>es.map(e=>e.innerHTML)),view);assert(!((await p.locator('#document-state').textContent()).includes('Unsaved')));
 }
 await p.screenshot({path:new URL('rejected-import.png',out).pathname});assert.deepEqual(await save(p),before);
 await p.locator('.page-editor').first().click();await p.keyboard.press('Control+z');assert(!(await p.locator('.page-editor').first().textContent()).includes('Keep'));await p.getByRole('button',{name:'Edit',exact:true}).click();await p.getByRole('menuitem',{name:'Redo',exact:true}).click();assert.deepEqual(await p.locator('.page-editor').evaluateAll(es=>es.map(e=>e.innerHTML)),view);
});
await test('explicit Unicode unused and hidden fonts do not require a legacy byte mapping',async p=>{
 const cases=[fixture('Drutsa-a','\\u3904?'),fixture('Drutsa-a','{\\v A}\\f1 OK'),fixture('Drutsa-a','\\f1 OK'),fixture('Drutsa-a','\\uc2\\u3904 AB')];
 const r=await p.evaluate(async cases=>{const {importRTF}=await import('./rtf-import.js'),d=(await import('./document.js')).newDocument();return cases.map(x=>importRTF(x,d));},cases);
 for(const [i,x]of r.entries()){assert(x.doc.html.includes(i===0||i===3?'ཀ':'OK'));assert(!x.warnings.some(w=>/Sambhota/.test(w)));}
});
await test('classic RTF open and rich clipboard preserve unknown markers styles and warning',async p=>{
 await p.goto(new URL('../classic/?sample',base).href);await p.waitForFunction(()=>!document.querySelector('#work').hidden);
 const rtf=fixture('Drutsa-a',"A \\'21{\\b B}\\f1 End");await p.locator('#openFile').setInputFiles({name:'Unmapped.rtf',mimeType:'application/rtf',buffer:Buffer.from(rtf)});
 await p.waitForFunction(()=>document.querySelector('#importMessages').textContent.includes('RTF Sambhota'));assert((await p.locator('#table').textContent()).includes('�'));
 await p.evaluate(rtf=>{const e=document.querySelector('#text');e.focus();e.setSelectionRange(0,e.value.length);const dt=new DataTransfer();dt.setData('text/rtf',rtf);e.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:dt}));},rtf);
 await p.waitForFunction(()=>document.querySelector('#text').value.includes('�'));assert((await p.locator('#importMessages').textContent()).includes('RTF Sambhota'));
 const text=await p.locator('#text').inputValue();assert.match(text,/�/);assert.match(text,/ b /);assert.match(text,/End/);
 await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));assert((await p.locator('#printRoot').textContent()).includes('�'));
 const[dl]=await Promise.all([p.waitForEvent('download'),p.locator('#saveDoc').click()]);assert((await fs.readFile(await dl.path(),'utf8')).includes('�'));await p.screenshot({path:new URL('classic-replacements.png',out).pathname,fullPage:true});
});
await test('mapped Sambhota still imports edits saves reopens exports paginates and prints Tibetan',async p=>{
 await upload(p,fixture('dEdRiS-a','A{\\b B}\\page\\f1 Second page'));assert.equal(await p.locator('.page-editor').count(),2);
 const d=await save(p);assert(d.html.includes('ཨ'));assert(d.html.includes('Jomolhari'));assert(d.html.includes('15pt'));
 await p.locator('#open-file').setInputFiles({name:'Saved.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);assert.deepEqual(await save(p),d);
 await p.locator('.page-editor').first().click();await p.keyboard.insertText('བོད་');await p.keyboard.press('Control+z');assert.deepEqual(await save(p),d);
 const r=await p.evaluate(async d=>{const native=(await import('./native-document-export.js')).writeNativeDocument(d),n=(await import('./native-document-import.js')).readNativeDocument(native.bytes);const rtf=(await import('./rtf-export.js')).exportRTF(d).rtf,r=(await import('./rtf-import.js')).importRTF(rtf,d);return{native:n.doc.html,rtf:r.doc.html};},d);assert(r.native.includes('ཨ'));assert(r.rtf.includes('ཨ'));
 await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));assert((await p.locator('#print-pages').textContent()).includes('ཨ'));
 await p.screenshot({path:new URL('supported-import.png',out).pathname});await p.pdf({path:new URL('supported-import.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});
 await fs.writeFile(new URL('supported.pecha-web',out),JSON.stringify(d));
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
