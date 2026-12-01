import {normalizeRinchen} from './rinchen-settings.js';
import {normalizeTextStyles,normalizeVolume} from './dpr-settings.js';
import {clone, newDocument, loadDocument, normalizeFontCatalog} from './document.js';
import {annotationFormat, applyAnnotationFile} from './annotation-file.js';
import {savedYiGo, newYiGo} from './yi-go.js';
import {newDzogThik} from './dzog-thik.js';
import {normalizeFolioPhrase} from './folio-phrase.js';

export const contentFormat = 'pechamaker-web-content';
const bodyFields = ['name','html','font','size','fontCatalog','textStyles','volume','yiGo','dzog','rinchen','imageAssets','pageImages','inlineImages'];
const numberFields = ['start','title','firstTitle'], folioFields = ['start','title','jyon','rhinoEnabled','rhinoHtml'];
const pick = (object, fields) => Object.fromEntries(fields.map(key => [key, clone(object[key])]));
export function contentFile(doc) {
  // Match full Save's inactive yi-go image policy and prune unreferenced assets.
  const clean = loadDocument({...doc, yiGo:savedYiGo(doc.yiGo)});
  clean.fontCatalog = normalizeFontCatalog({families:[...clean.fontCatalog.families,clean.font],sizes:[...clean.fontCatalog.sizes,clean.size]});
  return {format:contentFormat, version:1, content:{...pick(clean, bodyFields),
    annotationSets:clean.annotations.sets, number:pick(clean.number,numberFields),
    folio:pick(clean.folio,folioFields), kerning:clean.line.kerning}};
}
function keys(value, expected, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).sort().join(',') !== [...expected].sort().join(','))
    throw Error(`Content file ${label} has missing or unsupported fields.`);
}
function scalars(value, shape, label) {
  keys(value, Object.keys(shape), label);
  for (const key of Object.keys(shape)) if (shape[key] !== null &&
      (typeof value[key] !== typeof shape[key] || typeof value[key] === 'number' && !Number.isFinite(value[key])))
    throw Error(`Content file ${label}.${key} has an invalid value.`);
}
export function applyContentFile(current, input) {
  if (input?.format !== contentFormat || input.version !== 1)
    throw Error('Choose a web content file (.pecha-content). Open supported native .pxc files through the file picker.');
  keys(input, ['format','version','content'], 'contents');
  const c = {...input.content,rinchen:normalizeRinchen(input.content?.rinchen),textStyles:normalizeTextStyles(input.content?.textStyles),volume:normalizeVolume(input.content?.volume)}, defaults = newDocument();
  keys(c, [...bodyFields,'annotationSets','number','folio','kerning'], 'content');
  if (['name','html','font'].some(key => typeof c[key] !== 'string') ||
      !c.font.trim() || c.font.length > 256 || !Number.isFinite(c.size) || typeof c.kerning !== 'boolean' ||
      ['imageAssets','pageImages','inlineImages'].some(key => !Array.isArray(c[key])))
    throw Error('Content file text, fonts or image lists are invalid.');
  keys(c.fontCatalog, ['families','sizes'], 'font history');
  if (!Array.isArray(c.fontCatalog.families) || !Array.isArray(c.fontCatalog.sizes) ||
      c.fontCatalog.families.some(f => typeof f !== 'string' || !f.trim() || f.length > 256) ||
      c.fontCatalog.sizes.some(s => !Number.isFinite(s) || s < 4 || s > 144))
    throw Error('Content file font history is invalid.');
  scalars(c.number, pick(defaults.number,numberFields), 'page numbers');
  const folio = {...c.folio,...normalizeFolioPhrase(c.folio)};
  scalars(folio, pick(defaults.folio,folioFields), 'folio numbers');
  scalars(c.yiGo, newYiGo(), 'yi-go'); scalars(c.dzog, newDzogThik(), 'dzog thik');
  if (c.yiGo.image !== null)
    scalars(c.yiGo.image, {asset:'',scale:100,above:0,space:0,addTibetan:false,ignoreDpi:false}, 'yi-go image');
  const next = applyAnnotationFile(current, {format:annotationFormat, version:1,
    annotations:{...current.annotations,sets:c.annotationSets},
    number:{...current.number,...c.number},folio:{...current.folio,...folio}});
  Object.assign(next,pick(c,bodyFields)); next.line.kerning=c.kerning;
  const normalized = loadDocument(next);
  const body = document.createElement('div'); body.innerHTML=normalized.html;
  for (const node of body.querySelectorAll('[data-inline-image]'))
    if (!normalized.inlineImages.some(image => image.id===node.dataset.inlineImage))
      throw Error('Content file contains an unresolved inline image.');
  if (normalized.yiGo.mode==='image' && !normalized.imageAssets.some(asset=>asset.id===normalized.yiGo.image.asset))
    throw Error('Content file contains an unresolved yi-go image.');
  return normalized;
}
export function contentChanged(current, baseline) {
  const a=contentFile(current).content, b=contentFile(baseline).content;
  // Font history alone is not unsaved text; undo intentionally retains it.
  delete a.fontCatalog; delete b.fontCatalog;
  return JSON.stringify(a)!==JSON.stringify(b);
}
