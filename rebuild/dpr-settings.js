import {anchorPattern,activeSections} from './text-sections.js';
export const roleNames={main:'Main text',commentary:'Commentary',heading:'Heading'};
export function newTextStyles(){return {baseSize:20,roles:{main:{font:'Jomolhari',scale:100,bold:false},commentary:{font:'Jomolhari',scale:85,bold:false},heading:{font:'Jomolhari',scale:130,bold:true}}};}
export function normalizeTextStyles(value){
  const d=newTextStyles();if(value===undefined)return d;
  if(!value||!Number.isFinite(value.baseSize)||value.baseSize<4||value.baseSize>72)throw Error('Base style size must be between 4 and 72 pt.');
  d.baseSize=value.baseSize;
  for(const role of Object.keys(roleNames)){
    const s=value.roles?.[role];
    if(!s||typeof s.font!=='string'||!s.font.trim()||s.font.length>256||/[;{}<>]|url\s*\(|var\s*\(/i.test(s.font)||typeof s.bold!=='boolean'||!Number.isFinite(s.scale)||s.scale<25||s.scale>200)throw Error('Each text style needs a font, a 25–200% size and a bold setting.');
    d.roles[role]={font:s.font,scale:s.scale,bold:s.bold};
  }return d;
}
export function newVolume(){return {sections:[],labels:true,labelSize:11,orientation:'legacy'};}
export function normalizeVolume(value){
  if(value===undefined)return newVolume();
  if(!value||!Array.isArray(value.sections)||value.sections.length>100||typeof value.labels!=='boolean'||!Number.isFinite(value.labelSize)||value.labelSize<4||value.labelSize>32||!['legacy','inward','outward'].includes(value.orientation))throw Error('Invalid volume settings.');
  let last=0;const anchors=new Set();
  const sections=value.sections.map(s=>{
    if(!s||typeof s.name!=='string'||!s.name.trim()||s.name.length>100||!Number.isInteger(s.start)||s.start<=last||s.start>10000||!Number.isInteger(s.folioStart)||s.folioStart<1||s.folioStart>999||!Number.isInteger(s.title)||s.title<0||s.title>99||!Number.isInteger(s.fancy)||s.fancy<0||s.fancy>100)throw Error('Text starts must be increasing whole page numbers; add a name and valid title/opening page counts.');
    const anchor=s.anchor;
    if(anchor!==undefined && (typeof anchor!=='string'||!anchorPattern.test(anchor)||anchors.has(anchor)))throw Error('Invalid or duplicate text boundary.');
    if(anchor)anchors.add(anchor);
    last=s.start;return {name:s.name.trim(),start:s.start,folioStart:s.folioStart,title:s.title,fancy:s.fancy,...(anchor?{anchor}:{})};
  });
  if(anchors.size && anchors.size!==sections.length)throw Error('All text starts must use the same boundary mode.');
  return {sections,labels:value.labels,labelSize:value.labelSize,orientation:value.orientation};
}
export function sectionAt(d,index){return activeSections(d).findLast(s=>s.start<=index+1)||null;}
export function textPage(d,index){const s=sectionAt(d,index);return s?index-s.start+1:index;}
export function stylePaper(paper,d){
  const styles=d.textStyles||newTextStyles();
  for(const [role,s] of Object.entries(styles.roles)){
    paper.style.setProperty('--'+role+'-font',s.font);
    paper.style.setProperty('--'+role+'-size',styles.baseSize*s.scale/100+'pt');
    paper.style.setProperty('--'+role+'-weight',s.bold?'700':'400');
  }
}
// Detached export/format-analysis trees do not use the editor stylesheet.
export function styleDetachedText(host,d){
  const styles=d.textStyles||newTextStyles();
  for(const p of host.querySelectorAll('[data-text-style]')){
    const role=styles.roles[p.dataset.textStyle];if(!role)continue;
    p.style.fontFamily=role.font;p.style.fontSize=styles.baseSize*role.scale/100+'pt';p.style.fontWeight=role.bold?'700':'400';
  }
}
