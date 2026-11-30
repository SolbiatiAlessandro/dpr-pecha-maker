import {measureRinchenLines} from './rinchen-lines.js';
import {rinchenCandidates, rinchenLineEligible} from './rinchen-pung.js';

// These wrappers are a disposable view, never logical formatting. Call on a
// settled layout before restoring selection, outside IME. Load the display
// face with document.fonts.load('16px "Pecha Rinchen Shad"', '།') first.
// Glyph widths change:
// callers must repaginate and re-evaluate candidates before enabling editing.
// The application does not invoke this projection yet.
export function clearRinchenDisplay(root) {
  for (const span of root.querySelectorAll('span[data-rinchen-display]'))
    span.replaceWith(...span.childNodes);
  root.normalize();
}
export function paintRinchenDisplay(root, settings, contextForLine) {
  clearRinchenDisplay(root);
  const replacements = [];
  for (const line of measureRinchenLines(root)) {
    const context = contextForLine(line);
    // Unknown page/yi-go context must not silently opt a line into conversion.
    if (!context || line.uncertain) continue;
    const eligible = rinchenLineEligible(settings, {...context, documentLine:line.documentIndex+1});
    const positions = new Set(rinchenCandidates(line.events, {eligible, yang:settings.yang}));
    replacements.push(...line.events.filter(event => positions.has(event.offset)));
  }
  // Reverse source order retains the earlier offsets in each original node.
  for (const event of replacements.reverse()) {
    const {node,start,end} = event.source, range = document.createRange();
    range.setStart(node,start);range.setEnd(node,end);
    const span = document.createElement('span');span.dataset.rinchenDisplay='true';
    range.surroundContents(span);
  }
  return replacements.length;
}
