import {clone, newDocument, validate} from './document.js';
import {normalizePaperMargins} from './paper.js';

export const layoutFormat = 'pechamaker-web-layout';
// Layout scope follows the guide's template/content distinction and the
// independently researched native template fields. This is a web format;
// exact native font metrics and nested-box measurements remain open.
const fields = ['paper','pecha','height','doubleGap','counts','types','placement',
  'line.height','line.baseline','line.tab','line.raise',
  'annotations.outsideLeft','annotations.outsideRight',
  'number.font','number.size','number.inset','number.angle','number.position','folio.size','folio.inset'];
function get(object, path) { return path.split('.').reduce((o, k) => o[k], object); }
function set(object, path, value) {
  const keys = path.split('.'), last = keys.pop();
  for (const key of keys) object = object[key] ??= {};
  object[last] = clone(value);
}
export function layoutTemplate(doc) {
  const layout = {};
  for (const path of fields) set(layout, path, get(doc, path));
  return {format:layoutFormat, version:1, layout};
}
function readShape(shape, value, path = 'layout') {
  if (path === 'layout.number' && value && typeof value==='object' && !Array.isArray(value))
    value={font:'Times New Roman',...value}; // Existing v1 layouts predate selectable number fonts.
  if (/^layout\.types\.(title|fancy|body)$/.test(path) && value && typeof value==='object' && !Array.isArray(value))
    value={squeezeOn:false,squeeze:0,...value}; // Existing version-1 templates predate this control.
  if (shape === null && path === 'layout.paper.margins') {
    if (value !== null && (typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).sort().join(',') !== 'bottom,left,right,top'))
      throw Error('Layout template paper margins are invalid.');
    return normalizePaperMargins(value);
  }
  if (shape && typeof shape === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        Object.keys(value).sort().join(',') !== Object.keys(shape).sort().join(','))
      throw Error(`Layout template ${path} has missing or unsupported fields.`);
    return Object.fromEntries(Object.keys(shape).map(key => [key, readShape(shape[key], value[key], path+'.'+key)]));
  }
  if (typeof value !== typeof shape || typeof value === 'number' && !Number.isFinite(value))
    throw Error(`Layout template ${path} has an invalid value.`);
  return value;
}
export function applyLayoutTemplate(current, input) {
  if (input?.format !== layoutFormat || input.version !== 1)
    throw Error('Choose a web layout template (.pecha-layout), or load a native .pxt file through the file picker.');
  const layout = readShape(layoutTemplate(newDocument()).layout, input.layout);
  const next = clone(current);
  for (const path of fields) set(next, path, get(layout, path));
  if (![0,90].includes(next.number.angle) || !['bottom','center'].includes(next.number.position) ||
      Object.values(next.types).some(t => !/^#[\da-f]{6}$/i.test(t.color)))
    throw Error('Layout template number position or frame color is invalid.');
  if (next.annotations.outsideLeft < 0 || next.annotations.outsideLeft > 3 ||
      next.annotations.outsideRight < 0 || next.annotations.outsideRight > 3 ||
      next.line.raise < -2 || next.line.raise > 2 || next.paper.margin < 0)
    throw Error('Layout template spacing is outside the supported range.');
  validate(next); // Validate the merged layout against the retained document.
  return next;
}
