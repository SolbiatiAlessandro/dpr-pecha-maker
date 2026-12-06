import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-code-insertion/',import.meta.url);await fs.mkdir(out,{recursive:true});
const fonts=[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}];
const bold=[17,35,1,19,27,17],body=[...font(0),17,33,127,24,0,17,...bold,...bold,180,33,20,19,1,33,27,20,...font(2),69,78,68,13,10,...font(0),33];
function fixtureBytes(stream=body,fs=fonts){let checksum=0,weight=100;for(const b of stream){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}return Buffer.from(native({extension:'pxc',fonts:fs,body:stream}).toString('latin1').replace(`u4 ${stream.length} 0 `,`u4 ${stream.length} ${checksum.toFixed(0)} `),'latin1');}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){if(process.env.BEFORE&&results.length)return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{if(process.env.BEFORE){const old=require('node:child_process').execFileSync('git',['show','5861446:rebuild/format-codes.js']);await p.route('**/rebuild/format-codes.js',r=>r.fulfill({body:old,contentType:'text/javascript'}));}await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Records.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function save(p){const [d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
async function setup(p,stream=body,fs=fonts){const r=await p.evaluate(async bytes=>{const d=(await import('./document.js')).newDocument(),r=(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),d);r.doc.counts.title=r.doc.counts.fancy=0;r.doc.yiGo.enabled=false;r.doc.rinchen.enabled=false;r.doc.types.body.top=.5;r.doc.types.body.lineHeight=.5;r.doc.name='Retained body records';return r;},[...fixtureBytes(stream,fs)]);await load(p,r.doc);return {...r,doc:await save(p)};}
async function exported(p,d,ext='pxc'){const r=await p.evaluate(async({d,ext})=>{const m=await import('./native-annotation-export.js'),r=ext==='pxp'?(await import('./native-document-export.js')).writeNativeDocument(d):m.writeNativeContent(d);return {bytes:[...r.bytes],warnings:r.warnings};},{d,ext});return {...r,parsed:P.parse(Uint8Array.from(r.bytes),T)};}
function records(p){const result=[];for(let i=0;i<p.body.length;){const n=[17,20].includes(p.body[i])?6:1,b=[...p.body.slice(i,i+n)];if(n===6&&(b[0]===20||b[1]===32))b[2]=[p.fonts[b[2]],p.fontCharsets[b[2]]];result.push(b);i+=n;}return result;}
const expected=records(P.parse(fixtureBytes(),T));
const menu=async(p,top,label)=>{await p.getByRole('button',{name:top,exact:true}).click();await p.getByRole('menuitem',{name:label,exact:true}).click();};
async function normalize(p,d){return p.evaluate(async d=>(await import('./document.js')).loadDocument(d),d);}
const codes=(p,d)=>p.evaluate(async d=>(await import('./format-codes.js')).formatCodes(d),d);
const next=async p=>{await menu(p,'Edit','Find Next Format Code');return p.locator('#status').textContent();};
const prev=async p=>{await menu(p,'Edit','Find Previous Format Code');return p.locator('#status').textContent();};
async function home(p){await p.locator('.page-editor').first().click();await p.keyboard.press('Control+Home');}
async function mark(p){return p.evaluate(()=>{const s=getSelection(),groups=[];for(const e of document.querySelectorAll('.page-editor'))for(const n of e.children){if(n.dataset.continuation&&groups.length)groups.at(-1).push(n);else groups.push([n]);}for(const [block,parts]of groups.entries()){let offset=0,breaks=0;for(const n of parts){if(n.contains(s.focusNode)){const r=document.createRange();r.selectNodeContents(n);r.setEnd(s.focusNode,s.focusOffset);return{block,offset:offset+r.toString().length,breaks:breaks+r.cloneContents().querySelectorAll('br').length};}offset+=n.textContent.length;breaks+=n.querySelectorAll('br').length;}}return null;});}

async function at(p,index){await home(p);for(let i=0;i<=index;i++)await next(p);}
async function model(p,d,id,text){return p.evaluate(async({d,id,text})=>(await import('./native-body-edit.js')).nativeTextInsertion(d,id,text),{d,id,text});}
async function text(p){return p.locator('#pages').evaluate(root=>[...root.querySelectorAll('.page-editor')].map(e=>e.textContent).join(''));}
async function styles(p,d){return p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;return[...h.querySelectorAll('span')].map(n=>({text:n.textContent,weight:n.style.fontWeight,size:n.style.fontSize,font:n.style.fontFamily}));},d);}
try{
await test('Unicode insertion before native bold uses preceding formatting and preserves every old record',async p=>{
 const {doc:d}=await setup(p),old=d.nativeBody.tokens;await at(p,2);await p.keyboard.insertText('ཀ');assert((await p.locator('#document-state').textContent()).includes('Unsaved'));const saved=await save(p);assert(saved.nativeBody);const ts=saved.nativeBody.tokens;assert.deepEqual(ts.filter(t=>old.some(o=>o.id===t.id)),old);assert.deepEqual(ts.filter(t=>!old.some(o=>o.id===t.id)).map(t=>t.bytes),[[33]]);assert.equal(ts[3].id,'n12');assert.deepEqual((await styles(p,saved)).slice(0,2).map(s=>[s.text,s.weight]),[['ཀ','400'],['ཀཀ','700']]);assert.deepEqual(await mark(p),{block:0,offset:1,breaks:0});const n=await codes(p,saved);assert.equal(n[2].nativeTokenId,'n12');assert.equal(n[2].mark.offset,1);
});
await test('actual printable key events keep insertion affinity across a multi-key word',async p=>{
 const {doc:d}=await setup(p,[...font(2),17,33,127,18,0,17,...bold,65,66]);await at(p,2);await p.keyboard.type('XYZ');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'XYZAB');assert.deepEqual(s.nativeBody.tokens.slice(2,5).map(t=>t.bytes),[[88],[89],[90]]);assert.deepEqual((await styles(p,s)).map(x=>[x.text,x.weight]),[['XYZ','400'],['AB','700']]);assert.deepEqual(await mark(p),{block:0,offset:3,breaks:0});assert((await next(p)).startsWith('No next'));assert.deepEqual(d.nativeBody.tokens.at(-1).bytes,[66]);
});
await test('one insertText transaction undo and redo restore source tokens and visible caret',async p=>{
 const {doc:d}=await setup(p,[...font(2),17,33,127,18,0,17,...bold,65,66]);await at(p,2);await p.keyboard.insertText('XYZ');const inserted=await save(p);await menu(p,'Edit','Undo');const undone=await save(p);assert.deepEqual(undone.nativeBody,d.nativeBody);assert.equal(await text(p),'AB');assert.deepEqual(await mark(p),{block:0,offset:0,breaks:0});await menu(p,'Edit','Redo');assert.deepEqual((await save(p)).nativeBody,inserted.nativeBody);assert.equal(await text(p),'XYZAB');assert.deepEqual(await mark(p),{block:0,offset:3,breaks:0});
});
await test('insertion before a size code uses the earlier size and round-trips PXC/PXP with token order',async p=>{
 const {doc:d}=await setup(p,[...font(2),17,33,127,24,0,17,...bold,65,66]);await at(p,1);await p.keyboard.type('X');let s=await save(p);assert(s.nativeBody);assert.deepEqual((await styles(p,s)).map(x=>[x.text,x.size]),[['X','12pt'],['AB','24pt']]);const order=s.nativeBody.tokens.map(t=>t.id);await load(p,s);assert.deepEqual((await save(p)).nativeBody.tokens.map(t=>t.id),order);
 for(const ext of ['pxc','pxp']){const e=await exported(p,s,ext),again=await p.evaluate(async({bytes,ext})=>ext==='pxp'?(await import('./native-document-import.js')).readNativeDocument(Uint8Array.from(bytes)).doc:(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc,{bytes:e.bytes,ext});assert(again.nativeBody);assert.deepEqual((await styles(p,again)).map(x=>[x.text,x.size]),[['X','12pt'],['AB','24pt']]);assert.deepEqual(records((await exported(p,again,ext)).parsed),records(e.parsed));}
});
await test('a same-position second bold record remains a distinct insertion boundary',async p=>{
 const {doc:d}=await setup(p);await at(p,3);await p.keyboard.insertText('ཀ');const s=await save(p);assert(s.nativeBody);const ids=s.nativeBody.tokens.map(t=>t.id),added=s.nativeBody.tokens.find(t=>!d.nativeBody.tokens.some(o=>o.id===t.id));assert.equal(ids.indexOf(added.id),ids.indexOf('n18')-1);assert.equal(ids.indexOf(added.id),ids.indexOf('n12')+1);assert((await styles(p,s)).filter(x=>x.text.includes('ཀ')).every(x=>x.weight==='700'));await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
});
await test('unsupported input falls back atomically without reusing old bytes or switching source fonts',async p=>{
 const {doc:d}=await setup(p);assert.equal(await model(p,d,'n12','ཀ😀'),null);assert.equal(await model(p,d,'n12','\n'),null);assert.equal(await model(p,d,'n12','X'.repeat(257)),null);await at(p,2);await p.keyboard.insertText('ཀ😀');const s=await save(p);assert(!s.nativeBody);assert((await text(p)).startsWith('ཀ😀'));assert.equal((await text(p)).split('😀').length-1,1);
});
await test('moving to a unique caret re-resolves source affinity while selected replacement falls back',async p=>{
 const {doc:d}=await setup(p);await at(p,2);await p.keyboard.press('ArrowRight');await p.keyboard.insertText('ཀ');const moved=await save(p);assert(moved.nativeBody);assert.deepEqual(moved.nativeBody.tokens.filter(t=>d.nativeBody.tokens.some(o=>o.id===t.id)),d.nativeBody.tokens);await load(p,d);await at(p,2);await p.keyboard.press('Shift+ArrowRight');await p.keyboard.insertText('ཀ');assert(!(await save(p)).nativeBody);
});
await test('structural positions stale metadata and lossy new projections cannot use source insertion',async p=>{
 const {doc:d}=await setup(p);const stackInsert=await model(p,d,'n26','ཀ');assert(stackInsert.nativeBody);assert.equal(stackInsert.nativeTokenId,'n26');assert.deepEqual(stackInsert.nativeBody.tokens.filter(t=>d.nativeBody.tokens.some(o=>o.id===t.id)),d.nativeBody.tokens);for(const id of ['missing','n41'])assert.equal(await model(p,d,id,'ཀ'),null);assert.equal(await model(p,{...d,html:'<p>CHANGED</p>'},'n12','ཀ'),null);
 const r=await setup(p,[...font(2),17,52,127,127,127,17,65]);assert(r.doc.nativeBody);assert.equal(await model(p,r.doc,'n6','X'),null);
 const nondefault=await setup(p,[...font(2),17,33,127,24,0,17,65]);nondefault.doc.nativeBody.size=18;assert.equal(await model(p,nondefault.doc,'n6','X'),null);
});
await test('current single-byte Cyrillic font encodes Unicode without changing prior record IDs',async p=>{
 const {doc:d}=await setup(p,[...font(0),17,33,127,18,0,17,...bold,65],[{name:'Arial',charset:204}]);await at(p,2);await p.keyboard.insertText('Привет');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'ПриветA');const added=s.nativeBody.tokens.filter(t=>!d.nativeBody.tokens.some(o=>o.id===t.id));assert.deepEqual(added.map(t=>t.bytes[0]),[207,240,232,226,229,242]);assert((await styles(p,s))[0].weight==='400');
});
await test('combining vowel insertion joins the preceding Tibetan base without losing PDF text',async p=>{
 const {doc:d}=await setup(p,[...font(0),17,33,127,24,0,17,33,...bold,33]);await at(p,2);await p.keyboard.insertText('ི');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'ཀིཀ');assert.deepEqual((await styles(p,s)).map(x=>[x.text,x.weight]),[['ཀི','400'],['ཀ','700']]);assert.deepEqual(s.nativeBody.tokens.filter(t=>d.nativeBody.tokens.some(o=>o.id===t.id)),d.nativeBody.tokens);await p.pdf({path:new URL('inserted-combining.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});
});
await test('exhausted token IDs reject an insertion without changing the source',async p=>{
 const {doc:d}=await setup(p);d.nativeBody.tokens.at(-1).id='n9999999999';const before=JSON.stringify(d);assert.equal(await model(p,d,'n12','ཀ'),null);assert.equal(JSON.stringify(d),before);
});
await test('pagination Wrap and print keep inserted Tibetan text source order and numbering',async p=>{
 const b=[...font(0),17,33,127,24,0,17,...bold,...bold,...Array(108).fill(33),20,19,1,33,27,20,...font(2),69,78,68];let {doc:d}=await setup(p,b);d.types.body.lines=2;d.types.body.right=2;d.number.start=41;await load(p,d);await at(p,2);await p.keyboard.insertText('ཀ');const s=await save(p);assert(s.nativeBody);assert(await p.locator('.page-editor').count()>1);assert.equal((await text(p)).split('ཀ').length-1,110);await p.screenshot({path:new URL('inserted-native.png',out).pathname});await p.pdf({path:new URL('inserted-native.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});const e=await exported(p,s,'pxp');assert(e.warnings.some(w=>w.includes('original command order')));await menu(p,'Options','Wrap to Window');await p.setViewportSize({width:390,height:844});await at(p,3);await p.keyboard.insertText('ཀ');assert((await save(p)).nativeBody);assert.equal((await text(p)).split('ཀ').length-1,111);await p.screenshot({path:new URL('inserted-native-mobile.png',out).pathname});
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
