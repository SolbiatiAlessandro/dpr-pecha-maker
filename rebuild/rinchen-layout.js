import {rinchenDisplayCandidates} from './rinchen-display.js';

const signature = positions => JSON.stringify(positions.map(p=>[p.block,p.offset,p.breaks]));
// Opt-in layout API, not yet called by application controls. Context must be
// derived from each current layout, not cached page numbers. This is a bounded
// fixed-point solver for the web adaptation, not proof of native GDI parity.
export function layoutRinchen(editor, doc, settings, contextForLine, {selection, maxPasses=12, incremental=true} = {}) {
  if (editor.composing || editor.composition) return {status:'deferred', reason:'composition', passes:0};
  if (!editor.root.getClientRects().length) return {status:'deferred', reason:'hidden', passes:0};
  if (settings.enabled && (!document.fonts.check('16px Jomolhari','ཀ') ||
      !document.fonts.check('16px "Pecha Rinchen Shad"','།')))
    return {status:'deferred', reason:'fonts', passes:0};
  const restore = selection ?? editor.selection() ?? editor.savedSelection;
  const workspace = editor.root.closest('#workspace');
  const scroll = workspace && {top:workspace.scrollTop,left:workspace.scrollLeft,behavior:'instant'};
  const limit = Number.isInteger(maxPasses) && maxPasses > 0 ? Math.min(maxPasses,32) : 12;
  let positions = [], current = signature(positions), passes = 0, reason = 'limit', reusePages = 0;
  const seen = new Set([current]);
  try {
    for (; passes < limit;) {
      editor.render(doc, null, {rinchenPositions:positions, reusePages});passes++;
      const next = rinchenDisplayCandidates(editor.root, settings, contextForLine).map(e=>e.offset);
      const key = signature(next);
      if (key === current) return {status:'stable', passes, positions:next};
      if (seen.has(key)) { reason='cycle';break; }
      reusePages = incremental ? editor.rinchenUnchangedPages(positions, next) : 0;
      positions=next;current=key;seen.add(key);
    }
    // Never leave a nonconverged partial conversion or stale page layout.
    editor.render(doc);
    return {status:'unresolved', reason, passes, positions:[]};
  } catch(error) {
    editor.render(doc);
    throw error;
  } finally {
    if (restore) editor.restore(restore);
    if (workspace) workspace.scrollTo(scroll);
  }
}
