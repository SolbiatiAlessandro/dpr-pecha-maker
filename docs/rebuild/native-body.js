// Shared projection for import and validation of retained native body records.
export function bodyHTML(parsed,current,warnings,images){
  for(let i=0;i<parsed.body.length;i++){
    const b=parsed.body[i];
    if([17,19,20].includes(b)){if(i+5>=parsed.body.length||parsed.body[i+5]!==b)throw Error('Truncated native PXC format record.');if(b===19&&(parsed.body[i+1]!==127||parsed.body[i+2]!==127))throw Error('Unsupported native inline-image marker.');i+=5;}
  }
  const decoded=Pxp.decodeStream(parsed.body,parsed.fonts,LEGACY_TABLE,0,parsed.fontCharsets,{preserveGlyphs:true});
  decoded.warnings.forEach(w=>warnings.add(w));
  const root=document.createElement('div');let p=null,last=null,font=0,size=null,align='left',blank=false;
  const state={fontWeight:'400',fontStyle:'normal',textDecoration:'none',color:'#000000'},decor={underline:false,strike:false};
  function style(id){
    const name=parsed.fonts[id];if(!name)throw Error('Unresolved native PXC font reference.');
    const legacy=(Pxp.legacyFontName(name,LEGACY_TABLE)!==null);
    if (!legacy && Pxp.isSambhotaFont(name)) throw Error('Native Sambhota font '+name+' has no Unicode mapping. The current document is unchanged.');
    let family=legacy?'Jomolhari':name;
    if(/[;{}<>\x00-\x1f\x7f-\x9f]|url\s*\(|var\s*\(/i.test(family)){family='Times New Roman';warnings.add('An invalid native font name uses the serif fallback.');}
    const pt=size===null?current.size:size*(legacy?.75:1);
    if(pt<4||pt>144)throw Error('Native PXC text size is outside the supported 4–144 pt range.');
    if(size===null)warnings.add('Text without a stored size uses the receiving document body size.');
    return {...state,fontFamily:JSON.stringify(family),fontSize:pt+'pt'};
  }
  // Decorations belong to runs: putting the initial underline/strike on P
  // would paint through subsequent runs even after a native off code.
  function block(){if(!p){p=document.createElement('p');Object.assign(p.style,style(font),{textAlign:align,textDecoration:'none'});root.append(p);last=null;blank=false;}return p;}
  function finish(){if(p&&!p.childNodes.length){p.style.textDecoration=state.textDecoration;p.append(document.createElement('br'));}p=null;last=null;}
  function emit(text,id,hard=false,source=null){
    if(!text)return;const css=style(id),key=JSON.stringify(css),parent=block();
    if(hard){const span=document.createElement('span');Object.assign(span.style,css);span.dataset.hardShad='true';span.textContent='།';parent.append(span);last=null;return;}
    if(source){const span=document.createElement('span');Object.assign(span.style,css);span.dataset.nativeGlyphs=JSON.stringify(source);span.textContent=text;parent.append(span);last=null;return;}
    if(last?.key===key)last.node.firstChild.appendData(text);
    else{const span=document.createElement('span');Object.assign(span.style,css);span.textContent=text;parent.append(span);last={key,node:span};}
  }
  for(const e of decoded.ev){
    if(e.t==='text')emit(e.s,e.font,false,e.nativeSource);
    else if(e.t==='hardShad')emit('།',e.font,true);
    else if(e.t==='image'){
      if(!images.lines[e.index])throw Error('Unresolved native inline-image reference.');
      const span=document.createElement('span');span.dataset.inlineImage='native-inline-'+e.index;span.textContent='\ufffc';block().append(span);last=null;
    }
    else if(e.t==='hr'){block();finish();blank=true;}
    else if(e.t==='page'){if(blank){block();finish();}else finish();const mark=document.createElement('p');mark.dataset.hardBreak='true';mark.append(document.createElement('br'));root.append(mark);blank=false;}
    else if(e.t==='code'){
      if(e.op===0x20){if(!parsed.fonts[e.a])throw Error('Unresolved native PXC font reference.');font=e.a;}
      else if(e.op===0x21)size=e.b+256*e.d;
      else if(e.op===0x22)state.color='#'+[e.a,e.b,e.d].map(v=>v.toString(16).padStart(2,'0')).join('');
      else if(e.op===0x23)state.fontWeight=e.a?'700':'400';
      else if(e.op===0x24)state.fontStyle=e.a?'italic':'normal';
      else if(e.op===0x25||e.op===0x26){decor[e.op===0x25?'underline':'strike']=!!e.a;state.textDecoration=[decor.underline?'underline':'',decor.strike?'line-through':''].filter(Boolean).join(' ')||'none';}
      else if(e.op>=0x32&&e.op<=0x35){const next=['left','right','center','justify'][e.op-0x32];if(p&&p.textContent&&align!==next)warnings.add('A mid-paragraph native alignment change applies to the whole imported paragraph.');align=next;if(p)p.style.textAlign=align;}
      else if(e.op===0x48)emit('\t',font);
      else warnings.add('Unsupported native body format codes were ignored; compare formatting with the original.');
    }
  }
  if(blank)block();finish();return root.innerHTML||'<p><br></p>';
}
