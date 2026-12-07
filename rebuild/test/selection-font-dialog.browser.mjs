import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const {native,font}=require('../../test/native-charset-fixture');
const P=require('../../src/pxp'),T=require('../../src/legacy-table');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/';
const out=new URL('../test-output/selection-font-dialog/',import.meta.url);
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
async function unspecified(p){assert.equal(await field(p,'fontFamily').inputValue(),'');assert.equal(await field(p,'fontSize').inputValue(),'');assert.equal(await field(p,'fontFamily').locator('option:checked').textContent(),'Unchanged');assert.equal(await field(p,'fontSize').locator('option:checked').textContent(),'Unchanged');assert(!(await field(p,'fontSize').textContent()).includes('NaN'));}
const flat=d=>d.nativeBody?.tokens.flatMap(t=>t.bytes);
try{
 for(const backward of [false,true])for(const history of [false,true])await test(`initial selected fields backward=${backward} history=${history}`,async p=>{
  const d=await setup(p);await select(p,1,2,backward);
  if(history){await p.locator('#toolbar [data-command=bold]').click();await save(p);await menu(p,'Edit','Undo');await save(p);await select(p,1,2,backward);}
  await menu(p,'Format','Font...');await unspecified(p);await close(p);assert.equal(await p.evaluate(()=>getSelection().toString()),'Ж');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
 });
 await test('mixed family and size start unspecified and OK changes nothing',async p=>{
  const d=await setup(p,[...font(0),...fsCmd(11),65,198,...font(1),...fsCmd(24),66,67]);await select(p,1,3,true);await menu(p,'Format','Font...');await unspecified(p);await p.locator('#dialog button[value=ok]').click();assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
 });
 await test('reverting family and size to Unchanged does not apply them',async p=>{
  const d=await setup(p);await select(p,1,2);await menu(p,'Format','Font...');await field(p,'fontFamily').selectOption('Arial');await field(p,'fontSize').selectOption('24pt');await field(p,'fontFamily').selectOption('');await field(p,'fontSize').selectOption('');await p.locator('#apply').click();await close(p);assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
 });
 await test('effect-only Apply preserves source family and size then Undo restores it',async p=>{
  const d=await setup(p);await select(p,1,2);await menu(p,'Format','Font...');await unspecified(p);await field(p,'fontWeight').selectOption('bold');await p.locator('#apply').click();await close(p);const s=await save(p);assert(s.nativeBody);assert.deepEqual(s.nativeBody.fonts,d.nativeBody.fonts);assert.deepEqual(s.nativeBody.tokens.filter(t=>t.bytes[0]===17&&[32,33].includes(t.bytes[1])),d.nativeBody.tokens.filter(t=>t.bytes[0]===17&&[32,33].includes(t.bytes[1])));assert(flat(s).length>flat(d).length);await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
 });
 await test('explicit size Apply and repeated Apply preserve family and exports',async p=>{
  const d=await setup(p);await select(p,1,2,true);await menu(p,'Format','Font...');await field(p,'fontSize').selectOption('24pt');await p.locator('#apply').click();await p.locator('#apply').click();await close(p);const s=await save(p);assert(s.nativeBody);assert.deepEqual(s.nativeBody.fonts,d.nativeBody.fonts);assert(s.nativeBody.tokens.some(t=>JSON.stringify(t.bytes)===JSON.stringify(fsCmd(24))));
  for(const ext of ['pxc','pxp']){const bytes=await p.evaluate(async({d,ext})=>[...(ext==='pxc'?(await import('./native-annotation-export.js')).writeNativeContent(d):(await import('./native-document-export.js')).writeNativeDocument(d)).bytes],{d:s,ext});const q=P.parse(Uint8Array.from(bytes),T);const records=(bytes,fonts,charsets)=>{const rows=[];for(let i=0;i<bytes.length;){const n=[17,20].includes(bytes[i])?6:1,row=[...bytes.slice(i,i+n)];if(n===6&&(row[0]===20||row[1]===32))row[2]=[fonts[row[2]],charsets[row[2]]];rows.push(row);i+=n;}return rows;};assert.deepEqual(records([...q.body],q.fonts,q.fontCharsets),records(flat(s),s.nativeBody.fonts.map(f=>f.name),s.nativeBody.fonts.map(f=>f.charset)));}
  await menu(p,'Edit','Undo');assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
 });
 await test('explicit family on Western selection applies without changing size',async p=>{
  const d=await setup(p,[...font(1),...fsCmd(11),65,66,67]);await select(p,1,2);await menu(p,'Format','Font...');await field(p,'fontFamily').selectOption('Georgia');await p.locator('#dialog button[value=ok]').click();const s=await save(p);assert(s.nativeBody);assert(s.nativeBody.tokens.some(t=>t.bytes[0]===17&&t.bytes[1]===32&&s.nativeBody.fonts[t.bytes[2]].name==='Georgia'));assert.deepEqual(s.nativeBody.tokens.filter(t=>t.bytes[0]===17&&t.bytes[1]===33),d.nativeBody.tokens.filter(t=>t.bytes[0]===17&&t.bytes[1]===33));
 });
 await test('caret uses actual face and size before and after selection dialog',async p=>{
  await setup(p);for(let i=0;i<2;i++){await select(p,1,1);await menu(p,'Format','Font...');assert.equal(await field(p,'fontFamily').inputValue(),'Georgia');assert.equal(await field(p,'fontSize').inputValue(),'11pt');assert.equal(await field(p,'fontFamily').locator('option[value=""]').count(),0);await close(p);await select(p,1,2);await menu(p,'Format','Font...');await unspecified(p);await close(p);}
 });
 await test('Locked Font does not inherit Unchanged options from a selection dialog',async p=>{
  await setup(p);await select(p,1,2);await menu(p,'Format','Font...');await unspecified(p);await close(p);await menu(p,'Format','Font for Locked Kbd...');assert.equal(await field(p,'fontSize').inputValue(),'20pt');for(const name of ['fontFamily','fontSize'])assert.equal(await field(p,name).locator('option[value=""]').count(),0);await close(p);
 });
 await test('Tibetan selection dialog preserves pagination print and mobile',async p=>{
  let d=await setup(p,[...font(2),...fsCmd(24),...Array(161).fill(33),...font(1),69,78,68]);d.types.body.lines=2;d.types.body.right=2;d.number.start=41;d.placement={count:2,center:true};await load(p,d);d=await save(p);await select(p,1,3,true);await menu(p,'Format','Font...');await unspecified(p);await p.screenshot({path:new URL('font-desktop.png',out).pathname});await close(p);assert.deepEqual((await save(p)).nativeBody,d.nativeBody);await fs.writeFile(new URL('printed-document.json',out),JSON.stringify(d,null,2));
  await p.evaluate(()=>window.print=()=>window.dispatchEvent(new Event('beforeprint')));await p.getByRole('button',{name:'Print or save PDF',exact:true}).click();await p.locator('#print-options [value=print]').click();await p.pdf({path:new URL('font.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  await p.setViewportSize({width:390,height:844});await select(p,1,3,true);await menu(p,'Format','Font...');await unspecified(p);assert(await p.locator('#dialog').evaluate(e=>e.scrollWidth<=e.clientWidth&&e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth));assert(await field(p,'fontSize').evaluate(e=>e.clientWidth>=98));await p.screenshot({path:new URL('font-mobile.png',out).pathname});await close(p);assert.deepEqual((await save(p)).nativeBody,d.nativeBody);
 });
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
