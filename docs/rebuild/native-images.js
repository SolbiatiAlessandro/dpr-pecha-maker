import {pngInfo} from './page-images.js';

const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n>>>0;});
function crc(bytes){let n=0xffffffff;for(const b of bytes)n=(n>>>8)^crcTable[(n^b)&255];return (n^0xffffffff)>>>0;}
const fields={
  IINFO:['imageOffset','usageCount','compSize','crc','dibWidth','dibHeight','dibXDPI','dibYDPI'],
  LIINFO:['iInfoIndex','ignoreImgDPI','scale','drawWidth','drawHeight','sideSp_float','yAdj_float','addTFA'],
  PIINFO:['iInfoIndex','ignoreImgDPI','scale','drawWidth','drawHeight','yAdj_float','xAdj_float','xMar_float','pageNbr','slot']
};
function integer(n,min,max,label){if(!Number.isInteger(n)||n<min||n>max)throw Error('Invalid native image '+label+'.');return n;}
function bounded(n,min,max,label){if(!Number.isFinite(n)||n<min||n>max)throw Error('Invalid native image '+label+'.');return n;}
function png(bytes,warnings){
  const info=pngInfo(bytes),v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let at=8,ended=false,data=false,density=null;
  while(at+12<=bytes.length){
    const n=v.getUint32(at),end=at+n+12;if(end>bytes.length)throw Error('Truncated native image PNG.');
    const type=String.fromCharCode(...bytes.subarray(at+4,at+8));
    if(crc(bytes.subarray(at+4,end-4))!==v.getUint32(end-4))throw Error('Native image PNG checksum mismatch.');
    if(type==='IHDR'&&at!==8)throw Error('Duplicate native image PNG header.');
    if(type==='IDAT')data=true;
    if(type==='pHYs'){
      if(density||n!==9)throw Error('Invalid native image PNG density.');
      density={x:v.getUint32(at+8),y:v.getUint32(at+12),unit:bytes[at+16]};
    }
    at=end;if(type==='IEND'){if(n)throw Error('Invalid native image PNG terminator.');ended=true;break;}
  }
  if(!data||!ended||at!==bytes.length)throw Error('Incomplete native image PNG or trailing data.');
  let x=72,y=72;
  if(density?.unit===1){x=Math.trunc(density.x*.0254)&65535;y=Math.trunc(density.y*.0254)&65535;}
  else warnings.add('A native PNG has no absolute density; its original 72 DPI default is retained.');
  if(!x||!y){x=y=96;warnings.add('Zero native PNG density uses the web 96 DPI fallback; compare with the original display.');}
  integer(x,10,2400,'horizontal DPI');integer(y,10,2400,'vertical DPI');
  // Native reload truncates PNG density to integer DPI. Preserve that geometry
  // separately from the unchanged PNG, whose pHYs may represent fractional DPI.
  return {...info,dpiX:x,dpiY:y,nativeDpi:{x,y}};
}
export function readNativeImages(block,warnings){
  const empty={assets:[],lines:[],pages:[]};if(!block)return empty;
  let at=0;
  function line(){const end=block.indexOf(10,at);if(end<0||end-at>256)throw Error('Invalid native image header line.');const s=String.fromCharCode(...block.subarray(at,end)).replace(/\r$/,'');at=end+1;return s;}
  if(line()!=='')throw Error('Invalid native image header separator.');
  const version=line();
  if(!['[START IMAGES] 1.0','[START IMAGES] 1.1'].includes(version))throw Error('Only native image records versions 1.0 and 1.1 are supported.');
  function count(key,max){const m=new RegExp('^'+key+'=(\\d+)$').exec(line());if(!m)throw Error('Missing native image '+key+'.');return integer(+m[1],0,max,key);}
  function records(key,kind,max){
    const rows=[];for(let i=0,n=count(key,max);i<n;i++){
      const row={};for(let j=0;j<fields[kind].length;j++){
        const m=/^([A-Za-z_]+)=(-?\d+(?:\.\d+)?)$/.exec(line());
        if(!m||!fields[kind].includes(m[1])||Object.hasOwn(row,m[1])||!Number.isFinite(+m[2]))throw Error('Invalid or duplicate native image field.');
        row[m[1]]=+m[2];
      }
      if(line()!==`[END ${kind} ${i}]`)throw Error('Invalid native image record index.');rows.push(row);
    }return rows;
  }
  let assets,lines,pages=[];
  if(version==='[START IMAGES] 1.0') {
    function binaryRecords(sizeKey,size,countKey,max,decode) {
      if(count(sizeKey,size)!==size)throw Error('Unsupported native1.0 image record size.');
      const n=count(countKey,max);
      if(at+n*size>block.length)throw Error('Truncated native1.0 image records.');
      const rows=[];
      for(let i=0;i<n;i++) {const v=new DataView(block.buffer,block.byteOffset+at,size);rows.push(decode(v));at+=size;}
      return rows;
    }
    assets=binaryRecords('ImageInfo_SizeOf',28,'ImageInfoCount',100,v=>({
      imageOffset:v.getUint32(0,true),usageCount:v.getUint16(4,true),compSize:v.getUint32(8,true),crc:v.getInt32(12,true),
      dibWidth:v.getInt32(16,true),dibHeight:v.getInt32(20,true),dibXDPI:v.getUint16(24,true),dibYDPI:v.getUint16(26,true)
    }));
    if(line()!=='')throw Error('Invalid native1.0 image record separator.');
    lines=binaryRecords('LineImageInfo_SizeOf',40,'LineImageInfoCount',1000,v=>({
      iInfoIndex:v.getUint16(0,true),ignoreImgDPI:v.getInt32(4,true),scale:v.getInt32(8,true),drawWidth:v.getInt32(12,true),drawHeight:v.getInt32(16,true),
      sideSp_float:v.getFloat64(20,true),yAdj_float:v.getFloat64(28,true),addTFA:v.getInt32(36,true)
    }));
    warnings.add('Legacy image format converted; save a full web copy. Native export upgrades images to format 1.1.');
  } else {
    assets=records('ImageInfoCount','IINFO',100);lines=records('LineImageInfoCount','LIINFO',1000);pages=records('PageImageInfoCount','PIINFO',500);
  }
  if(line()!=='')throw Error('Invalid native image payload separator.');
  const size=count('Images_totalBytes',12000000),payload=block.subarray(at);
  if(size!==payload.length)throw Error('Native image payload length mismatch.');
  let offset=0,pixels=0;
  const imageAssets=assets.map((a,i)=>{
    integer(a.imageOffset,0,size,'offset');integer(a.compSize,45,8000000,'size');integer(a.usageCount,0,65535,'usage count');integer(a.crc,-2147483648,2147483647,'CRC');
    integer(a.dibXDPI,0,65535,'cached DPI');integer(a.dibYDPI,0,65535,'cached DPI');
    if(a.imageOffset!==offset||offset+a.compSize>size)throw Error('Native image payload offsets overlap or leave gaps.');
    const bytes=payload.subarray(offset,offset+a.compSize);offset+=a.compSize;
    if(crc(bytes)!==(a.crc>>>0))throw Error('Native image payload checksum mismatch.');
    const info=png(bytes,warnings);if(a.dibWidth!==info.width||a.dibHeight!==info.height)throw Error('Native image dimensions do not match PNG.');
    pixels+=info.width*info.height;if(pixels>64000000)throw Error('Native images exceed the 64 million pixel import limit.');
    if(a.dibXDPI!==info.dpiX||a.dibYDPI!==info.dpiY)warnings.add('Embedded PNG density overrides native cached DPI, matching the original reload rule.');
    let text='';for(let j=0;j<bytes.length;j+=8192)text+=String.fromCharCode(...bytes.subarray(j,j+8192));
    return {id:'native-asset-'+i,data:'data:image/png;base64,'+btoa(text),...info};
  });
  if(offset!==size)throw Error('Unreferenced bytes in native image payload.');
  function placement(p,page=false){
    integer(p.iInfoIndex,0,assets.length-1,'asset reference');integer(p.ignoreImgDPI,0,1,'ignore-DPI flag');integer(p.scale,page?20:10,200,'scale');integer(p.drawWidth,0,2147483647,'drawing width');integer(p.drawHeight,0,2147483647,'drawing height');
    const base={asset:imageAssets[p.iInfoIndex].id,ignoreDpi:!!p.ignoreImgDPI,scale:p.scale};
    bounded(p.yAdj_float,-30,30,'vertical offset');
    if(!page){integer(p.addTFA,0,1,'Tibetan adjustment flag');bounded(p.sideSp_float,0,3,'side spacing');return {...base,above:p.yAdj_float,space:p.sideSp_float,addTibetan:!!p.addTFA};}
    integer(p.pageNbr,1,3000,'page number');if(![0,1,2,4,5,6].includes(p.slot))throw Error('Unsupported native page-image anchor.');
    bounded(p.xAdj_float,-30,30,'horizontal offset');bounded(p.xMar_float,0,30,'text margin');
    if(p.yAdj_float<.01||p.xAdj_float<.01)warnings.add('Native page-image offsets below 0.01 inch are raised to 0.01 inch, matching Windows reload.');
    return {...base,page:p.pageNbr,slot:p.slot,down:Math.max(.01,p.yAdj_float),inward:Math.max(.01,p.xAdj_float),margin:p.xMar_float};
  }
  warnings.add('Experimental native image import: compare image anchors, density, sizes and printed positions with Windows.');
  return {assets:imageAssets,lines:lines.map(p=>placement(p)),pages:pages.map((p,i)=>({id:'native-page-'+i,...placement(p,true)}))};
}
export async function verifyNativeImagePixels(doc){
  for(const asset of doc.imageAssets){
    let image;
    try{image=await createImageBitmap(new Blob([Uint8Array.from(atob(asset.data.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'}));if(image.width!==asset.width||image.height!==asset.height)throw Error('dimensions');}
    catch{throw Error('A native PNG image could not be decoded. The current document is unchanged.');}
    finally{image?.close();}
  }
}
