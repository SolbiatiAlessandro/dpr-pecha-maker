import {annotationHTML} from './annotations.js';

export function newFolioPhrase() { return {rhinoEnabled:false, rhinoHtml:''}; }
export function normalizeFolioPhrase(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid fixed folio phrase.');
  const phrase = newFolioPhrase();
  if (value.rhinoEnabled !== undefined) {
    if (typeof value.rhinoEnabled !== 'boolean') throw Error('Fixed folio phrase enabled must be true or false.');
    phrase.rhinoEnabled = value.rhinoEnabled;
  }
  if (value.rhinoHtml !== undefined) {
    if (typeof value.rhinoHtml !== 'string' || value.rhinoHtml.length > 100000) throw Error('Fixed folio phrase text is invalid or too long.');
    const root = document.createElement('div');root.innerHTML = annotationHTML(value.rhinoHtml);
    for (const node of root.querySelectorAll('sub,sup')) {
      const span = document.createElement('span');span.style.cssText = node.style.cssText;
      span.append(...node.childNodes);node.replaceWith(span);
    }
    phrase.rhinoHtml = root.innerHTML;
  }
  return phrase;
}
