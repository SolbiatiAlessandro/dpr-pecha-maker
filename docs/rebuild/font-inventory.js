import {logicalFontFamily} from './rinchen-display.js';
import { normalizeFontCatalog, primaryFont } from "./document.js";

// Retain fonts used earlier in this document, including runs removed later.
// Scan only document text, not folio/page-number decorations or interface fonts.
export function collectFontCatalog(doc, root) {
  const previous = normalizeFontCatalog(doc.fontCatalog);
  const families = [...previous.families, primaryFont(doc.font)], sizes = [...previous.sizes, doc.size];
  for (const node of root.querySelectorAll(".page-editor, .page-editor [style], .page-editor [data-text-style]")) {
    const style = getComputedStyle(node);
    families.push(primaryFont(logicalFontFamily(node)));
    sizes.push(Math.round(parseFloat(style.fontSize) * 75) / 100);
  }
  return normalizeFontCatalog({ families, sizes });
}
