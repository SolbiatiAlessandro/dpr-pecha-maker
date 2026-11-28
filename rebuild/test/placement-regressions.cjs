const {chromium}=require('playwright');
const fs=require('node:fs/promises');const path=require('node:path');const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8766/rebuild/';const out=path.resolve(process.argv[3]||'rebuild/test-output/placement');
(async()=>{await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true});const page=await browser.newPage({viewport:{width:1100,height:820}});
 page.on("dialog", d => d.type() === "beforeunload" ? d.accept() : d.dismiss());const errors=[],results=[];page.on('pageerror',e=>errors.push(e.message));
const cases=[
 {name:'guide-four-up',height:2,margin:.375,count:4,center:true,pages:4,expected:[[.375,3.125,5.875,8.625]]},
 {name:'centered-two-up',height:2.5,margin:.5,count:2,center:true,pages:2,expected:[[.5,8]]},
 {name:'single-centered-control',height:2,margin:.375,count:1,center:true,pages:1,expected:[[4.5]]},
 {name:'top-mode-retains-count',height:2.5,margin:.5,count:2,center:false,pages:3,expected:[[.5],[.5],[.5]]}
];
try{for(const c of cases){
 await page.goto(base);await page.evaluate(()=>document.fonts.ready);
 const d=await page.evaluate(async()=>{const{newDocument}=await import('./document.js');return newDocument();});d.name=c.name;d.height=c.height;d.paper.margin=c.margin;d.placement={count:c.count,center:c.name==='top-mode-retains-count'?true:c.center};d.html=Array.from({length:c.pages},(_,i)=>`<p>PAGE-${i+1} Latin བོད་ཡིག</p>`).join('<p data-hard-break="true"></p>');
 await fs.writeFile(path.join(out,c.name+'.pecha-web'),JSON.stringify(d,null,2));await page.locator('#open-file').setInputFiles({name:c.name+'.pecha-web',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});await page.waitForFunction(n=>document.querySelectorAll('#pages>.paper').length===n,c.pages);
 if(c.name==='top-mode-retains-count'){await page.getByRole('button',{name:'Pecha',exact:true}).click();await page.getByRole('menuitem').filter({has:page.getByText('Placement Controls...',{exact:true})}).click();await page.getByLabel('Centered between the Top and Bottom Margins',{exact:true}).uncheck();c.countFieldDisabled=await page.getByRole('spinbutton',{name:'Pecha Pages per Sheet',exact:true}).isDisabled();assert(c.countFieldDisabled);await page.getByRole('button',{name:'OK',exact:true}).click();}
 await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
 const actual=await page.locator('#print-pages').evaluate(root=>[...root.children].map(s=>[...s.children].map(p=>(parseFloat(p.style.top)+parseFloat(p.querySelector('.pecha-frame').style.top))/96)));
 let passed=true,failure=null;try{assert.equal(actual.length,c.expected.length);for(let i=0;i<actual.length;i++){assert.equal(actual[i].length,c.expected[i].length);for(let j=0;j<actual[i].length;j++)assert(Math.abs(actual[i][j]-c.expected[i][j])<.001,`top ${actual[i][j]} != ${c.expected[i][j]}`);}}catch(e){passed=false;failure=e.message;}
 await page.pdf({path:path.join(out,c.name+'.pdf'),preferCSSPageSize:true,printBackground:true});results.push({...c,actual,passed,failure});
}
await fs.writeFile(path.join(out,'results.json'),JSON.stringify({browser:await browser.version(),errors,results},null,2)+'\n');console.log(JSON.stringify({errors,results},null,2));if(errors.length||results.some(r=>!r.passed))process.exitCode=1;
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
