import {sanitizeHTML} from './document.js';
import {bodyHTML} from './native-body.js';
import {normalizeNativeBody} from './native-body-records.js';
import {nativeSourceMap,nativeCaretBoundary} from './native-format-codes.js';
import {nativeSelectedDeletion} from './native-selection.js';

const alphabets=new Map();
function alphabet(font) {
  const key=JSON.stringify(font);if(alphabets.has(key))return alphabets.get(key);
  const words=new Map();
  for(let byte=32;byte<256;byte++){
    const d=Pxp.decodeStream(Uint8Array.of(byte),{0:font.name},LEGACY_TABLE,0,{0:font.charset});
    const text=d.ev.filter(e=>e.t==='text').map(e=>e.s).join('');
    if(!d.warnings.length&&!Object.keys(d.unknown).length&&text&&!/[\x00-\x1f\x7f-\x9f\u2028\u2029�]/.test(text)&&!words.has(text))words.set(text,byte);
  }
  const result=[...words].sort((a,b)=>b[0].length-a[0].length||a[1]-b[1]);
  if(alphabets.size>=32)alphabets.delete(alphabets.keys().next().value);
  alphabets.set(key,result);return result;
}

// An atomic insertion at a retained source boundary. Encode only text that
// round-trips in the already-active font; do not guess native keyboard maps,
// introduce font switches, or partially commit an unrepresentable string.
export function nativeTextInsertion(doc,tokenId,text) {
  if(typeof text!=='string'||!text.length||text.length>256||/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(text))return null;
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source)return null;
  const at=boundaryIndex(source,tokenId,true);if(at<0)return null;
  const inserted=encodeInsertion(source,at,text);if(!inserted)return null;
  const candidate={...source,tokens:[...source.tokens.slice(0,at),...inserted,...source.tokens.slice(at)]};
  return projectTransaction(doc,candidate,tokenId);
}

// A palette click identifies a byte, not just its Unicode equivalent. Preserve
// aliases in validated existing legacy fonts. The original receiver uses ST
// for different slots 1–4, otherwise FN/byte/FN (even at EOF). Same font is
// checked first. Selections retain the visual fallback.
export function nativePaletteInsertion(doc,tokenId,name,byte,text) {
  if(typeof name!=='string'||!Number.isInteger(byte)||byte<32||byte>255||!text||typeof text!=='string')return null;
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source)return null;
  // Find Format Code supplies an exact boundary before an ST glyph record.
  // Permit that whole-record boundary only for this verified palette path.
  const at=boundaryIndex(source,tokenId,true);if(at<0)return null;
  let font=0;for(const t of source.tokens.slice(0,at))if(t.bytes[0]===17&&t.bytes[1]===32)font=t.bytes[2];
  const active=source.fonts[font],mapped=Pxp.legacyFontName(active.name,LEGACY_TABLE);
  // A Western source is retained verbatim; only the selected Tibetan byte is
  // decoded. Keep other source encodings and unmapped Sambhota guarded.
  if(mapped){if(![0,2].includes(active.charset))return null;}
  else if(active.charset!==0||Pxp.isSambhotaFont(active.name))return null;
  let target=font;
  if(mapped?.toLowerCase()!==name.toLowerCase()){
    // The web chart names a source family, not a native record index. Do not
    // guess among duplicate/charset variants or register an absent family.
    const matches=source.fonts.flatMap((f,i)=>Pxp.legacyFontName(f.name,LEGACY_TABLE)?.toLowerCase()===name.toLowerCase()?[i]:[]);
    if(matches.length!==1)return null;target=matches[0];
  }
  const selected=source.fonts[target];if(![0,2].includes(selected.charset))return null;
  const decoded=Pxp.decodeStream(Uint8Array.of(byte),{0:selected.name},LEGACY_TABLE,0,{0:selected.charset});
  if(decoded.warnings.length||Object.keys(decoded.unknown).length||decoded.ev.filter(e=>e.t==='text').map(e=>e.s).join('')!==text||/[\x00-\x1f\x7f-\x9f\u2028\u2029�]/.test(text))return null;
  const switched=target!==font,general=switched&&(target===0||target>=5);
  const bytes=general?[[17,32,target,127,127,17],[byte],[17,32,font,127,127,17]]:
    [switched?[20,127,target,byte,0,20]:[byte]];
  let id=source.tokens.reduce((max,t)=>Math.max(max,Number(t.id.slice(1))),0);if(id+bytes.length>9999999999)return null;
  const inserted=bytes.map(bytes=>({id:'n'+(++id),bytes}));
  return projectTransaction(doc,{...source,tokens:[...source.tokens.slice(0,at),...inserted,...source.tokens.slice(at)]},general?inserted[2].id:tokenId);
}

