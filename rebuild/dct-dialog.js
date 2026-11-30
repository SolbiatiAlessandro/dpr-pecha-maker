import {newDCTSettings,validateDCTSettings} from './dct-import.js';

export class DCTDialog {
  constructor(){
    this.settings=newDCTSettings();this.el=document.createElement('dialog');this.el.id='dct-import';
    this.el.setAttribute('aria-labelledby','dct-import-title');
    this.el.innerHTML=`<form><h2 id="dct-import-title">Import TibetDoc</h2><p class="dct-filename"></p>
      <fieldset><legend>Tibetan · Jomolhari</legend><label class="field">Legacy size (pt)<input name="tibetanSize" type="number" min="7" max="200" step="1" required></label><p class="note">Tibetan text is converted to Unicode, using Jomolhari at 75% of the legacy point size.</p></fieldset>
      <fieldset><legend>ANSI / Latin</legend><label class="field">Font<select name="latinFont"></select></label><label class="field">Size (pt)<input name="latinSize" type="number" min="5" max="200" step="1" required></label></fieldset>
      <fieldset><legend>Diacritical</legend><label class="field">Unicode font<select name="diacriticFont"></select></label><label class="field">Size (pt)<input name="diacriticSize" type="number" min="5" max="200" step="1" required></label><label class="row"><input name="remapDiacritics" type="checkbox">Remap diacritical letters</label><p class="note">CSX+ characters use Unicode equivalents. The selected Unicode font replaces the original Times_CSX+ font.</p></fieldset>
      <p class="note">Experimental import: one body record. Source layout and most formatting are not reproduced. Font substitution and unknown glyphs need comparison with the source.</p>
      <details><summary>File checks</summary><ul class="dct-warnings"></ul></details><p class="dct-error" role="alert"></p>
      <footer><button type="button" data-cancel>Cancel</button><button type="submit" class="primary">Import</button></footer></form>`;
    document.body.append(this.el);this.form=this.el.querySelector('form');
    const fonts=['Times New Roman','Arial','Courier New','Georgia','Jomolhari','Noto Serif Tibetan'];
    for(const key of ['latinFont','diacriticFont'])this.form.elements[key].replaceChildren(...fonts.map(f=>new Option(f,f)));
    this.form.onsubmit=e=>{e.preventDefault();try{
      const draft=Object.fromEntries(Object.keys(newDCTSettings()).map(k=>{const field=this.form.elements[k];return[k,field.type==='checkbox'?field.checked:field.type==='number'?Number(field.value):field.value];}));
      const value=validateDCTSettings(draft);this.settings=value;this.finish(value);
    }catch(error){this.el.querySelector('.dct-error').textContent=error.message;}};
    this.el.querySelector('[data-cancel]').onclick=()=>this.finish(null);
    this.el.addEventListener('cancel',e=>{e.preventDefault();this.finish(null);});
  }
  choose(name,inspection){
    if(this.resolve)throw Error('Finish the current TibetDoc import first.');
    this.el.querySelector('.dct-filename').textContent=name;
    this.el.querySelector('.dct-error').textContent='';
    this.el.querySelector('.dct-warnings').replaceChildren(...inspection.warnings.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
    for(const [key,value]of Object.entries(this.settings)){const field=this.form.elements[key];if(field.type==='checkbox')field.checked=value;else field.value=value;}
    this.el.showModal();return new Promise(resolve=>{this.resolve=resolve;});
  }
  finish(value){const resolve=this.resolve;this.resolve=null;this.el.close();resolve?.(value);}
}
