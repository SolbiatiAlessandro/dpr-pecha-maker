export const inlineClipboardType = 'application/x-pechamaker-inline';
export function defaultInlineImage(asset) {
  return {id:crypto.randomUUID(),asset:asset.id,scale:100,above:Math.round(asset.height/asset.dpiY*25)/100,space:.03,addTibetan:true,ignoreDpi:false};
}
export function inlineGeometry(doc,p,asset) {
  return {width:asset.width/(p.ignoreDpi?96:asset.dpiX)*p.scale/100*96,height:asset.height/(p.ignoreDpi?96:asset.dpiY)*p.scale/100*96,up:(p.above+(p.addTibetan?doc.line.raise:0))*96,space:p.space*96};
}
export function inlineMarkup(id) { return `<span data-inline-image="${id}">\ufffc</span>`; }
export function hydrateInlineImages(root,doc) {
  for(const span of root.querySelectorAll('[data-inline-image]')) {
    const p=doc.inlineImages?.find(p=>p.id===span.dataset.inlineImage),asset=doc.imageAssets.find(a=>a.id===p?.asset);
    if(!asset){span.remove();continue;}
    const g=inlineGeometry(doc,p,asset);span.className='inline-image';span.contentEditable='false';span.setAttribute('role','img');span.setAttribute('aria-label','Inline image');span.title='Right-click to adjust image';
    Object.assign(span.style,{display:'inline-block',position:'relative',width:g.width+'px',height:'0px',lineHeight:'0px',fontSize:'0px',verticalAlign:'baseline',marginLeft:g.space+'px',marginRight:g.space+'px'});
    const img=document.createElement('img');img.src=asset.data;img.alt='';img.draggable=false;
    Object.assign(img.style,{position:'absolute',left:'0',top:-g.up+'px',width:g.width+'px',height:g.height+'px',maxWidth:'none'});
    const marker=document.createElement('span');marker.className='inline-image-marker';marker.textContent='\ufffc';marker.style.fontSize='0px';
    span.replaceChildren(img,marker);
  }
}
