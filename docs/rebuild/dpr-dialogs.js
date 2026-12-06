import {endLabelWarning} from './end-labels.js';
import {clone,sanitizeHTML} from './document.js';
import {anchoredVolume,captureSectionStarts,materializeSectionBreaks,reorderSections,imageReorderError} from './text-sections.js';
import {roleNames,normalizeTextStyles,normalizeVolume} from './dpr-settings.js';
export class DPRDialogs{
  constructor(getDoc,setDoc,checkpoint,editor){
    Object.assign(this,{getDoc,setDoc,checkpoint,editor});
    this.styles=document.createElement('dialog');this.styles.id='text-styles';this.styles.className='dpr-dialog';
    this.styles.innerHTML=`<form><h2>Text styles</h2><p>Tag paragraphs as main text, commentary or headings. Change their shared size here; their font and bold distinctions stay intact.</p><label>Base text size (pt) <input name="baseSize" type="number" min="4" max="72" step="0.5" required></label><div class="style-grid"></div><p>Styling applies to tagged paragraphs. Existing untagged text keeps its formatting.</p><p class="dpr-error" role="alert"></p><div class="confirm-actions"><button type="button" data-cancel>Cancel</button><button class="primary">Save styles</button></div></form>`;
    for(const [role,name] of Object.entries(roleNames)){
      const field=document.createElement('fieldset');field.dataset.role=role;
      field.innerHTML=`<legend>${name}</legend><label>Font <input name="font" list="style-fonts" required maxlength="256"></label><label>Size (% of base) <input name="scale" type="number" min="25" max="200" required></label><label><input name="bold" type="checkbox"> Bold</label>`;this.styles.querySelector('.style-grid').append(field);
    }
    this.styles.insertAdjacentHTML('beforeend','<datalist id="style-fonts"><option>Jomolhari</option><option>Noto Serif Tibetan</option><option>Times New Roman</option></datalist>');
    this.volume=document.createElement('dialog');this.volume.id='volume-texts';this.volume.className='dpr-dialog';
    this.volume.innerHTML=`<form><h2>Texts in this volume</h2><p>Choose each text’s current start page. Arabic page numbers continue through the volume.</p><p><label><input type="checkbox" name="anchored"> Keep starts with text</label></p><p>Keep starts with text follows edits and resizing. Each text starts on a new page, without blank backs. A start inside a paragraph splits it at that page’s first line. Uncheck to use fixed page numbers.</p><p id="text-order-status" role="status"></p><p id="text-fit-status" role="status"></p><div id="volume-rows"></div><button type="button" id="add-volume-text">Add a text</button><p><label><input type="checkbox" name="labels"> Show each text name in both end boxes</label></p><label>Label size (pt) <input name="labelSize" type="number" min="4" max="32" required></label><label>Tibetan number orientation <select name="orientation"><option value="legacy">Original vertical layout</option><option value="inward">Face inward toward text</option><option value="outward">Face outward</option></select></label><p>Orientation also applies to fixed folio phrases. Tibetan folios advance every two pages from each text’s first folio. Title and opening pages use Pecha layout. Names shrink to fit the space beside numbers, down to 4 pt. Label size is the maximum.</p><p class="dpr-error" role="alert"></p><div class="confirm-actions"><button type="button" data-cancel>Cancel</button><button class="primary">Save volume</button></div></form>`;
    document.body.append(this.styles,this.volume);
    this.volume.querySelector('[name=anchored]').onchange=()=>this.updateStarts();
    for(const dialog of [this.styles,this.volume]){dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>editor.restore());}
    this.styles.querySelector('form').onsubmit=e=>{e.preventDefault();this.apply(this.styles,()=>{
      const textStyles={baseSize:Number(this.styles.querySelector('[name=baseSize]').value),roles:{}};
      for(const field of this.styles.querySelectorAll('[data-role]'))textStyles.roles[field.dataset.role]={font:field.querySelector('[name=font]').value.trim(),scale:Number(field.querySelector('[name=scale]').value),bold:field.querySelector('[name=bold]').checked};
      return {textStyles:normalizeTextStyles(textStyles)};
    });};
    this.volume.querySelector('#add-volume-text').onclick=()=>{const rows=[...this.volume.querySelectorAll('[data-text]')];this.row({name:'',start:rows.length?Number(rows.at(-1).querySelector('[name=start]').value)+2:1,folioStart:1,title:1,fancy:2});};
    this.volume.querySelector('form').onsubmit=e=>{e.preventDefault();this.apply(this.volume,()=>{
      const keep=this.volume.querySelector('[name=anchored]').checked;
      if(this.editor.wrapToWindow && (keep||anchoredVolume(this.getDoc())))throw Error('Turn off Wrap to Window before changing text boundaries.');
      let sections=[...this.volume.querySelectorAll('[data-text]')].map(row=>({...Object.fromEntries(['name','start','folioStart','title','fancy'].map(k=>[k,k==='name'?row.querySelector('[name='+k+']').value:Number(row.querySelector('[name='+k+']').value)])),...(keep?{anchor:row.dataset.anchor||crypto.randomUUID()}:{})}));
      let reordered=null;
      if(this.orderChanged()){
        if(!keep||!this.canReorder())throw Error('Save or cancel the reading-order change before changing text boundaries.');
        if(this.getDoc().pageImages.length && sections.some(s=>{const old=this.getDoc().volume.sections.find(x=>x.anchor===s.anchor);return old.title!==s.title||old.fancy!==s.fancy;}))throw Error('Save opening page counts separately before moving texts with fixed-page images.');
        reordered=reorderSections({...this.getDoc(),html:this.editor.collect()},sections.map(s=>s.anchor),this.editor.editors().length);
        sections=sections.map((s,i)=>({...s,start:reordered.sections[i].start}));
      }
      const volume=normalizeVolume({sections,labels:this.volume.querySelector('[name=labels]').checked,labelSize:Number(this.volume.querySelector('[name=labelSize]').value),orientation:this.volume.querySelector('[name=orientation]').value});
      const pages=this.editor.editors().length;
      if(sections.some(s=>s.start>pages))throw Error(`This document has ${pages} pages. Add the text before setting its start page.`);
      let html=reordered?.html??this.editor.collect();
      if(!reordered && keep && sections.length)html=sanitizeHTML(captureSectionStarts(this.editor.editors(),this.getDoc().volume.sections,volume.sections));
      else if(!reordered && anchoredVolume(this.getDoc())){const host=document.createElement('div');host.innerHTML=html;materializeSectionBreaks(host);html=sanitizeHTML(host.innerHTML);}
      return {volume,html,...(reordered?.pageImages?{pageImages:reordered.pageImages}:{})};
    });};
  }
  apply(dialog,read){try{const values=read();this.checkpoint();const d=clone(this.getDoc());Object.assign(d,values);if(values.html!==undefined&&values.html!==this.getDoc().html)this.editor.savedSelection=null;this.setDoc(d);dialog.close();}catch(e){dialog.querySelector('.dpr-error').textContent=e.message;}}
  rows(){return [...this.volume.querySelectorAll('[data-text]')];}
  orderChanged(){const rows=this.rows(),sections=this.getDoc().volume.sections;return rows.length===sections.length && rows.every(r=>sections.some(s=>s.anchor&&s.anchor===r.dataset.anchor)) && rows.some((r,i)=>r.dataset.anchor!==sections[i].anchor);}
  canReorder(){
    const d=this.getDoc(),rows=this.rows();
    return this.volume.querySelector('[name=anchored]').checked && !this.editor.wrapToWindow && !imageReorderError(d) && rows.length>1 && rows.length===d.volume.sections.length && rows.every(r=>d.volume.sections.some(s=>s.anchor&&s.anchor===r.dataset.anchor&&s.start===Number(r.querySelector('[name=start]').value)));
  }
  move(row,direction){
    if(!this.canReorder())return;
    const other=direction<0?row.previousElementSibling:row.nextElementSibling;if(!other)return;
    if(direction<0)other.before(row);else other.after(row);
    this.updateStarts();
    const control=row.querySelector(direction<0?'[data-up]':'[data-down]');
    (control.disabled?row.querySelector('[name=name]'):control).focus();row.scrollIntoView({block:'nearest'});
  }
  row(s){
    const row=document.createElement('fieldset');row.dataset.text='';if(s.anchor)row.dataset.anchor=s.anchor;
    row.innerHTML='<legend>Text</legend><label class="text-name">Name <input name="name" maxlength="100" required></label><label><span data-start-label>Starts on page</span> <input name="start" type="number" min="1" max="10000" required></label><label>First Tibetan folio <input name="folioStart" type="number" min="1" max="999" required></label><label>Title pages <input name="title" type="number" min="0" max="99" required></label><label>Opening pages <input name="fancy" type="number" min="0" max="100" required></label><button type="button" data-up>Move up</button><button type="button" data-down>Move down</button><button type="button" data-remove>Remove text</button>';
    for(const k of ['name','start','folioStart','title','fancy'])row.querySelector('[name='+k+']').value=s[k];
    row.querySelector('[data-remove]').onclick=()=>{row.remove();this.updateStarts();};
    row.querySelector('[data-up]').onclick=()=>this.move(row,-1);row.querySelector('[data-down]').onclick=()=>this.move(row,1);
    row.querySelector('[name=name]').oninput=()=>this.updateStarts();row.querySelector('[name=start]').oninput=()=>this.updateStarts();
    this.volume.querySelector('#volume-rows').append(row);this.updateStarts();
  }
  updateStarts(){
    const keep=this.volume.querySelector('[name=anchored]').checked,changed=this.orderChanged(),can=this.canReorder(),rows=this.rows();
    rows.forEach((row,i)=>{
      row.querySelector('legend').textContent='Text '+(i+1);
      row.querySelector('[name=start]').readOnly=keep&&!!row.dataset.anchor;
      row.querySelector('[data-start-label]').textContent=changed?'Before move, page':'Starts on page';
      row.querySelector('[data-up]').disabled=!can||i===0;row.querySelector('[data-down]').disabled=!can||i===rows.length-1;
      row.querySelector('[data-remove]').disabled=changed;
    });
    this.volume.querySelector('#add-volume-text').disabled=changed;this.volume.querySelector('[name=anchored]').disabled=changed;
    this.volume.querySelector('#text-order-status').textContent=changed?'Reading order changed. Save to recalculate pages. Save or cancel before adding or removing texts.':imageReorderError(this.getDoc())?imageReorderError(this.getDoc()):this.editor.wrapToWindow?'Turn off Wrap to Window to change reading order.':can?(this.getDoc().pageImages.length?'Fixed-page images move to the same page within their text, including images beside the text column. Preface and future-page images stay on their current page. Save opening page counts separately.':'Move up or down changes the reading order of whole texts when you save.'):'Save at least two texts with Keep starts with text enabled to change reading order.';
  }
  openStyles(){const s=this.getDoc().textStyles;this.styles.querySelector('[name=baseSize]').value=s.baseSize;for(const field of this.styles.querySelectorAll('[data-role]')){const role=s.roles[field.dataset.role];for(const key of ['font','scale'])field.querySelector('[name='+key+']').value=role[key];field.querySelector('[name=bold]').checked=role.bold;}this.styles.querySelector('.dpr-error').textContent='';this.styles.showModal();}
  openVolume(){this.volume.querySelector('#text-fit-status').textContent=endLabelWarning(this.editor.root);const v=this.getDoc().volume;this.volume.querySelector('[name=anchored]').checked=anchoredVolume(this.getDoc());this.volume.querySelector('#volume-rows').replaceChildren();for(const s of v.sections)this.row(s);for(const key of ['labelSize','orientation'])this.volume.querySelector('[name='+key+']').value=v[key];this.volume.querySelector('[name=labels]').checked=v.labels;this.updateStarts();this.volume.querySelector('.dpr-error').textContent='';this.volume.showModal();}
}
