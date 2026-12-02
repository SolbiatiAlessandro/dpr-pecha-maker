// Bounded Windows BITMAPINFOHEADER / BI_RGB input. All output is opaque PNG.
// https://learn.microsoft.com/en-us/previous-versions/dd183376(v=vs.85)
// https://learn.microsoft.com/en-us/windows/win32/gdi/bitmap-storage
export function decodeBMP(bytes) {
  const invalid = () => { throw Error('The BMP file is incomplete or invalid.'); };
  if (bytes.length < 54 || bytes[0] !== 66 || bytes[1] !== 77) invalid();
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v.getUint32(14, true) !== 40)
    throw Error('Only BMP files with a 40-byte Windows information header are supported. Convert this image to PNG first.');
  if (v.getUint32(30, true) !== 0)
    throw Error('Compressed and bitfield BMP images are not supported yet. Convert this image to PNG first.');
  const width = v.getInt32(18, true), signedHeight = v.getInt32(22, true), height = Math.abs(signedHeight);
  const bits = v.getUint16(28, true), offset = v.getUint32(10, true);
  if (![1, 4, 8, 16, 24, 32].includes(bits))
    throw Error('Only 1, 4, 8, 16, 24 and 32-bit uncompressed BMP images are supported.');
  if (width <= 0 || !height || width > 16384 || height > 16384 || width * height > 16000000)
    throw Error('Image dimensions are invalid or too large. Use at most 16 million pixels.');
  if (v.getUint16(26, true) !== 1 || v.getUint32(6, true) !== 0 || v.getUint32(2, true) !== bytes.length) invalid();
  const colors = v.getUint32(46, true) || (bits <= 8 ? 2 ** bits : 0);
  if (bits <= 8 && colors > 2 ** bits) invalid();
  const stride = Math.ceil(width * bits / 32) * 4, size = stride * height;
  if (offset < 54 + 4 * colors || offset + size !== bytes.length) invalid();
  const recordedSize = v.getUint32(34, true);
  if (recordedSize && recordedSize !== size) invalid();
  const density = at => {
    const ppm = v.getInt32(at, true);
    if (ppm === 0) return 96;
    const dpi = ppm * .0254;
    if (dpi < 10 || dpi > 2400) throw Error('BMP density must be between 10 and 2400 DPI, or zero for the web default.');
    return dpi;
  };
  const dpiX = density(38), dpiY = density(42);
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = offset + (signedHeight < 0 ? y : height - 1 - y) * stride;
    for (let x = 0; x < width; x++) {
      let source;
      if (bits <= 8) {
        const index = (bytes[row + Math.floor(x * bits / 8)] >> (8 - bits - x * bits % 8)) & ((1 << bits) - 1);
        if (index >= colors) invalid();
        source = 54 + index * 4;
      } else source = row + x * bits / 8;
      const target = (y * width + x) * 4;
      if (bits === 16) {
        // BI_RGB16 is RGB555, not RGB565. Its high bit is unused, not alpha.
        // Normalize the five-bit channels to full-range eight-bit PNG values.
        const word = v.getUint16(source, true);
        rgba[target] = Math.round(((word >> 10) & 31) * 255 / 31);
        rgba[target + 1] = Math.round(((word >> 5) & 31) * 255 / 31);
        rgba[target + 2] = Math.round((word & 31) * 255 / 31);
      } else {
        rgba[target] = bytes[source + 2];
        rgba[target + 1] = bytes[source + 1];
        rgba[target + 2] = bytes[source];
      }
      // RGBQUAD's reserved byte and BI_RGB32's high byte are not alpha.
      rgba[target + 3] = 255;
    }
  }
  return {width, height, dpiX, dpiY, rgba};
}

export async function bmpPNG(bytes) {
  const image = decodeBMP(bytes);
  const canvas = document.createElement('canvas');
  canvas.width = image.width; canvas.height = image.height;
  canvas.getContext('2d').putImageData(new ImageData(image.rgba, image.width, image.height), 0, 0);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob || blob.size > 9000000) throw Error('Converted PNG is too large. Reduce the BMP dimensions first.');
  return PechaImages.pngWithResolution(new Uint8Array(await blob.arrayBuffer()), {x:image.dpiX, y:image.dpiY});
}
