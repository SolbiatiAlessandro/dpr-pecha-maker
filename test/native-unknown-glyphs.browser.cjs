// Shared native-reader regression in the reference app. The rebuild's native
// Open workflow remains unimplemented; this test does not claim that integration.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const E=require('../src/engine'),{native,font}=require('./native-charset-fixture');
const out=process.env.QA_OUTPUT||'/tmp/pecha-native-unknown-glyphs';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 try{
  const p=await browser.newPage({viewport:{width:1440,height:1000}});p.setDefaultTimeout(15000);
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(process.argv[2]||'http://127.0.0.1:61846/docs/classic/');await p.locator('#pasteText').click();
  const upload=(name,bytes)=>p.locator('#openFile').setInputFiles({name,mimeType:'application/octet-stream',buffer:bytes});
  const base=E.defaultDoc();base.text='Keep';base.counts={title:0,fancy:0};base.types.body.baseline=.5;base.dzog.enabled=false;base.yigo.enabled=false;
  await upload('base.pecha',Buffer.from(JSON.stringify(base)));await p.waitForFunction(()=>document.querySelector('#text').value==='Keep');
  const body=[...font(1),65,...font(0),33,142,33,...font(1),66];
  const fonts=[{name:'TibetanMachine',charset:0},{name:'Arial',charset:0}];
  await upload('missing.pxp',native({fonts,body,note:[33,142,33],noteIndex:4}));
  await p.waitForFunction(()=>document.querySelector('#text').value.includes('�'));
  const imported=await p.locator('#text').inputValue();assert.match(imported,/ཀ�ཀ/);
  assert.match(await p.locator('#importMessages').textContent(),/legacy-font.*�/);
  assert.match(await p.locator('#importMessages').textContent(),/annotation or yi-go/);
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForFunction(()=>document.querySelector('#table').textContent.includes('ཀ�ཀ'));
  const preview=await p.locator('#table').textContent();assert.equal((preview.match(/�/g)||[]).length,2);
  await p.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
  assert.equal((await p.locator('#printRoot').textContent()).match(/�/g).length,2);
  await p.screenshot({path:path.join(out,'native-unknown-glyphs.png'),fullPage:true});
  await p.pdf({path:path.join(out,'native-unknown-glyphs.pdf'),preferCSSPageSize:true,printBackground:true});
  const saving=p.waitForEvent('download');await p.locator('#saveDoc').click();
  const saved=fs.readFileSync(await(await saving).path());assert.equal(JSON.parse(saved).text,imported);
  await upload('saved.pecha',saved);await p.waitForFunction(()=>document.querySelector('#toast').textContent==='Opened saved.pecha.');
  assert.equal(await p.locator('#text').inputValue(),imported);
  await upload('marks.pxa',native({extension:'pxa',fonts:[fonts[0]],note:[...font(5),33,142,33],noteIndex:4}));
  await p.waitForFunction(()=>document.querySelector('#importMessages').textContent.includes('annotation-file'));
  assert.equal(await p.locator('#text').inputValue(),imported);
  assert.equal((await p.locator('#table').textContent()).match(/�/g).length,2);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({browser:browser.version(),passed:true,errors,checks:['Native Open preserves body and annotation positions','Visible conversion warning','Preview and print markers','Full Save/Open','PXA retains receiving body'],scope:'Shared reader in reference app; rebuild native import remains OPEN'},null,2));
  console.log('PASS: native unknown-glyph warnings and visible positions, preview/print, Save/Open and annotation-only replacement');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
