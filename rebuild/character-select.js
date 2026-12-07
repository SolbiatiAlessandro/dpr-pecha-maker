import {logicalFontFamily} from './rinchen-display.js';
import {primaryFont} from './document.js';

const allowed = code => Number.isInteger(code) && code >= 0x20 && code <= 0x10ffff &&
  !/[\p{Cc}\p{Cs}\p{Cn}]/u.test(String.fromCodePoint(code));
const hex = code => code.toString(16).toUpperCase().padStart(4, '0');

// Unicode and converted legacy-byte palettes. These do not implement native
// font rendering or TCC/Sambhota keyboard mapping.
export class CharacterSelect {
  constructor(getDoc, editor, checkpoint) {
    this.getDoc = getDoc; this.editor = editor; this.checkpoint = checkpoint;
    this.el = document.createElement('dialog');
    this.el.id = 'character-select';
    this.el.setAttribute('aria-labelledby', 'character-select-title');
    this.el.innerHTML = `<form novalidate>
      <h2 id="character-select-title">Character Select</h2>
      <div class="character-controls">
        <label class="field">Palette <select name="character-mode"><option value="unicode">Unicode</option><option value="legacy">Legacy byte slots</option></select></label>
        <label class="field">Font <select name="character-font"></select></label>
        <label class="field" data-legacy-source hidden>Legacy source <select name="character-source"></select></label>
        <label class="field" data-unicode-range>Range <select name="character-range"><option value="3840">Tibetan</option><option value="0">Latin</option><option value="8192">Punctuation</option></select></label>
        <label class="field"><span data-code-label>Unicode (hex)</span><input name="character-code" value="0F40" maxlength="6" spellcheck="false"></label>
        <button type="submit">Find character</button>
      </div>
      <p class="note" data-character-note>Click a character to insert it. Some characters may be unavailable in the selected font.</p>
      <p class="character-error" role="alert"></p>
      <div class="character-grid" role="group" aria-label="Characters"></div>
      <div class="character-footer"><button type="button" data-page="-1">Previous range</button><output aria-live="polite"></output><button type="button" data-page="1">Next range</button><button type="button" data-delete="backward">Backspace</button><button type="button" data-delete="forward">Delete</button><button type="button" data-close>Close</button></div>
    </form>`;
    document.body.append(this.el);
    this.font = this.el.querySelector('[name="character-font"]');
    this.mode = this.el.querySelector('[name="character-mode"]');
    this.source = this.el.querySelector('[name="character-source"]');
    this.source.replaceChildren(...LegacyCharacters.fontNames(LEGACY_TABLE).map(f=>new Option(f,f)));
    this.mode.onchange = () => {
      if(this.mode.value==='legacy'){
        if(![...this.font.options].some(o=>o.value==='Jomolhari'))this.font.add(new Option('Jomolhari','Jomolhari'));
        this.font.value='Jomolhari';this.showLegacy();
      } else this.showRange(0xf00,0xf40);
    };
    this.source.onchange = () => this.showLegacy();
    this.range = this.el.querySelector('[name="character-range"]');
    this.code = this.el.querySelector('[name="character-code"]');
    this.grid = this.el.querySelector('.character-grid');
    this.error = this.el.querySelector('[role="alert"]');
    this.output = this.el.querySelector('output');
    this.font.onchange = () => { this.grid.style.fontFamily = this.font.value; };
    this.range.onchange = () => this.showRange(Number(this.range.value));
    this.el.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const legacy=this.mode.value==='legacy';
      const raw = this.code.value.trim().replace(legacy?/^0x/i:/^U\+/i, ''), code = /^[\da-f]{1,6}$/i.test(raw) ? parseInt(raw, 16) : NaN;
      if(legacy){
        const slot=this.slots.find(s=>s.byte===code);
        if(!/^[\da-f]{1,2}$/i.test(raw)||!slot?.text){this.error.textContent='Enter a mapped byte from 20 to FF (hex). Unavailable slots cannot be inserted.';this.code.setAttribute('aria-invalid','true');this.code.focus();return;}
        this.describe(code);this.grid.querySelector(`[data-code="${code}"]`).focus();return;
      }
      if (!allowed(code)) {
        this.error.textContent = 'Enter an assigned Unicode character in hexadecimal (for example, 0F40).';
        this.code.setAttribute('aria-invalid', 'true'); this.code.focus(); return;
      }
      this.showRange(code & ~255, code);
      this.grid.querySelector(`[data-code="${code}"]`).focus();
    };
    this.code.oninput = () => { this.error.textContent = ''; this.code.removeAttribute('aria-invalid'); };
    this.el.querySelectorAll('[data-page]').forEach(b => b.onclick = () => this.showRange(this.page + Number(b.dataset.page) * 256));
    this.el.querySelector('[data-close]').onclick = () => this.close();
    this.el.querySelectorAll('[data-delete]').forEach(b => b.onclick = () => this.delete(b));
    this.el.addEventListener('cancel', e => { e.preventDefault(); this.close(); });
    this.grid.addEventListener('focusin', e => { if (e.target.dataset.code) this.describe(Number(e.target.dataset.code)); });
    this.grid.addEventListener('pointerover', e => { const b=e.target.closest('button[data-code]'); if(b) this.describe(Number(b.dataset.code), false); });
    this.grid.addEventListener('click', e => { const b=e.target.closest('button[data-code]'); if(b&&!b.disabled) this.insert(Number(b.dataset.code)); });
    this.grid.addEventListener('keydown', e => {
      if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
      const buttons = [...this.grid.querySelectorAll('button')], i = buttons.indexOf(e.target);
      if (i < 0) return;
      e.preventDefault();
      const columns = getComputedStyle(this.grid).gridTemplateColumns.split(' ').length;
      const delta = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key];
      let next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : i + delta;
      const step = e.key === 'End' || delta < 0 ? -1 : 1;
      while (next >= 0 && next < buttons.length && buttons[next].disabled) next += step;
      buttons[next]?.focus();
    });
  }
  describe(code, active = true) {
    const legacy=this.mode.value==='legacy',slot=legacy&&this.slots.find(s=>s.byte===code);
    this.output.textContent = slot ? slot.name : `U+${hex(code)} · ${code}`;
    if (active) {
      this.code.value = legacy?code.toString(16).toUpperCase().padStart(2,'0'):hex(code);
      for (const b of this.grid.children) b.tabIndex = Number(b.dataset.code) === code ? 0 : -1;
    }
  }
  paletteControls(legacy) {
    this.el.querySelector('[data-legacy-source]').hidden=!legacy;
    this.el.querySelector('[data-unicode-range]').hidden=legacy;
    this.el.querySelectorAll('[data-page]').forEach(b=>b.hidden=legacy);
    this.el.querySelector('[data-code-label]').textContent=legacy?'Byte (hex)':'Unicode (hex)';
    this.code.maxLength=legacy?4:6;
    this.grid.classList.toggle('legacy-character-grid',legacy);
    this.el.querySelector('[data-character-note]').textContent=legacy?
      'Converted Unicode equivalents in the chosen web font. Missing or ambiguous slots are unavailable; original glyph shapes and complete font coverage remain unverified.'+( /^Tibetan(?:Classic|Chogyal)/.test(this.source.value)?' Classic/Chogyal mappings are provisional.':''):
      'Click a character to insert it. Some characters may be unavailable in the selected font.';
  }
  showLegacy() {
    this.paletteControls(true);this.error.textContent='';this.code.removeAttribute('aria-invalid');
    this.slots=LegacyCharacters.chart(this.source.value,LEGACY_TABLE);this.grid.replaceChildren();this.grid.style.fontFamily=this.font.value;
    for(const slot of this.slots){
      const b=document.createElement('button');b.type='button';b.dataset.code=slot.byte;b.disabled=slot.text===null;b.tabIndex=-1;
      const glyph=document.createElement('span');glyph.textContent=slot.text===null?'—':slot.byte===32?'␣':(slot.combining?'◌':'')+slot.text;
      const label=document.createElement('small');label.textContent=slot.code;b.append(glyph,label);b.setAttribute('aria-label',slot.name);b.title=slot.name;this.grid.append(b);
    }
    this.describe(this.slots.find(s=>s.text!==null).byte);
    this.el.querySelectorAll('[data-page]').forEach(b=>b.disabled=true);
  }
  showRange(page, selected) {
    this.paletteControls(false);
    this.page = Math.max(0, Math.min(0x10ff00, page));
    this.error.textContent = ''; this.code.removeAttribute('aria-invalid');
    this.range.value = String(this.page);
    this.grid.replaceChildren(); this.grid.style.fontFamily = this.font.value;
    for (let code = this.page; code < this.page + 256; code++) {
      const b = document.createElement('button'), char = String.fromCodePoint(code);
      b.type = 'button'; b.dataset.code = code; b.disabled = !allowed(code); b.tabIndex = -1;
      b.textContent = b.disabled ? '' : /\p{M}/u.test(char) ? '◌' + char : /\s/u.test(char) ? '␣' : char;
      b.setAttribute('aria-label', `U+${hex(code)}`); b.title = `U+${hex(code)} · ${code}`;
      this.grid.append(b);
    }
    const active = this.grid.querySelector(`[data-code="${selected}"]:not(:disabled)`) || this.grid.querySelector('button:not(:disabled)');
    if (active) this.describe(Number(active.dataset.code));
    else this.output.textContent = `U+${hex(this.page)}–U+${hex(this.page+255)} · No assigned characters`;
    this.el.querySelector('[data-page="-1"]').disabled = this.page === 0;
    this.el.querySelector('[data-page="1"]').disabled = this.page === 0x10ff00;
  }
  open() {
    this.selection = this.editor.selection() || this.editor.savedSelection ||
      {anchor:{block:0,offset:0,breaks:0},focus:{block:0,offset:0,breaks:0}};
    this.editor.restore(this.selection);
    const node = getSelection().anchorNode;
    const element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    const family = primaryFont(element && this.editor.root.contains(element) ? logicalFontFamily(element) : this.getDoc().font);
    this.font.replaceChildren(...this.getDoc().fontCatalog.families.map(f => new Option(f, f)));
    if (![...this.font.options].some(o => o.value === family)) this.font.add(new Option(family, family));
    this.font.value = family;
    this.mode.value='unicode';this.showRange(0xf00, 0xf40); this.el.showModal(); this.font.focus();
  }
  insert(code) {
    const legacy=this.mode.value==='legacy',text=legacy?this.slots.find(s=>s.byte===code)?.text:(allowed(code)?String.fromCodePoint(code):null);
    if(!text)return;
    // Temporarily release modal focus so the editor can restore its range and
    // repaginate. Reopen the same window for consecutive character insertion.
    this.el.close(); this.editor.restore(this.selection);
    const start = getSelection().getRangeAt(0).startContainer;
    const element = start.nodeType === Node.ELEMENT_NODE ? start : start.parentElement;
    const sameFont = primaryFont(logicalFontFamily(element)) === this.font.value;
    if(!(legacy&&this.font.value==='Jomolhari'&&this.editor.nativePaletteEdit?.(this.source.value,code,text))){
      this.checkpoint();
      this.editor.replaceAcrossPages({text,
        textStyle:sameFont ? {} : {fontFamily:this.font.value}, force:true});
    }
    this.selection = this.editor.selection() || this.editor.savedSelection;
    this.el.showModal(); this.grid.querySelector(`[data-code="${code}"]`).focus();
  }
  delete(button) {
    // Like the original palette buttons, use the document's normal deletion
    // path. Release modal focus and restore the saved range before dispatch.
    this.el.close(); this.editor.restore(this.selection);
    try {
      const node=getSelection().focusNode;
      const target=(node?.nodeType===Node.ELEMENT_NODE?node:node?.parentElement)?.closest('.page-editor');
      if(target){
        const backward=button.dataset.delete==='backward';
        const event=new InputEvent('beforeinput',{bubbles:true,cancelable:true,inputType:backward?'deleteContentBackward':'deleteContentForward'});
        // Native-source and logical boundary handlers may finish the edit.
        // Otherwise use the browser's ordinary contenteditable deletion.
        if(target.dispatchEvent(event))document.execCommand(backward?'delete':'forwardDelete');
      }
      this.selection=this.editor.selection()||this.editor.savedSelection;
    } finally { this.el.showModal(); button.focus(); }
  }
  close() { this.el.close(); this.editor.restore(this.selection); }
}
