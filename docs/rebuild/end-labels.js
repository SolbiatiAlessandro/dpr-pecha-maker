import {annotationBox} from './annotations.js';
import {paperMargins} from './paper.js';

// Only DPR text names are fitted. Original number sizes/insets remain authored
// settings; impossible geometry is reported rather than clipping or deleting ink.
export function fitEndLabels(paper, doc) {
  delete paper.dataset.endLabelWarning;
  const labels=[...paper.querySelectorAll('.text-end-label')];
  if(!labels.length || !paper.offsetWidth)return;
  const t=doc.types[paper.dataset.type],box=annotationBox(doc,t);
  const pad=Math.max(4,t.style==='double'?doc.doubleGap*96+2:4);
  const top=paperMargins(doc.paper).top*96+box.inset+pad;
  const height=doc.height*96-2*box.inset-2*pad;
  const bounds=paper.getBoundingClientRect(),scale=bounds.width/paper.offsetWidth;
  if(!scale)return;
  const rect=node=>{const b=node.getBoundingClientRect();return {left:(b.left-bounds.left)/scale,right:(b.right-bounds.left)/scale,top:(b.top-bounds.top)/scale,bottom:(b.bottom-bounds.top)/scale};};
  const ink=node=>{const b=rect(node);if(node.textContent){const r=document.createRange();r.selectNodeContents(node);const a=rect(r);b.left=Math.min(b.left,a.left);b.right=Math.max(b.right,a.right);b.top=Math.min(b.top,a.top);b.bottom=Math.max(b.bottom,a.bottom);}return b;};
  const numbers=[...paper.querySelectorAll('.folio-number,.page-number')].map(ink);
  let failed=false;
  for(const label of labels){
    const left=label.classList.contains('left')?box.left+pad:box.right-t.outer*96+pad;
    const right=label.classList.contains('left')?box.left+t.outer*96-pad:box.right-pad;
    let intervals=[[left,right]];
    for(const n of numbers){
      if(n.bottom<=top||n.top>=top+height)continue;
      intervals=intervals.flatMap(([a,b])=>n.right+2<=a||n.left-2>=b?[[a,b]]:[[a,Math.min(b,n.left-2)],[Math.max(a,n.right+2),b]].filter(([x,y])=>y>x));
    }
    const lane=intervals.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0]||[left,left];
    const cx=(lane[0]+lane[1])/2,cy=top+height/2;
    const place=size=>{
      Object.assign(label.style,{fontSize:size+'pt',lineHeight:'1.5',width:Math.max(1,height)+'px',left:cx+'px',top:cy+'px'});
      const b=ink(label);
      label.style.left=cx+(cx-(b.left+b.right)/2)+'px';
      label.style.top=cy+(cy-(b.top+b.bottom)/2)+'px';
      return b.right-b.left<=lane[1]-lane[0]+.05&&b.bottom-b.top<=height+.05;
    };
    let size=doc.volume.labelSize;
    if(!place(size)){
      let lo=4,hi=size;
      if(place(lo)){for(let i=0;i<10;i++){const mid=(lo+hi)/2;if(place(mid))lo=mid;else hi=mid;}size=Math.floor(lo*100)/100;}
      else{size=4;failed=true;}
      place(size);
    }
    label.dataset.fittedSize=String(size);
    // Flag number overflow too when it shares a named end box. Names must not
    // hide an existing folio problem merely by moving out of its way.
    for(const n of numbers)if(n.right>left&&n.left<right&&(n.top<top-pad-.5||n.bottom>top+height+pad+.5||n.left<left-pad-.5||n.right>right+pad+.5))failed=true;
  }
  if(failed)paper.dataset.endLabelWarning='true';
}
export function endLabelWarning(root) {
  const pages=[...root.querySelectorAll('[data-end-label-warning]')].map(p=>p.dataset.page);
  return pages.length?`End-box text does not fit on page${pages.length===1?'':'s'} ${pages.slice(0,8).join(', ')}${pages.length>8?'…':''}. Widen the end boxes, shorten names or reduce number size before printing.`:'';
}
export function copyEndLabels(source, target){
  const from=source.querySelectorAll('.text-end-label'),to=target.querySelectorAll('.text-end-label');
  from.forEach((label,i)=>{if(to[i]){to[i].style.cssText=label.style.cssText;to[i].dataset.fittedSize=label.dataset.fittedSize;}});
}
