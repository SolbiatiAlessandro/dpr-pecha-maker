import {layoutTemplate,applyLayoutTemplate} from './layout-template.js';
import {paperMargins} from './paper.js';

// Standalone PXT 0.1 INI contract, from documented template scope and the
// independently researched native writer. No body/font table is present.
const keys={
  'File Version 0.1':[],
  PageSetup:['PechaMode','PaperSize.x','PaperSize.y','PageOrientation','PageMargin.left','PageMargin.right','PageMargin.top','PageMargin.bottom','PechaPagesPerSheet','PechaPagesCentered'],
  LineControl:['TibFontAdj','TabWidth','LineHeight','BaseLnAdjTM'],
  PechaControl:['PechaHeight','PechaboxDLT'],
  PechaAnnotation:['AnnoOutLeftSpace','AnnoOutRightSpace','FolioNumInset','FolioNumPtSz','PageNumFIndex','PageNumInset','PageNumPtSz','PageNumCenter','PageNumAngle'],
};
const typeKeys=['PageType','EndPage','LinesPerPage','LineHeight','BaseLineAdj','MarginSide','BoxLinestyle','BoxColor','SideBoxIn','SideBoxOut','InBoxEn','InBox','OutBoxEn','OutBox'];
for(let i=0;i<3;i++)keys['Type_'+i]=typeKeys;
export function readNativeTemplate(text,current){
  if(typeof text!=='string'||text.length>128000||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text))throw Error('Native .pxt template is invalid or exceeds 128 KB.');
  const sections=Object.create(null);let section;
  for(const raw of text.replace(/^\uFEFF/,'').split(/\r\n|\n|\r/)){
    const line=raw.trim();if(!line||line.startsWith(';'))continue;
    const heading=/^\[([^\]]+)\]$/.exec(line);
    if(heading){section=heading[1];if(!Object.hasOwn(keys,section)||sections[section])throw Error('Native .pxt has an unsupported or repeated section: '+section);sections[section]=Object.create(null);continue;}
    const field=/^([^=]+)=(.*)$/.exec(line),key=field?.[1].trim();
    if(!section||!field||!keys[section].includes(key)||Object.hasOwn(sections[section],key))throw Error('Native .pxt has an unsupported, repeated or malformed setting.');
    sections[section][key]=field[2].trim();
  }
  if(!sections['File Version 0.1']||!sections.PageSetup||!sections.PechaControl)throw Error('Native .pxt requires File Version 0.1, PageSetup and PechaControl sections.');
  const warnings=['Experimental native layout import: compare fonts, baselines and printed geometry with the original.'];
  const artifact=layoutTemplate(current),d=artifact.layout;
  const number=(section,key)=>{
    const v=sections[section]?.[key];if(v===undefined)return undefined;
    if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)||!Number.isFinite(+v))throw Error('Invalid native .pxt number: '+key);
    return +v;
  };
  const integer=(s,k)=>{const v=number(s,k);if(v!==undefined&&!Number.isInteger(v))throw Error('Native .pxt '+k+' must be a whole number.');return v;};
  const choice=(s,k,values)=>{const v=integer(s,k);if(v!==undefined&&!values.includes(v))throw Error('Unsupported native .pxt '+k+'.');return v;};
  const put=(s,k,obj,key,scale=1,int=false)=>{const v=(int?integer:number)(s,k);if(v!==undefined)obj[key]=v*scale;};
  const flag=(s,k,obj,key)=>{const v=choice(s,k,[0,1]);if(v!==undefined)obj[key]=!!v;};
  const S='PageSetup';
  put(S,'PaperSize.x',d.paper,'width',.001,true);put(S,'PaperSize.y',d.paper,'height',.001,true);
  const orientation=choice(S,'PageOrientation',[1,2]);
  if(orientation===2&&d.paper.width<d.paper.height)[d.paper.width,d.paper.height]=[d.paper.height,d.paper.width];
  const margins=paperMargins(d.paper);
  for(const side of ['left','right','top','bottom'])put(S,'PageMargin.'+side,margins,side,.001,true);
  d.paper.margins=margins;
  flag(S,'PechaMode',d,'pecha');put(S,'PechaPagesPerSheet',d.placement,'count',1,true);flag(S,'PechaPagesCentered',d.placement,'center');
  for(const [key,to]of Object.entries({TibFontAdj:'raise',TabWidth:'tab',LineHeight:'height',BaseLnAdjTM:'baseline'}))put('LineControl',key,d.line,to);
  put('PechaControl','PechaHeight',d,'height');put('PechaControl','PechaboxDLT',d,'doubleGap');
  const A='PechaAnnotation';
  put(A,'AnnoOutLeftSpace',d.annotations,'outsideLeft');put(A,'AnnoOutRightSpace',d.annotations,'outsideRight');
  put(A,'FolioNumInset',d.folio,'inset');put(A,'FolioNumPtSz',d.folio,'size',.75,true);
  put(A,'PageNumInset',d.number,'inset');put(A,'PageNumPtSz',d.number,'size',1,true);
  const center=choice(A,'PageNumCenter',[0,1]);if(center!==undefined)d.number.position=center?'center':'bottom';
  const angle=choice(A,'PageNumAngle',[0,90]);if(angle!==undefined)d.number.angle=angle;
  const fontIndex=integer(A,'PageNumFIndex');if(fontIndex!==undefined){if(fontIndex<0)throw Error('Invalid native .pxt font index.');warnings.push('The template has no font table; the current number font is retained.');}
  const ends=[current.counts.title,current.counts.title+current.counts.fancy];
  for(const [i,kind]of ['title','fancy','body'].entries()){
    const s='Type_'+i,t=sections[s];if(!t)continue;
    if(t.PageType?.toLowerCase()!==kind)throw Error('Unsupported native .pxt page-type order.');
    const dest=d.types[kind],end=integer(s,'EndPage');
    if(end!==undefined){if(i===2&&end!==65535)throw Error('Native .pxt Body EndPage must be 65535.');if(i<2)ends[i]=end;}
    for(const [key,to]of Object.entries({LinesPerPage:'lines',LineHeight:'lineHeight',BaseLineAdj:'top',MarginSide:'side',SideBoxIn:'inner',SideBoxOut:'outer',InBox:'inside'}))put(s,key,dest,to,1,key==='LinesPerPage');
    flag(s,'InBoxEn',dest,'insideOn');
    const style=choice(s,'BoxLinestyle',[0,1,2]);if(style!==undefined)dest.style=['none','single','double'][style];
    if(t.BoxColor!==undefined){if(!/^0x[\da-f]{6}$/i.test(t.BoxColor))throw Error('Invalid native .pxt frame color.');dest.color='#'+t.BoxColor.slice(2).match(/../g).reverse().join('').toLowerCase();}
    if(choice(s,'OutBoxEn',[0,1])===1)throw Error('Native outer-box squeezing is not supported yet; layout not applied.');
    const squeeze=number(s,'OutBox');if(squeeze!==undefined&&squeeze<0)throw Error('Invalid native .pxt outer-box inset.');
    if(squeeze>0)warnings.push('An inactive outer-box squeeze value is not retained.');
  }
  d.counts={title:ends[0],fancy:ends[1]-ends[0]};
  if(current.volume?.sections.length)warnings.push('Texts in volume retain their own title and opening-page counts.');
  applyLayoutTemplate(current,artifact); // Validate atomically before any UI changes.
  return {template:artifact,warnings:[...new Set(warnings)]};
}