// Bracket pending formatting around inserted text, retaining the original
// suffix style and byte identities. Reuse the first matching charset-zero
// record, or register a standard Western family while retaining the source font.
export function nativeStyledTextInsertion(doc,tokenId,text,style) {
  return styledTransaction(doc,tokenId,text,style,false);
}

// Normal Font Apply/OK writes records before input. Support explicit
// mapped Tibetan or known Western/Cyrillic font/size state. Other contexts
// keep the existing deferred fallback.
export function nativeCollapsedFont(doc,tokenId,style) {
  return styledTransaction(doc,tokenId,'',style,true);
}

function styledTransaction(doc,tokenId,text,style,collapsed) {
  if(typeof text!=='string'||(!collapsed&&!text.length)||text.length>256||/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(text)||!style)return null;
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source)return null;
  const at=boundaryIndex(source,tokenId,true);if(at<0)return null;
  if((collapsed||source.tokens[at]?.bytes[0]===20)&&!supportedCaretStyle(source,at))return null;
  let font=0,size=source.size,weight=0,italic=0,underline=0,strike=0,color=[0,0,0],storedSize=false;
  for(const t of source.tokens.slice(0,at)){
    const [c,op,a,b,d]=t.bytes;if(c!==17)continue;
    if(op===32)font=a;
    else if(op===33){size=b+256*d;storedSize=true;}
    else if(op===34)color=[a,b,d];
    else if(op===35)weight=+!!a;
    else if(op===36)italic=+!!a;
    else if(op===37)underline=+!!a;
    else if(op===38)strike=+!!a;
  }
  const name=source.fonts[font].name,legacy=Pxp.legacyFontName(name,LEGACY_TABLE)!==null;
  const canonical=value=>{const e=document.createElement('span');e.style.fontFamily=value;return e.style.fontFamily.toLowerCase();};
  const family=canonical(style.fontFamily);let nextFont=font,fonts=source.fonts;
  if(family!==canonical(JSON.stringify(legacy?'Jomolhari':name))){
    // Original lookup keys by charset and case-folded name, first match wins.
    const matches=source.fonts.flatMap((f,i)=>f.charset===0&&canonical(JSON.stringify(f.name))===family?[i]:[]);
    nextFont=matches[0];
    if(nextFont===undefined){
      const standard=['Arial','Courier New','Georgia','Times New Roman'].find(n=>canonical(JSON.stringify(n))===family);
      // Registration does not re-encode existing glyphs. Mapped Tibetan needs
      // a stored size (checked below); other supported sources use known charsets.
      if(!standard||fonts.length>=240||(!legacy&&![0,204].includes(source.fonts[font].charset))||Pxp.isSambhotaFont(name))return null;
      nextFont=fonts.length;fonts=[...fonts,{name:standard,charset:0}];
    }
    const target=fonts[nextFont];
    if(target.charset!==0||Pxp.legacyFontName(target.name,LEGACY_TABLE)!==null||Pxp.isSambhotaFont(target.name))return null;
  }
  // An implicit legacy size is a web receiving size, not a stored native size.
  // Restoring it requires a separate initializer contract, so keep fallback.
  if(legacy&&!storedSize)return null;
  const match=/^([0-9]+(?:\.[0-9]+)?)(pt|px)$/.exec(style.fontSize||'');if(!match)return null;
  const pt=+match[1]*(match[2]==='px'?.75:1),nativeSize=pt/(nextFont===font&&legacy?.75:1);
  if(pt<4||pt>144||Math.abs(nativeSize-Math.round(nativeSize))>.001)return null;
  if(!['normal','400','bold','700'].includes(String(style.fontWeight))||!['normal','italic'].includes(style.fontStyle))return null;
  const decorations=String(style.textDecoration).split(/\s+/);
  if(decorations.some(x=>!['none','underline','line-through'].includes(x)))return null;
  let rgb;if(/^#[0-9a-f]{6}$/i.test(style.color||''))rgb=[1,3,5].map(i=>parseInt(style.color.slice(i,i+2),16));
  else {const m=/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(style.color||'');if(m)rgb=m.slice(1).map(Number);}
  if(!rgb||rgb.some(n=>n>255))return null;
  const current=[font,size,weight,italic,underline,strike,color],wanted=[nextFont,Math.round(nativeSize),+['bold','700'].includes(String(style.fontWeight)),+(style.fontStyle==='italic'),+decorations.includes('underline'),+decorations.includes('line-through'),rgb];
  const command=(i,v)=>i===0?[17,32,v,127,127,17]:i===1?[17,33,127,v&255,v>>8,17]:i===6?[17,34,...v,17]:[17,33+i,v,127,127,17];
  const changed=current.flatMap((v,i)=>JSON.stringify(v)===JSON.stringify(wanted[i])?[]:[i]);
  const candidate={...source,fonts};
  const inserted=encodeInsertion(candidate,at,text,source,nextFont);if(!inserted)return null;
  let id=source.tokens.reduce((n,t)=>Math.max(n,Number(t.id.slice(1))),0);
  if(id+inserted.length+2*changed.length>9999999999)return null;
  const restore=collapsed&&at===source.tokens.length?[]:[...changed].reverse();
  const fresh=bytes=>({id:'n'+(++id),bytes}),before=changed.map(i=>fresh(command(i,wanted[i]))),letters=inserted.map(t=>fresh(t.bytes)),after=restore.map(i=>fresh(command(i,current[i])));
  const tokens=[...source.tokens.slice(0,at),...before,...letters,...after,...source.tokens.slice(at)];
  return projectTransaction(doc,{...candidate,tokens},after[0]?.id??tokenId);
}

