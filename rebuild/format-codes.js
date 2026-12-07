import {sanitizeHTML, primaryFont} from './document.js';
import {nativeGlyphAttribute} from './native-glyphs.js';
import {styleDetachedText} from './dpr-settings.js';
import {nativeFormatCodes,nativeCaretBoundary,nativeSourceMap} from './native-format-codes.js';
import {nativeTextInsertion,nativePaletteInsertion,nativeStyledTextInsertion,nativeTextDeletion,nativeTextReplacement,nativeCollapsedFont,nativeCaretFontStyle,nativeEndFontState} from './native-body-edit.js';

const properties = [['font','FN','Font name'],['size','FS','Font size'],['bold','FB','Bold'],
  ['italic','FI','Italic'],['underline','FU','Underline'],['strike','FO','Strikeout'],['color','FC','Font color']];
const alignment = {left:'AL',start:'AL',right:'AR',end:'AR',center:'AC',justify:'AF'};
const compare = (a,b) => a.block-b.block || a.offset-b.offset || (a.breaks||0)-(b.breaks||0);
const signatureOf=doc=>JSON.stringify([doc.html,doc.font,doc.size,doc.textStyles,doc.volume,doc.nativeBody]);

// Prefer validated retained native order. Other documents use effective web
// changes; that fallback cannot reconstruct redundant original commands.
export function formatCodes(doc) {
  const native=nativeFormatCodes(doc,sanitizeHTML);if(native)return native;
  const host=document.createElement('div');
  host.style.cssText='position:fixed;left:-100000px;visibility:hidden;pointer-events:none;color:black;text-align:left';
  host.style.fontFamily=doc.font;host.style.fontSize=doc.size+'pt';
  host.innerHTML=sanitizeHTML(doc.html);document.body.append(host);
  styleDetachedText(host,doc);
  function style(element) {
    const s=getComputedStyle(element);let underline=false,strike=false;
    for(let n=element;n&&n!==host;n=n.parentElement){const d=getComputedStyle(n).textDecorationLine;underline ||= d.includes('underline');strike ||= d.includes('line-through');}
    return {font:primaryFont(s.fontFamily),size:Math.round(parseFloat(s.fontSize)*750)/1000,
      bold:+s.fontWeight>=600,italic:/italic|oblique/.test(s.fontStyle),underline,strike,color:s.color};
  }
  const events=[];let previous=style(host),align='AL',mark,stacks;
  const add=(code,label,value)=>events.push({code,label,value,mark:{...mark}});
  function changes(element) {
    const next=style(element);
    for(const [key,code,label] of properties)if(next[key]!==previous[key])add(code,label,next[key]);
    previous=next;
  }
  function walk(node) {
    if(node.nodeType===Node.TEXT_NODE){
      if(!node.length)return;
      changes(node.parentElement);
      for(let i=0;i<node.length;i++) {
        const stack=stacks.get(mark.offset+':'+mark.breaks);
        if(stack)add('ST','Stack character',stack);
        if(node.data[i]==='\t')add('HT','Tab');
        else if(/[\n\r\u2028\u2029]/.test(node.data[i]))add('HR','Line break');
        mark.offset++;
      }
      return;
    }
    if(node.nodeType!==Node.ELEMENT_NODE)return;
    if(node.hasAttribute('data-inline-image')){mark.offset++;return;}
    if(node.dataset.hardShad==='true'){changes(node);add('HS','Hard shad');mark.offset+=node.textContent.length;return;}
    if(node.tagName==='BR'){add('HR','Line break');mark.breaks++;return;}
    for(const child of node.childNodes)walk(child);
  }
  try {
    [...host.children].forEach((p,block,all)=>{
      mark={block,offset:0,breaks:0};stacks=new Map();
      // Only retained, validated native ST records create stack-code stops.
      // A Unicode stack or an ordinary subfont byte is not evidence of ST.
      for(const span of p.querySelectorAll('span[data-native-glyphs]')){
        if(span.querySelector('br,[data-inline-image],[data-hard-shad],[data-native-glyphs]'))continue;
        const attr=nativeGlyphAttribute(span.dataset.nativeGlyphs,span.textContent);if(!attr)continue;
        const source=JSON.parse(attr),prefix=document.createRange();prefix.selectNodeContents(p);prefix.setEndBefore(span);
        let offset=prefix.toString().length;const breaks=prefix.cloneContents().querySelectorAll('br').length;
        for(const glyph of source.glyphs){
          if(Array.isArray(glyph))stacks.set(offset+':'+breaks,`${source.font} · byte ${glyph[3]}`);
          offset+=Pxp.nativeGlyphSource({...source,glyphs:[glyph]},LEGACY_TABLE).text.length;
        }
      }
      if(p.dataset.sectionStart){add('HP','Text boundary');return;}
      if(p.dataset.hardBreak){add('HP','Page break');return;}
      const next=alignment[getComputedStyle(p).textAlign]||'AL';
      if(next!==align){add(next,'Alignment',getComputedStyle(p).textAlign);align=next;}
      const empty=p.childNodes.length===1&&p.firstChild.nodeName==='BR';
      if(empty||!p.childNodes.length)changes(p);else walk(p);
      // The placeholder BR in an empty paragraph is not an extra return.
      if(empty)mark.breaks=1;
      if(block<all.length-1&&!all[block+1].dataset.hardBreak)add('HR','Paragraph break');
    });
    return events;
  } finally {host.remove();}
}

