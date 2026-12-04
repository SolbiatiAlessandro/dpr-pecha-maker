import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-clipboard/',import.meta.url);await fs.mkdir(out,{recursive:true});
const fonts=[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}];
const bold=[17,35,1,19,27,17],body=[...font(0),17,33,127,24,0,17,...bold,...bold,180,33,20,19,1,33,27,20,...font(2),69,78,68,13,10,...font(0),33];
function fixtureBytes(stream=body,fs=fonts){let checksum=0,weight=100;for(const b of stream){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}return Buffer.from(native({extension:'pxc',fonts:fs,body:stream}).toString('latin1').replace(`u4 ${stream.length} 0 `,`u4 ${stream.length} ${checksum.toFixed(0)} `),'latin1');}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){if(process.env.CASE&&!name.includes(process.env.CASE))return;if(process.env.BEFORE&&results.length)return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{if(process.env.BEFORE){const old=require('node:child_process').execFileSync('git',['show','804efc4:rebuild/format-codes.js']);await p.route('**/rebuild/format-codes.js',r=>r.fulfill({body:old,contentType:'text/javascript'}));const editorOld=require('node:child_process').execFileSync('git',['show','804efc4:rebuild/editor.js']);await p.route('**/rebuild/editor.js',r=>r.fulfill({body:editorOld,contentType:'text/javascript'}));}await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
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
const type='application/x-pechamaker-inline';
async function clip(p,event,data={}){return p.evaluate(({event,data})=>{const s=getSelection(),e=s.focusNode?.parentElement?.closest('.page-editor')||document.querySelector('.page-editor'),d=new DataTransfer();for(const[k,v]of Object.entries(data))d.setData(k,v);e.dispatchEvent(new ClipboardEvent(event,{bubbles:true,cancelable:true,clipboardData:d}));return Object.fromEntries([...d.types].map(k=>[k,d.getData(k)]));},{event,data});}
async function menuText(p,value){await p.evaluate(value=>{Object.defineProperty(navigator.clipboard,'read',{configurable:true,value:undefined});Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>value});},value);await menu(p,'Edit','Paste');}
async function pendingMenu(p){await p.evaluate(()=>{window.__resolvePaste=null;Object.defineProperty(navigator.clipboard,'read',{configurable:true,value:undefined});Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(r=>window.__resolvePaste=r)});});await menu(p,'Edit','Paste');await p.waitForFunction(()=>!!window.__resolvePaste);}
try{
await test('Cut writes native glyph clipboard data before preserving the surviving source stream',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,20,19,1,33,27,20,180,33]);await select(p,1,4,true);const packet=await clip(p,'cut');const s=await save(p);assert(s.nativeBody);oldSurvive(d,s,['n13','n14']);assert.equal(await text(p),'ཀཀཀ');assert.equal(packet['text/plain'],'ཀཀྐ');assert(packet[type]);assert(JSON.parse(packet[type]).html.includes('data-native-glyphs'));assert.equal((await mark(p)).offset,1);
});
await test('menu Cut on a Western native run preserves records and serializes the selection',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67,68]);await select(p,1,3);await p.evaluate(()=>document.addEventListener('cut',e=>{window.__cutPacket=Object.fromEntries([...e.clipboardData.types].map(k=>[k,e.clipboardData.getData(k)]));},{once:true}));await menu(p,'Edit','Cut');await p.waitForFunction(()=>!!window.__cutPacket);const packet=await p.evaluate(()=>window.__cutPacket),s=await save(p);assert.equal(packet['text/plain'],'BC');assert(s.nativeBody);oldSurvive(d,s,['n13','n14']);assert.equal(await text(p),'AD');await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
});
await test('Copy leaves native body dirty state and undo unchanged',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67,68]);await select(p,1,3);const state=await p.locator('#document-state').textContent(),packet=await clip(p,'copy');assert.equal(packet['text/plain'],'BC');assert(packet['text/html'].includes('BC'));assert.equal(await p.locator('#document-state').textContent(),state);assert.deepEqual((await save(p)).nativeBody,d.nativeBody);assert(await p.locator('[data-command=undo]').isDisabled());
});
await test('Cut undo restores native source and backward selection in one step',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,33,180]);await select(p,1,3,true);await clip(p,'cut');const s=await save(p);assert(s.nativeBody);await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);assert.equal(await p.evaluate(()=>getSelection().toString()),'ཀཀ');assert(await p.evaluate(()=>getSelection().anchorOffset>getSelection().focusOffset));await menu(p,'Edit','Redo');assert.deepEqual((await save(p)).nativeBody,s.nativeBody);
});
await test('plain clipboard paste at a caret preserves aliases and encodes fresh text',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,180]);await caret(p,1);await clip(p,'paste',{'text/plain':'ཀ'});const s=await save(p);assert(s.nativeBody);oldSurvive(d,s);assert.equal(await text(p),'ཀཀཀཀ');assert.deepEqual(s.nativeBody.tokens.slice(-4).map(t=>t.bytes),[[180],[33],[33],[180]]);
});
await test('plain clipboard paste replaces a selected range and native exports retain survivors',async p=>{
 const {doc:d}=await setup(p,[...font(0),...fs24,180,33,33,180]);await select(p,1,3);await clip(p,'paste',{'text/plain':'ཀ'});const s=await save(p);assert(s.nativeBody);oldSurvive(d,s,['n13','n14']);assert.equal(await text(p),'ཀཀཀ');for(const ext of ['pxc','pxp']){const e=await exported(p,s,ext);assert.equal(e.parsed.body.filter(b=>b===180).length,2);}await load(p,s);assert.deepEqual((await save(p)).nativeBody,s.nativeBody);
});
await test('Paste menu preserves eligible native caret and range transactions with one undo',async p=>{
 for(const end of [1,3]){const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67,68]);await select(p,1,end);await menuText(p,'XY');await p.waitForFunction(()=>document.querySelector('#pages').textContent.includes('XY'));const s=await save(p);assert(s.nativeBody);assert.equal(await text(p),end===1?'AXYBCD':'AXYD');await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);}
});
await test('a delayed Paste menu read cannot change a replacement document',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67]);await caret(p,1);await pendingMenu(p);await load(p,{...d,name:'Replacement document',html:'<p>SAFE</p>',nativeBody:undefined});await p.evaluate(()=>window.__resolvePaste('WRONG'));await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('paste again'));assert.equal(await text(p),'SAFE');
});
await test('a delayed Paste menu read cannot overwrite intervening edits in the same document',async p=>{
 await setup(p,[...font(2),...fs24,65,66,67]);await caret(p,1);await pendingMenu(p);await caret(p,1);await p.keyboard.type('Z');await p.evaluate(()=>window.__resolvePaste('WRONG'));await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('paste again'));assert.equal(await text(p),'AZBC');assert((await save(p)).nativeBody);
});
await test('rich markup multiline and unrepresentable paste retain existing fallback behavior',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67]);await caret(p,1);await clip(p,'paste',{'text/html':'<b>X</b>','text/plain':'X'});assert(!(await save(p)).nativeBody);assert.equal(await text(p),'AXBC');await load(p,d);await caret(p,1);await clip(p,'paste',{'text/plain':'X\nY'});assert(!(await save(p)).nativeBody);assert((await text(p)).includes('X'));assert((await text(p)).includes('Y'));await load(p,d);await caret(p,1);await clip(p,'paste',{'text/plain':'😀'});assert(!(await save(p)).nativeBody);assert.equal(await text(p),'A😀BC');
});
await test('collapsed Copy and Cut leave existing clipboard data and document unchanged',async p=>{
 const {doc:d}=await setup(p,[...font(2),...fs24,65,66,67]);await caret(p,1);for(const event of ['copy','cut']){const packet=await clip(p,event,{'text/plain':'sentinel'});assert.equal(packet['text/plain'],'sentinel');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);assert.equal(await text(p),'ABC');}
});
await test('plain combining-mark paste keeps Tibetan shaping and PDF text',async p=>{
 await setup(p,[...font(0),...fs24,33,33]);await caret(p,1);await clip(p,'paste',{'text/plain':'ི'});assert((await save(p)).nativeBody);assert.equal(await text(p),'ཀིཀ');await p.pdf({path:new URL('clipboard-combining.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});
});
await test('Cut across a formatting command copies rich text before retaining suffix formatting',async p=>{
 await setup(p,[...font(2),...fs24,65,66,...bold,67,68,69]);await select(p,1,4);const packet=await clip(p,'cut');assert.equal(packet['text/plain'],'BCD');assert(packet['text/html'].includes('font-weight'));const saved=await save(p);assert(saved.nativeBody);assert(saved.nativeBody.tokens.some(t=>t.bytes[0]===17&&t.bytes[1]===35));assert.equal(await text(p),'AE');
});
await test('cross-page Cut and plain paste preserve Tibetan source print and numbering',async p=>{
 let {doc:d}=await setup(p,[...font(0),...fs24,...Array(108).fill(33),20,19,1,33,27,20,...font(2),69,78,68]);d.types.body.lines=2;d.types.body.right=2;d.number.start=41;await load(p,d);await select(p,40,100,true);const packet=await clip(p,'cut');assert.equal(packet['text/plain'],'ཀ'.repeat(60));assert((await save(p)).nativeBody);await clip(p,'paste',{'text/plain':'ཀ'.repeat(70)});assert((await save(p)).nativeBody);assert.equal((await text(p)).split('ཀ').length-1,119);await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:new URL('clipboard-native.png',out).pathname});await p.pdf({path:new URL('clipboard-native.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await menu(p,'Options','Wrap to Window');await p.setViewportSize({width:390,height:844});await select(p,1,3);await clip(p,'cut');assert((await save(p)).nativeBody);assert.equal((await text(p)).split('ཀ').length-1,117);await p.screenshot({path:new URL('clipboard-native-mobile.png',out).pathname});
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
