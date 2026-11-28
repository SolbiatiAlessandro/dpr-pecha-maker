const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const output=path.resolve(process.argv[3]||'rebuild/test-output/boundaries');
(async()=>{
 await fs.mkdir(output,{recursive:true});
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1100,height:820}});
 page.on("dialog", d => d.type() === "beforeunload" ? d.accept() : d.dismiss());
 const errors=[]; page.on('pageerror',e=>errors.push(e.message));
 const results=[];
 const base=process.argv[2]||'http://127.0.0.1:8766/rebuild/';
 async function fresh(){await page.goto(base);await page.evaluate(()=>document.fonts.ready);await page.getByRole('textbox',{name:'Page 1 text',exact:true}).click();}
 async function state(){return page.locator('#pages').evaluate(root=>({pages:[...root.querySelectorAll('.page-editor')].map(e=>({html:e.innerHTML,paragraphs:[...e.children].map(p=>p.textContent)})),caret:(()=>{const s=getSelection();return {anchorText:s.anchorNode?.textContent,anchorOffset:s.anchorOffset,focusText:s.focusNode?.textContent,focusOffset:s.focusOffset}})()}));}
 async function capture(name,expected,expectedPages){
  const actual=await state();
  let passed=true, failure=null;
  try{assert.deepEqual(actual.pages.map(p=>p.paragraphs),expectedPages);}catch(e){passed=false;failure=e.message;}
  await page.screenshot({path:path.join(output,name+'.png')});
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'File',exact:true}).click();
  await page.getByRole('menuitem').filter({has:page.getByText('Save',{exact:true})}).click();
  const download=await downloadPromise;
  const file=path.join(output,name+'.pecha-web');await download.saveAs(file);
  const saved=JSON.parse(await fs.readFile(file,'utf8'));
  results.push({name,expected,expectedPages,passed,failure,actual,savedHTML:saved.html});
 }
 try{
  await fresh();await page.keyboard.type('AB');await page.keyboard.press('Enter');await page.keyboard.type('C');await capture('enter-paragraph','Two paragraphs: AB then C; caret after C in second paragraph.',[['AB','C']]);
  await fresh();await page.keyboard.type('AB');await page.keyboard.press('Enter');await page.keyboard.press('Enter');await page.keyboard.type('C');await capture('blank-paragraph','Three paragraphs: AB, blank, C.',[['AB','','C']]);
  await fresh();await page.keyboard.type('AB');await page.keyboard.press('Shift+Enter');await page.keyboard.type('C');await capture('soft-line-break','First line AB; second line C, caret after C.',[['AB\nC']]);
  await fresh();await page.keyboard.type('AB');await page.keyboard.press('Control+Enter');await page.keyboard.type('C');await capture('hard-page-break','AB on page 1; C on page 2.',[['AB',''],['C']]);
  await fresh();await page.keyboard.insertText('བོད་');await page.keyboard.press('Enter');await page.keyboard.insertText('ཡིག');await capture('tibetan-paragraph','First paragraph བོད་; second paragraph ཡིག.',[['བོད་','ཡིག']]);
  await fs.writeFile(path.join(output,'results.json'),JSON.stringify({browser:await browser.version(),base,errors,results},null,2)+'\n');
  console.log(JSON.stringify({errors,results:results.map(({name,passed,savedHTML})=>({name,passed,savedHTML}))},null,2));
  if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
