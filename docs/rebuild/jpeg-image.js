// Bounded JPEG input. Assets remain PNG, with physical density encoded as pHYs.
// JFIF: https://www.w3.org/Graphics/JPEG/jfif3.pdf
// EXIF IFD0 tag definitions: https://www.w3.org/2003/12/exif/
export function jpegInfo(bytes) {
  const fail=()=>{throw Error('The JPEG file is incomplete or invalid.');};
  if(bytes.length<4||bytes[0]!==255||bytes[1]!==216)fail();
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  let width,height,jfif=null,exif=null,sawScan=false,ended=false,at=2;
  const density=(x,y)=>{
    if(![x,y].every(n=>Number.isFinite(n)&&n>=10&&n<=2400))throw Error('JPEG density must be between 10 and 2400 DPI.');
    return {dpiX:x,dpiY:y};
  };
  const same=(a,b)=>Math.abs(a.dpiX-b.dpiX)<.03&&Math.abs(a.dpiY-b.dpiY)<.03;
  while(at<bytes.length){
    if(bytes[at++]!==255)fail();
    while(bytes[at]===255)at++;
    const marker=bytes[at++];
    if(marker===217){ended=true;break;}
    if(marker===0||marker===216||marker===undefined||marker>=208&&marker<=215)fail();
    if(at+2>bytes.length)fail();
    const len=v.getUint16(at),start=at+2,end=at+len;
    if(len<2||end>bytes.length)fail();
    const tag=(s)=>s.split('').every((c,i)=>start+i<end&&bytes[start+i]===c.charCodeAt(0));
    if(marker===224&&tag('JFIF\0')){
      if(len<16)fail();
      const unit=bytes[start+7],x=v.getUint16(start+8),y=v.getUint16(start+10);
      if(unit===0){if(!x||x!==y)throw Error('JPEG non-square pixel ratios are not supported. Convert this image to PNG first.');}
      else if(unit===1||unit===2){const d=density(x*(unit===2?2.54:1),y*(unit===2?2.54:1));if(jfif&&!same(jfif,d))fail();jfif=d;}
      else fail();
      if(start+14+3*bytes[start+12]*bytes[start+13]>end)fail();
    }
    if(marker===225&&tag('Exif\0\0')){
      const t=start+6; if(t+8>end)fail();
      const little=bytes[t]===73&&bytes[t+1]===73;
      if(!little&&!(bytes[t]===77&&bytes[t+1]===77))fail();
      const u16=p=>{if(p<t||p+2>end)fail();return v.getUint16(p,little);};
      const u32=p=>{if(p<t||p+4>end)fail();return v.getUint32(p,little);};
      if(u16(t+2)!==42)fail();
      const offset=u32(t+4);if(offset<8)fail();
      const ifd=t+offset,count=u16(ifd);if(ifd+2+12*count+4>end)fail();
      const values=new Map();
      for(let i=0;i<count;i++){
        const p=ifd+2+12*i,key=u16(p);if(![0x112,0x11a,0x11b,0x128].includes(key))continue;
        if(values.has(key)||u32(p+4)!==1)fail();
        let value;
        if(key===0x112||key===0x128){if(u16(p+2)!==3)fail();value=u16(p+8);}
        else {if(u16(p+2)!==5)fail();const q=t+u32(p+8),den=u32(q+4);if(!den)fail();value=u32(q)/den;}
        values.set(key,value);
      }
      if(values.has(0x112)&&values.get(0x112)!==1)throw Error('JPEG rotation or mirroring metadata is not supported yet. Apply the orientation and save as PNG first.');
      if(values.has(0x11a)||values.has(0x11b)){
        const unit=values.get(0x128)??2;
        if(unit!==2&&unit!==3)throw Error('JPEG EXIF resolution units are unsupported. Convert this image to PNG first.');
        const factor=unit===3?2.54:1,d=density(values.get(0x11a)*factor,values.get(0x11b)*factor);
        if(exif&&!same(exif,d))fail();exif=d;
      }
    }
    if(marker>=192&&marker<=207&&![196,200,204].includes(marker)){
      if(![192,194].includes(marker))throw Error('Only baseline and progressive 8-bit JPEG images are supported.');
      if(len<8||bytes[start]!==8||![1,3].includes(bytes[start+5]))throw Error('Only grayscale and three-component 8-bit JPEG images are supported.');
      if(width!==undefined||len!==8+3*bytes[start+5])fail();
      height=v.getUint16(start+1);width=v.getUint16(start+3);
      if(!width||!height||width>16384||height>16384||width*height>16000000)throw Error('Image dimensions are too large. Use at most 16 million pixels.');
    }
    at=end;
    if(marker===218){
      if(!width)fail();sawScan=true;
      // Skip entropy bytes, stuffed FF00 and restart markers, preserving scan boundaries.
      while(at<bytes.length){
        if(bytes[at]!==255){at++;continue;}
        let next=at+1;while(bytes[next]===255)next++;
        if(bytes[next]===0||bytes[next]>=208&&bytes[next]<=215){at=next+1;continue;}
        break;
      }
    }
  }
  if(!width||!sawScan||!ended)fail();
  if(jfif&&exif&&!same(jfif,exif))throw Error('JPEG JFIF and EXIF densities disagree. Resolve the image resolution before importing.');
  return {width,height,...(exif||jfif||{dpiX:96,dpiY:96})};
}

export async function jpegPNG(bytes) {
  const info=jpegInfo(bytes);
  const image=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}));
  try {
    if(image.width!==info.width||image.height!==info.height)throw Error('JPEG decoded dimensions differ from its header.');
    const canvas=document.createElement('canvas');canvas.width=info.width;canvas.height=info.height;
    canvas.getContext('2d').drawImage(image,0,0);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob||blob.size>9000000)throw Error('Converted PNG is too large. Reduce the JPEG dimensions first.');
    return PechaImages.pngWithResolution(new Uint8Array(await blob.arrayBuffer()),{x:info.dpiX,y:info.dpiY});
  } finally {image.close();}
}
