// Synthetic checker quadrants, with odd widths for packed pixels and row padding.
export const palette = [[174,34,53],[222,185,83],[30,100,180],[255,255,255]];
export function bmp({width=17,height=9,bits=24,topDown=false,x=6000,y=3000,fullPalette=false}={}) {
  const colors=bits<=8?(fullPalette?2**bits:Math.min(4,2**bits)):0;
  const stride=Math.ceil(width*bits/32)*4,offset=54+colors*4;
  const b=Buffer.alloc(offset+stride*height);
  b.write('BM');b.writeUInt32LE(b.length,2);b.writeUInt32LE(offset,10);b.writeUInt32LE(40,14);
  b.writeInt32LE(width,18);b.writeInt32LE(topDown?-height:height,22);b.writeUInt16LE(1,26);b.writeUInt16LE(bits,28);
  b.writeUInt32LE(stride*height,34);b.writeInt32LE(x,38);b.writeInt32LE(y,42);b.writeUInt32LE(fullPalette?0:colors,46);
  for(let i=0;i<colors;i++){const c=palette[i%4];b.set([c[2],c[1],c[0],0],54+i*4);}
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const index=((col<width/2?0:1)+(row<height/2?0:2))%(bits===1?2:4),c=palette[index];
    const at=offset+(topDown?row:height-1-row)*stride;
    if(bits<=8)b[at+Math.floor(col*bits/8)]|=index<<(8-bits-col*bits%8);
    else if(bits===16)b.writeUInt16LE((Math.round(c[0]*31/255)<<10)|(Math.round(c[1]*31/255)<<5)|Math.round(c[2]*31/255)|(col%2?0x8000:0),at+col*2);
    else b.set([c[2],c[1],c[0],...(bits===32?[col%2?77:0]:[])],at+col*bits/8);
  }
  return b;
}
