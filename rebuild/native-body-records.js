import {bodyHTML} from './native-body.js';

// Bounded retained-body provenance; supported transactions revalidate it. Never
// trust a saved HTML snapshot: re-project the validated records on every use.
export function normalizeNativeBody(value,doc,sanitize) {
  if(typeof Pxp==='undefined'||typeof LEGACY_TABLE==='undefined')return null;
  const parsed=Pxp.nativeBodySource(value,LEGACY_TABLE);
  if(!parsed||doc.inlineImages.length||doc.volume.sections.length)return null;
  const root=document.createElement('div');root.innerHTML=doc.html;
  if(root.querySelector('[data-text-style],[data-section-start]'))return null;
  try {
    const warnings=new Set(),html=bodyHTML({body:parsed.bytes,fonts:parsed.fonts,fontCharsets:parsed.fontCharsets},{size:parsed.source.size},warnings,{lines:[]});
    if([...warnings].some(w=>w!=='Text without a stored size uses the receiving document body size.'))return null;
    // A native full-file reopen uses the 12pt fallback for unstored sizes.
    // Keep the existing exporter responsible for making a nondefault inherited
    // size explicit, rather than retaining a stream that would reopen smaller.
    if(parsed.source.size!==12&&warnings.has('Text without a stored size uses the receiving document body size.'))return null;
    return sanitize(html)===doc.html?parsed.source:null;
  } catch {return null;}
}

export function captureNativeBody(parsed,size) {
  if(!parsed.body.length||parsed.body.length>65536)return null;
  const fonts=Object.keys(parsed.fonts).map((key,i)=>+key===i?{name:parsed.fonts[key],charset:parsed.fontCharsets[key]??0}:null);
  const tokens=[];
  for(let i=0;i<parsed.body.length;){
    const length=[17,19,20].includes(parsed.body[i])?6:1;
    tokens.push({id:'n'+i,bytes:Array.from(parsed.body.subarray(i,i+length))});i+=length;
  }
  return {v:1,size,fonts,tokens};
}
