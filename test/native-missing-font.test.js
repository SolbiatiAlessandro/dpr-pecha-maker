const assert=require('node:assert/strict');
global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const P=require('../src/pxp'),T=require('../src/legacy-table');
const plain=d=>d.ev.filter(e=>e.t==='text').map(e=>e.s).join('');
const fonts={0:'TibetanMachine',5:'Arial'};
for(const bytes of [[20,127,200,65,127,20],[17,32,200,127,127,17,65]]){
 const d=P.decodeStream(Uint8Array.from(bytes),fonts,T);assert.equal(plain(d),'�');assert(d.warnings.some(w=>/missing font/i.test(w)));assert.equal(Object.values(d.unknown).reduce((a,b)=>a+b,0),1);
}
const d=P.decodeStream(Uint8Array.from([20,127,200,65,127,20,33,20,127,200,66,127,20]),fonts,T);assert.equal(plain(d),'�ཀ�');assert.equal(d.warnings.filter(w=>/missing font/i.test(w)).length,1);
// A defined font with no legacy table remains ordinary Windows text.
assert.equal(plain(P.decodeStream(Uint8Array.of(65),fonts,T,5)),'A');
assert.equal(plain(P.decodeStream(Uint8Array.of(33),fonts,T)),'ཀ');
// Non-127 padding is not labeled positioning: its semantics are not established.
assert.equal(plain(P.decodeStream(Uint8Array.from([20,3,5,65,9,20]),fonts,T)),'A');
assert.equal(plain(P.decodeStream(Uint8Array.from([130,160]),fonts,T,200,{200:128})),'��');
console.log('PASS: missing active/ST font references produce replacements and deduplicated warnings; defined fonts and ST padding conversion unchanged.');
