import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/selected-family/',import.meta.url);await fs.mkdir(out,{recursive:true});
const fonts=[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}];
const bold=[17,35,1,19,27,17],body=[...font(0),17,33,127,24,0,17,...bold,...bold,180,33,20,19,1,33,27,20,...font(2),69,78,68,13,10,...font(0),33];
function fixtureBytes(stream=body,fs=fonts){let checksum=0,weight=100;for(const b of stream){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}return Buffer.from(native({extension:'pxc',fonts:fs,body:stream}).toString('latin1').replace(`u4 ${stream.length} 0 `,`u4 ${stream.length} ${checksum.toFixed(0)} `),'latin1');}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];let rateLimited=false;
async function test(name,fn){if(rateLimited)throw Error('HTTP 429: stop live checks until a later run');if(process.env.CASE&&!name.includes(process.env.CASE))return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('response',r=>{if(r.status()===429)rateLimited=true;});p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{if(process.env.BEFORE){for(const name of ['native-body-edit.js','format-codes.js','editor.js','app.js']){const old=require('node:child_process').execFileSync('git',['show','20fe594:rebuild/'+name]);await p.route('**/rebuild/'+name,r=>r.fulfill({body:old,contentType:'text/javascript'}));}}await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack,status:await p.locator('#status').textContent({timeout:1000}).catch(()=>null),dialogs:await p.locator('dialog[open]').allTextContents()});}finally{await c.close();if(base.startsWith('https:')&&!rateLimited)await new Promise(r=>setTimeout(r,2000));}}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Records.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function save(p){const [d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
async function setup(p,stream=body,fs=fonts,receivingSize=12){const r=await p.evaluate(async({bytes,receivingSize})=>{const d=(await import('./document.js')).newDocument();d.size=receivingSize;const r=(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),d);r.doc.fontCatalog.families=[...new Set([...r.doc.fontCatalog.families,...r.doc.nativeBody.fonts.map(f=>f.name)])];r.doc.counts.title=r.doc.counts.fancy=0;r.doc.yiGo.enabled=false;r.doc.rinchen.enabled=false;r.doc.types.body.top=.5;r.doc.types.body.lineHeight=.5;r.doc.name='Retained body records';return r;},{bytes:[...fixtureBytes(stream,fs)],receivingSize});await load(p,r.doc);return {...r,doc:await save(p)};}
async function exported(p,d,ext='pxc'){const r=await p.evaluate(async({d,ext})=>{const m=await import('./native-annotation-export.js'),r=ext==='pxp'?(await import('./native-document-export.js')).writeNativeDocument(d):m.writeNativeContent(d);return {bytes:[...r.bytes],warnings:r.warnings};},{d,ext});return {...r,parsed:P.parse(Uint8Array.from(r.bytes),T)};}
function records(p){const result=[];for(let i=0;i<p.body.length;){const n=[17,20].includes(p.body[i])?6:1,b=[...p.body.slice(i,i+n)];if(n===6&&(b[0]===20||b[1]===32))b[2]=[p.fonts[b[2]],p.fontCharsets[b[2]]];result.push(b);i+=n;}return result;}
const menu=async(p,top,label)=>{await p.getByRole('button',{name:top,exact:true}).click();await p.getByRole('menuitem',{name:label,exact:true}).click();};

async function text(p){return p.locator('#pages').evaluate(root=>[...root.querySelectorAll('.page-editor')].map(e=>e.textContent).join(''));}
async function caret(p,offset,block=0){await p.locator('#pages').evaluate((root,{offset,block})=>{const groups=[];for(const e of root.querySelectorAll('.page-editor'))for(const n of e.children){if(n.dataset.continuation&&groups.length)groups.at(-1).push(n);else groups.push([n]);}for(const part of groups[block]){const w=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);while(w.nextNode()){if(offset<=w.currentNode.length){part.closest('.page-editor').focus();getSelection().setBaseAndExtent(w.currentNode,offset,w.currentNode,offset);return;}offset-=w.currentNode.length;}}throw Error('caret out of range');},{offset,block});}
const oldSurvive=(d,s,removed=[])=>assert.deepEqual(s.nativeBody.tokens.filter(t=>d.nativeBody.tokens.some(o=>o.id===t.id)),d.nativeBody.tokens.filter(t=>!removed.includes(t.id)));
async function select(p,a,b,backward=false,ab=0,bb=0){await p.locator('#pages').evaluate((root,{a,b,backward,ab,bb})=>{const groups=[];for(const e of root.querySelectorAll('.page-editor'))for(const n of e.children){if(n.dataset.continuation&&groups.length)groups.at(-1).push(n);else groups.push([n]);}const point=(offset,block)=>{for(const part of groups[block]){const w=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);while(w.nextNode()){if(offset<=w.currentNode.length)return[w.currentNode,offset];offset-=w.currentNode.length;}}throw Error('selection out of range');};const x=point(a,ab),y=point(b,bb);x[0].parentElement.closest('.page-editor').focus();getSelection().setBaseAndExtent(...(backward?y:x),...(backward?x:y));},{a,b,backward,ab,bb});}
const m=(offset,block=0)=>({block,offset,breaks:0});
const flat=d=>d.nativeBody?.tokens.flatMap(t=>t.bytes);
const content=d=>{const {fontCatalog,...rest}=d;return rest;};
const nativeBase=[...font(0),17,33,127,24,0,17,65,66,67,68];
const fsCmd=v=>[17,33,127,v,0,17];
const styleOf=(p,needle)=>p.locator('#pages').evaluate((root,needle)=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.data.includes(needle)){const s=getComputedStyle(w.currentNode.parentElement);return {size:Math.round(parseFloat(s.fontSize)*750)/1000,weight:s.fontWeight,italic:s.fontStyle,decoration:s.textDecorationLine,color:s.color};}},needle);
const fx=(op,on)=>[17,op,+on,127,127,17];
const chosen=(p)=>p.evaluate(()=>({text:getSelection().toString(),backward:(()=>{const s=getSelection();if(s.anchorNode===s.focusNode)return s.anchorOffset>s.focusOffset;return !!(s.anchorNode.compareDocumentPosition(s.focusNode)&Node.DOCUMENT_POSITION_PRECEDING);})()}));
async function fields(p,values){for(const [name,value]of Object.entries(values)){const input=p.locator('#dialog [name='+name+']');if(name==='color'){await input.fill(value);await input.dispatchEvent('change');}else await input.selectOption(value);}}
async function apply(p,values,action='ok'){await menu(p,'Format','Font...');await fields(p,values);await p.locator(action==='apply'?'#apply':'#dialog button[value=ok]').click();if(action==='apply'){await p.locator('#apply').click();await p.locator('#dialog').getByRole('button',{name:'Cancel',exact:true}).click();}}
const allOn={fontWeight:'bold',fontStyle:'italic',textDecoration:'underline line-through'},allOff={fontWeight:'normal',fontStyle:'normal',textDecoration:'none'};
const assertEffects=(s,values)=>{if('bold'in values)assert.equal(s.weight,values.bold?'700':'400');if('italic'in values)assert.equal(s.italic,values.italic?'italic':'normal');if('underline'in values)assert.equal(s.decoration.includes('underline'),values.underline);if('strike'in values)assert.equal(s.decoration.includes('line-through'),values.strike);};
const fc=(r,g,b)=>[17,34,r,g,b,17],blue='#1234ab',blueCmd=fc(18,52,171),black=fc(0,0,0),all={fontSize:'32pt',...allOn,color:blue};
const model=(p,d,values)=>p.evaluate(async({d,values})=>(await import('./native-body-edit.js')).nativeSelectedFormat(d,{block:0,offset:1,breaks:0},{block:0,offset:3,breaks:0},values),{d,values});
const westernFonts=[{name:'Georgia',charset:0},{name:'Arial',charset:0},{name:'Courier New',charset:0}];
const familyFixtures=JSON.parse(await fs.readFile(new URL('./selected-family-fixtures.json',import.meta.url),'utf8')).cases;
const familyOf=(p,needle)=>p.locator('#pages').evaluate((root,needle)=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.data.includes(needle))return getComputedStyle(w.currentNode.parentElement).fontFamily;},needle);
const fn=id=>[17,32,id,127,127,17];
const toolbarFamily=(p,name)=>p.locator('#font-family').selectOption(name);
try{
await test('16 bounded original selected-family byte fixtures',async p=>{
 for(const fixture of familyFixtures){
  const stream=fixture.source; // Source offsets below count complete records.
  const chars=limit=>{let n=0;for(let i=0;i<limit;){if(stream[i]===17)i+=6;else {n++;i++;}}return n;};
  const d=await p.evaluate(async bytes=>{const d=(await import('./document.js')).newDocument();return (await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),d).doc;},[...fixtureBytes(stream,westernFonts)]);
  const a=m(chars(fixture.start)),b=m(chars(fixture.end));
  const next=await p.evaluate(async({d,a,b,family})=>(await import('./native-body-edit.js')).nativeSelectedFormat(d,a,b,{family}),{d,a:fixture.reverse?b:a,b:fixture.reverse?a:b,family:westernFonts[fixture.font].name});
  assert(next,'fixture '+fixture.case);assert.deepEqual(flat(next),fixture.bytes,'fixture '+fixture.case);
 }
});
for(const via of ['toolbar','ok','apply'])for(const reverse of [false,true])await test(via+' family retains records and direction '+reverse,async p=>{
 const d=(await setup(p,nativeBase,westernFonts)).doc;await select(p,1,3,reverse);
 if(via==='toolbar')await toolbarFamily(p,'Arial');else await apply(p,{fontFamily:'Arial'},via);
 const s=await save(p);assert(s.nativeBody);assert.deepEqual(flat(s),[...nativeBase.slice(0,13),...fn(1),66,67,...fn(0),68]);oldSurvive(d,s);
 assert.match(await familyOf(p,'BC'),/Arial/);assert.match(await familyOf(p,'A'),/Georgia/);assert.match(await familyOf(p,'D'),/Georgia/);assert.deepEqual(await chosen(p),{text:'BC',backward:reverse});
 for(const ext of ['pxc','pxp'])assert.deepEqual(records((await exported(p,s,ext)).parsed),records(P.parse(fixtureBytes(flat(s),westernFonts),T)));
 await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(d));await menu(p,'Edit','Redo');assert.deepEqual(content(await save(p)),content(s));
});
await test('same family follows original FN bracket and retains source',async p=>{await setup(p,nativeBase,westernFonts);await select(p,1,3);await toolbarFamily(p,'Georgia');assert.deepEqual(flat(await save(p)),[...nativeBase.slice(0,13),...fn(0),66,67,...fn(0),68]);});
await test('compound family size effects color retain nested records',async p=>{
 await setup(p,nativeBase,westernFonts);await select(p,1,3,true);await apply(p,{fontFamily:'Arial',...all});const d=await save(p);assert(d.nativeBody);
 assert.deepEqual(flat(d),[...nativeBase.slice(0,13),...fn(1),...fsCmd(32),...fx(35,1),...fx(36,1),...fx(37,1),...fx(38,1),...blueCmd,66,67,...black,...fx(38,0),...fx(37,0),...fx(36,0),...fx(35,0),...fsCmd(24),...fn(0),68]);
 assert.match(await familyOf(p,'BC'),/Arial/);assert.equal((await styleOf(p,'BC')).size,32);assertEffects(await styleOf(p,'BC'),{bold:true,italic:true,underline:true,strike:true});assert.equal((await styleOf(p,'D')).size,24);
});
await test('repeated family after Undo Redo uses validated endpoints',async p=>{await setup(p,nativeBase,westernFonts);await select(p,1,3);await toolbarFamily(p,'Arial');await menu(p,'Edit','Undo');await menu(p,'Edit','Redo');await toolbarFamily(p,'Courier New');const d=await save(p);assert(d.nativeBody);assert.deepEqual(flat(d),[...nativeBase.slice(0,13),...fn(1),...fn(2),66,67,...fn(1),...fn(0),68]);assert.match(await familyOf(p,'BC'),/Courier New/);assert.match(await familyOf(p,'D'),/Georgia/);});
await test('unsupported family contracts return no partial native transaction',async p=>{
 const cases=[['missing',westernFonts,nativeBase,'Verdana'],['duplicate',[...westernFonts,{name:'Arial',charset:0}],nativeBase,'Arial'],['target charset',[westernFonts[0],{name:'Arial',charset:2}],nativeBase,'Arial'],['source legacy',[{name:'TibetanMachine',charset:2},westernFonts[1]],nativeBase,'Arial'],['undefined Western byte',westernFonts,[...nativeBase.slice(0,14),129,68],'Arial'],['implicit font',westernFonts,[65,66,67,68],'Arial'],['embedded return',westernFonts,[...nativeBase.slice(0,14),13,10,67,68],'Arial']];
 for(const [name,fonts,stream,family]of cases){const d=await p.evaluate(async bytes=>(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc,[...fixtureBytes(stream,fonts)]);const result=await model(p,d,{family,size:'32pt'});assert.equal(result,null,name);}
});
await test('unknown family keeps visual edit and Undo fallback',async p=>{const d=(await setup(p,nativeBase,westernFonts)).doc;await select(p,1,3);await apply(p,{fontFamily:'Times New Roman'});const s=await save(p);assert(!s.nativeBody);assert.match(await familyOf(p,'BC'),/Times New Roman/);assert.equal(await text(p),'ABCD');await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(d));});
await test('family preserves Tibetan pagination native exports PDF and mobile',async p=>{
 const stream=[...font(0),...fsCmd(24),...Array(80).fill(180),13,...font(1),...fsCmd(24),65,66,67,68,13,...font(0),...Array(80).fill(180),...font(1),69,78,68];
 const mixed=[{name:'TibetanMachine',charset:2},{name:'Georgia',charset:0},{name:'Arial',charset:0}];
 let d=(await setup(p,stream,mixed)).doc;d.types.body.lines=2;d.number.start=41;await load(p,d);await select(p,1,3,false,1,1);await apply(p,{fontFamily:'Arial'});d=await save(p);assert(d.nativeBody);assert.match(await familyOf(p,'BC'),/Arial/);
 for(const ext of ['pxc','pxp'])assert.deepEqual(records((await exported(p,d,ext)).parsed),records(P.parse(fixtureBytes(flat(d),mixed),T)));
 assert.equal((await text(p)).match(/ཀ/g)?.length,160);assert.equal(await p.locator('.paper').count(),3);await p.evaluate(()=>{getSelection().removeAllRanges();document.querySelector('.paper[data-page="2"]').scrollIntoView({block:'start'});return document.fonts.ready;});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await p.screenshot({path:new URL('family-desktop.png',out).pathname});await p.pdf({path:new URL('family.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await menu(p,'Options','Wrap to Window');await p.setViewportSize({width:390,height:844});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:new URL('family-mobile.png',out).pathname});
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
