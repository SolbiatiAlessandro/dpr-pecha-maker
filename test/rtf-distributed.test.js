const assert=require('node:assert/strict'),R=require('../src/rtf'),E=require('../src/engine'),T=require('../src/legacy-table');
const rtf=body=>'{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}'+body+'}';
let cases=0;
const merged=rows=>rows.reduce((a,[s,align])=>{if(a.at(-1)?.[1]===align)a.at(-1)[0]+=s;else a.push([s,align]);return a;},[]);
function check(name,body,expected,warn=true){const events=[],r=R.read(rtf(body),E,T,null,e=>events.push(e)),runs=E.parseStream(r.doc.text,false).filter(r=>r.k==='text');assert.deepEqual(merged(runs.map(r=>[r.s,r.style.align])),merged(expected),name);assert.equal(r.warnings.some(w=>w.startsWith('Distributed RTF')),warn,name);assert.deepEqual(merged(events.filter(e=>e.kind==='text').map(e=>[e.text,e.style.align])),merged(expected),name);cases++;}
check('preceding center is replaced','\\qc A\\qd B',[['A','c'],['B','j']]);
check('preceding right is replaced','\\qr A\\qd B',[['A','r'],['B','j']]);
check('nested alignment restores parent','\\qc A{\\qd B}C',[['A','c'],['B','j'],['C','c']]);
check('pard resets fallback','\\qd A\\pard B',[['A','j'],['B','l']]);
check('plain keeps paragraph alignment','\\qd A\\plain B',[['A','j'],['B','j']]);
check('qj replaces distributed','\\qd A\\qj B\\qr C',[['A','j'],['B','j'],['C','r']]);
check('ignorable group is not imported','\\qc A{\\*\\unknown\\qd Hidden}B',[['A','c'],['B','c']],false);
check('hidden group is not imported','\\qc A{\\v\\qd Hidden}B',[['A','c'],['B','c']],false);
check('hidden state becoming visible warns','\\v\\qd Hidden\\v0 Visible',[['Visible','j']]);
check('hidden state reset has no false warning','\\v\\qd Hidden\\pard\\v0 Visible',[['Visible','l']],false);
check('font metadata does not affect paragraphs','{\\fonttbl{\\f1\\qd Arial;}}\\qc Body',[['Body','c']],false);
const legacy=R.read(rtf('\\qc A\\qd B'),E,T);assert(legacy.warnings.some(w=>w.startsWith('Distributed RTF')));assert.equal(E.parseStream(legacy.doc.text,false).filter(r=>r.k==='text').at(-1).style.align,'j');cases++;
const repeated=R.read(rtf('\\qd A\\qd B'),E,T);assert.equal(repeated.warnings.filter(w=>w.startsWith('Distributed RTF')).length,1);cases++;
console.log('PASS:',cases,'RTF distributed fallback checks, group/reset/hidden/destination semantics and legacy structured-reader agreement');
