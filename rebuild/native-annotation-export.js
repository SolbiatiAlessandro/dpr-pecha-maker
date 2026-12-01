import {primaryFont} from './document.js';
import {annotationFile,applyAnnotationFile} from './annotation-file.js';
import {annotationSets,annotationPositions} from './annotations.js';
import {readNativeAnnotations} from './native-annotations.js';

// Adapt rendered rich notes to the existing independently tested native encoder.
// No body text or legacy markup parser is involved in this partial-file export.
export function writeNativeAnnotations(doc) {
  const a=annotationFile(doc);applyAnnotationFile(doc,a);
  const warnings=new Set();
  const host=document.createElement('div');
  host.style.cssText='position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;color:black';
  host.style.fontFamily=doc.font;document.body.append(host);
  function runs(html) {
    host.innerHTML=html;
    const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT),result=[];
    while(walker.nextNode()){
      const node=walker.currentNode,s=getComputedStyle(node.parentElement);
      let underline=false,strike=false;
      for(let p=node.parentElement;p&&p!==host;p=p.parentElement){
        const css=getComputedStyle(p);underline||=css.textDecorationLine.includes('underline');strike||=css.textDecorationLine.includes('line-through');
        if(['SUP','SUB'].includes(p.tagName))warnings.add('Subscript and superscript positioning are not stored in native annotations.');
      }
      const rgb=s.color.match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?\s*\)$/);
      if(!rgb)throw Error('A note color cannot be represented in native RGB.');
      const alpha=rgb[4]===undefined?1:+rgb[4];
      if(alpha!==1)warnings.add('Transparent annotation colors are flattened against white.');
      const style={family:s.fontFamily,weight:+s.fontWeight,italic:/italic|oblique/.test(s.fontStyle),underline,strike,color:'#'+rgb.slice(1,4).map(v=>Math.round(+v*alpha+255*(1-alpha)).toString(16).padStart(2,'0')).join('')};
      const previous=result.at(-1);
      if(previous&&JSON.stringify(previous.style)===JSON.stringify(style))previous.s+=node.data;
      else result.push({k:'text',s:node.data,style});
    }
    return result;
  }
  try {
    const notes={outLeft:a.annotations.outsideLeft,outRight:a.annotations.outsideRight,sets:{}};
    for(const [i,set]of annotationSets.entries()){
      const source=a.annotations.sets[set],target=notes.sets[set]={};
      for(const pos of Object.keys(annotationPositions)){
        const slot=source[pos];target[pos]={text:runs(slot.html),rich:true,on:slot.enabled,size:slot.size,inset:slot.inset};
        if(slot.lowerHtml&&(pos!=='inL'||i%2))warnings.add('Only front inside-left lower notes have a native slot; other stored lower notes are omitted.');
      }
      const slot=source.inL;target.inB={...target.inL,text:i%2?'':runs(slot.lowerHtml)};
    }
    const legacy={font:doc.font,notes,
      folio:{...a.folio,onTitle:a.folio.title,angle:-90,rhino:runs(a.folio.rhinoHtml),rhinoRich:true},
      pageNum:{...a.number,on:a.number.start!==0,onTitle:a.number.title,angle:a.number.angle===0?0:-90}};
    const adapter={primaryFont,fontToken:name=>typeof name==='string'&&name.trim()&&!/[;\x00-\x1f\x7f-\x9f]/.test(name),parseStream:r=>r,fontFor:(d,r,size)=>({...r.style,size})};
    const spacing=[a.annotations.outsideLeft,a.annotations.outsideRight,a.folio.inset,a.number.inset,...Object.values(a.annotations.sets).flatMap(set=>Object.values(set).map(slot=>slot.inset))];
    if(spacing.some(n=>+n.toFixed(6)!==n))warnings.add('Annotation spacing is rounded to six decimal places in native files.');
    const result=Pxp.writeAnnotations(legacy,adapter,LEGACY_TABLE);
    // Validate precision changes against the receiving geometry before download.
    readNativeAnnotations(result.bytes,doc);
    if(doc.volume?.sections.length)warnings.add('Texts in volume are omitted; global annotation and numbering settings are exported.');
    return {bytes:result.bytes,warnings:[...new Set([...result.warnings,...warnings])]};
  } finally {host.remove();}
}
