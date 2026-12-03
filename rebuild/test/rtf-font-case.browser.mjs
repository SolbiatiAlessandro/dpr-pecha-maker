import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/rtf-font-case/',import.meta.url);await fs.mkdir(out,{recursive:true});
const visible=html=>html.replace(/ data-native-glyphs="[^"]*"/g,'');
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
const fixture="{\\rtf1{\\fonttbl{\\f0 tIbEtAnMaChInE;}{\\f1 Arial;}}\\f0\\fs40 \\'21{\\b\\'22}\\'23\\par\\page\\f1\\fs24 Second page}";
async function test(name,fn){const c=await browser.newContext({viewport:{width:1100,height:850}}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await p.goto(base);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
async function save(p){const[dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await dl.path(),'utf8'));}
async function upload(p,text,id='#rtf-file'){await p.locator(id).setInputFiles({name:'Mixed case.rtf',mimeType:'application/rtf',buffer:Buffer.from(text,'latin1')});await p.waitForFunction(()=>!document.querySelector('#rtf-file').value&&!document.querySelector('#open-file').value);await p.evaluate(()=>document.fonts.ready);}
try{
await test('all mapped families retain modern text styles and warnings in both letter cases',async p=>{
 const r=await p.evaluate(async()=>{const {importRTF}=await import('./rtf-import.js'),d=(await import('./document.js')).newDocument(),failures=[];let checked=0;const visible=html=>html.replace(/ data-native-glyphs="[^"]*"/g,'');
  for(const[name,map]of Object.entries(LEGACY_TABLE)){const entry=Object.entries(map).find(([b,s])=>+b>=32&&+b<=255&&s&&/[\u0f00-\u0fff]/.test(s));if(!entry)continue;
   const input=n=>'{\\rtf1{\\fonttbl{\\f0 '+n+';}}\\f0\\fs40 '+String.fromCharCode(92,39)+(+entry[0]).toString(16).padStart(2,'0')+'}',canonical=importRTF(input(name),d);
   for(const variant of [name.toLowerCase(),name.toUpperCase()]){const result=importRTF(input(variant),d);if(visible(result.doc.html)!==visible(canonical.doc.html)||JSON.stringify(result.warnings)!==JSON.stringify(canonical.warnings)||!result.doc.html.includes(entry[1]))failures.push(variant);}checked++;
  }return{checked,failures};});assert.equal(r.checked,103);assert.deepEqual(r.failures,[]);
});
await test('raw legacy bytes cannot swallow controls despite a DBCS font code page',async p=>{
 const text='{\\rtf1{\\fonttbl{\\f0\\cpg932 TIBETANMACHINE;}}\\f0\\fs40 '+String.fromCharCode(0x83)+'\\b A}';await upload(p,text);
 const d=await save(p),expected=await p.evaluate(async text=>(await import('./rtf-import.js')).importRTF(text.replace('TIBETANMACHINE','TibetanMachine'),(await import('./document.js')).newDocument()).doc.html,text);assert.equal(visible(d.html),visible(expected));assert.match(d.html,/font-weight: bold/);
});
await test('provisional warnings survive mixed case and unknown font names stay ordinary',async p=>{
 const r=await p.evaluate(async()=>{const {importRTF}=await import('./rtf-import.js'),d=(await import('./document.js')).newDocument();return ['tibetanclassic','TIBETANCHOGYAL','TibetanMachine extra','TibetanMachineSKt1','Arial'].map(n=>importRTF('{\\rtf1{\\fonttbl{\\f0 '+n+';}}\\f0 A}',d));});assert(r[0].warnings.some(w=>/experimental/.test(w)));assert(r[1].warnings.some(w=>/experimental/.test(w)));for(const x of r.slice(2)){assert(x.doc.html.includes('>A</span>'));assert(!x.doc.html.includes('Jomolhari'));}
});
await test('Open save reopen native and RTF exports retain Tibetan editing pagination and print',async p=>{
 await upload(p,fixture,'#open-file');assert.equal(await p.locator('.page-editor').count(),2);let d=await save(p);assert.match(d.html,/ཀ/);assert.match(d.html,/15pt/);
 await p.locator('#open-file').setInputFiles({name:'Saved.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);assert.deepEqual(await save(p),d);
 await p.locator('.page-editor').first().click();await p.keyboard.press('Control+Home');await p.keyboard.insertText('བོད་ ');await p.keyboard.press('Control+z');assert.deepEqual(await save(p),d);
 const r=await p.evaluate(async d=>{const native=(await import('./native-document-export.js')).writeNativeDocument(d),n=(await import('./native-document-import.js')).readNativeDocument(native.bytes);const rtf=(await import('./rtf-export.js')).exportRTF(d).rtf,r=(await import('./rtf-import.js')).importRTF(rtf,d);return{native:n.doc.html,rtf:r.doc.html};},d);assert(r.native.includes('ཀ'));assert(r.rtf.includes('ཀ'));
 await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));assert((await p.locator('#print-pages').textContent()).includes('ཀ'));await p.screenshot({path:new URL('rtf-font-case.png',out).pathname});await p.pdf({path:new URL('rtf-font-case.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await fs.writeFile(new URL('mixed-case.rtf',out),fixture);await fs.writeFile(new URL('imported.pecha-web',out),JSON.stringify(d));
});
await test('served classic app imports mixed-case RTF with Tibetan text intact',async p=>{
 await p.goto(new URL('../classic/?sample',base).href);await p.waitForFunction(()=>!document.getElementById('work').hidden);await p.locator('#openFile').setInputFiles({name:'Mixed case.rtf',mimeType:'application/rtf',buffer:Buffer.from(fixture)});await p.waitForFunction(()=>document.querySelector('#table').textContent.includes('Second'));assert((await p.locator('#table').textContent()).includes('ཀ'));await p.screenshot({path:new URL('classic-rtf-font-case.png',out).pathname});
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
