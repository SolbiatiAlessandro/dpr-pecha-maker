import {nativeGlyphAttribute} from './native-glyphs.js';

// The original recognition path keys by case-folded name AND charset. This
// bounded set has independent Unicode mappings; a Jomolhari display face alone
// is not evidence of original font identity. Other families remain unsupported.
export function adjustableTccSource(source) {
  return source?.charset===0 && /^(?:TibetanMachine|TibetanClassic|TibetanChogyal)(?:Skt[1-4])?$/i.test(source.font);
}

// Disposable paint offset, not character formatting. Relative positioning does
// not change line boxes or horizontal advances. The normal HTML sanitizer strips
// these view-only properties before save, export or the next editing transaction.
export function applyTibetanTextAdjustment(root,doc) {
  const raise=doc.line?.raise;
  if(!Number.isFinite(raise)||!raise||Math.abs(raise)>2)return 0;
  let count=0;
  for(const span of root.querySelectorAll('span[data-native-glyphs]')){
    if(span.querySelector('[data-native-glyphs],[data-inline-image],[data-hard-shad]'))continue;
    const attr=nativeGlyphAttribute(span.dataset.nativeGlyphs,span.textContent);
    if(!attr||!adjustableTccSource(JSON.parse(attr)))continue;
    span.style.position='relative';span.style.top=(-raise)+'in';
    span.dataset.tibetanAdjustment='true';count++;
  }
  return count;
}

// Line rules group by the unshifted layout baseline while retaining painted
// rectangles for ink geometry. Nested Rinchen display spans inherit this offset.
export function tibetanPaintShift(element) {
  let shift=0;
  for(let node=element;node&&node.tagName!=='P';node=node.parentElement)
    if(node.dataset?.tibetanAdjustment==='true')shift+=parseFloat(getComputedStyle(node).top)||0;
  return shift;
}
