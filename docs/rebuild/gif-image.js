// Single-raster GIF87a/89a validation before browser decoding.
// Format reference: https://www.w3.org/Graphics/GIF/spec-gif89a.txt
function validateLZW(data, minimum, pixels, colors, fail) {
  const clear=1<<minimum,end=clear+1,lengths=new Uint32Array(4096);
  for(let i=0;i<clear;i++)lengths[i]=1;
  let width=minimum+1,next=end+1,previous=-1,bit=0,count=0,started=false;
  while(bit+width<=data.length*8){
    let code=0;for(let n=0;n<width;n++,bit++)code|=((data[bit>>3]>>(bit&7))&1)<<n;
    if(!started&&code!==clear)fail();started=true;
    if(code===clear){width=minimum+1;next=end+1;previous=-1;continue;}
    if(code===end){if(count!==pixels)fail();return;}
    if(code<clear&&code>=colors)fail();
    let length;
    if(code<next)length=lengths[code];
    else if(code===next&&previous>=0)length=lengths[previous]+1;
    else fail();
    count+=length;if(!length||count>pixels)fail();
    if(previous>=0&&next<4096){lengths[next++]=lengths[previous]+1;if(next===(1<<width)&&width<12)width++;}
    previous=code;
  }
  fail();
}
export function gifInfo(bytes) {
  const fail=()=>{throw Error('The GIF file is incomplete or invalid.');};
  const need=(at,n)=>{if(at<0||at+n>bytes.length)fail();};
  need(0,13);const signature=String.fromCharCode(...bytes.subarray(0,6));
  if(!['GIF87a','GIF89a'].includes(signature))fail();
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),width=v.getUint16(6,true),height=v.getUint16(8,true);
  if(!width||!height||width>16384||height>16384||width*height>16000000)throw Error('Image dimensions are too large. Use at most 16 million pixels.');
  if(![0,49].includes(bytes[12]))throw Error('GIF non-square pixel ratios are not supported. Convert this image to PNG first.');
  const globalColors=bytes[10]&128?1<<((bytes[10]&7)+1):0;
  if(globalColors&&bytes[11]>=globalColors)fail();
  let at=13+globalColors*3,frames=0,control=false,transparent=null;need(0,at);
  function blocks(collect=false){
    const data=collect?new Uint8Array(bytes.length-at):null;let total=0;
    while(true){need(at,1);const length=bytes[at++];if(!length)break;need(at,length);if(data)data.set(bytes.subarray(at,at+length),total);total+=length;at+=length;}
    return data?.subarray(0,total);
  }
  while(at<bytes.length){
    const block=bytes[at++];
    if(block===59){if(frames!==1||control||at!==bytes.length)fail();return {width,height,dpiX:96,dpiY:96};}
    if(block===33){
      need(at,1);const label=bytes[at++];
      if(label===249){
        need(at,6);if(control||bytes[at]!==4||bytes[at+5]!==0||bytes[at+1]&224||(bytes[at+1]>>2&7)>3)fail();
        if(bytes[at+1]&2)throw Error('Interactive GIF images are unsupported. Save a static PNG first.');
        transparent=bytes[at+1]&1?bytes[at+4]:null;control=true;at+=6;
      }else if(label===254)blocks();
      else if(label===255){
        need(at,12);if(bytes[at++]!==11)fail();const app=String.fromCharCode(...bytes.subarray(at,at+11));at+=11;
        if(['NETSCAPE2.0','ANIMEXTS1.0'].includes(app))throw Error('Animated or looping GIF images are unsupported. Save the desired frame as PNG first.');
        blocks();
      }else throw Error('This GIF contains unsupported extensions. Save a static PNG first.');
      continue;
    }
    if(block!==44)fail();
    if(++frames>1)throw Error('Multi-image GIF files are unsupported. Save the desired frame as PNG first.');
    need(at,9);const left=v.getUint16(at,true),top=v.getUint16(at+2,true),w=v.getUint16(at+4,true),h=v.getUint16(at+6,true),packed=bytes[at+8];at+=9;
    if(!w||!h||left+w>width||top+h>height||packed&24)fail();
    const localColors=packed&128?1<<((packed&7)+1):0,colors=localColors||globalColors;
    if(!colors||transparent!==null&&transparent>=colors)fail();
    need(at,localColors*3+1);at+=localColors*3;const minimum=bytes[at++];if(minimum<2||minimum>8)fail();
    validateLZW(blocks(true),minimum,w*h,colors,fail);control=false;transparent=null;
  }
  fail();
}
export async function gifPNG(bytes) {
  const info=gifInfo(bytes),image=await createImageBitmap(new Blob([bytes],{type:'image/gif'}));
  try{
    if(image.width!==info.width||image.height!==info.height)throw Error('GIF decoded dimensions differ from its logical screen.');
    const canvas=document.createElement('canvas');canvas.width=info.width;canvas.height=info.height;canvas.getContext('2d').drawImage(image,0,0);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob||blob.size>9000000)throw Error('Converted PNG is too large. Reduce the GIF dimensions first.');
    return PechaImages.pngWithResolution(new Uint8Array(await blob.arrayBuffer()),{x:96,y:96});
  }finally{image.close();}
}