export class FormatNavigation {
  constructor(editor, notify) {
    this.editor=editor;this.notify=notify;this.reset();
    editor.nativeTextEdit=text=>this.replaceText(text);
    editor.nativePaletteEdit=(name,byte,text)=>this.insertPalette(name,byte,text);
    editor.nativeFontChoice=(style,beforeChange)=>this.formatCollapsed(style,beforeChange);
    editor.nativeCaretStyle=()=>this.caretStyle();
    editor.nativeSourceCaretStyle=()=>this.caretStyle(true);
    editor.root.addEventListener('pointerdown',()=>this.reset());
    editor.root.addEventListener('compositionstart',()=>this.reset());
    editor.root.addEventListener('beforeinput',event=>this.transact(event),true);
    editor.root.addEventListener('beforeinput',()=>this.reset());
    editor.root.addEventListener('keydown',e=>{
      if(['Control','Meta','Shift','Alt'].includes(e.key))return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.isComposing&&e.keyCode!==229)return;
      // Opening Character Select does not move the caret. Keep the same source
      // affinity as the Insert menu, including adjacent same-position codes.
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='i'&&!e.isComposing&&e.keyCode!==229)return;
      // Copy is read-only; keep the precise native side of adjacent codes.
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='c'&&!editor.composing&&!e.isComposing&&e.keyCode!==229)return;
      // Save and opening Print/Font leave the caret unchanged, like their menus.
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&['s','p','t'].includes(e.key.toLowerCase())&&!editor.composing&&!e.isComposing&&e.keyCode!==229)return;
      if(this.cursor?.nativeTokenId&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(e.key.length===1||['Backspace','Delete'].includes(e.key)))return;
      if(!((e.ctrlKey||e.metaKey)&&['<','>',',','.'].includes(e.key)))this.reset();
    });
  }
  reset(){this.cursor=null;}
  caretStyle(includeStack=false) {
    const e=this.editor,c=this.cursor,s=e.selection()||e.savedSelection;
    if(!e.doc?.nativeBody||e.lockedKeyboard||e.typeover||e.rendering||!s||compare(s.anchor,s.focus)!==0)return null;
    const doc={...e.doc,html:e.collect()};
    if(c?.nativeTokenId&&c.doc===e.doc&&c.signature===signatureOf(doc)&&compare(s.focus,c.mark)===0)
      return c.fontChoice||includeStack&&c.events?.[c.index]?.code==='ST'?nativeCaretFontStyle(doc,c.nativeTokenId):null;
    return nativeEndFontState(doc,s.focus)?.style??null;
  }
  formatCollapsed(style,beforeChange) {
    const e=this.editor,c=this.cursor,s=e.selection()||e.savedSelection;
    if(!e.doc.nativeBody||e.lockedKeyboard||e.typeover||e.composing||e.composition||e.rendering||!s||compare(s.anchor,s.focus)!==0)return false;
    const doc={...e.doc,html:e.collect()};
    const id=c?.nativeTokenId&&c.doc===e.doc&&c.signature===signatureOf(doc)&&compare(s.focus,c.mark)===0?c.nativeTokenId:
      nativeCaretBoundary(doc,s.focus,sanitizeHTML)||nativeEndFontState(doc,s.focus)?.tokenId;
    if(!id)return false;
    const next=nativeCollapsedFont(doc,id,style);if(!next)return false;
    if(next.html===e.doc.html&&JSON.stringify(next.nativeBody)===JSON.stringify(e.doc.nativeBody))return true;
    beforeChange?.();e.formatSelection=null;e.pendingFormat=null;
    e.doc.html=next.html;e.doc.nativeBody=next.nativeBody;
    e.render(e.doc,{anchor:next.mark,focus:next.mark});
    this.cursor={signature:signatureOf(e.doc),index:next.index,mark:next.mark,events:next.events,doc:e.doc,nativeTokenId:next.nativeTokenId,fontChoice:true};
    e.onChange();return true;
  }
  historyState(selection) {
    const e=this.editor,c=this.cursor;
    if(!e.doc.nativeBody||!selection||!c&&!e.formatSelection)return null;
    const doc={...e.doc,html:e.collect()};
    const signature=signatureOf(doc),affinity=e.selectedFormatAffinity(selection);
    const cursor=c?.nativeTokenId&&c.doc===e.doc&&c.signature===signature&&
      compare(selection.anchor,selection.focus)===0&&compare(selection.focus,c.mark)===0?
      {nativeTokenId:c.nativeTokenId,mark:{...c.mark},fontChoice:!!c.fontChoice}:null;
    return cursor||affinity?{signature,cursor,affinity:affinity?{...affinity}:null}:null;
  }
  restoreHistoryState(state,selection) {
    this.reset();const e=this.editor;e.formatSelection=null;
    if(!state||!selection||state.signature!==signatureOf(e.doc))return;
    const map=nativeSourceMap(e.doc,sanitizeHTML);if(!map)return;
    const matches=(id,mark)=>map.positions.some(p=>p.nativeTokenId===id&&compare(p.mark,mark)===0);
    const c=state.cursor;
    if(c&&compare(selection.anchor,selection.focus)===0&&compare(selection.focus,c.mark)===0&&matches(c.nativeTokenId,c.mark)){
      this.cursor={signature:state.signature,doc:e.doc,nativeTokenId:c.nativeTokenId,mark:{...c.mark},events:map.events,index:map.events.findIndex(x=>x.nativeTokenId===c.nativeTokenId),fontChoice:!!c.fontChoice};
    }
    const a=state.affinity,[start,end]=compare(selection.anchor,selection.focus)<0?[selection.anchor,selection.focus]:[selection.focus,selection.anchor];
    if(a&&compare(start,end)!==0&&a.signature===JSON.stringify(e.doc.nativeBody)&&matches(a.startId,start)&&matches(a.endId,end)){
      e.rememberFormatSelection({selectionAffinity:{...a}},selection);
    }
  }
  prepare(inputType,text,typed=false) {
    const e=this.editor,c=this.cursor;
    if(!e.doc.nativeBody||e.composing||e.composition||e.rendering||e.lockedKeyboard||e.typeover)return null;
    const pending=e.pendingTypingStyle();
    if(pending&&inputType!=='insertText')return null;
    const selection=e.selection();
    if(!selection)return;
    const doc={...e.doc,html:e.collect()};let next;
    if(compare(selection.anchor,selection.focus)!==0){
      if(pending)return null;
      const replacement=inputType==='insertText'?text:'';
      next=nativeTextReplacement(doc,selection.anchor,selection.focus,replacement,replacement===''||typed?e.selectedFormatAffinity(selection):null);
    }else{
      const tokenId=c?.nativeTokenId&&c.doc===e.doc&&c.signature===signatureOf(doc)&&compare(selection.focus,c.mark)===0?c.nativeTokenId:nativeCaretBoundary(doc,selection.focus,sanitizeHTML)||nativeEndFontState(doc,selection.focus)?.tokenId;
      if(!tokenId)return;
      next=inputType==='insertText'?(pending?nativeStyledTextInsertion(doc,tokenId,text,pending):nativeTextInsertion(doc,tokenId,text)):nativeTextDeletion(doc,tokenId,inputType==='deleteContentBackward'?-1:1);
    }
    return next?{next,selection}:null;
  }
  commit({next,selection}) {
    const e=this.editor;
    e.beforeChange?.(selection);
    e.formatSelection=null;
    e.doc.html=next.html;e.doc.nativeBody=next.nativeBody;
    e.render(e.doc,{anchor:next.mark,focus:next.mark});e.onChange();
    this.cursor={signature:signatureOf(e.doc),index:next.index,mark:next.mark,events:next.events,doc:e.doc,nativeTokenId:next.nativeTokenId};
  }
  replaceText(text) {
    const change=this.prepare('insertText',text);if(!change)return false;
    this.commit(change);return true;
  }
  insertPalette(name,byte,text) {
    const e=this.editor,c=this.cursor,selection=e.selection();
    if(!e.doc.nativeBody||e.composing||e.composition||e.rendering||e.lockedKeyboard||e.typeover||e.pendingTypingStyle()||!selection||compare(selection.anchor,selection.focus)!==0)return false;
    const doc={...e.doc,html:e.collect()};
    const id=c?.nativeTokenId&&c.doc===e.doc&&c.signature===signatureOf(doc)&&compare(selection.focus,c.mark)===0?c.nativeTokenId:
      nativeCaretBoundary(doc,selection.focus,sanitizeHTML)||nativeEndFontState(doc,selection.focus)?.tokenId;
    if(!id)return false;
    const next=nativePaletteInsertion(doc,id,name,byte,text);if(!next)return false;
    this.commit({next,selection});return true;
  }
  transact(event) {
    if(!event.cancelable||event.isComposing||!['insertText','deleteContentBackward','deleteContentForward'].includes(event.inputType))return;
    const change=this.prepare(event.inputType,event.data,true);if(!change)return;
    event.preventDefault();event.stopImmediatePropagation();this.commit(change);
  }
  move(direction) {
    const e=this.editor,selection=e.selection()||e.savedSelection;
    const doc={...e.doc,html:e.collect()},signature=signatureOf(doc);
    const cached=this.cursor?.signature===signature&&this.cursor.doc===e.doc&&this.cursor.index>=0;
    const events=cached?this.cursor.events:formatCodes(doc);
    if(!events.length){this.reset();this.notify('No formatting changes or break codes in this document.');return;}
    const caret=selection?(direction>0?selection.focus:selection.anchor):{block:0,offset:0,breaks:0};
    const continuing=cached&&caret&&(!selection||compare(selection.anchor,selection.focus)===0)&&compare(caret,this.cursor.mark)===0;
    let index;
    if(continuing)index=this.cursor.index+direction;
    else if(direction>0)index=events.findIndex(event=>compare(event.mark,caret)>=0);
    else index=events.findLastIndex(event=>compare(event.mark,caret)<=0);
    if(index<0||index>=events.length){this.notify(direction>0?'No next format code.':'No previous format code.');return;}
    const event=events[index];e.restore({anchor:event.mark,focus:event.mark});
    this.cursor={signature,index,mark:event.mark,events,doc:e.doc,nativeTokenId:event.nativeTokenId};
    const node=getSelection().focusNode;
    (node?.nodeType===Node.ELEMENT_NODE?node:node?.parentElement)?.scrollIntoView({block:'nearest',inline:'nearest'});
    const value=event.value===undefined?'':typeof event.value==='boolean'?event.value?' on':' off':': '+event.value+(event.code==='FS'?' pt':'');
    this.notify(`${event.code} — ${event.label}${value} (${index+1} of ${events.length})`);
  }
}
