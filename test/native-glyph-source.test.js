const assert=require('node:assert/strict');
global.PechaImages=require('../src/images');global.Folio=require('../src/folio');
const P=require('../src/pxp'),T=require('../src/legacy-table'),E=require('../src/engine');
const source={v:1,font:'tIbEtAnMaChInE',charset:2,glyphs:[180,33,[19,'TibetanMachine',0,180,27]]};
assert.equal(P.nativeGlyphSource(source,T).text,'ཀཀཀ');
const input=[180,33,20,19,0,180,27,20],fonts={0:source.font};
assert.deepEqual(P.decodeStream(Uint8Array.from(input),fonts,T).ev,[{t:'text',s:'ཀཀཀ',font:0}]);
const decoded=P.decodeStream(Uint8Array.from(input),fonts,T,0,{0:2},{preserveGlyphs:true});
assert.deepEqual(decoded.ev[0].nativeSource,{...source,glyphs:[180,33,[19,source.font,2,180,27]]});
for(const bad of [null,{}, {...source,v:2},{...source,charset:-1},{...source,font:'missing'}, {...source,font:'constructor'}, {...source,glyphs:[17]}, {...source,glyphs:[256]}, {...source,glyphs:[1.5]}, {...source,glyphs:[[127,'TibetanMachine',0,17,127]]}, {...source,glyphs:[[127,'Georgia',0,180,127]]}, {...source,glyphs:[]}, {...source,glyphs:Array(4097).fill(180)}, {...source,stream:[17,32,1,0,0,17]}])assert.equal(P.nativeGlyphSource(bad,T),null);
const d=E.defaultDoc();d.flow=false;d.font='Jomolhari';d.text=[{k:'text',s:'ཀཀཀ',style:{family:'Jomolhari',size:18},nativeSource:source}];
const adapter={...E,parseStream:r=>Array.isArray(r)?r:E.parseStream(r),fontFor:(doc,r,size)=>r.style?.family?{family:r.style.family,size:r.style.size,weight:400,italic:false,underline:false,strike:false}:E.fontFor(doc,r,size)};
function scan(bytes,parsed){let active=0;const records=[];for(let i=0;i<bytes.length;i++){let b=bytes[i];if(b===17){if(bytes[i+1]===32)active=bytes[i+2];i+=5;}else if(b===20){records.push([parsed.fonts[active],parsed.fontCharsets[active],bytes[i+1],parsed.fonts[bytes[i+2]],parsed.fontCharsets[bytes[i+2]],bytes[i+3],bytes[i+4]]);i+=5;}else records.push([parsed.fonts[active],parsed.fontCharsets[active],b]);}return records;}
let parsed=P.parse(P.writeContent(d,adapter,T).bytes,T);
assert.deepEqual(scan(parsed.body,parsed),[[source.font,2,180],[source.font,2,33],['TibetanMachine',0,19,source.font,2,180,27]]);
assert.equal(P.decodeStream(parsed.body,parsed.fonts,T,0,parsed.fontCharsets).ev.filter(e=>e.t==='text').map(e=>e.s).join(''),'ཀཀཀ');
for(const mutation of [r=>r.s='ཀ',r=>r.style.family='Arial',r=>r.nativeSource.glyphs=[17]]){
 const copy=structuredClone(d);mutation(copy.text[0]);parsed=P.parse(P.writeContent(copy,adapter,T).bytes,T);assert(!scan(parsed.body,parsed).some(r=>r.at(-1)===180));
}
const many=P.decodeStream(Uint8Array.from(Array(4100).fill(180)),fonts,T,0,{0:2},{preserveGlyphs:true});assert.deepEqual(many.ev.map(e=>e.nativeSource.glyphs.length),[4096,4]);
console.log('PASS: optional source records, bounded validation, alias/charset/case/direct/ST preservation, font remapping and invalidation.');
