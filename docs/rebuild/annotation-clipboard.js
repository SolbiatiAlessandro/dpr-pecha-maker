import {sanitizeHTML,newDocument} from './document.js';
import {exportRTF} from './rtf-export.js';
import {inlineClipboardType} from './inline-images.js';
import {sliceNativeGlyphClipboard} from './native-glyphs.js';

// One-line dialog fields have their own selection and browser undo history.
// Trim a full clone so ancestors above the range's common ancestor survive.
function copiedField(entry, range) {
  const copy=entry.cloneNode(true);
  const mapped=node=>{
    const path=[];
    for(let n=node;n!==entry;n=n.parentNode)path.unshift([...n.parentNode.childNodes].indexOf(n));
    return path.reduce((n,i)=>n.childNodes[i],copy);
  };
  const start=mapped(range.startContainer),end=mapped(range.endContainer);
  const prefix=document.createRange();prefix.selectNodeContents(entry);prefix.setEnd(range.startContainer,range.startOffset);
  const from=prefix.toString().length;
  sliceNativeGlyphClipboard(copy,from,from+range.toString().length);
  const trim=document.createRange();
  trim.setStart(end,range.endOffset);trim.setEnd(copy,copy.childNodes.length);trim.deleteContents();
  trim.setStart(copy,0);trim.setEnd(start,range.startOffset);trim.deleteContents();
  const p=document.createElement('p'),style=getComputedStyle(entry);
  p.style.fontFamily=style.fontFamily;p.style.fontSize=style.fontSize;
  p.style.color=style.color;p.style.fontWeight=style.fontWeight;p.style.fontStyle=style.fontStyle;
  p.style.textDecoration=style.textDecorationLine;
  p.innerHTML=copy.innerHTML;
  return sanitizeHTML(p.outerHTML);
}

function clipboardNotice(entry,message) {
  let note=entry.nextElementSibling;
  if(!note?.classList.contains('clipboard-notice')){
    if(!message)return;
    note=document.createElement('p');note.className='clipboard-notice';note.setAttribute('role','status');entry.after(note);
  }
  note.textContent=message;note.hidden=!message;
}

export function setupAnnotationClipboard(entry) {
  entry.addEventListener('focus',()=>clipboardNotice(entry,''));
  for(const type of ['copy','cut'])entry.addEventListener(type,event=>{
    const selection=getSelection();
    if(!event.clipboardData||!entry.isContentEditable||!selection?.rangeCount||selection.isCollapsed)return;
    const range=selection.getRangeAt(0);
    if(!entry.contains(range.startContainer)||!entry.contains(range.endContainer))return;
    const html=copiedField(entry,range);
    event.clipboardData.setData(inlineClipboardType,JSON.stringify({html,imageAssets:[],inlineImages:[]}));
    event.clipboardData.setData('text/html',html);
    event.clipboardData.setData('text/plain',range.toString());
    let notice='';
    try {
      // The fragment already carries the field's effective typography. Use a
      // fresh export context so document body/settings cannot enter its RTF.
      const result=exportRTF({...newDocument(),html});
      event.clipboardData.setData('text/rtf',result.rtf);
      if(result.warnings.length)notice='RTF clipboard: '+result.warnings.join(' ');
    }catch(error){notice='RTF clipboard unavailable; HTML and plain text copied. '+error.message;}
    event.preventDefault();
    // Keep deletion in the field's native undo transaction; Apply/OK commits
    // the draft to the document, while Cancel still discards it.
    if(type==='cut')document.execCommand('delete');
    clipboardNotice(entry,notice);
  });
}
