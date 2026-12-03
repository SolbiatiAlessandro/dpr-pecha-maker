const assert=require('node:assert/strict');
global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const E=require('../src/engine'),R=require('../src/rtf'),P=require('../src/pxp'),T=require('../src/legacy-table');
const input=(body,name='TibetanMachine',charset=2)=>'{\\rtf1{\\fonttbl{\\f0\\fcharset'+charset+' '+name+';}}\\f0\\fs48 '+body+'}';
const read=(s,keep=true)=>{const events=[];const result=R.read(s,E,T,null,e=>events.push(e),{preserveGlyphs:keep});return {events,result};};
const a=read(input("\\'b4\\'21")),b=read(input(String.fromCharCode(180)+'!'));
assert.deepEqual(a.events,b.events);assert.deepEqual(a.events[0].nativeSource,{v:1,font:'TibetanMachine',charset:2,glyphs:[180,33]});assert.equal(P.nativeGlyphSource(a.events[0].nativeSource,T).text,'ཀཀ');
const plain=read(input("\\'b4\\'21"),false);assert(!plain.events[0].nativeSource);assert.deepEqual(a.result,plain.result);
for(const source of ["\\u3904\\'b4","\\uc0\\u3904","{\\v\\'b4}\\u3904?","{\\*\\annotation \\'b4}\\u3904?", "{\\upr{\\'b4}{\\*\\ud\\u3904?}}"]){const x=read(input(source));assert(x.events.every(e=>!e.nativeSource),source);assert.equal(x.events.map(e=>e.text||'').join(''),'ཀ');}
const grouped=read(input("\\'b4{\\b\\'21}\\'b4"));assert.deepEqual(grouped.events.map(e=>e.nativeSource.glyphs),[[180],[33],[180]]);assert.deepEqual(grouped.events.map(e=>e.style.bold),[false,true,false]);
assert(!read(input("\\'b4",'Arial')).events[0].nativeSource);
assert(!read(input('A','Drutsa-a')).events[0].nativeSource);
const large=read(input("\\'b4".repeat(4100)));assert.deepEqual(large.events.map(e=>e.nativeSource.glyphs.length),[4096,4]);
let checked=0;
for(const [name,map]of Object.entries(T)){const pair=Object.entries(map).find(([n,s])=>+n>=32&&+n<=255&&s&&/[\u0f00-\u0fff]/.test(s));if(!pair)continue;const x=read(input("\\'"+(+pair[0]).toString(16),name.toUpperCase(),0)),source=P.nativeGlyphSource(x.events[0].nativeSource,T);assert(source,name);assert.equal(source.text,pair[1],name);assert.deepEqual(source.source.glyphs,[+pair[0]]);checked++;}
assert.equal(checked,103);console.log('PASS: RTF optional source bytes, raw/hex aliases, 103 families, charsets, groups, hidden/destination/Unicode fallback exclusion, unchanged classic API and bounded buffers.');
