import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const {native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/';
const out=new URL('../test-output/selected-regular/',import.meta.url);
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
let limited=false;
const menu=async(p,top,label)=>{await p.getByRole('button',{name:top,exact:true}).click();await p.getByRole('menuitem',{name:label,exact:true}).click();};
const close=p=>p.locator('#dialog').getByRole('button',{name:'Cancel',exact:true}).click();
const field=(p,name)=>p.locator('#dialog [name="'+name+'"]');
const fsCmd=n=>[17,33,127,n,0,17];
const fonts=[{name:'Georgia',charset:204},{name:'Arial',charset:0},{name:'TibetanMachine',charset:2}];
async function test(name,fn){
 if(process.env.CASE&&!name.includes(process.env.CASE))return;
 if(limited)throw Error('HTTP429: stopped');
 const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);
 p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()===429){limited=true;errors.push('HTTP429');}});p.on('dialog',d=>d.accept());
 try{if(process.env.BASELINE){const body=require('node:child_process').execFileSync('git',['show',process.env.BASELINE+':rebuild/dialogs.js']);await p.route('**/rebuild/dialogs.js',r=>r.fulfill({body,contentType:'text/javascript'}));}await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}
 catch(e){results.push({name,passed:false,error:e.stack});}
 finally{await c.close();if(base.startsWith('https:')&&!limited)await new Promise(r=>setTimeout(r,2000));}
}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Selection.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function save(p){const[d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
async function setup(p,body=[...font(0),...fsCmd(11),65,198,68]){
 let checksum=0,weight=100;for(const b of body){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}
 const bytes=Buffer.from(native({extension:'pxc',fonts,body}).toString('latin1').replace(`u4 ${body.length} 0 `,`u4 ${body.length} ${checksum.toFixed(0)} `),'latin1');
 const d=await p.evaluate(async bytes=>{const d=(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc;d.counts.title=d.counts.fancy=0;d.yiGo.enabled=false;d.rinchen.enabled=false;d.name='Font selection';return d;},[...bytes]);await load(p,d);return save(p);
}
async function select(p,a,b,backward=false){await p.locator('#pages').evaluate((root,{a,b,backward})=>{const point=at=>{const w=document.createTreeWalker(root.querySelector('.page-editor'),NodeFilter.SHOW_TEXT);while(w.nextNode()){if(at<=w.currentNode.length)return[w.currentNode,at];at-=w.currentNode.length;}throw Error('range');};const x=point(a),y=point(b);x[0].parentElement.closest('.page-editor').focus();getSelection().setBaseAndExtent(...(backward?y:x),...(backward?x:y));},{a,b,backward});}
const flat=d=>d.nativeBody?.tokens.flatMap(t=>t.bytes);
const effect=value=>[17,35,value,127,127,17];
const boldBody=[...font(0),...fsCmd(24),...effect(1),65,66,67,68];
async function weights(p){return p.locator('#pages').evaluate(root=>{const rows=[];for(const editor of root.querySelectorAll('.page-editor')){const w=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);while(w.nextNode())for(const ch of w.currentNode.data)rows.push({ch,weight:getComputedStyle(w.currentNode.parentElement).fontWeight});}return rows;});}
async function regular(p){await field(p,'fontWeight').locator('option[value=normal]').click();}

try{
 for(const backward of [false,true])await test('Regular click clears selected bold '+backward,async p=>{
  const d=await setup(p,boldBody);await select(p,1,3,backward);await menu(p,'Format','Font...');await regular(p);await p.locator('#dialog button[value=ok]').click();const saved=await save(p);assert(saved.nativeBody);assert.notDeepEqual(flat(saved),flat(d));assert.deepEqual((await weights(p)).map(x=>x.weight),['700','400','400','700']);assert.equal(await p.evaluate(()=>getSelection().toString()),'BC');await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);await menu(p,'Edit','Redo');assert.deepEqual((await save(p)).nativeBody,saved.nativeBody);
 });
 await test('keyboard Regular choice removes bold without changing other font properties',async p=>{
  const d=await setup(p,boldBody);await select(p,1,3,true);await menu(p,'Format','Font...');assert.equal(await field(p,'fontWeight').inputValue(),'');await field(p,'fontWeight').focus();await p.keyboard.press('Home');await p.keyboard.press('ArrowDown');assert.equal(await field(p,'fontWeight').inputValue(),'normal');await p.locator('#dialog button[value=ok]').click();const saved=await save(p);assert(saved.nativeBody);assert.deepEqual(saved.nativeBody.fonts,d.nativeBody.fonts);assert.deepEqual((await weights(p)).map(x=>x.weight),['700','400','400','700']);
 });
 await test('Unchanged weight and reverting a draft preserve bold and history',async p=>{
  const d=await setup(p,boldBody);await select(p,1,3);await menu(p,'Format','Font...');assert.equal(await field(p,'fontWeight').inputValue(),'');await p.locator('#dialog button[value=ok]').click();assert.deepEqual((await save(p)).nativeBody,d.nativeBody);await menu(p,'Format','Font...');await regular(p);await field(p,'fontWeight').selectOption('');await p.locator('#apply').click();await close(p);assert.deepEqual((await save(p)).nativeBody,d.nativeBody);assert(await p.locator('#toolbar [data-command=undo]').isDisabled());
 });
 await test('Regular Apply is idempotent and Cancel keeps committed state',async p=>{
  const d=await setup(p,boldBody);await select(p,1,3);await menu(p,'Format','Font...');await regular(p);await p.locator('#apply').click();await p.locator('#apply').click();await field(p,'fontWeight').selectOption('bold');await close(p);const saved=await save(p);assert.deepEqual((await weights(p)).map(x=>x.weight),['700','400','400','700']);await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);assert(await p.locator('#toolbar [data-command=undo]').isDisabled());
 });
 await test('size-only selection choice preserves existing bold',async p=>{
  const d=await setup(p,boldBody);await select(p,1,3);await menu(p,'Format','Font...');await field(p,'fontSize').selectOption('32pt');await p.locator('#dialog button[value=ok]').click();const saved=await save(p);assert(saved.nativeBody);assert.deepEqual((await weights(p)).map(x=>x.weight),['700','700','700','700']);assert.deepEqual(saved.nativeBody.tokens.filter(t=>t.bytes[0]===17&&t.bytes[1]===35),d.nativeBody.tokens.filter(t=>t.bytes[0]===17&&t.bytes[1]===35));
 });
 await test('8 original Regular and empty-choice transactions retain bytes and selected text',async p=>{
  const rows=[];
  for(const chosen of [false,true])for(const reverse of [false,true])for(const eof of [false,true]){
   const source=[17,32,0,127,127,17,...fsCmd(24),...effect(1),65,66,67,...(eof?[]:[68])],d=await setup(p,source);await select(p,1,3,reverse);await menu(p,'Format','Font...');if(chosen)await regular(p);await p.locator('#dialog button[value=ok]').click();const saved=await save(p),expected=[...source.slice(0,19),...(chosen?effect(0):[]),66,67,...(chosen?effect(1):[]),...source.slice(21)];assert.deepEqual(flat(saved),expected);assert.deepEqual(saved.nativeBody.fonts,d.nativeBody.fonts);assert.equal(await p.evaluate(()=>getSelection().toString()),'BC');rows.push({style_text:chosen?'Regular':'',reverse,eof,source,bytes:flat(saved),passed:true});
  }
  await fs.writeFile(new URL('regular-comparison.json',out),JSON.stringify(rows,null,2));
 });
 await test('Regular changes survive web native exports and reopen',async p=>{
  await setup(p,boldBody);await select(p,1,3);await menu(p,'Format','Font...');await regular(p);await p.locator('#dialog button[value=ok]').click();const saved=await save(p);await load(p,saved);assert.deepEqual((await save(p)).nativeBody,saved.nativeBody);
  for(const ext of ['pxc','pxp']){const reloaded=await p.evaluate(async({d,ext})=>{const bytes=ext==='pxc'?(await import('./native-annotation-export.js')).writeNativeContent(d).bytes:(await import('./native-document-export.js')).writeNativeDocument(d).bytes;return ext==='pxc'?(await import('./native-content.js')).readNativeContent(bytes,(await import('./document.js')).newDocument()).doc:(await import('./native-document-import.js')).readNativeDocument(bytes).doc;},{d:saved,ext});await load(p,reloaded);assert.deepEqual((await weights(p)).map(x=>x.weight),['700','400','400','700']);assert((await save(p)).nativeBody);}
 });
 await test('caret and Locked Font retain definite weight choices after selection dialog',async p=>{
  await setup(p,boldBody);await select(p,1,3);await menu(p,'Format','Font...');assert.equal(await field(p,'fontWeight').inputValue(),'');await close(p);await select(p,2,2);await menu(p,'Format','Font...');assert.equal(await field(p,'fontWeight').inputValue(),'bold');assert.equal(await field(p,'fontWeight').locator('option[value=""]').count(),0);await close(p);await menu(p,'Format','Font for Locked Kbd...');assert.equal(await field(p,'fontWeight').inputValue(),'normal');assert.equal(await field(p,'fontWeight').locator('option[value=""]').count(),0);await close(p);
 });
 await test('selected Regular preserves Tibetan pagination print and mobile',async p=>{
  let d=await setup(p,[...font(2),...fsCmd(24),...effect(1),...Array(161).fill(33),...font(1),69,78,68]);d.types.body.lines=2;d.types.body.right=2;d.number.start=41;d.placement={count:2,center:true};await load(p,d);await select(p,1,3,true);await menu(p,'Format','Font...');await regular(p);await p.locator('#dialog button[value=ok]').click();d=await save(p);assert(d.nativeBody);assert.deepEqual((await weights(p)).slice(0,4).map(x=>x.weight),['700','400','400','700']);await fs.writeFile(new URL('printed-document.json',out),JSON.stringify(d,null,2));await menu(p,'Format','Font...');assert.equal(await field(p,'fontWeight').inputValue(),'');await p.screenshot({path:new URL('font-desktop.png',out).pathname});await close(p);
  await p.evaluate(()=>window.print=()=>window.dispatchEvent(new Event('beforeprint')));await p.getByRole('button',{name:'Print or save PDF',exact:true}).click();await p.locator('#print-options [value=print]').click();await p.pdf({path:new URL('font.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  await p.setViewportSize({width:390,height:844});await select(p,1,3,true);await menu(p,'Format','Font...');for(const name of ['fontFamily','fontSize','fontWeight'])assert.equal(await field(p,name).inputValue(),'');assert(await field(p,'fontWeight').evaluate(e=>e.clientWidth>=93));assert(await p.locator('#dialog').evaluate(e=>e.scrollWidth<=e.clientWidth&&e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth));await p.screenshot({path:new URL('font-mobile.png',out).pathname});await close(p);assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
 });
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
