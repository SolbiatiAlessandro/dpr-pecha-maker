const assert=require('node:assert/strict'),P=require('../src/pxp'),T=require('../src/legacy-table');
const source={v:1,font:'TibetanMachine',charset:2,glyphs:[33,180,[19,'TibetanMachine',2,180,27],33,180]},original=JSON.stringify(source);
assert.equal(P.nativeGlyphSource(source,T).text,'ཀཀཀཀཀ');
for(let a=0;a<5;a++)for(let b=a+1;b<=5;b++){
 const slice=P.sliceNativeGlyphSource(source,a,b,T);assert.equal(slice.text,'ཀ'.repeat(b-a));assert.deepEqual(slice.source,{...source,glyphs:source.glyphs.slice(a,b)});
}
assert.equal(JSON.stringify(source),original);
const stack={v:1,font:'TibetanMachineSkt1',charset:0,glyphs:[33,33]},word=P.nativeGlyphSource({...stack,glyphs:[33]},T).text;
assert.equal(word,'ཀྐ');assert.equal(P.sliceNativeGlyphSource(stack,1,2,T),null);assert.equal(P.sliceNativeGlyphSource(stack,0,1,T),null);assert.equal(P.sliceNativeGlyphSource(stack,1,4,T),null);assert.deepEqual(P.sliceNativeGlyphSource(stack,2,4,T),{text:word,source:{...stack,glyphs:[33]}});
for(const [a,b]of [[-1,2],[0,6],[2,1],[1,1],[0,Infinity],[0,NaN],[.5,1],['0',1]])assert.equal(P.sliceNativeGlyphSource(source,a,b,T),null);
assert.equal(P.sliceNativeGlyphSource({...source,glyphs:[17]},0,1,T),null);
const astralTable={Example:{33:'😀x',34:'a'}},astral={v:1,font:'Example',charset:0,glyphs:[33,34]};assert.equal(P.sliceNativeGlyphSource(astral,1,3,astralTable),null);assert.equal(P.sliceNativeGlyphSource(astral,2,3,astralTable),null);assert.equal(P.sliceNativeGlyphSource(astral,0,3,astralTable).text,'😀x');
console.log('PASS: exact offset slicing of equal-Unicode aliases and ST payloads; multi-codepoint/surrogate boundary rejection; invalid ranges/records; source isolation.');
