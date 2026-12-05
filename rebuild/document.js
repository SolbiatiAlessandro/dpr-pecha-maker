import {normalizeNativeBody} from './native-body-records.js';
import {newRinchen, normalizeRinchen} from './rinchen-settings.js';
import {nativeGlyphAttribute,joinNativeGlyphFragments} from './native-glyphs.js';
import {newTextStyles,normalizeTextStyles,newVolume,normalizeVolume,sectionAt,textPage} from './dpr-settings.js';
import {anchorPattern,validateSectionAnchors} from './text-sections.js';
import { newDzogThik, normalizeDzogThik } from "./dzog-thik.js";
import { newYiGo, normalizeYiGo } from "./yi-go.js";
import { paperMargins, normalizePaperMargins } from "./paper.js";
import { newAnnotations, normalizeAnnotations } from "./annotations.js";
import { normalizePageImages } from "./page-images.js";
import { newFolioPhrase, normalizeFolioPhrase } from './folio-phrase.js';
export const clone = (value) => JSON.parse(JSON.stringify(value));
export function primaryFont(family) {
  const match = String(family).trim().match(/^(?:"([^"]+)"|'([^']+)'|([^,]+))/);
  return (match?.[1] || match?.[2] || match?.[3] || "").trim();
}
export function normalizeFontCatalog(value) {
  const families = Array.isArray(value?.families) ? value.families : [];
  const sizes = Array.isArray(value?.sizes) ? value.sizes : [];
  const unique = new Map();
  for (const family of families) {
    if (typeof family !== "string" || family.length > 256) continue;
    const name = family.trim();
    if (name) unique.set(name.toLowerCase(), name);
  }
  return {
    families: [...unique.values()],
    sizes: [...new Set(sizes.filter(n => Number.isFinite(n) && n >= 4 && n <= 144))].sort((a, b) => a - b),
  };
}
export function newDocument() {
  const type = (lines = 6) => ({
    lines,
    lineHeight: 0.38,
    top: 0.25,
    side: 0.03,
    outer: 0.5,
    inner: 0,
    insideOn: false,
    inside: 0.4,
    squeezeOn: false,
    squeeze: 0,
    style: "double",
    color: "#000000",
  });
  return {
    format: "pechamaker-web-desktop",
    version: 1,
    name: "Untitled",
    source: "",
    html: "<p><br></p>",
    font: "Times New Roman",
    size: 12,
    fontCatalog: { families: [], sizes: [] },
    textStyles: newTextStyles(),
    volume: newVolume(),
    annotations: newAnnotations(),
    yiGo: newYiGo(),
    dzog: newDzogThik(),
    rinchen: newRinchen(),
    imageAssets: [],
    pageImages: [],
    inlineImages: [],
    pecha: true,
    compact: false,
    hints: true,
    marginsVisible: true,
    baselines: false,
    paper: { width: 8.5, height: 11, margin: 0.5, margins: null },
    height: 2.5,
    doubleGap: 0.04,
    counts: { title: 0, fancy: 0 },
    types: { title: type(2), fancy: type(4), body: type() },
    line: {
      height: 0.38,
      baseline: 0.3,
      tab: 0.5,
      raise: 0.11,
      kerning: false,
    },
    number: {
      font: "Times New Roman",
      start: 1,
      title: false,
      firstTitle: false,
      angle: 90,
      position: "bottom",
      inset: 0.05,
      size: 10,
    },
    folio: { start: 1, title: false, size: 14, inset: 0.1, jyon: false, ...newFolioPhrase() },
    placement: { count: 1, center: false },
  };
}
export function sanitizeHTML(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const source = template.content;
  // Discard disposable glyph projections, retaining source characters and any
  // nested user formatting. Display font/class metadata must never be saved.
  for (const span of source.querySelectorAll('span[data-rinchen-display]'))
    span.replaceWith(...span.childNodes);
  joinNativeGlyphFragments(source);
  const allowed = new Set([
    "P",
    "DIV",
    "BR",
    "SPAN",
    "B",
    "STRONG",
    "I",
    "EM",
    "U",
    "S",
    "SUB",
    "SUP",
  ]);
  for (const node of [...source.querySelectorAll("*")]) {
    if (!source.contains(node)) continue;
    const imageId = node.tagName === "SPAN" && node.getAttribute("data-inline-image");
    if (imageId && /^[\w-]+$/.test(imageId)) {
      // Keep only the logical atom; rendered pixels/styles never enter saved HTML.
      for (const a of [...node.attributes]) node.removeAttribute(a.name);
      node.dataset.inlineImage = imageId;
      node.textContent = "\ufffc";
      continue;
    }
    if (
      ["SCRIPT", "STYLE", "IFRAME", "OBJECT", "SVG", "MATH"].includes(
        node.tagName,
      )
    ) {
      node.remove();
      continue;
    }
    if (!allowed.has(node.tagName)) {
      node.replaceWith(...node.childNodes);
      continue;
    }
    const style = node.style,
      keep = {};
    for (const key of [
      "fontFamily",
      "fontSize",
      "fontWeight",
      "fontStyle",
      "textDecoration",
      "color",
      "textAlign",
    ])
      if (style[key] && !/url|var\(/i.test(style[key])) keep[key] = style[key];
    // Scoped paragraph typography uses font-relative inline metrics; paragraph
    // spacing remains controlled by the editor. Do not accept arbitrary heights.
    if (node.tagName === 'SPAN' && style.lineHeight === '1') keep.lineHeight='1';
    let sourceFamily='';
    if(node.hasAttribute('data-native-glyphs'))for(let p=node;p;p=p.parentElement)if(p.style?.fontFamily){sourceFamily=primaryFont(p.style.fontFamily);break;}
    const nativeGlyphs = node.tagName === 'SPAN' && sourceFamily==='Jomolhari' &&
      [...node.querySelectorAll('[style]')].every(n=>!n.style.fontFamily||primaryFont(n.style.fontFamily)==='Jomolhari') &&
      nativeGlyphAttribute(node.getAttribute('data-native-glyphs'),node.textContent);
    const hardShad = node.tagName === "SPAN" && node.getAttribute("data-hard-shad") === "true" && node.textContent === "།";
    const hard = node.getAttribute("data-hard-break");
    const sectionStart = ['P','DIV'].includes(node.tagName) && hard === 'true' && node.getAttribute('data-section-start');
    const textStyle = ['P','DIV'].includes(node.tagName) && node.getAttribute('data-text-style');
    for (const a of [...node.attributes]) node.removeAttribute(a.name);
    Object.assign(node.style, keep);
    if (hard === "true") node.dataset.hardBreak = "true";
    if (sectionStart && anchorPattern.test(sectionStart)) node.dataset.sectionStart=sectionStart;
    if (hardShad) node.dataset.hardShad = "true";
    if (nativeGlyphs) node.dataset.nativeGlyphs = nativeGlyphs;
    if (['main','commentary','heading'].includes(textStyle)) node.dataset.textStyle=textStyle;
  }
  const blocks = [];
  let pending = document.createElement("p");
  for (const node of [...source.childNodes]) {
    if (node.nodeType === 1 && ["P", "DIV"].includes(node.tagName)) {
      if (pending.childNodes.length) {
        blocks.push(pending);
        pending = document.createElement("p");
      }
      const p = document.createElement("p");
      p.style.cssText = node.style.cssText;
      if (node.dataset.hardBreak) p.dataset.hardBreak = "true";
      if (node.dataset.sectionStart) p.dataset.sectionStart=node.dataset.sectionStart;
      if (node.dataset.textStyle) p.dataset.textStyle=node.dataset.textStyle;
      p.append(...node.childNodes);
      blocks.push(p);
    } else pending.append(node);
  }
  if (pending.childNodes.length) blocks.push(pending);
  return blocks.map((p) => p.outerHTML).join("") || "<p><br></p>";
}
export function loadDocument(input) {
  if (input?.format !== "pechamaker-web-desktop" || input.version !== 1)
    throw Error(
      "This rebuild opens its own .pecha-web documents and plain text. Native PXP import is not connected yet.",
    );
  const d = newDocument();
  if (input.number && Object.hasOwn(input.number, 'font')) validateNumberFont(input.number.font);
  if (input.line && Object.hasOwn(input.line, 'raise')) validateTibetanRaise(input.line.raise);
  // Only known settings are accepted; prototype-bearing objects and arbitrary CSS are not used.
  function merge(target, source) {
    for (const key of Object.keys(target)) {
      if (!(key in source)) continue;
      if (target[key] && typeof target[key] === "object")
        merge(target[key], source[key] || {});
      else if (typeof source[key] === typeof target[key])
        target[key] = source[key];
    }
  }
  merge(d, input);
  d.source = input.source === "dorje-chang-tungma-lotsawa-house" ? input.source : "";
  Object.assign(d.folio, normalizeFolioPhrase(input.folio));
  d.paper.margins = normalizePaperMargins(input.paper?.margins);
  d.fontCatalog = normalizeFontCatalog(input.fontCatalog);
  d.textStyles = normalizeTextStyles(input.textStyles);
  d.volume = normalizeVolume(input.volume);
  d.html = sanitizeHTML(d.html);
  Object.assign(d, normalizePageImages({ ...input, html: d.html }));
  d.annotations = normalizeAnnotations(input.annotations);
  d.yiGo = normalizeYiGo(input.yiGo);
  d.dzog = normalizeDzogThik(input.dzog);
  d.rinchen = normalizeRinchen(input.rinchen);
  d.html = sanitizeHTML(d.html);
  validate(d);
  const nativeBody=normalizeNativeBody(input.nativeBody,d,sanitizeHTML);
  if(nativeBody)d.nativeBody=nativeBody;
  return d;
}
export function validate(d) {
  validateNumberFont(d.number.font);
  validateTibetanRaise(d.line.raise);
  normalizeTextStyles(d.textStyles);
  normalizeVolume(d.volume);
  validateSectionAnchors(d);
  normalizeRinchen(d.rinchen);
  normalizeFolioPhrase(d.folio);
  normalizeDzogThik(d.dzog);
  const bounded = (value, min, max, label) => {
    if (!Number.isFinite(value) || value < min || value > max)
      throw Error(`${label} must be between ${min} and ${max}.`);
  };
  bounded(d.paper.width, 3, 30, "Paper width");
  bounded(d.paper.height, 3, 40, "Paper height");
  normalizePaperMargins(d.paper.margins);
  const margins = paperMargins(d.paper);
  for (const side of ['left', 'right']) bounded(margins[side], 0, d.paper.width, `${side} paper margin`);
  for (const side of ['top', 'bottom']) bounded(margins[side], 0, d.paper.height, `${side} paper margin`);
  const usableWidth = d.paper.width - margins.left - margins.right;
  const usableHeight = d.paper.height - margins.top - margins.bottom;
  if (usableWidth <= 0 || usableHeight <= 0) throw Error('Paper margins leave no printable area.');
  bounded(d.height, 0.5, usableHeight, "Pecha height");
  bounded(d.doubleGap, 0.01, 0.2, "Double line thickness");
  bounded(d.size, 4, 144, "Font size");
  const outside = (d.annotations?.outsideLeft || 0) + (d.annotations?.outsideRight || 0);
  for (const [name, t] of Object.entries(d.types)) {
    bounded(
      t.lines,
      1,
      name === "title" ? 6 : name === "fancy" ? 12 : 20,
      "Lines",
    );
    bounded(t.lineHeight, 0.05, 2, "Line height");
    bounded(t.top, 0, d.height, "Top margin");
    bounded(
      t.outer,
      0,
      usableWidth / 3,
      "Outer side box",
    );
    bounded(t.side, 0, usableWidth / 2, "Side margin");
    bounded(t.inner, 0, 1, "Inner side box");
    bounded(t.inside, 0, 1, "Inside box inset");
    bounded(t.squeeze, 0, 10, "Outside box inset");
    const squeeze = t.squeezeOn ? t.squeeze : 0;
    if (2 * squeeze >= d.height || t.squeezeOn && t.insideOn && 2 * (squeeze + t.inside) >= d.height)
      throw Error("Outside box inset leaves no vertical room for the boxes.");
    if (2 * (t.outer + t.inner + t.side + squeeze) + outside >= usableWidth)
      throw Error("Side boxes and margins leave no room for text.");
    if (!["double", "single", "none"].includes(t.style))
      throw Error("Invalid line style");
  }
  bounded(d.counts.title, 0, 99, "Title count");
  bounded(d.counts.fancy, 0, 100, "Fancy count");
  bounded(
    d.placement.count,
    1,
    Math.floor(usableHeight / d.height),
    "Pecha pages per sheet",
  );
  for (const [value, label] of [
    [d.placement.count, 'Pecha pages per sheet'], [d.counts.title, 'Title count'],
    [d.counts.fancy, 'Fancy count'], [d.number.start, 'Page number'],
    [d.folio.start, 'Folio number'], ...Object.values(d.types).map(t => [t.lines, 'Line count']),
  ]) if (!Number.isInteger(value)) throw Error(`${label} must be a whole number.`);
  bounded(d.placement.count, 1, 9, 'Pecha pages per sheet');
  bounded(d.line.tab, 0.05, 3, 'Tab width');
  bounded(d.line.height, 0.05, 2, 'Line height');
  bounded(d.line.baseline, 0, 2, 'Baseline adjustment');
  for (const n of [d.number, d.folio]) {
    bounded(n.size, 4, 72, 'Number font size');
    bounded(n.inset, 0, 1, 'Number inset');
  }
  bounded(d.number.start, 0, 9999, "Beginning page number");
  bounded(d.folio.start, 0, 999, "Beginning folio number");
}
export function validateTibetanRaise(value) {
  if (!Number.isFinite(value) || value < -2 || value > 2)
    throw Error('Tibetan Font Adjustment must be between -2 and 2 inches.');
}
export function validateNumberFont(font) {
  if (typeof font !== 'string' || !font.trim() || font.length > 128 ||
      /[;{}<>\\\x00-\x1f\x7f-\x9f]|url\s*\(|var\s*\(/i.test(font))
    throw Error('Arabic number font must be a valid font name of at most 128 characters.');
}
export function pageType(d, index) {
  const section=sectionAt(d,index), counts=section||d.counts;
  index=textPage(d,index);
  return index < counts.title
    ? "title"
    : index < counts.title + counts.fancy
      ? "fancy"
      : "body";
}
export function syntheticExample() {
  const d = newDocument();
  d.name = "Formatting example";
  d.font = "Times New Roman";
  d.size = 20;
  d.html =
    '<p style="text-align:center"><span style="font-size:24pt">PechaMaker</span></p><p>A direct visual editing example.</p><p><b>Bold text</b> and regular text retain their formatting.</p><p><span style="font-family:Jomolhari">བོད་ཡིག་དཔེ་མཚོན།</span></p><p>Select some text, then choose Format → Font.</p><p>Layout Controls changes the frame and text spacing.</p><p>This paragraph continues on the following pecha page.</p>';
  return d;
}
