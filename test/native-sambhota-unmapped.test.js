const assert=require('node:assert/strict'),P=require('../src/pxp'),T=require('../src/legacy-table');
const text=r=>r.ev.filter(e=>e.t==='text').map(e=>e.s).join('');
for(const name of ['Drutsa-a','Khamdris-b','Ume-vowa','Dedris-h','Ededris-h3'])for(const charset of [0,128,2]) {
 const r=P.decodeStream(Uint8Array.of(33,32,65,33),{0:name},T,0,{0:charset});
 assert.equal(text(r),'� ��',name);assert.equal(r.unknown[name+':33'],2);assert.equal(r.unknown[name+':65'],1);assert.equal(r.warnings.length,1);assert.match(r.warnings[0],/Sambhota.*mapping/);
 const st=P.decodeStream(Uint8Array.of(20,127,1,33,127,20),{0:'Georgia',1:name},T,0,{1:charset});assert.equal(text(st),'�');assert(st.warnings.length);
}
// Supported maps keep their actual conversion; ordinary fonts and near-matches
// must not be classified merely because they contain a family prefix.
for(const name of ['Dedris-a','Ededris-b','dEdRiS-A'])assert.notEqual(text(P.decodeStream(Uint8Array.of(33),{0:name},T)),'�');
for(const name of ['Georgia','Drutsa-a extra','Drutsa-z','Ume-book',' Dedris-h','DrutsaSkt'])assert.equal(text(P.decodeStream(Uint8Array.of(65),{0:name},T)),'A');
for(const name of ['DRUTSA-A','khamdris-h3','ume-syma'])assert.equal(text(P.decodeStream(Uint8Array.of(33),{0:name},T)),'�');
console.log('PASS: unmapped Sambhota glyphs remain unknown, active/ST/DBCS paths agree, supported maps and ordinary names unchanged.');

global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const E=require('../src/engine');
for(const name of ['Drutsa-a','Khamdris-b','Ume-vowa','Dedris-h','Ededris-h3']) {
 const d=E.defaultDoc();d.text='{font:family:'+name+'}A';
 assert.throws(()=>P.writeDocument(d,E,T),/Sambhota.*no Unicode mapping/);
}
