import {setupAnnotationClipboard} from './annotation-clipboard.js';
import { clone } from './document.js';
import {nativeClipboardHTML} from './native-glyphs.js';
import { normalizeYiGo, yiGoHTML } from './yi-go.js';
import { defaultInlineImage } from './inline-images.js';
import { importImage, normalizePageImages, sameImageAsset } from './page-images.js';
export class YiGoDialog {
  constructor(getDoc, applyDoc, checkpoint, editor) {
    Object.assign(this, { getDoc, applyDoc, checkpoint, editor });
    this.generation = 0;
    this.el = document.createElement('dialog');this.el.id = 'yi-go-dialog';
    this.el.setAttribute('aria-labelledby', 'yi-go-title');
    this.el.innerHTML = `<form method="dialog"><h2 id="yi-go-title">Yi-go Controls</h2>
      <label class="row"><input name="enabled" type="checkbox">Enable Auto Yi-go</label>
      <div class="row"><label><input name="mode" type="radio" value="text">Use Text for Yi-go</label><label><input name="mode" type="radio" value="image">Use Image for Yi-go</label></div>
      <fieldset id="yi-go-text-panel"><legend>Text yi-go</legend><p>Paste one line of formatted text from the document. Delete and Backspace edit it. Its size follows the first character on each page.</p>
      <div class="annotation-entry" contenteditable="true" role="textbox" aria-label="Yi-go text" aria-multiline="false" spellcheck="false"></div>
      <label class="row"><input name="ignoreColor" type="checkbox">Ignore Color · use the line color</label></fieldset>
      <fieldset id="yi-go-image-panel" hidden><legend>Image yi-go</legend><button type="button" id="yi-go-thumbnail" aria-label="Adjust yi-go image"><img alt="Yi-go preview"></button><button type="button" id="yi-go-choose">Choose image…</button><p>PNG, JPEG, single-image GIF or uncompressed BMP. Click the image to adjust its size and position.</p></fieldset>
      <input id="yi-go-file" type="file" accept="image/png,image/jpeg,image/gif,image/bmp,.png,.jpg,.jpeg,.jpe,.jif,.gif,.bmp" hidden>
      <fieldset><legend>Pecha pages</legend>
      <label class="row"><input name="fancy" type="checkbox">Enable starting on the first Fancy Page</label>
      <label class="row"><input name="title" type="checkbox">Enable starting on the second Title Page</label></fieldset>
      <p>Prefixes appear on pages that start with Tibetan text. In ordinary mode, they start after the first page.</p>
      <p role="alert" id="yi-go-error"></p><div class="confirm-actions"><button value="cancel" formnovalidate>Cancel</button><button type="button" id="yi-go-apply">Apply</button><button value="ok" class="primary">OK</button></div></form>`;
    document.body.append(this.el);this.form = this.el.querySelector('form');this.entry = this.el.querySelector('.annotation-entry');
    setupAnnotationClipboard(this.entry,yiGoHTML,10000);
    this.entry.addEventListener('beforeinput', e => { if (!e.inputType.startsWith('delete') && !['historyUndo','historyRedo'].includes(e.inputType)) e.preventDefault(); });
    this.entry.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
    this.entry.addEventListener('drop', e => e.preventDefault());
    this.entry.addEventListener('paste', e => {
      e.preventDefault();let html = nativeClipboardHTML(e.clipboardData);
      if (!html) { const span = document.createElement('span');span.textContent = e.clipboardData.getData('text/plain');html = span.outerHTML; }
      document.execCommand('insertHTML', false, yiGoHTML(html));
    });
    this.form.onsubmit = e => { e.preventDefault();if (e.submitter?.value === 'cancel' || this.apply()) this.close(); };
    this.el.querySelector('#yi-go-apply').onclick = () => this.apply();
    this.el.addEventListener('cancel', e => { e.preventDefault();this.close(); });
    this.file = this.el.querySelector('#yi-go-file');
    for (const radio of this.el.querySelectorAll('[name="mode"]')) radio.onchange = () => {
      this.generation++; // A newer mode choice supersedes an unfinished import.
      if (this.form.elements.mode.value === 'image' && !this.draft.image) this.choose();
      this.updateMode();
    };
    this.el.querySelector('#yi-go-choose').onclick = () => this.choose();
    this.el.querySelector('#yi-go-thumbnail').onclick = () => this.adjustImage();
    this.file.addEventListener('cancel', e => { e.stopPropagation(); if (!this.draft.image) this.form.elements.mode.value = 'text';this.updateMode(); });
    this.file.onchange = async () => {
      const file = this.file.files[0], generation = ++this.generation;this.file.value = '';
      if (!file) return;
      try {
        const imported = await importImage(file);
        if (generation !== this.generation || !this.el.open) return;
        const asset = this.assets.find(a => sameImageAsset(a,imported)) || imported;
        if (!this.assets.some(a => a.id === asset.id)) this.assets.push(asset);
        // Choosing a replacement is a draft until the enclosing dialog applies.
        this.draft.image = defaultInlineImage(asset);
        this.form.elements.mode.value = 'image';this.updateMode();this.adjustImage();
      } catch (error) {
        if (generation !== this.generation || !this.el.open) return;
        this.el.querySelector('#yi-go-error').textContent = error.message;
        if (!this.draft.image) this.form.elements.mode.value = 'text';this.updateMode();
      }
    };
    this.adjust = document.createElement('dialog');this.adjust.id = 'yi-go-image-dialog';this.adjust.className = 'small-dialog';this.adjust.setAttribute('aria-labelledby','yi-go-image-title');
    this.adjust.innerHTML = `<form method="dialog"><h2 id="yi-go-image-title">Yi-go Image Adjustments</h2><img id="yi-go-image-preview" alt="Image preview">
      <label class="field">Vertical adjustment up from baseline (inches)<input name="above" type="number" min="-30" max="30" step="0.01" required></label>
      <label class="row"><input name="addTibetan" type="checkbox">Add Tibetan Font Adjustment</label>
      <label class="field">Blank space on each side (inches)<input name="space" type="number" min="0" max="3" step="0.01" required></label>
      <label class="field">Scaling factor (%)<input name="scale" type="number" min="10" max="200" step="1" required></label>
      <label class="row"><input name="ignoreDpi" type="checkbox">Ignore image DPI</label>
      <p id="yi-go-image-info"></p><p role="alert" id="yi-go-image-error"></p><div class="confirm-actions"><button value="cancel" formnovalidate>Cancel</button><button value="ok" class="primary">OK</button></div></form>`;
    document.body.append(this.adjust);this.imageForm = this.adjust.querySelector('form');
    this.imageForm.onsubmit = e => { e.preventDefault();if (e.submitter?.value === 'cancel' || this.captureImage()) this.adjust.close(); };
    this.adjust.addEventListener('cancel', e => { e.preventDefault();e.stopPropagation();this.adjust.close(); });
  }
  choose() { this.el.querySelector('#yi-go-error').textContent = '';this.file.click(); }
  updateMode() {
    const image = this.form.elements.mode.value === 'image';
    this.el.querySelector('#yi-go-text-panel').hidden = image;
    this.el.querySelector('#yi-go-image-panel').hidden = !image;
    const asset = this.assets.find(a => a.id === this.draft.image?.asset), button = this.el.querySelector('#yi-go-thumbnail');
    button.hidden = !asset;
    if (asset) button.querySelector('img').src = asset.data;
  }
  adjustImage() {
    const p = this.draft.image, asset = this.assets.find(a => a.id === p?.asset);if (!asset) return;
    for (const key of ['above','space','scale']) this.imageForm.elements[key].value = p[key];
    for (const key of ['addTibetan','ignoreDpi']) this.imageForm.elements[key].checked = p[key];
    this.adjust.querySelector('#yi-go-image-preview').src = asset.data;
    this.adjust.querySelector('#yi-go-image-info').textContent = `${asset.width} × ${asset.height} pixels · ${Math.round(asset.dpiX)} × ${Math.round(asset.dpiY)} DPI`;
    this.adjust.querySelector('#yi-go-image-error').textContent = '';this.adjust.showModal();
  }
  captureImage() {
    if (!this.imageForm.reportValidity()) return false;
    try {
      const image = { ...this.draft.image };
      for (const key of ['above','space','scale']) image[key] = Number(this.imageForm.elements[key].value);
      for (const key of ['addTibetan','ignoreDpi']) image[key] = this.imageForm.elements[key].checked;
      this.draft.image = normalizeYiGo({ ...this.draft, mode:'image', image }).image;
      return true;
    } catch (error) { this.adjust.querySelector('#yi-go-image-error').textContent = error.message;return false; }
  }
  open() {
    this.generation++;
    this.selection = this.editor.selection() || this.editor.savedSelection;
    const doc = this.getDoc(), d = this.draft = clone(doc.yiGo);this.assets = clone(doc.imageAssets);
    for (const key of ['enabled','fancy','title','ignoreColor']) this.form.elements[key].checked = d[key];
    this.form.elements.mode.value = d.mode;this.updateMode();
    this.entry.innerHTML = d.html;this.el.querySelector('#yi-go-error').textContent = '';this.el.showModal();
  }
  close() { this.generation++;this.el.close();this.editor.restore(this.selection); }
  apply() {
    try {
      const value = { ...this.draft, html: this.entry.innerHTML, mode:this.form.elements.mode.value };
      for (const key of ['enabled','fancy','title','ignoreColor']) value[key] = this.form.elements[key].checked;
      const yiGo = normalizeYiGo(value), d = this.getDoc(), next = { ...clone(d), yiGo, imageAssets:this.assets };
      Object.assign(next, normalizePageImages(next));
      if (JSON.stringify(yiGo) !== JSON.stringify(d.yiGo)) {
        this.editor.savedSelection = this.selection;this.checkpoint();this.applyDoc(next);
      }
      this.draft = clone(yiGo);this.assets = clone(next.imageAssets);
      return true;
    } catch (e) { this.el.querySelector('#yi-go-error').textContent = e.message;return false; }
  }
}
