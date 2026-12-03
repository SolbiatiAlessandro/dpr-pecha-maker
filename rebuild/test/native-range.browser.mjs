import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-range/',import.meta.url);await fs.mkdir(out,{recursive:true});
const fonts=[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}];
const bold=[17,35,1,19,27,17],body=[...font(0),17,33,127,24,0,17,...bold,...bold,180,33,20,19,1,33,27,20,...font(2),69,78,68,13,10,...font(0),33];
function fixtureBytes(stream=body,fs=fonts){let checksum=0,weight=100;for(const b of stream){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}return Buffer.from(native({extension:'pxc',fonts:fs,body:stream}).toString('latin1').replace(`u4 ${stream.length} 0 `,`u4 ${stream.length} ${checksum.toFixed(0)} `),'latin1');}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){if(process.env.CASE&&!name.includes(process.env.CASE))return;if(process.env.BEFORE&&results.length)return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{if(process.env.BEFORE){const old=require('node:child_process').execFileSync('git',['show','fbac957:rebuild/format-codes.js']);await p.route('**/rebuild/format-codes.js',r=>r.fulfill({body:old,contentType:'text/javascript'}));}await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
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
async function select(p,a,b,backward=false,ab=0,bb=0){await p.locator('#pages').evaluate((root,{a,b,backward,ab,bb})=>{const groups=[];for(const e of root.querySelectorAll('.page-editor'))for(const n of e.children){if(n.dataset.continuation&&groups.length)groups.at(-1).push(n);else groups.push([n]);}const point=(offset,block)=>{for(const part of groups[block]){const w=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);while(w.nextNode()){if(offset<=w.currentNode.length)return[w.currentNode,offset];offset-=w.currentNode.length;}}throw Error('selection out of range');};const x=point(a,ab),y=point(b,bb);x[0].parentElement.closest('.page-editor').focus();getSelection().setBaseAndExtent(...(backward?y:x),...(backward?x:y));},{a,b,backward,ab,bb});}
const vowel=Array.from({length:224},(_,i)=>i+32).find(b=>P.decodeStream(Uint8Array.of(b),{0:'TibetanMachine'},T,0,{0:2}).ev.filter(e=>e.t==='text').map(e=>e.s).join('')==='ི');
const replacement=(p,d,a,b,value)=>p.evaluate(async({d,a,b,value})=>(await import('./native-body-edit.js')).nativeTextReplacement(d,a,b,value),{d,a,b,value});
const m=(offset,block=0)=>({block,offset,breaks:0});
try{
await test('selected native text replacement preserves surviving aliases and allocates new IDs',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,33,180]);await select(p,1,3);await p.keyboard.insertText('ཀ');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'ཀཀཀ');oldSurvive(d,s,['n13','n14']);assert.deepEqual(s.nativeBody.tokens.slice(-3).map(t=>t.bytes),[[180],[33],[180]]);assert(Number(s.nativeBody.tokens.at(-2).id.slice(1))>15);assert.equal((await mark(p)).offset,2);
});
await test('forward and backward selections delete atomically with Backspace or Delete',async p=>{
 for(const backward of [false,true])for(const key of ['Backspace','Delete']){const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67,68,69,70]);await select(p,1,4,backward);await p.keyboard.press(key);const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'AEF');oldSurvive(d,s,['n13','n14','n15']);assert.equal((await mark(p)).offset,1);}
});
await test('one replacement undo restores native source and backward selection then redo restores caret',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67,68,69]);await select(p,1,4,true);await p.keyboard.insertText('XY');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'AXYE');await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);assert.equal(await p.evaluate(()=>getSelection().toString()),'BCD');assert(await p.evaluate(()=>getSelection().anchorOffset>getSelection().focusOffset));await menu(p,'Edit','Redo');assert.deepEqual((await save(p)).nativeBody,s.nativeBody);assert.equal((await mark(p)).offset,3);
});
await test('range replacement through EOF retains the active font and fresh token identity',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67,68]);await select(p,1,4);await p.keyboard.insertText('XYZ');const s=await save(p);assert(s.nativeBody);oldSurvive(d,s,['n13','n14','n15']);assert.equal(await text(p),'AXYZ');assert(s.nativeBody.tokens.slice(-3).every(t=>Number(t.id.slice(1))>15));assert((await styles(p,s)).every(x=>x.font==='Georgia'&&x.size==='24pt'));
});
await test('replacement save reopen and native PXC PXP roundtrips retain surviving record payloads',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,33,180]);await select(p,1,3);await p.keyboard.insertText('ཀཀཀ');const s=await save(p);assert(s.nativeBody);await load(p,s);assert.deepEqual((await save(p)).nativeBody,s.nativeBody);for(const ext of ['pxc','pxp']){const e=await exported(p,s,ext);const again=await p.evaluate(async({bytes,ext})=>ext==='pxp'?(await import('./native-document-import.js')).readNativeDocument(Uint8Array.from(bytes)).doc:(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc,{bytes:e.bytes,ext});assert(again.nativeBody);assert.deepEqual(records((await exported(p,again,ext)).parsed),records(e.parsed));assert.equal(e.parsed.body.filter(b=>b===180).length,2);}
});
await test('whole Tibetan combining selection is replaced without losing the surviving vowel in PDF',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,33,33,vowel,33,vowel]);await select(p,1,3);await p.keyboard.insertText('ཀི');const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),'ཀཀིཀི');oldSurvive(d,s,['n13','n14']);await p.pdf({path:new URL('range-combining.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});assert.equal(await replacement(p,d,m(1),m(2),'ཀ'),null);
});
await test('selection containing a whole ST glyph retains every surrounding formatting command',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,33,33,20,19,1,33,27,20,33,33]);await select(p,1,5);await p.keyboard.insertText('ཀ');const s=await save(p);assert(s.nativeBody);oldSurvive(d,s,['n13','n14','n20']);assert.equal(await text(p),'ཀཀཀ');assert(!s.nativeBody.tokens.some(t=>t.bytes[0]===20));
});
await test('internal style commands and ambiguous endpoints use existing selected editing',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,...bold,67,68,69]);assert.equal(await replacement(p,d,m(1),m(4),'X'),null);await select(p,1,4);await p.keyboard.type('X');assert(!(await save(p)).nativeBody);assert.equal(await text(p),'AXE');assert.equal(await replacement(p,d,m(0),m(1),'X'),null);
});
await test('structural and multi-paragraph ranges reject native replacement and preserve normal editing',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,9,67,68]);assert.equal(await replacement(p,d,m(1),m(4),'X'),null);const r=await setup(p,[...font(2),...fs24,65,66,67,13,10,68,69,70]);assert.equal(await replacement(p,r.doc,m(1),m(2,1),'X'),null);await select(p,1,2,false,0,1);await p.keyboard.type('X');assert(!(await save(p)).nativeBody);assert.equal(await text(p),'AXF');
});
await test('unrepresentable and stale replacements fall back once without old byte replay',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,33,180]);assert.equal(await replacement(p,d,m(1),m(3),'ཀ😀'),null);assert.equal(await replacement(p,{...d,html:'<p>stale</p>'},m(1),m(3),'ཀ'),null);assert.equal(await replacement(p,d,m(1),m(3),'ཀ'.repeat(257)),null);await select(p,1,3);await p.keyboard.insertText('ཀ😀');assert(!(await save(p)).nativeBody);assert.equal(await text(p),'ཀཀ😀ཀ');
});
await test('formatting selected text retains user emphasis and prevents source override',async p=>{
 await setup(p,[...font(2),...fs24,65,66,67,68]);await select(p,1,3);await p.keyboard.press('Control+b');await p.keyboard.type('X');assert(!(await save(p)).nativeBody);assert.equal(await text(p),'AXD');const weight=await p.locator('#pages').evaluate(root=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.data.includes('X'))return getComputedStyle(w.currentNode.parentElement).fontWeight;});assert.equal(weight,'700');
});
await test('whole multi-character source glyphs can be replaced but partial glyph slices fall back',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,33,166,33]);assert.equal(await replacement(p,d,m(2),m(4),'ཀ'),null);await select(p,1,5);await p.keyboard.insertText('ཀ');const s=await save(p);assert(s.nativeBody);oldSurvive(d,s,['n13']);assert.equal(await text(p),'ཀཀཀ');
});
await test('automatic cross-page selection replacement reflows and preserves Tibetan print numbering',async p=>{
 let {doc:d}=await setup(p,[...font(0),...fs24,...Array(108).fill(33),20,19,1,33,27,20,...font(2),69,78,68]);d.types.body.lines=2;d.types.body.right=2;d.number.start=41;await load(p,d);await select(p,40,100,true);assert(await p.evaluate(()=>getSelection().anchorNode.parentElement.closest('.page-editor')!==getSelection().focusNode.parentElement.closest('.page-editor')));await p.keyboard.insertText('ཀ'.repeat(70));const s=await save(p);assert(s.nativeBody);assert.equal((await text(p)).split('ཀ').length-1,119);await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:new URL('range-native.png',out).pathname});await p.pdf({path:new URL('range-native.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await menu(p,'Options','Wrap to Window');await p.setViewportSize({width:390,height:844});await select(p,1,3);await p.keyboard.press('Delete');assert((await save(p)).nativeBody);assert.equal((await text(p)).split('ཀ').length-1,117);await p.screenshot({path:new URL('range-native-mobile.png',out).pathname});
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
