import {measureRinchenLines} from './rinchen-lines.js';
import {rinchenCandidates, rinchenLineEligible} from './rinchen-pung.js';

// These wrappers are a disposable view, never logical formatting. Call on a
// settled layout before restoring selection, outside IME. Load the display
// face with document.fonts.load('16px "Pecha Rinchen Shad"', '།') first.
// Glyph widths change:
// callers must repaginate and re-evaluate candidates before enabling editing.
// Live editing uses the converged positions through layoutRinchen.
export function clearRinchenDisplay(root) {
  for (const span of root.querySelectorAll('span[data-rinchen-display]'))
    span.replaceWith(...span.childNodes);
  root.normalize();
}
export function rinchenDisplayCandidates(root, settings, contextForLine) {
  const replacements = [];
  for (const line of measureRinchenLines(root)) {
    const context = contextForLine(line);
    // Unknown page/yi-go context must not silently opt a line into conversion.
    if (!context || line.uncertain) continue;
    const eligible = rinchenLineEligible(settings, {...context, documentLine:line.documentIndex+1});
    const positions = new Set(rinchenCandidates(line.events, {eligible, yang:settings.yang}));
    replacements.push(...line.events.filter(event => positions.has(event.offset)));
  }
  return replacements;
}
export function paintRinchenDisplay(root, settings, contextForLine) {
  clearRinchenDisplay(root);
  const replacements = rinchenDisplayCandidates(root, settings, contextForLine);
  // Reverse source order retains the earlier offsets in each original node.
  for (const event of replacements.reverse()) {
    const {node,start,end} = event.source, range = document.createRange();
    range.setStart(node,start);range.setEnd(node,end);
    const span = document.createElement('span');span.dataset.rinchenDisplay='true';
    range.surroundContents(span);
  }
  return replacements.length;
}

// Apply logical bookmarks to sanitized, unpaginated source, before hydration.
// This lets pagination measure the replacement advance rather than painting a
// wider glyph after page breaks have already been chosen.
export function applyRinchenPositions(source, positions) {
  if (!positions.length) return 0;
  const wanted = new Map();
  for (const {block, offset} of positions) {
    if (!Number.isInteger(block) || !Number.isInteger(offset) || block < 0 || offset < 0) continue;
    if (!wanted.has(block)) wanted.set(block, new Set());
    wanted.get(block).add(offset);
  }
  let count = 0;
  for (const [block, p] of [...source.children].entries()) {
    const offsets = wanted.get(block);
    if (!offsets || p.dataset.hardBreak) continue;
    const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), events = [];
    let node, offset = 0;
    while ((node = walk.nextNode())) {
      if (!node.parentElement.closest('[data-hard-shad], [data-inline-image]'))
        for (let at = 0; at < node.length; at++)
          if (node.data[at] === '།' && offsets.has(offset+at)) events.push({node,at});
      offset += node.length;
    }
    for (const {node,at} of events.reverse()) {
      const range = document.createRange();range.setStart(node,at);range.setEnd(node,at+1);
      const span = document.createElement('span');span.dataset.rinchenDisplay='true';
      range.surroundContents(span);count++;
    }
  }
  return count;
}

// Font choices and source decorations must not inherit the disposable face.
export function logicalFontFamily(element) {
  return getComputedStyle(element.closest('[data-rinchen-display]')?.parentElement || element).fontFamily;
}
