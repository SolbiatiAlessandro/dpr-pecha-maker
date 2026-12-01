import {endLabelWarning} from './end-labels.js';
// Print-pass choices are session state, separate from document layout/history.
export class PrintOptions {
  constructor(getDoc, editor) {
    this.getDoc = getDoc;
    this.editor = editor;
    this.settings = { side: 'all', rotateEven: true, cutMarks: true };
    this.active = null;
    this.el = document.createElement('dialog');
    this.el.id = 'print-options';
    this.el.className = 'small-dialog';
    this.el.setAttribute('aria-labelledby', 'print-options-title');
    this.el.innerHTML = `<form method="dialog">
      <h2 id="print-options-title">Pecha Printing Options</h2>
      <fieldset><legend>Pecha Side Selection</legend>
        <label class="row"><input type="radio" name="side" value="all">Normal Page Sequence (both sides)</label>
        <label class="row"><input type="radio" name="side" value="odd">Odd Pecha Pages Only (front sides)</label>
        <label class="row"><input type="radio" name="side" value="even">Even Pecha Pages Only (back sides)</label>
      </fieldset>
      <label class="row"><input type="checkbox" name="rotateEven">Enable Rotation of Even Pages</label>
      <p class="note">For manual double-sided printing, this reverses the even-page positions on each sheet. Turn the sheets over and feed their bottom edge first for the second pass.</p>
      <label class="row"><input type="checkbox" name="cutMarks">Print Cut Marks</label>
      <p id="print-options-summary" role="status"></p>
      <p class="note">These choices select this print pass. Change the number of pecha pages per sheet in Print placement. Choose a printer or Save as PDF in the next dialog.</p>
      <div class="confirm-actions"><button value="cancel">Cancel</button><button value="print" class="primary">Continue to print</button></div>
    </form>`;
    document.body.append(this.el);
    this.form = this.el.querySelector('form');
    this.form.addEventListener('change', () => this.update());
    this.form.addEventListener('submit', e => {
      e.preventDefault();
      if (e.submitter?.value === 'cancel') { this.close('cancel'); return; }
      if (!this.selectedCount()) return;
      this.settings = this.values();
      this.close('print');
      this.start(this.settings);
    });
    this.el.addEventListener('cancel', e => { e.preventDefault(); this.close('cancel'); });
    window.addEventListener('afterprint', () => { this.active = null; });
  }
  close(result) {
    this.el.close(result);
    this.editor.restore(this.selection);
  }
  values() {
    const f = this.form.elements;
    return { side: f.side.value, rotateEven: f.rotateEven.checked, cutMarks: f.cutMarks.checked };
  }
  selectedCount() {
    const n = this.editor.editors().length, side = this.values().side;
    return side === 'odd' ? Math.ceil(n / 2) : side === 'even' ? Math.floor(n / 2) : n;
  }
  update() {
    const f = this.form.elements;
    f.rotateEven.disabled = f.side.value !== 'even';
    const pages = this.selectedCount(), d = this.getDoc();
    const count = d.placement.center ? d.placement.count : 1;
    this.el.querySelector('#print-options-summary').textContent = pages
      ? `${pages} pecha page${pages === 1 ? '' : 's'} on ${Math.ceil(pages / count)} sheet${Math.ceil(pages / count) === 1 ? '' : 's'}.`
      : 'There are no even pages to print.';
    const warning=endLabelWarning(this.editor.root);
    if(warning)this.el.querySelector('#print-options-summary').textContent += ' '+warning;
    this.form.querySelector('[value="print"]').disabled = !pages;
  }
  open() {
    this.selection = this.editor.selection() || this.editor.savedSelection;
    const d = this.getDoc();
    if (!d.pecha) { this.start({ side: 'all', rotateEven: false, cutMarks: false }); return; }
    const f = this.form.elements;
    f.side.value = this.editor.editors().length === 1 && this.settings.side === 'even' ? 'all' : this.settings.side;
    f.rotateEven.checked = this.settings.rotateEven;
    f.cutMarks.checked = this.settings.cutMarks;
    this.update();
    this.el.showModal();
  }
  start(settings) {
    this.active = { doc: this.getDoc(), settings: { ...settings } };
    this.prepare();
    window.print();
  }
  prepare() {
    this.editor.finishComposition(true);
    const settings = this.active?.doc === this.getDoc() ? this.active.settings : undefined;
    this.editor.print(document.querySelector('#print-pages'), settings);
  }
}
