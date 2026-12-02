const assert=require('node:assert/strict');
global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const E=require('../src/engine'),P=require('../src/pxp'),T=require('../src/legacy-table');
// Independent byte scanner: ST changes only the following glyph's source font.
function scan(bytes){let font=0;const glyphs=[],commands=[];for(let i=0;i<bytes.length;i++){
 const b=bytes[i];if(b===17){assert.equal(bytes[i+5],17);if(bytes[i+1]===32)font=bytes[i+2];commands.push({op:bytes[i+1],font:bytes[i+2]});i+=5;}
 else if(b===20){assert.equal(bytes[i+1],127);assert.equal(bytes[i+4],127);assert.equal(bytes[i+5],20);glyphs.push({font:bytes[i+2],byte:bytes[i+3],active:font,stack:true});i+=5;}
 else glyphs.push({font,byte:b,active:font,stack:false});
 }return {glyphs,commands};}
function decode(bytes,parsed){return P.decodeStream(bytes,parsed.fonts,T,0,parsed.fontCharsets).ev.filter(e=>e.t==='text').map(e=>e.s).join('');}
function output(text){const d=E.defaultDoc();d.text=text;d.flow=false;return P.parse(P.writeContent(d,E,T).bytes,T);}
let p=output('ཀྐ'),s=scan(p.body);
assert.deepEqual(s.glyphs,[{font:1,byte:33,active:0,stack:true}]);
assert(!s.commands.some(c=>c.op===32&&c.font>0&&c.font<5));
assert.equal(decode(p.body,p),'ཀྐ');
// All four Sanskrit subfonts are exercised with unique independently maintained mappings.
const used=[];
for(let id=1;id<=4;id++){
 const name='TibetanMachineSkt'+id;
 const entry=Object.entries(T[name]).find(([byte,text])=>+byte>=32&&+byte<=255&&text&&/^[\u0f00-\u0fff]+$/.test(text)&&text!=='༠༠༠༠'&&!Array.from({length:id},(_,i)=>i?'TibetanMachineSkt'+i:'TibetanMachine').some(f=>Object.values(T[f]).includes(text)));
 assert(entry,'unique sample for '+name);const [byte,text]=entry;
 p=output(text);s=scan(p.body);assert(s.glyphs.some(g=>g.font===id&&g.stack&&g.active===0));assert.equal(decode(p.body,p),text);used.push({id,byte:+byte,text});
}
p=output('A ཀྐ ཀ ཀྔ Z');s=scan(p.body);assert.equal(decode(p.body,p),'A ཀྐ ཀ ཀྔ Z');
assert(s.glyphs.filter(g=>g.stack).every(g=>g.active===0));
assert(s.glyphs.some(g=>g.byte===32&&g.font===0));
assert(s.glyphs.some(g=>g.byte===90&&g.font>=5));
// All shared export entry points use the same stream writer, including non-body slots.
const d=E.defaultDoc();d.text='ཀྐ';d.flow=false;d.yigo.enabled=true;d.yigo.text='ཀྐ';d.yigo.rich=true;
d.notes.sets['body.front'].inL={text:'ཀྔ',rich:true,on:true,size:12,inset:.1};d.folio.rhinoEnabled=true;d.folio.rhino='ཀྐ';d.folio.rhinoRich=true;
for(const type of Object.values(d.types))type.baseline=.4;
const before=JSON.stringify(d);
for(const write of [P.writeContent,P.writeDocument,P.writeAnnotations]){
 const a=P.parse(write(d,E,T).bytes,T);
 for(const raw of Object.values(a.nonBody.raw).filter(b=>b.length)){
  const r=scan(raw);assert(!r.commands.some(c=>c.op===32&&c.font>0&&c.font<5));assert(r.glyphs.filter(g=>g.stack).every(g=>g.active===0));
 }
 if(a.body.length)assert.equal(decode(a.body,a),'ཀྐ');
}
assert.equal(JSON.stringify(d),before);
console.log('PASS: original neutral ST record, all four subfonts, base font retention, mixed text/spaces, PXC/PXP/PXA streams and nonmutation.',JSON.stringify(used));
