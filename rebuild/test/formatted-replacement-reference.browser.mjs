import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/formatted-replacement-reference/',import.meta.url);await fs.mkdir(out,{recursive:true});
const fonts=[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}];
const bold=[17,35,1,19,27,17],body=[...font(0),17,33,127,24,0,17,...bold,...bold,180,33,20,19,1,33,27,20,...font(2),69,78,68,13,10,...font(0),33];
function fixtureBytes(stream=body,fs=fonts){let checksum=0,weight=100;for(const b of stream){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}return Buffer.from(native({extension:'pxc',fonts:fs,body:stream}).toString('latin1').replace(`u4 ${stream.length} 0 `,`u4 ${stream.length} ${checksum.toFixed(0)} `),'latin1');}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){if(process.env.CASE&&!name.includes(process.env.CASE))return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack,status:await p.locator('#status').textContent(),dialogs:await p.locator('dialog[open]').allTextContents()});}finally{await c.close();}}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Records.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function save(p){const [d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
async function setup(p,stream=body,fs=fonts,receivingSize=12){const r=await p.evaluate(async({bytes,receivingSize})=>{const d=(await import('./document.js')).newDocument();d.size=receivingSize;const r=(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),d);r.doc.counts.title=r.doc.counts.fancy=0;r.doc.yiGo.enabled=false;r.doc.rinchen.enabled=false;r.doc.types.body.top=.5;r.doc.types.body.lineHeight=.5;r.doc.name='Retained body records';return r;},{bytes:[...fixtureBytes(stream,fs)],receivingSize});await load(p,r.doc);return {...r,doc:await save(p)};}
async function exported(p,d,ext='pxc'){const r=await p.evaluate(async({d,ext})=>{const m=await import('./native-annotation-export.js'),r=ext==='pxp'?(await import('./native-document-export.js')).writeNativeDocument(d):m.writeNativeContent(d);return {bytes:[...r.bytes],warnings:r.warnings};},{d,ext});return {...r,parsed:P.parse(Uint8Array.from(r.bytes),T)};}
const menu=async(p,top,label)=>{await p.getByRole('button',{name:top,exact:true}).click();await p.getByRole('menuitem',{name:label,exact:true}).click();};

async function text(p){return p.locator('#pages').evaluate(root=>[...root.querySelectorAll('.page-editor')].map(e=>e.textContent).join(''));}
async function caret(p,offset,block=0){await p.locator('#pages').evaluate((root,{offset,block})=>{const groups=[];for(const e of root.querySelectorAll('.page-editor'))for(const n of e.children){if(n.dataset.continuation&&groups.length)groups.at(-1).push(n);else groups.push([n]);}for(const part of groups[block]){const w=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);while(w.nextNode()){if(offset<=w.currentNode.length){part.closest('.page-editor').focus();getSelection().setBaseAndExtent(w.currentNode,offset,w.currentNode,offset);return;}offset-=w.currentNode.length;}}throw Error('caret out of range');},{offset,block});}
async function select(p,a,b,backward=false,ab=0,bb=0){await p.locator('#pages').evaluate((root,{a,b,backward,ab,bb})=>{const groups=[];for(const e of root.querySelectorAll('.page-editor'))for(const n of e.children){if(n.dataset.continuation&&groups.length)groups.at(-1).push(n);else groups.push([n]);}const point=(offset,block)=>{for(const part of groups[block]){const w=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);while(w.nextNode()){if(offset<=w.currentNode.length)return[w.currentNode,offset];offset-=w.currentNode.length;}}throw Error('selection out of range');};const x=point(a,ab),y=point(b,bb);x[0].parentElement.closest('.page-editor').focus();getSelection().setBaseAndExtent(...(backward?y:x),...(backward?x:y));},{a,b,backward,ab,bb});}
const m=(offset,block=0)=>({block,offset,breaks:0});
async function clip(p,event,data={}){return p.evaluate(({event,data})=>{const s=getSelection(),e=s.focusNode?.parentElement?.closest('.page-editor')||document.querySelector('.page-editor'),d=new DataTransfer();for(const[k,v]of Object.entries(data))d.setData(k,v);e.dispatchEvent(new ClipboardEvent(event,{bubbles:true,cancelable:true,clipboardData:d}));return Object.fromEntries([...d.types].map(k=>[k,d.getData(k)]));},{event,data});}
const flat=d=>d.nativeBody?.tokens.flatMap(t=>t.bytes);
const weight=(p,needle)=>p.locator('#pages').evaluate((root,needle)=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.data.includes(needle))return getComputedStyle(w.currentNode.parentElement).fontWeight;},needle);
const content=d=>{const {fontCatalog,...rest}=d;return rest;};
const western=[{name:'Georgia',charset:0}];
const nativeBase=[...font(0),17,33,127,24,0,17,65,66,67,68];
const size=async(p,v)=>{await p.locator('#font-size').fill(String(v));await p.locator('#font-size').press('Enter');};
const fsCmd=v=>[17,33,127,v,0,17];
const styleOf=(p,needle)=>p.locator('#pages').evaluate((root,needle)=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.data.includes(needle)){const s=getComputedStyle(w.currentNode.parentElement);return {size:Math.round(parseFloat(s.fontSize)*750)/1000,weight:s.fontWeight,italic:s.fontStyle,decoration:s.textDecorationLine,color:s.color};}},needle);
const fx=(op,on)=>[17,op,+on,127,127,17];
const chosen=(p)=>p.evaluate(()=>({text:getSelection().toString(),backward:(()=>{const s=getSelection();if(s.anchorNode===s.focusNode)return s.anchorOffset>s.focusOffset;return !!(s.anchorNode.compareDocumentPosition(s.focusNode)&Node.DOCUMENT_POSITION_PRECEDING);})()}));
async function fields(p,values){for(const [name,value]of Object.entries(values)){const input=p.locator('#dialog [name='+name+']');if(name==='color'){await input.fill(value);await input.dispatchEvent('change');}else await input.selectOption(value);}}
async function apply(p,values,action='ok'){await menu(p,'Format','Font...');await fields(p,values);await p.locator(action==='apply'?'#apply':'#dialog button[value=ok]').click();if(action==='apply'){await p.locator('#apply').click();await p.locator('#dialog').getByRole('button',{name:'Cancel',exact:true}).click();}}
const allOn={fontWeight:'bold',fontStyle:'italic',textDecoration:'underline line-through'},allOff={fontWeight:'normal',fontStyle:'normal',textDecoration:'none'};
const assertEffects=(s,values)=>{if('bold'in values)assert.equal(s.weight,values.bold?'700':'400');if('italic'in values)assert.equal(s.italic,values.italic?'italic':'normal');if('underline'in values)assert.equal(s.decoration.includes('underline'),values.underline);if('strike'in values)assert.equal(s.decoration.includes('line-through'),values.strike);};
const fc=(r,g,b)=>[17,34,r,g,b,17],blue='#1234ab',blueCmd=fc(18,52,171),black=fc(0,0,0),all={fontSize:'32pt',...allOn,color:blue};
async function press(p,key){await p.evaluate(()=>{const s=getSelection(),a=s.anchorNode,ao=s.anchorOffset,f=s.focusNode,fo=s.focusOffset;f.parentElement.closest('.page-editor').focus();s.setBaseAndExtent(a,ao,f,fo);});await p.keyboard.press(key);}
const dispatch=(p,key,extra={})=>p.evaluate(({key,extra})=>{const s=getSelection(),host=s.focusNode?.parentElement?.closest('.page-editor')||document.querySelector('.page-editor');return !host.dispatchEvent(new KeyboardEvent('keydown',{key,ctrlKey:true,bubbles:true,cancelable:true,...extra}));},{key,extra});
async function fontKey(p,values,meta=false){assert(await dispatch(p,'t',meta?{ctrlKey:false,metaKey:true}:{}));assert(await p.locator('#dialog').isVisible());await fields(p,values);await p.locator('#dialog button[value=ok]').click();}
try{
for(const mode of ['typing','plain paste'])for(const reverse of [false,true])for(const kind of ['size','effects','compound'])await test(mode+' '+kind+' replacement '+(reverse?'backward':'forward'),async p=>{
 await setup(p,nativeBase,western);await select(p,1,3,reverse);
 const values=kind==='size'?{fontSize:'32pt'}:kind==='effects'?allOn:all;
 await apply(p,values);const formatted=await save(p),selectedStyle=await styleOf(p,'BC'),baseStyle=await styleOf(p,'A');assert(formatted.nativeBody);
 if(mode==='typing')await p.keyboard.insertText('XY');else await clip(p,'paste',{'text/plain':'XY'});
 const replaced=await save(p);assert.equal(!!replaced.nativeBody,mode==='typing');assert.equal(await text(p),'AXYD');assert.deepEqual(await styleOf(p,'XY'),mode==='typing'?baseStyle:selectedStyle);
 await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(formatted));assert.deepEqual(await chosen(p),{text:'BC',backward:reverse});
 await menu(p,'Edit','Redo');assert.deepEqual(content(await save(p)),content(replaced));
 for(const ext of ['pxc','pxp']){const parsed=(await exported(p,replaced,ext)).parsed;assert.equal(P.decodeStream(parsed.body,parsed.fonts,T,0,parsed.fontCharsets).ev.filter(e=>e.t==='text').map(e=>e.s).join(''),'AXYD');}
});

