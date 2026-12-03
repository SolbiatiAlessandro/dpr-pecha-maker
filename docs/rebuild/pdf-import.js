import {checkPDF} from './pdf-handoff.js';
import {tibetanDocument} from './tibetan-document.js';

export class PDFImport {
  constructor() {
    this.el = document.createElement('dialog');
    this.el.className = 'small-dialog pdf-dialog'; this.el.id = 'pdf-import';
    this.el.setAttribute('aria-labelledby', 'pdf-import-title');
    this.el.innerHTML = `<h2 id="pdf-import-title">Open a PDF</h2>
      <p id="pdf-filename"></p>
      <p id="pdf-progress" role="status" aria-live="polite"></p>
      <progress aria-label="Reading PDF"></progress>
      <div id="pdf-review" hidden>
        <label class="row"><input type="checkbox" id="pdf-keep-other">Include non-Tibetan text</label>
        <p id="pdf-review-note"></p>
        <pre id="pdf-excerpt"></pre>
      </div>
      <div class="confirm-actions"><button type="button" id="pdf-cancel">Cancel</button>
        <button type="button" id="pdf-open" class="primary" disabled>Open in editor</button></div>`;
    document.body.append(this.el);
    this.q = s => this.el.querySelector(s);
  }
  async choose(file) {
    if (this.el.open) return null;
    checkPDF(file);
    const controller = new AbortController(), {signal} = controller;
    let result = null, parsed = null;
    const finished = new Promise(resolve => {
      this.el.onclose = () => { controller.abort(); resolve(result); };
    });
    this.q('#pdf-filename').textContent = file.name;
    this.q('#pdf-progress').textContent = 'Reading your PDF…';
    this.q('progress').hidden = false; this.q('progress').removeAttribute('value');
    this.q('#pdf-review').hidden = true; this.q('#pdf-open').disabled = true;
    this.q('#pdf-keep-other').checked = false;
    this.q('#pdf-cancel').onclick = () => this.el.close();
    const compose = () => PdfRead.compose(parsed.pages, this.q('#pdf-keep-other').checked);
    const review = () => {
      const text = compose();
      this.q('#pdf-excerpt').textContent = [text.title, text.body].filter(Boolean).join('\n\n').slice(0, 1400);
      this.q('#pdf-open').disabled = !text.body && !text.title;
      this.q('#pdf-review-note').textContent = parsed.ocr || parsed.repaired
        ? 'Some text was read from page images. Please check the spelling after opening.'
        : 'The text will open as editable pecha pages. Check the layout before printing.';
      if (!text.body && !text.title) this.q('#pdf-review-note').textContent = 'No Tibetan text was found. Try including non-Tibetan text, or choose another PDF.';
    };
    this.q('#pdf-keep-other').onchange = review;
    this.q('#pdf-open').onclick = () => {
      const {title, body} = compose();
      result = tibetanDocument({title, body, name:file.name.replace(/\.pdf$/i, '')});
      this.el.close();
    };
    this.el.showModal();
    // A modal keeps the document stable while extraction/OCR runs. Closing cancels
    // the reader and cannot commit a late result over work in another document.
    (async () => {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        signal.throwIfAborted();
        parsed = await PdfRead.read(bytes, LEGACY_TABLE, (page, total, stage, part) => {
          if (signal.aborted) return;
          this.q('#pdf-progress').textContent = stage === 'load' ? 'Loading Tibetan text recognition…'
            : `${stage === 'text' ? 'Reading text' : 'Recognizing Tibetan text'} · page ${page} of ${total}`;
          this.q('progress').value = part;
        }, {assetBase:new URL('../vendor/', import.meta.url).href, signal});
        signal.throwIfAborted();
        this.q('#pdf-progress').textContent = `Read ${parsed.pageCount} PDF page${parsed.pageCount === 1 ? '' : 's'}.`;
        this.q('progress').hidden = true; this.q('#pdf-review').hidden = false;
        review();
      } catch (error) {
        if (signal.aborted) return;
        this.q('progress').hidden = true;
        this.q('#pdf-progress').textContent = error.name === 'PasswordException'
          ? 'This PDF needs a password. Save an unlocked copy and choose it here.'
          : 'Could not read this PDF. ' + (error.message || 'Try another file.');
      }
    })();
    return finished;
  }
}
