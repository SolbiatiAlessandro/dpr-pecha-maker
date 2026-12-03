// Only validated, mapped glyph records survive a web save. This is source
// identity for an unchanged run, not an instruction stream or a font asset.
import {inlineClipboardType} from './inline-images.js';

export function nativeClipboardHTML(data) {
  const packet=data.getData(inlineClipboardType);
  if(packet.length<=8000000)try{const value=JSON.parse(packet);if(typeof value.html==='string')return value.html;}catch{}
  const host=document.createElement('template');host.innerHTML=data.getData('text/html');
  for(const span of host.content.querySelectorAll('[data-native-glyphs]'))span.removeAttribute('data-native-glyphs');
  return host.innerHTML;
}
export function nativeGlyphAttribute(value,text) {
  if(typeof value!=='string'||value.length>250000||typeof Pxp==='undefined'||typeof LEGACY_TABLE==='undefined')return null;
  try{
    const parsed=Pxp.nativeGlyphSource(JSON.parse(value),LEGACY_TABLE);
    return parsed?.text===text?JSON.stringify(parsed.source):null;
  }catch{return null;}
}

// Pagination clones wrappers. Rejoin only consecutive prefix fragments of the
// same run before validation; two complete identical runs must stay distinct.
export function joinNativeGlyphFragments(root) {
  if(typeof Pxp==='undefined'||typeof LEGACY_TABLE==='undefined')return;
  for(const node of root.querySelectorAll('span[data-native-glyphs]')){
    const attr=node.dataset.nativeGlyphs;if(attr.length>250000)continue;
    let expected;try{expected=Pxp.nativeGlyphSource(JSON.parse(attr),LEGACY_TABLE)?.text;}catch{continue;}
    while(expected&&node.textContent.length<expected.length){
      const next=node.nextSibling;
      if(next?.nodeType!==1||next.tagName!=='SPAN'||next.dataset.nativeGlyphs!==attr||next.getAttribute('style')!==node.getAttribute('style')||!expected.startsWith(node.textContent+next.textContent))break;
      node.append(...next.childNodes);next.remove();
    }
  }
}
