const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {chromium}=require('playwright');
const base=process.argv[2]||'http://127.0.0.1:61833/rebuild/';
const out=path.resolve(process.argv[3]||'rebuild/test-output/cross-page-formatting');
(async()=>{
 await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[],results=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.type()==='beforeunload'?d.accept():d.dismiss());
 async function open(html){await page.goto(base);const d=await page.evaluate(async html=>{const d=(await import('./document.js')).newDocument();d.html=html;d.compact=true;return d;},html);await page.locator('#open-file').setInputFiles({name:'Format.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.waitForFunction(()=>document.querySelector('#open-file').value==='');await page.evaluate(()=>document.fonts.ready);}
 async function select(backward=false){await page.evaluate(backward=>{const es=document.querySelectorAll('.page-editor');const point=(e,at)=>{const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);while(w.nextNode()){if(at<=w.currentNode.length)return[w.currentNode,at];at-=w.currentNode.length;}};const a=point(es[0],2),b=point(es[es.length-1],2);es[0].focus();getSelection().setBaseAndExtent(...(backward?b:a),...(backward?a:b));},backward);}
 async function selectAll(){await page.getByRole('button',{name:'Edit',exact:true}).click();await page.getByRole('menuitem',{name:'Select All',exact:true}).click();}
 async function runs(){return page.locator('.page-editor').evaluateAll(es=>es.flatMap(e=>{const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),out=[];while(w.nextNode()){const n=w.currentNode,s=getComputedStyle(n.parentElement);let underline=false;for(let p=n.parentElement;p&&e.contains(p);p=p.parentElement)if(getComputedStyle(p).textDecorationLine.includes('underline'))underline=true;for(const char of n.textContent)out.push({char,bold:Number(s.fontWeight)>=600,italic:/italic|oblique/.test(s.fontStyle),underline,color:s.color,family:s.fontFamily,size:s.fontSize});}return out;}));}
 async function save(){const download=page.waitForEvent('download');await page.getByRole('button',{name:'Save document',exact:true}).click();return JSON.parse(await fs.readFile(await(await download).path(),'utf8'));}
 async function button(command){await page.locator(`[data-command="${command}"]`).click();}
 function unchangedOtherStyles(actual,before,command){assert.deepEqual(actual.map(({[command]:_,...rest})=>rest),before.map(({[command]:_,...rest})=>rest));}
 async function test(name,fn){try{await fn();results.push({name,passed:true});}catch(e){results.push({name,passed:false,error:e.message});}}
 try{
  for(const [command,tag,key] of [['bold','b','b'],['italic','i','i'],['underline','u','u']]){
   for(const backward of [false,true]) await test(`${command}: mixed ${backward?'backward':'forward'} selection`,async()=>{
    await open(`<p><span style="font-family:Georgia;color:#b00020;font-size:16pt"><${tag}>ABCD</${tag}></span></p><p data-hard-break="true"></p><p><span style="font-family:Arial;color:#0055aa;font-size:18pt">EFGH</span></p>`);
    const before=await runs();await select(backward);
    await page.waitForFunction(c=>document.querySelector(`[data-command="${c}"]`).getAttribute('aria-pressed')==='false',command);
    // Ctrl+I opens the original Character Select workflow, not Italic.
    if(backward&&command!=='italic')await page.keyboard.press('Control+'+key);else await button(command);
    let after=await runs();assert.equal(after.map(r=>r.char).join(''),'ABCDEFGH');assert.deepEqual(after.map(r=>r[command]),[true,true,true,true,true,true,false,false]);unchangedOtherStyles(after,before,command);
    assert.equal(await page.locator(`[data-command="${command}"]`).getAttribute('aria-pressed'),'true');
    await page.keyboard.press('Control+z');assert.deepEqual(await runs(),before);
    await page.keyboard.press('Control+Shift+z');assert.deepEqual(await runs(),after);
    await button(command);const disabled=await runs();assert.deepEqual(disabled.map(r=>r[command]),[true,true,false,false,false,false,false,false]);unchangedOtherStyles(disabled,before,command);
    assert.equal(await page.locator(`[data-command="${command}"]`).getAttribute('aria-pressed'),'false');
    const d=await save();await page.locator('#open-file').setInputFiles({name:'Reopen.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.waitForFunction(()=>document.querySelector('#open-file').value==='');assert.deepEqual(await runs(),disabled);
   });
   await test(`${command}: three pages`,async()=>{
    await open(`<p>ABCD</p><p data-hard-break="true"></p><p><${tag}>MIDDLE</${tag}></p><p data-hard-break="true"></p><p>EFGH</p>`);
    await select();await button(command);let r=await runs();assert.deepEqual(r.map(x=>x[command]),[false,false,...Array(10).fill(true),false,false]);
    await button(command);assert((await runs()).every(x=>!x[command]));
   });
   await test(`${command}: automatically continued paragraph`,async()=>{
    const text='བོད་ ALPHA '.repeat(130);await open('<p><span style="font-family:Jomolhari">'+text+'</span></p>');assert((await page.locator('.page-editor').count())>1);
    await selectAll();await button(command);let r=await runs();assert.equal(r.map(x=>x.char).join(''),text);assert(r.every(x=>x[command]));assert(r.every(x=>x.family.includes('Jomolhari')));
    await button(command);r=await runs();assert.equal(r.map(x=>x.char).join(''),text);assert(r.every(x=>!x[command]));
   });
  }
  await test('nested underline removal preserves outside decoration',async()=>{
   await open('<p><u><span style="color:red">ABCD</span></u></p><p data-hard-break="true"></p><p><span style="text-decoration:underline"><i>EFGH</i></span></p>');await select();await button('underline');assert.deepEqual((await runs()).map(r=>r.underline),[true,true,false,false,false,false,true,true]);
  });
  await open('<p><span style="font-size:20pt">First page selection</span></p><p data-hard-break="true"></p><p><span style="font-size:20pt">Second page selection</span></p>');await selectAll();await button('bold');await button('italic');await button('underline');await page.screenshot({path:path.join(out,'formatted-selection.png')});assert.deepEqual(errors,[]);
 }finally{await fs.writeFile(path.join(out,'results.json'),JSON.stringify({browser:browser.version(),results,errors},null,2));await browser.close();}
 console.log(JSON.stringify(results,null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
})();
