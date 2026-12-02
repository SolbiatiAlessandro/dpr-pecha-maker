import { clone, pageType } from './document.js';
import { normalizePageImages, textSlots, sameImageAsset } from './page-images.js';
export class PageImageDialog {
  constructor(getDoc, applyDoc, checkpoint, editor) {
    Object.assign(this, { getDoc, applyDoc, checkpoint, editor });
    this.el = document.createElement('dialog');
    this.el.id = 'page-image-dialog'; this.el.className = 'small-dialog';
    this.el.setAttribute('aria-labelledby','page-image-title');
    this.el.innerHTML = `<form method="dialog"><h2 id="page-image-title">Pecha-Page Image Adjustments</h2>
      <label class="field">Image <select id="page-image-choice" aria-label="Page image"></select></label>
      <img id="page-image-preview" alt="Image preview">
      <label class="field">Pecha page number <input name="page" aria-label="Pecha page number" type="number" min="1" step="1" required></label>
      <label class="field">Attachment <select name="slot" aria-label="Image attachment"><option value="0">Left outer box</option><option value="1">Left inner box</option><option value="2">Left of text</option><option value="4">Right of text</option><option value="5">Right inner box</option><option value="6">Right outer box</option></select></label>
      <label class="field">Downward shift (inches) <input name="down" aria-label="Downward shift" type="number" min="-30" max="30" step="0.01" required></label>
      <label class="field">Inward shift (inches) <input name="inward" aria-label="Inward shift" type="number" min="-30" max="30" step="0.01" required></label>
      <label class="field">Margin to text (inches) <input name="margin" aria-label="Margin to text" type="number" min="0" max="30" step="0.01" required></label>
      <label class="field">Scaling factor (%) <input name="scale" aria-label="Scaling factor" type="number" min="20" max="200" step="1" required></label>
      <label class="row"><input name="ignoreDpi" type="checkbox">Ignore image DPI</label>
      <p id="page-image-info"></p><p id="page-image-anchor-note" role="status"></p><p id="page-image-error" role="alert"></p>
      <div class="confirm-actions"><button type="button" id="page-image-export">Export PNG</button><button type="button" id="page-image-delete">Delete image</button><button value="cancel" formnovalidate>Cancel</button><button type="button" id="page-image-apply">Apply</button><button value="ok" class="primary">OK</button></div></form>`;
    document.body.append(this.el);
    this.form = this.el.querySelector('form');
    this.form.onsubmit = e => { if(e.submitter?.value==='cancel')return; e.preventDefault();if(this.apply())this.el.close(); };
    this.q('#page-image-apply').onclick = () => this.apply();
    this.q('#page-image-choice').onchange = e => this.open(e.target.value);
    this.field('page').onchange = () => this.slots();
    this.field('slot').onchange = () => { this.anchorFallback=false;this.marginState(); };
    this.q('#page-image-export').onclick = () => { const a=document.createElement('a');a.href=this.asset.data;a.download='pecha-page-image.png';a.click(); };
    this.q('#page-image-delete').onclick = () => {
      const doc=clone(this.getDoc());
      if(doc.pageImages.some(p=>p.id===this.image.id)) {
        doc.pageImages=doc.pageImages.filter(p=>p.id!==this.image.id);
        Object.assign(doc,normalizePageImages(doc));this.checkpoint();this.applyDoc(doc);
      }
      this.el.close();
    };
    this.el.addEventListener('close',()=>editor.restoreAfterDialog(this.el));
  }
  q(s) { return this.el.querySelector(s); }
  field(name) { return this.form.elements.namedItem(name); }
  open(id, asset=null, page=1) {
    const doc=this.getDoc();
    this.image=clone(doc.pageImages.find(p=>p.id===id) || {id:crypto.randomUUID(),asset:asset?.id,page,slot:0,scale:100,down:0,inward:0,margin:0,ignoreDpi:false});
    this.asset=asset || doc.imageAssets.find(a=>a.id===this.image.asset);
    if(!this.asset)return;
    const choices=doc.pageImages.map((p,i)=>new Option(`Image ${i+1} · page ${p.page}`,p.id));
    if(!doc.pageImages.some(p=>p.id===this.image.id))choices.push(new Option('New image',this.image.id));
    this.q('#page-image-choice').replaceChildren(...choices);this.q('#page-image-choice').value=this.image.id;
    for(const key of ['page','slot','down','inward','margin','scale'])this.field(key).value=this.image[key];
    this.field('ignoreDpi').checked=this.image.ignoreDpi;
    this.field('page').max=this.editor.editors().length;
    this.q('#page-image-preview').src=this.asset.data;
    this.q('#page-image-info').textContent=`${this.asset.width} × ${this.asset.height} pixels · ${Math.round(this.asset.dpiX)} × ${Math.round(this.asset.dpiY)} DPI. Positive shifts move inward and down. Margin to text applies to text attachments only.`;
    this.q('#page-image-error').textContent='';this.anchorFallback=false;this.slots();
    if(!this.el.open)this.el.showModal();
  }
  slots() {
    const doc=this.getDoc(),t=doc.types[pageType(doc,Number(this.field('page').value)-1)];
    for(const option of this.field('slot').options) {
      const slot=Number(option.value);
      option.disabled=!textSlots.includes(slot) && (t.style==='none' || ([0,6].includes(slot) ? !t.outer : !t.inner));
    }
    if(this.field('slot').selectedOptions[0]?.disabled) {
      // Original adjustments keep fallback anchors on their existing side:
      // outer -> inner -> text, or inner -> outer -> text.
      const slot=Number(this.field('slot').value);
      const candidates={0:[1,2],1:[0,2],5:[6,4],6:[5,4]}[slot] || [];
      const options=[...this.field('slot').options];
      this.field('slot').value=String(candidates.find(n=>options.some(o=>Number(o.value)===n&&!o.disabled)) ?? '');
      this.anchorFallback=true;
    }
    this.marginState();
  }
  marginState() {
    this.field('margin').disabled = !textSlots.includes(Number(this.field('slot').value));
    this.q('#page-image-anchor-note').textContent=this.anchorFallback ? 'Attachment adjusted for this page layout. Apply or OK saves this choice; Cancel keeps the last applied attachment.' : '';
  }
  apply() {
    if(!this.form.reportValidity())return false;
    try {
      const doc=clone(this.getDoc()),p={...this.image};
      for(const key of ['page','slot','down','inward','margin','scale'])p[key]=Number(this.field(key).value);
      p.ignoreDpi=this.field('ignoreDpi').checked;
      if(!this.field('slot').value || this.field('slot').selectedOptions[0]?.disabled)throw Error('Choose an available attachment.');
      if(!doc.imageAssets.some(a=>a.id===this.asset.id)) {
        const duplicate=doc.imageAssets.find(a=>sameImageAsset(a,this.asset));
        if(duplicate)p.asset=duplicate.id;else doc.imageAssets.push(this.asset);
      }
      doc.pageImages=doc.pageImages.filter(x=>x.id!==p.id);doc.pageImages.push(p);
      Object.assign(doc,normalizePageImages(doc));this.checkpoint();this.applyDoc(doc);
      this.image=p;this.asset=doc.imageAssets.find(a=>a.id===p.asset);this.anchorFallback=false;this.marginState();return true;
    } catch(error){this.q('#page-image-error').textContent=error.message;return false;}
  }
}
