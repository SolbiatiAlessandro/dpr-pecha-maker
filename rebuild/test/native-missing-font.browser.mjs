import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);globalThis.PechaImages=require('../../src/images');globalThis.Folio=require('../../src/folio');
const P=require('../../src/pxp'),E=require('../../src/engine'),T=require('../../src/legacy-table');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/native-missing-font/',import.meta.url);await fs.mkdir(out,{recursive:true});
function fixture(kind){const d=E.defaultDoc();d.text=kind==='active'?'A':'ཀྐ';d.flow=false;d.yigo.enabled=false;d.notes.sets['body.front'].inL={on:true,text:'ཀྐ',rich:false,size:12,inset:.1};for(const type of Object.values(d.types))type.baseline=.4;
 let bytes=Buffer.from((kind==='note'?P.writeAnnotations:P.writeDocument)(d,E,T).bytes);
 if(kind==='note'){const at=bytes.indexOf(Buffer.from([20,127,1,33,127,20]));assert(at>0);bytes[at+2]=200;return bytes;}
 const parsed=P.parse(bytes,T),body=Buffer.from(parsed.body),at=kind==='active'?body.indexOf(Buffer.from([17,32,5])):body.indexOf(Buffer.from([20,127,1,33]));assert(at>=0);body[at+2]=200;
 let sum=0;const f=new Float32Array(1);for(let i=0;i<body.length;i++){f[0]+=100+2*i;f[0]+=body[i];f[0]+=body[i]*(101+2*i);}sum=f[0];
 const prefix=bytes.subarray(0,bytes.length-parsed.body.length).toString('latin1').replace(/^(\.pxp 0\.6 0 u1 u2 u3 u4 \d+ )\d+ /,`$1${sum} `);return Buffer.concat([Buffer.from(prefix,'latin1'),body]);}
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){const p=await browser.newPage({viewport:{width:1100,height:850}});p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await p.close();}}
try{
for(const kind of ['stack','active','note'])await test('classic '+kind+' missing font stays visible and warns',async p=>{
 await p.goto(new URL('../classic/?sample',base).href);await p.waitForFunction(()=>!document.querySelector('#work').hidden);
 const ext=kind==='note'?'pxa':'pxp';await p.locator('#openFile').setInputFiles({name:'Missing.'+ext,mimeType:'application/octet-stream',buffer:fixture(kind)});
 await p.waitForFunction(()=>document.querySelector('#importMessages').textContent.includes('missing font'));assert((await p.locator('#table').textContent()).includes('�'));
 await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));assert((await p.locator('#printRoot').textContent()).includes('�'));
 if(kind==='stack'){await p.screenshot({path:new URL('classic-warning.png',out).pathname,fullPage:true});await p.pdf({path:new URL('classic-warning.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});}
 const [dl]=await Promise.all([p.waitForEvent('download'),p.locator('#saveDoc').click()]);const saved=await fs.readFile(await dl.path());assert(saved.toString().includes('�'));
});
await test('modern native import rejects unresolved font references without changing document',async p=>{
 await p.goto(base);const before=await p.locator('.page-editor').allTextContents();
 for(const kind of ['stack','active','note']){await p.locator('#open-file').setInputFiles({name:'Missing.'+(kind==='note'?'pxa':'pxp'),mimeType:'application/octet-stream',buffer:fixture(kind)});await p.waitForFunction(()=>!document.querySelector('#open-file').value);assert.match(await p.locator('#status').textContent(),/Unresolved native.*font reference/);assert.deepEqual(await p.locator('.page-editor').allTextContents(),before);}
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
