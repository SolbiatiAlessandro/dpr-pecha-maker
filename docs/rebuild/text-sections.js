// Web volume boundaries are structural content, separate from native format
// codes. Cached page starts are recomputed by each physical pagination pass.
export const anchorPattern = /^[A-Za-z0-9_-]{1,80}$/;
const layouts = new WeakMap();
export const anchoredVolume = d => !!d.volume?.sections.some(s => s.anchor);
export const activeSections = d => layouts.get(d) || d.volume?.sections || [];
export function beginSectionLayout(d) { if (anchoredVolume(d)) layouts.set(d, []); }
export function activateSection(d, id, page) {
  const section = d.volume.sections.find(s => s.anchor === id);
  if (!section) return;
  section.start = page;
  layouts.get(d)?.push(section);
}
export function endSectionLayout(d) { layouts.delete(d); }

export function validateSectionAnchors(d) {
  const host = document.createElement('div'); host.innerHTML = d.html;
  const markers = [...host.querySelectorAll('[data-section-start]')];
  if (markers.some(p => p.parentElement!==host || p.tagName!=='P' || !p.dataset.hardBreak || p.childNodes.length)) throw Error('A text boundary must be separate from its text.');
  const ids = markers.map(p => p.dataset.sectionStart);
  const expected = (d.volume?.sections || []).filter(s => s.anchor).map(s => s.anchor);
  if (ids.length !== expected.length || ids.some((id, i) => id !== expected[i]))
    throw Error('Text boundaries do not match the volume entries. Open a complete web copy.');
}

// Editing can remove a boundary along with a selected range. Drop its entry,
// rather than applying an obsolete page number to unrelated text. Pasted
// unknown/duplicate IDs never create or move another volume entry.
export function reconcileSectionAnchors(d, source) {
  const byId = new Map((d.volume?.sections || []).filter(s => s.anchor).map(s => [s.anchor, s]));
  if (!byId.size) return 0;
  const sections = [];
  for (const p of source.querySelectorAll('[data-section-start]')) {
    const section = byId.get(p.dataset.sectionStart);
    if (!section) { delete p.dataset.sectionStart; continue; }
    sections.push(section); byId.delete(section.anchor);
  }
  d.volume.sections = sections;
  d.html = source.innerHTML;
  return byId.size;
}

// RTF/native files and pasted content retain ordinary page breaks, not web
// section identities. A leading boundary or one after an explicit page break
// must not introduce an extra blank page. Consecutive boundaries retain an
// intentionally empty text between them.
export function materializeSectionBreaks(host) {
  let previous = null;
  for (const p of [...host.children]) {
    const boundary = !!p.dataset.sectionStart;
    if (boundary) {
      // Foreign clipboard HTML can put text inside a marker. Preserve it as
      // ordinary content instead of treating it as our empty structural node.
      if (p.childNodes.length) {
        delete p.dataset.sectionStart;delete p.dataset.hardBreak;
        previous={hard:false,boundary:false};continue;
      }
      if (!previous || (previous.hard && !previous.boundary)) p.remove();
      else delete p.dataset.sectionStart;
    }
    previous = {hard:!!p.dataset.hardBreak, boundary};
  }
  for(const nested of host.querySelectorAll('[data-section-start]'))delete nested.dataset.sectionStart;
  return host;
}

// Capture exactly what starts on each chosen page, including a continuation
// of a long paragraph. Only a new text boundary splits that logical paragraph;
// other automatic fragments rejoin as before.
export function captureSectionStarts(editors, oldSections, sections) {
  const host = document.createElement('div');
  for (const [index, editor] of editors.entries()) {
    const section = sections.find(s => s.start === index + 1);
    const oldBoundary = oldSections.some(s => s.anchor && s.start === index + 1);
    if (section || (oldBoundary && index)) {
      if (host.lastElementChild?.dataset.hardBreak && !host.lastElementChild.dataset.sectionStart) host.lastElementChild.remove();
      const marker = document.createElement('p'); marker.dataset.hardBreak = 'true';
      if (section) marker.dataset.sectionStart = section.anchor;
      host.append(marker);
    }
    let first = true;
    for (const child of editor.children) {
      if (child.dataset.sectionStart) continue;
      const p = child.cloneNode(true);
      if (p.dataset.continuation && host.lastElementChild && !host.lastElementChild.dataset.hardBreak && !(first && section))
        host.lastElementChild.append(...p.childNodes);
      else { delete p.dataset.continuation; host.append(p); }
      first = false;
    }
  }
  return host.innerHTML;
}

// Box-attached images do not reserve text width. With unchanged opening counts
// and no parity-dependent yi-go, a text keeps its rendered page span when moved.
// Text-column attachments and active yi-go need a different reflow-aware model.
export function imageReorderError(d) {
  if (!d.pageImages?.length) return '';
  if (d.pageImages.some(p=>[2,4].includes(p.slot))) return 'Reading-order changes with fixed-page images attached to the text column are not supported yet.';
  if (d.yiGo?.enabled && (d.yiGo.mode==='image' ? d.yiGo.image : d.yiGo.html)) return 'Turn off yi-go before moving texts with fixed-page images; yi-go can change page lengths after a move.';
  return '';
}

// Reorder complete logical chunks, not their rendered page fragments. Keep any
// unsectioned preface in place and preserve every paragraph/atom within a text.
export function reorderSections(d, order, pageCount = null) {
  if (!anchoredVolume(d) || !Array.isArray(order) || order.length!==d.volume.sections.length ||
      new Set(order).size!==order.length || order.some(id=>!d.volume.sections.some(s=>s.anchor===id)))
    throw Error('Save content boundaries for every text before changing reading order.');
  validateSectionAnchors(d);
  const imageError=imageReorderError(d);if(imageError)throw Error(imageError);
  let movedImages=null, imageStarts=null;
  if(d.pageImages?.length){
    if(!Number.isInteger(pageCount)||pageCount<1||pageCount>9999)throw Error('Current rendered pages are needed to move fixed-page images.');
    const spans=new Map(),sections=d.volume.sections;
    sections.forEach((section,i)=>{
      const end=sections[i+1]?.start||pageCount+1;
      if(!Number.isInteger(section.start)||section.start<1||section.start>=end||end>pageCount+1)throw Error('Text page ranges are not ready for image moves.');
      spans.set(section.anchor,end-section.start);
    });
    imageStarts=new Map();let next=sections[0].start;
    for(const id of order){imageStarts.set(id,next);next+=spans.get(id);}
    movedImages=d.pageImages.map(image=>{
      // Unsectioned preface and future assignments have no text to follow.
      const owner=sections.findLast(s=>s.start<=image.page);
      if(!owner||image.page>pageCount)return {...image};
      return {...image,page:imageStarts.get(owner.anchor)+image.page-owner.start};
    });
  }
  const host=document.createElement('div');host.innerHTML=d.html;
  const preface=[],chunks=new Map();let chunk=preface;
  for(const p of [...host.children]){
    if(p.dataset.sectionStart){chunk=[];chunks.set(p.dataset.sectionStart,chunk);}
    chunk.push(p);
  }
  host.replaceChildren(...preface,...order.flatMap(id=>chunks.get(id)));
  // These increasing values are only a valid provisional cache. The physical
  // layout pass replaces them before labels, saves or printing are presented.
  const starts=d.volume.sections.map(s=>s.start);
  return {html:host.innerHTML,sections:order.map((id,i)=>({...d.volume.sections.find(s=>s.anchor===id),start:imageStarts?.get(id)??starts[i]})),...(movedImages?{pageImages:movedImages}:{})};
}
