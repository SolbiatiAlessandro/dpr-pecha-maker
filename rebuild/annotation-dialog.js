import {setupAnnotationClipboard} from './annotation-clipboard.js';
import {nativeClipboardHTML} from './native-glyphs.js';
import { clone, validate } from './document.js';
import { annotationSets, annotationPositions, annotationHTML, normalizeAnnotations } from './annotations.js';
export class AnnotationDialog {
  constructor(getDoc,applyDoc,checkpoint,editor) {
    Object.assign(this,{getDoc,applyDoc,checkpoint,editor});
    this.el=document.createElement('dialog');this.el.id='annotation-dialog';this.el.setAttribute('aria-labelledby','annotation-title');
    this.el.innerHTML='<form method="dialog"><h2 id="annotation-title">Pecha Annotation Controls</h2><div class="annotation-tabs tabs" role="tablist" aria-label="Page type and side"></div><p>Paste one line of formatted text into each note. Delete and Backspace edit it. The point size applies to the whole note.</p><div id="annotation-fields"></div><fieldset><legend>Outside space · all page types</legend><label class="field">Left (inches)<input aria-label="Left outside space" name="outsideLeft" type="number" min="0" max="3" step="0.01" required></label><label class="field">Right (inches)<input aria-label="Right outside space" name="outsideRight" type="number" min="0" max="3" step="0.01" required></label></fieldset><p id="annotation-error" role="alert"></p><div class="confirm-actions"><button value="cancel" formnovalidate>Cancel</button><button type="button" id="annotation-apply">Apply</button><button value="ok" class="primary">OK</button></div></form>';
    document.body.append(this.el);this.form=this.el.querySelector('form');
    for(const key of annotationSets){const b=document.createElement('button');b.type='button';b.role='tab';b.textContent=key.replace('.', ' ').replace(/\b\w/g,c=>c.toUpperCase());b.dataset.set=key;b.onclick=()=>{if(!this.form.reportValidity())return;this.capture();this.key=key;this.render();};this.el.querySelector('.tabs').append(b);}
    this.form.onsubmit=e=>{if(e.submitter?.value==='cancel')return;e.preventDefault();if(this.apply())this.el.close();};
    this.el.querySelector('#annotation-apply').onclick=()=>this.apply();
    this.el.addEventListener('close',()=>editor.restore());
  }
  open(){this.draft=clone(this.getDoc().annotations);this.key='title.front';for(const k of ['outsideLeft','outsideRight'])this.form.elements[k].value=this.draft[k];this.render();this.el.showModal();}
  render(){
    for(const b of this.el.querySelectorAll('[role="tab"]'))b.setAttribute('aria-selected',String(b.dataset.set===this.key));
    const fields=this.el.querySelector('#annotation-fields');fields.replaceChildren();
    for(const [pos,label]of Object.entries(annotationPositions)){
      const slot=this.draft.sets[this.key][pos],section=document.createElement('fieldset');section.dataset.position=pos;
      section.innerHTML=`<legend>${label}</legend><label class="row"><input type="checkbox" name="${pos}.enabled">Show ${label.toLowerCase()}</label><div class="annotation-entry" contenteditable="true" role="textbox" aria-label="${label} text" aria-multiline="false" data-field="html" spellcheck="false"></div>${pos==='inL'&&this.key.endsWith('.front')?'<label>Lower left text</label><div class="annotation-entry" contenteditable="true" role="textbox" aria-label="Lower left text" aria-multiline="false" data-field="lowerHtml" spellcheck="false"></div>':''}<div class="annotation-numbers"><label>Point size<input aria-label="${label} point size" name="${pos}.size" type="number" min="4" max="72" step="0.5" required></label><label>Inset from ${pos.startsWith('in')?'outer box':'page margin'} (inches)<input aria-label="${label} inset" name="${pos}.inset" type="number" min="0" max="3" step="0.01" required></label></div>`;
      fields.append(section);this.form.elements[`${pos}.enabled`].checked=slot.enabled;
      for(const k of ['size','inset'])this.form.elements[`${pos}.${k}`].value=slot[k];
      for(const entry of section.querySelectorAll('.annotation-entry')){
        entry.innerHTML=slot[entry.dataset.field];entry.style.fontSize=slot.size+'pt';
        setupAnnotationClipboard(entry,annotationHTML);
        entry.addEventListener('beforeinput',e=>{if(!e.inputType.startsWith('delete')&&!['historyUndo','historyRedo'].includes(e.inputType))e.preventDefault();});
        entry.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();});
        entry.addEventListener('drop',e=>e.preventDefault());
        entry.addEventListener('paste',e=>{e.preventDefault();const data=e.clipboardData;let html=nativeClipboardHTML(data);if(!html){const t=document.createElement('span');t.textContent=data.getData('text/plain');html=t.outerHTML;}document.execCommand('insertHTML',false,annotationHTML(html));});
      }
      this.form.elements[`${pos}.size`].oninput=e=>{if(e.target.validity.valid)for(const entry of section.querySelectorAll('.annotation-entry'))entry.style.fontSize=e.target.value+'pt';};
    }
    this.el.querySelector('#annotation-error').textContent='';
  }
  capture(){for(const section of this.el.querySelectorAll('#annotation-fields fieldset')){const pos=section.dataset.position,slot=this.draft.sets[this.key][pos];slot.enabled=this.form.elements[`${pos}.enabled`].checked;for(const k of ['size','inset'])slot[k]=Number(this.form.elements[`${pos}.${k}`].value);for(const e of section.querySelectorAll('.annotation-entry'))slot[e.dataset.field]=annotationHTML(e.innerHTML);}for(const k of ['outsideLeft','outsideRight'])this.draft[k]=Number(this.form.elements[k].value);}
  apply(){if(!this.form.reportValidity())return false;try{this.capture();const doc=clone(this.getDoc());doc.annotations=normalizeAnnotations(this.draft);validate(doc);if(JSON.stringify(doc.annotations)!==JSON.stringify(this.getDoc().annotations)){this.checkpoint();this.applyDoc(doc);}this.draft=clone(doc.annotations);return true;}catch(e){this.el.querySelector('#annotation-error').textContent=e.message;return false;}}
}
