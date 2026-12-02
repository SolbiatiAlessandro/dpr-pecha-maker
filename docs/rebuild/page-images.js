import {bmpPNG} from './bmp-image.js';
import {gifPNG} from './gif-image.js';
import {jpegPNG} from './jpeg-image.js';
import { paperMargins } from "./paper.js";
export const boxSlots = [0, 1, 5, 6];
export const textSlots = [2, 4];
export function pngInfo(bytes) {
  if (bytes.length < 33 || ![137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)) throw Error('Choose a PNG image.');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v.getUint32(8) !== 13 || String.fromCharCode(...bytes.subarray(12,16)) !== 'IHDR') throw Error('Invalid PNG header.');
  const width = v.getUint32(16), height = v.getUint32(20);
  if (!width || !height || width > 16384 || height > 16384 || width * height > 16000000) throw Error('Image dimensions are too large. Use at most 16 million pixels.');
  let dpiX = 96, dpiY = 96;
  for (let at = 8; at + 12 <= bytes.length;) {
    const len = v.getUint32(at), end = at + len + 12;
    if (end > bytes.length) throw Error('The PNG file is incomplete.');
    const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    if (type === 'pHYs' && len === 9 && bytes[at + 16] === 1) {
      const x = v.getUint32(at + 8) * .0254, y = v.getUint32(at + 12) * .0254;
      if (x >= 10 && x <= 2400 && y >= 10 && y <= 2400) { dpiX = x; dpiY = y; }
    }
    if (type === 'IEND') return { width, height, dpiX, dpiY };
    at = end;
  }
  throw Error('The PNG file is incomplete.');
}
// Identical PNG bytes can carry different effective density after native import.
// Share only when both rendered dimensions will keep the same scale.
export function sameImageAsset(a, b) {
  return a.data === b.data && a.dpiX === b.dpiX && a.dpiY === b.dpiY;
}
export function normalizePageImages(input) {
  const assets = [], images = [];
  if (input.imageAssets !== undefined && !Array.isArray(input.imageAssets)) throw Error('Invalid image assets.');
  if (input.pageImages !== undefined && !Array.isArray(input.pageImages)) throw Error('Invalid page images.');
  if ((input.imageAssets?.length || 0) > 100 || (input.pageImages?.length || 0) > 500) throw Error('Too many page images.');
  for (const a of input.imageAssets || []) {
    if (!a || typeof a.id !== 'string' || !/^[\w-]+$/.test(a.id) || assets.some(x=>x.id===a.id) || typeof a.data !== 'string' || a.data.length > 12000000 || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(a.data)) throw Error('Invalid embedded PNG image.');
    const info = pngInfo(Uint8Array.from(atob(a.data.split(',')[1]), c=>c.charCodeAt(0)));
    const nativeDpi=a.nativeDpi;
    if(nativeDpi!==undefined){
      if(!nativeDpi||![nativeDpi.x,nativeDpi.y].every(n=>Number.isInteger(n)&&n>=10&&n<=2400))throw Error('Invalid native image density.');
      info.dpiX=nativeDpi.x;info.dpiY=nativeDpi.y;
    }
    assets.push({ id: a.id, data: a.data, ...info, ...(nativeDpi?{nativeDpi:{x:nativeDpi.x,y:nativeDpi.y}}:{}) });
  }
  for (const p of input.pageImages || []) {
    if (!p || typeof p.id !== 'string' || !/^[\w-]+$/.test(p.id) || images.some(x=>x.id===p.id) || !assets.some(a=>a.id===p.asset) || !Number.isInteger(p.page) || p.page < 1 || p.page > 9999 || ![...boxSlots, ...textSlots].includes(p.slot) || !Number.isFinite(p.scale) || p.scale < 20 || p.scale > 200 || !Number.isFinite(p.down) || Math.abs(p.down) > 30 || !Number.isFinite(p.inward) || Math.abs(p.inward) > 30) throw Error('Invalid page-image placement.');
    if (p.margin !== undefined && (!Number.isFinite(p.margin) || p.margin < 0 || p.margin > 30)) throw Error('Invalid margin to text.');
    images.push({ id:p.id, asset:p.asset, page:p.page, slot:p.slot, scale:p.scale, down:p.down, inward:p.inward, margin:p.margin ?? 0, ignoreDpi:p.ignoreDpi===true });
  }
  const inline = [];
  if (input.inlineImages !== undefined && !Array.isArray(input.inlineImages)) throw Error('Invalid inline images.');
  if ((input.inlineImages?.length || 0) > 500) throw Error('Too many inline images.');
  for (const p of input.inlineImages || []) {
    if (!p || typeof p.id !== 'string' || !/^[\w-]+$/.test(p.id) || inline.some(x=>x.id===p.id) || !assets.some(a=>a.id===p.asset) || !Number.isFinite(p.scale) || p.scale<10 || p.scale>200 || !Number.isFinite(p.above) || Math.abs(p.above)>30 || !Number.isFinite(p.space) || p.space<0 || p.space>3) throw Error('Invalid inline-image placement.');
    inline.push({id:p.id,asset:p.asset,scale:p.scale,above:p.above,space:p.space,addTibetan:p.addTibetan===true,ignoreDpi:p.ignoreDpi===true});
  }
  const yiGoAsset = input.yiGo?.image?.asset;
  if (yiGoAsset !== undefined && !assets.some(a=>a.id===yiGoAsset)) throw Error('Missing yi-go image asset.');
  const source=document.createElement('template');source.innerHTML=input.html || '';
  const used=[...source.content.querySelectorAll('[data-inline-image]')].map(e=>e.dataset.inlineImage);
  if (used.some(id=>!inline.some(p=>p.id===id))) throw Error('Missing inline-image placement.');
  const retained=inline.filter(p=>used.includes(p.id));
  return { imageAssets: assets.filter(a=>a.id===yiGoAsset||images.some(p=>p.asset===a.id)||retained.some(p=>p.asset===a.id)), pageImages: images, inlineImages: retained };
}
export function pageImageGeometry(doc, type, placement, asset) {
  const margins = paperMargins(doc.paper);
  const width = asset.width / (placement.ignoreDpi ? 96 : asset.dpiX) * placement.scale / 100;
  const height = asset.height / (placement.ignoreDpi ? 96 : asset.dpiY) * placement.scale / 100;
  const right = placement.slot > 3;
  const squeeze = doc.pecha && type.squeezeOn ? type.squeeze : 0;
  const inset = textSlots.includes(placement.slot) ? type.outer + type.inner : [1,5].includes(placement.slot) ? type.outer : 0;
  const edge = right ? doc.paper.width - margins.right - (doc.annotations?.outsideRight || 0) - inset - squeeze : margins.left + (doc.annotations?.outsideLeft || 0) + inset + squeeze;
  return { left: (edge + (right ? -width - placement.inward : placement.inward)) * 96,
    top: (margins.top + squeeze + placement.down) * 96, width: width * 96, height: height * 96 };
}
export async function importPNG(file) {
  if (file.size > 9000000) throw Error('Choose a PNG smaller than 9 MB.');
  return pngAsset(new Uint8Array(await file.arrayBuffer()));
}
export async function importImage(file) {
  if(file.size>9000000)throw Error('Choose a supported image smaller than 9 MB.');
  let bytes=new Uint8Array(await file.arrayBuffer());
  if(bytes[0]===255&&bytes[1]===216)bytes=await jpegPNG(bytes);
  else if(bytes[0]===66&&bytes[1]===77)bytes=await bmpPNG(bytes);
  else if(bytes[0]===71&&bytes[1]===73&&bytes[2]===70)bytes=await gifPNG(bytes);
  else if(bytes[0]!==137||bytes[1]!==80)throw Error('Choose a PNG, JPEG, single-image GIF or supported uncompressed BMP.');
  return pngAsset(bytes);
}
async function pngAsset(bytes) {
  const info=pngInfo(bytes);
  const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  image.close();
  const data = await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not read the image.'));reader.readAsDataURL(new Blob([bytes],{type:'image/png'}));});
  if(data.length>12000000)throw Error('Embedded PNG is too large. Reduce the image dimensions first.');
  return { id:crypto.randomUUID(), data, ...info };
}

// Fixed text attachments reserve a strip for the entire page text column.
// Multiple images on one edge use the widest reservation, rather than summing.
export function pageImageTextInsets(doc, type, page) {
  const insets = { left: 0, right: 0 };
  for (const p of doc.pageImages || []) {
    if (p.page !== page || !textSlots.includes(p.slot)) continue;
    const asset = doc.imageAssets.find(a => a.id === p.asset);
    if (!asset) continue;
    const { width } = pageImageGeometry(doc, type, p, asset);
    const side = p.slot === 2 ? 'left' : 'right';
    insets[side] = Math.max(insets[side], width + (p.inward + (p.margin || 0)) * 96);
  }
  return insets;
}
