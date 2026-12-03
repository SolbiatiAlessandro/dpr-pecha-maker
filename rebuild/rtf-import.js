import {clone, loadDocument} from './document.js';
import {pngInfo,sameImageAsset} from './page-images.js';

// Import body content into the receiving layout. Native font-choice dialogs and
// exact original import defaults still require Windows runtime verification.
export function importRTF(bytes, current, name = 'Imported.rtf') {
  const doc = clone(current), root = document.createElement('div'), pictures = [];
  if(doc.volume)doc.volume.sections=[];
  let paragraph = null, last = null;
  const warnings = new Set();
  const sourceFallback='Some RTF glyph choices were not retained: mixed Unicode/byte runs, runs above 4096 glyphs or unsupported source records are re-encoded from Unicode. Keep the original RTF.';
  const align = {l:'left',r:'right',c:'center',j:'justify'};
  function css(style) {
    return {fontFamily:JSON.stringify(style.font),fontSize:style.size+'pt',fontWeight:style.bold?'bold':'normal',
      fontStyle:style.italic?'italic':'normal',textDecoration:[style.underline?'underline':'',style.strike?'line-through':''].filter(Boolean).join(' ')||'none',color:style.color};
  }
  function block(style) {
    if (!paragraph) {paragraph = document.createElement('p');Object.assign(paragraph.style,{fontFamily:JSON.stringify(style.font),fontSize:style.size+'pt'});root.append(paragraph);last=null;}
    paragraph.style.textAlign = align[style.align];
    return paragraph;
  }
  const parsed = Rtf.read(bytes,{defaultDoc:()=>({assets:[],images:[],yigo:{image:''}}),fontToken:()=> 'serif'},LEGACY_TABLE,null,event=>{
    const {kind,style} = event;
    if (kind === 'alignment') {if(paragraph)paragraph.style.textAlign=align[style.align];return;}
    if (kind === 'page') {
      const mark=document.createElement('p');mark.dataset.hardBreak='true';root.append(mark);paragraph=null;last=null;return;
    }
    const p = block(style);
    if (kind === 'paragraph') {if(!p.childNodes.length)p.append(document.createElement('br'));paragraph=null;last=null;return;}
    if (kind === 'line') {p.append(document.createElement('br'));last=null;return;}
    if (kind === 'image') {
      const span=document.createElement('span');span.dataset.inlineImage=event.id;span.textContent='\ufffc';p.append(span);
      pictures.push({id:event.id,rise:style.rise});last=null;return;
    }
    if (style.rise) warnings.add('Raised or lowered text was imported on the normal baseline.');
    const key=JSON.stringify(css(style));
    const decoded=Pxp.nativeGlyphSource(event.nativeSource,LEGACY_TABLE);
    const source=decoded?.text===event.text?decoded.source:null;
    if(event.nativeSource&&!source)warnings.add(sourceFallback);
    // Consecutive Unicode escapes must share a text node for Tibetan shaping.
    // Keep different mapped families separate even when both display Jomolhari.
    // Mixing literal Unicode with bytes, or exceeding the source-run bound,
    // drops provenance for that display run rather than splitting a cluster.
    if(last?.key===key&&(!last.source||!source||last.source.font===source.font&&last.source.charset===source.charset)){
      last.node.firstChild.appendData(event.text);
      if(last.source&&source&&last.source.glyphs.length+source.glyphs.length<=4096){last.source.glyphs.push(...source.glyphs);last.node.dataset.nativeGlyphs=JSON.stringify(last.source);}
      else{if(last.source||source)warnings.add(sourceFallback);last.source=null;delete last.node.dataset.nativeGlyphs;}
    }
    else {const span=document.createElement('span');Object.assign(span.style,css(style));span.textContent=event.text;if(source)span.dataset.nativeGlyphs=JSON.stringify(source);p.append(span);last={key,node:span,source};}
  },{preserveGlyphs:true});
  if (parsed.unmappedFonts.length) throw Error('RTF Sambhota fonts have no Unicode mapping: '+parsed.unmappedFonts.join(', ')+'. Import was cancelled; the current document is unchanged.');
  parsed.warnings.forEach(w=>warnings.add(w));
  if(root.querySelector('[data-native-glyphs]'))warnings.add('Mapped RTF byte runs retain source glyph choices for web saves and native export. Mixed Unicode/byte runs and edited runs may be re-encoded; RTF export still uses Unicode. Compare original font appearance separately.');
  if (parsed.warnings.some(w=>/cropping/i.test(w))) throw Error('Cropped RTF pictures are not supported yet. Import was cancelled; the current document is unchanged.');
  doc.imageAssets = doc.imageAssets.filter(a=>a.id===doc.yiGo.image?.asset);
  doc.inlineImages=[];doc.pageImages=[];
  for (const event of pictures) {
    const p=parsed.doc.images.find(p=>p.id===event.id), asset=parsed.doc.assets.find(a=>a.id===p.asset);
    const original=Uint8Array.from(atob(asset.data.split(',')[1]),c=>c.charCodeAt(0));
    const rewritten=PechaImages.pngWithResolution(original,{x:p.dpi,y:p.dpiY||p.dpi});
    const info=pngInfo(rewritten);
    let binary='';for(const b of rewritten)binary+=String.fromCharCode(b);
    const data='data:image/png;base64,'+btoa(binary);
    let target=doc.imageAssets.find(a=>sameImageAsset(a,{data,...info}));
    if(!target){let i=0;while(doc.imageAssets.some(a=>a.id==='rtf-asset-'+i))i++;target={id:'rtf-asset-'+i,data,...info};doc.imageAssets.push(target);}
    doc.inlineImages.push({id:p.id,asset:target.id,scale:p.scale,above:info.height/info.dpiY*p.scale/100+event.rise/72,space:0,addTibetan:false,ignoreDpi:false});
  }
  doc.html=root.innerHTML||'<p><br></p>';
  doc.name=name.replace(/\.rtf$/i,'');doc.fontCatalog={families:[],sizes:[]};
  return {doc:loadDocument(doc),warnings:[...warnings]};
}
