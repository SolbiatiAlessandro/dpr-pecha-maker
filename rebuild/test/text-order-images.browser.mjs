import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/';
const out=new URL('../test-output/text-order-images/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
const menu=async(p,a,b)=>{await p.getByRole('button',{name:a,exact:true}).click();await p.getByRole('menuitem',{name:b,exact:true}).click();};
async function save(p){const dl=p.waitForEvent('download');await p.getByRole('button',{name:'Save document',exact:true}).click();return JSON.parse(await fs.readFile(await(await dl).path(),'utf8'));}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'Order.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>document.querySelector('#open-file').value===''||document.querySelector('#confirm-replace').open);if(await p.locator('#confirm-replace').isVisible())await p.getByRole('button',{name:'Discard changes',exact:true}).click();await p.waitForFunction(()=>document.querySelector('#open-file').value==='');await p.evaluate(()=>document.fonts.ready);}
async function fixture(p){await p.goto(base);const d=await p.evaluate(async()=>{const d=(await import('./document.js')).newDocument();d.compact=true;d.font='Jomolhari';d.size=18;d.number.start=101;d.number.title=true;d.number.firstTitle=true;d.folio.title=true;d.folio.jyon=true;d.folio.size=10;d.placement={count:2,center:true};d.types.title.lines=2;d.types.body.lines=3;for(const t of Object.values(d.types)){t.top=.5;t.outer=.65;}d.volume={labels:true,labelSize:9,orientation:'inward',sections:[{anchor:'alpha',name:'Alpha',start:1,folioStart:3,title:1,fancy:1},{anchor:'beta',name:'Beta',start:2,folioStart:9,title:0,fancy:0},{anchor:'gamma',name:'Gamma',start:3,folioStart:15,title:0,fancy:1}]};const c=document.createElement('canvas');c.width=48;c.height=24;c.getContext('2d').fillRect(0,0,48,24);const blob=await new Promise(r=>c.toBlob(r));const asset=await(await import('./page-images.js')).importPNG(new File([blob],'Synthetic.png',{type:'image/png'}));d.imageAssets=[asset];d.inlineImages=[{id:'beta-image',asset:asset.id,scale:50,above:0,space:.02,ignoreDpi:false,addTibetan:false}];d.html='<p data-hard-break="true" data-section-start="alpha"></p><p data-text-style="heading"><b>ALPHA བོད་</b></p><p data-text-style="main">'+('བོད་ words '.repeat(45))+'</p><p><u>Alpha tail</u></p><p data-hard-break="true" data-section-start="beta"></p><p data-text-style="commentary"><i>BETA བོད་</i></p><p><span data-inline-image="beta-image">\ufffc</span> Beta image</p><p data-hard-break="true" data-section-start="gamma"></p><p data-text-style="heading">GAMMA བོད་</p><p><s>Gamma tail</s></p>';return d;});await load(p,d);return save(p);}
const open=p=>p.getByRole('button',{name:'Texts in volume',exact:true}).click();
const move=(p,i,direction)=>p.locator('#volume-rows fieldset').nth(i).getByRole('button',{name:direction,exact:true}).click();
const apply=async p=>{await p.getByRole('button',{name:'Save volume',exact:true}).click();await p.waitForFunction(()=>!document.querySelector('#volume-texts').open);};
const ids=d=>d.volume.sections.map(s=>s.anchor);
async function chunks(p,d){return p.evaluate(d=>{const h=document.createElement('div');h.innerHTML=d.html;const result={preface:[]};let chunk=result.preface;for(const n of h.children){if(n.dataset.sectionStart)chunk=result[n.dataset.sectionStart]=[];chunk.push(n.outerHTML);}return result;},d);}
async function visibleOrder(p){return p.locator('#pages [data-section-start]').evaluateAll(a=>a.map(x=>x.dataset.sectionStart));}
async function resize(p,size){await p.getByRole('button',{name:'Text styles',exact:true}).click();await p.locator('#text-styles [name=baseSize]').fill(String(size));await p.getByRole('button',{name:'Save styles',exact:true}).click();}
async function test(name,fn){if(process.env.CASE&&!name.includes(process.env.CASE))return;const c=await browser.newContext({viewport:{width:1200,height:900}}),p=await c.newPage();p.setDefaultTimeout(12000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));try{await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
async function withImages(p,preface=false){
 const d=await fixture(p);if(preface){d.html='<p>PREFACE བོད་</p><p data-hard-break="true"></p>'+d.html;await load(p,d);Object.assign(d,await save(p));}
 const count=await p.locator('#pages .paper').count(),sections=d.volume.sections;
 d.pageImages=sections.flatMap((s,i)=>[s.start,(sections[i+1]?.start||count+1)-1].map((page,j)=>({id:s.anchor+'-'+j,asset:d.imageAssets[0].id,page,slot:[0,1,5,6][(i+j)%4],scale:50+i*10,down:.2+j*.2,inward:.1,margin:0,ignoreDpi:false})));
 if(preface)d.pageImages.push({...d.pageImages[0],id:'preface',page:1});d.pageImages.push({...d.pageImages[0],id:'future',page:count+5});
 await load(p,d);return {before:await save(p),count};
}
function expectedImages(before,after,count){return before.pageImages.map(img=>{const source=before.volume.sections.findLast(s=>s.start<=img.page);if(!source||img.page>count)return img;const target=after.volume.sections.find(s=>s.anchor===source.anchor);return {...img,page:target.start+img.page-source.start};});}
try{
await test('outside-column fixed images move to the same local page and preserve text assets and fields',async p=>{
 const {before,count}=await withImages(p,true),body=await chunks(p,before);await open(p);assert(await p.locator('#volume-rows [data-down]').first().isEnabled());await move(p,0,'Move down');await apply(p);
 const after=await save(p);assert.deepEqual(ids(after),['beta','alpha','gamma']);assert.deepEqual(after.pageImages,expectedImages(before,after,count));assert.deepEqual(after.imageAssets,before.imageAssets);assert.deepEqual(await chunks(p,after),body);assert.equal(await p.locator('#pages .paper').count(),count);
 for(const img of after.pageImages.filter(x=>x.page<=count))assert.equal(await p.locator('#pages .paper').nth(img.page-1).locator('[data-image-id="'+img.id+'"]').count(),1);
 await p.screenshot({path:new URL('moved-images.png',out).pathname});await fs.writeFile(new URL('moved.pecha-web',out),JSON.stringify(after,null,2));
});
await test('image moves remain staged cancel safely and undo redo as one document edit',async p=>{
 const {before}=await withImages(p);await open(p);await move(p,2,'Move up');await p.locator('#volume-texts [data-cancel]').click();assert.deepEqual(await save(p),before);
 await open(p);await move(p,2,'Move up');await move(p,1,'Move up');await apply(p);const after=await save(p);await p.keyboard.press('Control+z');assert.deepEqual(await save(p),before);await p.keyboard.press('Control+Shift+z');assert.deepEqual(await save(p),after);
 await load(p,after);assert.deepEqual(await save(p),after);
});
await test('relocated images survive native full export and all odd even print passes',async p=>{
 await withImages(p);await open(p);await move(p,0,'Move down');await apply(p);const d=await save(p);
 const back=await p.evaluate(async d=>{const {writeNativeDocument}=await import('./native-document-export.js'),{readNativeDocument}=await import('./native-document-import.js');return readNativeDocument(writeNativeDocument(d).bytes).doc;},d);
 assert.deepEqual(back.pageImages.map(i=>[i.page,i.slot]),d.pageImages.map(i=>[i.page,i.slot]));
 await p.evaluate(()=>window.print=()=>window.dispatchEvent(new Event('beforeprint')));
 const count=await p.locator('#pages .paper').count();for(const side of ['all','odd','even']){await p.getByRole('button',{name:'Print or save PDF',exact:true}).click();await p.locator('#print-options [name=side][value='+side+']').check();await p.locator('#print-options [value=print]').click();
 const expected=d.pageImages.filter(i=>i.page<=count&&(side==='all'||(side==='odd'?i.page%2===1:i.page%2===0))).map(i=>i.id).sort();assert.deepEqual((await p.locator('#print-pages .page-image').evaluateAll(es=>es.map(e=>e.dataset.imageId))).sort(),expected);
 if(side==='all')await p.pdf({path:new URL('moved-images.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));}
});
await test('active text and image yi-go block image moves with explicit reasons',async p=>{
 for(const mode of ['text','image']){const {before}=await withImages(p);Object.assign(before.yiGo,{enabled:true,mode,html:'༄༅། །',image:{asset:before.imageAssets[0].id,scale:50,above:.13,space:0,ignoreDpi:false,addTibetan:true}});await load(p,before);const saved=await save(p);await open(p);assert(await p.locator('#volume-rows [data-down]').first().isDisabled());assert.match(await p.locator('#text-order-status').textContent(),/yi-go/i);await p.locator('#volume-texts [data-cancel]').click();assert.deepEqual(await save(p),saved);}
});
await test('opening page count changes reject a staged image move without replacing document',async p=>{
 const {before}=await withImages(p);await open(p);await move(p,0,'Move down');await p.locator('#volume-rows [name=title]').first().fill('3');await p.getByRole('button',{name:'Save volume',exact:true}).click();assert(await p.locator('#volume-texts').isVisible());assert.match(await p.locator('#volume-texts .dpr-error').textContent(),/opening page counts/);await p.locator('#volume-texts [data-cancel]').click();assert.deepEqual(await save(p),before);
});
await test('content saves and recovery keep relocated images with their moved texts',async p=>{
 const {before,count}=await withImages(p);await menu(p,'File','Auto Save...');await p.locator('#auto-save-enabled').check();await p.locator('#auto-save button[value=apply]').click();await open(p);await move(p,0,'Move down');await apply(p);await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));await p.reload();await p.locator('#recovery-restore').click();const d=await save(p);assert.deepEqual(d.pageImages,expectedImages(before,d,count));
 const copy=await p.evaluate(async d=>{const {contentFile,applyContentFile}=await import('./content-file.js');return applyContentFile(d,contentFile(d));},d);await load(p,copy);assert.deepEqual((await save(p)).pageImages,d.pageImages);
});
await test('invalid rendered spans reject without mutating source image assignments',async p=>{
 const {before,count}=await withImages(p);const r=await p.evaluate(async({before,count})=>{const {reorderSections}=await import('./text-sections.js'),original=JSON.stringify(before);const bad=[null,0,count-100,1.5,10000].map(n=>{try{reorderSections(before,['beta','alpha','gamma'],n);return false;}catch{return true;}});const copy=structuredClone(before);copy.volume.sections[1].start=copy.volume.sections[0].start;let stale=false;try{reorderSections(copy,['beta','alpha','gamma'],count);}catch{stale=true;}return {bad,stale,unchanged:JSON.stringify(before)===original};},{before,count});assert(r.bad.every(Boolean)&&r.stale&&r.unchanged);
});
await test('mobile image move and unchanged relative placements on repeated moves',async p=>{
 const {before,count}=await withImages(p);await p.setViewportSize({width:390,height:844});await open(p);await move(p,2,'Move up');await p.screenshot({path:new URL('image-order-mobile.png',out).pathname});await apply(p);const one=await save(p);assert.deepEqual(one.pageImages,expectedImages(before,one,count));await open(p);await move(p,1,'Move down');await apply(p);assert.deepEqual(await save(p),before);
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
