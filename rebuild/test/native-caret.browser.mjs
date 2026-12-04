import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-caret/',import.meta.url);await fs.mkdir(out,{recursive:true});
const fonts=[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}];
const bold=[17,35,1,19,27,17],body=[...font(0),17,33,127,24,0,17,...bold,...bold,180,33,20,19,1,33,27,20,...font(2),69,78,68,13,10,...font(0),33];
function fixtureBytes(stream=body,fs=fonts){let checksum=0,weight=100;for(const b of stream){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}return Buffer.from(native({extension:'pxc',fonts:fs,body:stream}).toString('latin1').replace(`u4 ${stream.length} 0 `,`u4 ${stream.length} ${checksum.toFixed(0)} `),'latin1');}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){if(process.env.CASE&&!name.includes(process.env.CASE))return;if(process.env.BEFORE&&results.length)return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{if(process.env.BEFORE){const old=require('node:child_process').execFileSync('git',['show','9faa420:rebuild/format-codes.js']);await p.route('**/rebuild/format-codes.js',r=>r.fulfill({body:old,contentType:'text/javascript'}));}await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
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
const fs24=[17,33,127,24,0,17];
async function caret(p,offset,block=0){await p.locator('#pages').evaluate((root,{offset,block})=>{const groups=[];for(const e of root.querySelectorAll('.page-editor'))for(const n of e.children){if(n.dataset.continuation&&groups.length)groups.at(-1).push(n);else groups.push([n]);}for(const part of groups[block]){const w=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);while(w.nextNode()){if(offset<=w.currentNode.length){part.closest('.page-editor').focus();getSelection().setBaseAndExtent(w.currentNode,offset,w.currentNode,offset);return;}offset-=w.currentNode.length;}}throw Error('caret out of range');},{offset,block});}
async function boundary(p,d,offset,block=0){return p.evaluate(async({d,offset,block})=>(await import('./native-format-codes.js')).nativeCaretBoundary(d,{block,offset,breaks:0},(await import('./document.js')).sanitizeHTML),{d,offset,block});}
const oldSurvive=(d,s,removed=[])=>assert.deepEqual(s.nativeBody.tokens.filter(t=>d.nativeBody.tokens.some(o=>o.id===t.id)),d.nativeBody.tokens.filter(t=>!removed.includes(t.id)));
try{
await test('ordinary middle caret typing preserves source records without Find Format Code',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,180]);await caret(p,1);await p.keyboard.insertText('ཀ');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'ཀཀཀཀ');oldSurvive(d,s);assert.equal((await mark(p)).offset,2);assert.deepEqual(s.nativeBody.tokens.map(t=>t.bytes).slice(-4),[[180],[33],[33],[180]]);
});
await test('real navigation and repeated typing at EOF retain the native stream',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66]);await home(p);await p.keyboard.press('Control+End');await p.keyboard.type('XYZ');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'ABXYZ');oldSurvive(d,s);assert.equal((await mark(p)).offset,5);
});
await test('forward deletion removes its target token then continues at the surviving boundary',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67,68]);await caret(p,1);await p.keyboard.press('Delete');await p.keyboard.press('Delete');await p.keyboard.type('X');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'AXD');oldSurvive(d,s,['n13','n14']);assert.equal((await mark(p)).offset,2);
});
await test('Backspace at EOF and after pointer movement preserve whole source aliases',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,180]);await caret(p,3);await p.keyboard.press('Backspace');let s=await save(p);assert(s.nativeBody);oldSurvive(d,s,['n14']);await p.locator('.page-editor').first().dispatchEvent('pointerdown',{button:0});await caret(p,1);await p.keyboard.press('Backspace');s=await save(p);assert(s.nativeBody);oldSurvive(d,s,['n12','n14']);assert.equal(await text(p),'ཀ');
});
await test('ambiguous style offsets are not inferred but explicit navigation remains supported',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,...bold,...bold,66]);assert.equal(await boundary(p,d,1),null);assert.equal(await boundary(p,d,0),null);await caret(p,1);await p.keyboard.type('X');assert(!(await save(p)).nativeBody);await load(p,d);await at(p,3);await p.keyboard.type('X');assert((await save(p)).nativeBody);assert.equal(await text(p),'AXB');
});
await test('mid-glyph positions use ordinary editing without replaying a source glyph',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,166,33]);assert.equal(await boundary(p,d,2),null);await caret(p,2);await p.keyboard.insertText('ཀ');const s=await save(p);assert(!s.nativeBody);assert.equal(await text(p),'༠༠ཀ༠༠ཀ');
});
await test('later paragraph and native font run caret uses the correct source font and block',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,13,10,...font(2),65,66,67]);await caret(p,1,1);await p.keyboard.type('X');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'ཀཀAXBC');oldSurvive(d,s);assert.equal((await mark(p)).block,1);assert.equal((await mark(p)).offset,2);assert.equal(s.nativeBody.tokens.find(t=>!d.nativeBody.tokens.some(o=>o.id===t.id)).bytes[0],88);
});
await test('new caret editing keeps next previous code navigation at the current position',async p=>{
 await setup(p,[...font(2),...fs24,65,66,...bold,67,68]);await caret(p,1);await p.keyboard.type('X');assert((await next(p)).startsWith('FB'));assert.equal((await mark(p)).offset,3);assert((await prev(p)).startsWith('FS'));assert.equal((await mark(p)).offset,0);
});
await test('undo redo save reopen and native export retain direct caret edits',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,180]);await caret(p,1);await p.keyboard.insertText('ཀ');const s=await save(p);await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);await menu(p,'Edit','Redo');assert.deepEqual((await save(p)).nativeBody,s.nativeBody);await load(p,s);assert.deepEqual((await save(p)).nativeBody,s.nativeBody);for(const ext of ['pxc','pxp']){const e=await exported(p,s,ext);const again=await p.evaluate(async({bytes,ext})=>ext==='pxp'?(await import('./native-document-import.js')).readNativeDocument(Uint8Array.from(bytes)).doc:(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc,{bytes:e.bytes,ext});assert(again.nativeBody);assert.deepEqual(records((await exported(p,again,ext)).parsed),records(e.parsed));assert.equal(e.parsed.body.filter(b=>b===180).length,2);}
});
await test('unsupported text and structural endpoints fall back while a plain selected range retains records',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67]);await caret(p,1);await p.keyboard.insertText('😀');assert(!(await save(p)).nativeBody);assert.equal(await text(p),'A😀BC');await load(p,d);await caret(p,1);await p.keyboard.press('Shift+ArrowRight');await p.keyboard.type('X');assert((await save(p)).nativeBody);assert.equal(await text(p),'AXC');const br=await setup(p,[...font(2),...fs24,65,13,10,66]);assert.equal(await boundary(p,br.doc,1),null);
});
await test('direct Tibetan combining insertion and deletion keep complete clusters and PDF text',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,33,33]);await caret(p,1);await p.keyboard.insertText('ི');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'ཀིཀ');await p.pdf({path:new URL('caret-combining.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await p.keyboard.press('Backspace');assert((await save(p)).nativeBody);assert.equal(await text(p),'ཀ');
});
await test('caret formatting commands keep chosen typing styles and undo restores source',async p=>{
 for(const command of ['bold','italic','underline']){const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67]);await caret(p,1);if(command==='bold')await p.keyboard.press('Control+b');else await p.locator('[data-command="'+command+'"]').click();await p.keyboard.type('X');const s=await save(p);assert.equal(await text(p),'AXBC');const run=await p.locator('#pages').evaluate(root=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.data.includes('X')){let underline=false;for(let e=w.currentNode.parentElement;e&&!e.classList.contains('page-editor');e=e.parentElement)underline||=getComputedStyle(e).textDecorationLine.includes('underline');const c=getComputedStyle(w.currentNode.parentElement);return {weight:c.fontWeight,style:c.fontStyle,underline};}});assert(command==='bold'?run.weight==='700':command==='italic'?run.style==='italic':run.underline);assert(s.nativeBody);oldSurvive(d,s);await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);assert(await p.locator('[data-command=undo]').isDisabled());}
});
await test('pagination ordinary caret editing Wrap and PDF retain text and numbering',async p=>{
 let {doc:d}=await setup(p,[...font(0),...fs24,...Array(108).fill(33),20,19,1,33,27,20,...font(2),69,78,68]);d.types.body.lines=2;d.types.body.right=2;d.number.start=41;await load(p,d);await caret(p,60);await p.keyboard.insertText('ཀ');const s=await save(p);assert(s.nativeBody);assert.equal((await text(p)).split('ཀ').length-1,110);await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:new URL('caret-native.png',out).pathname});await p.pdf({path:new URL('caret-native.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await menu(p,'Options','Wrap to Window');await p.setViewportSize({width:390,height:844});await caret(p,60);await p.keyboard.press('Delete');assert((await save(p)).nativeBody);assert.equal((await text(p)).split('ཀ').length-1,109);await p.screenshot({path:new URL('caret-native-mobile.png',out).pathname});
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
