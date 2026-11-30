import {clone, loadDocument} from './document.js';

export const newDCTSettings=()=>({tibetanSize:28,latinSize:18,latinFont:'Times New Roman',diacriticSize:18,diacriticFont:'Times New Roman',remapDiacritics:true});
const bridge={defaultDoc:()=>({types:{},fontName:'Jomolhari'}),
  fontFamily:name=>typeof name==='string'&&name.trim()&&name.length<=128&&!/[;\x00-\x1f]/.test(name)?name:null};
export const validateDCTSettings=options=>Dct.importSettings({...newDCTSettings(),...options},bridge);
export function inspectDCT(bytes) {
  const {warnings,unknown}=Dct.read(bytes,bridge,LEGACY_TABLE,null,newDCTSettings());
  return {warnings:warnings.filter(w=>!w.startsWith("DCT source layout")),unknown};
}
export function importDCT(bytes,current,options,name='Imported.dct') {
  const settings=validateDCTSettings(options),doc=clone(current),root=document.createElement('div');
  if(doc.volume)doc.volume.sections=[];
  let paragraph=null,align='left',kind='tibetan',pending=[];
  const styles={tibetan:{fontFamily:'Jomolhari',fontSize:settings.tibetanSize*.75+'pt'},
    latin:{fontFamily:JSON.stringify(settings.latinFont),fontSize:settings.latinSize+'pt'},
    diacritic:{fontFamily:JSON.stringify(settings.diacriticFont),fontSize:settings.diacriticSize+'pt'}};
  function block(){if(!paragraph){paragraph=document.createElement('p');Object.assign(paragraph.style,styles[kind],{textAlign:align});root.append(paragraph);}return paragraph;}
  function flush(){if(!pending.length)return;const span=document.createElement('span');Object.assign(span.style,styles[kind]);span.textContent=pending.join('');block().append(span);pending=[];}
  const result=Dct.read(bytes,bridge,LEGACY_TABLE,null,settings,event=>{
    if(event.kind==='text'){if(event.fontKind!==kind){flush();kind=event.fontKind;}pending.push(event.text);return;}
    if(event.kind==='tab'){pending.push('\t');return;}
    flush();
    if(event.kind==='alignment'){align=event.align;if(paragraph)paragraph.style.textAlign=align;}
    else if(event.kind==='paragraph'){if(!block().childNodes.length)paragraph.append(document.createElement('br'));paragraph=null;}
    else if(event.kind==='page'){const p=document.createElement('p');p.dataset.hardBreak='true';root.append(p);paragraph=null;}
  });
  flush();
  doc.html=root.innerHTML||'<p><br></p>';doc.name=name.replace(/\.dct$/i,'');
  doc.fontCatalog={families:[],sizes:[]};doc.inlineImages=[];doc.pageImages=[];
  doc.imageAssets=doc.imageAssets.filter(a=>a.id===doc.yiGo.image?.asset);
  return {doc:loadDocument(doc),warnings:result.warnings,unknown:result.unknown};
}
