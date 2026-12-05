import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/break-pagination/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){if(process.env.CASE&&!name.includes(process.env.CASE))return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack,status:await p.locator('#status').textContent(),dialogs:await p.locator('dialog[open]').allTextContents()});}finally{await c.close();}}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Records.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function save(p){const [d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
async function exported(p,d,ext='pxc'){const r=await p.evaluate(async({d,ext})=>{const m=await import('./native-annotation-export.js'),r=ext==='pxp'?(await import('./native-document-export.js')).writeNativeDocument(d):m.writeNativeContent(d);return {bytes:[...r.bytes],warnings:r.warnings};},{d,ext});return {...r,parsed:P.parse(Uint8Array.from(r.bytes),T)};}
const menu=async(p,top,label)=>{await p.getByRole('button',{name:top,exact:true}).click();await p.getByRole('menuitem',{name:label,exact:true}).click();};

async function text(p){return p.locator('#pages').evaluate(root=>[...root.querySelectorAll('.page-editor')].map(e=>e.textContent).join(''));}
async function caret(p,offset,block=0){await p.locator('#pages').evaluate((root,{offset,block})=>{const groups=[];for(const e of root.querySelectorAll('.page-editor'))for(const n of e.children){if(n.dataset.continuation&&groups.length)groups.at(-1).push(n);else groups.push([n]);}for(const part of groups[block]){const w=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);while(w.nextNode()){if(offset<=w.currentNode.length){part.closest('.page-editor').focus();getSelection().setBaseAndExtent(w.currentNode,offset,w.currentNode,offset);return;}offset-=w.currentNode.length;}}throw Error('caret out of range');},{offset,block});}
const content=d=>{const {fontCatalog,...rest}=d;return rest;};
async function press(p,key){await p.evaluate(()=>{const s=getSelection(),a=s.anchorNode,ao=s.anchorOffset,f=s.focusNode,fo=s.focusOffset;f.parentElement.closest('.page-editor').focus();s.setBaseAndExtent(a,ao,f,fo);});await p.keyboard.press(key);}
const appearance=(p,needle)=>p.locator('#pages .page-editor').evaluateAll((editors,needle)=>{for(const root of editors){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())if(w.currentNode.data.includes(needle)){const n=w.currentNode.parentElement,s=getComputedStyle(n),lines=new Set();for(let e=n;e&&e!==root.parentElement;e=e.parentElement)for(const line of getComputedStyle(e).textDecorationLine.split(/\s+/))if(['underline','line-through','overline'].includes(line))lines.add(line);return {size:Math.round(parseFloat(s.fontSize)*750)/1000,family:s.fontFamily,weight:s.fontWeight,italic:s.fontStyle,color:s.color,decoration:[...lines].sort().join(' ')};}}throw Error('missing text '+needle);},needle);
const firstStyle='font-family:Georgia;font-size:24pt;font-weight:bold;text-decoration:underline;color:#b02030',lastStyle='font-family:Arial;font-size:18pt;font-weight:normal;font-style:italic;color:#2050a0';
async function documentFixture(p,html='<p style="'+firstStyle+'">ABCD</p><p style="'+lastStyle+'">EFGH</p>',lines=6){const d=await p.evaluate(async html=>{const d=(await import('./document.js')).newDocument();d.font='Georgia';d.size=12;d.html=html;d.counts.title=d.counts.fancy=0;d.yiGo.enabled=false;d.rinchen.enabled=false;d.types.body.top=.5;d.types.body.lineHeight=.5;d.types.body.lines=6;d.number.start=41;return d;},html);d.types.body.lines=lines;await load(p,d);return save(p);}
const paras=(p,d)=>p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;return [...h.children].map(p=>p.textContent);},d);
const structure=(p,d)=>p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;h.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));return [...h.children].map(p=>p.textContent);},d);
const state=(p,d)=>p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;return [...h.children].map(p=>({text:p.textContent,hard:!!p.dataset.hardBreak,align:p.style.textAlign||'left'}));},d);
async function atBreak(p,block,index,after){await p.locator('#pages').evaluate((root,{block,index,after})=>{const groups=[];for(const e of root.querySelectorAll('.page-editor'))for(const n of e.children){if(n.dataset.continuation&&groups.length)groups.at(-1).push(n);else groups.push([n]);}const br=groups[block].flatMap(p=>[...p.querySelectorAll('br')])[index];if(!br)throw Error('Missing BR');br.closest('.page-editor').focus();const at=[...br.parentNode.childNodes].indexOf(br)+Number(after);getSelection().setBaseAndExtent(br.parentNode,at,br.parentNode,at);},{block,index,after});}
try{
for(const [name,html,lines,expected]of [
 ['leading break','<p><br>CD</p>',1,2],
 ['two leading breaks','<p><br><br>CD</p>',1,3],
 ['middle break','<p>AB<br>CD</p>',1,2],
 ['consecutive middle breaks','<p>AB<br><br>CD</p>',1,3],
 ['blank breaks only','<p><br><br><br></p>',1,3],
 ['trailing breaks','<p>AB<br><br><br></p>',1,3],
 ['mixed paragraph edges','<p>AB<br></p><p><br>CD</p>',1,3],
 ['two-line leading breaks','<p><br><br>CD</p>',2,2],
])await test(name,async p=>{
 const before=await documentFixture(p,html,lines);
 const metrics=await p.locator('.page-editor').evaluateAll(es=>es.map(e=>({html:e.innerHTML,text:e.textContent,height:e.getBoundingClientRect().height,paragraphs:[...e.children].map(p=>({html:p.innerHTML,height:p.getBoundingClientRect().height,top:p.offsetTop}))})));
 await fs.writeFile(new URL(name.replaceAll(' ','-')+'.json',out),JSON.stringify(metrics,null,2));
 assert.equal(metrics.length,expected);assert(metrics.every(e=>e.paragraphs.every(p=>p.top+p.height<=e.height+.5)),'paragraph overflow');
 assert.equal((await text(p)),html.replace(/<[^>]+>/g,''));
 assert.deepEqual(await structure(p,before),html.replace(/^<p>|<\/p>$/g,'').split('</p><p>').map(s=>s.replaceAll('<br>','\n')));
});

for(const index of [0,1])await test('caret and history on blank continuation '+index,async p=>{
 const before=await documentFixture(p,'<p style="'+firstStyle+'"><br><br>CD</p>',1);
 await atBreak(p,0,index,true);await p.keyboard.insertText('X');const saved=await save(p);
 assert.deepEqual(await structure(p,saved),['\n'.repeat(index+1)+'X'+'\n'.repeat(1-index)+'CD']);
 await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(before));await menu(p,'Edit','Redo');assert.deepEqual(content(await save(p)),content(saved));await load(p,saved);assert.deepEqual(content(await save(p)),content(saved));
});
await test('nested typography survives explicit-break pagination and native export',async p=>{
 const html='<p style="text-align:right"><b style="'+firstStyle+'">AB<br><br></b><i style="'+lastStyle+'">CD</i></p>',before=await documentFixture(p,html,1);
 assert.equal(await p.locator('.page-editor').count(),3);assert.equal((await appearance(p,'C')).italic,'italic');assert.equal((await appearance(p,'A')).size,24);
 for(const ext of ['pxc','pxp']){const r=await exported(p,before,ext),ev=P.decodeStream(r.parsed.body,r.parsed.fonts,T,0,r.parsed.fontCharsets).ev;assert.equal(ev.filter(e=>e.t==='text'||e.t==='hr').map(e=>e.t==='hr'?'\n':e.s).join(''),'AB\n\nCD');}
 await menu(p,'Options','Wrap to Window');assert.equal(await p.locator('.page-editor').count(),1);assert.deepEqual(await structure(p,await save(p)),['AB\n\nCD']);await menu(p,'Pecha','Pecha Mode');assert.equal(await p.locator('.page-editor').count(),3);assert.deepEqual(content(await save(p)),content(before));
});
await test('Tibetan clusters and emoji remain whole next to blank page fragments',async p=>{
 const run='བོད་😀'.repeat(120),before=await documentFixture(p,'<p style="font-family:Jomolhari;font-size:18pt"><br>'+run+'</p>',1);
 const fragments=await p.locator('.page-editor p').allTextContents();assert.equal(fragments.join(''),run);assert.equal(fragments[0],'');
 const boundaries=new Set([0,...[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(run)].map(x=>x.index+x.segment.length)]);let offset=0;for(const f of fragments){offset+=f.length;assert(boundaries.has(offset),'split grapheme');}
 assert.deepEqual(await structure(p,before),['\n'+run]);
});
await test('blank fragments preserve native glyph source bytes',async p=>{
 const {native,font}=require('../../test/native-charset-fixture'),body=[...font(0),180,180,180];let checksum=0,weight=100;for(const b of body){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}const bytes=Buffer.from(native({extension:'pxc',fonts:[{name:'TibetanMachine',charset:2}],body}).toString('latin1').replace(`u4 ${body.length} 0 `,`u4 ${body.length} ${checksum.toFixed(0)} `),'latin1');
 const d=await p.evaluate(async bytes=>{const d=(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc;const h=document.createElement('div');h.innerHTML=d.html;h.firstElementChild.prepend(document.createElement('br'),document.createElement('br'));d.html=h.innerHTML;d.counts.title=d.counts.fancy=0;d.types.body.lines=1;d.types.body.lineHeight=.5;d.yiGo.enabled=false;return d;},[...bytes]);await load(p,d);const saved=await save(p);assert.equal(await text(p),'ཀ'.repeat(3));assert.equal(await p.locator('.page-editor').count(),3);
 for(const ext of ['pxc','pxp']){const r=await exported(p,saved,ext);assert.equal([...r.parsed.body].filter(x=>x===180).length,3);}
});
await test('Tibetan blank-page pagination prints complete text and numbered sheets',async p=>{
 const html='<p style="font-family:Jomolhari;font-size:18pt;color:#b02030"><br>'+'ཀ'.repeat(40)+'<br><br><span style="font-style:italic;color:#2050a0">'+'ཁ'.repeat(40)+'</span><span style="font-family:Georgia">END</span></p>',before=await documentFixture(p,html,1);
 assert.equal(await p.locator('.page-editor').count(),4);assert.deepEqual(await structure(p,before),['\n'+'ཀ'.repeat(40)+'\n\n'+'ཁ'.repeat(40)+'END']);
 const metrics=await p.locator('.page-editor').evaluateAll(es=>es.map(e=>({height:e.getBoundingClientRect().height,parts:[...e.children].map(p=>({height:p.getBoundingClientRect().height,top:p.offsetTop}))})));assert(metrics.every(e=>e.parts.every(p=>p.top+p.height<=e.height+.5)));
 await atBreak(p,0,0,false);await p.waitForFunction(()=>document.querySelector('#font-size').value==='18'&&document.querySelector('#page-status').textContent==='Page 1 of 4');await p.evaluate(()=>{getSelection().removeAllRanges();window.scrollTo(0,0);return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});await p.screenshot({path:new URL('break-pagination-desktop.png',out).pathname});await p.locator('.page-editor').nth(1).scrollIntoViewIfNeeded();await p.screenshot({path:new URL('break-pagination-text.png',out).pathname});await p.locator('.page-editor').nth(3).scrollIntoViewIfNeeded();await p.screenshot({path:new URL('break-pagination-last.png',out).pathname});await p.pdf({path:new URL('break-pagination.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});
 await menu(p,'Options','Wrap to Window');await p.setViewportSize({width:390,height:844});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:new URL('break-pagination-mobile.png',out).pathname});assert.deepEqual(await structure(p,await save(p)),await structure(p,before));
});

for(const after of [false,true])for(const paste of [false,true])await test((paste?'plain paste':'typing')+' on '+(after?'right':'left')+' side of a paginated break',async p=>{
 const before=await documentFixture(p,'<p>AB<br>CD</p>',1);await atBreak(p,0,0,after);
 if(paste)await p.evaluate(()=>{const data=new DataTransfer();data.setData('text/plain','X');getSelection().anchorNode.parentElement.closest('.page-editor').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));});else await p.keyboard.insertText('X');
 assert.deepEqual(await structure(p,await save(p)),[after?'AB\nXCD':'ABX\nCD']);await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(before));
});
for(const cancel of [false,true])await test('blank continuation composition '+(cancel?'cancel':'commit'),async p=>{
 const before=await documentFixture(p,'<p><br><br>CD</p>',1);await atBreak(p,0,0,true);const cdp=await p.context().newCDPSession(p);await cdp.send('Input.imeSetComposition',{text:'བ',selectionStart:1,selectionEnd:1});
 if(cancel){await cdp.send('Input.imeSetComposition',{text:'',selectionStart:0,selectionEnd:0});await p.evaluate(()=>new Promise(r=>setTimeout(r,0)));assert.deepEqual(content(await save(p)),content(before));}
 else{await cdp.send('Input.insertText',{text:'བོད་'});await p.evaluate(()=>new Promise(r=>setTimeout(r,0)));assert.deepEqual(await structure(p,await save(p)),['\nབོད་\nCD']);await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(before));}
 await cdp.detach();
});
for(const key of ['Enter','Shift+Enter'])await test(key+' within a blank continuation retains existing breaks',async p=>{
 const before=await documentFixture(p,'<p><br><br>CD</p>',1);await atBreak(p,0,0,true);await press(p,key);const saved=await save(p);assert.deepEqual(await structure(p,saved),key==='Enter'?['\n','\nCD']:['\n\n\nCD']);await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(before));
});

for(const after of [false,true])await test('rich paste on '+(after?'right':'left')+' side of a paginated break',async p=>{
 const before=await documentFixture(p,'<p>AB<br>CD</p>',1);await atBreak(p,0,0,after);await p.evaluate(()=>{const data=new DataTransfer();data.setData('text/html','<p><b>X</b></p>');getSelection().anchorNode.parentElement.closest('.page-editor').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));});
 assert.deepEqual(await structure(p,await save(p)),[after?'AB\nXCD':'ABX\nCD']);assert.equal((await appearance(p,'X')).weight,'700');await menu(p,'Edit','Undo');assert.deepEqual(content(await save(p)),content(before));
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
