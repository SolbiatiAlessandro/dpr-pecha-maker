const assert=require('node:assert/strict'),P=require('../src/pxp'),T=require('../src/legacy-table');
let checked=0;
for(const [name,map] of Object.entries(T)) {
  const entry=Object.entries(map).find(([b,s])=>+b>=32&&+b<=255&&s&&/[\u0f00-\u0fff]/.test(s));
  if(!entry)continue;
  const [byte,text]=entry;
  for(const variant of [name.toLowerCase(),name.toUpperCase()]) {
    const r=P.decodeStream(Uint8Array.of(+byte),{0:variant},T);
    assert.equal(r.ev.filter(e=>e.t==='text').map(e=>e.s).join(''),text,variant);
    assert.deepEqual(r.unknown,{});
  }
  checked++;
}
assert(checked>90);
assert.equal(P.legacyFontName('tIbEtAnMaChInE',T),'TibetanMachine');
for(const name of ['TibetanMachine extra',' TibetanMachine','TibetanMachineSKt1','__proto__','constructor','Georgia',null])assert.equal(P.legacyFontName(name,T),null);
const custom=Object.assign(Object.create({Inherited:{65:'bad'}}),{Known:{65:'good'}});
assert.equal(P.legacyFontName('INHERITED',custom),null);
assert.equal(P.legacyFontName('known',custom),'Known');
console.log(`PASS: ${checked} mapped families in lower/upper case, ASCII-only exact-name matching and own-property guards.`);
