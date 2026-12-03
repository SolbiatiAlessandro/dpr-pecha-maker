import {clone} from './document.js';
import {annotationFile,applyAnnotationFile} from './annotation-file.js';
import {newAnnotations,annotationSets,annotationPositions,annotationHTML} from './annotations.js';

export function readNativeAnnotations(bytes,current){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>1000000)throw Error('Choose a native .pxa file smaller than 1 MB.');
  // Validate the standalone envelope before the shared length-aware parser.
  const latin=new TextDecoder('iso-8859-1').decode(bytes),at=latin.indexOf('[START NON-BODY]');
  const header=/^\.pxa 0\.1 u1 u2 u3 u4 ([01]) (\d+) /.exec(latin);
  if(!header||at<0||+header[2]>251)throw Error('Not a supported native .pxa 0.1 file.');
  let rest=latin.slice(header[0].length,at);
  for(let i=0;i<+header[2];i++){
    const m=/^(\d+) (\d+) ([^\0\r\n]+)\0/.exec(rest);
    if(!m||+m[1]!==i||m[3].length>128)throw Error('Invalid native .pxa font table.');
    rest=rest.slice(m[0].length);
  }
  if(!/^\r?\n$/.test(rest))throw Error('Invalid native .pxa header separator.');
  const parsed=Pxp.parse(bytes,LEGACY_TABLE);
  if(parsed.imageBlock||parsed.body.some(b=>![10,13,32,9].includes(b))||Object.keys(parsed.template).some(k=>k!=='PechaAnnotation'))throw Error('This .pxa contains unsupported body, image or layout data.');
  const warnings=new Set(['Experimental native annotation import: compare legacy fonts, rotation and placement with the original.']);
  if(header[1]==='1')warnings.add('Inherited TCC slots use the TibetanMachine Unicode mappings; the original TCC typeface is not recorded.');
  if(Object.values(parsed.fonts).some(name=>Pxp.legacyFontName(name,LEGACY_TABLE)===null))warnings.add('Native font names are retained; unavailable fonts use browser fallbacks.');
  if(Object.values(parsed.fonts).some(name=>/^Tibetan(?:Classic|Chogyal)/i.test(name)))warnings.add('TibetanClassic/Chogyal conversion is provisional and needs comparison with the original fonts.');
  return readNativeAnnotationData(parsed,current,warnings);
}