function supportedCaretStyle(source,at) {
  let font=null,size=null,weight=0,italic=0,underline=0,strike=0,color=[0,0,0];
  for(const t of source.tokens.slice(0,at)){
    const [c,op,a,b,d]=t.bytes;if(c!==17)continue;
    if(op===32)font=a;else if(op===33)size=b+256*d;else if(op===34)color=[a,b,d];
    else if(op===35)weight=+!!a;else if(op===36)italic=+!!a;else if(op===37)underline=+!!a;else if(op===38)strike=+!!a;
  }
  const face=source.fonts[font];
  if(!face||size===null||size<4||size>144||Pxp.isSambhotaFont(face.name))return null;
  const legacy=Pxp.legacyFontName(face.name,LEGACY_TABLE)!==null;
  if(!legacy&&![0,204].includes(face.charset))return null;
  return {fontFamily:JSON.stringify(legacy?'Jomolhari':face.name),fontSize:(legacy?size*.75:size)+'pt',fontWeight:weight?'bold':'normal',fontStyle:italic?'italic':'normal',textDecoration:[underline?'underline':'',strike?'line-through':''].filter(Boolean).join(' ')||'none',color:'#'+color.map(n=>n.toString(16).padStart(2,'0')).join('')};
}

export function nativeCaretFontStyle(doc,tokenId) {
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source)return null;
  const at=boundaryIndex(source,tokenId,true);return at<0?null:supportedCaretStyle(source,at);
}

// At visible EOF, supported trailing style records have no following glyph to
// carry their appearance. Resolve after them, including after save/reopen.
// Interior ambiguous boundaries, breaks, atoms and implicit state remain guarded.
export function nativeEndFontState(doc,mark) {
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source||!mark)return null;
  let tail=source.tokens.length;
  while(tail&&source.tokens[tail-1].bytes[0]===17&&source.tokens[tail-1].bytes[1]>=32&&source.tokens[tail-1].bytes[1]<=38)tail--;
  if(!tail||tail===source.tokens.length||source.tokens[tail-1].bytes.length!==1||source.tokens[tail-1].bytes[0]<32||!supportedCaretStyle(source,tail))return null;
  const end=nativeSourceMap(doc,sanitizeHTML)?.positions.at(-1);
  if(!end||end.mark.block!==mark.block||end.mark.offset!==mark.offset||(end.mark.breaks||0)!==(mark.breaks||0))return null;
  const style=supportedCaretStyle(source,source.tokens.length);return style?{tokenId:'end',style}:null;
}

