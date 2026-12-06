import {tibetanPaintShift} from './tibetan-text-adjustment.js';
export const newDzogThik = () => ({enabled:false, leftUp:0, rightUp:0, mode:'inches', rise:.05, percent:20});
export function normalizeDzogThik(value) {
  const d = newDzogThik();if (value === undefined) return d;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid Dzog Thik settings.');
  d.enabled = value.enabled === true;
  if (value.mode !== undefined && !['inches','percent'].includes(value.mode)) throw Error('Invalid Dzog Thik horizontal adjustment.');
  d.mode = value.mode || 'inches';
  for (const [key,max] of [['leftUp',1.25],['rightUp',1.25],['rise',1.5],['percent',100]]) {
    if (value[key] === undefined) continue;
    if (!Number.isFinite(value[key]) || value[key] < 0 || value[key] > max) throw Error(`Dzog Thik ${key} must be between 0 and ${max}.`);
    d[key] = value[key];
  }
  return d;
}
// Browser line boxes are the web reference here. Native legacy-font descent
// tables and GDI rounding still require a Windows comparison.
export function dzogLines(editor) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), cache = new Map(), lines = [];
  const metrics = element => {
    const style = getComputedStyle(element), font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if (!cache.has(font)) {
      ctx.font = font;const m = ctx.measureText('Hg');
      cache.set(font,{ascent:m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent,descent:m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent});
    }
    return cache.get(font);
  };
  const add = (rect, m, blank, baseline = rect.top + m.ascent, inkBottom = baseline + m.descent) => {
    if (!Number.isFinite(baseline)) return;
    let line = lines.find(l => Math.abs(l.baseline-baseline) < 2);
    if (!line) { line={baseline,bottom:inkBottom,end:rect.right,blank};lines.push(line); }
    else { line.bottom=Math.max(line.bottom,inkBottom);line.end=Math.max(line.end,rect.right);line.blank &&= blank; }
  };
  for (const p of editor.children) {
    if (p.dataset.hardBreak) continue;
    let found = false;
    const walker = document.createTreeWalker(p,NodeFilter.SHOW_TEXT);let node;
    while ((node = walker.nextNode())) {
      if (!node.length || node.parentElement.closest('[data-inline-image]')) continue;
      const range = document.createRange();range.selectNodeContents(node);
      const m = metrics(node.parentElement);
      for (const rect of range.getClientRects()) { add(rect,m,!node.data.replace(/\u200b/g,'').trim(),rect.top-tibetanPaintShift(node.parentElement)+m.ascent,rect.top+m.ascent+m.descent);found=true; }
    }
    for (const br of p.querySelectorAll('br')) {
      const range = document.createRange();range.selectNode(br);
      for (const rect of range.getClientRects()) { add(rect,metrics(br.parentElement),true);found=true; }
    }
    for (const atom of p.querySelectorAll('[data-inline-image]')) {
      const rect=atom.getBoundingClientRect(),space=parseFloat(getComputedStyle(atom).marginRight)||0;
      add({top:rect.top,right:rect.right+space},metrics(p),false,rect.top);found=true;
    }
    if (!found) {
      const rect=p.getBoundingClientRect(),m=metrics(p),style=getComputedStyle(p),height=parseFloat(style.lineHeight);
      const end=style.textAlign==='right'?rect.right:style.textAlign==='center'?(rect.left+rect.right)/2:rect.left;
      add({top:rect.top,right:end},m,true,rect.top+height/2+(m.ascent-m.descent)/2);
    }
  }
  return lines.sort((a,b)=>a.baseline-b.baseline);
}
export function renderDzogThik(root, doc) {
  if (!doc.dzog?.enabled) return;
  const paper=root.lastElementChild,editor=paper?.querySelector('.page-editor');if (!editor) return;
  const lines=dzogLines(editor),last=lines.at(-1);if (!last || lines.length===1 && last.blank) return;
  const box=editor.getBoundingClientRect(),sheet=paper.getBoundingClientRect(),d=doc.dzog;
  const left=box.left-sheet.left,right=box.right-sheet.left;
  const end=last.end-sheet.left,x=end+(d.mode==='percent'?Math.max(0,right-end)*d.percent/100:d.rise*96);
  const y=last.bottom-sheet.top-d.leftUp*96,previous=lines.at(-2);
  // Preserve equality at the native 98% boundary despite fractional CSS pixels.
  const flat=!previous || x-(left+.98*(right-left))>1e-7;
  const up=previous?previous.bottom-sheet.top-d.rightUp*96:y;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
  svg.classList.add('dzog-thik');svg.setAttribute('aria-hidden','true');svg.setAttribute('width','100%');svg.setAttribute('height','100%');
  svg.style.cssText='position:absolute;left:0;top:0;pointer-events:none;overflow:visible';
  svg.dataset.shape=flat?'flat':'rising';
  path.setAttribute('d',flat?`M${left} ${y}H${right}`:`M${left} ${y}H${x}V${up}H${right}`);
  path.setAttribute('fill','none');path.setAttribute('stroke','black');path.setAttribute('stroke-width',String(.02*96));
  svg.append(path);paper.append(svg);
}
export function copyDzogThik(source, paper) {
  const mark=source.parentElement.querySelector(':scope > .dzog-thik');if(mark)paper.append(mark.cloneNode(true));
}
