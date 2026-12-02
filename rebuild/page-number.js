import {annotationBox} from './annotations.js';
import {paperMargins} from './paper.js';

// Original 2.9 drawing code uses a baseline, not a CSS top edge. Browser font
// metrics replace GDI metrics; device rounding and physical parity remain open.
export function positionPageNumber(paper, doc) {
  const number=paper.querySelector('.page-number');
  if(!number || !paper.offsetWidth)return;
  Object.assign(number.style,{left:'0px',top:'0px',right:'auto',transform:'none'});
  const scale=paper.getBoundingClientRect().width/paper.offsetWidth;
  if(!scale)return;
  const probe=document.createElement('span');
  probe.style.cssText='display:inline-block;width:0;height:0;padding:0;margin:0;border:0;font-size:0;line-height:0;vertical-align:baseline';
  number.prepend(probe);
  const bounds=number.getBoundingClientRect();
  const baseline=(probe.getBoundingClientRect().top-bounds.top)/scale;
  probe.remove();
  const width=bounds.width/scale,style=getComputedStyle(number);
  const context=document.createElement('canvas').getContext('2d');
  context.font=`${style.fontSize} ${style.fontFamily}`;
  const descent=context.measureText(number.textContent).fontBoundingBoxDescent ?? Math.max(0,bounds.height/scale-baseline);
  const type=doc.types[paper.dataset.type],box=annotationBox(doc,type);
  const top=paperMargins(doc.paper).top*96+box.inset;
  const bottom=top+doc.height*96-2*box.inset;
  const gap=type.style==='double'?doc.doubleGap*96:0;
  const rotated=doc.number.angle===90;
  const x=box.right-gap-(.04+doc.number.inset)*96-(rotated?0:width);
  const y=doc.number.position==='center'
    ? (top+bottom)/2+(rotated?width/2:descent)
    : bottom-gap-.05*96;
  Object.assign(number.style,{
    left:x+'px',top:(y-baseline)+'px',
    transformOrigin:`0px ${baseline}px`,transform:rotated?'rotate(-90deg)':'none',
  });
}

export function copyPageNumber(source,target) {
  const from=source.querySelector('.page-number'),to=target.querySelector('.page-number');
  if(from && to)to.style.cssText=from.style.cssText;
}