// Shared annotation/counter scope for PXA and content-only PXC imports.
export function readNativeAnnotationData(parsed,current,warnings=new Set()){
  const v=parsed.nonBody.values,raw=parsed.nonBody.raw;
  const artifact=annotationFile(current);artifact.annotations=newAnnotations();
  // Native PXA replaces the annotation set, while omitted counters retain their
  // receiving values. Non-body controls outside this scope must not be applied.
  const known=new Set(['FolioRhinoLen','FolioRhinoEn','FolioStartNum','FolioNumTitleEn','FolioNumJyonEn','FolioNumTypeface','PageStartNum','PageNumTitleEn','PageNumTitle1stEn']);
  for(let i=0;i<6;i++)for(const pos of ['AnnoInL','AnnoInR','AnnoOutL','AnnoOutR'])for(const field of ['en','ptSz','insetF','slen'])known.add(`${pos}[${i}].${field}`);
  for(let i=0;i<3;i++)known.add(`AnnoInLL[${i}].slen`);
  if(Object.keys(v).some(k=>!known.has(k)))throw Error('Unsupported native annotation setting.');
  const rawKeys=new Set(['FolioRhinoStream']);
  for(let i=0;i<6;i++)for(const pos of ['AnnoInL','AnnoInR','AnnoOutL','AnnoOutR'])rawKeys.add(`${pos}[${i}].s`);
  for(let i=0;i<3;i++)rawKeys.add(`AnnoInLL[${i}].s`);
  if(Object.keys(raw).some(k=>!rawKeys.has(k)))throw Error('Unsupported native annotation text stream.');
  const number=(source,key)=>{if(source[key]===undefined)return undefined;if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(source[key])||!Number.isFinite(+source[key]))throw Error('Invalid native annotation '+key);return +source[key];};
  const put=(source,key,target,to,scale=1)=>{const n=number(source,key);if(n!==undefined)target[to]=n*scale;};
  const flag=(source,key,target,to)=>{const n=number(source,key);if(n!==undefined){if(![0,1].includes(n))throw Error('Invalid native annotation '+key);target[to]=!!n;}};
  const rich=bytes=>readNativeRichText(bytes,parsed,current,warnings);
  for(const [i,set]of annotationSets.entries())for(const pos of Object.keys(annotationPositions)){
    const key='Anno'+pos[0].toUpperCase()+pos.slice(1)+'['+i+']',slot=artifact.annotations.sets[set][pos];
    slot.html=rich(raw[key+'.s']);slot.enabled=!!slot.html;
    flag(v,key+'.en',slot,'enabled');put(v,key+'.ptSz',slot,'size',.75);put(v,key+'.insetF',slot,'inset');
    if(!slot.enabled && slot.size===0){
      slot.size=20;
      warnings.add('A disabled native note with zero size will use 20 pt if enabled. Its text is retained.');
    }
    if(pos==='inL'&&i%2===0)slot.lowerHtml=rich(raw[`AnnoInLL[${i/2}].s`]);
  }
  artifact.folio.rhinoEnabled=false;
  put(v,'FolioStartNum',artifact.folio,'start');
  for(const [key,to]of [['FolioNumTitleEn','title'],['FolioNumJyonEn','jyon'],['FolioRhinoEn','rhinoEnabled']])flag(v,key,artifact.folio,to);
  artifact.folio.rhinoHtml=rich(raw.FolioRhinoStream);
  put(v,'PageStartNum',artifact.number,'start');flag(v,'PageNumTitleEn',artifact.number,'title');flag(v,'PageNumTitle1stEn',artifact.number,'firstTitle');
  if(v.FolioNumTypeface!==undefined)warnings.add('The native folio typeface is replaced by the current Unicode folio rendering.');
  const a=parsed.template.PechaAnnotation||{},allowed=['AnnoOutLeftSpace','AnnoOutRightSpace','FolioNumInset','FolioNumPtSz','PageNumFIndex','PageNumInset','PageNumPtSz','PageNumCenter','PageNumAngle'];
  if(Object.keys(a).some(k=>!allowed.includes(k)))throw Error('Unsupported native annotation placement setting.');
  put(a,'AnnoOutLeftSpace',artifact.annotations,'outsideLeft');put(a,'AnnoOutRightSpace',artifact.annotations,'outsideRight');
  put(a,'FolioNumInset',artifact.folio,'inset');put(a,'FolioNumPtSz',artifact.folio,'size',.75);put(a,'PageNumInset',artifact.number,'inset');put(a,'PageNumPtSz',artifact.number,'size');
  const center=number(a,'PageNumCenter');if(center!==undefined){if(![0,1].includes(center))throw Error('Invalid native page-number position.');artifact.number.position=center?'center':'bottom';}
  const angle=number(a,'PageNumAngle');if(angle!==undefined)artifact.number.angle=angle;
  if(a.PageNumFIndex!==undefined)warnings.add('The partial file number-font index is not portable; the current font is retained.');
  if(current.volume?.sections.length)warnings.add('Texts in volume retain their own folio starts and may cover inside annotation labels.');
  applyAnnotationFile(current,artifact);
  return {annotations:clone(artifact),warnings:[...warnings]};
}

