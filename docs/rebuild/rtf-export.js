import {sanitizeHTML, primaryFont} from './document.js';
import {styleDetachedText} from './dpr-settings.js';
import {materializeSectionBreaks} from './text-sections.js';
import {inlineGeometry} from './inline-images.js';

// Unicode RTF uses signed UTF-16 code units with one fallback character.
export function rtfEscape(text) {
  let out = '';
  for (let i=0;i<text.length;i++) {
    const c=text[i], n=text.charCodeAt(i);
    if ('\\{}'.includes(c)) out+='\\'+c;
    else if (c==='\t') out+='\\tab ';
    else if (c==='\n'||c==='\r'||c==='\u2028'||c==='\u2029') {
      if(c==='\r'&&text[i+1]==='\n')i++;
      out+='\\line\n';
    } else if(n<32||n>126) out+=`\\u${n>32767?n-65536:n}?`;
    else out+=c;
  }
  return out;
}
export function exportRTF(doc) {
  const host=document.createElement('div');
  host.style.cssText='position:fixed;left:-100000px;top:0;visibility:hidden;pointer-events:none;white-space:pre-wrap;color:black;text-align:left';
  host.style.fontFamily=doc.font;host.style.fontSize=doc.size+'pt';
  host.innerHTML=sanitizeHTML(doc.html);
  materializeSectionBreaks(host);
  styleDetachedText(host,doc);
  document.body.append(host);
  const fonts=[],colors=[],warnings=new Set(),body=[];
  const index=(list,value)=>{let n=list.indexOf(value);if(n<0){n=list.length;list.push(value);}return n;};
  const fontIndex=family=>index(fonts,primaryFont(family).replace(/[;\x00-\x1f]/g,'')||'Times New Roman');
  fontIndex(doc.font);
  function styleFor(element) {
    const style=getComputedStyle(element),pt=parseFloat(style.fontSize)*.75;
    let underline=false,strike=false,position='';
    for(let n=element;n&&n!==host;n=n.parentElement){
      const s=getComputedStyle(n);underline||=s.textDecorationLine.includes('underline');strike||=s.textDecorationLine.includes('line-through');
      if(!position&&['SUB','SUP'].includes(n.tagName))position=n.tagName==='SUP'?'\\up6':'\\dn6';
    }
    if(position)warnings.add('Subscript and superscript use standard RTF positioning.');
    const rgb=style.color.match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[, /]+([\d.]+))?\s*\)$/);
    let color=[0,0,0];
    if(rgb){const alpha=rgb[4]===undefined?1:+rgb[4];color=rgb.slice(1,4).map(v=>Math.round(+v*alpha+255*(1-alpha)));if(alpha!==1)warnings.add('Transparent text colors are flattened against white.');}
    else warnings.add('Unsupported text colors were exported as black.');
    return `\\f${fontIndex(style.fontFamily)}\\fs${Math.max(1,Math.round(pt*2))}\\b${+style.fontWeight>=600?1:0}\\i${/italic|oblique/.test(style.fontStyle)?1:0}\\ul${underline?1:0}\\strike${strike?1:0}\\cf${index(colors,color.join(','))+1}${position}`;
  }
  function picture(node) {
    const placement=doc.inlineImages.find(p=>p.id===node.dataset.inlineImage),asset=doc.imageAssets.find(a=>a.id===placement?.asset);
    if(!asset)throw Error('An inline image is missing. Save the full document and resolve it before exporting.');
    const g=inlineGeometry(doc,placement,asset),width=Math.round(g.width*15),height=Math.round(g.height*15);
    if(width<1||height<1)throw Error('An inline image is too small for RTF sizing.');
    const shift=Math.round((g.up-g.height)*1.5),position=shift>=0?`\\up${shift}`:`\\dn${-shift}`;
    if(g.space)warnings.add('Inline image side spacing is not included.');
    const bytes=atob(asset.data.split(',')[1]);
    const hex=Array.from(bytes,c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('');
    return `{${position}{\\pict\\pngblip\\picw${asset.width}\\pich${asset.height}\\picwgoal${width}\\pichgoal${height}\n${hex}}}`;
  }
  function walk(node) {
    if(node.nodeType===Node.TEXT_NODE)return node.data?`{${styleFor(node.parentElement)} ${rtfEscape(node.data)}}`:'';
    if(node.nodeType!==Node.ELEMENT_NODE)return '';
    if(node.hasAttribute('data-inline-image'))return picture(node);
    if(node.tagName==='BR')return '\\line\n';
    return [...node.childNodes].map(walk).join('');
  }
  try {
    [...host.children].forEach((p,i,all)=>{
      if(p.dataset.hardBreak){body.push('\\page\n');return;}
      const align={left:'ql',start:'ql',center:'qc',right:'qr',end:'qr',justify:'qj'}[getComputedStyle(p).textAlign]||'ql';
      const empty=p.childNodes.length===1&&p.firstChild.nodeName==='BR';
      body.push(`\\pard\\${align}\\plain${styleFor(p)} `+(empty?'':walk(p))+(i<all.length-1?'\\par\n':''));
    });
    const fontTable=fonts.map((name,i)=>`{\\f${i}\\fnil\\fcharset0 ${rtfEscape(name)};}`).join('');
    const colorTable=colors.map(c=>{const [r,g,b]=c.split(',');return `\\red${r}\\green${g}\\blue${b};`;}).join('');
    const rtf=`{\\rtf1\\ansi\\ansicpg1252\\deff0\\uc1\\deftab${Math.round(doc.line.tab*1440)}\n{\\fonttbl${fontTable}}\n{\\colortbl;${colorTable}}\n${body.join('')}}`;
    return {rtf,warnings:[...warnings]};
  } finally {host.remove();}
}
