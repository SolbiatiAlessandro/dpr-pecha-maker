const assert=require('node:assert/strict');
global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const E=require('../src/engine'),R=require('../src/rtf'),T=require('../src/legacy-table'),F=require('../src/text-format');
const visible=d=>E.parseStream(d.text,false).filter(r=>r.k==='text').map(r=>r.s).join('');
const input=(name,body,extra='')=>'{\\rtf1{\\fonttbl{\\f0'+extra+' '+name+';}{\\f1 Arial;}}\\f0\\fs40 '+body+'}';
const names=['Drutsa-a','Khamdris-b','Ume-vowa','Dedris-h','Ededris-h3','DRUTSA-A','ume-syma'];
for(const name of names)for(const extra of ['', '\\fcharset128','\\cpg932','\\fcharset134','\\fcharset2']) {
 const events=[],r=R.read(input(name,"A \\'21{\\b B}\\'41",extra),E,T,null,e=>events.push(e));
 assert.equal(visible(r.doc),'� ���',name+extra);assert.deepEqual(r.unmappedFonts,[name]);assert.equal(r.warnings.length,1);assert.match(r.warnings[0],/Sambhota.*mapping/);
 assert(events.some(e=>e.style.bold&&e.text==='�'));assert.equal(events.at(-1).style.bold,false);
 // Raw high bytes must not consume a following backslash or closing group.
 for(const body of [String.fromCharCode(0x83)+'\\b A','{'+String.fromCharCode(0x83)+'}\\b A']) {
  const ev=[],x=R.read(input(name,body,extra),E,T,null,e=>ev.push(e));assert.equal(visible(x.doc),'��');assert(ev.at(-1).style.bold);
 }
}
for(const name of ['Dedris-a','Ededris-b','dEdRiS-A']) {const r=R.read(input(name,'!'),E,T);assert.notEqual(visible(r.doc),'�');assert.deepEqual(r.unmappedFonts,[]);}
for(const name of ['Arial','Drutsa-a extra','Drutsa-z','Ume-book','DrutsaSkt']) {const r=R.read(input(name,'A'),E,T);assert.equal(visible(r.doc),'A');assert.deepEqual(r.unmappedFonts,[]);}
// The mapping is needed only for visible glyph bytes, not explicit Unicode,
// skipped Unicode fallbacks, unused font entries, spaces or hidden content.
for(const body of ['\\u3904?','\\uc2\\u3904 AB','{\\v A}\\f1 OK','\\f1 OK',' ']) {
 const r=R.read(input('Drutsa-a',body),E,T);assert.deepEqual(r.unmappedFonts,[],body);assert(!r.warnings.some(w=>/Sambhota/.test(w)));
}
assert.equal(visible(R.read(input('Drutsa-a','\\u3904?'),E,T).doc),'ཀ');
const d=E.defaultDoc();d.text='KEEP';const before=JSON.stringify(d),rtf=input('Drutsa-a','A');
const pasted=R.insert(rtf,d,d.text,0,4,E,T,F);assert.equal(visible({text:pasted.text}),'�');assert(pasted.warnings.some(w=>/Sambhota/.test(w)));
for(const kind of ['note','phrase','yigo']) {const p=R.insertMark(rtf,{text:'KEEP',rich:false},0,4,E,T,F,kind);assert.equal(visible({text:p.text}),'�');assert(p.warnings.some(w=>/Sambhota/.test(w)));}
assert.equal(JSON.stringify(d),before);
console.log('PASS: unmapped RTF Sambhota families, raw/escaped DBCS boundaries, formatting, Unicode/hidden/unused exceptions, supported fonts and body/mark paste.');