export function readNativeRichText(bytes,parsed,current,warnings=new Set(),yigo=false){
    if(!bytes?.length)return '';
    if(bytes.length>65536)throw Error('Native annotation text stream exceeds the supported limit.');
    // A truncated formatting/glyph record must never become annotation text.
    for(let i=0;i<bytes.length;i++){
      if(bytes[i]===19)throw Error('Images in native annotations are not supported.');
      if([17,20].includes(bytes[i])){if(i+5>=bytes.length||bytes[i+5]!==bytes[i])throw Error('Truncated native annotation format record.');i+=5;}
    }
    const decoded=Pxp.decodeStream(bytes,parsed.fonts,LEGACY_TABLE,0,parsed.fontCharsets,{preserveGlyphs:true});
    for(const w of decoded.warnings)warnings.add(w);
    if(Object.keys(decoded.unknown).length)warnings.add('Unconverted annotation glyphs are shown as �; check against the original.');
    const root=document.createElement('div');let state={bold:false,italic:false,underline:false,strike:false,color:'#000000'},pending='',last=null;
    const flush=()=>{if(!pending)return;const span=document.createElement('span');Object.assign(span.style,last);span.textContent=pending;root.append(span);pending='';};
    function emit(text,id,source=null){
      const name=parsed.fonts[id]||(!text.trim()?current.font:null);if(!name)throw Error('Unresolved native annotation font reference.');
      const legacy=Pxp.legacyFontName(name,LEGACY_TABLE)!==null;
      if (!legacy && Pxp.isSambhotaFont(name)) throw Error('Native Sambhota font '+name+' has no Unicode mapping. The current document is unchanged.');
      let family=legacy?'Jomolhari':name;
      if(/[;{}<>\x00-\x1f\x7f-\x9f]|url\s*\(|var\s*\(/i.test(family)){family='Times New Roman';warnings.add('An invalid native font name uses the serif fallback.');}
      const style={fontFamily:JSON.stringify(family),fontWeight:state.bold?'700':'400',fontStyle:state.italic?'italic':'normal',textDecoration:[state.underline?'underline':'',state.strike?'line-through':''].filter(Boolean).join(' ')||'none',color:state.color};
      if(source){flush();const span=document.createElement('span');Object.assign(span.style,style);span.dataset.nativeGlyphs=JSON.stringify(source);span.textContent=text;root.append(span);last=null;return;}
      if(JSON.stringify(style)!==JSON.stringify(last)){flush();last=style;}
      if(/[\r\n\t\u2028\u2029]/.test(text))warnings.add('Tabs and line breaks in annotations are flattened to spaces.');
      pending+=text.replace(/[\r\n\t\u2028\u2029]/g,' ');
    }
    let font=0;
    for(const event of decoded.ev){
      if(event.t==='text')emit(event.s,event.font,event.nativeSource);
      else if(event.t==='hardShad'){emit('།',event.font);warnings.add('Hard Shad controls in annotations use their Unicode shad character.');}
      else if(event.t==='image')throw Error('Images in native annotations are not supported.');
      else if(event.t==='hr'||event.t==='page'){emit(' ',font);warnings.add('Line and page breaks in annotations are flattened to spaces.');}
      else if(event.t==='code'){
        if(yigo&&![0x20,0x22].includes(event.op)){warnings.add('Yi-go uses native font and color codes; other embedded formatting is ignored.');continue;}
        if(event.op===0x20)font=event.a;
        else if(event.op===0x22)state.color='#'+[event.a,event.b,event.d].map(n=>n.toString(16).padStart(2,'0')).join('');
        else if(event.op>=0x23&&event.op<=0x26)state[['bold','italic','underline','strike'][event.op-0x23]]=!!event.a;
        else if(event.op===0x48){emit(' ',font);warnings.add('Tabs and line breaks in annotations are flattened to spaces.');}
        else if([0x21,0x32,0x33,0x34,0x35].includes(event.op))warnings.add('Annotation size and alignment codes use the note size and fixed placement.');
        else warnings.add('Unsupported native annotation formatting codes were ignored.');
      }
    }
    flush();return annotationHTML(root.innerHTML);
  }
