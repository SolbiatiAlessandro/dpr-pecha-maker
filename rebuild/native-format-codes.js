import {normalizeNativeBody} from './native-body-records.js';

// Map retained source commands to the existing logical DOM bookmarks. This is
// source affinity for supported transactions; other edits use the visual document.
export function nativeSourceMap(doc,sanitize) {
  const source=normalizeNativeBody(doc.nativeBody,doc,sanitize);
  if(!source)return null;
  const fonts=Object.fromEntries(source.fonts.map((f,i)=>[i,f.name]));
  const charsets=Object.fromEntries(source.fonts.map((f,i)=>[i,f.charset]));
  const events=[],positions=[],blocks=[],glyphs=new Map();let current=null,font=0,blank=false;
  const open=()=>{if(!current){current={length:0,page:false};blocks.push(current);blank=false;}return current;};
  const mark=()=>({block:current?blocks.length-1:blocks.length,offset:current?.length||0,breaks:0});
  const add=(token,code,label,value,at=mark())=>events.push({code,label,value,mark:at,nativeTokenId:token.id});
  function textLength(id,byte){
    const key=id+':'+byte;
    if(!glyphs.has(key))glyphs.set(key,Pxp.decodeStream(Uint8Array.of(byte),fonts,LEGACY_TABLE,id,charsets).ev.filter(e=>e.t==='text').map(e=>e.s).join('').length);
    return glyphs.get(key);
  }
  for(let i=0;i<source.tokens.length;i++){
    const token=source.tokens[i],[c,op,a,b,d]=token.bytes;
    positions.push({nativeTokenId:token.id,mark:mark(),editable:c>=32});
    if(c===17){
      if(op===32){font=a;add(token,'FN','Native font name',`${fonts[a]} · charset ${charsets[a]}`);}
      else if(op===33)add(token,'FS','Native font size',b+256*d);
      else if(op===34)add(token,'FC','Font color','#'+[a,b,d].map(n=>n.toString(16).padStart(2,'0')).join(''));
      else if(op>=35&&op<=38)add(token,['FB','FI','FU','FO'][op-35],['Bold','Italic','Underline','Strikeout'][op-35],!!a);
      else if(op>=50&&op<=53)add(token,['AL','AR','AC','AF'][op-50],'Alignment',['left','right','center','justify'][op-50]);
      else if(op===72){open();add(token,'HT','Tab');current.length++;}
    }else if(c===20){open();add(token,'ST','Stack character',`${fonts[a]} · byte ${b}`);current.length+=textLength(a,b);}
    else if(c===9){open();add(token,'HT','Tab');current.length++;}
    else if(c===11){open();add(token,'HS','Hard shad');current.length++;}
    else if(c===10||c===13){
      open();const at=mark();if(!current.length)at.breaks=1;
      add(token,'HR','Paragraph break',undefined,at);current=null;blank=true;
      // Match the importer's single paragraph break for a CR/LF pair.
      if(c===13&&source.tokens[i+1]?.bytes.length===1&&source.tokens[i+1].bytes[0]===10)i++;
    }else if(c===12){
      if(blank)open();current=null;
      add(token,'HP','Page break');blocks.push({length:0,page:true});blank=false;
    }else open().length+=textLength(font,c);
  }
  if(blank||!blocks.length)open();
  positions.push({nativeTokenId:'end',mark:mark(),editable:source.tokens.at(-1)?.bytes[0]>=32||source.tokens.at(-1)?.bytes[0]===20});
  // Codes after a final page marker have no following text host. Anchor them
  // after its placeholder BR; retain their separate source IDs and order.
  for(const event of [...events,...positions])if(event.mark.block>=blocks.length){
    const last=blocks.at(-1);event.mark={block:blocks.length-1,offset:last.length,breaks:last.length?0:1};
  }
  return {events,positions};
}


export function nativeFormatCodes(doc,sanitize) {
  return nativeSourceMap(doc,sanitize)?.events??null;
}

// A visible caret does not distinguish multiple original codes at one offset.
// Infer only one ordinary-text/EOF boundary; Find Format Code supplies explicit
// affinity for ambiguous style positions.
export function nativeCaretBoundary(doc,mark,sanitize,allowStack=false) {
  const map=nativeSourceMap(doc,sanitize),positions=map?.positions;if(!positions)return null;
  const matches=positions.filter(p=>p.mark.block===mark.block&&p.mark.offset===mark.offset&&(p.mark.breaks||0)===(mark.breaks||0));
  if(matches.length!==1)return null;
  const point=matches[0];
  // Selected replacement separately validates complete grapheme endpoints.
  // Opt in only there; an ordinary collapsed ST caret retains its fallback.
  return point.editable||allowStack&&map.events.some(e=>e.nativeTokenId===point.nativeTokenId&&e.code==='ST')?point.nativeTokenId:null;
}
