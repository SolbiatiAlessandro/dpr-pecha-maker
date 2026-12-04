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
  const at=boundaryIndex(source,tokenId);if(at<0)return null;
  const inserted=encodeInsertion(source,at,text);if(!inserted)return null;
  const candidate={...source,tokens:[...source.tokens.slice(0,at),...inserted,...source.tokens.slice(at)]};
  return projectTransaction(doc,candidate,tokenId);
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
  const at=boundaryIndex(source,tokenId);if(at<0)return null;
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
  return projectTransaction(doc,{...source,tokens},tokens[nextAt]?.id??'end');
}


function boundaryIndex(source,tokenId) {
  if(tokenId==='end')return source.tokens.at(-1)?.bytes[0]>=32||source.tokens.at(-1)?.bytes[0]===20?source.tokens.length:-1;
  const at=source.tokens.findIndex(t=>t.id===tokenId),target=source.tokens[at]?.bytes;
  return target&&(target[0]>=32||target[0]===17&&target[1]!==72)?at:-1;
}


function encodeInsertion(source,at,text,idSource=source) {
  let font=0;for(const t of source.tokens.slice(0,at))if(t.bytes[0]===17&&t.bytes[1]===32)font=t.bytes[2];
  const words=alphabet(source.fonts[font]),encoded=[];let rest=text;
  while(rest){const match=words.find(([s])=>rest.startsWith(s));if(!match)return null;encoded.push(match[1]);rest=rest.slice(match[0].length);}
  let id=idSource.tokens.reduce((max,t)=>Math.max(max,Number(t.id.slice(1))),0);
  if(id+encoded.length>9999999999)return null;
  return encoded.map(byte=>({id:'n'+(++id),bytes:[byte]}));
}

// Compose selected deletion/cleanup and insertion at its surviving boundary.
// New Unicode text must round-trip in the font active before that boundary;
// pending browser formatting invalidates provenance before reaching this path.
export function nativeTextReplacement(doc,anchor,focus,text) {
  if(typeof text!=='string'||text.length>256||/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(text)||typeof Intl.Segmenter!=='function')return null;
  if(!anchor||!focus||anchor.block===focus.block&&anchor.offset===focus.offset)return null;
  const [start,end]=anchor.block<focus.block||anchor.block===focus.block&&anchor.offset<focus.offset?[anchor,focus]:[focus,anchor];
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source)return null;
  const startId=nativeCaretBoundary(doc,start,sanitizeHTML),endId=nativeCaretBoundary(doc,end,sanitizeHTML);
  if(!startId||!endId)return null;
  const from=boundaryIndex(source,startId),to=boundaryIndex(source,endId);
  if(from<0||to<=from)return null;
  const selected=source.tokens.slice(from,to);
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
