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
export function writeNativeTemplate(current){
  const artifact=layoutTemplate(current);
  applyLayoutTemplate(current,artifact);
  const d=artifact.layout,margins=paperMargins(d.paper),warnings=[
    'Experimental native template: Windows opening, fonts and printed geometry still need verification.',
    'Layout only: text, images, annotation text, numbering starts, fonts, automatic marks and print options are not included. Keep a full web save.'
  ];
  let rounded=false;
  const integer=value=>{const n=Math.round(value);if(Math.abs(n-value)>1e-8)rounded=true;return String(n);};
  const decimal=value=>{const text=value.toFixed(6);if(Math.abs(+text-value)>1e-9)rounded=true;return text;};
  const flag=value=>value?'1':'0';
  const lines=['; PechaMaker Template file.  Pecha layout control settings.','; WARNING, whitespace is not forgiven.',';','','[File Version 0.1]'];
  const section=(name,values)=>{lines.push('','['+name+']');for(const [key,value]of Object.entries(values))lines.push(key+'='+value);};
  section('PageSetup',{
    PechaMode:flag(d.pecha),'PaperSize.x':integer(d.paper.width*1000),'PaperSize.y':integer(d.paper.height*1000),
    PageOrientation:d.paper.width>d.paper.height?'2':'1',
    ...Object.fromEntries(['left','right','top','bottom'].map(side=>['PageMargin.'+side,integer(margins[side]*1000)])),
    PechaPagesPerSheet:integer(d.placement.count),PechaPagesCentered:flag(d.placement.center)
  });
  section('LineControl',{TibFontAdj:decimal(d.line.raise),TabWidth:decimal(d.line.tab),LineHeight:decimal(d.line.height),BaseLnAdjTM:decimal(d.line.baseline)});
  section('PechaControl',{PechaHeight:decimal(d.height),PechaboxDLT:decimal(d.doubleGap)});
  section('PechaAnnotation',{
    AnnoOutLeftSpace:decimal(d.annotations.outsideLeft),AnnoOutRightSpace:decimal(d.annotations.outsideRight),
    FolioNumInset:decimal(d.folio.inset),FolioNumPtSz:integer(d.folio.size/.75),
    PageNumInset:decimal(d.number.inset),PageNumPtSz:integer(d.number.size),PageNumCenter:flag(d.number.position==='center'),PageNumAngle:integer(d.number.angle)
  });
  for(const [i,kind]of ['title','fancy','body'].entries()){
    const t=d.types[kind];
    section('Type_'+i,{
      PageType:kind[0].toUpperCase()+kind.slice(1),EndPage:integer(i===0?d.counts.title:i===1?d.counts.title+d.counts.fancy:65535),
      LinesPerPage:integer(t.lines),LineHeight:decimal(t.lineHeight),BaseLineAdj:decimal(t.top),MarginSide:decimal(t.side),
      BoxLinestyle:String(['none','single','double'].indexOf(t.style)),BoxColor:'0x'+t.color.slice(1).match(/../g).reverse().join('').toUpperCase(),
      SideBoxIn:decimal(t.inner),SideBoxOut:decimal(t.outer),InBoxEn:flag(t.insideOn),InBox:decimal(t.inside),OutBoxEn:'0',OutBox:'0.000000'
    });
  }
  if(rounded)warnings.push('Some values were rounded to native precision: paper and margins use thousandths of an inch, number sizes use whole native points, and spacing uses six decimals.');
  if(current.volume?.sections.length)warnings.push('Per-text sections, labels and count overrides are not exported; this template uses the global title and opening-page counts.');
  const text=lines.join('\r\n')+'\r\n';
  readNativeTemplate(text,current); // Rounded output must still be valid before download.
  return {text,warnings};
}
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
