import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-stack-export/',import.meta.url);
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
const samples='ཀྐ ཏྐྭ རྟྭ ༊';
async function menu(p,item){await p.getByRole('button',{name:'File',exact:true}).click();await p.getByRole('menuitem',{name:item,exact:true}).click();}
async function save(p){const [d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Stacks.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function fixture(p){const d=await p.evaluate(async samples=>{const d=(await import('./document.js')).newDocument();d.name='Stacks';d.font='Jomolhari';d.size=18;d.html='<p><b style="color:#a02010">'+samples+'</b> ཀ <span style="font-family:Arial;font-size:12pt">END</span></p>';d.counts.title=0;d.counts.fancy=0;d.annotations.sets['body.front'].inL={enabled:true,html:'ཀྐ',lowerHtml:'ཏྐྭ',size:12,inset:.1};d.folio.rhinoEnabled=true;d.folio.rhinoHtml='རྟྭ';d.yiGo={...d.yiGo,enabled:true,html:'ཀྐ',fancy:false,title:true};return d;},samples);await load(p,d);return save(p);}
const names={pxc:'Export Content to PXC...',pxp:'Export Document to PXP...',pxa:'Export Annotations to PXA...'};
async function exported(p,ext){const [dl]=await Promise.all([p.waitForEvent('download'),menu(p,names[ext])]);const bytes=await fs.readFile(await dl.path());await fs.writeFile(new URL('stacks.'+ext,out),bytes);return bytes;}
function scan(bytes){let active=0;const glyphs=[];for(let i=0;i<bytes.length;i++){
 const b=bytes[i];if(b===17){assert.equal(bytes[i+5],17);if(bytes[i+1]===32){active=bytes[i+2];assert(!(active>0&&active<5),'Sanskrit font must not become active');}i+=5;}
 else if(b===20){assert.equal(bytes[i+1],127);assert.equal(bytes[i+4],127);assert.equal(bytes[i+5],20);assert.equal(active,0);glyphs.push({font:bytes[i+2],byte:bytes[i+3]});i+=5;}
 }return glyphs;}
const text=(bytes,a)=>P.decodeStream(bytes,a.fonts,T,0,a.fontCharsets).ev.filter(e=>e.t==='text').map(e=>e.s).join('');
async function test(name,fn){const c=await browser.newContext({viewport:{width:1100,height:850}}),p=await c.newPage();p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await p.goto(base);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
try{
for(const ext of ['pxc','pxp','pxa'])await test(ext.toUpperCase()+' uses neutral ST records without persistent subfont changes',async p=>{
 const before=await fixture(p),bytes=await exported(p,ext),a=P.parse(bytes,T);
 if(ext!=='pxa'){assert.deepEqual(scan(a.body).map(g=>g.font),[1,2,3,4]);assert.equal(text(a.body,a),samples+' ཀ END');}
 const raw=Object.values(a.nonBody.raw).filter(b=>b.length),st=raw.flatMap(scan);assert(st.some(g=>g.font===1));assert(st.some(g=>g.font===2));assert(st.some(g=>g.font===3));
 assert.deepEqual(await save(p),before);
});
await test('PXP reopening retains styles and subsequent edits, save, undo and print',async p=>{
 await fixture(p);const bytes=await exported(p,'pxp');await p.locator('#open-file').setInputFiles({name:'Stacks.pxp',mimeType:'application/octet-stream',buffer:bytes});await p.waitForFunction(()=>!document.querySelector('#open-file').value);
 assert.equal((await p.locator('.page-editor').allTextContents()).join(''),samples+' ཀ END');
 const styles=await p.locator('.page-editor').first().evaluate(e=>[...e.querySelectorAll('span')].filter(x=>x.textContent.includes('ཀྐ')).map(x=>({weight:getComputedStyle(x).fontWeight,color:getComputedStyle(x).color,size:getComputedStyle(x).fontSize})));assert(styles.some(x=>x.weight==='700'&&x.color==='rgb(160, 32, 16)'&&x.size==='24px'));
 const before=await save(p);await load(p,before);await p.locator('.page-editor').first().click();await p.keyboard.press('Control+End');await p.keyboard.insertText(' added');assert((await p.locator('.page-editor').allTextContents()).join('').endsWith('END added'));await p.locator('[data-command=undo]').click();assert.equal((await p.locator('.page-editor').allTextContents()).join(''),samples+' ཀ END');
 await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:new URL('reopened.png',out).pathname});await p.pdf({path:new URL('reopened.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await p.setViewportSize({width:390,height:844});await p.screenshot({path:new URL('reopened-mobile.png',out).pathname});
});
await test('stack-heavy annotation limit rejects atomically with no partial download',async p=>{
 const d=await fixture(p);d.annotations.sets['body.front'].inL.html='ཀྐ'.repeat(50);await load(p,d);const before=await save(p);let downloads=0;p.on('download',()=>downloads++);await menu(p,names.pxa);assert.match(await p.locator('#status').textContent(),/256-byte limit/);assert.equal(downloads,0);assert.deepEqual(await save(p),before);
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
