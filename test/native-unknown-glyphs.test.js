const assert=require('node:assert/strict');
const {test}=require('node:test');
global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const E=require('../src/engine'),P=require('../src/pxp'),T=require('../src/legacy-table'),D=require('../src/documents'),R=require('../src/rtf');
const {native,font}=require('./native-charset-fixture');
const plain=text=>E.parseStream(text,false).filter(r=>r.k==='text').map(r=>r.s).join('');
const eventText=result=>result.ev.map(e=>e.s||'').join('');
const fonts={0:'TibetanMachine',1:'Arial'},glyph=(id,c)=>[20,0,id,c,0,20];
const stream=[33,142,33,157,158,142];

test('unmapped legacy bytes remain visible at their original text positions',()=>{
 const result=P.decodeStream(Uint8Array.from(stream),fonts,T);
 assert.equal(eventText(result),'ཀ�ཀ���');
 assert.deepEqual(result.unknown,{'TibetanMachine:142':2,'TibetanMachine:157':1,'TibetanMachine:158':1});
 assert.equal(result.warnings.length,1);assert.match(result.warnings[0],/legacy-font.*�/);
});
test('temporary glyph font and following ANSI text retain their scope',()=>{
 const result=P.decodeStream(Uint8Array.from([...font(1),65,...glyph(0,142),66]),fonts,T);
 assert.equal(eventText(result),'A�B');
 assert.deepEqual(result.ev.filter(e=>e.t==='text').map(e=>[e.s,e.font]),[['A',1],['�',0],['B',1]]);
});
test('known mappings, explicit empty mappings, whitespace and controls stay unchanged',()=>{
 const table={Synthetic:{33:'ཀ',34:''}};
 const result=P.decodeStream(Uint8Array.from([33,34,32,9,11,10,12]),{0:'Synthetic'},table);
 assert.equal(eventText(result),'ཀ \t');assert.deepEqual(result.unknown,{});assert.deepEqual(result.warnings,[]);
 assert.deepEqual(result.ev.filter(e=>e.t!=='text').map(e=>e.t),['hardShad','hr','page']);
});
test('PXP and PXC preserve unknown body, annotations and yi-go with warnings',()=>{
 for(const extension of ['pxp','pxc']){
  const bytes=native({extension,fonts:[{name:'TibetanMachine',charset:0}],body:stream,note:stream,noteIndex:4,yigo:stream});
  const before=Buffer.from(bytes),base=E.defaultDoc(),saved=JSON.stringify(base),r=P.load(bytes,extension,T,base,E);
  assert.equal(plain(r.doc.text),'ཀ�ཀ���');
  assert.equal(plain(r.doc.notes.sets['body.front'].inL.text),'ཀ�ཀ���');
  assert.equal(plain(r.doc.yigo.text),'ཀ�ཀ���');
  assert.equal(r.unknown,3);assert(r.warnings.some(w=>w.includes('legacy-font')));
  assert(r.warnings.some(w=>w.includes('annotation or yi-go')));
  assert.deepEqual(bytes,before);assert.equal(JSON.stringify(base),saved);
 }
});
test('PXA retains receiving body while preserving annotation replacement markers',()=>{
 const bytes=native({extension:'pxa',fonts:[{name:'TibetanMachine',charset:0}],note:[...font(5),...stream],noteIndex:4});
 const base=E.defaultDoc();base.text='Keep';const r=P.load(bytes,'pxa',T,base,E);
 assert.equal(r.doc.text,'Keep');assert.equal(plain(r.doc.notes.sets['body.front'].inL.text),'ཀ�ཀ���');
 assert(r.warnings.some(w=>w.includes('legacy-font')));
});
test('web document and Unicode RTF round trips preserve visible uncertainty',()=>{
 const bytes=native({fonts:[{name:'TibetanMachine',charset:0}],body:stream});
 const {doc}=P.load(bytes,'pxp',T,E.defaultDoc(),E);
 assert.equal(plain(D.normalize(D.artifact(doc,'document'),E).text),'ཀ�ཀ���');
 assert.equal(plain(R.read(R.write(doc,E),E,T).doc.text),'ཀ�ཀ���');
 assert.throws(()=>P.writeDocument(doc,E,T),/represent|convert|unsupported|encode|glyph/i);
});
