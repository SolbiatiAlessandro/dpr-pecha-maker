import {tibetanPaintShift} from './tibetan-text-adjustment.js';
// Read-only bridge between the paginated DOM and the line-rule analyzer.
// Call after font loading and layout, outside active IME composition. Source
// references are valid only until the next editor render. Pass the full page
// container for document-wide indices/bookmarks; a single editor is local scope. Nothing is inserted
// into contenteditable and no selection/focus/scroll changes are made here.
export function measureRinchenLines(root) {
  const editors = root.matches('.page-editor') ? [root] : [...root.querySelectorAll('.page-editor')];
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  const metrics = new Map(), styles = new WeakMap(), result = [];
  const styleOf = element => {
    if (!styles.has(element)) styles.set(element, getComputedStyle(element));
    return styles.get(element);
  };
  const metricOf = (element, text) => {
    const s = styleOf(element), font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, key = font+'|'+text;
    if (!metrics.has(key)) {
      ctx.font = font;
      const m = ctx.measureText(text);
      metrics.set(key,{ascent:m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent,
        descent:m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent});
    }
    return metrics.get(key);
  };
  let block = -1, offset = 0, breaks = 0;
  for (let page = 0; page < editors.length; page++) {
    const editor = editors[page], lines = [];
    const visible = editor.getClientRects().length > 0;
    const add = (baseline, event, rect) => {
      if (!visible || !Number.isFinite(baseline)) return;
      let line = lines.find(l => Math.abs(l.baseline-baseline) < 2);
      if (!line) { line = {page, index:0, baseline, events:[], uncertain:false};lines.push(line); }
      if (event) {
        event.rect = {left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom};
        line.events.push(event);line.uncertain ||= event.uncertain;
      }
    };
    for (const paragraph of editor.children) {
      if (!paragraph.dataset.continuation || block < 0) { block++;offset=0;breaks=0; }
      if (paragraph.dataset.hardBreak) continue;
      let found = false;
      const walk = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
        acceptNode: node => {
          if (node.nodeType === Node.ELEMENT_NODE && (node.nodeName === 'BR' || node.matches('[data-inline-image]'))) return NodeFilter.FILTER_ACCEPT;
          if (node.parentElement?.closest('[data-inline-image]')) return NodeFilter.FILTER_REJECT;
          return node.nodeType === Node.TEXT_NODE && node.length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        }
      });
      let node;
      while ((node = walk.nextNode())) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const image = node.matches('[data-inline-image]'), range = document.createRange();range.selectNode(node);
          const rect = image ? node.getBoundingClientRect() : range.getClientRects()[0];
          const event = {text:image?'\ufffc':'\n',kind:image?'image':'break',recognized:false,hard:false,
            offset:{block,offset,breaks},source:{node,start:0,end:node.childNodes.length},uncertain:false};
          if (rect) { add(image?rect.top:rect.top+metricOf(node.parentElement,'Hg').ascent,event,rect);found=true; }
          if (image) offset++;else breaks++;
          continue;
        }
        // A disposable display font changes only the shad glyph. Recognition
        // follows its logical parent; measurement still uses the display face.
        const projection = node.parentElement.closest('span[data-rinchen-display]');
        const style = styleOf(projection ? projection.parentElement : node.parentElement);
        const recognized = style.fontFamily.split(',')[0].replace(/["']/g,'').trim().toLowerCase() === 'jomolhari';
        const hard = !!node.parentElement.closest('[data-hard-shad]');
        // Superscript/subscript and custom vertical shifts need a baseline
        // model beyond ordinary text runs. Keep their source events but mark
        // them uncertain so a conversion caller can conservatively skip them.
        let uncertain = false;
        for (let e=node.parentElement;e&&e!==paragraph;e=e.parentElement) {
          const s=styleOf(e);
          if (e.matches('sub,sup') || !['baseline','normal','0px'].includes(s.verticalAlign) || s.transform!=='none') uncertain=true;
        }
        let start = 0;
        for (const text of node.data) {
          const end=start+text.length,range=document.createRange();range.setStart(node,start);range.setEnd(node,end);
          const rect=[...range.getClientRects()].find(r=>r.height>0);
          if (rect) {
            add(rect.top-tibetanPaintShift(node.parentElement)+metricOf(node.parentElement,text).ascent,{text,kind:'text',recognized,hard,
              offset:{block,offset,breaks},source:{node,start,end},uncertain},rect);
            found=true;
          }
          offset+=text.length;start=end;
        }
      }
      if (!found && visible) {
        const rect=paragraph.getBoundingClientRect(),style=styleOf(paragraph),m=metricOf(paragraph,'Hg');
        const height=parseFloat(style.lineHeight)||rect.height;
        if (rect.height>0) add(rect.top+height/2+(m.ascent-m.descent)/2,null,rect);
      }
    }
    lines.sort((a,b)=>a.baseline-b.baseline).forEach((line,index)=>{line.index=index;line.documentIndex=result.length;result.push(line);});
  }
  return result;
}