// The selected FN branch always brackets the range, even for the same family,
// and removes interior FN records. Known Western bytes must decode identically
// in both fonts. The four standard Western chooser families may add a charset-0
// record; other missing families and legacy/charset conversion remain separate.
// Whole ST records keep their temporary glyph font, independent of the new
// persistent FN. Changing a selected stack's actual face is not this operation.
export function nativeSelectedFamily(doc,anchor,focus,value,affinity=null) {
  if(typeof value!=='string')return null;
  const range=selectedSourceRange(doc,anchor,focus,affinity,true);if(!range)return null;
  const {source,from,to,startId}=range;
  const canonical=value=>{const e=document.createElement('span');e.style.fontFamily=value;return e.style.fontFamily.toLowerCase();};
  const family=canonical(value),matches=source.fonts.flatMap((f,i)=>f.charset===0&&canonical(JSON.stringify(f.name))===family?[i]:[]);
  if(!family)return null;
  let fonts=source.fonts,target=matches[0];
  if(target===undefined){
    const name=['Arial','Courier New','Georgia','Times New Roman'].find(n=>canonical(JSON.stringify(n))===family);
    // Keep the existing retained-body limit, below the original 255 sentinel.
    if(!name||fonts.length>=240)return null;
    target=fonts.length;fonts=[...fonts,{name,charset:0}];
  }
  const western=i=>{const f=fonts[i];return f&&f.charset===0&&Pxp.legacyFontName(f.name,LEGACY_TABLE)===null&&!Pxp.isSambhotaFont(f.name);};
  if(!western(target))return null;
  let font=null;
  for(const t of source.tokens.slice(0,from))if(t.bytes[0]===17&&t.bytes[1]===32)font=t.bytes[2];
  if(font===null||!western(font))return null;
  const readable=new Map();
  const glyph=(index,byte)=>{
    if(!readable.has(index))readable.set(index,new Map(alphabet(fonts[index]).map(([text,code])=>[code,text])));
    return readable.get(index).get(byte);
  };
  const selected=source.tokens.slice(from,to);
  for(const t of selected){
    if(t.bytes[0]===17){
      if(t.bytes[1]<32||t.bytes[1]>38)return null;
      if(t.bytes[1]===32){font=t.bytes[2];if(!western(font))return null;}
    }else if(t.bytes[0]!==20&&(t.bytes.length!==1||!glyph(font,t.bytes[0])||glyph(font,t.bytes[0])!==glyph(target,t.bytes[0])))return null;
  }
  let id=source.tokens.reduce((n,t)=>Math.max(n,Number(t.id.slice(1))),0);if(id+2>9999999999)return null;
  const fn=i=>({id:'n'+(++id),bytes:[17,32,i,127,127,17]});
  const before=fn(target),after=fn(font);
  const tokens=[...source.tokens.slice(0,from),before,...selected.filter(t=>!(t.bytes[0]===17&&t.bytes[1]===32)),after,...source.tokens.slice(to)];
  return projectSelectedTransaction(doc,{...source,fonts,tokens},startId,after.id);
}

// Size-only selection formatting follows the original selected FS transaction:
// capture the end size, bracket the range, then remove its old FS records.
// Retain uniquely resolved or explicitly tracked glyph/grapheme ranges in one paragraph
// and one persistent font. Other selections use the visual editor's fallback.
export function nativeSelectedSize(doc,anchor,focus,value,affinity=null) {
  const range=selectedSourceRange(doc,anchor,focus,affinity,true);if(!range)return null;
  const {source,from,to,startId}=range;
  let font=0,size=source.size,storedSize=false;
  for(const t of source.tokens.slice(0,from)){
    if(t.bytes[0]!==17)continue;
    if(t.bytes[1]===32)font=t.bytes[2];
    if(t.bytes[1]===33){size=t.bytes[3]+256*t.bytes[4];storedSize=true;}
  }
  const selected=source.tokens.slice(from,to);
  if(selected.some(t=>t.bytes[0]<32&&t.bytes[0]!==20&&(t.bytes[0]!==17||t.bytes[1]<32||t.bytes[1]>38||t.bytes[1]===32&&t.bytes[2]!==font)))return null;
  const legacy=Pxp.legacyFontName(source.fonts[font].name,LEGACY_TABLE)!==null;
  // ST temporarily selects a glyph font; every selected glyph must use the
  // same native-to-web size scale as the persistent font.
  if(selected.some(t=>t.bytes[0]===20&&(Pxp.legacyFontName(source.fonts[t.bytes[2]].name,LEGACY_TABLE)!==null)!==legacy))return null;
  if(legacy&&!storedSize)return null;
  const match=/^([0-9]+(?:\.[0-9]+)?)(pt|px)$/.exec(value||'');if(!match)return null;
  const pt=+match[1]*(match[2]==='px'?.75:1),nativeSize=pt/(legacy?.75:1);
  if(pt<4||pt>144||Math.abs(nativeSize-Math.round(nativeSize))>.001)return null;
  for(const t of selected)if(t.bytes[0]===17&&t.bytes[1]===33)size=t.bytes[3]+256*t.bytes[4];
  let id=source.tokens.reduce((n,t)=>Math.max(n,Number(t.id.slice(1))),0);if(id+2>9999999999)return null;
  const fs=n=>({id:'n'+(++id),bytes:[17,33,127,n&255,n>>8,17]});
  const before=fs(Math.round(nativeSize)),after=fs(size);
  const tokens=[...source.tokens.slice(0,from),before,...selected.filter(t=>!(t.bytes[0]===17&&t.bytes[1]===33)),after,...source.tokens.slice(to)];
  return projectSelectedTransaction(doc,{...source,tokens},startId,after.id);
}

