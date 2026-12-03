import {primaryFont,loadDocument} from './document.js';
import {styleDetachedText} from './dpr-settings.js';
import {materializeSectionBreaks} from './text-sections.js';
import {savedYiGo} from './yi-go.js';
import {annotationFile,applyAnnotationFile} from './annotation-file.js';
import {annotationSets,annotationPositions} from './annotations.js';
import {readNativeAnnotations} from './native-annotations.js';
import {nativeGlyphAttribute} from './native-glyphs.js';

// Both partial formats use rendered runs, never a legacy markup interpretation.
export const writeNativeAnnotations = doc => writeNativePart(doc,false);
export const writeNativeContent = (doc,imageScope={}) => writeNativePart(doc,true,imageScope);
function writeNativePart(doc,content,imageScope={}) {
  if(content){
    doc=loadDocument({...doc,yiGo:savedYiGo(doc.yiGo)});
    if(doc.pageImages.length&&!imageScope.documentImages&&(!Number.isInteger(imageScope.pageCount)||imageScope.pageCount<1))throw Error('A paginated page count is required to export content with page images. Turn off Wrap to Window and wait for fonts to finish loading.');
  }
  const a=annotationFile(doc);applyAnnotationFile(doc,a);
  const warnings=new Set();
  const host=document.createElement('div');
  host.style.cssText='position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;color:black';
  host.style.fontFamily=doc.font;host.style.fontSize=doc.size+'pt';host.style.textAlign='left';document.body.append(host);
  function styleFor(element) {
    const s=getComputedStyle(element);let underline=false,strike=false;
    for(let p=element;p&&p!==host;p=p.parentElement){
      const css=getComputedStyle(p);underline||=css.textDecorationLine.includes('underline');strike||=css.textDecorationLine.includes('line-through');
      if(['SUP','SUB'].includes(p.tagName))warnings.add('Subscript and superscript positioning are not stored in native '+(content?'content.':'annotations.'));
    }
    const rgb=s.color.match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?\s*\)$/);
    if(!rgb)throw Error('A text color cannot be represented in native RGB.');
    const alpha=rgb[4]===undefined?1:+rgb[4];
    if(alpha!==1)warnings.add('Transparent annotation or text colors are flattened against white.');
    return {family:s.fontFamily,size:parseFloat(s.fontSize)*.75,weight:+s.fontWeight,italic:/italic|oblique/.test(s.fontStyle),underline,strike,
      align:({left:'l',start:'l',right:'r',end:'r',center:'c',justify:'j'})[s.textAlign]||'l',
      color:'#'+rgb.slice(1,4).map(v=>Math.round(+v*alpha+255*(1-alpha)).toString(16).padStart(2,'0')).join('')};
  }
  function runs(html,body=false) {
    host.innerHTML=html;if(body){materializeSectionBreaks(host);styleDetachedText(host,doc);}
    const result=[];
    function text(value,element) {
      if(!value)return;
      const style=styleFor(element),previous=result.at(-1);
      if(previous?.k==='text'&&!previous.nativeSource&&JSON.stringify(previous.style)===JSON.stringify(style))previous.s+=value;
      else result.push({k:'text',s:value,style});
    }
    function walk(node) {
      if(node.nodeType===Node.TEXT_NODE){text(node.data,node.parentElement);return;}
      if(node.nodeType!==Node.ELEMENT_NODE)return;
      if(node.hasAttribute('data-native-glyphs')){
        const attr=nativeGlyphAttribute(node.dataset.nativeGlyphs,node.textContent);
        if(attr&&!node.querySelector('br,[data-inline-image],[data-hard-shad]')){
          const source=JSON.parse(attr),segments=[],kept=[],walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);let textNode,end=0,at=0,valid=true;
          while((textNode=walker.nextNode()))if(textNode.length){const style=styleFor(textNode.parentElement);segments.push({start:end,end:end+=textNode.length,style,key:JSON.stringify(style)});}
          for(const glyph of source.glyphs){
            const text=Pxp.nativeGlyphSource({...source,glyphs:[glyph]},LEGACY_TABLE).text;
            const parts=segments.filter(p=>p.start<at+text.length&&p.end>at),first=parts[0];at+=text.length;
            // Styles may split between whole glyphs. A multi-codepoint glyph
            // spanning different styles, or a changed family, must re-encode.
            if(!first||primaryFont(first.style.family)!=='Jomolhari'||parts.some(p=>p.key!==first.key)){valid=false;break;}
            const prev=kept.at(-1);
            if(prev&&JSON.stringify(prev.style)===first.key){prev.s+=text;prev.nativeSource.glyphs.push(glyph);}
            else kept.push({k:'text',s:text,style:first.style,nativeSource:{...source,glyphs:[glyph]}});
          }
          if(valid){result.push(...kept);return;}
        }
      }
      if(node.hasAttribute('data-inline-image')){if(body)result.push({k:'image',id:node.dataset.inlineImage});return;}
      if(body&&node.hasAttribute('data-hard-shad')){text('\uE00D',node);return;}
      if(node.tagName==='BR'){text(body?'\n':' ',node.parentElement);return;}
      for(const child of node.childNodes)walk(child);
    }
    if(body){
      const blocks=[...host.children];
      blocks.forEach((p,i)=>{
        if(p.dataset.hardBreak){result.push({k:'page'});return;}
        const style=styleFor(p);result.push({k:'align',align:style.align});
        if(!(p.childNodes.length===1&&p.firstChild.nodeName==='BR'))walk(p);
        if(i<blocks.length-1&&!blocks[i+1].dataset.hardBreak)text('\n',p);
      });
    }else for(const node of host.childNodes)walk(node);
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
    const adapter={primaryFont,fontToken:name=>typeof name==='string'&&name.trim()&&!/[;\x00-\x1f\x7f-\x9f]/.test(name),parseStream:r=>r,fontFor:(d,r,size)=>({...r.style,size:content?r.style.size:size})};
    const spacing=[a.annotations.outsideLeft,a.annotations.outsideRight,a.folio.inset,a.number.inset,...Object.values(a.annotations.sets).flatMap(set=>Object.values(set).map(slot=>slot.inset))];
    if(spacing.some(n=>+n.toFixed(6)!==n))warnings.add('Annotation spacing is rounded to six decimal places in native files.');
    if(content){
      const images=doc.inlineImages.map(p=>({...p,kind:'inline'}));
      const anchors={0:'outer-left',1:'inner-left',2:'text-left',4:'text-right',5:'inner-right',6:'outer-right'};
      images.push(...doc.pageImages.map(p=>({...p,kind:'page',anchor:anchors[p.slot]})));
      let yigoImage='';
      if(doc.yiGo.mode==='image'){
        yigoImage='export-yigo';while(images.some(p=>p.id===yigoImage))yigoImage+='-';
        images.push({...doc.yiGo.image,id:yigoImage,kind:'yigo'});
      }
      for(const p of images){
        const asset=doc.imageAssets.find(a=>a.id===p.asset);
        if(!asset)throw Error('An image asset is missing.');
        p.dpi=asset.dpiX;p.dpiY=asset.dpiY;
      }
      if(images.some(p=>(p.kind==='page'?[p.down,p.inward,p.margin]:[p.above,p.space]).some(n=>+n.toFixed(6)!==n)))warnings.add('Image offsets and spacing are rounded to six decimal places in native files.');
      Object.assign(legacy,{text:runs(doc.html,true),sections:[],flow:false,images,assets:doc.imageAssets,types:{body:{fontSize:doc.size}},
        shad:{enabled:doc.rinchen.enabled,yang:doc.rinchen.yang,ignoreYigo:doc.rinchen.afterYigo,titlePages:doc.rinchen.titlePages},
        dzog:{enabled:doc.dzog.enabled,rise:doc.dzog.rise,percentEnabled:doc.dzog.mode==='percent',percent:doc.dzog.percent,leftUp:doc.dzog.leftUp,rightUp:doc.dzog.rightUp},
        yigo:{enabled:doc.yiGo.enabled,text:runs(doc.yiGo.html),rich:true,image:yigoImage,fancyStart:doc.yiGo.fancy,title2:doc.yiGo.title}});
      if(!legacy.text.some(r=>r.k==='image'||r.k==='text'&&r.s.trim())&&!doc.pageImages.some(p=>imageScope.documentImages||p.page<=imageScope.pageCount))throw Error('Add body text or an image on an exported page before exporting native content.');
      if(doc.pageImages.length||yigoImage||legacy.text.some(r=>r.k==='image'))warnings.add('Native image round trips remain experimental. Keep a full web save and compare imported images with Windows.');
      if(doc.yiGo.enabled)warnings.add('The web yi-go color preference is not stored; compare automatic mark colors in Windows.');
      warnings.add(doc.nativeBody?'Original body break records are retained. Per-text labels, starts and reusable style definitions are omitted.':'Paragraph breaks are exported as hard returns. Per-text labels, starts and reusable style definitions are omitted; named styles are materialized as text formatting.');
    }
    const options={...imageScope,...(imageScope.documentImages?{numberFont:doc.number.font}:{}),nativeBody:doc.nativeBody};
    warnings.add('Edited, restyled, pasted or previously saved text without intact native source records is re-encoded from Unicode. Keep the original native file to retain those glyph choices.');
    const result=content?Pxp.writeContent(legacy,adapter,LEGACY_TABLE,null,options):Pxp.writeAnnotations(legacy,adapter,LEGACY_TABLE);
    // PXA precision changes must still fit the receiving layout.
    if(!content)readNativeAnnotations(result.bytes,doc);
    if(!imageScope.documentImages && a.number.font!=='Times New Roman')warnings.add('The Arabic number font is not stored in this native partial file; the receiving document font is retained.');
    if(doc.volume?.sections.length)warnings.add('Texts in volume are omitted; global annotation and numbering settings are exported.');
    return {...result,warnings:[...new Set([...result.warnings,...warnings])]};
  } finally {host.remove();}
}
