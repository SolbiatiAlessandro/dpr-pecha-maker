import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const base=process.env.BASE_URL||'http://127.0.0.1:61845/rebuild/',out=new URL('../test-output/bmp-import/',import.meta.url);await fs.mkdir(out,{recursive:true});
import {bmp,palette} from './bmp-fixture.mjs';
const fixture=bmp({bits:16,width:96,height:48,x:6000,y:3000});
const rgb555Palette=palette.map(c=>c.map(v=>Math.round(Math.round(v*31/255)*255/31)));
const browser=await chromium.launch({channel:'chrome',headless:true}),results=[],errors=[];
async function test(name,fn){const c=await browser.newContext({viewport:{width:1100,height:850}}),p=await c.newPage();p.setDefaultTimeout(10000);p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());try{await p.goto(base);await fn(p);results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.stack});}finally{await c.close();}}
async function convert(p,bytes){return p.evaluate(async bytes=>{try{return{asset:await(await import('./page-images.js')).importImage(new File([Uint8Array.from(bytes)],'Image.bmp',{type:'image/bmp'}))};}catch(e){return{error:e.message};}},[...bytes]);}
async function pixels(p,asset){return p.evaluate(async data=>{const im=await createImageBitmap(await(await fetch(data)).blob()),c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);im.close();return [[0,0],[c.width-1,0],[0,c.height-1],[c.width-1,c.height-1]].map(([x,y])=>[...g.getImageData(x,y,1,1).data]);},asset.data);}
async function menu(p,a,b){await p.getByRole('button',{name:a,exact:true}).click();await p.getByRole('menuitem',{name:b,exact:true}).click();}
async function save(p){const [dl]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Save document',exact:true}).click()]);return JSON.parse(await fs.readFile(await dl.path(),'utf8'));}
async function load(p,d){await p.locator('#open-file').setInputFiles({name:'BMP.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await p.waitForFunction(()=>!document.querySelector('#open-file').value);}
async function end(p){await p.locator('.page-editor').first().evaluate(e=>{e.focus();const r=document.createRange();r.selectNodeContents(e);r.collapse(false);getSelection().removeAllRanges();getSelection().addRange(r);});}
async function insert(p,kind){await end(p);const[ch]=await Promise.all([p.waitForEvent('filechooser'),menu(p,kind==='inline'?'Insert':'Pecha',kind==='inline'?'In-line Image...':'Insert Pecha-page Image...')]);await ch.setFiles({name:'Synthetic.bmp',mimeType:'image/bmp',buffer:fixture});await p.locator('#'+kind+'-image-dialog').waitFor({state:'visible'});}
const ok=(p,k)=>p.locator('#'+k+'-image-dialog button[value="ok"]').click();
try{
await test('all six bit depths and both row directions preserve palette colors opaque pixels and odd-width padding',async p=>{
 for(const bits of [1,4,8,16,24,32])for(const topDown of [false,true]){
  const r=await convert(p,bmp({bits,topDown}));assert(!r.error,r.error);assert.equal(r.asset.width,17);assert.equal(r.asset.height,9);
  assert.deepEqual(await pixels(p,r.asset),(bits===1?[palette[0],palette[1],palette[0],palette[1]]:bits===16?rgb555Palette:palette).map(c=>[...c,255]));
  const name=`pixels-${bits}-${topDown?'top':'bottom'}`;await fs.writeFile(new URL(name+'.bmp',out),bmp({bits,topDown}));await fs.writeFile(new URL(name+'.png',out),Buffer.from(r.asset.data.split(',')[1],'base64'));
 }
});
await test('all 65536 RGB555 words match independent browser decoding in both row directions',async p=>{
 for(const topDown of [false,true]){
  const b=bmp({bits:16,width:257,height:256,topDown});const stride=Math.ceil(257*16/32)*4;
  for(let y=0;y<256;y++)for(let x=0;x<257;x++)b.writeUInt16LE((y*256+x)%65536,54+(topDown?y:255-y)*stride+2*x);
  const result=await p.evaluate(async raw=>{const b=Uint8Array.from(raw),decoded=(await import('./bmp-image.js')).decodeBMP(b),im=await createImageBitmap(new Blob([b],{type:'image/bmp'})),c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);im.close();const expected=g.getImageData(0,0,c.width,c.height).data;let mismatches=0;for(let i=0;i<expected.length;i++)if(expected[i]!==decoded.rgba[i])mismatches++;return{mismatches,width:decoded.width,height:decoded.height};},[...b]);
  assert.deepEqual(result,{mismatches:0,width:257,height:256});await fs.writeFile(new URL('rgb555-'+(topDown?'top':'bottom')+'.bmp',out),b);
 }
});
await test('full default palettes and reduced color tables produce identical PNGs',async p=>{
 for(const bits of [1,4,8]){const a=await convert(p,bmp({bits})),b=await convert(p,bmp({bits,fullPalette:true}));assert(!b.error,b.error);assert.equal(a.asset.data,b.asset.data);}
});
await test('asymmetric density is encoded in PNG and zero axes independently use 96 DPI',async p=>{
 for(const [x,y] of [[6000,3000],[0,3000],[6000,0],[0,0]]){const r=await convert(p,bmp({x,y}));assert(!r.error,r.error);assert(Math.abs(r.asset.dpiX-(x?x*.0254:96))<.02);assert(Math.abs(r.asset.dpiY-(y?y*.0254:96))<.02);}
});
await test('signature wins over filename and MIME and typed-array offsets are honored',async p=>{
 const r=await p.evaluate(async b=>{const bytes=Uint8Array.from([7,8,...b,9]);const m=await import('./bmp-image.js');const decoded=m.decodeBMP(bytes.subarray(2,-1));const asset=await(await import('./page-images.js')).importImage(new File([Uint8Array.from(b)],'renamed.data',{type:'application/octet-stream'}));return{width:decoded.width,first:[...decoded.rgba.subarray(0,4)],asset};},[...bmp()]);assert.equal(r.width,17);assert.deepEqual(r.first,[...palette[0],255]);assert.deepEqual((await pixels(p,r.asset))[0],r.first);
});
await test('file length offsets row sizes planes reserved fields and truncated palettes reject',async p=>{
 const original=bmp({bits:8});const bad=[];
 for(const [at,value,size] of [[2,0,4],[6,1,4],[10,54,4],[26,2,2],[34,1,4],[46,257,4]]){const b=Buffer.from(original);size===2?b.writeUInt16LE(value,at):b.writeUInt32LE(value,at);bad.push(b);}
 bad.push(original.subarray(0,20),original.subarray(0,-1),Buffer.concat([original,Buffer.from([0])]));
 const noPalette=Buffer.from(original);noPalette.writeUInt32LE(3,46);bad.push(noPalette);
 for(const b of bad)assert.match((await convert(p,b)).error,/incomplete or invalid/);
});
await test('unsupported headers compression bitfields and unsupported depths reject explicitly',async p=>{
 for(const size of [12,52,56,108,124]){const b=bmp();b.writeUInt32LE(size,14);assert.match((await convert(p,b)).error,/40-byte/);}
 for(const compression of [1,2,3,4,5,6]){const b=bmp();b.writeUInt32LE(compression,30);assert.match((await convert(p,b)).error,/Compressed and bitfield/);}
 const b=bmp();b.writeUInt16LE(2,28);assert.match((await convert(p,b)).error,/1, 4, 8, 16, 24 and 32/);
});
await test('invalid density dimensions and upload size reject before document mutation',async p=>{
 for(const [at,value] of [[18,-1],[18,20000],[22,0],[22,-2147483648]]){const b=bmp();b.writeInt32LE(value,at);assert.match((await convert(p,b)).error,/dimensions/);}
 for(const x of [-1,1,100000])assert.match((await convert(p,bmp({x}))).error,/density/);
 const r=await p.evaluate(async()=>{try{await(await import('./page-images.js')).importImage(new File([new Uint8Array(9000001)],'Large.bmp'));}catch(e){return e.message;}});assert.match(r,/9 MB/);
});
await test('zero stored image size is valid and padding bytes never become pixels',async p=>{
 const b=bmp({bits:24}),offset=b.readUInt32LE(10),stride=Math.ceil(17*24/32)*4;b.writeUInt32LE(0,34);for(let y=0;y<9;y++)b[offset+y*stride+51]=255;
 const r=await convert(p,b);assert(!r.error,r.error);assert.deepEqual(await pixels(p,r.asset),palette.map(c=>[...c,255]));
});
await test('oversized or failed PNG conversion rejects cleanly',async p=>{
 for(const fail of [false,true]){const r=await p.evaluate(async({b,fail})=>{const original=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(fn){fn(fail?null:new Blob([new Uint8Array(9000001)]));};try{await(await import('./bmp-image.js')).bmpPNG(Uint8Array.from(b));}catch(e){return e.message;}finally{HTMLCanvasElement.prototype.toBlob=original;}},{b:[...bmp()],fail});assert.match(r,/Converted PNG/);}
});
for(const kind of ['inline','page'])await test(`${kind} BMP input cancels then saves reopens exports PNG and undoes`,async p=>{
 const before=await save(p);await insert(p,kind);await p.locator('#'+kind+'-image-dialog button[value="cancel"]').click();assert.deepEqual(await save(p),before);await insert(p,kind);await ok(p,kind);const d=await save(p);assert.equal(d.imageAssets.length,1);assert.deepEqual(await pixels(p,d.imageAssets[0]),rgb555Palette.map(c=>[...c,255]));await p.keyboard.press('Control+z');assert.equal((await save(p)).imageAssets.length,0);await load(p,d);assert.deepEqual(await save(p),d);
 await p.locator(kind==='inline'?'#pages [data-inline-image] img':'#pages .page-image').first().click({button:'right'});const[dl]=await Promise.all([p.waitForEvent('download'),p.locator('#'+kind+'-image-export').click()]);const bytes=await fs.readFile(await dl.path());assert.equal(bytes.subarray(1,4).toString(),'PNG');await fs.writeFile(new URL(kind+'-export.png',out),bytes);
});
await test('yi-go BMP remains a draft until accepted and shares converted pixels with inline input',async p=>{
 await insert(p,'inline');await ok(p,'inline');const before=await save(p);
 for(const apply of [false,true]){await p.keyboard.press('Control+y');await p.locator('#yi-go-dialog [name="enabled"]').check();const[ch]=await Promise.all([p.waitForEvent('filechooser'),p.locator('#yi-go-dialog [name="mode"][value="image"]').check()]);await ch.setFiles({name:'Synthetic.bmp',mimeType:'image/bmp',buffer:fixture});await p.locator('#yi-go-image-dialog button[value="ok"]').click();await p.locator('#yi-go-dialog button[value="'+(apply?'ok':'cancel')+'"]').click();const d=await save(p);if(!apply)assert.deepEqual(d,before);else{assert.equal(d.yiGo.mode,'image');assert.equal(d.imageAssets.length,1);assert.equal(d.yiGo.image.asset,d.inlineImages[0].asset);}}
});
await test('BMP clipboard MIME aliases use inline adjustments and invalid files preserve the document',async p=>{
 for(const type of ['image/bmp','image/x-ms-bmp']){await end(p);await p.locator('.page-editor').first().evaluate((e,{b,type})=>{const t=new DataTransfer();t.items.add(new File([Uint8Array.from(b)],'Pasted.bmp',{type}));e.dispatchEvent(new ClipboardEvent('paste',{clipboardData:t,bubbles:true,cancelable:true}));},{b:[...fixture],type});await ok(p,'inline');}
 const before=await save(p);assert.equal(before.inlineImages.length,2);assert.equal(before.imageAssets.length,1);await p.locator('#inline-image-file').setInputFiles({name:'Broken.bmp',mimeType:'image/bmp',buffer:Buffer.from('BMbroken')});await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('incomplete or invalid'));assert.deepEqual(await save(p),before);
});
await test('delayed BMP input cancels when a new document replaces its target',async p=>{
 await p.evaluate(()=>{const original=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){return new Promise(resolve=>{window.releaseBMP=async()=>resolve(await original.call(this));});};});await p.locator('#inline-image-file').setInputFiles({name:'Delayed.bmp',mimeType:'image/bmp',buffer:fixture});await p.locator('#open-file').setInputFiles({name:'Fresh.txt',mimeType:'text/plain',buffer:Buffer.from('Fresh')});await p.waitForFunction(()=>!document.querySelector('#open-file').value);await p.evaluate(()=>window.releaseBMP());await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('document changed'));assert.equal((await save(p)).imageAssets.length,0);
});
await test('PNG pixels and density survive native and RTF roundtrips plus Tibetan numbered print',async p=>{
 let d=await save(p);d.font='Jomolhari';d.html='<p>བོད་ </p>';d.compact=true;d.types.body.top=.8;await load(p,d);await insert(p,'inline');await ok(p,'inline');await insert(p,'page');await p.locator('#page-image-dialog [name="slot"]').selectOption('6');await ok(p,'page');d=await save(p);
 const r=await p.evaluate(async d=>{const w=(await import('./native-document-export.js')).writeNativeDocument(d),native=(await import('./native-document-import.js')).readNativeDocument(w.bytes).doc;const rt=(await import('./rtf-export.js')).exportRTF(d).rtf,rtf=(await import('./rtf-import.js')).importRTF(rt,d).doc;return{native,rtf};},d);
 assert.equal(r.native.imageAssets.length,1);assert.equal(r.native.imageAssets[0].dpiX,152);assert.equal(r.native.imageAssets[0].dpiY,76);assert.equal(r.rtf.inlineImages.length,1);const a=r.rtf.imageAssets[0],i=r.rtf.inlineImages[0];assert(Math.abs(a.width/a.dpiX*i.scale/100-96/152.4)<1/1440);assert(Math.abs(a.height/a.dpiY*i.scale/100-48/76.2)<1/1440);for(const doc of [r.native,r.rtf]){assert(doc.html.includes('བོད'));assert.deepEqual(await pixels(p,doc.imageAssets[0]),rgb555Palette.map(c=>[...c,255]));}
 await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));assert.equal(await p.locator('#print-pages .inline-image img').count(),1);assert.equal(await p.locator('#print-pages .page-image').count(),1);await p.evaluate(()=>Promise.all([...document.images].filter(i=>i.src).map(i=>i.decode())));await p.screenshot({path:new URL('bmp-document.png',out).pathname});await p.pdf({path:new URL('bmp-document.pdf',out).pathname,preferCSSPageSize:true,printBackground:true});await fs.writeFile(new URL('converted.pecha-web',out),JSON.stringify(d));
 await p.setViewportSize({width:390,height:844});await p.locator('#pages [data-inline-image] img').first().click({button:'right'});assert(await p.locator('#inline-image-dialog').evaluate(e=>e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth));await p.screenshot({path:new URL('bmp-mobile.png',out).pathname});
});
}finally{await fs.writeFile(new URL('results.json',out),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
console.log(JSON.stringify({results,errors},null,2));if(errors.length||results.some(x=>!x.passed))process.exitCode=1;
