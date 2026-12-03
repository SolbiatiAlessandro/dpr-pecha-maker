import {bodyHTML} from './native-body.js';
import {captureNativeBody,normalizeNativeBody} from './native-body-records.js';
import {clone,loadDocument,sanitizeHTML} from './document.js';
import {readNativeAnnotationData,readNativeRichText} from './native-annotations.js';
import {applyAnnotationFile} from './annotation-file.js';
import {newYiGo} from './yi-go.js';
import {newDzogThik} from './dzog-thik.js';
import {newRinchen} from './rinchen-settings.js';
import {newTextStyles} from './dpr-settings.js';
import {readNativeImages} from './native-images.js';

// Validate framing independently before the shared decoder can interpret text.
function envelope(bytes){
  if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>12000000)throw Error('Choose a native .pxc file smaller than 12 MB.');
  const latin=new TextDecoder('iso-8859-1').decode(bytes),header=/^\.pxc 0\.6 0 u1 u2 u3 u4 (\d+) (-?\d+) (\d+) /.exec(latin);
  if(!header||+header[1]>8000000||+header[3]<1||+header[3]>256)throw Error('Not a supported native .pxc 0.6 file.');
  let at=header[0].length;
  for(let i=0;i<+header[3];i++){
    const m=/^(\d+) (\d+) ([^\0\r\n]+)\0/.exec(latin.slice(at));
    if(!m||+m[1]!==i||+m[2]>255||m[3].length>128)throw Error('Invalid native PXC font table.');
    at+=m[0].length;
  }
  const start=/^\r?\n\[START NON-BODY\]\r?\n/.exec(latin.slice(at));if(!start)throw Error('Invalid native PXC header separator.');at+=start[0].length;
  const seen=new Set(),lengths=new Map();let ended=false;
  while(at<bytes.length){
    const nl=latin.indexOf('\n',at);if(nl<0)break;
    const line=latin.slice(at,nl).replace(/\r$/,'');at=nl+1;
    if(line==='[END NON-BODY]'){ended=true;break;}
    if(!line)continue;
    const m=/^(?:iNiT )?([A-Za-z][A-Za-z0-9_.\[\]]*)=(.*)$/.exec(line);
    if(!m||seen.has(m[1]))throw Error('Invalid or duplicate native PXC setting.');
    const [,key,value]=m;seen.add(key);
    if(/(?:\.s|Stream)$/.test(key)){
      const lengthKey=key==='FolioRhinoStream'?'FolioRhinoLen':key+'len',n=lengths.get(lengthKey);
      if(value!==''||n===undefined||at+n>bytes.length)throw Error('Invalid native PXC text-stream length.');
      at+=n;if(bytes[at]===13)at++;if(bytes[at++]!==10)throw Error('Invalid native PXC text-stream separator.');
    }else if(/(?:slen|Len)$/.test(key)){
      if(!/^\d+$/.test(value)||+value>65536)throw Error('Native PXC annotation stream is too long.');lengths.set(key,+value);
    }
  }
  if(!ended)throw Error('Missing native PXC NON-BODY terminator.');
  for(const [key,n]of lengths)if(n>0&&!seen.has(key==='FolioRhinoLen'?'FolioRhinoStream':key.slice(0,-3)))throw Error('Missing native PXC text stream.');
  const parsed=Pxp.parse(bytes,LEGACY_TABLE);
  if(Object.keys(parsed.template).length||at+(+header[1])+(parsed.imageBlock?.length||0)!==bytes.length||parsed.body.length!==+header[1])throw Error('Native PXC body length or content-only framing is invalid.');
  let checksum=0,weight=100;for(const byte of parsed.body){checksum=Math.fround(checksum+weight);checksum=Math.fround(checksum+byte);checksum=Math.fround(checksum+Math.imul(byte,++weight));weight++;}
  if(!Number.isFinite(+header[2])||checksum!==+header[2])throw Error('Native PXC checksum does not match its body.');
  return parsed;
}
export function readNativeContent(bytes,current,name='Imported.pxc'){
  const parsed=envelope(bytes),v={...parsed.nonBody.values},raw={...parsed.nonBody.raw};
  const warnings=new Set(['Experimental native content import: compare fonts, automatic marks and pagination with Windows.']);
  const images=readNativeImages(parsed.imageBlock,warnings);
  if(Object.values(parsed.fonts).some(n=>Pxp.legacyFontName(n,LEGACY_TABLE)===null))warnings.add('Native font names are retained; unavailable fonts use browser fallbacks.');
  if(Object.values(parsed.fonts).some(n=>/^Tibetan(?:Classic|Chogyal)/i.test(n)))warnings.add('TibetanClassic/Chogyal conversion is provisional.');
  const doc=clone(current);delete doc.nativeBody;doc.volume.sections=[];doc.textStyles=newTextStyles();doc.fontCatalog={families:[],sizes:[]};
  doc.imageAssets=images.assets;doc.inlineImages=images.lines.map((p,i)=>({id:'native-inline-'+i,...p}));doc.pageImages=images.pages;
  doc.yiGo=newYiGo();doc.dzog=newDzogThik();doc.rinchen=newRinchen();
  function number(key,fallback){const value=v[key];delete v[key];if(value===undefined)return fallback;if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)||!Number.isFinite(+value))throw Error('Invalid native PXC '+key);return +value;}
  function flag(key,fallback){const n=number(key,+fallback);if(![0,1].includes(n))throw Error('Invalid native PXC '+key);return !!n;}
  if(flag('SkinnyNamcadEn',false))throw Error('Native narrow-namcad spacing is not supported yet. The current document is unchanged.');
  for(const [key,to,def]of [['AutoShadEn','enabled',true],['YangShadEn','yang',true],['IgnoreYigoShadEn','afterYigo',false],['TitleShadEn','titlePages',false]])doc.rinchen[to]=flag(key,def);
  doc.dzog.enabled=flag('DzogThikEn',false);doc.dzog.mode=flag('DzogThik_HpercentEn',false)?'percent':'inches';
  for(const [key,to]of [['DzogThik_HexactF','rise'],['DzogThik_Hpercent','percent'],['DzogThik_VLAdjF','leftUp'],['DzogThik_VRAdjF','rightUp']])doc.dzog[to]=number(key,doc.dzog[to]);
  doc.yiGo.enabled=flag('Yigo.en',true);doc.yiGo.fancy=flag('YigoStartFancy',true);doc.yiGo.title=flag('YigoStart2ndTitle',false);
  const imageYiGo=flag('YigoImageEn',false),yiGoIndex=number('YigoLineImageIndex',-1);number('Yigo.slen',0);
  if(imageYiGo){if(!Number.isInteger(yiGoIndex)||!images.lines[yiGoIndex])throw Error('Unresolved native yi-go image reference.');doc.yiGo.mode='image';doc.yiGo.image={...images.lines[yiGoIndex]};}
  doc.yiGo.html=readNativeRichText(raw['Yigo.s'],parsed,current,warnings,true);delete raw['Yigo.s'];
  if(doc.yiGo.enabled)warnings.add('Yi-go uses the web color preference; verify automatic mark colors against Windows.');
  Object.assign(doc.number,{start:1,title:false,firstTitle:true});Object.assign(doc.folio,{start:1,title:false,jyon:false,rhinoEnabled:false,rhinoHtml:''});
  const annotation=readNativeAnnotationData({...parsed,nonBody:{values:v,raw}},doc,warnings);
  annotation.annotations.annotations.outsideLeft=doc.annotations.outsideLeft;
  annotation.annotations.annotations.outsideRight=doc.annotations.outsideRight;
  const next=applyAnnotationFile(doc,annotation.annotations);next.html=bodyHTML(parsed,current,warnings,images);next.name=name.replace(/\.pxc$/i,'');
  if(current.volume.sections.length)warnings.add('Previous text-section boundaries were cleared because the body content was replaced.');
  const loaded=loadDocument(next),usedLines=new Set(loaded.inlineImages.map(p=>Number(p.id.slice('native-inline-'.length))));
  if(imageYiGo)usedLines.add(yiGoIndex);
  if(usedLines.size<images.lines.length||loaded.imageAssets.length<images.assets.length)warnings.add('Unreferenced native image records are omitted from the working document.');
  const retained=normalizeNativeBody(captureNativeBody(parsed,current.size),loaded,sanitizeHTML);
  if(retained)loaded.nativeBody=retained;
  else warnings.add('Original body command order is not retained for this content; native export rebuilds it from supported web formatting. Keep the original file.');
  return {doc:loaded,warnings:[...new Set([...annotation.warnings,...warnings])]};
}
