import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/';
const out=new URL('../test-output/legacy-character-palette/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function load(p,html='<p>ABCD</p>'){await p.goto(base);const d=await p.evaluate(async html=>{const d=(await import('./document.js')).newDocument();d.html=html;d.compact=true;d.fontCatalog={families:['Arial','Jomolhari'],sizes:[]};return d;},html);await p.locator('#open-file').setInputFiles({name:'Characters.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>document.querySelector('#open-file').value==='');await p.evaluate(()=>document.fonts.ready);}
async function select(p,a,b=a,cross=false){await p.evaluate(({a,b,cross})=>{const es=[...document.querySelectorAll('.page-editor')],first=es[0].querySelector('p'),last=(cross?es.at(-1):es[0]).querySelector('p');const leaf=n=>{while(n.firstChild)n=n.firstChild;return n;};es[0].focus();getSelection().setBaseAndExtent(leaf(first),a,leaf(last),b);},{a,b,cross});}
async function open(p){await p.keyboard.press('Control+i');await p.locator('#character-select').waitFor({state:'visible'});}
async function glyph(p,code){await p.locator(`#character-select [data-code="${code}"]`).click();}
async function close(p){await p.locator('#character-select [data-close]').click();}
async function save(p){const dl=p.waitForEvent('download');await p.getByRole('button',{name:'Save document',exact:true}).click();return JSON.parse(await fs.readFile(await(await dl).path(),'utf8'));}
async function text(p){return p.locator('#pages .page-editor').evaluateAll(es=>es.map(e=>e.textContent).join(''));}
async function menu(p,top,label){await p.getByRole('button',{name:top,exact:true}).click();await p.getByRole('menuitem',{name:label,exact:true}).click();}
async function test(name,fn){const c=await browser.newContext({viewport:{width:1100,height:820}}),p=await c.newPage();p.setDefaultTimeout(10000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));try{await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
async function legacy(p){await open(p);await p.locator('[name="character-mode"]').selectOption('legacy');}
async function slot(p,b,part='span'){await p.locator(`#character-select [data-code="${b}"] ${part}`).click();}
try{
await test('103 source palettes show all byte slots and disable ambiguous or missing mappings',async p=>{
 await load(p);await select(p,1);await legacy(p);
 assert.equal(await p.locator('[name="character-source"] option').count(),103);
 assert.equal(await p.locator('.character-grid button').count(),224);
 assert(await p.locator('[data-unicode-range]').isHidden());assert(await p.locator('[data-legacy-source]').isVisible());
 for(const b of [127,157,166,255])assert(await p.locator(`[data-code="${b}"]`).isDisabled());
 assert.equal(await p.locator('[data-code="254"] small').textContent(),'254 / 0xFE');
 const failures=await p.evaluate(()=>{const source=document.querySelector('[name="character-source"]'),failures=[];for(const font of LegacyCharacters.fontNames(LEGACY_TABLE)){source.value=font;source.dispatchEvent(new Event('change'));const buttons=[...document.querySelectorAll('.character-grid button')];for(const [i,s] of LegacyCharacters.chart(font,LEGACY_TABLE).entries()){const b=buttons[i];if(Number(b.dataset.code)!==s.byte||b.disabled!==(s.text===null)||b.title!==s.name||b.querySelector('span').textContent!==(s.text===null?'—':s.byte===32?'␣':(s.combining?'◌':'')+s.text))failures.push([font,s.byte]);}}return failures;});assert.deepEqual(failures,[]);
 await p.locator('[name="character-source"]').selectOption('TibetanMachine');await p.screenshot({path:new URL('legacy-palette.png',out).pathname});
});
await test('whole stacks replace selected text and each click is one undo step including nested labels',async p=>{
 await load(p);await select(p,1,3);await legacy(p);await slot(p,63);await slot(p,254,'small');await close(p);assert.equal(await text(p),'AརྐསྐྱD');
 await p.keyboard.press('Control+z');assert.equal(await text(p),'AརྐD');await p.keyboard.press('Control+z');assert.equal(await text(p),'ABCD');await p.keyboard.press('Control+Shift+z');assert.equal(await text(p),'AརྐD');
});
await test('converted text uses chosen web font while preserving emphasis color size and paragraph alignment',async p=>{
 await load(p,'<p style="text-align:center"><b><span style="font-size:24pt;color:#cc0000;font-family:Arial">ABCD</span></b></p>');await select(p,1);await legacy(p);assert.equal(await p.locator('[name="character-font"]').inputValue(),'Jomolhari');await slot(p,63);await close(p);
 const s=await p.locator('.page-editor').evaluate(e=>{const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),result={};while(w.nextNode()){const t=w.currentNode,s=getComputedStyle(t.parentElement);result[t.textContent]={font:s.fontFamily,size:s.fontSize,weight:s.fontWeight,color:s.color,align:s.textAlign};}return result;});assert.deepEqual(s['རྐ'],{font:'Jomolhari',size:'32px',weight:'700',color:'rgb(204, 0, 0)',align:'center'});assert.equal(s.BCD.font,'Arial');
});
await test('combining byte inserts actual vowel into the Tibetan run without dotted-circle helper',async p=>{
 await load(p,'<p style="font-family:Jomolhari">ཀ</p>');await select(p,1);await legacy(p);assert.equal(await p.locator('[data-code="220"] span').textContent(),'◌ི');await slot(p,220);await close(p);assert.equal(await text(p),'ཀི');assert(!(await save(p)).html.includes('◌'));assert(await p.locator('.page-editor p').evaluate(e=>e.firstChild.textContent==='ཀི'));
});
await test('backward cross-page replacement removes selected boundary and undo restores both pages',async p=>{
 await load(p,'<p>ABCD</p><p data-hard-break="true"></p><p>EFGH</p>');await select(p,1,2,true);await p.evaluate(()=>{const s=getSelection(),a=s.anchorNode,ao=s.anchorOffset;s.setBaseAndExtent(s.focusNode,s.focusOffset,a,ao);});await legacy(p);await slot(p,128);await close(p);assert.equal(await text(p),'AསྒྱGH');assert.equal(await p.locator('.page-editor').count(),1);await p.keyboard.press('Control+z');assert.equal(await text(p),'ABCDEFGH');assert.equal(await p.locator('.page-editor').count(),2);
});
await test('hex byte lookup rejects unsupported slots without mutation and keyboard inserts whole stack',async p=>{
 await load(p);await select(p,0);await legacy(p);
 for(const code of ['1F','FF','100','xyz','7F']){await p.locator('[name="character-code"]').fill(code);await p.getByRole('button',{name:'Find character',exact:true}).click();assert.equal(await p.locator('[name="character-code"]').getAttribute('aria-invalid'),'true');assert.equal(await text(p),'ABCD');}
 await p.locator('[name="character-code"]').fill('0xFE');await p.getByRole('button',{name:'Find character',exact:true}).click();assert.equal(await p.evaluate(()=>document.activeElement.dataset.code),'254');assert.match(await p.locator('#character-select output').textContent(),/254 \/ 0xFE: U\+0F66 U\+0F90 U\+0FB1/);await p.keyboard.press('Enter');await p.keyboard.press('Escape');assert.equal(await text(p),'སྐྱABCD');
});
await test('source changes include distinct Sanskrit slots and provisional warning; Unicode mode still works',async p=>{
 await load(p);await select(p,0);await legacy(p);await p.locator('[name="character-source"]').selectOption('TibetanMachineSkt1');assert.equal(await p.locator('[data-code="33"] span').textContent(),'ཀྐ');await slot(p,33);
 const provisional=await p.locator('[name="character-source"] option').evaluateAll(es=>es.find(e=>/^Tibetan(?:Classic|Chogyal)/.test(e.value)).value);await p.locator('[name="character-source"]').selectOption(provisional);assert.match(await p.locator('[data-character-note]').textContent(),/provisional/);assert(await p.locator('#character-select [data-page="1"]').isDisabled());
 await p.locator('[name="character-mode"]').selectOption('unicode');assert(await p.locator('[data-legacy-source]').isHidden());assert(await p.locator('[data-unicode-range]').isVisible());await glyph(p,0xf72);await close(p);assert.equal(await text(p),'ཀྐིABCD');
});
await test('arrow navigation skips disabled slots and Escape leaves selection and history untouched',async p=>{
 await load(p);await select(p,1,3);await legacy(p);await p.locator('[data-code="254"]').focus();await p.keyboard.press('End');assert.equal(await p.evaluate(()=>document.activeElement.dataset.code),'254');await p.keyboard.press('Home');assert.equal(await p.evaluate(()=>document.activeElement.dataset.code),'32');await p.keyboard.press('ArrowRight');assert.equal(await p.evaluate(()=>document.activeElement.dataset.code),'33');await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>getSelection().toString()),'BC');assert(await p.locator('[data-command="undo"]').isDisabled());assert.equal(await text(p),'ABCD');
});
await test('explicit palette insertion retains remaining text in typeover and locked keyboard modes',async p=>{
 await load(p);await select(p,1);await p.keyboard.press('Insert');await p.keyboard.press('Control+k');await legacy(p);await slot(p,63);await close(p);assert.equal(await text(p),'AརྐBCD');
});
await test('save reopen native and RTF round trips plus print preserve the converted Unicode stacks',async p=>{
 await load(p,'<p style="font-family:Jomolhari">བོད་ </p>');await select(p,5);await legacy(p);await slot(p,63);await slot(p,220);await slot(p,32);await slot(p,254);await close(p);const expected='བོད་ རྐི སྐྱ';assert.equal(await text(p),expected);
 const doc=await save(p);await fs.writeFile(new URL('legacy.pecha-web',out),JSON.stringify(doc,null,2));assert(!JSON.stringify(doc).includes('TibetanMachine'));await p.locator('#open-file').setInputFiles({name:'Reopen.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);assert.equal(await text(p),expected);
 const r=await p.evaluate(async d=>{const native=(await import('./native-document-export.js')).writeNativeDocument(d),nativeDoc=(await import('./native-document-import.js')).readNativeDocument(native.bytes).doc;const rtf=(await import('./rtf-export.js')).exportRTF(d).rtf,rtfDoc=(await import('./rtf-import.js')).importRTF(rtf,d).doc;const plain=html=>{const e=document.createElement('div');e.innerHTML=html;return e.textContent;};return{native:plain(nativeDoc.html),rtf:plain(rtfDoc.html),rtfText:rtf};},doc);assert.equal(r.native,expected);assert.equal(r.rtf,expected);await fs.writeFile(new URL('legacy.rtf',out),r.rtfText);
 await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:new URL('legacy-document.png',out).pathname});await p.pdf({path:new URL('legacy-document.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});
});
await test('legacy palette controls and grid fit a 390px viewport',async p=>{
 await p.setViewportSize({width:390,height:844});await load(p);await select(p,1);await legacy(p);assert(await p.locator('#character-select').evaluate(e=>e.scrollWidth<=e.clientWidth&&e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth));assert.equal(await p.locator('.character-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),4);await p.screenshot({path:new URL('legacy-mobile.png',out).pathname});await slot(p,33);await close(p);assert.equal(await text(p),'AཀBCD');
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
