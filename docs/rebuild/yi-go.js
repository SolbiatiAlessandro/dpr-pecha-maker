import {logicalFontFamily} from './rinchen-display.js';
import { inlineGeometry } from './inline-images.js';
import { annotationHTML } from './annotations.js';
import { pageType } from './document.js';

export const yiGoHTML = html => annotationHTML(html, true);
export const newYiGo = () => ({ enabled: false, html: '', fancy: true, title: false, ignoreColor: true, mode: 'text', image: null });
export function normalizeYiGo(value) {
  const result = newYiGo();
  if (value === undefined) return result;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid yi-go settings.');
  for (const key of ['enabled', 'fancy', 'title', 'ignoreColor'])
    if (value[key] !== undefined) result[key] = value[key] === true;
  if (value.html !== undefined) {
    if (typeof value.html !== 'string' || value.html.length > 10000) throw Error('Yi-go text is too long.');
    result.html = yiGoHTML(value.html);
  }
  if (value.mode !== undefined && !['text', 'image'].includes(value.mode)) throw Error('Invalid yi-go mode.');
  result.mode = value.mode || 'text';
  if (value.image != null) {
    const p = value.image;
    if (!p || typeof p.asset !== 'string' || !/^[\w-]+$/.test(p.asset) || !Number.isFinite(p.scale) || p.scale < 10 || p.scale > 200 || !Number.isFinite(p.above) || Math.abs(p.above) > 30 || !Number.isFinite(p.space) || p.space < 0 || p.space > 3) throw Error('Invalid yi-go image adjustments.');
    result.image = { asset:p.asset, scale:p.scale, above:p.above, space:p.space, addTibetan:p.addTibetan===true, ignoreDpi:p.ignoreDpi===true };
  }
  if (result.mode === 'image' && !result.image) throw Error('Choose a yi-go image first.');
  return result;
}
// Native document saves omit the inactive/disabled yi-go image. Recovery and
// in-memory undo keep it so switching modes does not discard a working draft.
export function savedYiGo(value) {
  return value.enabled && value.mode === 'image' ? value : { ...value, mode:'text', image:null };
}
export function yiGoWanted(doc, index) {
  if (!doc.yiGo?.enabled || !(doc.yiGo.mode === 'image' ? doc.yiGo.image : doc.yiGo.html)) return false;
  const n = index + 1;
  if (!doc.pecha) return n > 1;
  const type = pageType(doc, index);
  if (type === 'title') return doc.yiGo.title && (n === 2 || n > 2 && n % 2 === 1);
  if (type === 'fancy' && !doc.yiGo.fancy) return false;
  return n % 2 === 1 || n === doc.counts.title + 1;
}
function firstText(element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) if (node.length) return node;
  return null;
}
// The prefix stays outside contenteditable. Only the first line reserves space;
// logical text, selection bookmarks, clipboard and saved body HTML stay unchanged.
export function prepareYiGo(page, doc, index, paragraph) {
  if (!yiGoWanted(doc, index)) return;
  const node = firstText(paragraph);
  // Unicode adaptation: native legacy-font recognition is not available here.
  if (!node || !/^[\u0f00-\u0fff]/u.test(node.data) || node.parentElement.closest('[data-inline-image]')) return;
  const style = getComputedStyle(node.parentElement), prefix = document.createElement('span');
  prefix.className = 'yi-go';
  prefix.setAttribute('aria-hidden', 'true');
  prefix.innerHTML = doc.yiGo.mode === 'image' ? '' : doc.yiGo.html;
  Object.assign(prefix.style, { position: 'absolute', whiteSpace: 'pre', pointerEvents: 'none',
    fontFamily: logicalFontFamily(node.parentElement), fontSize: style.fontSize, lineHeight: getComputedStyle(paragraph).lineHeight,
    color: style.color, top: '0px', left: '0px' });
  if (doc.yiGo.mode === 'image') {
    const placement = doc.yiGo.image, asset = doc.imageAssets.find(a => a.id === placement.asset);
    if (!asset) return;
    const g = inlineGeometry(doc, placement, asset), box = document.createElement('span'), img = document.createElement('img');
    box.className = 'yi-go-image';
    Object.assign(box.style, {display:'inline-block',position:'relative',width:g.width+'px',height:'0px',verticalAlign:'baseline',marginLeft:g.space+'px',marginRight:g.space+'px'});
    img.src = asset.data;img.alt = '';img.draggable = false;
    Object.assign(img.style, {position:'absolute',left:'0px',top:-g.up+'px',width:g.width+'px',height:g.height+'px',maxWidth:'none'});
    box.append(img);prefix.append(box);
  }
  if (doc.yiGo.ignoreColor) for (const child of prefix.querySelectorAll('*')) child.style.color = style.color;
  page.paper.append(prefix);
  page.editor.classList.add('yi-go-reserved');
  page.editor.style.setProperty('--yi-go-width', prefix.getBoundingClientRect().width + 'px');
}
export function positionYiGo(paper) {
  const prefix = paper.querySelector(':scope > .yi-go'), editor = paper.querySelector('.page-editor');
  if (!prefix) return;
  const node = firstText(editor.firstElementChild);
  if (!node) return;
  const r = document.createRange();r.setStart(node, 0);r.setEnd(node, 1);
  const body = r.getBoundingClientRect(), sheet = paper.getBoundingClientRect();
  prefix.style.left = (body.left - sheet.left - prefix.getBoundingClientRect().width) + 'px';
  // The prefix can use a different font from the body, and larger runs later
  // on the first line can change its ascent. Align baselines, not box tops.
  const probe = document.createElement('span');
  probe.style.cssText = 'display:inline-block;width:0;height:0;padding:0;margin:0;border:0;font-size:0;line-height:0;vertical-align:baseline';
  prefix.prepend(probe);
  const baseline = probe.getBoundingClientRect().top - prefix.getBoundingClientRect().top;
  probe.remove();
  prefix.style.top = (Number(editor.dataset.firstBaseline) - baseline) + 'px';
}
export function copyYiGo(source, paper, editor) {
  const prefix = source.parentElement.querySelector(':scope > .yi-go');
  if (!prefix) return;
  editor.classList.add('yi-go-reserved');
  editor.style.setProperty('--yi-go-width', source.style.getPropertyValue('--yi-go-width'));
  paper.append(prefix.cloneNode(true));
}
