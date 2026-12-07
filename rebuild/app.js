import {PDFImport} from './pdf-import.js';
import {takePDF} from './pdf-handoff.js';
import {prayerExample, prayerSource} from './tibetan-document.js';
import {imageSizeWarning} from './image-size-checks.js';
import {readNativeContent} from './native-content.js';
import {verifyNativeImagePixels} from './native-images.js';
import {readNativeDocument} from './native-document-import.js';
import {writeNativeDocument} from './native-document-export.js';
import {menuHelp} from './menu-help.js';
import {writeNativeAnnotations,writeNativeContent} from './native-annotation-export.js';
import {importDCT,inspectDCT} from './dct-import.js';
import {DPRDialogs} from './dpr-dialogs.js';
import {DCTDialog} from './dct-dialog.js';
import {logicalFontFamily} from './rinchen-display.js';
import {FormatNavigation} from './format-codes.js';
import {importRTF} from './rtf-import.js';
import {exportRTF} from './rtf-export.js';
import {contentFormat, contentFile, applyContentFile, contentChanged} from './content-file.js';
import {annotationFormat, annotationFile, applyAnnotationFile} from './annotation-file.js';
import {readNativeAnnotations} from './native-annotations.js';
import {layoutFormat, layoutTemplate, applyLayoutTemplate} from './layout-template.js';
import {readNativeTemplate,writeNativeTemplate} from './native-template.js';
import { CharacterSelect } from './character-select.js';
import { savedYiGo } from './yi-go.js';
import { GoToPage } from './go-to-page.js';
import { YiGoDialog } from "./yi-go-dialog.js";
import { PrintOptions } from "./print-options.js";
import { InlineImageDialog } from "./inline-image-dialog.js";
import { AnnotationDialog } from "./annotation-dialog.js";
import {
  newDocument,
  clone,
  loadDocument,
  syntheticExample,
  sanitizeHTML,
  primaryFont,
  normalizeFontCatalog,
} from "./document.js";
import { collectFontCatalog } from "./font-inventory.js";
import { Recovery } from "./recovery.js";
import { importImage, normalizePageImages } from "./page-images.js";
import { PageImageDialog } from "./page-image-dialog.js";
import { VisualEditor } from "./editor.js";
import { Dialogs } from "./dialogs.js";
const $ = (s) => document.querySelector(s);
const startup = new URLSearchParams(location.search);
let pasteRequest = 0;
let doc = startup.has("sample") || startup.has("demo") ? prayerExample()
    : startup.get("fixture") === "formatting" ? syntheticExample() : newDocument(),
  documentOpen = true,
  dirty = false,
  savedCopy = null,
  undo = [],
  redo = [],
  menu = null,
  menuButton = null,
  menuKeyboard = false,
  statusMessage = "Ready";
const commandsWithoutDocument = new Set(["new", "open", "importRTF", "importDCT", "importPDF", "compatibility", "example", "about", "autoSave", "recover", "toolbar"]);
const commandAvailable = command => (documentOpen || commandsWithoutDocument.has(command)) &&
  !(editor.lockedKeyboard && command === 'font') &&
  !(editor.wrapToWindow && ['print', 'marginsVisible'].includes(command));