for(const read of ['read','readText'])await test('menu '+read+' single-line paste preserves receiving format',async p=>{
 await setup(p,nativeBase,western);await select(p,1,3,true);await apply(p,all);const before=await save(p),style=await styleOf(p,'BC');
 await p.evaluate(read=>{Object.defineProperty(navigator.clipboard,'read',{configurable:true,value:read==='read'?async()=>[{types:['text/plain'],getType:async()=>new Blob(['XY'],{type:'text/plain'})}]:undefined});Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>'XY'});},read);
 await menu(p,'Edit','Paste');await p.waitForFunction(()=>document.querySelector('#pages').textContent.includes('XY'));assert.equal(await text(p),'AXYD');assert.deepEqual(await styleOf(p,'XY'),style);assert(!(await save(p)).nativeBody);await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(before));
});
await test('single-line paste inserts Unicode and markup characters literally',async p=>{
 await setup(p,nativeBase,western);await select(p,1,3);await apply(p,{fontWeight:'bold'});const before=await save(p);await clip(p,'paste',{'text/plain':'<b>😀 & ཀ</b>'});assert.equal(await text(p),'A<b>😀 & ཀ</b>D');assert.equal(await weight(p,'😀'),'700');assert(!(await save(p)).nativeBody);await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(before));
});
await test('explicit formatting endpoints authorize Normal Western ASCII replacement',async p=>{
 const {doc:d}=await setup(p,nativeBase,western);const result=await p.evaluate(async d=>{const n=await import('./native-body-edit.js'),a={block:0,offset:1,breaks:0},b={block:0,offset:3,breaks:0},f=n.nativeSelectedFormat(d,a,b,{size:'32pt',effects:{bold:true},color:'#1234ab'}),next={...d,html:f.html,nativeBody:f.nativeBody};return {deletion:!!n.nativeTextReplacement(next,a,b,'',f.selectionAffinity),replacements:['X','XY',' '].map(text=>!!n.nativeTextReplacement(next,a,b,text,f.selectionAffinity))};},d);assert.deepEqual(result,{deletion:true,replacements:[true,true,true]});
});

