import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-body-records/',import.meta.url);await fs.mkdir(out,{recursive:true});
const fonts=[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}];
const bold=[17,35,1,19,27,17],body=[...font(0),17,33,127,24,0,17,...bold,...bold,180,33,20,19,1,33,27,20,...font(2),69,78,68,13,10,...font(0),33];
function fixtureBytes(stream=body,fs=fonts){let checksum=0,weight=100;for(const b of stream){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}return Buffer.from(native({extension:'pxc',fonts:fs,body:stream}).toString('latin1').replace(`u4 ${stream.length} 0 `,`u4 ${stream.length} ${checksum.toFixed(0)} `),'latin1');}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){if(process.env.ONLY_SIZE&&!name.startsWith('implicit nondefault'))return;if(process.env.BEFORE&&results.length)return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{if(process.env.BEFORE){const old=require('node:child_process').execFileSync('git',['show','48dafc8:rebuild/native-content.js']);await p.route('**/rebuild/native-content.js',r=>r.fulfill({body:old,contentType:'text/javascript'}));}await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Records.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function save(p){const [d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
async function setup(p,stream=body,fs=fonts){const r=await p.evaluate(async bytes=>{const d=(await import('./document.js')).newDocument(),r=(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),d);r.doc.counts.title=r.doc.counts.fancy=0;r.doc.yiGo.enabled=false;r.doc.rinchen.enabled=false;r.doc.types.body.top=.5;r.doc.types.body.lineHeight=.5;r.doc.name='Retained body records';return r;},[...fixtureBytes(stream,fs)]);await load(p,r.doc);return {...r,doc:await save(p)};}
async function exported(p,d,ext='pxc'){const r=await p.evaluate(async({d,ext})=>{const m=await import('./native-annotation-export.js'),r=ext==='pxp'?(await import('./native-document-export.js')).writeNativeDocument(d):m.writeNativeContent(d);return {bytes:[...r.bytes],warnings:r.warnings};},{d,ext});return {...r,parsed:P.parse(Uint8Array.from(r.bytes),T)};}
function records(p){const result=[];for(let i=0;i<p.body.length;){const n=[17,20].includes(p.body[i])?6:1,b=[...p.body.slice(i,i+n)];if(n===6&&(b[0]===20||b[1]===32))b[2]=[p.fonts[b[2]],p.fontCharsets[b[2]]];result.push(b);i+=n;}return result;}
const expected=records(P.parse(fixtureBytes(),T));
const menu=async(p,top,label)=>{await p.getByRole('button',{name:top,exact:true}).click();await p.getByRole('menuitem',{name:label,exact:true}).click();};
async function normalize(p,d){return p.evaluate(async d=>(await import('./document.js')).loadDocument(d),d);}
try{
await test('redundant same-position records and ST payloads survive web save/reopen and PXC/PXP exports',async p=>{
 let {doc:d}=await setup(p);assert(d.nativeBody);assert.deepEqual(d.nativeBody.tokens.flatMap(t=>t.bytes),body);assert.equal(new Set(d.nativeBody.tokens.map(t=>t.id)).size,d.nativeBody.tokens.length);
 const original=d.nativeBody;await load(p,d);d=await save(p);assert.deepEqual(d.nativeBody,original);
 for(const ext of ['pxc','pxp']){const e=await exported(p,d,ext);assert.deepEqual(records(e.parsed),expected);assert(e.warnings.some(w=>w.includes('original command order')));const reopened=await p.evaluate(async({bytes,ext})=>ext==='pxp'?(await import('./native-document-import.js')).readNativeDocument(Uint8Array.from(bytes)).doc:(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc,{bytes:e.bytes,ext});assert(reopened.nativeBody);assert.deepEqual(records((await exported(p,reopened,ext)).parsed),expected);}
});
await test('implicit initial font becomes one explicit command without accumulating on repeated round trips',async p=>{
 let {doc:d}=await setup(p,[180,33],fonts);assert(d.nativeBody);let e=await exported(p,d);const want=[[17,32,['TibetanMachine',2],127,127,17],[180],[33]];assert.deepEqual(records(e.parsed),want);
 for(let i=0;i<3;i++){d=await p.evaluate(async bytes=>(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc,e.bytes);e=await exported(p,d);assert.deepEqual(records(e.parsed),want);}
});
await test('layout, numbering and annotation changes retain body command identity',async p=>{
 const {doc:d}=await setup(p);d.number.start=41;d.paper.width=10;d.annotations.sets['body.front'].inL.html='NOTE';d.annotations.sets['body.front'].inL.enabled=true;await load(p,d);const after=await save(p);assert.deepEqual(after.nativeBody,d.nativeBody);assert.deepEqual(records((await exported(p,after,'pxp')).parsed),expected);
});
await test('selected text deletion drops stale body provenance; undo restores records and exact export',async p=>{
 const {doc:d}=await setup(p);await p.locator('.page-editor').first().click();await p.keyboard.press('Control+Home');await p.keyboard.press('Shift+ArrowRight');await p.keyboard.press('Backspace');const edited=await save(p);assert(!edited.nativeBody);assert.notDeepEqual(records((await exported(p,edited)).parsed),expected);await menu(p,'Edit','Undo');const restored=await save(p);assert.deepEqual(restored.nativeBody,d.nativeBody);assert.deepEqual(records((await exported(p,restored)).parsed),expected);
});
await test('formatting changes invalidate the original stream and undo restores it',async p=>{
 const {doc:d}=await setup(p);await p.locator('.page-editor').first().click();await p.keyboard.press('Control+Home');await p.keyboard.press('Shift+ArrowRight');await p.getByRole('button',{name:'Italic',exact:true}).click();assert(!(await save(p)).nativeBody);await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
});
await test('forged or mismatched saved metadata cannot restore hidden earlier text',async p=>{
 const {doc:d}=await setup(p);
 const cases=[v=>v.nativeBody.tokens[0].bytes[2]=250,v=>v.nativeBody.tokens[1].bytes[1]=99,v=>v.nativeBody.tokens[1].id=v.nativeBody.tokens[0].id,v=>v.nativeBody.tokens[4].bytes=[180,33],v=>v.nativeBody.fonts[0].name='Georgia;url(x)',v=>v.nativeBody.tokens[4].bytes=[19,127,127,0,0,19],v=>v.html='<p>CHANGED</p>'];
 for(const change of cases){const copy=structuredClone(d);change(copy);const n=await normalize(p,copy);assert(!n.nativeBody);}
 await load(p,{...d,html:'<p>CHANGED</p>'});const saved=await save(p),e=await exported(p,saved);assert(!saved.nativeBody);assert.equal(P.decodeStream(e.parsed.body,e.parsed.fonts,T,0,e.parsed.fontCharsets).ev.filter(e=>e.t==='text').map(e=>e.s).join(''),'CHANGED');
});
await test('unknown body commands and lossy mid-paragraph alignment never gain whole-stream provenance',async p=>{
 let r=await setup(p,[...font(2),65,17,99,127,127,127,17,66]);assert(!r.doc.nativeBody);assert(r.warnings.some(w=>w.includes('command order is not retained')));
 r=await setup(p,[...font(2),65,17,51,127,127,127,17,66]);assert(!r.doc.nativeBody);assert(r.warnings.some(w=>w.includes('mid-paragraph')));
});
await test('single-byte non-Latin source fonts and mixed scripts retain original commands',async p=>{
 const fs=[{name:'Arial',charset:204},fonts[0]],b=[...font(0),207,240,232,226,229,242,...font(1),180];const {doc:d}=await setup(p,b,fs);assert(d.nativeBody);assert.deepEqual(records((await exported(p,d)).parsed),records(P.parse(fixtureBytes(b,fs),T)));assert((await p.locator('.page-editor').textContent()).includes('Привет'));
});
await test('pagination, navigation, numbering and print retain the original stream without print indicators',async p=>{
 const b=[...font(0),17,33,127,24,0,17,...bold,...bold,...Array(108).fill(33),20,19,1,33,27,20,...font(2),69,78,68];let {doc:d}=await setup(p,b);d.types.body.lines=2;d.types.body.right=2;d.number.start=41;await load(p,d);d=await save(p);assert(d.nativeBody);assert(await p.locator('.page-editor').count()>1);const before=d.nativeBody;await menu(p,'Edit','Find Next Format Code');assert.deepEqual((await save(p)).nativeBody,before);assert.deepEqual(records((await exported(p,await save(p))).parsed),records(P.parse(fixtureBytes(b),T)));await p.screenshot({path:new URL('records-desktop.png',out).pathname});await p.pdf({path:new URL('records.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await menu(p,'Options','Wrap to Window');await p.setViewportSize({width:390,height:844});await p.screenshot({path:new URL('records-mobile.png',out).pathname});assert.deepEqual((await save(p)).nativeBody,before);
});
await test('implicit nondefault receiving size falls back to explicit-size export',async p=>{
 const d=await p.evaluate(async bytes=>{const d=(await import('./document.js')).newDocument();d.size=18;return (await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),d).doc;},[...fixtureBytes([...font(2),65,66])]);await load(p,d);const e=await exported(p,await save(p),'pxp');const again=await p.evaluate(async bytes=>(await import('./native-document-import.js')).readNativeDocument(Uint8Array.from(bytes)).doc,e.bytes);if(process.env.ONLY_SIZE)console.log(JSON.stringify({beforeHTML:d.html,afterHTML:again.html,retained:!!d.nativeBody}));assert(again.html.includes('font-size: 18pt'));assert(!d.nativeBody);assert.equal(P.decodeStream(e.parsed.body,e.parsed.fonts,T,0,e.parsed.fontCharsets).ev.filter(e=>e.t==='text').map(e=>e.s).join(''),'AB');
});
await test('replacement native import clears inherited records and imports only its own validated stream',async p=>{
 const {doc:d}=await setup(p);const next=await p.evaluate(async({d,bytes})=>(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),d).doc,{d,bytes:[...fixtureBytes([...font(2),78,69,87])]});assert(next.nativeBody);assert.notDeepEqual(next.nativeBody,d.nativeBody);assert.deepEqual(records((await exported(p,next)).parsed),records(P.parse(fixtureBytes([...font(2),78,69,87]),T)));
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