// The original selected-color branch brackets changed color and removes only
// interior FC records. Unlike size, RGB is independent of the persistent font.
// Matching uniform text can retain that native no-op. Mixed same-end colors
// still need visual normalization, so leave them to the existing fallback.
export function nativeSelectedColor(doc,anchor,focus,value,affinity=null) {
  const range=selectedSourceRange(doc,anchor,focus,affinity,true);if(!range)return null;
  const {source,from,to,startId,endId}=range,selected=source.tokens.slice(from,to);
  if(selected.some(t=>t.bytes[0]<32&&t.bytes[0]!==20&&(t.bytes[0]!==17||t.bytes[1]<32||t.bytes[1]>38)))return null;
  let rgb;
  if(/^#[0-9a-f]{6}$/i.test(value||''))rgb=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
  else {const m=/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(value||'');if(m)rgb=m.slice(1).map(Number);}
  if(!rgb||rgb.some(n=>n>255))return null;
  let color=[0,0,0],mixed=false;
  const update=t=>{if(t.bytes[0]===17&&t.bytes[1]===34)color=t.bytes.slice(2,5);};
  for(const t of source.tokens.slice(0,from))update(t);
  for(const t of selected){update(t);if((t.bytes[0]>=32||t.bytes[0]===20)&&!rgb.every((n,i)=>n===color[i]))mixed=true;}
  if(rgb.every((n,i)=>n===color[i]))return mixed?null:projectSelectedTransaction(doc,source,startId,endId);
  let id=source.tokens.reduce((n,t)=>Math.max(n,Number(t.id.slice(1))),0);if(id+2>9999999999)return null;
  const fc=rgb=>({id:'n'+(++id),bytes:[17,34,...rgb,17]});
  const before=fc(rgb),after=fc(color);
  const tokens=[...source.tokens.slice(0,from),before,...selected.filter(t=>!(t.bytes[0]===17&&t.bytes[1]===34)),after,...source.tokens.slice(to)];
  return projectSelectedTransaction(doc,{...source,tokens},startId,after.id);
}

// Only changed native effect states are bracketed. An unchanged requested
// effect may pass through if already uniform; mixed same-end normalization
// belongs to the visual fallback because the original branch leaves it alone.
export function nativeSelectedEffects(doc,anchor,focus,effects,affinity=null) {
  const names=['bold','italic','underline','strike'],entries=Object.entries(effects||{});
  if(!entries.length||entries.some(([key,value])=>!names.includes(key)||typeof value!=='boolean'))return null;
  const range=selectedSourceRange(doc,anchor,focus,affinity,true);if(!range)return null;
  const {source,from,to,startId,endId}=range,selected=source.tokens.slice(from,to);
  if(selected.some(t=>t.bytes[0]<32&&t.bytes[0]!==20&&(t.bytes[0]!==17||t.bytes[1]<32||t.bytes[1]>38)))return null;
  const state=[false,false,false,false],mixed=new Set();
  const update=t=>{if(t.bytes[0]===17&&t.bytes[1]>=35&&t.bytes[1]<=38)state[t.bytes[1]-35]=!!t.bytes[2];};
  for(const t of source.tokens.slice(0,from))update(t);
  for(const t of selected){
    update(t);
    if(t.bytes[0]>=32||t.bytes[0]===20)for(const [key,value]of entries)if(state[names.indexOf(key)]!==value)mixed.add(key);
  }
  if(entries.some(([key,value])=>state[names.indexOf(key)]===value&&mixed.has(key)))return null;
  const changed=names.flatMap((key,i)=>Object.hasOwn(effects,key)&&effects[key]!==state[i]?[i]:[]);
  if(!changed.length)return projectSelectedTransaction(doc,source,startId,endId);
  let id=source.tokens.reduce((n,t)=>Math.max(n,Number(t.id.slice(1))),0);if(id+2*changed.length>9999999999)return null;
  const command=(i,value)=>({id:'n'+(++id),bytes:[17,35+i,+value,127,127,17]});
  const before=changed.map(i=>command(i,effects[names[i]])),after=[...changed].reverse().map(i=>command(i,state[i]));
  const tokens=[...source.tokens.slice(0,from),...before,...selected.filter(t=>!(t.bytes[0]===17&&changed.includes(t.bytes[1]-35))),...after,...source.tokens.slice(to)];
  return projectSelectedTransaction(doc,{...source,tokens},startId,after[0].id);
}

// Compose independent validated edits against the same original source. This
// avoids inferring new affinity at the command boundaries created by an earlier
// edit. Only the final projection is committed, with one fresh ID allocation.
export function nativeSelectedFormat(doc,anchor,focus,{family,size,color,effects={}}={},affinity=null) {
  const parts=[];
  if(family!==undefined)parts.push(nativeSelectedFamily(doc,anchor,focus,family,affinity));
  if(size!==undefined)parts.push(nativeSelectedSize(doc,anchor,focus,size,affinity));
  if(Object.keys(effects).length)parts.push(nativeSelectedEffects(doc,anchor,focus,effects,affinity));
  if(color!==undefined)parts.push(nativeSelectedColor(doc,anchor,focus,color,affinity));
  if(!parts.length||parts.some(p=>!p))return null;
  if(parts.length===1)return parts[0];
  const range=selectedSourceRange(doc,anchor,focus,affinity,true);if(!range)return null;
  const {source,from,to,startId,endId}=range,original=new Set(source.tokens.map(t=>t.id));
  const groups=parts.map(p=>{
    const tokens=p.nativeBody.tokens,at=tokens.findIndex(t=>t.id===startId);
    return {before:tokens.slice(0,at).filter(t=>!original.has(t.id)),after:tokens.slice(at).filter(t=>!original.has(t.id)),ids:new Set(tokens.map(t=>t.id))};
  });
  const before=groups.flatMap(g=>g.before),after=[...groups].reverse().flatMap(g=>g.after);
  let id=source.tokens.reduce((n,t)=>Math.max(n,Number(t.id.slice(1))),0);
  if(id+before.length+after.length>9999999999)return null;
  const fresh=t=>({id:'n'+(++id),bytes:[...t.bytes]});
  const newBefore=before.map(fresh),newAfter=after.map(fresh);
  const tokens=[...source.tokens.slice(0,from),...newBefore,...source.tokens.slice(from,to).filter(t=>groups.every(g=>g.ids.has(t.id))),...newAfter,...source.tokens.slice(to)];
  const fonts=family!==undefined?parts[0].nativeBody.fonts:source.fonts;
  return projectSelectedTransaction(doc,{...source,fonts,tokens},startId,newAfter[0]?.id??endId);
}

function selectedSourceRange(doc,anchor,focus,affinity,allowStack=false) {
  if(!anchor||!focus||anchor.block!==focus.block||anchor.offset===focus.offset||typeof Intl.Segmenter!=='function')return null;
  const [start,end]=anchor.offset<focus.offset?[anchor,focus]:[focus,anchor];
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source)return null;
  let startId,endId;
  // Only an earlier validated formatting transaction can supply these explicit
  // endpoints. Match the complete source and both visible logical positions.
  if(affinity?.signature===JSON.stringify(source)){
    const positions=nativeSourceMap(doc,sanitizeHTML)?.positions||[];
    const matches=(id,mark)=>positions.some(p=>p.nativeTokenId===id&&p.mark.block===mark.block&&p.mark.offset===mark.offset&&(p.mark.breaks||0)===(mark.breaks||0));
    if(matches(affinity.startId,start)&&matches(affinity.endId,end)){startId=affinity.startId;endId=affinity.endId;}
  }
  if(!startId||!endId){startId=nativeCaretBoundary(doc,start,sanitizeHTML,allowStack);endId=nativeCaretBoundary(doc,end,sanitizeHTML,allowStack);}
  if(!startId||!endId)return null;
  const from=boundaryIndex(source,startId,allowStack),to=boundaryIndex(source,endId,allowStack);if(from<0||to<=from)return null;
  const host=document.createElement('div');host.innerHTML=doc.html;
  const text=host.children[start.block]?.textContent;if(text===undefined)return null;
  const edges=new Set([text.length,...[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(p=>p.index)]);
  if(!edges.has(start.offset)||!edges.has(end.offset))return null;
  return {source,from,to,startId,endId};
}

function projectSelectedTransaction(doc,candidate,startId,endId) {
  const next=projectTransaction(doc,candidate,startId);if(!next)return null;
  return {...next,selectionAffinity:{signature:JSON.stringify(next.nativeBody),startId,endId}};
}

// Shared transaction projection: the source, rendered body and navigation
// bookmark must agree before any editor state changes.
function projectTransaction(doc,candidate,tokenId) {
  const source=candidate;
  const parsed=Pxp.nativeBodySource(candidate,LEGACY_TABLE);if(!parsed)return null;
  try {
    const html=sanitizeHTML(bodyHTML({body:parsed.bytes,fonts:parsed.fonts,fontCharsets:parsed.fontCharsets},{size:source.size},new Set(),{lines:[]}));
    const next={...doc,html,nativeBody:candidate},valid=normalizeNativeBody(candidate,next,sanitizeHTML);if(!valid)return null;
    const map=nativeSourceMap(next,sanitizeHTML),position=map?.positions.find(p=>p.nativeTokenId===tokenId);
    if(!position)return null;
    return {html,nativeBody:valid,events:map.events,index:map.events.findIndex(e=>e.nativeTokenId===tokenId),mark:position.mark,nativeTokenId:tokenId};
  }catch{return null;}
}


// Normal-mode deletion retains formatting commands. Only whole graphemes that
// also align with complete source glyph records are eligible. Structural
// boundaries and ambiguous/mid-glyph positions use the ordinary editor.
export function nativeTextDeletion(doc,tokenId,direction) {
  if(![-1,1].includes(direction)||typeof Intl.Segmenter!=='function')return null;
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source)return null;
  const at=boundaryIndex(source,tokenId,true);if(at<0)return null;
  const fonts=Object.fromEntries(source.fonts.map((f,i)=>[i,f.name]));
  const charsets=Object.fromEntries(source.fonts.map((f,i)=>[i,f.charset]));
  const cache=new Map();let font=0,run=[],plain='',caret=null;
  for(let i=0;i<source.tokens.length;i++){
    const t=source.tokens[i],[c,op,a,b]=t.bytes;
    if(i===at)caret=plain.length;
    if(c===17&&op!==72){if(op===32)font=a;continue;}
    if(c!==20&&c<32){if(caret!==null)break;run=[];plain='';continue;}
    const glyphFont=c===20?a:font,byte=c===20?b:c,key=glyphFont+':'+byte;
    if(!cache.has(key))cache.set(key,Pxp.decodeStream(Uint8Array.of(byte),fonts,LEGACY_TABLE,glyphFont,charsets).ev.filter(e=>e.t==='text').map(e=>e.s).join(''));
    const text=cache.get(key);if(!text)return null;
    run.push({id:t.id,start:plain.length,end:plain.length+text.length});plain+=text;
  }
  if(at===source.tokens.length)caret=plain.length;
  if(caret===null)return null;
  const parts=[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(plain)];
  const part=parts.find(p=>direction<0?p.index+p.segment.length===caret:p.index===caret);if(!part)return null;
  const start=part.index,end=start+part.segment.length,remove=run.filter(t=>t.start>=start&&t.end<=end);
  if(!remove.length||remove[0].start!==start||remove.at(-1).end!==end)return null;
  const ids=new Set(remove.map(t=>t.id));
  const tokens=source.tokens.filter(t=>!ids.has(t.id)),nextAt=at-source.tokens.slice(0,at).filter(t=>ids.has(t.id)).length;
  // Backspace at an explicit ST cursor returns to the removed glyph, before
  // any skipped formatting commands, as the original Normal branch does.
  const caretAt=direction<0&&source.tokens[at]?.bytes[0]===20?source.tokens.findIndex(t=>ids.has(t.id)):nextAt;
  return projectTransaction(doc,{...source,tokens},tokens[caretAt]?.id??'end');
}


