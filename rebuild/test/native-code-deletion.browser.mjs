import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-code-deletion/',import.meta.url);await fs.mkdir(out,{recursive:true});
const fonts=[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}];
const bold=[17,35,1,19,27,17],body=[...font(0),17,33,127,24,0,17,...bold,...bold,180,33,20,19,1,33,27,20,...font(2),69,78,68,13,10,...font(0),33];
function fixtureBytes(stream=body,fs=fonts){let checksum=0,weight=100;for(const b of stream){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}return Buffer.from(native({extension:'pxc',fonts:fs,body:stream}).toString('latin1').replace(`u4 ${stream.length} 0 `,`u4 ${stream.length} ${checksum.toFixed(0)} `),'latin1');}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){if(process.env.BEFORE&&results.length)return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{if(process.env.BEFORE){const old=require('node:child_process').execFileSync('git',['show','7bc0576:rebuild/format-codes.js']);await p.route('**/rebuild/format-codes.js',r=>r.fulfill({body:old,contentType:'text/javascript'}));}await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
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
async function model(p,d,id,text){return p.evaluate(async({d,id,text})=>(await import('./native-body-edit.js')).nativeTextDeletion(d,id,text),{d,id,text});}
async function text(p){return p.locator('#pages').evaluate(root=>[...root.querySelectorAll('.page-editor')].map(e=>e.textContent).join(''));}
async function styles(p,d){return p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;return[...h.querySelectorAll('span')].map(n=>({text:n.textContent,weight:n.style.fontWeight,size:n.style.fontSize,font:n.style.fontFamily}));},d);}
const vowel=Array.from({length:224},(_,i)=>i+32).find(b=>P.decodeStream(Uint8Array.of(b),{0:'TibetanMachine'},T,0,{0:2}).ev.filter(e=>e.t==='text').map(e=>e.s).join('')==='ི');
const fs24=[17,33,127,24,0,17],stack=[20,19,1,33,27,20];
const retained=(before,after,removed)=>assert.deepEqual(after.nativeBody.tokens,before.nativeBody.tokens.filter(t=>!removed.includes(t.id)));
try{
await test('Backspace removes preceding source glyph while retaining every formatting record and alias',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,...bold,...bold,180]);await at(p,2);await p.keyboard.press('Backspace');const s=await save(p);assert(s.nativeBody);retained(d,s,['n13']);assert.equal(await text(p),'ཀཀ');assert.equal((await mark(p)).offset,1);assert.equal((await codes(p,s))[2].nativeTokenId,'n14');assert.equal(s.nativeBody.tokens.filter(t=>t.bytes.length===1&&t.bytes[0]===180).length,2);
});
await test('Delete skips repeated formatting codes and removes a whole ST record',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,33,...bold,...bold,...stack,33]);await at(p,2);await p.keyboard.press('Delete');const s=await save(p);assert(s.nativeBody);retained(d,s,['n25']);assert.equal(await text(p),'ཀཀ');assert.equal((await mark(p)).offset,1);assert.equal((await styles(p,s)).at(-1).weight,'700');
});
await test('Backspace deletes a complete Tibetan base and vowel using two source bytes',async p=>{
 assert(vowel);const {doc:d}=await setup(p,[...font(0),...fs24,33,vowel,...bold,33,vowel]);await at(p,2);await p.keyboard.press('Backspace');const s=await save(p);assert(s.nativeBody);retained(d,s,['n12','n13']);assert.equal(await text(p),'ཀི');assert.equal((await mark(p)).offset,0);await p.pdf({path:new URL('deleted-combining.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});
});
await test('undo and redo restore native tokens and caret after a deletion transaction',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,...bold,67]);await at(p,2);await p.keyboard.press('Backspace');const s=await save(p);await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);assert.equal(await text(p),'ABC');assert.equal((await mark(p)).offset,2);await menu(p,'Edit','Redo');assert.deepEqual((await save(p)).nativeBody,s.nativeBody);assert.equal(await text(p),'AC');assert.equal((await mark(p)).offset,1);
});
await test('repeated deletion and typing retain the selected code boundary',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67,...bold,68,69]);await at(p,2);await p.keyboard.press('Backspace');await p.keyboard.press('Backspace');await p.keyboard.type('X');await p.keyboard.press('Delete');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'AXE');assert.deepEqual((await styles(p,s)).map(x=>[x.text,x.weight]),[['AX','400'],['E','700']]);assert.equal((await mark(p)).offset,2);assert.deepEqual(s.nativeBody.tokens.filter(t=>t.bytes.length===6),d.nativeBody.tokens.filter(t=>t.bytes.length===6));
});
await test('save reopen and native PXC PXP export preserve survivors and source command order',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,...bold,33,...font(2),65]);await at(p,2);await p.keyboard.press('Delete');let s=await save(p);assert(s.nativeBody);retained(d,s,['n19']);await load(p,s);assert.deepEqual((await save(p)).nativeBody,s.nativeBody);
 for(const ext of ['pxc','pxp']){const e=await exported(p,s,ext);const again=await p.evaluate(async({bytes,ext})=>ext==='pxp'?(await import('./native-document-import.js')).readNativeDocument(Uint8Array.from(bytes)).doc:(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc,{bytes:e.bytes,ext});assert(again.nativeBody);assert.deepEqual(records((await exported(p,again,ext)).parsed),records(e.parsed));assert(e.parsed.body.includes(180));}
});
await test('paragraph tab and hard-shad boundaries use fallback without deleting native controls',async p=>{
 for(const barrier of [[13,10],[9],[11],[17,72,127,127,127,17]]){const {doc:d}=await setup(p,[...font(2),...fs24,65,...barrier,...bold,66]);const ev=await codes(p,d),id=ev.find(x=>x.code==='FB').nativeTokenId;assert.equal(await model(p,d,id,-1),null);}
 const {doc:d}=await setup(p,[...font(2),...fs24,65,13,10,...bold,66]);const ev=await codes(p,d);await at(p,ev.findIndex(x=>x.code==='FB'));await p.keyboard.press('Backspace');const s=await save(p);assert(!s.nativeBody);assert.equal(await text(p),'AB');
});
await test('mid-grapheme boundaries structural targets stale metadata and invalid directions reject retention',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,33,...bold,vowel,33]);for(const dir of [-1,1])assert.equal(await model(p,d,'n13',dir),null);assert.equal(await model(p,d,'n13',0),null);assert.equal(await model(p,d,'missing',1),null);assert.equal(await model(p,{...d,html:'<p>changed</p>'},'n13',1),null);
 const st=await setup(p,[...font(0),...fs24,...stack,33]);const deleted=await model(p,st.doc,'n12',1);assert(deleted.nativeBody);assert.deepEqual(deleted.nativeBody.tokens,st.doc.nativeBody.tokens.filter(t=>t.id!=='n12'));
});
await test('selection movement and Typeover use the existing deletion policy',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,...bold,67]);await at(p,2);await p.keyboard.press('Shift+ArrowLeft');await p.keyboard.press('Backspace');assert.equal(await text(p),'AC');assert(!(await save(p)).nativeBody);await load(p,d);await at(p,2);await p.keyboard.press('Insert');await p.keyboard.press('Delete');assert.equal(await text(p),'AB');assert(!(await save(p)).nativeBody);
});
await test('native font changes do not change the interpretation of neighboring source bytes',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,...font(0),33,...bold,33,...font(2),66]);const ev=await codes(p,d);await at(p,ev.findIndex(x=>x.code==='FB'));await p.keyboard.press('Backspace');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'AཀB');retained(d,s,['n19']);assert.equal((await styles(p,s))[0].font,'Georgia');
});
await test('deleting every visible character preserves an empty command stream and allows fresh insertion',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,...bold]);await at(p,2);await p.keyboard.press('Backspace');let s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'');retained(d,s,['n12']);await p.keyboard.type('B');s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'B');assert.equal((await styles(p,s))[0].weight,'400');
});
await test('whole grapheme deletion retains an intervening style command',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,33,...bold,vowel,...bold,33]);await at(p,3);await p.keyboard.press('Backspace');const s=await save(p);assert(s.nativeBody);retained(d,s,['n12','n19']);assert.equal(await text(p),'ཀ');assert.equal((await styles(p,s))[0].weight,'700');
});
await test('a multi-grapheme source glyph is not partially removed or replayed by the native transaction',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,166,...bold,33]);assert(d.nativeBody);assert.equal(await model(p,d,'n13',-1),null);await at(p,2);await p.keyboard.press('Backspace');const s=await save(p);assert(!s.nativeBody);assert.equal(await text(p),'༠༠༠ཀ');
});
await test('pagination Wrap and print retain survivors stacks and numbering after deletion',async p=>{
 const b=[...font(0),...fs24,...Array(108).fill(33),...bold,...bold,...stack,...font(2),69,78,68];let {doc:d}=await setup(p,b);d.types.body.lines=2;d.types.body.right=2;d.number.start=41;await load(p,d);await at(p,2);await p.keyboard.press('Backspace');const s=await save(p);assert(s.nativeBody);assert.equal((await text(p)).split('ཀ').length-1,108);assert(await p.locator('.page-editor').count()>1);await p.screenshot({path:new URL('deleted-native.png',out).pathname});await p.pdf({path:new URL('deleted-native.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await menu(p,'Options','Wrap to Window');await p.setViewportSize({width:390,height:844});await at(p,3);await p.keyboard.press('Delete');assert((await save(p)).nativeBody);assert.equal((await text(p)).split('ཀ').length-1,107);await p.screenshot({path:new URL('deleted-native-mobile.png',out).pathname});
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
