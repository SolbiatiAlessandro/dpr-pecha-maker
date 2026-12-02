import {clone, newDocument, validate} from './document.js';
import {normalizeAnnotations, annotationHTML, annotationSets, annotationPositions} from './annotations.js';
import {normalizeFolioPhrase} from './folio-phrase.js';

export const annotationFormat = 'pechamaker-web-annotations';
// PXA's documented scope includes notes, their spacing and numbering controls,
// but not body text, paper/page types, images or automatic marks. This envelope
// is explicitly a web file, not native PXA encoding.
function explicitFonts(html, family) {
  const root = document.createElement('div'); root.innerHTML = annotationHTML(html);
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const node of nodes) {
    let styled = false;
    for (let parent = node.parentElement; parent !== root; parent = parent.parentElement)
      if (parent.style.fontFamily) { styled = true; break; }
    if (styled) continue;
    const span = document.createElement('span'); span.style.fontFamily = family;
    node.replaceWith(span); span.append(node);
  }
  return root.innerHTML;
}
export function annotationFile(doc) {
  const annotations = normalizeAnnotations(doc.annotations);
  for (const slots of Object.values(annotations.sets)) for (const slot of Object.values(slots))
    for (const key of ['html','lowerHtml']) slot[key] = explicitFonts(slot[key], doc.font);
  const folio = {...clone(doc.folio), ...normalizeFolioPhrase(doc.folio)};
  folio.rhinoHtml = explicitFonts(folio.rhinoHtml, doc.font);
  return {format:annotationFormat, version:1, annotations, number:{font:'Times New Roman',...clone(doc.number)}, folio};
}
function keys(value, expected, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== [...expected].sort().join(','))
    throw Error(`Annotation file ${label} has missing or unsupported fields.`);
}
function scalarFields(value, shape, label) {
  keys(value, Object.keys(shape), label);
  for (const key of Object.keys(shape))
    if (typeof value[key] !== typeof shape[key] || typeof value[key] === 'number' && !Number.isFinite(value[key]))
      throw Error(`Annotation file ${label}.${key} has an invalid value.`);
}
export function applyAnnotationFile(current, input) {
  if (input?.format !== annotationFormat || input.version !== 1)
    throw Error('Choose a web annotation file (.pecha-annotations), or open a native .pxa file through the file picker.');
  keys(input, ['format','version','annotations','number','folio'], 'contents');
  const defaults = newDocument();
  keys(input.annotations, ['outsideLeft','outsideRight','sets'], 'annotations');
  keys(input.annotations.sets, annotationSets, 'page types');
  for (const set of annotationSets) {
    keys(input.annotations.sets[set], Object.keys(annotationPositions), set);
    for (const position of Object.keys(annotationPositions))
      scalarFields(input.annotations.sets[set][position], defaults.annotations.sets[set][position], set+'.'+position);
  }
  const number = {font:defaults.number.font, ...input.number}; // Older v1 files used Times New Roman.
  scalarFields(number, defaults.number, 'page numbers');
  // Older v1 web files predate fixed phrases; absent fields mean disabled/empty.
  const folio = {...input.folio, ...normalizeFolioPhrase(input.folio)};
  scalarFields(folio, defaults.folio, 'folio numbers');
  if (![0,90].includes(input.number.angle) || !['bottom','center'].includes(input.number.position))
    throw Error('Annotation file page-number position is invalid.');
  const next = clone(current);
  next.annotations = normalizeAnnotations(input.annotations);
  next.number = Object.fromEntries(Object.keys(defaults.number).map(key => [key, number[key]]));
  next.folio = Object.fromEntries(Object.keys(defaults.folio).map(key => [key, folio[key]]));
  validate(next); // Outside annotation space must also fit the retained paper.
  return next;
}
