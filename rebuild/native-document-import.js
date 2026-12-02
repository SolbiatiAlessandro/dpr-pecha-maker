import {newDocument,validateNumberFont} from './document.js';
import {readNativeContent} from './native-content.js';
import {readNativeTemplate} from './native-template.js';
import {applyLayoutTemplate} from './layout-template.js';

export function readNativeDocument(bytes,name='Imported.pxp') {
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>12000000)throw Error('Choose a native .pxp file smaller than 12 MB.');
  const latin=new TextDecoder('iso-8859-1').decode(bytes);
  const header=/^\.pxp (0\.[56]) 0 u1 u2 u3 u4 \d+ -?\d+ \d+ /.exec(latin);
  if(!header)throw Error('Not a supported native .pxp 0.5 or 0.6 file.');
  const parsed=Pxp.parse(bytes,LEGACY_TABLE),split=parsed.nonBody.end;
  // Locate the embedded template only after length-prefixed NON-BODY streams.
  // Its original text must be validated before a parser can collapse duplicate keys.
  const start=/^(?:\r?\n)*\[START TEMPLATE\]\r?\n/.exec(latin.slice(split));
  if(!start)throw Error('Native PXP requires an embedded layout template.');
  const at=split+start[0].length;
  const end=/^\[END TEMPLATE\]\r?\n/m.exec(latin.slice(at,at+128000));
  if(!end)throw Error('Native PXP layout terminator is missing or the layout exceeds 128 KB.');
  const bodyStart=at+end.index+end[0].length;
  // Reuse strict PXC header/font/stream/checksum validation without decoding or
  // re-encoding binary text. Only the full-file wrapper and layout are removed.
  const content=new Uint8Array(split+bytes.length-bodyStart);
  content.set(bytes.subarray(0,split));content[3]=99; // .pxp → .pxc
  // The original 0.5 samples use the same font/NON-BODY framing and body
  // checksum. Adapt only this internal envelope to the strict PXC 0.6 reader.
  content[7]=54;
  content.set(bytes.subarray(bodyStart),split);
  const layout=readNativeTemplate('[File Version 0.1]\n'+latin.slice(at,at+end.index),newDocument());
  const current=applyLayoutTemplate(newDocument(),layout.template);
  const result=readNativeContent(content,current,name.replace(/\.pxp$/i,''));
  result.doc.name=name.replace(/\.pxp$/i,'');
  const warnings=[
    'Experimental native document import: compare fonts, pagination and printed geometry with Windows. Save a full web copy to retain this conversion.',
    'Native print preferences are not imported; review the current print-pass choices. Kerning and view settings use web defaults; exact native font metrics are not available.',
    ...layout.warnings.filter(w=>!w.startsWith('The template has no font table;')&&!w.startsWith('Experimental native layout import:')),
    ...result.warnings.filter(w=>!w.startsWith('Experimental native content import:'))
      .map(w=>w==='Text without a stored size uses the receiving document body size.'?'Text without a stored size uses the web default body size (12 pt).':w)
  ];
  const numberFont=parsed.template.PechaAnnotation?.PageNumFIndex;
  if(numberFont!==undefined){
    const font=parsed.fonts[Number(numberFont)];
    if(!font)throw Error('Unresolved native PXP page-number font reference.');
    if((Pxp.legacyFontName(font,LEGACY_TABLE)!==null)||parsed.fontCharsets[Number(numberFont)]===2)
      warnings.push('The native Arabic number font uses legacy or symbol glyphs; Times New Roman is substituted. Compare numeral appearance with Windows.');
    else {
      try {
        validateNumberFont(font);result.doc.number.font=font;
        warnings.push('The native Arabic number font name is retained; unavailable fonts use browser fallbacks. Compare numeral appearance before printing.');
      }
      catch {warnings.push('An invalid native Arabic number font uses Times New Roman.');}
    }
  }else warnings.push('No Arabic number font is stored; this editor uses Times New Roman.');
  warnings.push('Tibetan folio numbers use the web font; native folio font selection remains unverified.');
  return {doc:result.doc,warnings:[...new Set(warnings)]};
}
