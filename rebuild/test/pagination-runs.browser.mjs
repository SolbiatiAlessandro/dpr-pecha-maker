import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/';
const out=new URL('../test-output/pagination-runs/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Pagination.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);await p.evaluate(()=>document.fonts.ready);}
async function save(p){const [dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await dl.path(),'utf8'));}
async function inspect(p,html){return p.evaluate(html=>{const root=document.createElement('div');root.innerHTML=html;return {text:root.textContent,empty:[...root.querySelectorAll('span,b,strong,i,em,u,s,sub,sup')].filter(n=>!n.childNodes.length).map(n=>n.outerHTML),breaks:root.querySelectorAll('br').length,hard:root.querySelectorAll('[data-hard-break]').length,shad:root.querySelectorAll('[data-hard-shad]').length};},html);}
async function test(name,fn){const c=await browser.newContext({viewport:{width:1100,height:850}}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await p.goto(base);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
async function fixture(p,html){const d=await p.evaluate(async()=>{const d=(await import('./document.js')).newDocument();d.paper.width=3.5;d.types.body.lines=2;d.size=18;d.compact=true;return d;});d.html=html;await load(p,d);return d;}
try{
for(const [name,html]of [
 ['nested styles','<p><b><span style="color: rgb(160, 0, 0);">'+('Alpha beta '.repeat(16))+'</span></b><i>'+('Gamma delta '.repeat(16))+'</i></p>'],
 ['Tibetan and graphemes','<p><span style="font-family: Jomolhari;">'+('བོད་ཡིག་'.repeat(25))+'</span><strong>'+('e\u0301 😀 '.repeat(20))+'</strong></p>'],
 ['soft breaks and hard shad','<p><u>'+('line words '.repeat(12))+'<br>After break</u><span data-hard-shad="true">།</span><s>'+('last words '.repeat(12))+'</s></p><p data-hard-break="true"></p><p>Last page</p>'],
 ['authored empty formatting','<p><span style="color: rgb(0, 0, 255);"></span><b>'+('Keep words '.repeat(25))+'</b><i></i></p>'],
])await test(name+' remain stable across repeated saves and reflow',async p=>{
 const d=await fixture(p,html),expected=await inspect(p,d.html);assert(await p.locator('.page-editor').count()>2);
 const first=await save(p);assert.deepEqual(await inspect(p,first.html),expected);
 for(let i=0;i<3;i++){await load(p,first);assert.deepEqual(await save(p),first);}
 const wide=structuredClone(first);wide.paper.width=5;await load(p,wide);const after=await save(p);assert.deepEqual(await inspect(p,after.html),expected);
 await load(p,after);assert.deepEqual(await save(p),after);
 if(name==='Tibetan and graphemes'){await fs.writeFile(new URL('tibetan.pecha-web',out),JSON.stringify(after,null,2));await p.screenshot({path:new URL('tibetan.png',out).pathname});await p.pdf({path:new URL('tibetan.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});}
});
await test('typing at a styled continuation preserves formatting and undo after reopen',async p=>{
 await fixture(p,'<p><b>'+('Alpha beta '.repeat(24))+'</b></p>');const before=await save(p);await load(p,before);
 await p.locator('.page-editor').nth(1).evaluate(e=>{e.focus();const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.length){getSelection().setBaseAndExtent(w.currentNode,1,w.currentNode,1);break;}});
 await p.keyboard.insertText('INSERT');const after=await save(p);assert(after.html.includes('INSERT'));
 assert(await p.locator('#pages').evaluate(root=>[...root.querySelectorAll('b')].some(e=>e.textContent.includes('INSERT'))));
 await p.keyboard.press('Control+z');assert.deepEqual(await save(p),before);await p.keyboard.press('Control+Shift+z');assert.deepEqual(await save(p),after);
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
