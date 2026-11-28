const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const out=path.resolve(process.argv[3]||'rebuild/test-output/validation');
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1100,height:820}});
 page.on("dialog", d => d.type() === "beforeunload" ? d.accept() : d.dismiss());
 page.setDefaultTimeout(10000);const errors=[],results=[];page.on('pageerror',e=>errors.push(e.message));
 const base=process.argv[2]||'http://127.0.0.1:8766/rebuild/';
 const menu=async(name,item)=>{await page.getByRole('button',{name,exact:true}).click();await page.getByRole('menuitem').filter({has:page.getByText(item,{exact:true})}).click();};
 async function fixture(){
  await page.goto(base);await page.evaluate(()=>document.fonts.ready);
  const doc=await page.evaluate(async()=>{const {newDocument}=await import('./document.js');return newDocument();});
  doc.name='Six synthetic pages';
  doc.html=Array.from({length:6},(_,i)=>`<p>PAGE-${i+1} Latin བོད་ཡིག</p>`).join('<p data-hard-break="true"></p>');
  await page.locator('#open-file').setInputFiles({name:'six.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))});
  await page.waitForFunction(()=>document.querySelectorAll('#pages .page-editor').length===6);
 }
 async function saved(){const [d]=await Promise.all([page.waitForEvent('download'),menu('File','Save')]);return JSON.parse(await fs.readFile(await d.path(),'utf8'));}
 async function cancel(){await page.getByRole('button',{name:'Cancel',exact:true}).click();const remainedOpen=await page.locator('#dialog').evaluate(d=>d.open);if(remainedOpen)await page.keyboard.press('Escape');return remainedOpen;}
 async function printState(){await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));return page.locator('#print-pages').evaluate(root=>[...root.children].map(sheet=>({height:parseFloat(sheet.style.height),slots:[...sheet.children].map(p=>({top:parseFloat(p.style.top),text:p.querySelector('.page-editor')?.textContent}))})));}
 async function record(name,actual,expected,check){let passed=true,failure=null;try{check();}catch(e){passed=false;failure=e.message;}results.push({name,passed,actual,expected,failure});}
 try{
  await fixture();await menu('Pecha','Placement Controls...');await page.getByLabel('Centered between the Top and Bottom Margins',{exact:true}).check();
  await page.getByRole('spinbutton',{name:'Pecha Pages per Sheet',exact:true}).fill('2');
  await page.getByRole('button',{name:'Apply',exact:true}).click();await cancel();
  const control=await printState();await record('integer-placement-control',control,'Three sheets, two pages each.',()=>{assert.equal(control.length,3);assert(control.every(s=>s.slots.length===2));});
  await page.pdf({path:path.join(out,'integer-placement.pdf'),preferCSSPageSize:true,printBackground:true});
  await fixture();await menu('Pecha','Placement Controls...');await page.getByLabel('Centered between the Top and Bottom Margins',{exact:true}).check();
  const count=page.getByRole('spinbutton',{name:'Pecha Pages per Sheet',exact:true});await count.fill('1.5');
  const invalid=await count.evaluate(n=>({valid:n.checkValidity(),stepMismatch:n.validity.stepMismatch}));
  await page.getByRole('button',{name:'Apply',exact:true}).click();
  await page.screenshot({path:path.join(out,'fractional-placement-dialog.png')});
  const alert=await page.getByRole('alert').allTextContents();const cancelBlocked=await cancel();await record('cancel-invalid-dialog',{remainedOpen:cancelBlocked},'Cancel closes even when numeric input is invalid.',()=>assert.equal(cancelBlocked,false));
  const doc=await saved();await fs.writeFile(path.join(out,'fractional-placement.pecha-web'),JSON.stringify(doc,null,2));
  const sheets=await printState();
  await record('reject-fractional-placement',{invalid,alert,savedCount:doc.placement.count,sheets},'Reject invalid count and preserve previous value1.',()=>assert.equal(doc.placement.count,1));
  await page.pdf({path:path.join(out,'fractional-placement.pdf'),preferCSSPageSize:true,printBackground:true});
  await fixture();await menu('Format','Line...');await page.getByRole('spinbutton',{name:'Tab Width',exact:true}).fill('0');
  const tabValid=await page.getByRole('spinbutton',{name:'Tab Width',exact:true}).evaluate(n=>n.checkValidity());
  await page.getByRole('button',{name:'Apply',exact:true}).click();await cancel();const tabDoc=await saved();
  await record('reject-zero-tab-width',{valid:tabValid,savedWidth:tabDoc.line.tab},'Reject below-minimum0 and preserve0.5.',()=>assert.equal(tabDoc.line.tab,0.5));
  await fixture();await menu('Pecha','Layout Controls...');await page.getByRole('tab',{name:'Page Numbers',exact:true}).click();await page.getByRole('spinbutton',{name:'Font Size',exact:true}).fill('0');
  await page.getByRole('button',{name:'Apply',exact:true}).click();await cancel();const numberDoc=await saved();
  const sizes=await page.locator('#pages .page-number').evaluateAll(ns=>ns.map(n=>getComputedStyle(n).fontSize));
  await record('reject-zero-number-size',{savedSize:numberDoc.number.size,renderedSizes:sizes},'Reject below-minimum0 and preserve10pt visible labels.',()=>assert.equal(numberDoc.number.size,10));
  await fs.writeFile(path.join(out,'results.json'),JSON.stringify({browser:await browser.version(),errors,results},null,2)+'\n');
  console.log(JSON.stringify({errors,results},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
