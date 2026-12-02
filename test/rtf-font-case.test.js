const assert=require('node:assert/strict');
global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const E=require('../src/engine'),R=require('../src/rtf'),T=require('../src/legacy-table'),F=require('../src/text-format');
const visible=d=>E.parseStream(d.text,false).filter(r=>r.k==='text').map(r=>r.s).join('');
const input=(name,body,extra='')=>'{\\rtf1{\\fonttbl{\\f0'+extra+' '+name+';}}\\f0\\fs40 '+body+'}';
let checked=0;
for(const [name,map] of Object.entries(T)) {
 const entry=Object.entries(map).find(([b,s])=>+b>=32&&+b<=255&&s&&/[\u0f00-\u0fff]/.test(s));if(!entry)continue;
 const body="\\'"+(+entry[0]).toString(16).padStart(2,'0'),canonical=R.read(input(name,body),E,T);
 for(const variant of [name.toLowerCase(),name.toUpperCase()]) {
  const events=[],result=R.read(input(variant,body),E,T,null,e=>events.push(e));
  assert.equal(visible(result.doc),entry[1],variant);assert.equal(result.doc.text,canonical.doc.text);assert.deepEqual(result.warnings,canonical.warnings);
  assert.equal(events[0].style.font,'Jomolhari');assert.equal(events[0].style.size,15);
 }
 checked++;
}
assert(checked>90);
// A legacy raw byte followed by a control must not consume its backslash as a
// DBCS trail, even when the RTF font entry declares an Asian code page.
for(const extra of ['\\fcharset128','\\cpg932','\\fcharset134']) {
 const body=String.fromCharCode(0x83)+'\\b A',a=R.read(input('TibetanMachine',body,extra),E,T),b=R.read(input('tIbEtAnMaChInE',body,extra),E,T);
 assert.equal(b.doc.text,a.doc.text);assert.deepEqual(b.warnings,a.warnings);assert(E.parseStream(b.doc.text,false).some(r=>r.k==='text'&&r.style.bold));
}
const fixture=input('TIBETANMACHINE',"\\'41{\\b\\'42}\\'43");
const expected=visible(R.read(fixture,E,T).doc),d=E.defaultDoc();d.text='OLD';
assert.equal(visible({text:R.insert(fixture,d,d.text,0,3,E,T,F).text}),expected);
for(const kind of ['note','phrase','yigo'])assert.equal(visible({text:R.insertMark(fixture,{text:'OLD',rich:false},0,3,E,T,F,kind).text}),expected);
assert.equal(visible(R.read(R.write(R.read(fixture,E,T).doc,E),E,T).doc),expected);
for(const name of ['TibetanMachine extra','TibetanMachineSKt1','__proto__','constructor','Arial'])assert.equal(visible(R.read(input(name,'A'),E,T).doc),'A');
const inherited=Object.assign(Object.create({Fake:{65:'bad'}}),{Known:{65:'ཀ'}});
assert.equal(visible(R.read(input('FAKE','A'),E,inherited).doc),'A');assert.equal(visible(R.read(input('KNOWN','A'),E,inherited).doc),'ཀ');
console.log(`PASS: ${checked} RTF legacy families in lower/upper case; styles, warnings, raw-byte syntax, body/mark paste, RTF roundtrip and own-name boundaries.`);
