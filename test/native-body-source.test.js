const assert=require('node:assert/strict');
global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const P=require('../src/pxp'),T=require('../src/legacy-table'),E=require('../src/engine');
const token=(id,bytes)=>({id:'n'+id,bytes}),fn=[17,32,0,127,127,17],bold=[17,35,1,19,27,17],stack=[20,19,0,180,27,20];
const source={v:1,size:12,fonts:[{name:'TibetanMachine',charset:2}],tokens:[token(0,fn),token(6,bold),token(12,bold),token(18,[180]),token(19,stack),token(25,[13]),token(26,[10]),token(27,[33])]};
const retained=P.nativeBodySource(source,T);assert(retained);assert.deepEqual(retained.source,source);assert.deepEqual([...retained.bytes],source.tokens.flatMap(t=>t.bytes));
const mutate=fn=>{const v=structuredClone(source);fn(v);return v;};
for(const bad of [null,{},mutate(v=>v.v=2),mutate(v=>v.extra=1),mutate(v=>v.size=NaN),mutate(v=>v.fonts[0].name='Georgia;url(x)'),mutate(v=>v.fonts[0].charset=256),mutate(v=>v.tokens[1].id=v.tokens[0].id),mutate(v=>v.tokens[0].bytes[2]=9),mutate(v=>v.tokens[0].bytes[5]=20),mutate(v=>v.tokens[0].bytes[1]=99),mutate(v=>v.tokens[0].bytes=[19,127,127,0,0,19]),mutate(v=>v.tokens[0].bytes=[18]),mutate(v=>v.tokens[0].bytes=[256]),mutate(v=>v.tokens[0].bytes=[1]),mutate(v=>v.tokens[0].bytes=[32,32]),mutate(v=>v.tokens[0].bytes=[17,32,0,127,127]),mutate(v=>v.fonts[0]={name:'Arial',charset:128})])assert.equal(P.nativeBodySource(bad,T),null);
const tooLong={...source,tokens:Array.from({length:10923},(_,i)=>token(i,fn))};assert.equal(P.nativeBodySource(tooLong,T),null);
const d=E.defaultDoc();d.text='ཀ';d.flow=false;
const encoded=P.writeContent(d,E,T,null,{nativeBody:source});let p=P.parse(encoded.bytes,T);
function records(p){const result=[];for(let i=0;i<p.body.length;){const n=[17,20].includes(p.body[i])?6:1,b=[...p.body.slice(i,i+n)];if(n===6&&(b[0]===20||b[1]===32))b[2]=[p.fonts[b[2]],p.fontCharsets[b[2]]];result.push(b);i+=n;}return result;}
const expected=source.tokens.map(t=>{const b=[...t.bytes];if(b.length===6&&(b[0]===20||b[1]===32))b[2]=['TibetanMachine',2];return b;});assert.deepEqual(records(p),expected);
assert(encoded.warnings.some(w=>w.includes('original command order')));
const implicit={...source,tokens:source.tokens.slice(3)};p=P.parse(P.writeContent(d,E,T,null,{nativeBody:implicit}).bytes,T);assert.deepEqual(records(p),[[17,32,['TibetanMachine',2],127,127,17],...expected.slice(3)]);
assert.throws(()=>P.writeContent(d,E,T,null,{nativeBody:{...source,tokens:[]}}),/Invalid retained/);
assert.deepEqual(source.tokens[0].bytes,fn);assert.deepEqual(source.tokens[4].bytes,stack);
console.log('PASS: bounded ordered source validation, duplicate token IDs, framing/opcode/font limits, record order/redundancy/padding, font remapping and implicit initial font.');
