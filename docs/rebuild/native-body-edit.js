import {sanitizeHTML} from './document.js';
import {bodyHTML} from './native-body.js';
import {normalizeNativeBody} from './native-body-records.js';
import {nativeFormatCodes} from './native-format-codes.js';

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

// An atomic insertion before a retained style command. Encode only text that
// round-trips in the already-active font; do not guess native keyboard maps,
// introduce font switches, or partially commit an unrepresentable string.
export function nativeTextInsertion(doc,tokenId,text) {
  if(typeof text!=='string'||!text.length||text.length>256||/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(text))return null;
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitizeHTML);if(!source)return null;
  const at=source.tokens.findIndex(t=>t.id===tokenId),target=source.tokens[at]?.bytes;
  if(!target||target[0]!==17||target[1]===72)return null;
  let font=0;for(const t of source.tokens.slice(0,at))if(t.bytes[0]===17&&t.bytes[1]===32)font=t.bytes[2];
  const words=alphabet(source.fonts[font]),encoded=[];let rest=text;
  while(rest){const match=words.find(([s])=>rest.startsWith(s));if(!match)return null;encoded.push(match[1]);rest=rest.slice(match[0].length);}
  let id=source.tokens.reduce((max,t)=>Math.max(max,Number(t.id.slice(1))),0);
  if(id+encoded.length>9999999999)return null;
  const inserted=encoded.map(byte=>({id:'n'+(++id),bytes:[byte]}));
  const candidate={...source,tokens:[...source.tokens.slice(0,at),...inserted,...source.tokens.slice(at)]};
  const parsed=Pxp.nativeBodySource(candidate,LEGACY_TABLE);if(!parsed)return null;
  try {
    const html=sanitizeHTML(bodyHTML({body:parsed.bytes,fonts:parsed.fonts,fontCharsets:parsed.fontCharsets},{size:source.size},new Set(),{lines:[]}));
    const next={...doc,html,nativeBody:candidate},valid=normalizeNativeBody(candidate,next,sanitizeHTML);if(!valid)return null;
    const events=nativeFormatCodes(next,sanitizeHTML),index=events?.findIndex(e=>e.nativeTokenId===tokenId);
    if(index===undefined||index<0)return null;
    return {html,nativeBody:valid,events,index,mark:events[index].mark};
  }catch{return null;}
}
