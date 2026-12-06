import { paperMargins } from "./paper.js";
import {sectionAt} from './dpr-settings.js';
import { sanitizeHTML } from './document.js';
export const annotationSets = ['title.front','title.back','fancy.front','fancy.back','body.front','body.back'];
export const annotationPositions = {inL:'Inside left',inR:'Inside right',outL:'Outside left',outR:'Outside right'};
export function newAnnotations() {
  return {outsideLeft:0,outsideRight:0,sets:Object.fromEntries(annotationSets.map(key=>[key,Object.fromEntries(Object.keys(annotationPositions).map(pos=>[pos,{enabled:false,html:'',lowerHtml:'',size:20,inset:.2}]))]))};
}
export function annotationHTML(html, preserveWhitespace = false) {
  const host=document.createElement('div');host.innerHTML=sanitizeHTML(String(html));
  for(const image of host.querySelectorAll('[data-inline-image]'))image.remove();
  for(const br of host.querySelectorAll('br'))br.replaceWith(' ');
  for(const block of [...host.querySelectorAll('p,div')].reverse()) {
    const nodes=[...block.childNodes];
    if(block.nextSibling)nodes.push(document.createTextNode(' '));
    if(block.style.cssText){const span=document.createElement('span');span.style.cssText=block.style.cssText;span.append(...nodes);block.replaceWith(span);}else block.replaceWith(...nodes);
  }
  for(const node of host.querySelectorAll('*')) { node.style.removeProperty('font-size');node.style.removeProperty('text-align');node.removeAttribute('data-hard-break');if(!node.style.cssText)node.removeAttribute('style'); }
  const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT);let node;
  while((node=walker.nextNode()))node.data=node.data.replace(/[\r\n\t\u2028\u2029]/g,' ');
  for(const element of host.querySelectorAll('[style]'))if(!element.getAttribute('style').trim())element.removeAttribute('style');
  // Empty pasted blocks should not become visible annotations.
  return host.textContent.trim() ? (preserveWhitespace ? host.innerHTML : host.innerHTML.trim()) : '';
}
export function normalizeAnnotations(value) {
  const a=newAnnotations();if(value===undefined)return a;
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid annotations.');
  for(const key of ['outsideLeft','outsideRight'])if(value[key]!==undefined){if(!Number.isFinite(value[key])||value[key]<0||value[key]>3)throw Error('Outside annotation space must be between 0 and 3 inches.');a[key]=value[key];}
  for(const key of annotationSets)for(const pos of Object.keys(annotationPositions)) {
    const source=value.sets?.[key]?.[pos];if(source===undefined)continue;
    if(!source||typeof source!=='object')throw Error('Invalid annotation position.');
    const slot=a.sets[key][pos];slot.enabled=source.enabled===true;
    for(const field of ['html','lowerHtml'])if(source[field]!==undefined){if(typeof source[field]!=='string'||source[field].length>100000)throw Error('Annotation text is too long.');slot[field]=annotationHTML(source[field]);}
    for(const [field,min,max]of[['size',4,72],['inset',0,3]])if(source[field]!==undefined){if(!Number.isFinite(source[field])||source[field]<min||source[field]>max)throw Error(`Annotation ${field} must be between ${min} and ${max}.`);slot[field]=source[field];}
  }
  return a;
}
export function annotationBox(doc,type) {
  const left=doc.pecha ? doc.annotations?.outsideLeft||0 : 0,right=doc.pecha ? doc.annotations?.outsideRight||0 : 0;
  const squeeze=doc.pecha && type?.squeezeOn ? type.squeeze : 0;
  const m = paperMargins(doc.paper);
  return {left:(m.left+left+squeeze)*96,right:(doc.paper.width-m.right-right-squeeze)*96,width:(doc.paper.width-m.left-m.right-left-right-2*squeeze)*96,inset:squeeze*96};
}
export function renderAnnotations(paper,doc,type,index) {
  if(!doc.pecha)return;
  const set=doc.annotations?.sets[`${type}.${index%2?'back':'front'}`];if(!set)return;
  const m=paperMargins(doc.paper),box=annotationBox(doc,doc.types[type]),top=m.top*96+box.inset,height=doc.height*96-2*box.inset;
  for(const [pos,slot]of Object.entries(set)) {
    if(!slot.enabled)continue;
    if(pos.startsWith('in') && doc.volume?.labels && sectionAt(doc,index))continue;
    const right=pos.endsWith('R'),inside=pos.startsWith('in');
    const edge=inside ? right?box.right:box.left : right?(doc.paper.width-m.right)*96:m.left*96;
    const x=edge+(right?-1:1)*slot.inset*96;
    const add=(html,lower=false)=>{
      if(!html)return;
      const anchor=document.createElement('div');anchor.className='pecha-annotation';anchor.dataset.position=pos+(lower?'-lower':'');
      Object.assign(anchor.style,{position:'absolute',left:x+'px',top:(top+height/2)+'px',fontFamily:doc.font,fontSize:slot.size+'pt',lineHeight:'1',whiteSpace:'pre',pointerEvents:'none'});
      const text=document.createElement('span');text.innerHTML=html;text.style.display='block';
      // Original annotation escapement is 2700 on the left, 900 on the right:
      // downward and upward reading respectively. Keep the text on the same
      // side of its inset anchor; exact native baseline metrics remain unverified.
      anchor.style.transform=`rotate(${right?-90:90}deg)`;
      text.style.transform='translate(-50%, -100%)';
      if(pos==='inL'&&index%2===0){
        // Original front notes use .08in at the top and .06in at the bottom,
        // truncated to device units. Our document space is 96 CSS units/in.
        const padding=Math.trunc(96*(lower?.06:.08));
        anchor.style.top=(top+(lower?height-padding:padding))+'px';
        text.style.transform=`translate(${lower?'-100%':'0'}, -100%)`;
      }
      anchor.append(text);paper.append(anchor);
    };
    add(slot.html);if(pos==='inL'&&index%2===0)add(slot.lowerHtml,true);
  }
}
