import { annotationHTML } from './annotations.js';
import { pageType } from './document.js';

export const yiGoHTML = html => annotationHTML(html, true);
export const newYiGo = () => ({ enabled: false, html: '', fancy: true, title: false, ignoreColor: true });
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
  return result;
}
export function yiGoWanted(doc, index) {
  if (!doc.yiGo?.enabled || !doc.yiGo.html) return false;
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
  prefix.innerHTML = doc.yiGo.html;
  Object.assign(prefix.style, { position: 'absolute', whiteSpace: 'pre', pointerEvents: 'none',
    fontFamily: style.fontFamily, fontSize: style.fontSize, lineHeight: getComputedStyle(paragraph).lineHeight,
    color: style.color, top: '0px', left: '0px' });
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
  prefix.style.top = (editor.offsetTop + editor.firstElementChild.offsetTop) + 'px';
}
export function copyYiGo(source, paper, editor) {
  const prefix = source.parentElement.querySelector(':scope > .yi-go');
  if (!prefix) return;
  editor.classList.add('yi-go-reserved');
  editor.style.setProperty('--yi-go-width', source.style.getPropertyValue('--yi-go-width'));
  paper.append(prefix.cloneNode(true));
}