function boundaryIndex(source,tokenId,allowStack=false) {
  if(tokenId==='end'){
    if(source.tokens.at(-1)?.bytes[0]>=32||source.tokens.at(-1)?.bytes[0]===20)return source.tokens.length;
    // A committed Normal Font choice can end in style commands. Admit only
    // the same explicit supported state used by the visible-EOF resolver.
    let tail=source.tokens.length;
    while(tail&&source.tokens[tail-1].bytes[0]===17&&source.tokens[tail-1].bytes[1]>=32&&source.tokens[tail-1].bytes[1]<=38)tail--;
    return tail&&source.tokens[tail-1].bytes.length===1&&source.tokens[tail-1].bytes[0]>=32&&supportedCaretStyle(source,tail)&&supportedCaretStyle(source,source.tokens.length)?source.tokens.length:-1;
  }
  const at=source.tokens.findIndex(t=>t.id===tokenId),target=source.tokens[at]?.bytes;
  return target&&(target[0]>=32||target[0]===17&&target[1]!==72||allowStack&&target[0]===20)?at:-1;
}


function encodeInsertion(source,at,text,idSource=source,fontOverride=null) {
  let font=fontOverride??0;
  if(fontOverride===null)for(const t of source.tokens.slice(0,at))if(t.bytes[0]===17&&t.bytes[1]===32)font=t.bytes[2];
  const words=alphabet(source.fonts[font]),encoded=[];let rest=text;
  while(rest){const match=words.find(([s])=>rest.startsWith(s));if(!match)return null;encoded.push(match[1]);rest=rest.slice(match[0].length);}
  let id=idSource.tokens.reduce((max,t)=>Math.max(max,Number(t.id.slice(1))),0);
  if(id+encoded.length>9999999999)return null;
  return encoded.map(byte=>({id:'n'+(++id),bytes:[byte]}));
}

