import {applyTibetanTextAdjustment} from './tibetan-text-adjustment.js';
import {fitEndLabels,copyEndLabels} from './end-labels.js';
import {importRTF} from './rtf-import.js';
import {exportRTF} from './rtf-export.js';
import {nativeSelectedFormat,nativeSelectedEffects} from './native-body-edit.js';
import {sliceNativeGlyphClipboard} from './native-glyphs.js';
import {positionPageNumber,copyPageNumber} from './page-number.js';
import {layoutRinchen} from './rinchen-layout.js';
import {sectionAt,textPage,stylePaper,styleDetachedText} from './dpr-settings.js';
import {anchoredVolume,beginSectionLayout,activateSection,endSectionLayout,reconcileSectionAnchors,materializeSectionBreaks} from './text-sections.js';
import {rinchenContext} from './rinchen-settings.js';
import { logicalFontFamily, applyRinchenPositions } from "./rinchen-display.js";
import { renderDzogThik, copyDzogThik } from "./dzog-thik.js";
import { prepareYiGo, positionYiGo, copyYiGo } from "./yi-go.js";
import { paperMargins } from "./paper.js";
import { hydrateInlineImages, inlineClipboardType, defaultInlineImage, inlineMarkup } from "./inline-images.js";
import { normalizePageImages, sameImageAsset } from "./page-images.js";
import { annotationBox, renderAnnotations } from "./annotations.js";
import { pageType, sanitizeHTML } from "./document.js";
import { normalizeFolioPhrase } from './folio-phrase.js';
import { pageImageGeometry, pageImageTextInsets } from "./page-images.js";
const inlineAtom = "[data-inline-image], [data-hard-shad]";
const PX = 96;
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const textBoundaries = (text) => [...graphemes.segment(text)].map((s) => s.index).concat(text.length);
const textNodes = (root) => {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    nodes = [];
  while (w.nextNode()) if (w.currentNode.length) nodes.push(w.currentNode);
  return nodes;
};
function selectedNativeGlyphs(root) {
  const selection=getSelection();
  if(!selection?.rangeCount||selection.isCollapsed)return false;
  const range=selection.getRangeAt(0);
  return root.contains(range.startContainer)&&root.contains(range.endContainer)&&
    [...root.querySelectorAll('[data-native-glyphs]')].some(span=>range.intersectsNode(span));
}
// A newly joined combining sequence needs one shaping run. Discard source
// identity for runs crossing a resulting grapheme boundary before compaction.
function releaseJoinedGlyphs(root) {
  let text='',released=false;const runs=[];
  function walk(node){
    if(node.nodeType===Node.TEXT_NODE){text+=node.data;return;}
    if(node.nodeType!==Node.ELEMENT_NODE)return;
    if(node.tagName==='BR'){text+='\n';return;}
    const start=text.length;
    for(const child of node.childNodes)walk(child);
    if(node.hasAttribute('data-native-glyphs'))runs.push({node,start,end:text.length});
  }
  walk(root);if(!runs.length)return false;
  const boundaries=new Set(textBoundaries(text));
  for(const {node,start,end}of runs)if(!boundaries.has(start)||!boundaries.has(end)){
    node.removeAttribute('data-native-glyphs');released=true;
  }
  return released;
}
// Joining equivalent insertion runs keeps combining sequences in one text
// node. Chromium can paint split clusters correctly but lose their marks in
// PDF text mappings. Never merge image/shad or other semantic wrappers.
function compactInsertionRuns(root) {
  const signature = node => node.nodeType === Node.ELEMENT_NODE &&
    /^(SPAN|B|STRONG|I|EM|U|S|STRIKE)$/.test(node.tagName) &&
    (!node.style.fontSize || /^(?:[\d.]+(?:px|pt))$/.test(node.style.fontSize)) &&
    !/^(bolder|lighter)$/.test(node.style.fontWeight) &&
    [...node.attributes].every(a => a.name === "style")
      ? node.tagName + ":" + (node.getAttribute("style") || "") : null;
  for (const child of [...root.children]) compactInsertionRuns(child);
  root.normalize();
  for (const node of [...root.children]) {
    const key = signature(node);
    if (!key) continue;
    if (node.tagName === "SPAN" && signature(root) === key) { node.replaceWith(...node.childNodes); continue; }
    if (!node.childNodes.length) { node.remove(); continue; }
    while (node.tagName === "SPAN" && node.childNodes.length === 1 && signature(node.firstChild) === key)
      node.replaceChildren(...node.firstChild.childNodes);
    while (signature(node.nextSibling || {}) === key) {
      const next = node.nextSibling;
      node.append(...next.childNodes); next.remove(); compactInsertionRuns(node);
    }
  }
  root.normalize();
}
function point(root, offset, breaks, preferFollowing = false) {
  const originalOffset = offset, originalBreaks = breaks;
  // A BR occupies no text offset. Keep its ordinal as well, so a caret or
  // selection on either side survives pagination, dialog focus and undo.
  if (Number.isInteger(breaks)) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      { acceptNode: n => n.nodeType === Node.TEXT_NODE || n.nodeName === 'BR'
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP });
    while (walk.nextNode()) {
      const node = walk.currentNode;
      if (node.nodeName === 'BR') {
        const index = [...node.parentNode.childNodes].indexOf(node);
        if (offset === 0 && breaks === 0) return preferFollowing
          ? point(root, originalOffset, originalBreaks) : [node.parentNode, index];
        breaks--;
        if (offset === 0 && breaks === 0 && !preferFollowing) return [node.parentNode, index + 1];
      } else {
        if (offset < node.length || (offset === node.length && breaks <= 0 && !preferFollowing)) {
          const atom = node.parentElement.closest(inlineAtom);
          return atom ? [atom.parentNode, [...atom.parentNode.childNodes].indexOf(atom) + (offset ? 1 : 0)] : [node, offset];
        }
        offset -= node.length;
      }
    }
    return [root, root.childNodes.length];
  }
  const nodes = textNodes(root);
  for (const node of nodes) {
    if (offset < node.length || (offset === node.length && !preferFollowing)) {
      const atom = node.parentElement.closest(inlineAtom);
      if (atom) return [atom.parentNode, [...atom.parentNode.childNodes].indexOf(atom) + (offset ? 1 : 0)];
      return [node, offset];
    }
    offset -= node.length;
  }
  return nodes.length ? [nodes.at(-1), nodes.at(-1).length] : [root, 0];
}
function offset(root, node, position) {
  const r = document.createRange();
  r.selectNodeContents(root);
  try {
    r.setEnd(node, position);
    return r.toString().length;
  } catch {
    return 0;
  }
}
// Text offsets alone cannot distinguish the end of one paragraph from the
// start of the next (including empty paragraphs and explicit page breaks).
function blocks(editors) {
  const groups = [];
  for (const e of editors) for (const p of e.children) {
    if (p.dataset.continuation && groups.length) groups.at(-1).push(p);
    else groups.push([p]);
  }
  return groups;
}
function bookmark(editors, node, position) {
  if (editors.includes(node)) {
    const atEnd = position >= node.childNodes.length;
    node = atEnd ? node.lastElementChild : node.childNodes[position];
    if (!node) return null;
    position = atEnd ? node.childNodes.length : 0;
  }
  const groups = blocks(editors);
  for (let block = 0; block < groups.length; block++) {
    let at = 0, breaks = 0;
    for (const p of groups[block]) {
      if (p.contains(node)) {
        const r = document.createRange(); r.setStart(p, 0); r.setEnd(node, position);
        return { block, offset: at + offset(p, node, position), breaks: breaks + r.cloneContents().querySelectorAll('br').length };
      }
      at += p.textContent.length;
      breaks += p.querySelectorAll('br').length;
    }
  }
  return null;
}
function bookmarkedPoint(editors, mark, preferFollowing = false) {
  const group = blocks(editors)[mark?.block];
  if (!group) return null;
  let at = mark.offset, breaks = mark.breaks;
  for (const p of group) {
    const count = p.querySelectorAll('br').length;
    const following = preferFollowing && p !== group.at(-1) && at === p.textContent.length && breaks === count;
    if (!following && (at < p.textContent.length || (at === p.textContent.length && (breaks === undefined || breaks <= count))))
      return { editor: p.closest('.page-editor'), point: point(p, at, breaks) };
    at -= p.textContent.length;
    if (breaks !== undefined) breaks -= count;
  }
  const p = group.at(-1);
  return { editor: p.closest('.page-editor'), point: point(p, p.textContent.length) };
}
function trimFragmentRange(range, root, edge) {
  // Range.deleteContents leaves an empty enclosing run at the retained edge.
  // Remove only those newly emptied ancestors, not authored empty runs elsewhere
  // in the fragment, BRs, or semantic image/shad atoms.
  let node = range[edge + "Container"];
  if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
  range.deleteContents();
  while (node && node !== root &&
    /^(SPAN|B|STRONG|I|EM|U|S|SUB|SUP)$/.test(node.tagName) &&
    !node.matches(inlineAtom) &&
    [...node.childNodes].every(n => n.nodeType === Node.TEXT_NODE && !n.length)) {
    const parent = node.parentNode;
    node.remove(); node = parent;
  }
}
function fragmentAt(p, start, end) {
  if (start === end) return p.cloneNode(false);
  // Trimming a clone preserves enclosing inline styles. cloneContents on a
  // range wholly inside <b>/<span> would return bare text and drop that style.
  const copy = p.cloneNode(true), r = document.createRange();
  if (end < p.textContent.length) {
    r.setStart(...point(copy, end));
    r.setEnd(copy, copy.childNodes.length);
    trimFragmentRange(r, copy, "start");
  }
  if (start > 0) {
    r.setStart(copy, 0);
    r.setEnd(...point(copy, start));
    trimFragmentRange(r, copy, "end");
  }
  return copy;
}
// Editing and explicit-break pagination ranges include BR ordinals.
// Trim a clone to retain enclosing inline styles.
function fragmentBetween(p, start, end, retainGlyphs=false) {
  const copy = p.cloneNode(true), r = document.createRange();
  if(retainGlyphs)sliceNativeGlyphClipboard(copy,start?.offset??0,end?.offset??p.textContent.length);
  if (end) {
    r.setStart(...point(copy, end.offset, end.breaks));
    r.setEnd(copy, copy.childNodes.length); trimFragmentRange(r, copy, "start");
  }
  if (start) {
    r.setStart(copy, 0);
    r.setEnd(...point(copy, start.offset, start.breaks)); trimFragmentRange(r, copy, "end");
  }
  return copy;
}
function alignFirstBaseline(editor) {
  const paragraph=[...editor.children].find(p=>!p.dataset.hardBreak);
  if (!paragraph || !editor.getClientRects().length) return;
  // A zero-size inline block sits on the browser's real baseline. Measure it
  // after pagination, before restoring selection; never store the probe.
  const probe=document.createElement('span');
  probe.style.cssText='display:inline-block;width:0;height:0;padding:0;margin:0;border:0;font-size:0;line-height:0;vertical-align:baseline';
  paragraph.prepend(probe);
  const baseline=probe.getBoundingClientRect().top-editor.getBoundingClientRect().top;
  probe.remove();
  editor.style.setProperty('--first-baseline',baseline+'px');
  editor.style.top=(Number(editor.dataset.firstBaseline)-baseline)+'px';
}
export class VisualEditor {
  constructor(root, onChange, onSelection, beforeChange) {
    this.root = root;
    this.onChange = onChange;
    this.onSelection = onSelection;
    this.beforeChange = beforeChange;
    this.savedSelection = null;
    this.formatSelection = null;
    this.rendering = false;
    this.typeover = false;
    this.scrollToPage = true;
    this.wrapToWindow = false;
    this.lockedKeyboard = false;
    this.lockedFont = {fontFamily:'Jomolhari',fontSize:'20pt',fontWeight:'normal',fontStyle:'normal',textDecoration:'none',color:'#000000'};
    for(const event of ['pointerdown','beforeinput','compositionstart'])root.addEventListener(event,()=>{this.formatSelection=null;});
    root.addEventListener("keydown", (e) => {
      // Match the existing app shortcuts: B/U toggle emphasis and T opens Font.
      // They preserve the logical selection, so retain its validated endpoints.
      const key=e.key.toLowerCase(),formatShortcut=!this.composing&&!e.isComposing&&e.keyCode!==229&&(e.ctrlKey||e.metaKey)&&(['b','u'].includes(key)||key==='t'&&!e.altKey);
      // Keep known selection boundaries until the typing/deletion/Cut handler consumes
      // them. Unsupported beforeinput paths still clear them below.
      const deleteSelection=!this.composing&&!e.isComposing&&e.keyCode!==229&&
        ((!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&['Backspace','Delete'].includes(e.key))||
        ((e.ctrlKey||e.metaKey)&&!e.altKey&&key==='x'));
      const typedSelection=!this.composing&&!e.isComposing&&e.keyCode!==229&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&/^[\x20-\x7e]$/.test(e.key);
      const historyShortcut=!this.composing&&!e.isComposing&&e.keyCode!==229&&(e.ctrlKey||e.metaKey)&&key==='z';
      const copyShortcut=!this.composing&&!e.isComposing&&e.keyCode!==229&&(e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&key==='c';
      const dialogShortcut=!this.composing&&!e.isComposing&&e.keyCode!==229&&(e.ctrlKey||e.metaKey)&&!e.altKey&&['i','s','p'].includes(key);
      if(!['Control','Meta','Alt','Shift'].includes(e.key)&&!formatShortcut&&!deleteSelection&&!typedSelection&&!historyShortcut&&!copyShortcut&&!dialogShortcut)this.formatSelection=null;
      this.queuePageScroll(e);
      this.navigatePages(e);
    });
    root.addEventListener("compositionstart", () => {
      this.finishComposition(true);
      const original = { html: this.doc.html, selection: this.selection() || this.savedSelection, pendingFormat: this.pendingFormat };
      // Composition needs editable text in one host, including when a
      // selection contains a non-editable inline atom. Stage a placeholder
      // while retaining the committed model for cancellation, recovery/undo.
      const selection = getSelection(), range = selection.rangeCount ? selection.getRangeAt(0) : null;
      const selectedAtom = range && !selection.isCollapsed &&
        [...root.querySelectorAll(inlineAtom)].some(image => range.intersectsNode(image));
      if ((this.lockedKeyboard || this.pendingTypingStyle() || this.spansPages() || this.spansOrdinaryParagraphs() || this.needsBreakInsertion() || selectedAtom || selectedNativeGlyphs(root)) && this.replaceAcrossPages({ text: "\u200b", notify: false, force: true, ...this.typingFormat() })) {
        const end = this.selection().focus;
        // Select the staged character in its own editing host, rather than
        // the equivalent end-of-previous-page point after a BR.
        this.restore({ anchor: { ...end, offset: end.offset - 1 }, focus: end }, true);
        this.doc.html = original.html;
        original.bridged = true;
        original.candidate = "";
      }
      this.composing = true;
      this.composition = original;
    });
    root.addEventListener("compositionupdate", e => {
      if (this.composition) this.composition.candidate = e.data;
    });
    root.addEventListener("compositionend", e => {
      if (this.composition) this.composition.cancelled = e.data === "";
      this.composing = false;
      // Some engines emit the final input after compositionend. Keep the same
      // editing host through that event, then collect/reflow the committed text.
      this.compositionTimer = setTimeout(() => this.finishComposition(), 0);
    });
    root.addEventListener("beforeinput", (e) => {
      if (this.composition || e.isComposing) return;
      const paragraphReplacement = (['insertText','insertReplacementText','insertParagraph','insertLineBreak'].includes(e.inputType) || e.inputType.startsWith('delete')) && this.spansOrdinaryParagraphs();
      // Chromium can emit beforeinput but leave a selected trailing/blank
      // BR untouched. Delete the logical range, including its BR ordinals.
      const selection = getSelection();
      const selectedBreakDeletion = e.inputType.startsWith('delete') &&
        !selection.isCollapsed && selection.rangeCount &&
        selection.getRangeAt(0).cloneContents().querySelector('br');
      if (this.spansPages() || selectedNativeGlyphs(root) || paragraphReplacement || selectedBreakDeletion) {
        const changes = {
          insertText: { text: e.data || "" },
          insertReplacementText: { text: e.data || "" },
          insertParagraph: { text: "\n" },
          insertLineBreak: { text: "\n", soft: true },
          deleteContentBackward: { text: "" },
          deleteContentForward: { text: "" },
          deleteByCut: { text: "" },
        };
        const change = e.inputType.startsWith("delete") ? { text: "" } : changes[e.inputType];
        if (change) {
          e.preventDefault();
          this.replaceAcrossPages({...change, force:true, ...(['insertText','insertReplacementText'].includes(e.inputType) ? this.typingFormat() : {})});
          return;
        }
      }
      if ((this.pendingTypingStyle() || this.needsBreakInsertion()) && ['insertParagraph','insertLineBreak'].includes(e.inputType)) {
        const style=this.pendingTypingStyle() && {...this.pendingTypingStyle()};
        e.preventDefault();
        this.replaceAcrossPages({text:'\n',soft:e.inputType==='insertLineBreak',force:true,...this.typingFormat()});
        if (style) this.pendingFormat={doc:this.doc,html:this.doc.html,mark:{...this.selection().focus},style};
        this.onSelection?.();
        return;
      }
      if (this.deleteInlineAtCaret(e)) return;
      if (this.typeoverInput(e)) return;
      if ((this.lockedKeyboard || this.pendingTypingStyle() || this.needsBreakInsertion()) && ['insertText','insertReplacementText'].includes(e.inputType) && e.data) {
        e.preventDefault();
        this.replaceAcrossPages({text:e.data,force:true,...this.typingFormat()});
        return;
      }
      if (this.deleteSoftBreakAtCaret(e)) return;
      if (this.deleteAtParagraphBoundary(e)) return;
      this.deleteAtPageBoundary(e);
    });
    root.addEventListener("input", (e) => {
      if (this.rendering || this.composing || e.isComposing) return;
      if (this.composition) { this.finishComposition(); return; }
      this.doc.html = this.collect();
      const sel = this.selection();
      this.render(this.doc, sel);
      onChange();
    });
    // Both the keyboard event and asynchronous Edit > Paste use this validated
    // content path; the caller is responsible for restoring a current selection.
    this.pasteClipboard = data => {
      const packet = data.getData(inlineClipboardType);
      if (packet) {
        try {
          const payload=JSON.parse(packet), source=document.createElement('div');
          source.innerHTML=sanitizeHTML(payload.html);
          const parsed=normalizePageImages({html:source.innerHTML,imageAssets:payload.imageAssets,inlineImages:payload.inlineImages});
          const assets=[...this.doc.imageAssets], placements=[...(this.doc.inlineImages||[])];
          for(const atom of source.querySelectorAll('[data-inline-image]')) {
            const old=parsed.inlineImages.find(p=>p.id===atom.dataset.inlineImage),asset=parsed.imageAssets.find(a=>a.id===old.asset);
            let shared=assets.find(a=>sameImageAsset(a,asset));
            if(!shared){shared={...asset,id:crypto.randomUUID()};assets.push(shared);}
            const next=defaultInlineImage(shared);placements.push(next);atom.dataset.inlineImage=next.id;
          }
          this.beforeChange?.();this.doc.imageAssets=assets;this.doc.inlineImages=placements;
          this.replaceAcrossPages({html:source.innerHTML,force:true});
        } catch { /* An invalid clipboard packet must not change the document. */ }
        return;
      }
      const html = data.getData("text/html"),
        plain = data.getData("text/plain");
      const rtf = data.getData('text/rtf') || data.getData('application/rtf');
      if (!html && rtf && !data.files?.length) {
        const tell = message => root.dispatchEvent(new CustomEvent('clipboardmessage', {detail:message}));
        try {
          // Parse before checkpointing or changing the selected text. An invalid
          // rich representation must not silently replace it with plain text.
          const parsed = importRTF(rtf, this.doc), source = document.createElement('div');
          if (parsed.warnings.some(w=>/(?:RTF picture|PNG) was skipped/.test(w))) throw Error('An unsupported or invalid RTF picture could not be pasted. Use supported PNG pictures.');
          source.innerHTML = parsed.doc.html;
          if (!source.textContent && !source.querySelector('[data-hard-break]')) {
            tell('The RTF clipboard contains no text.'); return;
          }
          const selection = this.logicalSelection().selection;
          if (!selection?.anchor || !selection.focus) return;
          const paragraphs = [...root.querySelectorAll('.page-editor > p')].filter(p=>!p.dataset.continuation || p.dataset.hardBreak);
          const edgeStyles = [selection.anchor.block, selection.focus.block].map(block=>{
            if (!paragraphs[block]) throw Error('Select text inside a paragraph and paste again.');
            const style = getComputedStyle(paragraphs[block]);
            return Object.fromEntries(['fontFamily','fontSize','fontWeight','fontStyle','textDecoration','color'].map(key=>[key,style[key]]));
          });
          // RTF pictures have explicit imported geometry, unlike the internal
          // clipboard's deliberate reset-to-default placement policy. Allocate
          // new instance IDs and share pixels only when density also matches.
          const assets=[...this.doc.imageAssets], placements=[...this.doc.inlineImages];
          for (const atom of source.querySelectorAll('[data-inline-image]')) {
            const old=parsed.doc.inlineImages.find(p=>p.id===atom.dataset.inlineImage);
            const asset=parsed.doc.imageAssets.find(a=>a.id===old.asset);
            let shared=assets.find(a=>sameImageAsset(a,asset));
            if (!shared) {shared={...asset,id:crypto.randomUUID()};assets.push(shared);}
            const next={...old,id:crypto.randomUUID(),asset:shared.id};
            placements.push(next);atom.dataset.inlineImage=next.id;
          }
          // Validate the combined document limits before checkpoint or mutation.
          const merged=normalizePageImages({...this.doc,html:this.collect()+source.innerHTML,imageAssets:assets,inlineImages:placements});
          this.beforeChange?.();
          this.doc.imageAssets=merged.imageAssets;this.doc.inlineImages=merged.inlineImages;
          this.replaceAcrossPages({html:source.innerHTML, force:true, inheritStyle:false, edgeStyles});
          tell([parsed.doc.inlineImages.length?'Pasted RTF text and pictures.':'Pasted RTF text.', ...parsed.warnings].join(' '));
        } catch (error) {
          tell('RTF paste cancelled. ' + error.message);
        }
        return;
      }
      if (!html && !data.files?.length && plain && this.nativeTextEdit?.(plain)) return;
      if (!html && !data.files?.length && plain && this.pendingTypingStyle()) {
        this.beforeChange?.();
        this.replaceAcrossPages({text:plain,force:true,...this.typingFormat()});
        return;
      }
      const safeHTML = html ? this.textOnlyPaste(html) : '';
      if (this.spansPages() || this.needsBreakInsertion() || safeHTML.includes('data-hard-shad="true"')) {
        this.beforeChange?.();
        this.replaceAcrossPages(html ? { html: safeHTML, force: true } : { text: plain, force: true });
        return;
      }
      // insertHTML emits input without a beforeinput checkpoint in Chromium.
      // Save the application snapshot before the single-page paste mutates DOM.
      this.beforeChange?.();
      // Logical replacement preserves receiving/surviving styles across
      // ordinary paragraphs and normalizes pasted CR/LF within one paragraph.
      // Structural markers retain their existing route.
      const selection = this.selection() || this.savedSelection;
      if (!html && !data.files?.length && plain && selection?.anchor &&
          ((/[\r\n]/.test(plain) && selection.anchor.block === selection.focus?.block) || this.spansOrdinaryParagraphs(selection)) &&
          this.replaceAcrossPages({text:plain,force:true})) return;
      // Inserting a fresh paragraph for a single line discards the receiving
      // selection's formatting. Use the browser's text insertion, as typing
      // does; native, pending-format and cross-page paths have already run.
      if (!html && plain && !/[\r\n]/.test(plain)) {
        document.execCommand("insertText", false, plain);
        return;
      }
      document.execCommand(
        "insertHTML",
        false,
        html
          ? this.textOnlyPaste(html)
          : plain
              .split("\n")
              .map((t) => {
                const p = document.createElement("p");
                p.textContent = t;
                return p.outerHTML;
              })
              .join(""),
      );
    };
    root.addEventListener("paste", e => {
      if (!e.target.closest(".page-editor")) return;
      e.preventDefault();
      this.pasteClipboard(e.clipboardData);
    });
    for (const type of ["copy", "cut"]) root.addEventListener(type, (e) => {
      if (!e.clipboardData || this.composition || this.rendering) return;
      const range=getSelection().rangeCount ? getSelection().getRangeAt(0) : null;
      if (!range || range.collapsed) return;
      const hasImage=range && [...root.querySelectorAll('[data-inline-image]')].some(n=>range.intersectsNode(n));
      const hasNative=range && [...root.querySelectorAll('[data-native-glyphs]')].some(n=>range.intersectsNode(n));
      const { host, selection: s } = this.logicalSelection();
      if (!s?.anchor || !s.focus) return;
      styleDetachedText(host,this.doc);
      const selected = [...host.children].slice(s.anchor.block, s.focus.block + 1)
        .map((p, i, list) => fragmentBetween(p, i === 0 ? s.anchor : null,
          i === list.length - 1 ? s.focus : null,true));
      for(const p of selected){p.style.fontFamily ||= this.doc.font;p.style.fontSize ||= this.doc.size+'pt';}
      const html=selected.map(p=>p.outerHTML).join('');
      if (hasImage || hasNative) {
        const records=normalizePageImages({...this.doc,html,pageImages:[]});
        e.clipboardData.setData(inlineClipboardType,JSON.stringify({html,imageAssets:records.imageAssets,inlineImages:records.inlineImages}));
      }
      e.clipboardData.setData("text/html", html);
      let rtfNotice='';
      try {
        const result=exportRTF({...this.doc,html});
        e.clipboardData.setData('text/rtf',result.rtf);
        if(result.warnings.length)rtfNotice='RTF clipboard: '+result.warnings.join(' ');
      } catch(error) {
        rtfNotice='RTF clipboard unavailable; HTML and plain text copied. '+error.message;
      }
      e.clipboardData.setData("text/plain", selected.map((p) => {
        p.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
        return p.textContent;
      }).join("\n"));
      e.preventDefault();
      if (type === "cut") {
        if (!this.nativeTextEdit?.('')) {
          this.beforeChange?.();
          this.replaceAcrossPages({ text: "", force: true });
        }
      }
      if(rtfNotice)root.dispatchEvent(new CustomEvent('clipboardmessage',{detail:rtfNotice}));
    });
    // Focus can leave a contenteditable before its queued selectionchange
    // fires. Capture now, while the native document range is still available.
    root.addEventListener("focusout", () => {
      if (this.rendering || this.composition) return;
      const selection = this.selection();
      if (selection) this.savedSelection = selection;
    });
    document.addEventListener("selectionchange", () => {
      const s = this.selection();
      this.paintSelection();
      if (s) {
        this.selectedFormatAffinity(s);
        this.savedSelection = s;
        onSelection?.();
      }
    });
  }
  editors() {
    return [...this.root.querySelectorAll(".page-editor")];
  }
  // Deferred choices and the caret of a committed native Font transaction can
  // supply typing state even when no visible character carries that style yet.
  pendingTypingStyle() {
    const pending=this.pendingFormat, s=this.selection()||this.savedSelection;
    const same=(a,b)=>a&&b&&a.block===b.block&&a.offset===b.offset&&(a.breaks||0)===(b.breaks||0);
    if (!pending) return this.nativeCaretStyle?.()??null;
    if (pending.doc!==this.doc || pending.html!==this.doc.html || !s ||
        !same(s.anchor,s.focus) || !same(s.anchor,pending.mark)) {
      this.pendingFormat=null; return this.nativeCaretStyle?.()??null;
    }
    return pending.style;
  }
  caretTypingStyle() {
    const pending=this.pendingTypingStyle();
    if(pending)return {...pending};
    // Read source state for a style choice without creating deferred input.
    const sourceStyle=this.nativeSourceCaretStyle?.();
    if(sourceStyle)return {...sourceStyle};
    const s=this.selection()||this.savedSelection,node=getSelection().anchorNode;
    if(!s || s.start!==s.end || !node || !this.root.contains(node))return null;
    const element=node.nodeType===Node.TEXT_NODE?node.parentElement:node;
    const computed=getComputedStyle(element),style=Object.fromEntries(
      ['fontFamily','fontSize','fontWeight','fontStyle','textDecoration','color'].map(k=>[k,computed[k]]));
    style.fontFamily=logicalFontFamily(element);
    const lines=new Set();
    for(let e=element;e&&this.root.contains(e);e=e.parentElement)
      for(const line of getComputedStyle(e).textDecorationLine.split(/\s+/))
        if(['underline','line-through','overline'].includes(line))lines.add(line);
    style.textDecoration=[...lines].join(' ')||'none';
    return style;
  }
  typingFormat() {
    if (!this.lockedKeyboard) {
      const style=this.pendingTypingStyle();
      return style?{textStyle:{...style},inheritStyle:false}:{};
    }
    const textStyle={...this.lockedFont};
    if (textStyle.fontFamily.includes(',')) textStyle.fontFamily=JSON.stringify(textStyle.fontFamily);
    return {textStyle,inheritStyle:false};
  }
  goToPage(number) {
    const e = this.editors()[number - 1];
    if (!Number.isInteger(number) || !e) return false;
    e.focus({ preventScroll: true });
    const p = e.querySelector('p:not([data-hard-break])') || e.firstElementChild || e;
    const r = document.createRange();
    r.setStart(...point(p, 0)); r.collapse(true);
    getSelection().removeAllRanges(); getSelection().addRange(r);
    this.savedSelection = this.selection(); this.paintSelection(); this.onSelection?.();
    e.closest('.paper').scrollIntoView({ block: 'start', inline: 'nearest' });
    return true;
  }
  finishComposition(force = false) {
    if (!this.composition || (this.composing && !force)) return;
    clearTimeout(this.compositionTimer);
    const original = this.composition;
    const cancelled = original.bridged && (original.cancelled || (force && !original.candidate));
    const html = cancelled ? original.html : this.collect();
    const selection = cancelled ? original.selection : this.selection();
    this.composition = null;
    this.composing = false;
    if (html !== original.html) this.beforeChange?.(original.selection);
    this.doc.html = html;
    this.render(this.doc, selection);
    if (cancelled) this.pendingFormat=original.pendingFormat;
    if (html !== original.html) this.onChange();
  }
  deleteInlineAtCaret(event) {
    if (!['deleteContentBackward','deleteContentForward'].includes(event.inputType)) return false;
    const selection=this.selection();if(!selection?.anchor)return false;
    if(selection.start!==selection.end) {
      const r=getSelection().getRangeAt(0);
      if(![...this.root.querySelectorAll(inlineAtom)].some(e=>r.intersectsNode(e)))return false;
    } else {
      const {host}=this.logicalSelection(),mark=selection.anchor;
      // BR has no text offset: a break adjacent to the caret must be deleted
      // before an atom beyond it, even though both share the same text offset.
      const paragraph = host.children[mark.block], edge = document.createRange();
      edge.selectNodeContents(paragraph);
      const caret = point(paragraph, mark.offset, mark.breaks);
      const backward = event.inputType === 'deleteContentBackward';
      if (backward) edge.setEnd(...caret); else edge.setStart(...caret);
      const fragment = edge.cloneContents(), walk = document.createTreeWalker(fragment,
        NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
        {acceptNode: n => n.nodeName === 'BR' || (n.nodeType === Node.TEXT_NODE && n.length)
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP});
      let adjacent = null;
      while (walk.nextNode()) { adjacent = walk.currentNode; if (!backward) break; }
      const at=mark.offset-(event.inputType==='deleteContentBackward'?1:0),p=host.children[mark.block];
      if(at<0||at>=p.textContent.length||!fragmentAt(p,at,at+1).querySelector(inlineAtom))return false;
      if (adjacent?.nodeName === 'BR') {
        const breaks = mark.breaks - (backward ? 1 : 0);
        this.restore({anchor:{...mark,breaks},focus:{...mark,breaks:breaks+1}});
      } else {
        this.restore({anchor:{...mark,offset:at},focus:{...mark,offset:at+1}});
      }
    }
    event.preventDefault();return this.replaceAcrossPages({text:'',force:true});
  }
  typeoverInput(event) {
    if (!this.typeover || this.overwriting || event.isComposing || event.inputType !== "insertText" || !event.data) return false;
    const s = getSelection();
    if (!s.isCollapsed || !s.rangeCount || !this.root.contains(s.anchorNode)) return false;
    let startNode = s.anchorNode, originalOffset = s.anchorOffset, elementCaret = false;
    if (startNode.nodeType === Node.ELEMENT_NODE) {
      // Paragraph-start and BR bookmarks can place the caret on an element.
      // Resolve the next text run without crossing a return, paragraph or
      // semantic atom. Ordinary format edges retain their existing behavior.
      const paragraph = startNode.closest('p');
      if (!paragraph) return false;
      const prefix = document.createRange(); prefix.selectNodeContents(paragraph);
      prefix.setEnd(startNode, originalOffset);
      const visible = node => node.nodeName === 'BR' ||
        node.nodeType === Node.TEXT_NODE && node.length ||
        node.nodeType === Node.ELEMENT_NODE && node.matches(inlineAtom);
      const walk = root => document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
        {acceptNode: node => visible(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP});
      const before = walk(prefix.cloneContents()); let previous;
      while (before.nextNode()) previous = before.currentNode;
      if (previous && previous.nodeName !== 'BR') return false;
      const group = blocks(this.editors()).find(parts => parts.includes(paragraph));
      if (!group) return false;
      for (const part of group.slice(group.indexOf(paragraph))) {
        const tail = document.createRange(); tail.selectNodeContents(part);
        if (part === paragraph) tail.setStart(startNode, originalOffset);
        const next = walk(part);
        while (next.nextNode()) if (tail.intersectsNode(next.currentNode)) {
          if (next.currentNode.nodeType !== Node.TEXT_NODE || next.currentNode.parentElement.closest(inlineAtom)) {
            // Insert at the boundary instead of consuming an atom/return.
            // Native insertion beside an atom can move before the prior BR.
            event.preventDefault();
            return this.replaceAcrossPages({text:event.data,force:true,...this.typingFormat()});
          }
          startNode = next.currentNode; originalOffset = 0; elementCaret = true; break;
        }
        if (elementCaret) break;
      }
    }
    if (startNode.nodeType !== Node.TEXT_NODE) return false;
    const start = textBoundaries(startNode.data).findLast(at => at <= originalOffset);
    let remaining = [...graphemes.segment(event.data)].length;
    const groups = blocks(this.editors()), mark = bookmark(this.editors(), startNode, originalOffset);
    if (!mark) return false;
    const group = groups[mark.block], preceding = group.map(p => p.textContent).join("").slice(0, mark.offset);
    const previous = [...graphemes.segment(preceding)].at(-1)?.segment;
    // Combining input extends the preceding cluster instead of erasing the next.
    if (previous && [...graphemes.segment(previous + event.data)][0].segment.length > previous.length) remaining--;
    if (!remaining) return false;
    const formatPath = node => {
      const parts = [];
      for (let e = node.parentElement; e && e.tagName !== "P"; e = e.parentElement) parts.push(e.tagName + ":" + e.getAttribute("style"));
      return parts.join("/");
    };
    const format = formatPath(startNode);
    let node = startNode, end = start, consumed = 0, boundaries = textBoundaries(startNode.data);
    let boundaryIndex = boundaries.findIndex(at => at > end);
    while (remaining) {
      const next = boundaries[boundaryIndex];
      if (next !== undefined) { end = next; boundaryIndex++; remaining--; consumed++; continue; }
      // Cross an automatic page split only when it continues the same run.
      // Real paragraph/soft breaks and inline format boundaries stay intact.
      const p = node.parentElement.closest("p"), index = group.indexOf(p), continuation = group[index + 1];
      if (!continuation || textNodes(p).at(-1) !== node) break;
      const tail = document.createRange(); tail.selectNodeContents(p); tail.setStart(node, node.length);
      const following = textNodes(continuation)[0];
      if (tail.cloneContents().querySelector("br") || !following || formatPath(following) !== format) break;
      const head = document.createRange(); head.selectNodeContents(continuation); head.setEnd(following, 0);
      if (head.cloneContents().querySelector("br")) break;
      node = following; end = 0; boundaries = textBoundaries(node.data); boundaryIndex = 1;
    }
    if (!consumed) return false;
    event.preventDefault();
    const typing=this.typingFormat();
    s.setBaseAndExtent(startNode, start, node, end);
    this.overwriting = true;
    try {
      if (!this.replaceAcrossPages({ text: event.data, force:(elementCaret&&selectedNativeGlyphs(this.root))||this.lockedKeyboard||!!typing.textStyle, ...typing })) document.execCommand("insertText", false, event.data);
    } finally { this.overwriting = false; }
    return true;
  }
  queuePageScroll(event) {
    const edge = (event.ctrlKey || event.metaKey) && ['Home', 'End'].includes(event.key);
    if (this.wrapToWindow || !this.scrollToPage || this.composing || event.isComposing || event.keyCode === 229 ||
        event.altKey || (!edge && (event.ctrlKey || event.metaKey)) ||
        !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key) ||
        !event.target.closest('.page-editor') || document.querySelector('dialog[open]')) return;
    const workspace = this.root.closest('#workspace'), selection = getSelection();
    if (!workspace || !this.root.contains(selection.focusNode)) return;
    const before = { top: workspace.scrollTop, node: selection.focusNode, offset: selection.focusOffset };
    requestAnimationFrame(() => {
      if (this.wrapToWindow || !this.scrollToPage || this.composing || !this.root.contains(document.activeElement)) return;
      const s = getSelection(), node = s.focusNode;
      if (!node || (node === before.node && s.focusOffset === before.offset)) return;
      const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
      const editor = element.closest('.page-editor');
      if (!editor) return;
      const range = document.createRange(); range.setStart(node, s.focusOffset); range.collapse(true);
      const caret = range.getBoundingClientRect(), view = workspace.getBoundingClientRect();
      if (!caret.height) return;
      const paragraphs = [...editor.children].filter(p => !p.dataset.hardBreak);
      const lineRects = p => { const r = document.createRange(); r.selectNodeContents(p); return [...r.getClientRects()].filter(r => r.height); };
      const first = paragraphs[0], last = paragraphs.at(-1);
      if (!first || !last) return;
      const firstTop = Math.min(...lineRects(first).map(r => r.top));
      const lastBottom = Math.max(...lineRects(last).map(r => r.bottom));
      const line = parseFloat(getComputedStyle(element.closest('p') || editor).lineHeight) || 36;
      const oldTop = caret.top + workspace.scrollTop - before.top;
      const oldBottom = caret.bottom + workspace.scrollTop - before.top;
      // Native page scrolling changes alignment only at the first/last text
      // line outside the viewport. Other lines keep normal caret scrolling.
      if (oldBottom > view.bottom - line && Math.abs(caret.top - firstTop) < caret.height / 2)
        workspace.scrollTop += caret.top - view.top - line;
      else if (oldTop < view.top + line && editor !== this.editors().at(-1) &&
          Math.abs(caret.bottom - lastBottom) < caret.height / 2)
        workspace.scrollTop += caret.bottom - view.bottom + line;
    });
  }
  navigatePages(event) {
    if (this.composing || event.isComposing || event.keyCode === 229) return;
    if (event.ctrlKey && !event.altKey && !event.metaKey &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key) &&
        event.target.closest('.page-editor') && !document.querySelector('dialog[open]')) {
      const workspace = this.root.closest('#workspace');
      if (workspace) {
        event.preventDefault();
        const vertical = ['ArrowUp', 'ArrowDown'].includes(event.key);
        const node = getSelection().focusNode;
        const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
        const line = parseFloat(getComputedStyle(element?.closest('p') || event.target).lineHeight) || 36;
        // Original Ctrl-arrows send scrollbar line commands, not caret moves.
        // Shift makes vertical steps two units; horizontal steps remain 0.1in.
        const amount = vertical ? (event.shiftKey ? 2 : line) : 9.6;
        const sign = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1;
        workspace.scrollBy({ top: vertical ? sign * amount : 0,
          left: vertical ? 0 : sign * amount, behavior: 'instant' });
        return;
      }
    }
    const documentEdge = (event.ctrlKey || event.metaKey) && ["Home", "End"].includes(event.key);
    if (event.altKey || (!documentEdge && (event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)))) return;
    const s = getSelection(), pages = this.editors();
    if (!s.rangeCount || !this.root.contains(s.anchorNode) || !this.root.contains(s.focusNode) || event.altKey) return;
    const groups = blocks(pages), length = (group) => group.reduce((n, p) => n + p.textContent.length, 0);
    const anchor = bookmark(pages, s.anchorNode, s.anchorOffset);
    const focus = bookmark(pages, s.focusNode, s.focusOffset);
    if (!anchor || !focus) return;
    const move = (target) => {
      event.preventDefault();
      this.restore({ anchor: event.shiftKey ? anchor : target, focus: target });
      this.paintSelection();
      const node = getSelection().focusNode;
      (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement).scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    if ((event.ctrlKey || event.metaKey) && ["Home", "End"].includes(event.key)) {
      const block = event.key === "Home" ? 0 : groups.length - 1;
      move({ block, offset: event.key === "Home" ? 0 : length(groups[block]),
        breaks: event.key === "Home" ? 0 : groups[block].reduce((n, p) => n + p.querySelectorAll("br").length, 0) });
      return;
    }
    if (event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const backward = event.key === "ArrowLeft";
    const adjacent = () => {
      const group = groups[focus.block], text = group.map(p => p.textContent).join("");
      const breakOffsets = []; let at = 0;
      for (const p of group) {
        const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
          {acceptNode: n => n.nodeType === Node.TEXT_NODE || n.nodeName === 'BR'
            ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP});
        while (walk.nextNode()) {
          if (walk.currentNode.nodeName === 'BR') breakOffsets.push(at);
          else at += walk.currentNode.length;
        }
      }
      const breaks = focus.breaks || 0, index = breaks - Number(backward);
      // A sole BR in an otherwise empty logical paragraph is a placeholder,
      // not an extra navigation stop (matching deletion handling).
      if ((text.length || breakOffsets.length !== 1) && breakOffsets[index] === focus.offset)
        return {...focus, breaks: breaks + (backward ? -1 : 1)};
      if (backward ? focus.offset > 0 : focus.offset < text.length) {
        const boundaries = textBoundaries(text);
        return { block: focus.block, offset: backward
          ? boundaries.findLast((at) => at < focus.offset)
          : boundaries.find((at) => at > focus.offset), breaks };
      }
      let block = focus.block + (backward ? -1 : 1);
      while (groups[block]?.[0].dataset.hardBreak) block += backward ? -1 : 1;
      return groups[block] ? { block, offset: backward ? length(groups[block]) : 0,
        breaks: backward ? groups[block].reduce((n, p) => n + p.querySelectorAll("br").length, 0) : 0 } : null;
    };
    if (!s.isCollapsed && !event.shiftKey && this.spansPages()) {
      const sorted = this.selection();
      move(backward ? sorted.anchor : sorted.focus);
      return;
    }
    // Native Shift-arrow can normalize a trailing-BR selection anchor.
    const selectedBreak = !s.isCollapsed && s.getRangeAt(0).cloneContents().querySelector("br");
    if (event.shiftKey && (this.spansPages() || selectedBreak)) {
      const target = adjacent();
      if (target) move(target);
      return;
    }
    // BRs have no text width, and Chromium can skip a trailing/blank one.
    // Handle only an adjacent BR here; normal within-page text remains native.
    if ((s.isCollapsed || event.shiftKey) && groups[focus.block].some(p => p.querySelector('br'))) {
      const breakTarget = adjacent();
      if (breakTarget?.block === focus.block && breakTarget.offset === focus.offset &&
          breakTarget.breaks !== focus.breaks) { move(breakTarget); return; }
    }
    const page = pages.find((p) => p.contains(s.focusNode)), index = pages.indexOf(page);
    if (index < 0 || (backward ? index === 0 : index === pages.length - 1)) return;
    const element = s.focusNode.nodeType === Node.ELEMENT_NODE ? s.focusNode : s.focusNode.parentElement;
    const paragraph = element.closest("p") || (s.focusOffset === 0 ? page.firstElementChild : page.lastElementChild);
    const edgeParagraph = backward ? page.firstElementChild : [...page.children].findLast((p) => !p.dataset.hardBreak);
    if (paragraph !== edgeParagraph && !paragraph?.dataset.hardBreak) return;
    const edge = document.createRange();
    edge.selectNodeContents(page);
    if (backward) edge.setEnd(s.focusNode, s.focusOffset);
    else edge.setStart(s.focusNode, s.focusOffset);
    if (edge.toString().length) return;
    if (paragraph.textContent.length && edge.cloneContents().querySelector("br")) return;
    // Continued paragraphs share one logical offset; crossing the visual
    // page edge consumes a whole grapheme, not an extra phantom character.
    const target = adjacent();
    if (target) move(target);
  }
  spansPages() {
    const s = getSelection();
    if (!s.rangeCount || s.isCollapsed) return false;
    const r = s.getRangeAt(0), pages = this.editors();
    const first = pages.find((p) => p.contains(r.startContainer));
    const last = pages.find((p) => p.contains(r.endContainer));
    return !!first && !!last && first !== last;
  }
  needsBreakInsertion() {
    const s = getSelection();
    if (!s.rangeCount) return false;
    // Replacing selected BRs must retain every unselected return as well.
    if (!s.isCollapsed) return !!s.getRangeAt(0).cloneContents().querySelector('br');
    // A split BR is real source content even when Chromium treats it as an
    // empty/trailing placeholder in an individual contenteditable page.
    const group = blocks(this.editors()).find(parts => parts.some(p => p.contains(s.anchorNode)));
    if (!group) return false;
    if (group.length > 1) return group.some(p => p.querySelector('br'));
    const p = group[0], breaks = [...p.querySelectorAll('br')];
    if (!breaks.length || !p.textContent && breaks.length === 1) return false;
    const prefix = document.createRange(); prefix.setStart(p, 0);
    prefix.setEnd(s.anchorNode, s.anchorOffset);
    const suffix = document.createRange(); suffix.selectNodeContents(p);
    suffix.setStart(s.anchorNode, s.anchorOffset);
    const adjacent = (range, last) => {
      const walk = document.createTreeWalker(range.cloneContents(), NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
        {acceptNode: n => n.nodeName === 'BR' || n.nodeType === Node.TEXT_NODE && n.length ||
          n.nodeType === Node.ELEMENT_NODE && n.matches(inlineAtom) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP});
      let node;
      while (walk.nextNode()) { node = walk.currentNode; if (!last) break; }
      return node;
    };
    // Browser insertion before a non-editable atom can jump across the BR.
    if (adjacent(prefix, true)?.nodeName === 'BR' &&
        adjacent(suffix, false)?.matches?.(inlineAtom)) return true;
    // A real trailing return can also be mistaken for a placeholder on one
    // page. Preserve the caret after it, excluding the empty-P placeholder.
    const tail = document.createRange(); tail.selectNodeContents(p);
    tail.setStartAfter(breaks.at(-1));
    if (tail.toString().length) return false;
    return prefix.toString().length === p.textContent.length &&
      prefix.cloneContents().querySelectorAll('br').length === breaks.length;
  }
  spansOrdinaryParagraphs(selection = this.selection()) {
    if (!selection?.anchor || !selection.focus || selection.anchor.block >= selection.focus.block) return false;
    const range = blocks(this.editors()).slice(selection.anchor.block, selection.focus.block + 1);
    return range.length === selection.focus.block - selection.anchor.block + 1 &&
      range.every(group => group.every(p => p.tagName === 'P' && !p.dataset.hardBreak && !p.dataset.sectionStart));
  }
  paintSelection() {
    if (!globalThis.Highlight || !CSS.highlights) return;
    CSS.highlights.delete("pecha-selection");
    if (!this.spansPages()) return;
    const range = getSelection().getRangeAt(0), ranges = [];
    for (const page of this.editors()) {
      if (!range.intersectsNode(page)) continue;
      const part = document.createRange();
      part.selectNodeContents(page);
      if (page.contains(range.startContainer)) part.setStart(range.startContainer, range.startOffset);
      if (page.contains(range.endContainer)) part.setEnd(range.endContainer, range.endOffset);
      ranges.push(part);
    }
    // Native selection painting stops at contenteditable boundaries in Chrome.
    // Paint only document text, never page numbers or other surrounding UI.
    CSS.highlights.set("pecha-selection", new Highlight(...ranges));
  }
  logicalSelection() {
    const host = document.createElement("div");
    host.innerHTML = this.collect();
    return { host, selection: this.selection() };
  }
  textOnlyPaste(html) {
    const host=document.createElement("div");host.innerHTML=sanitizeHTML(html);
    materializeSectionBreaks(host);
    for(const image of host.querySelectorAll("[data-inline-image]"))image.remove();
    for(const span of host.querySelectorAll('[data-native-glyphs]'))span.removeAttribute('data-native-glyphs');
    return host.innerHTML;
  }
  removeHardReturns() {
    const selection = getSelection();
    if (!selection.rangeCount || selection.isCollapsed ||
        !this.root.contains(selection.anchorNode) || !this.root.contains(selection.focusNode)) return false;
    const original = selection.getRangeAt(0), backward = this.selection().backward;
    // Clone the rendered range before joining continuation paragraphs. Markers
    // distinguish either side of a BR, which text-only bookmarks cannot do.
    const copy = this.root.cloneNode(true), host = document.createElement('div');
    const copiedPoint = (node, at) => {
      const path = [];
      for (; node !== this.root; node = node.parentNode)
        path.unshift([...node.parentNode.childNodes].indexOf(node));
      return [path.reduce((n, i) => n.childNodes[i], copy), at];
    };
    const range = document.createRange();
    range.setStart(...copiedPoint(original.startContainer, original.startOffset));
    range.setEnd(...copiedPoint(original.endContainer, original.endOffset));
    const start = document.createComment('selection-start'), end = document.createComment('selection-end');
    const tail = range.cloneRange(); tail.collapse(false); tail.insertNode(end);
    range.collapse(true); range.insertNode(start);
    for (const e of copy.querySelectorAll('.page-editor')) for (const node of [...e.childNodes]) {
      if (node !== start && node !== end) continue;
      const before = node.previousElementSibling, after = node.nextElementSibling;
      if (before) before.append(node); else if (after) after.prepend(node);
    }
    const fontProperties = ['fontFamily','fontSize','fontWeight','fontStyle','textDecoration','color'];
    const styles = new Map(), originals = [...this.root.querySelectorAll('.page-editor > p')];
    const paragraphs = [...copy.querySelectorAll('.page-editor > p')];
    for (const [i, p] of paragraphs.entries()) {
      const computed = getComputedStyle(originals[i]);
      styles.set(p, Object.fromEntries(fontProperties.map(k => [k, computed[k]])));
      if (p.dataset.continuation && host.lastElementChild && !p.dataset.hardBreak)
        host.lastElementChild.append(...p.childNodes);
      else { delete p.dataset.continuation; host.append(p); }
    }
    if (!host.contains(start) || !host.contains(end)) return false;
    range.setStartAfter(start); range.setEndBefore(end);
    const placeholder = p => {
      const nodes = [...p.childNodes].filter(n => n.nodeType !== Node.COMMENT_NODE &&
        !(n.nodeType === Node.TEXT_NODE && !n.length));
      return p.tagName === 'P' && nodes.length === 1 && nodes[0].nodeName === 'BR' ? nodes[0] : null;
    };
    const breaks = [...host.querySelectorAll('br')].filter(br =>
      placeholder(br.parentElement) !== br && range.intersectsNode(br));
    const joins = [...host.children].filter(p => p.previousElementSibling &&
      !p.dataset.hardBreak && !p.previousElementSibling.dataset.hardBreak && range.comparePoint(p, 0) === 0);
    const newlines = textNodes(host).filter(n => n.data.includes('\n') && range.intersectsNode(n));
    if (!breaks.length && !joins.length && !newlines.length) return false;
    this.beforeChange?.();
    newlines.forEach(n => { n.data = n.data.replace(/\n/g, ''); });
    breaks.forEach(br => br.remove());
    // A paragraph's decoration paints through all descendants; a child with
    // text-decoration:none cannot cancel it. Scope each joined paragraph's
    // decoration to its original content before appending another paragraph.
    // Do this once per participant, including across automatic page fragments.
    const participants = new Set(joins.flatMap(p => [p.previousElementSibling, p]));
    for (const p of participants) {
      placeholder(p)?.remove();
      const style = styles.get(p);
      if (!style || !/underline|line-through|overline/.test(style.textDecoration)) continue;
      const span = document.createElement('span');
      span.style.textDecoration = style.textDecoration;
      span.append(...p.childNodes); p.append(span);
      p.style.textDecoration = 'none';
      style.textDecoration = 'none';
    }
    for (const right of joins) {
      const left = right.previousElementSibling;
      placeholder(left)?.remove(); placeholder(right)?.remove();
      // Paragraph font styling must survive removal of its boundary. Alignment
      // belongs to the remaining paragraph; inline styles stay on their runs.
      const differing = fontProperties.filter(k => styles.get(left)?.[k] !== styles.get(right)?.[k]);
      if (differing.length) {
        const span = document.createElement('span');
        for (const k of differing) span.style[k] = styles.get(right)[k];
        span.append(...right.childNodes); left.append(span);
      } else left.append(...right.childNodes);
      right.remove();
    }
    const mark = node => {
      const p = node.parentElement.closest('p'), r = document.createRange();
      r.setStart(p, 0); r.setEndBefore(node);
      return { block: [...host.children].indexOf(p), offset: r.toString().length,
        breaks: r.cloneContents().querySelectorAll('br').length };
    };
    const restored = { anchor: mark(start), focus: mark(end), backward };
    start.remove(); end.remove();
    for (const p of host.children) if (!p.childNodes.length) p.append(document.createElement('br'));
    this.doc.html = sanitizeHTML(host.innerHTML);
    this.render(this.doc, restored); this.paintSelection(); this.onChange();
    return true;
  }
  replaceAcrossPages({ text = "", html, soft = false, pageBreak = false, notify = true, force = false, hardShad = false, textStyle = null, inheritStyle = true, edgeStyles = null }) {
    if (!force && !this.spansPages()) return false;
    const { host, selection: s } = this.logicalSelection();
    if (!s?.anchor || !s.focus) return false;
    const originals = [...host.children], first = originals[s.anchor.block], last = originals[s.focus.block];
    // Removing a paragraph boundary must not give its surviving text the
    // other paragraph's inherited typography. Scope differing defaults to
    // each original run; decorations on P otherwise paint through overrides.
    if (html === undefined && first !== last && !edgeStyles && !pageBreak) {
      const groups = blocks(this.editors());
      const sources = [s.anchor.block,s.focus.block].map(block=>groups[block]?.[0]);
      if (sources.every(Boolean)) {
        const properties = ['fontFamily','fontSize','fontWeight','fontStyle','textDecoration','color'];
        const styles = sources.map(p=>{
          const computed=getComputedStyle(p);
          return {...Object.fromEntries(properties.map(key=>[key,computed[key]])),fontFamily:logicalFontFamily(p)};
        });
        if (properties.some(key=>styles[0][key]!==styles[1][key])) [first,last].forEach((p,i)=>{
          const span=document.createElement('span');Object.assign(span.style,styles[i]);
          // A smaller inline font must not inherit the paragraph's fixed
          // line box; its extra leading can make one line exceed a page.
          span.style.lineHeight='1';
          span.append(...p.childNodes);p.append(span);p.style.textDecoration='none';
        });
      }
    }
    const prefix = fragmentBetween(first, null, s.anchor, true);
    const suffix = fragmentBetween(last, s.focus, null, true);
    // Imported paragraph defaults belong to the pasted text. Materialize the
    // receiving edge typography before moving those survivors into new blocks.
    if (edgeStyles) [prefix,suffix].forEach((fragment,i)=>{
      if (!fragment.childNodes.length) return;
      const span=document.createElement('span');Object.assign(span.style,edgeStyles[i]);
      span.append(...fragment.childNodes);fragment.append(span);
      fragment.style.textDecoration='none';
    });
    // A decoration on P propagates through descendants even when a child says
    // "none". Keep it on the surrounding text when fixed-font typing opts out.
    if (!inheritStyle) for (const fragment of [prefix,suffix]) {
      if (fragment.style.textDecoration && fragment.style.textDecoration !== 'none' && fragment.childNodes.length) {
        const span=document.createElement('span');span.style.textDecoration=fragment.style.textDecoration;
        span.append(...fragment.childNodes);fragment.append(span);
      }
    }
    const incoming = document.createElement("div");
    if (pageBreak) {
      // These survivors remain separate paragraphs, so retain each one's
      // defaults instead of treating the break as an unstyled HTML paste.
      const before = first.cloneNode(false), after = last.cloneNode(false);
      for (const p of [before, after]) {
        delete p.dataset.hardBreak; delete p.dataset.sectionStart;
      }
      const marker = document.createElement('p'); marker.dataset.hardBreak = 'true';
      incoming.append(before, marker, after);
    } else if (html !== undefined) {incoming.innerHTML = sanitizeHTML(html);materializeSectionBreaks(incoming);}
    else {
      // Replacing selected text inherits its first run, including when its
      // start coincides with the preceding run's end. Collapsed input, empty
      // deletion and paragraph-end selections retain the ordinary caret side.
      const selected = s.anchor.block !== s.focus.block || s.anchor.offset !== s.focus.offset || (s.anchor.breaks || 0) !== (s.focus.breaks || 0);
      const following = text.length > 0 && selected && s.anchor.offset < first.textContent.length;
      const [node] = point(first, s.anchor.offset, s.anchor.breaks, following), formats = [];
      for (let e = node.nodeType === Node.TEXT_NODE ? node.parentElement : node; e && e !== first; e = e.parentElement)
        formats.push(e);
      for (const line of soft ? [text] : text.replace(/\r\n?/g, "\n").split("\n")) {
        const p = first.cloneNode(false);
        if (!inheritStyle) p.style.textDecoration='none';
        delete p.dataset.hardBreak;
        // A soft return needs a structural bookmark. A literal newline can
        // sit at a rendered page edge where the browser places the caret on
        // its preceding line; BR ordinals preserve the following position.
        let content = soft && line === '\n' ? document.createElement('br') : document.createTextNode(line);
        if (hardShad) {
          content = document.createElement("span");
          content.dataset.hardShad = "true";
          content.textContent = "།";
        }
        if (textStyle && Object.keys(textStyle).length) {
          const styled = document.createElement("span");
          Object.assign(styled.style, textStyle); styled.append(content); content = styled;
        }
        // Plain text replacement inherits the insertion run's formatting.
        for (const format of inheritStyle ? formats : []) {
          const wrap = format.cloneNode(false);
          // New input inherits style, never the replaced run's glyph identity,
          // even when it happens to decode to exactly the same Unicode text.
          wrap.removeAttribute('data-native-glyphs');
          wrap.append(content); content = wrap;
        }
        p.append(content); incoming.append(p);
      }
    }
    const inserted = [...incoming.children];
    const mark = { block: s.anchor.block + inserted.length - 1,
      offset: inserted.at(-1).textContent.length + (inserted.length === 1 ? prefix.textContent.length : 0),
      breaks: inserted.at(-1).querySelectorAll('br').length + (inserted.length === 1 ? prefix.querySelectorAll('br').length : 0) };
    inserted[0].prepend(...prefix.childNodes);
    inserted.at(-1).append(...suffix.childNodes);
    for (const p of inserted) if (!p.childNodes.length) p.append(document.createElement("br"));
    for (const p of inserted) {
      const joinedGlyph=releaseJoinedGlyphs(p);
      if (textStyle || joinedGlyph) compactInsertionRuns(p);
    }
    first.before(...inserted);
    originals.slice(s.anchor.block, s.focus.block + 1).forEach((p) => p.remove());
    this.doc.html = sanitizeHTML(host.innerHTML);
    this.render(this.doc, { anchor: mark, focus: { ...mark } });
    this.paintSelection();
    if (notify) this.onChange();
    return true;
  }
  deleteSoftBreakAtCaret(event) {
    if (!['deleteContentBackward','deleteContentForward'].includes(event.inputType) || !getSelection().isCollapsed) return false;
    const { host, selection } = this.logicalSelection(), mark = selection?.anchor;
    if (!mark) return false;
    const p = host.children[mark.block], breaks = [...p.querySelectorAll('br')];
    // A lone BR in empty text is an editing placeholder, not a soft return.
    if (p.dataset.hardBreak || !p.textContent && breaks.length === 1) return false;
    const index = (mark.breaks || 0) - (event.inputType === 'deleteContentBackward' ? 1 : 0);
    const br = breaks[index]; if (!br) return false;
    const before = document.createRange(); before.setStart(p, 0); before.setEndBefore(br);
    if (before.toString().length !== mark.offset) return false;
    // Browser deletion can also normalize a neighboring paragraph's BR.
    // Address exactly this break by ordinal and retain every other boundary.
    event.preventDefault();
    this.restore({ anchor: { ...mark, breaks: index }, focus: { ...mark, breaks: index + 1 } });
    return this.replaceAcrossPages({ text: '', force: true });
  }
  deleteAtParagraphBoundary(event) {
    if (!['deleteContentBackward','deleteContentForward'].includes(event.inputType) || !getSelection().isCollapsed) return false;
    const { host, selection } = this.logicalSelection(), mark = selection?.anchor;
    if (!mark) return false;
    const backward = event.inputType === 'deleteContentBackward';
    const index = mark.block - (backward ? 1 : 0);
    const left = host.children[index], right = host.children[index + 1];
    if (![left, right].every(p => p?.tagName === 'P' && !p.dataset.hardBreak && !p.dataset.sectionStart)) return false;
    const breaks = p => p.querySelectorAll('br').length;
    const placeholder = p => !p.textContent && breaks(p) === 1;
    const current = backward ? right : left;
    if (mark.offset !== (backward ? 0 : current.textContent.length) ||
        !placeholder(current) && (mark.breaks || 0) !== (backward ? 0 : breaks(current))) return false;
    // Select only the paragraph boundary, including disposable empty-line
    // placeholders. The existing range replacement scopes survivor typography
    // and retains real BRs, glyph records and image atoms on either side.
    event.preventDefault();
    this.restore({
      anchor: { block: index, offset: left.textContent.length, breaks: placeholder(left) ? 0 : breaks(left) },
      focus: { block: index + 1, offset: 0, breaks: placeholder(right) ? 1 : 0 },
    });
    return this.replaceAcrossPages({ text: '', force: true });
  }
  deleteAtPageBoundary(event) {
    const backward = event.inputType === "deleteContentBackward";
    if (!backward && event.inputType !== "deleteContentForward") return;
    const selection = getSelection();
    if (!selection.isCollapsed || !selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    const page = (range.startContainer.nodeType === Node.ELEMENT_NODE
      ? range.startContainer : range.startContainer.parentElement).closest(".page-editor");
    const pages = this.editors(), index = pages.indexOf(page);
    if (index < 0 || (backward ? index === 0 : index === pages.length - 1)) return;
    const edge = document.createRange();
    edge.selectNodeContents(page);
    if (backward) edge.setEnd(range.startContainer, range.startOffset);
    else edge.setStart(range.startContainer, range.startOffset);
    // Only bridge page boundaries. Ordinary paragraph and soft-line editing
    // within a page remains the browser's responsibility.
    const remainder = edge.cloneContents();
    if (remainder.textContent.length) return;
    if (remainder.querySelector("br")) {
      const p = (range.startContainer.nodeType === Node.ELEMENT_NODE
        ? range.startContainer : range.startContainer.parentElement).closest("p");
      // A solitary <br> is the browser's empty-paragraph placeholder.
      // Real soft breaks or other empty paragraphs on this page stay native.
      if (!p || p.textContent.length || p.childNodes.length !== 1 || p.firstChild.nodeName !== "BR" ||
        (backward ? p.previousElementSibling : p.nextElementSibling)) return;
    }
    const mark = bookmark(pages, range.startContainer, range.startOffset);
    if (!mark) return;
    const host = document.createElement("div");
    host.innerHTML = this.collect();
    const p = host.children[mark.block];
    if (!p) return;
    event.preventDefault();
    if (p.dataset.hardBreak) {
      p.remove();
      mark.block = Math.max(0, mark.block - (backward ? 1 : 0));
      mark.offset = backward ? host.children[mark.block].textContent.length : 0;
    } else if (backward ? mark.offset > 0 : mark.offset < p.textContent.length) {
      // A paragraph can span several rendered pages. Delete one grapheme,
      // keeping surrogate pairs and Tibetan combining sequences intact.
      const boundaries = textBoundaries(p.textContent);
      const start = backward ? boundaries.findLast((at) => at < mark.offset) : mark.offset;
      const end = backward ? mark.offset : boundaries.find((at) => at > mark.offset);
      const deletion = document.createRange();
      deletion.setStart(...point(p, start));
      deletion.setEnd(...point(p, end));
      deletion.deleteContents();
      mark.offset = start;
    } else {
      const neighbor = backward ? p.previousElementSibling : p.nextElementSibling;
      if (!neighbor) return;
      if (neighbor.dataset.hardBreak) {
        neighbor.remove();
        if (backward) mark.block--;
      } else {
        const left = backward ? neighbor : p, right = backward ? p : neighbor;
        mark.offset = left.textContent.length;
        if (!left.textContent.length) left.replaceChildren();
        if (right.textContent.length) left.append(...right.childNodes);
        right.remove();
        if (!left.childNodes.length) left.append(document.createElement("br"));
        if (backward) mark.block--;
      }
    }
    this.doc.html = sanitizeHTML(host.innerHTML);
    this.render(this.doc, { anchor: mark, focus: { ...mark } });
    this.onChange();
  }
  selection() {
    // Number/text fields can collapse the browser's document range on focus.
    // Their selection is not a new editing position; use savedSelection until
    // the editor is focused again. This also protects delayed selectionchange.
    if (document.activeElement?.matches("input, select, textarea")) return null;
    const s = getSelection();
    if (
      !s.rangeCount ||
      !this.root.contains(s.anchorNode) ||
      !this.root.contains(s.focusNode)
    )
      return null;
    const r = s.getRangeAt(0);
    let start = 0,
      end = 0,
      foundStart = false,
      foundEnd = false;
    for (const e of this.editors()) {
      if (e.contains(r.startContainer)) {
        start += offset(e, r.startContainer, r.startOffset);
        foundStart = true;
      } else if (!foundStart) start += e.textContent.length;
      if (e.contains(r.endContainer)) {
        end += offset(e, r.endContainer, r.endOffset);
        foundEnd = true;
      } else if (!foundEnd) end += e.textContent.length;
    }
    return foundStart && foundEnd ? {
      start, end,
      anchor: bookmark(this.editors(), r.startContainer, r.startOffset),
      focus: bookmark(this.editors(), r.endContainer, r.endOffset),
      backward: s.anchorNode !== r.startContainer || s.anchorOffset !== r.startOffset,
    } : null;
  }
  selectionEditor(s = this.savedSelection) {
    const editors=this.editors(), found=bookmarkedPoint(editors,s?.anchor);
    if(found)return found.editor;
    let offset=s?.start||0;
    return editors.find(e=>{if(offset<=e.textContent.length)return true;offset-=e.textContent.length;return false;})||editors[0];
  }
  restoreAfterDialog(dialog) {
    // A queued close can arrive after a new selection or toolbar edit. Keep
    // that interaction; selectionchange may not have saved its bookmarks yet.
    if (dialog.open || document.querySelector('dialog[open]')) return;
    const active = document.activeElement;
    if (active?.matches('input, select, textarea') ||
        (active?.isContentEditable && !this.root.contains(active))) return;
    const current = this.root.contains(active) && this.selection();
    if (current) { this.savedSelection = current; return; }
    this.restore();
  }
  restore(s = this.savedSelection, preferFollowing = false) {
    if (!s) return;
    let editors = this.editors();
    const find = (at) => {
      for (let i = 0; i < editors.length; i++) {
        const len = editors[i].textContent.length;
        if (at <= len || i === editors.length - 1)
          return { editor: editors[i], point: point(editors[i], at) };
        at -= len;
      }
    };
    let a = bookmarkedPoint(editors, s.anchor, preferFollowing) || find(s.start),
      b = bookmarkedPoint(editors, s.focus) || find(s.end);
    if (!a || !b) return;
    a.editor.focus({ preventScroll: true });
    // Leaving a toolbar field may commit formatting and replace the editor
    // DOM synchronously. Resolve the logical bookmarks again after focus.
    editors = this.editors();
    a = bookmarkedPoint(editors, s.anchor, preferFollowing) || find(s.start);
    b = bookmarkedPoint(editors, s.focus) || find(s.end);
    if (!a || !b) return;
    getSelection().setBaseAndExtent(...(s.backward ? b.point : a.point), ...(s.backward ? a.point : b.point));
    // Materialize both logical bookmarks and text offsets immediately; a
    // toolbar can take focus before the asynchronous selectionchange event.
    this.savedSelection = this.selection() || s;
  }
  collect() {
    const host = document.createElement("div");
    for (const e of this.editors())
      for (const child of [...e.childNodes]) {
        let p = child.cloneNode(true);
        if (p.nodeType !== 1 || p.tagName !== "P") {
          const wrap = document.createElement("p");
          wrap.append(p);
          p = wrap;
        }
        if (
          p.dataset.continuation &&
          host.lastElementChild &&
          !p.dataset.hardBreak
        ) {
          host.lastElementChild.append(...p.childNodes);
        } else {
          delete p.dataset.continuation;
          host.append(p);
        }
      }
    return sanitizeHTML(host.innerHTML);
  }
  folioText(index, pageCount = 0) {
    const section=sectionAt(this.doc,index), relative=textPage(this.doc,index);
    const num = (section?.folioStart ?? this.doc.folio.start) + Math.floor(relative / 2);
    const next=this.doc.volume?.sections.find(s=>s.start>index+1);
    const end=next?Math.min(pageCount,next.start-1):pageCount;
    const last = end > 0 && Math.floor(relative / 2) === Math.floor(textPage(this.doc,end-1) / 2);
    return typeof Folio !== "undefined"
      ? Folio.words(num) + (this.doc.folio.jyon && last ? Folio.JYON : "")
      : String(num);
  }
  paintFolioLabel(label, index, pageCount = 0) {
    if (this.doc.folio.rhinoEnabled) {
      label.classList.add('folio-phrase');
      label.style.fontFamily = this.doc.font;
      const text = document.createElement('span');
      text.innerHTML = normalizeFolioPhrase(this.doc.folio).rhinoHtml;
      label.replaceChildren(text);
    } else {
      label.classList.remove('folio-phrase');
      label.style.removeProperty('font-family');
      label.textContent = this.folioText(index, pageCount);
    }
  }
  page(index, forPrint = false, pageCount = 0) {
    const d = this.doc,
      type = pageType(d, index),
      t = d.types[type],
      paper = document.createElement("section");
    paper.className = "paper";
    paper.dataset.type = type;
    paper.dataset.page = index + 1;
    stylePaper(paper,d);
    paper.setAttribute(
      "aria-label",
      `${type[0].toUpperCase() + type.slice(1)} page ${index + 1}`,
    );
    const margins = paperMargins(d.paper),
      margin = margins.top * PX,
      box = annotationBox(d,t),
      boxTop = margin + box.inset,
      boxW = box.width,
      boxH = d.pecha
        ? d.height * PX - 2 * box.inset
        : (d.paper.height - margins.top - margins.bottom) * PX;
    paper.style.width = d.paper.width * PX + "px";
    paper.style.height =
      (d.compact && d.pecha ? d.height + margins.top + margins.bottom : d.paper.height) *
        PX +
      "px";
    if (d.marginsVisible && !forPrint) {
      const m = document.createElement("div");
      m.className = "paper-margin";
      Object.assign(m.style, {
        left: margins.left * PX + "px",
        right: margins.right * PX + "px",
        top: margin + "px",
        bottom: margins.bottom * PX + "px",
      });
      paper.append(m);
    }
    if (d.pecha && t.style !== "none") {
      const frame = document.createElement("div");
      frame.className = "pecha-frame";
      frame.style.cssText = `left:${box.left}px;top:${boxTop}px;width:${boxW}px;height:${boxH}px;--frame-color:${d.hints && !forPrint ? { title: "red", fancy: "green", body: "blue" }[type] : t.color};--double-gap:${d.doubleGap * PX}px;--side-width:${t.outer * PX}px`;
      frame.innerHTML =
        '<div class="frame-outer"></div>' +
        (t.style === "double" ? '<div class="frame-inner"></div>' : "") +
        '<div class="side-rule left"></div><div class="side-rule right"></div>';
      if (t.inner) {
        for (const side of ["left", "right"]) {
          const rule = document.createElement("div");
          rule.className = "side-rule " + side;
          rule.style[side] = (t.outer + t.inner) * PX + "px";
          frame.append(rule);
        }
      }
      if (t.insideOn) {
        const inner = document.createElement("div");
        inner.className = "frame-inner";
        inner.style.inset = t.inside * PX + "px";
        frame.append(inner);
      }
      paper.append(frame);
    }
    const editor = document.createElement("div");
    editor.className =
      "page-editor" + (d.baselines && !forPrint ? " baselines" : "");
    editor.contentEditable = !forPrint;
    editor.spellcheck = false;
    editor.setAttribute("role", "textbox");
    editor.setAttribute("aria-label", `Page ${index + 1} text`);
    editor.setAttribute("aria-multiline", "true");
    const line = (d.pecha ? t.lineHeight : d.line.height) * PX,
      side = d.pecha ? (t.outer + t.inner + t.side) * PX : 0,
      top = d.pecha ? t.top * PX : d.line.baseline * PX;
    editor.dataset.firstBaseline=String(boxTop+top);
    Object.assign(editor.style, {
      left: box.left + side + "px",
      top: boxTop + top - line * 0.78 + "px",
      width: boxW - 2 * side + "px",
      height: (d.pecha ? t.lines * line : boxH - top) + "px",
      lineHeight: line + "px",
      fontFamily: d.font,
      fontSize: d.size + "pt",
      tabSize: d.line.tab * PX + "px",
      fontKerning: d.line.kerning ? "normal" : "none",
    });
    editor.style.setProperty("--line-height", line + "px");
    if (d.pecha) {
      const insets = pageImageTextInsets(d, t, index + 1);
      const width = Math.max(0, boxW - 2 * side - insets.left - insets.right);
      editor.style.left = box.left + side + insets.left + "px";
      editor.style.width = width + "px";
      if (insets.left) editor.classList.add("image-wrap-left");
      if (insets.right) editor.classList.add("image-wrap-right");
      if (!width && (insets.left || insets.right)) editor.dataset.imageBlocked = "true";
    }
    paper.append(editor);
    if (
      d.pecha &&
      d.number.start &&
      (type !== "title" ||
        (d.number.title && (textPage(d,index) !== 0 || d.number.firstTitle)))
    ) {
      const n = document.createElement("span");
      n.className = "page-number" + (d.number.angle === 90 ? " rotated" : "");
      n.textContent = d.number.start + index;
      Object.assign(n.style, {
        fontSize: d.number.size + "pt",
        fontFamily: JSON.stringify(d.number.font) + ', serif',
      });
      paper.append(n);
    }
    if (
      d.pecha &&
      textPage(d,index) % 2 === 0 &&
      (d.folio.rhinoEnabled || (sectionAt(d,index)?.folioStart ?? d.folio.start) && (type !== "title" || d.folio.title))
    ) {
      const f = document.createElement("span");
      f.className = "folio-number";
      this.paintFolioLabel(f, index, pageCount);
      Object.assign(f.style, {
        left: box.left + d.folio.inset * PX + "px",
        top: boxTop + boxH / 2 + "px",
        fontSize: d.folio.size + "pt",
      });
      if(d.volume?.orientation!=='legacy' && d.volume?.orientation){
        f.classList.add('folio-oriented');
        f.style.writingMode='horizontal-tb';f.style.whiteSpace='nowrap';
        f.style.transformOrigin='center';
        f.style.transform=`translate(-50%, -50%) rotate(${d.volume.orientation==='inward'?90:-90}deg)`;
        f.style.left=box.left+Math.max(d.folio.inset*PX,t.outer*PX*.25)+'px';
      }
      paper.append(f);
    }
    const section=sectionAt(d,index);
    if(d.pecha && section && d.volume.labels) for(const side of ['left','right']){
      const label=document.createElement('span');label.className='text-end-label '+side;label.textContent=section.name;
      Object.assign(label.style,{left:(side==='left'?box.left+t.outer*PX*.72:box.right-t.outer*PX*.5)+'px',top:boxTop+boxH/2+'px',width:Math.max(0,boxH-24)+'px',fontFamily:d.font,fontSize:d.volume.labelSize+'pt',transform:`translate(-50%, -50%) rotate(${side==='left'?90:-90}deg)`});
      paper.append(label);
    }
    if (d.pecha) for (const placement of d.pageImages || []) {
      if (placement.page !== index + 1) continue;
      const asset = d.imageAssets.find(a => a.id === placement.asset);
      if (!asset) continue;
      const img = document.createElement("img");
      img.className = "page-image";
      img.src = asset.data;
      img.alt = forPrint ? "" : `Pecha page image on page ${index + 1}`;
      img.draggable = false;
      img.dataset.imageId = placement.id;
      for (const [key, value] of Object.entries(pageImageGeometry(d, t, placement, asset))) img.style[key] = value + "px";
      if (!forPrint) { img.tabIndex = 0; img.setAttribute("role", "button"); img.title = "Double-click or right-click to adjust image"; }
      paper.append(img);
    }
    renderAnnotations(paper, d, type, index);
    return { paper, editor };
  }
  // A changed glyph can pull text back across the preceding page boundary.
  // Rebuild that page as well; retain only the earlier, unchanged prefix.
  rinchenUnchangedPages(previous, next) {
    if (this.wrapToWindow) return 0;
    const key = p => `${p.block}:${p.offset}:${p.breaks}`;
    const before = new Set(previous.map(key)), after = new Set(next.map(key));
    const changed = [...previous.filter(p => !after.has(key(p))), ...next.filter(p => !before.has(key(p)))];
    const editors = this.editors();
    let first = editors.length;
    for (const mark of changed) {
      const found = bookmarkedPoint(editors, mark);
      if (!found) return 0;
      first = Math.min(first, editors.indexOf(found.editor));
    }
    return changed.length ? Math.max(0, first-1) : 0;
  }
  render(doc, selection = null, projection = null) {
    if (projection || this.rinchenRendering) return this.renderDocument(doc, selection, projection);
    if (!doc.rinchen?.enabled || this.composing || this.composition) {
      this.renderDocument(doc, selection);
      this.rinchenResult = {status:doc.rinchen?.enabled?'deferred':'off',reason:'composition'};
    } else {
      this.rinchenRendering = true;
      try {
        this.rinchenResult = layoutRinchen(this, doc, doc.rinchen,
          line => rinchenContext(this, doc, line), {selection,maxPasses:32});
        if (this.rinchenResult.status === 'deferred') this.renderDocument(doc, selection);
      } finally { this.rinchenRendering = false; }
      if (this.rinchenResult.reason === 'fonts' && !this.rinchenFontRequest) {
        this.rinchenFontRequest = Promise.all([
          document.fonts.load('16px Jomolhari','ཀ'), document.fonts.load('16px "Pecha Rinchen Shad"','།')
        ]).then(() => {
          if(this.doc.rinchen?.enabled && !this.composing && !this.composition && !this.rendering) {
            const restore=this.root.contains(document.activeElement);
            this.render(this.doc,restore?(this.selection()||this.savedSelection):null);
          }
        }).catch(() => {
          this.rinchenResult={status:'deferred',reason:'font-load-failed'};
          this.root.dispatchEvent(new Event('rinchenlayout'));
        }).finally(() => {this.rinchenFontRequest=null;});
      }
    }
    this.root.dataset.rinchenState=this.rinchenResult.status;
    this.root.dispatchEvent(new Event('rinchenlayout'));
  }
  renderDocument(doc, selection = null, projection = null) {
    if(this.pendingFormat && (this.pendingFormat.doc!==doc || this.pendingFormat.html!==doc.html)) this.pendingFormat=null;
    const {rinchenPositions = [], reusePages = 0} = projection || {};
    const renderKey = projection ? JSON.stringify(doc) : null;
    const oldEditors = this.editors();
    let prefix = [], resume = null, continued = false;
    if (!anchoredVolume(doc) && reusePages > 0 && Number.isInteger(reusePages) && reusePages < oldEditors.length &&
        renderKey === this.rinchenRenderKey && !this.wrapToWindow) {
      const first = oldEditors[reusePages].firstElementChild;
      resume = first && bookmark(oldEditors, first, 0);
      if (resume) {
        prefix = [...this.root.children].slice(0, reusePages);
        continued = first.dataset.continuation === 'true';
      }
    }
    this.rinchenRenderKey = renderKey;
    if (this.composition && doc !== this.doc) {
      clearTimeout(this.compositionTimer);
      this.composition = null;
      this.composing = false;
    }
    this.rendering = true;
    this.doc = doc;
    if (doc.pecha) this.wrapToWindow = false;
    this.root.classList.toggle('wrap-to-window', this.wrapToWindow);
    this.root.replaceChildren(...prefix);
    const source = document.createElement("div");
    source.innerHTML = sanitizeHTML(doc.html);
    const removedBoundaries=reconcileSectionAnchors(doc, source);
    if(removedBoundaries)this.root.dispatchEvent(new CustomEvent('textboundariesremoved',{detail:removedBoundaries}));
    applyTibetanTextAdjustment(source,doc);
    applyRinchenPositions(source, rinchenPositions);
    if (resume) {
      const remaining = [...source.children].slice(resume.block);
      if (remaining.length) {
        remaining[0] = fragmentBetween(remaining[0], resume, null);
        if (continued) remaining[0].dataset.continuation = 'true';
        source.replaceChildren(...remaining);
      } else {
        // Defensive fallback if a stale bookmark cannot address source.
        prefix = [];this.root.replaceChildren();
      }
    }
    hydrateInlineImages(source, doc);
    for (const marker of source.querySelectorAll('[data-section-start]')) marker.contentEditable='false';
    for (const shad of source.querySelectorAll('[data-hard-shad]')) {
      shad.contentEditable = 'false';
      shad.title = 'Hard Shad';
    }
    if (this.wrapToWindow) {
      const { paper, editor } = this.page(0);
      paper.classList.add('wrap-sheet');
      for (const child of [...paper.children]) if (child !== editor) child.remove();
      editor.append(...source.childNodes);
      if (!editor.childNodes.length) editor.innerHTML = '<p><br></p>';
      this.root.append(paper);
      this.rendering = false;
      if (selection) this.restore(selection);
      return;
    }
    beginSectionLayout(doc);
    const queue = [...source.children];
    let index = prefix.length,
      current = this.page(index);
    this.root.append(current.paper);
    let empty = true;
    const advance = () => {
      current = this.page(++index);
      this.root.append(current.paper);
      empty = true;
    };
    while (queue.length) {
      const p = queue.shift();
      if (p.dataset.sectionStart) {
        if (!empty || current.editor.querySelector('[data-section-start]')) {
          activateSection(doc,p.dataset.sectionStart,index+2);
          advance();
          current.editor.append(p);
        } else {
          activateSection(doc,p.dataset.sectionStart,index+1);
          const old=current.paper;current=this.page(index);old.replaceWith(current.paper);
          current.editor.append(p);
        }
        continue;
      }
      if (p.dataset.hardBreak) {
        current.editor.append(p);
        advance();
        continue;
      }
      if (current.editor.dataset.imageBlocked) {
        advance();
        queue.unshift(p);
        continue;
      }
      current.editor.append(p);
      if (empty) prepareYiGo(current, doc, index, p);
      const available = parseFloat(current.editor.style.height),
        bottom = () => p.offsetTop + p.getBoundingClientRect().height;
      if (bottom() <= available + 0.5) {
        empty = false;
        continue;
      }
      // A BR consumes a line but no text offset. Include it in the search
      // space, otherwise leading/blank breaks force an overflowing first glyph
      // and trailing breaks cannot be moved to the next page at all.
      let layoutText = p.textContent, breakOffsets = [];
      if (p.querySelector('br')) {
        layoutText = '';
        const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
          {acceptNode: n => n.nodeType === Node.TEXT_NODE || n.nodeName === 'BR'
            ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP});
        while (walk.nextNode()) {
          if (walk.currentNode.nodeName === 'BR') {
            breakOffsets.push(layoutText.length); layoutText += '\n';
          } else layoutText += walk.currentNode.data;
        }
      }
      const count = layoutText.length;
      const mark = at => {
        const breaks = breakOffsets.filter(index => index < at).length;
        return {offset: at - breaks, breaks};
      };
      const fragment = (start, end) => breakOffsets.length
        ? fragmentBetween(p, start ? mark(start) : null, end < count ? mark(end) : null)
        : fragmentAt(p, start, end);
      p.remove();
      if (!count) {
        if (!empty) {
          advance();
          queue.unshift(p);
        } else {
          current.editor.append(p);
          empty = false;
        }
        continue;
      }
      let lo = 0,
        hi = count;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2),
          part = fragment(0, mid);
        current.editor.append(part);
        const fits =
          part.offsetTop + part.getBoundingClientRect().height <=
          available + 0.5;
        part.remove();
        if (fits) lo = mid;
        else hi = mid - 1;
      }
      if (lo === 0 && !empty) {
        advance();
        queue.unshift(p);
        continue;
      }
      if (lo === 0) lo = 1;
      if (lo < count) {
        const text = layoutText.slice(0, lo);
        const boundary = Math.max(
          text.lastIndexOf(" "),
          text.lastIndexOf("་"),
          text.lastIndexOf("\t"),
          text.lastIndexOf("\n"),
        );
        if (boundary > lo * 0.5) lo = boundary + 1;
      }
      // A page boundary must not split an emoji surrogate pair or a Tibetan
      // base/combining sequence, even in text with no word separators.
      const boundaries = textBoundaries(layoutText);
      lo = boundaries.findLast((at) => at > 0 && at <= lo) || boundaries[1];
      const first = fragment(0, lo);
      current.editor.append(first);
      empty = false;
      if (lo < count) {
        const rest = fragment(lo, count);
        rest.dataset.continuation = "true";
        queue.unshift(rest);
        advance();
      }
    }
    for (const e of this.editors())
      if (!e.dataset.imageBlocked && (!e.childNodes.length || [...e.children].every(p=>p.dataset.sectionStart))) e.insertAdjacentHTML('beforeend',"<p><br></p>");
    endSectionLayout(doc);
    for (const e of this.editors()) alignFirstBaseline(e);
    for (const paper of this.root.children) positionYiGo(paper);
    // The final folio is known only after pagination. Refresh retained prefix
    // pages too: repagination can move the suffix away from an earlier folio.
    [...this.root.children].forEach((paper, index) => {
      const label = paper.querySelector('.folio-number');
      if (label) this.paintFolioLabel(label, index, this.root.children.length);
      positionPageNumber(paper,doc);
      fitEndLabels(paper,doc);
    });
    renderDzogThik(this.root, doc);
    this.rendering = false;
    if (selection) this.restore(selection);
  }
  selectedFormatAffinity(selection) {
    const saved=this.formatSelection;
    if(!saved)return null;
    if(saved.doc!==this.doc||JSON.stringify(saved.selection)!==JSON.stringify({anchor:selection?.anchor,focus:selection?.focus})||saved.affinity.signature!==JSON.stringify(this.doc.nativeBody)){
      this.formatSelection=null;return null;
    }
    return saved.affinity;
  }
  rememberFormatSelection(next,selection) {
    this.formatSelection=next.selectionAffinity?{doc:this.doc,selection:{anchor:{...selection.anchor},focus:{...selection.focus}},affinity:next.selectionAffinity}:null;
  }
  formatNativeEffects(effects,selection=this.selection()||this.savedSelection) {
    if(!selection||selection.start===selection.end)return false;
    const next=nativeSelectedEffects(this.doc,selection.anchor,selection.focus,effects,this.selectedFormatAffinity(selection));
    if(!next)return false;
    this.doc.html=next.html;this.doc.nativeBody=next.nativeBody;
    this.render(this.doc,selection);this.rememberFormatSelection(next,selection);this.onChange();return true;
  }
  format(properties, beforeChange = null, nativeFontDialog = false) {
    const s = this.selection() || this.savedSelection;
    if (!s) return;
    this.restore(s);
    if(s.start!==s.end){
      const effects={};let supported=Object.keys(properties).length>0;
      for(const [key,value]of Object.entries(properties)){
        if(key==='fontWeight'&&['normal','400','bold','700'].includes(value))effects.bold=['bold','700'].includes(value);
        else if(key==='fontStyle'&&['normal','italic'].includes(value))effects.italic=value==='italic';
        else if(key==='textDecoration'&&typeof value==='string'){
          const lines=value.split(/\s+/);
          if(lines.every(x=>['none','underline','line-through'].includes(x))){effects.underline=lines.includes('underline');effects.strike=lines.includes('line-through');}
          else supported=false;
        }else if(!['fontFamily','fontSize','color'].includes(key)||typeof value!=='string')supported=false;
      }
      // All requested fields must be supported before any source mutation.
      if(supported){
        const next=nativeSelectedFormat(this.doc,s.anchor,s.focus,{family:properties.fontFamily,size:properties.fontSize,color:properties.color,effects},this.selectedFormatAffinity(s));
        if(next){
          // A verified native no-op must not clear Redo or mark a saved document
          // dirty. Defer the dialog's checkpoint until a real mutation exists.
          if(next.html===this.doc.html&&JSON.stringify(next.nativeBody)===JSON.stringify(this.doc.nativeBody)){this.rememberFormatSelection(next,s);return;}
          beforeChange?.();
          this.doc.html=next.html;this.doc.nativeBody=next.nativeBody;
          this.render(this.doc,s);this.rememberFormatSelection(next,s);this.onChange();return;
        }
      }
    }
    this.formatSelection=null;
    if (s.start === s.end) {
      const style=this.caretTypingStyle();
      if(!style)return;
      if(nativeFontDialog&&this.nativeFontChoice?.({...style,...properties},beforeChange)){
        this.pendingFormat=null;this.onSelection?.();return;
      }
      this.pendingFormat={doc:this.doc,html:this.doc.html,mark:{...s.anchor},style:{...style,...properties}};
      this.onSelection?.();
      return;
    } else {
      beforeChange?.();
      const all = this.editors().flatMap(textNodes);
      let at = 0;
      for (const node of all) {
        const length = node.length,
          a = Math.max(0, s.start - at),
          b = Math.min(length, s.end - at);
        at += length;
        if (b <= a) continue;
        const shad = node.parentElement.closest('[data-hard-shad]');
        if (shad) { Object.assign(shad.style, properties); continue; }
        const r = document.createRange();
        r.setStart(node, a);
        r.setEnd(node, b);
        const span = document.createElement("span");
        Object.assign(span.style, properties);
        span.append(r.extractContents());
        r.insertNode(span);
      }
    }
    const current = s.start === s.end ? this.selection() : s;
    this.doc.html = this.collect();
    this.render(this.doc, current);
    this.onChange();
  }
  commandActive(command) {
    const pending=this.pendingTypingStyle();
    if(pending) {
      if(command==='bold')return Number(pending.fontWeight)>=600||pending.fontWeight==='bold';
      if(command==='italic')return /italic|oblique/.test(pending.fontStyle);
      if(command==='underline')return pending.textDecoration.includes('underline');
    }
    const s = this.selection();
    if (!s || s.start === s.end) return document.queryCommandState(command);
    let at = 0;
    const selected = this.editors().flatMap(textNodes).filter((node) => {
      const start = at; at += node.length;
      return at > s.start && start < s.end;
    });
    return selected.length > 0 && selected.every((node) => {
      const style = getComputedStyle(node.parentElement);
      if (command === "bold") return Number(style.fontWeight) >= 600;
      if (command === "italic") return /italic|oblique/.test(style.fontStyle);
      if (command === "underline") {
        // Decorations propagate from ancestors, unlike font weight/style.
        for (let e = node.parentElement; e && this.root.contains(e); e = e.parentElement)
          if (getComputedStyle(e).textDecorationLine.includes("underline")) return true;
      }
      return false;
    });
  }
  toggleAcrossPages(command) {
    const s = getSelection(), r = s.rangeCount ? s.getRangeAt(0) : null;
    const shads = r && !s.isCollapsed ? [...this.root.querySelectorAll('[data-hard-shad]')].filter(n => r.intersectsNode(n)) : [];
    if (!this.spansPages() && !shads.length) return false;
    const selection = this.selection(), target = !this.commandActive(command);
    const range = getSelection().getRangeAt(0), parts = [];
    for (const page of this.editors()) {
      if (!range.intersectsNode(page)) continue;
      const part = document.createRange();
      part.selectNodeContents(page);
      if (page.contains(range.startContainer)) part.setStart(range.startContainer, range.startOffset);
      if (page.contains(range.endContainer)) part.setEnd(range.endContainer, range.endOffset);
      if (part.toString().length) parts.push({ page, part });
    }
    // A browser command acts on one editing host. Apply one consistent target
    // state to each selected page, then collect/reflow once as one undo step.
    this.rendering = true;
    // Native formatting can split inherited decoration at selection edges,
    // while CSS text-decoration:none cannot cancel an ancestor's underline.
    // Let the command edit the shad's text, then rehydrate its atomic wrapper.
    for (const shad of shads) shad.removeAttribute('contenteditable');
    try {
      for (const { page, part } of parts) {
        page.focus({ preventScroll: true });
        getSelection().setBaseAndExtent(part.startContainer, part.startOffset, part.endContainer, part.endOffset);
        if (this.commandActive(command) !== target) {
          document.execCommand(command);
          // Chromium can report the first run as the state of a mixed range.
          // Recheck actual text styles; a second toggle applies the target
          // after the first command has normalized that mixed selection.
          if (this.commandActive(command) !== target) document.execCommand(command);
        }
      }
      this.doc.html = this.collect();
    } finally {
      this.rendering = false;
      this.render(this.doc, selection);
      this.paintSelection();
    }
    this.onChange();
    return true;
  }
  applyTextStyle(role) {
    if(!['main','commentary','heading'].includes(role))return false;
    this.restore();const selection=this.selection()||this.savedSelection;if(!selection)return false;
    const from=Math.min(selection.anchor.block,selection.focus.block),to=Math.max(selection.anchor.block,selection.focus.block);
    for(const group of blocks(this.editors()).slice(from,to+1))for(const p of group){
      if(p.dataset.hardBreak)continue;
      p.dataset.textStyle=role;
      // Direct font/size overrides would prevent global style changes.
      for(const node of [p,...p.querySelectorAll('[style]')])for(const key of ['font-size','font-family','font-weight'])node.style.removeProperty(key);
    }
    this.doc.html=this.collect();this.render(this.doc,selection);this.onChange();return true;
  }
  align(value) {
    this.restore();
    const sel = getSelection();
    if (!sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    // Alignment belongs to a source paragraph, including every visual-page
    // continuation. collect() retains the first fragment's paragraph style.
    for (const group of blocks(this.editors()))
      if (group.some(p => range.intersectsNode(p)))
        for (const p of group) p.style.textAlign = value;
    const s = this.selection();
    this.doc.html = this.collect();
    this.render(this.doc, s);
    this.onChange();
  }
  selectAll() {
    const groups = blocks(this.editors());
    this.restore({ anchor: { block: 0, offset: 0, breaks: 0 },
      focus: { block: groups.length - 1,
        offset: groups.at(-1).reduce((n, p) => n + p.textContent.length, 0),
        breaks: groups.at(-1).reduce((n, p) => n + p.querySelectorAll('br').length, 0) } });
  }
  print(target, options = {}) {
    // Browser printing can bypass the disabled application Print command.
    // Build physical pages, then restore the continuous editing view.
    if (this.wrapToWindow) {
      const selection = this.selection() || this.savedSelection;
      const workspace = this.root.closest('#workspace');
      const app = this.root.closest('#app');
      const top = workspace?.scrollTop, left = workspace?.scrollLeft;
      this.wrapToWindow = false;
      app?.classList.add('measure-print-layout');
      try { this.render(this.doc); this.print(target, options); }
      finally {
        this.wrapToWindow = true;
        this.render(this.doc, selection);
        app?.classList.remove('measure-print-layout');
        if (workspace) workspace.scrollTo({ top, left, behavior: 'instant' });
      }
      return;
    }
    target.replaceChildren();
    const editors = this.editors();
    const d = this.doc, margins = paperMargins(d.paper);
    const count = d.pecha && d.placement.center ? d.placement.count : 1;
    const side = d.pecha ? options.side : "all";
    const reverse = side === "even" && options.rotateEven;
    let sheet,
      slot = 0;
    for (let i = 0; i < editors.length; i++) {
      if (side === "odd" && i % 2 === 1 || side === "even" && i % 2 === 0) continue;
      if (!sheet || slot >= count) {
        sheet = document.createElement("section");
        sheet.className = "paper print-sheet";
        sheet.style.width = d.paper.width * PX + "px";
        sheet.style.height = d.paper.height * PX + "px";
        target.append(sheet);
        slot = 0;
      }
      const { paper, editor } = this.page(i, true, editors.length);
      editor.innerHTML = editors[i].innerHTML;
      const baseline=parseFloat(editors[i].style.getPropertyValue('--first-baseline'));
      if (Number.isFinite(baseline)) {
        editor.style.setProperty('--first-baseline',baseline+'px');
        editor.style.top=(Number(editor.dataset.firstBaseline)-baseline)+'px';
      }
      copyYiGo(editors[i], paper, editor);
      copyDzogThik(editors[i], paper);
      copyPageNumber(editors[i].closest('.paper'),paper);
      copyEndLabels(editors[i].closest('.paper'),paper);
      const position = reverse ? count - slot - 1 : slot;
      paper.dataset.printSlot = position + 1;
      const usable = d.paper.height - margins.top - margins.bottom;
      const top = !d.placement.center ? margins.top
        : count === 1 ? margins.top + (usable - d.height) / 2
        : margins.top + position * (usable - d.height) / (count - 1);
      paper.style.cssText = `position:absolute;left:0;top:${d.pecha ? (top - margins.top) * PX : 0}px;width:${d.paper.width * PX}px;height:${d.pecha ? (d.height + margins.top) * PX : d.paper.height * PX}px;background:transparent;box-shadow:none;overflow:visible`;
      stylePaper(paper,d);
      sheet.append(paper);
      if (d.pecha && options.cutMarks) {
        // The original marks the strip edges including top/bottom margins.
        // Marks are 0.3 inches at each paper edge; printer clipping is device-specific.
        const edges = [top + d.height + margins.bottom];
        if (d.placement.center) edges.push(top - margins.top);
        // A bounded SVG prevents a mark at the bottom paper edge from
        // fragmenting into an extra blank sheet in Chromium print layout.
        let marks = sheet.querySelector(".print-cut-layer");
        const ns = "http://www.w3.org/2000/svg", width = d.paper.width * PX;
        if (!marks) {
          marks = document.createElementNS(ns, "svg");
          marks.classList.add("print-cut-layer");
          marks.setAttribute("aria-hidden", "true");
          marks.setAttribute("width", width);
          marks.setAttribute("height", d.paper.height * PX);
          marks.style.cssText = "position:absolute;left:0;top:0;overflow:hidden;pointer-events:none";
          sheet.append(marks);
        }
        for (const y of edges) for (const edge of ["left", "right"]) {
          const mark = document.createElementNS(ns, "line");
          mark.classList.add("print-cut-mark");
          mark.setAttribute("x1", edge === "left" ? 0 : width - 0.3 * PX);
          mark.setAttribute("x2", edge === "left" ? 0.3 * PX : width);
          mark.setAttribute("y1", y * PX);
          mark.setAttribute("y2", y * PX);
          mark.setAttribute("stroke", "black");
          mark.setAttribute("stroke-width", 2 / 3);
          marks.append(mark);
        }
      }
      slot++;
    }
    let style = document.querySelector("#print-size");
    if (!style) {
      style = document.createElement("style");
      style.id = "print-size";
      document.head.append(style);
    }
    style.textContent = `@page{size:${d.paper.width}in ${d.paper.height}in;margin:0}`;
  }
}
