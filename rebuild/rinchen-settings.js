export const newRinchen = () => ({enabled:false,yang:true,afterYigo:false,titlePages:false});
export function normalizeRinchen(value) {
  const result=newRinchen();
  if(value===undefined)return result;
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid Rinchen conversion settings.');
  for(const key of Object.keys(result))if(value[key]!==undefined){
    if(typeof value[key]!=='boolean')throw Error('Rinchen conversion choices must be true or false.');
    result[key]=value[key];
  }
  return result;
}

// Use current rendered prefixes, not merely enabled document settings. Image
// yi-go content cannot be classified, so conservatively skip its first line.
export function rinchenContext(editor, doc, line) {
  const page=editor.editors()[line.page]?.parentElement;
  if(!page)return null;
  const prefix=line.index===0?page.querySelector(':scope > .yi-go'):null;
  if(prefix&&doc.yiGo.mode==='image'&&!doc.rinchen.afterYigo)return null;
  return {pecha:doc.pecha,title:page.dataset.type==='title',
    yigoShad:!!prefix&&/[།༑༔]/u.test(prefix.textContent)};
}