const checkpoint = (selection = editor.selection() || editor.savedSelection) => {
  if (!documentOpen) return;
  if (JSON.stringify(undo.at(-1)?.doc) === JSON.stringify(doc)) return;
  undo.push({ doc: clone(doc), selection, nativeEditing: formatNavigation.historyState(selection) });
  if (undo.length > 100) undo.shift();
  redo = [];
};
const editor = new VisualEditor(
  $("#pages"),
  () => {
    dirty = true;
    updateStatus();
  },
  updateStatus,
  checkpoint,
);
$("#pages").addEventListener('rinchenlayout', () => {
  const result=editor.rinchenResult, field=$("#rinchen-status");
  field.hidden=!editor.doc?.rinchen?.enabled;
  field.textContent=result?.status==='stable'?'Rinchen on':result?.status==='unresolved'
    ?'Rinchen paused: layout did not stabilize':result?.reason==='font-load-failed'
    ?'Rinchen font unavailable':'Rinchen waiting for fonts or editing';
});
const setDoc = (d) => {
  doc = d;
  editor.render(doc, editor.savedSelection);
  dirty = true;
  updateStatus();
};
$('#pages').addEventListener('textboundariesremoved',e=>status(`${e.detail} text boundary removed with the selection. Undo restores it.`));
$('#pages').addEventListener('clipboardmessage',e=>status(e.detail));
const printOptions = new PrintOptions(() => doc, editor);
const dctDialog = new DCTDialog();
const pdfImport = new PDFImport();
const goToPage = new GoToPage(editor);
const formatNavigation = new FormatNavigation(editor, status);
const characters = new CharacterSelect(() => doc, editor, checkpoint);
const dialogs = new Dialogs(() => doc, setDoc, editor, checkpoint);
const dpr = new DPRDialogs(() => doc, setDoc, checkpoint, editor);
const pageImages = new PageImageDialog(() => doc, setDoc, checkpoint, editor);
const inlineImages = new InlineImageDialog(() => doc, (next, html, selection) => {
  if (!html) { setDoc(next); return; }
  doc = next; editor.doc = doc; editor.restore(selection);
  editor.replaceAcrossPages({ html, force: true });
}, checkpoint, editor);
let inlineSelection = null;
const yiGo = new YiGoDialog(() => doc, setDoc, checkpoint, editor);
const annotations = new AnnotationDialog(() => doc, setDoc, checkpoint, editor);
let imageTargetPage = 1;
const recovery = new Recovery({
  snapshot: () => ({ doc: { ...doc, name: $("#window-title").value.trim() || doc.name, html: editor.composition ? doc.html : editor.collect() }, savedCopy }),
  dirty: () => dirty,
  notify: text => { $("#recovery-status").textContent = text; },
});
let fontInventorySource = null;
function updateFontInventory() {
  if (fontInventorySource?.doc === doc && fontInventorySource.html === doc.html &&
      fontInventorySource.font === doc.font && fontInventorySource.size === doc.size) return;
  doc.fontCatalog = collectFontCatalog(doc, $("#pages"));
  const family = $("#font-family"), selected = family.value;
  family.replaceChildren(...doc.fontCatalog.families.map(name => new Option(name, name)));
  if (doc.fontCatalog.families.includes(selected)) family.value = selected;
  $("#font-sizes").replaceChildren(...doc.fontCatalog.sizes.map(size => new Option(String(size), String(size))));
  fontInventorySource = { doc, html: doc.html, font: doc.font, size: doc.size };
}
function updateStatus() {
  $("#sample-note").hidden = !documentOpen || doc.source !== prayerSource;
  if (!editor.doc) return;
  $("#closed-document").hidden = documentOpen;
  $("#app").classList.toggle("document-closed", !documentOpen);
  for (const button of document.querySelectorAll("[data-command]")) button.disabled = !commandAvailable(button.dataset.command);
  for (const id of ["window-title", "font-family", "font-size", "text-role"]) $("#" + id).disabled = !documentOpen;
  const keyboardButton = document.querySelector('[data-command="lockedKeyboard"]');
  keyboardButton.textContent = editor.lockedKeyboard ? 'LOCKED Kbd' : 'Normal Kbd';
  keyboardButton.setAttribute('aria-pressed',String(editor.lockedKeyboard));
  if (!documentOpen) {
    $("#rinchen-status").hidden = true;
    $("#window-title").value = "No document open";
    document.title = "MakePecha — No document open";
    $("#document-state").textContent = "Create a document or open a saved copy";
    $("#font-status").textContent = "—";
    $("#font-family").replaceChildren(new Option("—", ""));
    $("#font-size").value = "";
    $("#page-status").textContent = "No pages";
    $("#insert-status").textContent = "Insert";
    $("#insert-status").setAttribute("aria-pressed", "false");
    return;
  }
  updateFontInventory();
  $("#insert-status").textContent = editor.typeover ? "Typeover" : "Insert";
  $("#insert-status").setAttribute("aria-pressed", String(editor.typeover));
  if (document.activeElement !== $("#window-title"))
    $("#window-title").value = doc.name;
  document.title = `${doc.name}${dirty ? " •" : ""} — MakePecha`;
  $("#document-state").textContent = dirty
    ? "Unsaved changes · save a copy to keep your work"
    : "Save a copy to keep your work";
  document
    .querySelectorAll('[data-command="undo"]')
    .forEach((b) => (b.disabled = !undo.length));
  document
    .querySelectorAll('[data-command="redo"]')
    .forEach((b) => (b.disabled = !redo.length));
  const s = getSelection(),
    // BR bookmarks and paragraph boundaries can anchor directly on an
    // element. Its parent may have different inherited font properties.
    node = s.anchorNode?.nodeType === Node.ELEMENT_NODE ? s.anchorNode : s.anchorNode?.parentElement,
    p = node?.closest(".page-editor");
  if (p) {
    const style = getComputedStyle(node);
    if (!["font-size", "font-family"].includes(document.activeElement?.id)) {
      const family = primaryFont(logicalFontFamily(node));
      if ([...$("#font-family").options].some((o) => o.value === family))
        $("#font-family").value = family;
      $("#font-size").value = Math.round(parseFloat(style.fontSize) * 0.75);
    }
    $("#font-status").textContent =
      logicalFontFamily(node).replaceAll('"', "") +
      ", " +
      Math.round(parseFloat(style.fontSize) * 0.75) +
      " pt";
    $("#page-status").textContent =
      `Page ${p.closest(".paper").dataset.page} of ${editor.editors().length}`;
  } else {
    $("#page-status").textContent =
      `${editor.editors().length} page${editor.editors().length === 1 ? "" : "s"}`;
    if (!["font-size", "font-family"].includes(document.activeElement?.id)) {
      $("#font-family").value = doc.font;
      $("#font-size").value = doc.size;
      $("#font-status").textContent = `${doc.font}, ${doc.size} pt`;
    }
  }
  const pending=editor.pendingTypingStyle();
  if(pending && !editor.lockedKeyboard) {
    if(!['font-size','font-family'].includes(document.activeElement?.id)) {
      $('#font-family').value=primaryFont(pending.fontFamily);
      $('#font-size').value=parseFloat(pending.fontSize)*(pending.fontSize.endsWith('px')?.75:1);
    }
    $('#font-status').textContent=primaryFont(pending.fontFamily)+', '+
      (parseFloat(pending.fontSize)*(pending.fontSize.endsWith('px')?.75:1))+' pt';
  }
  if (editor.wrapToWindow) $("#page-status").textContent = "Wrap to Window";
  if (editor.lockedKeyboard) {
    const family=editor.lockedFont.fontFamily;
    if (![...$('#font-family').options].some(o=>o.value===family)) $('#font-family').add(new Option(family,family));
    $('#font-family').value=family;$('#font-size').value=parseFloat(editor.lockedFont.fontSize);
    $('#font-family').disabled=true;$('#font-size').disabled=true;
  }
  for (const command of ["bold", "italic", "underline"]) {
    document
      .querySelector(`[data-command="${command}"]`)
      ?.setAttribute(
        "aria-pressed",
        String(!!p && editor.commandActive(command)),
      );
  }
}
function save() {
  if (!documentOpen) return;
  const file = { ...doc, html: editor.collect(), yiGo: savedYiGo(doc.yiGo) };
  Object.assign(file, normalizePageImages(file));
  // Export only revalidated command provenance; stale undo snapshots may
  // remain in memory but must never restore earlier text on a later export.
  if(file.nativeBody){
    const retained=loadDocument(file).nativeBody;
    if(retained)file.nativeBody=retained;else delete file.nativeBody;
  }
  const blob = new Blob([JSON.stringify(file, null, 2)], {
      type: "application/json",
    }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = doc.name.replace(/\.(pecha-web|txt)$/, "") + ".pecha-web";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  savedCopy = clone(file);
  dirty = false;
  recovery.clearOwned();
  updateStatus();
  status("Saved in the web rebuild format (.pecha-web).");
}
function saveRTF() {
  try {
    const result = exportRTF({...doc, html:editor.collect()});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([result.rtf], {type:"application/rtf"}));
    a.download = doc.name.replace(/\.(pecha-web|pecha-content|txt|rtf)$/i, "") + ".rtf";
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    status("Exported body text, formatting and inline images to RTF. Pecha layout and automatic labels are not included." + (result.warnings.length ? " " + result.warnings.join(" ") : ""));
  } catch (error) { status("Could not export RTF: " + error.message); }
}
function saveContent() {
  try {
    const artifact = contentFile({...doc, html:editor.collect()});
    applyContentFile(doc, artifact);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(artifact, null, 2)], {type:"application/json"}));
    a.download = doc.name.replace(/\.(pecha-web|txt)$/, "") + ".pecha-content";
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    status("Saved web content (.pecha-content). Page layout is not included.");
  } catch (error) { status(error.message); }
}
function saveAnnotations() {
  try {
    const artifact = annotationFile(doc);
    applyAnnotationFile(doc, artifact);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(artifact, null, 2)], {type:"application/json"}));
    a.download = doc.name.replace(/\.(pecha-web|txt)$/, "") + ".pecha-annotations";
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    status("Saved web annotations and numbering (.pecha-annotations). Document text is not included.");
  } catch (error) { status(error.message); }
}
function exportNativeAnnotations() {
  try {
    const result=writeNativeAnnotations(doc),a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([result.bytes],{type:'application/octet-stream'}));
    a.download=doc.name.replace(/\.(pecha-web|pecha-annotations|pxa|txt)$/i,'')+'.pxa';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    status('Saved native annotations (.pxa). '+result.warnings.join(' '));
  } catch(error) {status('Could not export native annotations: '+error.message);}
}
function exportNativeContent() {
  try {
    if(doc.pageImages.length){
      if(editor.wrapToWindow)throw Error('Turn off Wrap to Window before exporting content with page images.');
      if(document.fonts.status!=='loaded')throw Error('Wait for fonts to finish loading before exporting content with page images.');
      refreshFontLayout(true);
    }
    const result=writeNativeContent({...doc,html:editor.collect()},{pageCount:editor.editors().length}),a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([result.bytes],{type:'application/octet-stream'}));
    a.download=doc.name.replace(/\.(pecha-web|pecha-content|pxc|txt)$/i,'')+'.pxc';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    status('Saved native content (.pxc). '+result.warnings.join(' '));
  } catch(error) {status('Could not export native content: '+error.message);}
}
function exportNativeDocument() {
  try {
    const result=writeNativeDocument({...doc,html:editor.collect()}),a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([result.bytes],{type:'application/octet-stream'}));
    a.download=doc.name.replace(/\.(pecha-web|pxp|txt)$/i,'')+'.pxp';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    status('Saved native document (.pxp). '+result.warnings.join(' '));
  } catch(error) {status('Could not export native document: '+error.message);}
}
function applyAnnotations(input, name, warnings = []) {
  editor.finishComposition(true);
  const hadDocument = documentOpen;
  const current = hadDocument ? {...doc, html:editor.collect()} : newDocument();
  const next = applyAnnotationFile(current, input);
  if (hadDocument && JSON.stringify(annotationFile(current)) === JSON.stringify(annotationFile(next))) {
    editor.restore(); status("The document already uses these annotations. "+warnings.join(' ')); return;
  }
  const selection = hadDocument ? editor.selection() || editor.savedSelection : null;
  if (hadDocument) checkpoint(selection);
  else { undo = []; redo = []; savedCopy = null; editor.typeover = false; editor.savedSelection = null; editor.wrapToWindow = false; }
  doc = next; documentOpen = true; dirty = true;
  editor.render(doc, selection); updateStatus();
  status("Applied " + name + ". Body text, paper and page-type settings kept. "+warnings.join(' '));
}
function saveLayoutTemplate() {
  const artifact = layoutTemplate(doc);
  try { applyLayoutTemplate(newDocument(), artifact); }
  catch (error) { status(error.message); return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(artifact, null, 2)], {type:"application/json"}));
  a.download = doc.name.replace(/\.(pecha-web|txt)$/, "") + ".pecha-layout";
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  // Exporting layout is not a full document save or a new Revert baseline.
  status("Saved web layout template (.pecha-layout). Document text is not included.");
}
function exportNativeTemplate() {
  try {
    const result=writeNativeTemplate(doc),a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([result.text],{type:'text/plain;charset=us-ascii'}));
    a.download=doc.name.replace(/\.(pecha-web|pecha-layout|pxt|txt)$/i,'')+'.pxt';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    status('Saved native layout template (.pxt). '+result.warnings.join(' '));
  } catch(error) {status(error.message);}
}
function applyTemplate(input, name, warnings = []) {
  editor.finishComposition(true);
  const hadDocument = documentOpen;
  const current = hadDocument ? {...doc, html:editor.collect()} : newDocument();
  const next = applyLayoutTemplate(current, input);
  if (hadDocument && JSON.stringify(layoutTemplate(current)) === JSON.stringify(layoutTemplate(next))) {
    editor.restore(); status("The document already uses this layout. " + warnings.join(' ')); return;
  }
  if (editor.wrapToWindow && next.pecha &&
      !confirm("This layout uses Pecha Mode. Disable Wrap to Window to apply it?")) {
    editor.restore(); status("Layout template not applied."); return;
  }
  const selection = hadDocument ? editor.selection() || editor.savedSelection : null;
  if (hadDocument) checkpoint(selection);
  else { undo = []; redo = []; savedCopy = null; editor.typeover = false; editor.savedSelection = null; }
  if (next.pecha || !hadDocument) editor.wrapToWindow = false;
  doc = next; documentOpen = true; dirty = true;
  editor.render(doc, selection); updateStatus();
  status("Applied " + name + ". Text, annotation text and numbering starts kept. " + warnings.join(' '));
}
function applyNativeTemplate(text,name) {
  const result=readNativeTemplate(text,documentOpen?doc:newDocument());
  applyTemplate(result.template,name,result.warnings);
}
$("#layout-template-file").onchange = async e => {
  const file = e.target.files[0], original = doc, wasOpen = documentOpen;
  e.target.value = "";
  if (!file) return;
  try {
    if (/\.pxt$/i.test(file.name) && file.size > 128000) throw Error("Native .pxt template exceeds 128 KB.");
    const text = await file.text();
    if (doc !== original || documentOpen !== wasOpen) throw Error("The document changed; choose the layout again.");
    if (/\.pxt$/i.test(file.name)) applyNativeTemplate(text,file.name);
    else applyTemplate(JSON.parse(text), file.name);
  } catch (error) { status(error.message); }
};
function showStatus(text) {
  $("#status").textContent = text;
  $("#status").title = text;
}
function status(text) {
  statusMessage = text;
  showStatus(text);
}
function toggle(key) {
  checkpoint();
  doc[key] = !doc[key];
  dirty = true;
  editor.render(doc, editor.savedSelection);
  updateStatus();
}
function confirmReplacement(scope = "document") {
  if (scope === "content" && !contentChanged({...doc,html:editor.collect()}, savedCopy || newDocument())) return Promise.resolve(true);
  if (!dirty) return Promise.resolve(true);
  const dialog = $("#confirm-replace");
  if (dialog.open) return Promise.resolve(false);
  const selection = editor.selection() || editor.savedSelection;
  dialog.returnValue = "cancel";
  dialog.showModal();
  return new Promise((resolve) =>
    dialog.addEventListener(
      "close",
      () => {
        if (dialog.returnValue === "save") save();
        if (!["save", "discard"].includes(dialog.returnValue)) editor.restore(selection);
        resolve(["save", "discard"].includes(dialog.returnValue));
      },
      { once: true },
    ),
  );
}
function history(direction) {
  if (!documentOpen) return;
  const from = direction === "undo" ? undo : redo,
    to = direction === "undo" ? redo : undo;
  if (!from.length) return;
  const selection=editor.selection() || editor.savedSelection;
  to.push({ doc: clone(doc), selection, nativeEditing: formatNavigation.historyState(selection) });
  const state = from.pop();
  const catalog = doc.fontCatalog;
  doc = state.doc;
  doc.fontCatalog = normalizeFontCatalog({
    families: [...doc.fontCatalog.families, ...catalog.families],
    sizes: [...doc.fontCatalog.sizes, ...catalog.sizes],
  });
  editor.savedSelection = state.selection;
  editor.render(doc, state.selection);
  formatNavigation.restoreHistoryState(state.nativeEditing,state.selection);
  dirty = true;
  updateStatus();
}
function style(command) {
  if (!documentOpen) return;
  editor.restore(editor.selection() || editor.savedSelection);
  const selection=editor.selection();
  if(selection && selection.start===selection.end) {
    const on=!editor.commandActive(command);
    if(command==='bold')editor.format({fontWeight:on?'700':'400'});
    if(command==='italic')editor.format({fontStyle:on?'italic':'normal'});
    if(command==='underline') {
      const node=getSelection().anchorNode,element=node.nodeType===Node.TEXT_NODE?node.parentElement:node;
      const current=editor.pendingTypingStyle()?.textDecoration||getComputedStyle(element).textDecorationLine;
      const lines=current.split(/\s+/).filter(x=>['underline','line-through','overline'].includes(x)&&x!=='underline');
      if(on)lines.push('underline');
      editor.format({textDecoration:lines.join(' ')||'none'});
    }
    return;
  }
  checkpoint();
  if(['bold','italic','underline'].includes(command)&&editor.formatNativeEffects({[command]:!editor.commandActive(command)},selection))return;
  delete doc.nativeBody;
  if (editor.toggleAcrossPages(command)) return;
  document.execCommand(command);
  doc.html = editor.collect();
  dirty = true;
  updateStatus();
}
async function execute(command) {
  if (!commandAvailable(command)) { closeMenu(); return; }
  editor.finishComposition(true);
  if (document.activeElement.matches("input, select"))
    document.activeElement.blur();
  closeMenu();
  if (["new", "example", "close"].includes(command) && !(await confirmReplacement())) {
    editor.restore();
    return;
  }
  const actions = {
    importPDF: () => $("#pdf-file").click(),
    compatibility: () => window.open('./compatibility.html','_blank','noopener'),
    textStyles: () => dpr.openStyles(),
    volumeTexts: () => dpr.openVolume(),
    new: () => {
      documentOpen = true;
      undo = [];
      redo = [];
      savedCopy = null;
      recovery.clearOwned();
      doc = { ...doc, name: "Untitled", source: "", html: "<p><br></p>", volume:{...doc.volume,sections:[]}, fontCatalog: { families: [], sizes: [] }, imageAssets: doc.imageAssets.filter(a => a.id === doc.yiGo.image?.asset), pageImages: [], inlineImages: [] };
      editor.typeover = false;
      editor.wrapToWindow = false;
      editor.savedSelection = null;
      editor.render(doc);
      dirty = false;
      editor.restore({ start: 0, end: 0 });
      updateStatus();
    },
    close: () => {
      undo = []; redo = []; savedCopy = null;
      recovery.clearOwned();
      doc = newDocument();
      documentOpen = false; dirty = false;
      editor.doc = doc; editor.typeover = false; editor.wrapToWindow = false; editor.savedSelection = null;
      getSelection().removeAllRanges();
      $("#pages").replaceChildren();
      $("#print-pages").replaceChildren();
      $("#print-size")?.remove();
      editor.paintSelection();
      updateStatus();
      $("#closed-document [data-command='new']").focus();
      status("Document closed. New starts with the rebuild's default settings.");
    },
    previousFormat: () => formatNavigation.move(-1),
    nextFormat: () => formatNavigation.move(1),
    open: () => $("#open-file").click(),
    importRTF: () => $("#rtf-file").click(),
    importDCT: () => $("#dct-file").click(),
    save,
    autoSave: () => {
      $("#auto-save-enabled").checked = recovery.preferences.enabled;
      $("#auto-save-minutes").value = recovery.preferences.minutes;
      $("#auto-save-minutes").disabled = !recovery.preferences.enabled;
      $("#auto-save-error").textContent = "";
      $("#auto-save").showModal();
    },
    recover: () => openRecovery(),
    inlineImage: () => {
      inlineSelection = editor.selection() || editor.savedSelection;
      if (!inlineSelection) editor.restore({ start: 0, end: 0 });
      inlineSelection = editor.selection() || inlineSelection;
      $("#inline-image-file").click();
    },
    pageImage: () => {
      const node = getSelection().anchorNode;
      const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
      imageTargetPage = Number(element?.closest(".paper")?.dataset.page) || 1;
      $("#page-image-file").click();
    },
    managePageImages: () => pageImages.open(doc.pageImages[0]?.id),
    saveAs: () => {
      $("#save-as-name").value = doc.name;
      $("#save-as").showModal();
      $("#save-as-name").select();
    },
    revert: () => {
      if (savedCopy) $("#revert-document").showModal();
    },
    typeover: () => { editor.typeover = !editor.typeover; editor.restore(editor.selection() || editor.savedSelection); updateStatus(); },
    undo: () => history("undo"),
    redo: () => history("redo"),
    bold: () => style("bold"),
    italic: () => style("italic"),
    underline: () => style("underline"),
    print: () => {
      if (doc.pecha && doc.compact) {
        if (!confirm("Printing requires leaving Compact Pecha View. Disable this view now?")) return;
        toggle("compact");
      }
      printOptions.open();
    },
    font: () => dialogs.open("font"),
    lockedFont: () => dialogs.open('lockedFont'),
    lockedKeyboard: () => {
      editor.lockedKeyboard=!editor.lockedKeyboard;
      // A keyboard toggle can precede the queued selectionchange event.
      editor.restore(editor.selection() || editor.savedSelection);updateStatus();
      status(editor.lockedKeyboard ? 'Locked Keyboard: typing uses your fixed font. Change it in Format → Font for Locked Kbd.' : 'Normal Keyboard: typing follows the caret font.');
    },
    layout: () => dialogs.open("layout"),
    annotations: () => annotations.open(),
    yiGo: () => yiGo.open(),
    dzog: () => dialogs.open("dzog"),
    rinchen: () => dialogs.open("rinchen"),
    line: () => dialogs.open("line"),
    paper: () => dialogs.open("paper"),
    placement: () => dialogs.open("placement"),
    selectAll: () => editor.selectAll(),
    scrollToPage: () => { editor.scrollToPage = !editor.scrollToPage; editor.restore(); },
    pecha: () => {
      if (!doc.pecha && editor.wrapToWindow) {
        if (!confirm("Pecha Mode requires leaving Wrap to Window. Disable Wrap to Window now?")) { editor.restore(); return; }
        editor.wrapToWindow = false;
      }
      toggle("pecha");
    },
    wrapToWindow: () => {
      if (!editor.wrapToWindow && doc.pecha) {
        if (!confirm("Wrap to Window requires Pecha Mode to be off. Disable Pecha Mode now?")) { editor.restore(); return; }
        checkpoint(); doc.pecha = false; dirty = true;
      }
      editor.wrapToWindow = !editor.wrapToWindow;
      editor.render(doc, editor.savedSelection);
      if (editor.wrapToWindow) $("#workspace").scrollLeft = 0;
      updateStatus();
    },
    compact: () => toggle("compact"),
    hints: () => toggle("hints"),
    baselines: () => toggle("baselines"),
    marginsVisible: () => toggle("marginsVisible"),
    toolbar: () => {
      $("#toolbar").hidden = !$("#toolbar").hidden;
      $("#toolbar").style.display = $("#toolbar").hidden ? "none" : "";
    },
    left: () => {
      checkpoint();
      editor.align("left");
    },
    right: () => {
      checkpoint();
      editor.align("right");
    },
    center: () => {
      checkpoint();
      editor.align("center");
    },
    justify: () => {
      checkpoint();
      editor.align("justify");
    },
    tab: () => {
      checkpoint();
      editor.restore();
      const force = editor.lockedKeyboard || !!editor.pendingTypingStyle() ||
        editor.needsBreakInsertion() || editor.spansOrdinaryParagraphs();
      if (!editor.replaceAcrossPages({ text: "\t", force, ...editor.typingFormat() })) document.execCommand("insertText", false, "\t");
    },
    hardShad: () => {
      editor.restore(editor.selection() || editor.savedSelection);
      // This Unicode rebuild currently recognizes its bundled Tibetan font.
      // Native legacy keyboard/font maps remain a separate compatibility task.
      const s = getSelection(), node = s.anchorNode;
      const element = node?.nodeType === Node.TEXT_NODE ? node.parentElement : node;
      const family=editor.lockedKeyboard ? editor.lockedFont.fontFamily : editor.pendingTypingStyle()?.fontFamily || (element && logicalFontFamily(element));
      if (!element?.closest('.page-editor') || primaryFont(family).toLowerCase() !== 'jomolhari') {
        status('Choose Jomolhari at the insertion point to insert a Hard Shad.');
        return;
      }
      checkpoint();
      editor.replaceAcrossPages({ text: '།', hardShad: true, force: true, ...editor.typingFormat() });
    },
    hardBreak: () => {
      checkpoint();
      editor.restore();
      editor.replaceAcrossPages({ pageBreak: true, force: true });
    },
    copy: () => {
      editor.restore();
      document.execCommand("copy");
    },
    cut: () => {
      checkpoint();
      editor.restore();
      document.execCommand("cut");
    },
    paste: async () => {
      const request = ++pasteRequest;
      try {
        const selection = editor.selection() || editor.savedSelection, original = doc;
        const html = editor.collect(), snapshot = JSON.stringify(doc), typing = JSON.stringify(editor.typingFormat());
        const canPaste = () => {
          if (request !== pasteRequest) return false;
          if (!documentOpen || doc !== original || editor.collect() !== html || JSON.stringify(doc) !== snapshot || JSON.stringify(editor.typingFormat()) !== typing ||
              document.querySelector('dialog[open]') || document.activeElement?.matches('input, select, textarea') || editor.composition) {
            status('The document changed; paste again.'); return false;
          }
          return true;
        };
        let type = 'text/plain', text;
        if (typeof navigator.clipboard?.read === 'function') {
          const items = await navigator.clipboard.read();
          if (request !== pasteRequest) return;
          if (!items.length) { status('The clipboard is empty.'); return; }
          if (items.length !== 1) { status('Use Ctrl+V (or ⌘V) to paste multiple clipboard items.'); return; }
          type = ['text/html', 'text/rtf', 'application/rtf', 'text/plain', 'image/png'].find(t => items[0].types.includes(t));
          if (!type) { status('Use Ctrl+V (or ⌘V) to paste this clipboard content.'); return; }
          const blob = await items[0].getType(type);
          if (request !== pasteRequest) return;
          if (type === 'image/png') {
            if (canPaste()) await chooseInlineImage(blob, selection, canPaste);
            return;
          }
          if (blob.size > 24000000) { status('Clipboard text exceeds 24 MB.'); return; }
          if (type === 'text/rtf' || type === 'application/rtf') {
            // RTF may contain literal legacy bytes; UTF-8 Blob.text() would
            // replace them before the RTF reader can apply its font/code page.
            const bytes = new Uint8Array(await blob.arrayBuffer()); text = '';
            for (let i = 0; i < bytes.length; i += 32768)
              text += String.fromCharCode(...bytes.subarray(i, i + 32768));
          } else text = await blob.text();
        } else {
          text = await navigator.clipboard.readText();
        }
        if (request !== pasteRequest) return;
        if (!canPaste()) return;
        if (text.length > 24000000) { status('Clipboard text exceeds 24 MB.'); return; }
        if (!text) { status('The clipboard is empty.'); return; }
        const data = new DataTransfer(); data.setData(type, text);
        editor.restore(selection);
        editor.pasteClipboard(data);
      } catch {
        if (request === pasteRequest) status('Use Ctrl+V (or ⌘V) to paste into the document.');
      }
    },
    delete: () => {
      checkpoint();
      editor.restore();
      if (!editor.replaceAcrossPages({ text: "" })) document.execCommand("delete");
    },
    removeReturns: () => {
      if (!editor.removeHardReturns()) status("Select text containing returns to remove.");
    },
    goto: () => goToPage.open(),
    saveTemplate: saveLayoutTemplate,
    exportNativeTemplate,
    exportNativeAnnotations,
    exportNativeContent,
    exportNativeDocument,
    saveAnnotations,
    saveContent,
    exportRTF: saveRTF,
    loadTemplate: () => $("#layout-template-file").click(),
    characters: () => characters.open(),
    example: () => {
      documentOpen = true;
      undo = [];
      redo = [];
      savedCopy = null;
      recovery.clearOwned();
      doc = prayerExample();
      editor.wrapToWindow = false;
      editor.typeover = false;
      editor.savedSelection = null;
      editor.render(doc);
      dirty = false;
      updateStatus();
      status("Original example: Dorje Chang Tungma. Click the text to edit it.");
    },
    about: () =>
      alert(
        "MakePecha — an independent web rebuild of the PechaMaker desktop workflow.\n\nBased on the original v2.0 guide and v2.9 resource labels. Native runtime parity has not yet been verified. Some original features remain unavailable. Save uses .pecha-web. Experimental native exports are available from the File menu; compatibility limits still apply.\n\nOriginal PechaMaker: Frederick Johnson / pechamaker.com.",
      ),
  };
  actions[command]?.();
}
const item = (label, command, shortcut = "", check = null) => ({
  label,
  command,
  shortcut,
  check,
});
const unavailable = (label) => item(label, null);
const menus = {
  File: [
    item("New", "new", "Ctrl+N"),
    item("Open...", "open", "Ctrl+O"),
    item("Close", "close"),
    null,
    item("Save", "save", "Ctrl+S"),
    item("Save As...", "saveAs"),
    item("Save Content Only...", "saveContent"),
    item("Save Annotations Only...", "saveAnnotations"),
    item("Save Template Only...", "saveTemplate"),
    item("Auto Save...", "autoSave"),
    item("Recover Auto Save...", "recover"),
    { ...item("Revert to Saved File", "revert"), enabled: () => !!savedCopy },
    null,
    item("Export to RTF...", "exportRTF"),
    item("Export Layout to PXT...", "exportNativeTemplate"),
    item("Export Annotations to PXA...", "exportNativeAnnotations"),
    item("Export Content to PXC...", "exportNativeContent"),
    item("Export Document to PXP...", "exportNativeDocument"),
    item("Import RTF file...", "importRTF"),
    item("Import .DCT (TibetDoc) File...", "importDCT"),
    item("Import PDF…", "importPDF"),
    null,
    item("Print...", "print", "Ctrl+P"),
    item("Page and Printer Setup...", "paper"),
    unavailable("Exit"),
  ],
  Edit: [
    {...item("Undo", "undo", "Ctrl+Z"), enabled: () => undo.length > 0},
    {...item("Redo", "redo", "Ctrl+Shift+Z"), enabled: () => redo.length > 0},
    null,
    item("Copy", "copy", "Ctrl+C"),
    item("Cut", "cut", "Ctrl+X"),
    item("Paste", "paste", "Ctrl+V"),
    item("Delete", "delete"),
    item("Select All", "selectAll", "Ctrl+A"),
    item("Typeover", "typeover", "Insert", () => editor.typeover),
    null,
    item("Remove Hard Returns", "removeReturns"),
    item("Go To Page...", "goto", "Ctrl+G"),
    null,
    item("Find Previous Format Code", "previousFormat", "Ctrl+<"),
    item("Find Next Format Code", "nextFormat", "Ctrl+>"),
  ],
  Insert: [
    item("Tab", "tab"),
    item("Hard Page Break", "hardBreak", "Ctrl+Enter"),
    item("Hard Shad", "hardShad", "Ctrl+\\"),
    item("In-line Image...", "inlineImage"),
    item("Character Select...", "characters", "Ctrl+I"),
  ],
  Format: [
    item("Font...", "font", "Ctrl+T"),
    item("Font for Locked Kbd...", "lockedFont"),
    unavailable("TCC Typeface..."),
    unavailable("Sambhota Keymaps..."),
    null,
    item("Line...", "line"),
    null,
    item("Left", "left"),
    item("Right", "right"),
    item("Centered", "center"),
    item("Full Justify", "justify"),
    null,
    unavailable("Expose Format Codes"),
  ],
  Options: [
    item("Toolbar", "toolbar", "", () => !$("#toolbar").hidden),
    item("Show Page Margins", "marginsVisible", "", () => doc.marginsVisible),
    item("Show Base Lines", "baselines", "", () => doc.baselines),
    item("Cursor Movement Scrolls to Page", "scrollToPage", "", () => editor.scrollToPage),
    item("Wrap to Window", "wrapToWindow", "", () => editor.wrapToWindow),
    null,
    item("Rinchen Pung Shad Conversion", "rinchen", "", () => doc.rinchen.enabled),
    item("Dzog Thik (end Mark) Controls...", "dzog"),
    item("Yi-go Controls...", "yiGo", "Ctrl+Y"),
  ],
  Pecha: [
    item("Pecha Mode", "pecha", "Ctrl+E", () => doc.pecha),
    item(
      "Display Hint Colors for Pecha Page Types",
      "hints",
      "",
      () => doc.hints,
    ),
    item("Display Compact Pecha View", "compact", "Ctrl+D", () => doc.compact),
    null,
    { ...item("Insert Pecha-page Image...", "pageImage"), enabled: () => doc.pecha },
    { ...item("Pecha-page Images...", "managePageImages"), enabled: () => doc.pecha && doc.pageImages.length > 0 },
    null,
    item("Load Layout Template...", "loadTemplate"),
    item("Layout Controls...", "layout", "Ctrl+L"),
    null,
    item("Annotation Controls...", "annotations", "Ctrl+M"),
    item("Placement Controls...", "placement"),
  ],
  Help: [
    item("Compatibility and requested features", "compatibility"),
    unavailable("Help in English..."),
    unavailable("Help in Tibetan..."),
    unavailable("Check for Updates..."),
    item("About ...", "about"),
    null,
    item("Open prayer example", "example"),
  ],
};
function closeMenu(returnFocus = false) {
  if (!menu) return;
  const trigger = menuButton;
  menu.remove();
  menu = null;
  menuButton = null;
  showStatus(statusMessage);
  if (returnFocus) trigger?.focus();
  $("#menubar")
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-expanded", "false"));
}
function openMenu(name, button) {
  const was = button.getAttribute("aria-expanded") === "true";
  closeMenu();
  if (was) return;
  button.setAttribute("aria-expanded", "true");
  menuButton = button;
  menuKeyboard = false;
  menu = document.createElement("div");
  menu.className = "menu";
  menu.setAttribute("role", "menu");
  for (const entry of menus[name]) {
    if (!entry) {
      menu.append(document.createElement("hr"));
      continue;
    }
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("role", "menuitem");
    b.setAttribute("aria-label", entry.label);
    b.disabled = !entry.command || !commandAvailable(entry.command) || entry.enabled?.() === false;
    const check = document.createElement("span");
    check.className = "check";
    check.textContent = entry.check?.() ? "✓" : "";
    const label = document.createElement("span");
    label.textContent = entry.label;
    const shortcut = document.createElement("span");
    shortcut.className = "shortcut";
    shortcut.textContent = entry.shortcut;
    b.append(check, label, shortcut);
    b.onpointerdown = (e) => e.preventDefault();
    b.onclick = () => execute(entry.command);
    let help = menuHelp[entry.command];
    if (!entry.command) help = "This command is not yet implemented in the web rebuild.";
    else if (!documentOpen && !commandsWithoutDocument.has(entry.command)) help = "Open or create a document first.";
    else if (editor.lockedKeyboard && entry.command === 'font') help = 'Use Font for Locked Kbd to change the fixed typing font, or turn off Locked Keyboard.';
    else if (editor.wrapToWindow && ['print','marginsVisible'].includes(entry.command)) help = "Turn off Wrap to Window to use this command.";
    else if (b.disabled) help = ({undo:"There is no document edit to undo.",redo:"There is no undone edit to restore.",revert:"Open or download a full document before using Revert.",pageImage:"Enable Pecha Mode to place a page image.",managePageImages:doc.pecha?"There are no pecha-page images to manage.":"Enable Pecha Mode to manage page images."})[entry.command] || "This command is unavailable in the current document state.";
    b.dataset.help = help;
    b.onmouseenter = () => { if (!menuKeyboard) showStatus(help); };
    b.onfocus = () => { menuKeyboard = true; showStatus(help); };
    b.onmouseleave = () => { showStatus(menu?.contains(document.activeElement) ? document.activeElement.dataset.help || statusMessage : statusMessage); };
    menu.append(b);
  }
  menu.onpointermove = e => {
    menuKeyboard = false;
    const item = e.target.closest('[role="menuitem"]');
    showStatus(item?.dataset.help || statusMessage);
  };
  document.body.append(menu);
  const r = button.getBoundingClientRect();
  menu.style.left =
    Math.max(6, Math.min(r.left, innerWidth - menu.offsetWidth - 6)) + "px";
  const bottom = Math.min(innerHeight - 6, $("#statusbar").getBoundingClientRect().top - 6);
  menu.style.maxHeight = Math.max(40, bottom - r.bottom) + "px";
  menu.style.top = r.bottom + "px";
}
for (const name of [
  "File",
  "Edit",
  "Insert",
  "Format",
  "Options",
  "Pecha",
  "Normal Kbd",
  "Help",
]) {
  const b = document.createElement("button");
  b.textContent = name;
  b.type = "button";
  if (name === "Normal Kbd") {
    b.dataset.command='lockedKeyboard';b.title='Toggle Locked Keyboard (Ctrl+K)';
    b.setAttribute('aria-pressed','false');
    b.onpointerdown=e=>e.preventDefault();b.onclick=()=>execute('lockedKeyboard');
  } else {
    b.setAttribute("aria-haspopup", "menu");
    b.setAttribute("aria-expanded", "false");
    b.onclick = () => openMenu(name, b);
  }
  $("#menubar").append(b);
}
const icons = {
  new: '<path d="M4 2h8l4 4v12H4zM12 2v5h4"/>',
  open: '<path d="M2 5h6l2 2h8l-2 10H2zM2 6V3h6l2 2h6v2"/>',
  save: '<path d="M3 2h12l2 2v14H3zM6 2v5h8V2M6 18v-7h8v7"/>',
  print: '<path d="M5 7V2h10v5M5 15H2V7h16v8h-3M5 12h10v6H5z"/>',
  goto: '<path d="M6 2h11v16H6M2 10h10M8 6l4 4-4 4"/>',
  compact:
    '<rect x="2" y="3" width="16" height="5" rx="1"/><rect x="2" y="12" width="16" height="5" rx="1"/>',
  undo: '<path d="M6 3 2 7l4 4M2 7h10a5 5 0 0 1 0 10h-2"/>',
  redo: '<path d="m14 3 4 4-4 4M18 7h-10a5 5 0 0 0 0 10h2"/>',
  bold: '<path stroke-width="2" d="M5 3h5a3.5 3.5 0 0 1 0 7H5M5 3v14h6a3.5 3.5 0 0 0 0-7H5"/>',
  italic: '<path d="M8 3h8M4 17h8M12 3 8 17"/>',
  underline: '<path d="M5 2v7a5 5 0 0 0 10 0V2M3 18h14"/>',
  left: '<path d="M3 4h14M3 8h9M3 12h14M3 16h9"/>',
  center: '<path d="M3 4h14M6 8h8M3 12h14M6 16h8"/>',
  right: '<path d="M3 4h14M8 8h9M3 12h14M8 16h9"/>',
  justify: '<path d="M3 4h14M3 8h14M3 12h14M3 16h14"/>',
};
function toolButton(command, title) {
  const b = document.createElement("button");
  b.title = title;
  b.dataset.command = command;
  b.setAttribute("aria-label", title);
  b.innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${icons[command]}</svg>`;
  b.onpointerdown = (e) => e.preventDefault();
  b.onclick = () => execute(command);
  $("#toolbar").append(b);
}
for (const [command, title] of [
  ["undo", "Undo (Ctrl+Z)"],
  ["redo", "Redo (Ctrl+Shift+Z)"],
  ["new", "New document (Ctrl+N)"],
  ["open", "Open... (Ctrl+O)"],
])
  toolButton(command, title);
$("#toolbar").insertAdjacentHTML(
  "beforeend",
  '<span class="separator"></span><select id="font-family" aria-label="Font family"></select><input id="font-size" aria-label="Font size" type="number" min="4" max="144" value="12" list="font-sizes"><datalist id="font-sizes"></datalist><span class="font-unit">pt</span><span class="separator"></span>',
);
for (const [command, title] of [
  ["bold", "Bold (Ctrl+B)"],
  ["italic", "Italic"],
  ["underline", "Underline (Ctrl+U)"],
])
  toolButton(command, title);
$("#toolbar").insertAdjacentHTML(
  "beforeend",
  '<span class="separator"></span>',
);
for (const [command, title] of [
  ["left", "Align left"],
  ["center", "Align center"],
  ["right", "Align right"],
  ["justify", "Justify"],
  ["goto", "Go To Page... (Ctrl+G)"],
  ["compact", "Toggle Compact Pecha View (Ctrl+D)"],
])
  toolButton(command, title);
document
  .querySelectorAll(
    ".header-actions [data-command], .workspace-tools [data-command], #closed-document [data-command], #insert-status",
  )
  .forEach((b) => {
    b.onpointerdown = (e) => e.preventDefault();
    b.onclick = () => execute(b.dataset.command);
  });
$("#window-title").onchange = (e) => {
  const name = e.target.value.trim() || "Untitled";
  if (name !== doc.name) {
    checkpoint();
    doc.name = name;
    dirty = true;
  }
  e.target.value = name;
  updateStatus();
};
$("#window-title").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    e.target.blur();
  }
};
$("#revert-document form").onsubmit = (e) => {
  if (e.submitter?.value !== "revert" || !savedCopy) return;
  checkpoint();
  doc = clone(savedCopy);
  editor.typeover = false;
  editor.savedSelection = null;
  editor.render(doc);
  dirty = false;
  updateStatus();
  status("Restored the last opened or downloaded copy.");
};
$("#save-as form").onsubmit = (e) => {
  if (e.submitter?.value === "cancel") return;
  e.preventDefault();
  const name = $("#save-as-name").value.trim();
  if (!name) {
    $("#save-as-name").setCustomValidity("Enter a document name.");
    $("#save-as-name").reportValidity();
    return;
  }
  if (name !== doc.name) {
    checkpoint();
    doc.name = name;
  }
  save();
  $("#save-as").close("save");
};
$("#save-as-name").oninput = (e) => e.target.setCustomValidity("");
$("#save-as").addEventListener("close", () => editor.restore());
$("#font-family").onchange = (e) => {
  const s=editor.selection()||editor.savedSelection;
  if(s?.start!==s?.end)checkpoint();
  const family = e.target.value;
  editor.format({ fontFamily: family.includes(",") ? JSON.stringify(family) : family });
};
$("#text-role").onchange = (e) => {
  if(!e.target.value)return;checkpoint();
  const applied=editor.applyTextStyle(e.target.value);e.target.value='';
  status(applied?'Text style applied. Use Text styles to change it everywhere.':'Select a paragraph on the page first.');
};
let fontSizeBeforeEdit = "12", cancellingFontSize = false;
$("#font-size").onfocus = (e) => { fontSizeBeforeEdit = e.target.value; };
$("#font-size").onkeydown = (e) => {
  if (e.key !== "Escape") return;
  e.preventDefault();
  e.stopPropagation();
  // Restore the draft before leaving the field, so blur cannot commit it.
  cancellingFontSize = true;
  e.target.value = fontSizeBeforeEdit;
  e.target.blur();
  cancellingFontSize = false;
  editor.restore();
  updateStatus();
};
$("#font-size").onchange = (e) => {
  if (cancellingFontSize) return;
  const size = Number(e.target.value);
  if (size >= 4 && size <= 144) {
    const s=editor.selection()||editor.savedSelection;
    if(s?.start!==s?.end)checkpoint();
    editor.format({ fontSize: size + "pt" });
  } else {
    e.target.value = fontSizeBeforeEdit;
    status("Enter a font size from 4 to 144 pt.");
  }
};
// Capture before the editor's custom boundary operation changes the model.
$("#pages").addEventListener("beforeinput", e => {
  if (editor.composition || e.isComposing) return;
  checkpoint();
}, true);
$("#open-file").onchange = $("#rtf-file").onchange = $("#dct-file").onchange = async (e) => {
  const f = e.target.files[0], original = doc, wasOpen = documentOpen;
  if (!f) return;
  if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") { e.target.value = ""; await importPDFFile(f); return; }
  try {
    const isRTF = /\.rtf$/i.test(f.name), isDCT = /\.dct$/i.test(f.name), isPXA = /\.pxa$/i.test(f.name), isPXC = /\.pxc$/i.test(f.name), isPXP = /\.pxp$/i.test(f.name);
    if (isRTF && f.size > 24000000) throw Error("Choose an RTF file smaller than 24 MB.");
    if (isDCT && f.size > 4000000) throw Error("Choose a DCT file smaller than 4 MB.");
    if (/\.pxt$/i.test(f.name) && f.size > 128000) throw Error("Native .pxt template exceeds 128 KB.");
    if(isPXA&&f.size>1000000)throw Error('Choose a native .pxa file smaller than 1 MB.');
    if(isPXC&&f.size>12000000)throw Error('Choose a native .pxc file smaller than 12 MB.');
    if(isPXP&&f.size>12000000)throw Error('Choose a native .pxp file smaller than 12 MB.');
    const text = isRTF || isDCT || isPXA || isPXC || isPXP ? new Uint8Array(await f.arrayBuffer()) : await f.text();
    if (/\.pxt$/i.test(f.name)) {
      if(doc!==original||documentOpen!==wasOpen)throw Error("The document changed; choose the layout again.");
      applyNativeTemplate(text,f.name);e.target.value="";return;
    }
    if(isPXA){
      if(doc!==original||documentOpen!==wasOpen)throw Error('The document changed; choose the annotation file again.');
      const result=readNativeAnnotations(text,documentOpen?doc:newDocument());
      applyAnnotations(result.annotations,f.name,result.warnings);e.target.value='';return;
    }
    let next, contentOnly = false, importWarnings = [];
    if(isPXP){
      if(doc!==original||documentOpen!==wasOpen)throw Error('The document changed; choose the native document again.');
      const result=readNativeDocument(text,f.name);next=result.doc;importWarnings=result.warnings;
    } else if (isRTF || isDCT || isPXC) {
      if (doc !== original || documentOpen !== wasOpen) throw Error("The document changed; choose the import file again.");
      editor.finishComposition(true);
      let options;
      if(isDCT){
        const inspection=inspectDCT(text), selection=editor.selection()||editor.savedSelection;
        options=await dctDialog.choose(f.name,inspection);
        if(!options){if(doc===original&&documentOpen===wasOpen)editor.restore(selection);e.target.value="";return;}
        if(doc!==original||documentOpen!==wasOpen)throw Error("The document changed; choose the DCT file again.");
      }
      const result = isPXC ? readNativeContent(text, documentOpen ? doc : newDocument(), f.name) : isDCT ? importDCT(text, documentOpen ? doc : newDocument(), options, f.name)
        : importRTF(text, documentOpen ? doc : newDocument(), f.name);
      next = result.doc; importWarnings = result.warnings; contentOnly = true;
    } else if (f.name.endsWith(".txt")) {
      next = newDocument();
      next.name = f.name;
      next.html = text
        .split(/\r?\n/)
        .map((line) => {
          const p = document.createElement("p");
          p.textContent = line;
          return p.outerHTML;
        })
        .join("");
    } else {
      const input = JSON.parse(text);
      if ([layoutFormat, annotationFormat].includes(input?.format)) {
        if (doc !== original || documentOpen !== wasOpen) throw Error("The document changed; choose the file again.");
        if (input.format === annotationFormat) applyAnnotations(input, f.name);
        else applyTemplate(input, f.name);
        e.target.value = ""; return;
      }
      if (input?.format === contentFormat) {
        if (doc !== original || documentOpen !== wasOpen) throw Error("The document changed; choose the content file again.");
        editor.finishComposition(true);
        next = applyContentFile(documentOpen ? doc : newDocument(), input);
        contentOnly = true;
      } else next = loadDocument(input);
    }
    if(isPXP||isPXC)await verifyNativeImagePixels(next);
    if ((contentOnly || isPXP) && (doc !== original || documentOpen !== wasOpen)) throw Error("The document changed; choose the import file again.");
    if (!(await confirmReplacement(contentOnly ? "content" : "document"))) {
      e.target.value = "";
      return;
    }
    if ((contentOnly || isPXP) && (doc !== original || documentOpen !== wasOpen)) throw Error("The document changed; choose the import file again.");
    const keepWrap = contentOnly && documentOpen && editor.wrapToWindow;
    undo = [];
    redo = [];
    doc = next;
    documentOpen = true;
    recovery.clearOwned();
    savedCopy = clone(doc);
    editor.typeover = false;
    editor.savedSelection = null;
    editor.wrapToWindow = keepWrap;
    editor.render(doc);
    dirty = contentOnly || isPXP;
    updateStatus();
    status(isPXP ? 'Imported native document '+f.name+'. '+importWarnings.join(' ') : isRTF || isDCT || isPXC ? "Imported body from " + f.name + " with the current layout. Save a full document to keep both. " + importWarnings.join(" ") : contentOnly ? "Opened content with the current layout. Save a full document to keep both." : "Opened " + f.name);
  } catch (err) {
    status(err.message);
  }
  e.target.value = "";
};
async function importPDFFile(file) {
  const original = doc, wasOpen = documentOpen;
  editor.finishComposition(true);
  const originalHTML = doc.html;
  try {
    const next = await pdfImport.choose(file);
    if (!next) return;
    if (doc !== original || doc.html !== originalHTML || documentOpen !== wasOpen) throw Error('The document changed. Choose the PDF again.');
    if (!(await confirmReplacement())) return;
    if (doc !== original || doc.html !== originalHTML || documentOpen !== wasOpen) throw Error('The document changed. Choose the PDF again.');
    recovery.clearOwned();
    undo = []; redo = []; savedCopy = null; doc = next; documentOpen = true;
    editor.typeover = false; editor.wrapToWindow = false; editor.savedSelection = null;
    editor.render(doc); dirty = true; updateStatus();
    status('Opened ' + file.name + '. Check the text and save a copy.');
  } catch (error) { status(error.message); }
}
$('#pdf-file').onchange = e => {
  const file = e.target.files[0]; e.target.value = '';
  if (file) { $('#pdf-chooser').close(); importPDFFile(file); }
};
$('#pdf-choose-button').onclick = () => $('#pdf-file').click();
// File drops use the same import, outside the editable text's native drop path.
for (const type of ['dragover','drop']) document.addEventListener(type, e => {
  if (!e.dataTransfer?.types.includes('Files')) return;
  const file = e.dataTransfer.files[0];
  // Leave image/native-file drops to their existing handlers.
  if (type === 'drop' && !(/\.pdf$/i.test(file?.name || '') || file?.type === 'application/pdf')) return;
  e.preventDefault(); e.stopPropagation();
  if (type === 'drop' && !document.querySelector('dialog[open]')) {
    if (file) importPDFFile(file);
  }
}, true);
window.addEventListener("beforeprint", () => {
  editor.finishComposition(true);
  refreshFontLayout(true);
  if (documentOpen) printOptions.prepare();
  else $("#print-pages").replaceChildren();
});
$("#page-image-file").onchange = async e => {
  const file = e.target.files[0], original = doc, originalHtml = doc.html;
  e.target.value = "";
  if (!file) return;
  try {
    const asset = await importImage(file);
    if (doc !== original || doc.html !== originalHtml || !documentOpen) { status("The document changed; choose the image again."); return; }
    const page=Math.min(imageTargetPage,editor.editors().length), target=editor.editors()[page-1];
    const warning=imageSizeWarning(asset,'page',parseFloat(getComputedStyle(target).width),0,doc.height*96);
    if(warning && !confirm(warning)){editor.restore();return;}
    pageImages.open(null, asset, page);
  } catch (error) { status(error.message || "Could not decode the image."); }
};
async function chooseInlineImage(file, selection, isCurrent = () => true) {
  if (!file || !documentOpen || !isCurrent()) return;
  const original=doc, originalHtml=doc.html;
  try {
    const asset=await importImage(file);
    if (!isCurrent()) return;
    if (doc!==original || doc.html!==originalHtml || !documentOpen) { status("The document changed; choose the image again."); return; }
    const target=editor.selectionEditor(selection), style=getComputedStyle(target);
    const warning=imageSizeWarning(asset,'inline',parseFloat(style.width),parseFloat(style.lineHeight),0);
    if(warning && !confirm(warning)){editor.restore(selection);return;}
    if (isCurrent()) inlineImages.open(null,asset,selection);
  } catch(error) { if (isCurrent()) status(error.message || "Could not decode the inline image."); }
}
$("#inline-image-file").onchange=e=>{const file=e.target.files[0];e.target.value="";chooseInlineImage(file,inlineSelection);};
$("#pages").addEventListener("paste",e=>{
  const file=[...(e.clipboardData?.files||[])].find(f=>["image/png","image/jpeg","image/gif","image/bmp","image/x-ms-bmp"].includes(f.type));
  if(!file)return;
  e.preventDefault();e.stopImmediatePropagation();chooseInlineImage(file,editor.selection()||editor.savedSelection);
},true);
for (const type of ["contextmenu", "dblclick"]) $("#pages").addEventListener(type,e=>{
  const atom=e.target.closest("[data-inline-image]");if(!atom)return;
  e.preventDefault();inlineImages.open(atom.dataset.inlineImage);
});
for (const type of ["contextmenu", "dblclick", "keydown"]) $("#pages").addEventListener(type, e => {
  const image = e.target.closest(".page-image");
  if (!image || (type === "keydown" && !["Enter", " "].includes(e.key))) return;
  e.preventDefault();
  pageImages.open(image.dataset.imageId);
});
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".menu") && !e.target.closest("#menubar")) closeMenu();
});
document.addEventListener("keydown", (e) => {
  // AltGraph belongs to text entry even when the browser also reports Control.
  // Let its input event proceed without running document commands.
  if (editor.composing || e.isComposing || e.keyCode === 229 || e.getModifierState("AltGraph")) return;
  if (e.key === "Escape") {
    if (menu) { e.preventDefault(); closeMenu(true); }
    return;
  }
  if (menu && e.key === "Tab") { closeMenu(true); return; }
  if (menu && ["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
    e.preventDefault();
    const choices = [...menu.querySelectorAll("button:not(:disabled)")],
      i = choices.indexOf(document.activeElement);
    choices[
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? choices.length - 1
          : i < 0 ? (e.key === "ArrowDown" ? 0 : choices.length - 1)
          : (i + (e.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length
    ]?.focus();
    return;
  }
  if (document.querySelector("dialog[open]"))
    return;
  const cmd = e.ctrlKey || e.metaKey;
  if (cmd && e.key.toLowerCase() === "s" && !e.altKey) {
    e.preventDefault();
    execute("save");
    return;
  }
  if (e.target.matches("input, select, textarea")) return;
  if (e.key === "Insert" && !cmd && !e.shiftKey && !e.altKey && !e.repeat && e.target.closest(".page-editor")) {
    e.preventDefault(); execute("typeover"); return;
  }
  if (cmd && !e.altKey && ["<", ">", ",", "."].includes(e.key)) {
    e.preventDefault(); execute(["<", ","].includes(e.key) ? "previousFormat" : "nextFormat"); return;
  }
  if (cmd && e.key.toLowerCase() === "z") {
    e.preventDefault();
    history(e.shiftKey ? "redo" : "undo");
    return;
  }
  if (cmd && e.key === "\\" && !e.altKey && !e.shiftKey) {
    e.preventDefault(); execute("hardShad"); return;
  }
  if (cmd && e.key === "Enter") {
    e.preventDefault();
    execute("hardBreak");
    return;
  }
  if (cmd && ["b", "u"].includes(e.key.toLowerCase())) {
    e.preventDefault();
    style({ b: "bold", u: "underline" }[e.key.toLowerCase()]);
    return;
  }
  const keys = {
    k: "lockedKeyboard",
    i: "characters",
    n: "new",
    o: "open",
    s: "save",
    p: "print",
    t: "font",
    l: "layout",
    m: "annotations",
    y: "yiGo",
    e: "pecha",
    d: "compact",
    g: "goto",
    a: "selectAll",
  };
  if (cmd && keys[e.key.toLowerCase()] && !e.altKey) {
    e.preventDefault();
    execute(keys[e.key.toLowerCase()]);
  }
  if (e.key === "Tab" && e.target.closest(".page-editor")) {
    e.preventDefault();
    execute("tab");
  }
});
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
$("#auto-save-enabled").onchange = e => { $("#auto-save-minutes").disabled = !e.target.checked; };
$("#auto-save form").onsubmit = e => {
  if (e.submitter?.value === "cancel") return;
  e.preventDefault();
  try {
    recovery.configure({ enabled: $("#auto-save-enabled").checked, minutes: Number($("#auto-save-minutes").value) });
    $("#auto-save").close();
  } catch (error) { $("#auto-save-error").textContent = error.message; }
};
$("#auto-save").addEventListener("close", () => editor.restore());
let recoveryCopies = [];
function refreshRecovery() {
  try {
    recoveryCopies = recovery.list();
    $("#recovery-copies").replaceChildren(...recoveryCopies.map(copy => new Option(
      `${copy.doc.name || "Untitled"} — ${new Date(copy.savedAt).toLocaleString()}`, copy.key,
    )));
    $("#recovery-error").textContent = recoveryCopies.length ? "" : "No browser recovery copies are available.";
  } catch {
    recoveryCopies = [];
    $("#recovery-copies").replaceChildren();
    $("#recovery-error").textContent = "Browser recovery storage is unavailable.";
  }
  $("#recovery-delete").disabled = $("#recovery-restore").disabled = !recoveryCopies.length;
}
function openRecovery() { refreshRecovery(); $("#recover-auto-save").showModal(); }
$("#recovery-later").onclick = () => $("#recover-auto-save").close();
$("#recovery-delete").onclick = () => {
  try { recovery.remove($("#recovery-copies").value); refreshRecovery(); }
  catch { $("#recovery-error").textContent = "This recovery copy could not be deleted."; }
};
$("#recovery-restore").onclick = async () => {
  const copy = recoveryCopies.find(c => c.key === $("#recovery-copies").value);
  if (!copy) return;
  let restored, original;
  try {
    restored = loadDocument(copy.doc);
    original = copy.savedCopy ? loadDocument(copy.savedCopy) : null;
  } catch {
    $("#recovery-error").textContent = "This recovery copy is invalid. Your current document has not changed.";
    return;
  }
  $("#recover-auto-save").close();
  if (!(await confirmReplacement())) { openRecovery(); return; }
  if (copy.key !== recovery.key) recovery.clearOwned();
  recovery.fork();
  doc = restored;
  documentOpen = true;
  savedCopy = original;
  dirty = true;
  undo = []; redo = [];
  editor.typeover = false;
  editor.savedSelection = null;
  editor.render(doc);
  updateStatus();
  status("Recovery restored. Download a copy to keep your work.");
};
setInterval(() => recovery.flush(), 1000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") recovery.flush(true); });
window.addEventListener("pagehide", () => recovery.flush(true));
editor.render(doc);
updateStatus();
status("Ready");
$("#recovery-status").textContent = recovery.preferences.enabled ? `Auto Save every ${recovery.preferences.minutes} min` : "Auto Save off";
if (startup.has('upload')) {
  // Remove the one-use token before any navigation or reload can reuse it.
  window.history.replaceState(null, '', location.pathname);
  (async () => {
    let file;
    try { file = await takePDF(startup.get('upload')); } catch { /* Picker remains available. */ }
    if (file) await importPDFFile(file);
    else {
      $('#pdf-chooser-note').textContent = startup.get('upload')
        ? 'Choose your PDF again. The browser copy is no longer available.'
        : 'Choose a PDF to open as editable pecha pages.';
      $('#pdf-chooser').showModal();
    }
  })();
} else if (!startup.has('sample') && !startup.has('demo')) {
  try { if (recovery.list().length) openRecovery(); } catch { /* Ordinary editing still works. */ }
}
// Font metrics affect all pagination, even without automatic decorations.
// Wait for edits/dialogs to settle instead of replacing their active host.
let fontLayoutPending = false, fontLayoutTimer;
function refreshFontLayout(forPrint = false) {
  if (!fontLayoutPending) return;
  if (!documentOpen) { fontLayoutPending = false; return; }
  if (editor.composing || editor.composition || editor.rendering ||
      (!forPrint && (document.querySelector('dialog[open]') ||
        document.activeElement.matches('input, select, textarea') || matchMedia('print').matches))) return;
  fontLayoutPending = false;
  // Continuous CSS layout already follows new font metrics; retain its host.
  if (editor.wrapToWindow && !doc.rinchen.enabled) return;
  const selection = editor.selection() || editor.savedSelection;
  const restore = editor.root.contains(document.activeElement);
  const workspace = $('#workspace'), top = workspace.scrollTop, left = workspace.scrollLeft;
  doc.html = editor.collect();
  editor.savedSelection = selection;
  if (forPrint) $('#app').classList.add('measure-print-layout');
  try { editor.render(doc, restore ? selection : null); }
  finally { if (forPrint) $('#app').classList.remove('measure-print-layout'); }
  workspace.scrollTo({ top, left, behavior: 'instant' });
  updateStatus();
}
function scheduleFontLayout() {
  if (!fontLayoutPending) return;
  clearTimeout(fontLayoutTimer);
  fontLayoutTimer = setTimeout(() => refreshFontLayout(), 0);
}
document.fonts.addEventListener('loadingdone', () => {
  fontLayoutPending = true;
  scheduleFontLayout();
});
document.addEventListener('focusout', scheduleFontLayout);
document.addEventListener('close', scheduleFontLayout, true);
document.addEventListener('compositionend', scheduleFontLayout);
window.addEventListener('afterprint', scheduleFontLayout);

window.addEventListener('resize', () => {
  if(documentOpen && doc.rinchen.enabled && editor.wrapToWindow){fontLayoutPending=true;scheduleFontLayout();}
});
