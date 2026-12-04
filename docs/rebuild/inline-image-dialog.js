import { clone } from './document.js';
import { defaultInlineImage, inlineMarkup } from './inline-images.js';
import { normalizePageImages, sameImageAsset } from './page-images.js';
export class InlineImageDialog {
  constructor(getDoc,applyDoc,checkpoint,editor) {
    Object.assign(this,{getDoc,applyDoc,checkpoint,editor});
    this.el=document.createElement('dialog');this.el.id='inline-image-dialog';this.el.className='small-dialog';this.el.setAttribute('aria-labelledby','inline-image-title');
    this.el.innerHTML='<form method="dialog"><h2 id="inline-image-title">In-line Image Adjustments</h2><img id="inline-image-preview" alt="Image preview"><label class="field">Vertical adjustment up from baseline (inches)<input name="above" aria-label="Vertical adjustment" type="number" min="-30" max="30" step="0.01" required></label><label class="row"><input name="addTibetan" type="checkbox">Add Tibetan Font Adjustment</label><label class="field">Blank space on each side (inches)<input name="space" aria-label="Blank space on each side" type="number" min="0" max="3" step="0.01" required></label><label class="field">Scaling factor (%)<input name="scale" aria-label="Scaling factor" type="number" min="10" max="200" step="1" required></label><label class="row"><input name="ignoreDpi" type="checkbox">Ignore image DPI</label><p id="inline-image-info"></p><p id="inline-image-error" role="alert"></p><div class="confirm-actions"><button type="button" id="inline-image-export">Export PNG</button><button type="button" id="inline-image-delete">Delete image</button><button value="cancel" formnovalidate>Cancel</button><button type="button" id="inline-image-apply">Apply</button><button value="ok" class="primary">OK</button></div></form>';
    document.body.append(this.el);this.form=this.el.querySelector('form');
    this.form.onsubmit=e=>{e.preventDefault();if(e.submitter?.value==='cancel'){this.el.close('cancel');this.editor.restore(this.selection);return;}if(this.apply()){this.el.close();this.editor.restore(this.selection);}};
    this.el.querySelector('#inline-image-apply').onclick=()=>this.apply();
    this.el.querySelector('#inline-image-export').onclick=()=>{const a=document.createElement('a');a.href=this.asset.data;a.download='pecha-inline-image.png';a.click();};
    this.el.querySelector('#inline-image-delete').onclick=()=>{
      const doc=clone(this.getDoc()),host=document.createElement('div');host.innerHTML=doc.html;
      const atoms=[...host.querySelectorAll('[data-inline-image]')].filter(e=>e.dataset.inlineImage===this.image.id);
      if(atoms.length){atoms.forEach(e=>e.remove());doc.html=host.innerHTML;Object.assign(doc,normalizePageImages(doc));this.checkpoint();this.applyDoc(doc);}
      this.el.close();
    };
    this.el.addEventListener('close',()=>editor.restoreAfterDialog(this.el));
  }
  field(name){return this.form.elements.namedItem(name);}
  open(id,asset=null,selection=null) {
    const doc=this.getDoc();this.image=clone(doc.inlineImages?.find(p=>p.id===id)||defaultInlineImage(asset));
    this.asset=asset||doc.imageAssets.find(a=>a.id===this.image.asset);if(!this.asset)return;
    this.selection=selection||this.editor.selection()||this.editor.savedSelection;
    for(const k of ['above','space','scale'])this.field(k).value=Math.round(this.image[k]*100)/100;
    for(const k of ['addTibetan','ignoreDpi'])this.field(k).checked=this.image[k];
    this.el.querySelector('#inline-image-preview').src=this.asset.data;
    this.el.querySelector('#inline-image-info').textContent=`${this.asset.width} × ${this.asset.height} pixels · ${Math.round(this.asset.dpiX)} × ${Math.round(this.asset.dpiY)} DPI. The image moves with the text.`;
    this.el.querySelector('#inline-image-error').textContent='';this.el.showModal();
  }
  apply(){
    if(!this.form.reportValidity())return false;
    try{
      const doc=clone(this.getDoc()),p={...this.image};
      for(const k of ['above','space','scale'])p[k]=Number(this.field(k).value);
      for(const k of ['addTibetan','ignoreDpi'])p[k]=this.field(k).checked;
      const existing=doc.inlineImages.find(x=>x.id===p.id),isNew=!existing;
      // Apply/OK without another adjustment must not add an empty undo step.
      if(existing&&['asset','above','space','scale','addTibetan','ignoreDpi'].every(k=>existing[k]===p[k]))return true;
      if(!doc.imageAssets.some(a=>a.id===p.asset)) {const shared=doc.imageAssets.find(a=>sameImageAsset(a,this.asset));if(shared)p.asset=shared.id;else doc.imageAssets.push(this.asset);}
      doc.inlineImages=doc.inlineImages.filter(x=>x.id!==p.id);doc.inlineImages.push(p);
      // Validate with a temporary atom before the insertion transaction.
      normalizePageImages({...doc,html:doc.html+(isNew?inlineMarkup(p.id):'')});
      this.checkpoint();this.applyDoc(doc,isNew?inlineMarkup(p.id):null,this.selection);
      this.image=p;this.asset=doc.imageAssets.find(a=>a.id===p.asset);this.selection=this.editor.savedSelection;
      return true;
    }catch(error){this.el.querySelector('#inline-image-error').textContent=error.message;return false;}
  }
}