// Compose selected deletion/cleanup and insertion at its surviving boundary.
// New Unicode text must round-trip in the font active before that boundary;
// pending browser formatting invalidates provenance before reaching this path.
export function nativeTextReplacement(doc,anchor,focus,text,affinity=null) {
  if(typeof text!=='string'||text.length>256||/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(text)||typeof Intl.Segmenter!=='function')return null;
  if(!anchor||!focus||anchor.block===focus.block&&anchor.offset===focus.offset)return null;
  const [start,end]=anchor.block<focus.block||anchor.block===focus.block&&anchor.offset<focus.offset?[anchor,focus]:[focus,anchor];
  // Normal-mode preparation leaves a nonempty body unchanged after deletion.
  // A preceding format transaction can therefore supply replacement endpoints
  // for deletion, Windows-1252/1251 or mapped Tibetan input below. Locked/pending input is
  // excluded by the caller; unknown endpoints keep the unique-boundary contract.
  const known=affinity?selectedSourceRange(doc,anchor,focus,affinity,true):null;
  const source=known?.source||normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source)return null;
  const startId=known?.startId||nativeCaretBoundary(doc,start,sanitizeHTML,true),endId=known?.endId||nativeCaretBoundary(doc,end,sanitizeHTML,true);
  if(!startId||!endId)return null;
  const from=boundaryIndex(source,startId,true),to=boundaryIndex(source,endId,true);
  if(from<0||to<=from)return null;
  const selected=source.tokens.slice(from,to);
  let knownFont=null;
  if(known&&text){
    knownFont=0;
    for(const t of source.tokens.slice(0,from))if(t.bytes[0]===17&&t.bytes[1]===32)knownFont=t.bytes[2];
    const font=source.fonts[knownFont];
    if(!font)return null;
    const legacy=Pxp.legacyFontName(font.name,LEGACY_TABLE)!==null;
    if(legacy?![0,2].includes(font.charset):![0,204].includes(font.charset)||Pxp.isSambhotaFont(font.name))return null;
    const readable=new Set(legacy?[]:alphabet(font).map(([,byte])=>byte));
    if(selected.some(t=>t.bytes[0]===17?
      t.bytes[1]<32||t.bytes[1]>38||t.bytes[1]===32&&t.bytes[2]!==knownFont:
      legacy?t.bytes[0]!==20&&(t.bytes.length!==1||t.bytes[0]<32):
      t.bytes[0]!==20&&(t.bytes.length!==1||!readable.has(t.bytes[0]))))return null;
  }
  // Ordinary endpoints enclose complete CR/LF records (including CRLF pairs).
  // Hard page and hard-shad intervals still need separate source semantics.
  if(selected.some(t=>t.bytes[0]<32&&![9,10,13,17,20].includes(t.bytes[0])))return null;
  const host=document.createElement('div');host.innerHTML=doc.html;
  for(const point of [start,end]){
    const paragraph=host.children[point.block]?.textContent;if(paragraph===undefined)return null;
    const boundaries=new Set([0,paragraph.length,...[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(paragraph)].map(p=>p.index)]);
    if(!boundaries.has(point.offset))return null;
  }
  const result=nativeSelectedDeletion(source,from,to);if(!result)return null;
  if(knownFont!==null){
    if(!result.tokens.length)return null;
    let font=0,storedFont=false,storedSize=false;
    for(const t of result.tokens.slice(0,result.at))if(t.bytes[0]===17){
      if(t.bytes[1]===32){font=t.bytes[2];storedFont=true;}
      if(t.bytes[1]===33)storedSize=true;
    }
    // Do not infer the original layout-cache defaults for an implicit source.
    // Selected FN deletion can restore another Western family. Normal input
    // encodes in that surviving font; temporary ST glyph fonts do not route it.
    // Legacy/charset conversion still requires separate keyboard evidence.
    const western=f=>f?.charset===0&&Pxp.legacyFontName(f.name,LEGACY_TABLE)===null&&!Pxp.isSambhotaFont(f.name);
    if(!storedFont||!storedSize||font!==knownFont&&!(western(source.fonts[knownFont])&&western(source.fonts[font])))return null;
  }
  if(!result.tokens.length){
    // This importer contract is limited to unstyled font-zero/12pt source.
    // It does not model the original layout cache initializer (see parity notes).
    // Original empty-body input writes FN and FS before inserting text. Rich
    // selections and pending formatting need state this transaction lacks.
    if(!text||source.size!==12||source.tokens.some(t=>t.bytes[0]<32&&![10,13].includes(t.bytes[0])))return null;
    const max=source.tokens.reduce((n,t)=>Math.max(n,Number(t.id.slice(1))),0);
    if(max+2>9999999999)return null;
    const prefix=[{id:'n'+(max+1),bytes:[17,32,0,127,127,17]},{id:'n'+(max+2),bytes:[17,33,127,12,0,17]}];
    const after={...source,tokens:prefix},inserted=encodeInsertion(after,2,text);
    if(!inserted)return null;
    return projectTransaction(doc,{...after,tokens:[...prefix,...inserted]},'end');
  }
  const at=result.at,after={...source,tokens:result.tokens};
  // Allocate beyond the original maximum even if cleanup removed that token.
  const inserted=text?encodeInsertion(after,at,text,source):[];if(!inserted)return null;
  const tokens=[...result.tokens.slice(0,at),...inserted,...result.tokens.slice(at)];
  return projectTransaction(doc,{...source,tokens},result.tokens[at]?.id??'end');
}
