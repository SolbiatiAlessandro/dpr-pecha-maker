import {writeNativeContent} from './native-annotation-export.js';
import {writeNativeTemplate} from './native-template.js';

// PXP 0.6 shares PXC's font table, NON-BODY and checksummed body. The native
// full-document writer inserts an INI template between NON-BODY and body.
export function writeNativeDocument(doc) {
  const content=writeNativeContent(doc,{documentImages:true}),layout=writeNativeTemplate(doc);
  const parsed=Pxp.parse(content.bytes,LEGACY_TABLE);
  const numberFont=content.numberFontIndex;
  if(!Number.isInteger(numberFont)||!parsed.fonts[numberFont])throw Error('Native page-number font is missing.');
  const template='\n'+layout.text.slice(layout.text.indexOf('[PageSetup]')).replace(/\r\n/g,'\n')
    .replace('[PechaAnnotation]\n','[PechaAnnotation]\nPageNumFIndex='+numberFont+'\n');
  const embedded=new TextEncoder().encode('[START TEMPLATE]\n'+template+'[END TEMPLATE]\n');
  const split=parsed.nonBody.end,bytes=new Uint8Array(content.bytes.length+embedded.length);
  bytes.set(content.bytes.subarray(0,split));bytes[3]=112; // .pxc → .pxp
  bytes.set(embedded,split);bytes.set(content.bytes.subarray(split),split+embedded.length);
  // Replace partial-file scope notices; retain conversion/precision warnings.
  const warnings=[
    'Experimental Windows document: opening, fonts and printed geometry still need verification. Keep a full web save.',
    'Text, annotations, automatic marks and global layout are exported. Web print options, kerning preferences, per-text sections and reusable style definitions are not preserved.',
    'The Arabic number font is included in the native font table. Tibetan folio font selection remains a Windows preference; compare font metrics and line breaks there.',
    ...content.warnings.filter(w=>!w.startsWith('Experimental Windows content:')&&!w.startsWith('Body text and automatic marks are exported.')),
    ...layout.warnings.filter(w=>!w.startsWith('Experimental native template:')&&!w.startsWith('Layout only:'))
  ];
  if(parsed.fonts[numberFont]!==doc.number.font)
    warnings.push('The Arabic number font '+doc.number.font+' is exported as '+parsed.fonts[numberFont]+'. Keep the web save to retain the selected font.');
  return {bytes,warnings:[...new Set(warnings)]};
}
