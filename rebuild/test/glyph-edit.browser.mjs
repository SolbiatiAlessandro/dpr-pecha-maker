import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),P=require('../../src/pxp'),T=require('../../src/legacy-table'),{native,font}=require('../../test/native-charset-fixture');
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/glyph-edit/',import.meta.url);await fs.mkdir(out,{recursive:true});
const glyphs=[33,180,[19,'TibetanMachine',2,180,27],33,180,32],source={v:1,font:'TibetanMachine',charset:2,glyphs};
const body=[...font(2),17,33,127,24,0,17,80,82,69,32,...font(0),33,180,20,19,0,180,27,20,33,180,32,...font(1),33,33,...font(2),69,78,68];
let checksum=0,weight=100;for(const b of body){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+b);checksum=Math.fround(checksum+Math.imul(b,++weight));weight++;}
const bytes=Buffer.from(native({extension:'pxc',fonts:[{name:'TibetanMachine',charset:2},{name:'TibetanMachineSkt1',charset:0},{name:'Georgia',charset:0}],body}).toString('latin1').replace(`u4 ${body.length} 0 `,`u4 ${body.length} ${checksum.toFixed(0)} `),'latin1');
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[],type='application/x-pechamaker-inline';
async function test(name,fn){if(process.env.BEFORE&&results.length)return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{if(process.env.BEFORE){const old=require('node:child_process').execFileSync('git',['show',(process.env.BASELINE_REF||'a16bb79fed4b031be422e75ab580b3be6751aaed')+':rebuild/editor.js']);await p.route('**/rebuild/editor.js',route=>route.fulfill({body:old,contentType:'text/javascript'}));}await p.goto(base);await p.evaluate(()=>document.fonts.ready);await fn(p,c);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Copied glyphs.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function save(p){const [dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await dl.path(),'utf8'));}
async function setup(p){const d=await p.evaluate(async bytes=>{const d=(await import('./native-content.js')).readNativeContent(Uint8Array.from(bytes),(await import('./document.js')).newDocument()).doc;d.counts.title=d.counts.fancy=0;d.yiGo.enabled=false;d.rinchen.enabled=false;d.types.body.top=.5;d.name='Copied source glyphs';return d;},[...bytes]);await load(p,d);return save(p);}
async function select(p,a,b,backward=false){await p.locator('#pages').evaluate((root,{a,b,backward})=>{const nodes=[];for(const e of root.querySelectorAll('.page-editor')){const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);while(w.nextNode())nodes.push(w.currentNode);}const point=n=>{for(const node of nodes){if(n<=node.length)return[node,n];n-=node.length;}throw Error('Selection outside text');};const first=point(a),last=point(b);first[0].parentElement.closest('.page-editor').focus();getSelection().setBaseAndExtent(...(backward?last:first),...(backward?first:last));},{a,b,backward});}
// Resolve the target at dispatch time; font/layout work can replace editing hosts.
async function clipboard(p,event,data={}){return p.evaluate(({event,data})=>{const e=document.querySelector('.page-editor'),d=new DataTransfer();for(const[k,v]of Object.entries(data))d.setData(k,v);e.dispatchEvent(new ClipboardEvent(event,{bubbles:true,cancelable:true,clipboardData:d}));return Object.fromEntries([...d.types].map(k=>[k,d.getData(k)]));},{event,data});}
async function sources(p,html){return p.evaluate(html=>{const h=document.createElement('div');h.innerHTML=html;return[...h.querySelectorAll('[data-native-glyphs]')].map(n=>({text:n.textContent,source:JSON.parse(n.dataset.nativeGlyphs)}));},html);}
async function pasted(p,d,packet){await load(p,{...d,html:'<p><br></p>',inlineImages:[],imageAssets:[],pageImages:[]});await p.locator('.page-editor').first().click();await clipboard(p,'paste',packet);return save(p);}
async function exported(p,d,ext='pxc'){const bytes=await p.evaluate(async({d,ext})=>{const m=await import('./native-annotation-export.js');return[...(ext==='pxa'?m.writeNativeAnnotations(d):ext==='pxp'?(await import('./native-document-export.js')).writeNativeDocument(d):m.writeNativeContent(d)).bytes];},{d,ext});return P.parse(Uint8Array.from(bytes),T);}
function scan(bytes,a){let active=0;const result=[];for(let i=0;i<bytes.length;i++){const b=bytes[i];if(b===17){if(bytes[i+1]===32)active=bytes[i+2];i+=5;}else if(b===19)i+=5;else if(b===20){result.push([a.fonts[bytes[i+2]],a.fontCharsets[bytes[i+2]],[bytes[i+1],a.fonts[active],a.fontCharsets[active],bytes[i+3],bytes[i+4]]]);i+=5;}else if(b>=32&&P.legacyFontName(a.fonts[active],T)!==null)result.push([a.fonts[active],a.fontCharsets[active],b]);}return result;}
const expected=gs=>gs.map(g=>[source.font,source.charset,g]);
const tail=[['TibetanMachineSkt1',0,33],['TibetanMachineSkt1',0,33]];
const actual=async(p,d)=>{const a=await exported(p,d);return scan(a.body,a);};
const undo=async p=>p.locator('[data-command=undo]').click();
const redo=async p=>{await p.getByRole('button',{name:'Edit',exact:true}).click();await p.getByRole('menuitem',{name:'Redo',exact:true}).click();};
async function onlyRun(p,d,gs){const s={...source,glyphs:gs},text=P.nativeGlyphSource(s,T).text;d=await p.evaluate(({d,s,text})=>{const n=document.createElement('span');n.style.fontFamily='Jomolhari';n.dataset.nativeGlyphs=JSON.stringify(s);n.textContent=text;d.html='<p>'+n.outerHTML+'</p>';d.font='Jomolhari';d.size=18;d.types.body.lineHeight=.5;return d;},{d,s,text});await load(p,d);return save(p);}
try{
await test('selected replacement retains exact prefix and suffix records, with new text encoded independently',async p=>{
 const d=await setup(p);await select(p,5,7,true);await p.keyboard.insertText('ཀ');const after=await save(p);
 assert.deepEqual(await actual(p,after),[...expected([33]),['TibetanMachine',2,33],...expected(glyphs.slice(3)),...tail]);
 assert(after.nativeBody);assert.deepEqual((await sources(p,after.html)).map(x=>x.source.glyphs),[[33,33,...glyphs.slice(3)],[33,33]]);
 await undo(p);assert.equal((await save(p)).html,d.html);await redo(p);assert.equal((await save(p)).html,after.html);
 await load(p,after);assert.equal((await save(p)).html,after.html);const a=await exported(p,after,'pxp');assert.deepEqual(scan(a.body,a),await actual(p,after));
});
for(const action of ['Backspace','Delete','cut'])await test(action+' preserves unselected glyph choices and undo/redo restores the operation',async p=>{
 const d=await setup(p);await select(p,5,7,true);if(action==='cut'){const packet=await clipboard(p,'cut');assert.deepEqual((await sources(p,JSON.parse(packet[type]).html))[0].source.glyphs,glyphs.slice(1,3));}else await p.keyboard.press(action);
 const after=await save(p);assert.deepEqual(await actual(p,after),[...expected([33,...glyphs.slice(3)]),...tail]);await undo(p);assert.equal((await save(p)).html,d.html);await redo(p);assert.equal((await save(p)).html,after.html);
});
await test('identical Unicode replacement must not acquire old alternate byte choices',async p=>{
 const d=await onlyRun(p,await setup(p),[180,180]);await select(p,0,2);await p.keyboard.insertText('ཀཀ');const after=await save(p);assert.deepEqual(await sources(p,after.html),[]);assert.deepEqual(await actual(p,after),[['TibetanMachine',0,33],['TibetanMachine',0,33]]);await undo(p);assert.equal((await save(p)).html,d.html);
});
await test('locked insertion at a whole-glyph caret preserves neighboring records without styling them',async p=>{
 const d=await setup(p);await select(p,5,5);await p.keyboard.press('Control+k');await p.keyboard.insertText('X');const after=await save(p);assert.deepEqual((await sources(p,after.html)).map(x=>x.source.glyphs),[[33],glyphs.slice(1),[33,33]]);assert.deepEqual(await actual(p,after),[...expected(glyphs),...tail]);await undo(p);assert.equal((await save(p)).html,d.html);
});
await test('a cut inside a multi-codepoint source glyph drops only the affected retained fragment',async p=>{
 const d=await setup(p);await select(p,10,11);await p.keyboard.insertText('X');const after=await save(p);assert.deepEqual((await sources(p,after.html)).map(x=>x.source.glyphs),[glyphs]);assert.equal(await p.locator('.page-editor').textContent(),'PRE ཀཀཀཀཀ XྐཀྐEND');await undo(p);assert.equal((await save(p)).html,d.html);
});
await test('rich paste preserves both existing survivors and incoming source records',async p=>{
 const d=await setup(p);await select(p,6,7);const packet=await clipboard(p,'copy');await select(p,5,6);await clipboard(p,'paste',packet);const after=await save(p);assert.deepEqual(await actual(p,after),[...expected([33,glyphs[2],...glyphs.slice(2)]),...tail]);await undo(p);assert.equal((await save(p)).html,d.html);
});
await test('backward automatic cross-page replacement preserves logical source offsets and printed output',async p=>{
 let d=await onlyRun(p,await setup(p),Array.from({length:120},()=>[33,180,32]).flat());d.types.body.lines=2;await load(p,d);d=await save(p);assert(await p.locator('.page-editor').count()>2);await select(p,5,205,true);await p.keyboard.insertText('ཀི');const after=await save(p);const gs=Array.from({length:120},()=>[33,180,32]).flat();assert.deepEqual((await sources(p,after.html)).map(x=>x.source.glyphs),[gs.slice(0,5),gs.slice(205)]);const a=await exported(p,after);const native=scan(a.body,a);assert.deepEqual(native.slice(0,5),expected(gs.slice(0,5)));assert.deepEqual(native.slice(-gs.slice(205).length),expected(gs.slice(205)));await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:new URL('survivors.png',out).pathname});await p.pdf({path:new URL('survivors.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await p.setViewportSize({width:390,height:844});await p.screenshot({path:new URL('survivors-mobile.png',out).pathname});await undo(p);assert.equal((await save(p)).html,d.html);
});
for(const soft of [false,true])await test((soft?'soft line':'paragraph')+' break replacement keeps both selected-run survivors',async p=>{
 const d=await setup(p);await select(p,5,7);await p.keyboard.press(soft?'Shift+Enter':'Enter');const after=await save(p);assert.deepEqual(await actual(p,after),[...expected([33,...glyphs.slice(3)]),...tail]);assert(soft?(after.html.includes('<br>')||after.html.includes('\n')):(after.html.match(/<p/g)||[]).length===2);await undo(p);assert.equal((await save(p)).html,d.html);
});
await test('same-page source selection IME commit/cancel preserves survivors and one undo step',async(p,context)=>{
 const d=await setup(p),cdp=await context.newCDPSession(p);await select(p,5,7,true);await cdp.send('Input.imeSetComposition',{text:'ni',selectionStart:2,selectionEnd:2});await cdp.send('Input.imeSetComposition',{text:'',selectionStart:0,selectionEnd:0});await p.evaluate(()=>new Promise(r=>setTimeout(r,0)));assert.equal((await save(p)).html,d.html);assert(await p.locator('[data-command=undo]').isDisabled());await select(p,5,7,true);await cdp.send('Input.imeSetComposition',{text:'ཀི',selectionStart:2,selectionEnd:2});await cdp.send('Input.insertText',{text:'ཀི'});await p.evaluate(()=>new Promise(r=>setTimeout(r,0)));const after=await save(p);assert.deepEqual((await sources(p,after.html)).map(x=>x.source.glyphs),[[33],glyphs.slice(3),[33,33]]);assert(!after.html.includes('\u200b'));await undo(p);assert.equal((await save(p)).html,d.html);await redo(p);assert.equal((await save(p)).html,after.html);
});
await test('replacement combining mark retains document and PDF text at the survivor boundary',async p=>{
 const d=await onlyRun(p,await setup(p),[180,180,180]);await select(p,1,2);await p.keyboard.insertText('ི');const after=await save(p);assert.equal(await p.locator('.page-editor').textContent(),'ཀིཀ');assert.deepEqual((await sources(p,after.html)).map(x=>x.source.glyphs),[[180]]);await p.pdf({path:new URL('combining-survivor.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await undo(p);assert.equal((await save(p)).html,d.html);
});
await test('selected RTF-origin aliases use the same survivor boundaries',async p=>{
 await setup(p);const rtf="{\\rtf1{\\fonttbl{\\f0\\fcharset2 TibetanMachine;}}\\f0\\fs48 \\'21\\'b4\\'21\\'b4}";await p.locator('#rtf-file').setInputFiles({name:'Aliases.rtf',mimeType:'application/rtf',buffer:Buffer.from(rtf)});await p.waitForFunction(()=>!document.querySelector('#rtf-file').value);const d=await save(p);await select(p,1,3);await p.keyboard.press('Backspace');const after=await save(p);assert.deepEqual(await actual(p,after),expected([33,180]));await undo(p);assert.equal((await save(p)).html,d.html);
});
}finally{await fs.writeFile(new URL(process.env.BEFORE?'before-results.json':'results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
