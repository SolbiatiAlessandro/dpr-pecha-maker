export class GoToPage {
  constructor(editor) {
    this.editor = editor;
    this.el = document.createElement('dialog');
    this.el.id = 'go-to-page';
    this.el.className = 'small-dialog';
    this.el.setAttribute('aria-labelledby', 'go-to-page-title');
    this.el.innerHTML = `<form novalidate>
      <h2 id="go-to-page-title">Go To Page</h2>
      <p id="go-to-page-summary"></p>
      <label class="field">Page <input name="page" aria-label="Page number" type="number" min="1" step="1" required inputmode="numeric" aria-describedby="go-to-page-summary go-to-page-error"></label>
      <p class="note">Use the page's position in the document, including title pages.</p>
      <p id="go-to-page-error" role="alert"></p>
      <div class="confirm-actions"><button type="button" value="cancel">Cancel</button><button type="submit" class="primary">Go to page</button></div>
    </form>`;
    document.body.append(this.el);
    this.input = this.el.querySelector('input');
    this.error = this.el.querySelector('[role="alert"]');
    this.el.querySelector('[value="cancel"]').onclick = () => this.close();
    this.el.addEventListener('cancel', e => { e.preventDefault(); this.close(); });
    this.el.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const n = this.input.valueAsNumber, count = this.editor.editors().length;
      if (!Number.isInteger(n) || n < 1 || n > count) {
        this.error.textContent = `Enter a whole page number from 1 to ${count}.`;
        this.input.setAttribute('aria-invalid', 'true'); this.input.focus(); return;
      }
      this.el.close();
      this.editor.goToPage(n);
    };
    this.input.oninput = () => { this.error.textContent = ''; this.input.removeAttribute('aria-invalid'); };
  }
  open() {
    this.selection = this.editor.selection() || this.editor.savedSelection;
    const node = getSelection().focusNode;
    const page = (node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement)?.closest('.page-editor');
    const pages = this.editor.editors(), current = Math.max(1, pages.indexOf(page) + 1);
    this.input.max = pages.length; this.input.value = current;
    this.input.removeAttribute('aria-invalid'); this.error.textContent = '';
    this.el.querySelector('#go-to-page-summary').textContent = `Page ${current} of ${pages.length}`;
    this.el.showModal(); this.input.select();
  }
  close() {
    this.el.close(); this.editor.restore(this.selection);
  }
}