await test('formatted Tibetan typing fallback keeps visible style pagination exports and print',async p=>{
 const stream=[...font(0),...fsCmd(24),...Array(180).fill(180),...font(2),69,78,68],{doc:d}=await setup(p,stream,fonts);d.types.body.lines=2;d.number.start=41;await load(p,d);const baseline=await save(p);
 await select(p,40,100,true);await apply(p,{fontSize:'24pt',fontWeight:'bold',color:'#b02030'});const formatted=await save(p);
 await p.keyboard.insertText('ཀ'.repeat(40));const replaced=await save(p);assert(!replaced.nativeBody);assert.equal(await text(p),'ཀ'.repeat(160)+'END');
 await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(formatted));await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(baseline));await menu(p,'Edit','Redo');await menu(p,'Edit','Redo');assert.deepEqual(content(await save(p)),content(replaced));
 for(const ext of ['pxc','pxp']){const parsed=(await exported(p,replaced,ext)).parsed;assert.equal(P.decodeStream(parsed.body,parsed.fonts,T,0,parsed.fontCharsets).ev.filter(e=>e.t==='text').map(e=>e.s).join(''),'ཀ'.repeat(160)+'END');}
 await caret(p,160);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:new URL('formatted-replacement-desktop.png',out).pathname});await p.pdf({path:new URL('formatted-replacement.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});
 await menu(p,'Options','Wrap to Window');await p.setViewportSize({width:390,height:844});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:new URL('formatted-replacement-mobile.png',out).pathname});
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
