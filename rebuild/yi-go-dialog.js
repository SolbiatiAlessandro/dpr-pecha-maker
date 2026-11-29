import { clone } from './document.js';
import { normalizeYiGo, yiGoHTML } from './yi-go.js';
export class YiGoDialog {
  constructor(getDoc, applyDoc, checkpoint, editor) {
    Object.assign(this, { getDoc, applyDoc, checkpoint, editor });
    this.el = document.createElement('dialog');this.el.id = 'yi-go-dialog';
    this.el.setAttribute('aria-labelledby', 'yi-go-title');
    this.el.innerHTML = `<form method="dialog"><h2 id="yi-go-title">Yi-go Controls</h2>
      <label class="row"><input name="enabled" type="checkbox">Enable Auto Yi-go</label>
      <fieldset><legend>Text yi-go</legend><p>Paste one line of formatted text from the document. Delete and Backspace edit it. Its size follows the first character on each page.</p>
      <div class="annotation-entry" contenteditable="true" role="textbox" aria-label="Yi-go text" aria-multiline="false" spellcheck="false"></div>
      <label class="row"><input name="ignoreColor" type="checkbox">Ignore Color · use the line color</label></fieldset>
      <fieldset><legend>Pecha pages</legend>
      <label class="row"><input name="fancy" type="checkbox">Enable starting on the first Fancy Page</label>
      <label class="row"><input name="title" type="checkbox">Enable starting on the second Title Page</label></fieldset>
      <p>Prefixes appear on pages that start with Tibetan text. In ordinary mode, they start after the first page.</p>
      <button type="button" disabled>Use Image for Yi-go · not yet available</button>
      <p role="alert" id="yi-go-error"></p><div class="confirm-actions"><button value="cancel" formnovalidate>Cancel</button><button type="button" id="yi-go-apply">Apply</button><button value="ok" class="primary">OK</button></div></form>`;
    document.body.append(this.el);this.form = this.el.querySelector('form');this.entry = this.el.querySelector('.annotation-entry');
    this.entry.addEventListener('beforeinput', e => { if (!e.inputType.startsWith('delete') && !['historyUndo','historyRedo'].includes(e.inputType)) e.preventDefault(); });
    this.entry.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
    this.entry.addEventListener('drop', e => e.preventDefault());
    this.entry.addEventListener('paste', e => {
      e.preventDefault();let html = e.clipboardData.getData('text/html');
      if (!html) { const span = document.createElement('span');span.textContent = e.clipboardData.getData('text/plain');html = span.outerHTML; }
      document.execCommand('insertHTML', false, yiGoHTML(html));
    });
    this.form.onsubmit = e => { e.preventDefault();if (e.submitter?.value === 'cancel' || this.apply()) this.close(); };
    this.el.querySelector('#yi-go-apply').onclick = () => this.apply();
    this.el.addEventListener('cancel', e => { e.preventDefault();this.close(); });
    this.el.addEventListener('close', () => editor.restore(this.selection));
  }
  open() {
    this.selection = this.editor.selection() || this.editor.savedSelection;
    const d = this.getDoc().yiGo;
    for (const key of ['enabled','fancy','title','ignoreColor']) this.form.elements[key].checked = d[key];
    this.entry.innerHTML = d.html;this.el.querySelector('#yi-go-error').textContent = '';this.el.showModal();
  }
  close() { this.el.close();this.editor.restore(this.selection); }
  apply() {
    try {
      const value = { html: this.entry.innerHTML };
      for (const key of ['enabled','fancy','title','ignoreColor']) value[key] = this.form.elements[key].checked;
      const yiGo = normalizeYiGo(value), d = this.getDoc();
      if (JSON.stringify(yiGo) !== JSON.stringify(d.yiGo)) {
        this.editor.savedSelection = this.selection;this.checkpoint();this.applyDoc({ ...clone(d), yiGo });
      }
      return true;
    } catch (e) { this.el.querySelector('#yi-go-error').textContent = e.message;return false; }
  }
}
