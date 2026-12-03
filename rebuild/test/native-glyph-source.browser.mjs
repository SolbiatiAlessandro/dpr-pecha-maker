import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-glyph-source/',import.meta.url);await fs.mkdir(out,{recursive:true});
const body=[...font(0),17,33,127,24,0,17,180,33,20,19,0,180,27,20,32,...font(1),33,...font(2),69,78,68];
let checksum=0,weight=100;for(const b of body){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}
const bytes=Buffer.from(native({extension:'pxc',fonts:[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}],body,note:[...font(0),180],rhino:[...font(0),180],yigo:[...font(0),180]}).toString('latin1').replace(`u4 ${body.length} 0 `,`u4 ${body.length} ${checksum.toFixed(0)} `),'latin1');
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await p.goto(base);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Glyphs.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function save(p){const [d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
async function fixture(p){const d=await p.evaluate(async bytes=>{const {newDocument}=await import('./document.js'),{readNativeContent}=await import('./native-content.js');const d=readNativeContent(Uint8Array.from(bytes),newDocument()).doc;d.counts.title=d.counts.fancy=0;d.yiGo.enabled=false;d.name='Source glyphs';const html=d.annotations.sets['title.front'].inL.html;for(const [i,set]of Object.values(d.annotations.sets).entries())for(const [key,slot]of Object.entries(set)){slot.html=html;slot.enabled=false;if(key==='inL'&&i%2===0)slot.lowerHtml=html;}return d;},[...bytes]);await load(p,d);return save(p);}
function records(bytes,a){let font=0;const result=[];for(let i=0;i<bytes.length;i++){const b=bytes[i];if(b===17){if(bytes[i+1]===32)font=bytes[i+2];i+=5;}else if(b===20){result.push({font:a.fonts[bytes[i+2]],charset:a.fontCharsets[bytes[i+2]],byte:bytes[i+3],stack:[bytes[i+1],a.fonts[font],a.fontCharsets[font],bytes[i+4]]});i+=5;}else if(P.legacyFontName(a.fonts[font],T)!==null&&b>=32)result.push({font:a.fonts[font],charset:a.fontCharsets[font],byte:b});}return result;}
async function exportDoc(p,d,ext='pxc'){const r=await p.evaluate(async({d,ext})=>{const m=await import('./native-annotation-export.js');const r=ext==='pxp'?(await import('./native-document-export.js')).writeNativeDocument(d):ext==='pxa'?m.writeNativeAnnotations(d):m.writeNativeContent(d);return {bytes:[...r.bytes],warnings:r.warnings};},{d,ext});return {...r,parsed:P.parse(Uint8Array.from(r.bytes),T)};}
const expected=records(body,P.parse(bytes,T));
const glyphs=p=>p.locator('#pages [data-native-glyphs]');
async function select(p,index=0,start=null,end=null){await glyphs(p).nth(index).evaluate((e,{start,end})=>{e.closest('.page-editor').focus();const r=document.createRange();if(start===null)r.selectNodeContents(e);else{r.setStart(e.firstChild,start);r.setEnd(e.firstChild,end);}getSelection().removeAllRanges();getSelection().addRange(r);},{start,end});}
async function clipboard(p,type,data={}){return p.locator('.page-editor').first().evaluate((e,{type,data})=>{const d=new DataTransfer();for(const[k,v]of Object.entries(data))d.setData(k,v);e.dispatchEvent(new ClipboardEvent(type,{bubbles:true,cancelable:true,clipboardData:d}));return Object.fromEntries([...d.types].map(k=>[k,d.getData(k)]));},{type,data});}
try{
for(const ext of ['pxc','pxp','pxa'])await test(ext.toUpperCase()+' retains aliases, source families/charsets and stack form in body and all 27 notes',async p=>{
 const d=await fixture(p),before=structuredClone(d),r=await exportDoc(p,d,ext),a=r.parsed;
 if(ext!=='pxa')assert.deepEqual(records(a.body,a),expected);
 const raw=Object.entries(a.nonBody.raw).filter(([k,v])=>v.length&&k!=='Yigo.s');assert.equal(raw.length,28);for(const [key,b]of raw)assert.deepEqual(records(b,a),[{font:'TibetanMachine',charset:2,byte:180}],key);
 if(ext!=='pxa')assert.deepEqual(records(a.nonBody.raw['Yigo.s'],a),[{font:'TibetanMachine',charset:2,byte:180}]);
 assert.deepEqual(d,before);assert(r.warnings.some(w=>/source font/.test(w)));await fs.writeFile(new URL('retained.'+ext,out),Buffer.from(r.bytes));
 if(ext==='pxp'){await p.locator('#open-file').setInputFiles({name:'Retained.pxp',mimeType:'application/octet-stream',buffer:Buffer.from(r.bytes)});await p.waitForFunction(()=>!document.querySelector('#open-file').value);const again=await exportDoc(p,await save(p));assert.deepEqual(records(again.parsed.body,again.parsed),expected);}
});
await test('full/content/annotation saves and recovery retain validated source records',async p=>{
 const d=await fixture(p);await load(p,d);assert.deepEqual((await save(p)).html,d.html);
 const r=await p.evaluate(async d=>{const c=await import('./content-file.js'),a=await import('./annotation-file.js'),m=await import('./document.js');return {content:c.applyContentFile(m.newDocument(),c.contentFile(d)),annotation:a.applyAnnotationFile(m.newDocument(),a.annotationFile(d))};},d);
 assert.equal(r.content.html,d.html);assert.equal(r.annotation.folio.rhinoHtml,d.folio.rhinoHtml);
 await p.getByRole('button',{name:'File',exact:true}).click();await p.getByRole('menuitem',{name:'Auto Save...',exact:true}).click();await p.locator('#auto-save-enabled').check();await p.locator('#auto-save button[value="apply"]').click();await p.locator('.page-editor').last().click();await p.keyboard.press('Control+End');await p.keyboard.insertText('!');await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await p.reload();await p.locator('#recovery-restore').click();const recovered=await save(p);assert.equal((recovered.html.match(/data-native-glyphs/g)||[]).length,2);assert(recovered.html.includes('END!'));const native=await exportDoc(p,recovered);assert.deepEqual(records(native.parsed.body,native.parsed),expected);
});
await test('whole-run bold and point-size edits preserve glyph choices; partial text edits fall back and undo restores',async p=>{
 await fixture(p);await select(p);await p.keyboard.press('Control+b');let d=await save(p),r=await exportDoc(p,d);assert.deepEqual(records(r.parsed.body,r.parsed),expected);assert.match(d.html,/font-weight: 700|<b>/);
 await select(p,0,0,1);await p.keyboard.insertText('ཁ');d=await save(p);r=await exportDoc(p,d);assert(!records(r.parsed.body,r.parsed).some(g=>g.byte===180));assert(d.html.includes('TibetanMachineSkt1'));await p.locator('[data-command=undo]').click();d=await save(p);r=await exportDoc(p,d);assert.deepEqual(records(r.parsed.body,r.parsed),expected);
 const sized=await p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;h.querySelector('[data-native-glyphs]').style.fontSize='24pt';d.html=h.innerHTML;return d;},d);r=await exportDoc(p,sized);assert.deepEqual(records(r.parsed.body,r.parsed),expected);assert(P.decodeStream(r.parsed.body,r.parsed.fonts,T).ev.some(e=>e.t==='code'&&e.op===33&&e.b===32));
});
await test('changed family, malformed metadata and mismatched text never emit stale source bytes',async p=>{
 const original=await fixture(p);
 for(const change of ['family','text','control','extra']){const d=await p.evaluate(({d,change})=>{const h=document.createElement('div');h.innerHTML=d.html;const n=h.querySelector('[data-native-glyphs]');if(change==='family')n.style.fontFamily='Arial';if(change==='text')n.textContent='ཁ';if(change==='control'||change==='extra'){const s=JSON.parse(n.dataset.nativeGlyphs);if(change==='control')s.glyphs=[17];else s.stream=[17,32,0,0,0,17];n.dataset.nativeGlyphs=JSON.stringify(s);}d.html=h.innerHTML;return d;},{d:original,change});const r=await exportDoc(p,d);assert(!records(r.parsed.body,r.parsed).some(g=>g.byte===180),change);}
});
await test('internal rich clipboard retains whole runs; external HTML strips glyph metadata',async p=>{
 const d=await fixture(p);await select(p);const packet=await clipboard(p,'copy');assert(Object.keys(packet).some(k=>k.startsWith('application/')));
 const blank={...d,html:'<p><br></p>'};await load(p,blank);await p.locator('.page-editor').first().click();await clipboard(p,'paste',packet);let r=await exportDoc(p,await save(p));assert.deepEqual(records(r.parsed.body,r.parsed),expected.slice(0,4));
 await load(p,blank);await p.locator('.page-editor').first().click();await clipboard(p,'paste',{'text/html':packet['text/html'],'text/plain':packet['text/plain']});const pasted=await save(p);assert(!pasted.html.includes('data-native-glyphs'));r=await exportDoc(p,pasted);assert(!records(r.parsed.body,r.parsed).some(g=>g.byte===180));
});
await test('automatic pagination rejoins source runs without merging complete duplicate runs; PDF and mobile remain readable',async p=>{
 let d=await fixture(p);d=await p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;const span=h.querySelector('[data-native-glyphs]');const source=JSON.parse(span.dataset.nativeGlyphs);source.glyphs=Array.from({length:240},()=>[180,32]).flat();span.dataset.nativeGlyphs=JSON.stringify(source);span.textContent='ཀ '.repeat(240);h.innerHTML='<p>'+span.outerHTML+'</p><p>'+span.outerHTML+'</p>';d.html=h.innerHTML;d.types.body.lines=2;return d;},d);await load(p,d);assert(await p.locator('.page-editor').count()>2);const saved=await save(p);assert.equal((saved.html.match(/data-native-glyphs/g)||[]).length,2);const r=await exportDoc(p,saved);assert.equal(records(r.parsed.body,r.parsed).filter(g=>g.byte===180).length,480);
 await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:new URL('paginated.png',out).pathname});await p.pdf({path:new URL('paginated.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await p.setViewportSize({width:390,height:844});await p.screenshot({path:new URL('mobile.png',out).pathname});
});
await test('combining glyph style splits fall back; changing a source font removes its metadata on save',async p=>{
 const d=await fixture(p),changed=await p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;const n=h.querySelectorAll('[data-native-glyphs]')[1],text=n.textContent;n.innerHTML='<b>'+text[0]+'</b>'+text.slice(1);d.html=h.innerHTML;return d;},d);
 let r=await exportDoc(p,changed),rec=records(r.parsed.body,r.parsed);assert.deepEqual(rec.slice(0,4),expected.slice(0,4));assert(!rec.some(g=>g.font==='TibetanMachineSkt1'&&!g.stack));assert.equal(P.decodeStream(r.parsed.body,r.parsed.fonts,T,0,r.parsed.fontCharsets).ev.filter(e=>e.t==='text').map(e=>e.s).join(''),'ཀཀཀ ཀྐEND');
 const fontChanged=await p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;h.querySelector('[data-native-glyphs]').style.fontFamily='Arial';d.html=h.innerHTML;return d;},d);await load(p,fontChanged);assert.equal((await save(p)).html.match(/data-native-glyphs/g).length,1);
});
await test('cross-page replacement invalidates only the affected run and undo restores both',async p=>{
 let d=await fixture(p);d=await p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;const n=h.querySelector('[data-native-glyphs]'),s=JSON.parse(n.dataset.nativeGlyphs);s.glyphs=Array.from({length:200},()=>[180,32]).flat();n.dataset.nativeGlyphs=JSON.stringify(s);n.textContent='ཀ '.repeat(200);d.html='<p>'+n.outerHTML+'</p><p>'+n.outerHTML+'</p>';d.types.body.lines=2;return d;},d);await load(p,d);
 await p.locator('#pages').evaluate(root=>{const pages=root.querySelectorAll('.page-editor'),first=pages[0].querySelector('[data-native-glyphs]').firstChild,last=pages[1].querySelector('[data-native-glyphs]').firstChild;pages[0].focus();getSelection().setBaseAndExtent(first,1,last,1);});await p.keyboard.insertText('ཁ');let r=await exportDoc(p,await save(p));assert.equal(records(r.parsed.body,r.parsed).filter(g=>g.byte===180).length,200);await p.locator('[data-command=undo]').click();r=await exportDoc(p,await save(p));assert.equal(records(r.parsed.body,r.parsed).filter(g=>g.byte===180).length,400);
});
await test('annotation, yi-go and fixed-phrase paste accept internal records and strip external records',async p=>{
 await fixture(p);await select(p);const packet=await clipboard(p,'copy'),external={'text/html':packet['text/html'],'text/plain':packet['text/plain']};
 const paste=async(entry,data)=>{await entry.evaluate((e,data)=>{e.focus();const r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);const c=new DataTransfer();for(const[k,v]of Object.entries(data))c.setData(k,v);e.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:c}));},data);};
 for(const kind of ['note','yi-go','phrase']){
  if(kind==='note')await p.keyboard.press('Control+m');else if(kind==='yi-go')await p.keyboard.press('Control+y');else{await p.getByRole('button',{name:'Pecha',exact:true}).click();await p.getByRole('menuitem',{name:'Layout Controls...',exact:true}).click();await p.getByRole('tab',{name:'Folio Numbers',exact:true}).click();}
  const entry=kind==='note'?p.locator('#annotation-dialog [data-position="inL"] [data-field="html"]'):kind==='yi-go'?p.locator('#yi-go-dialog .annotation-entry'):p.locator('#folio-phrase-entry');
  await paste(entry,packet);assert((await entry.innerHTML()).includes('data-native-glyphs'),kind+' internal');await paste(entry,external);assert(!(await entry.innerHTML()).includes('data-native-glyphs'),kind+' external');await p.keyboard.press('Escape');
 }
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
