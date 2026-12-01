// Match the documented/static width-first warning order. Thresholds use web
// physical dimensions at initial100% scale; native device-unit rounding is open.
export function imageSizeWarning(asset, kind, lineWidth, lineHeight, pechaHeight) {
  const width=asset.width/asset.dpiX*96,height=asset.height/asset.dpiY*96;
  if(width>lineWidth/(kind==='page'?2:1))
    return kind==='page'?'This image is wider than half the current text line. Continue to image adjustments?':'This image is wider than the current text line. Continue to image adjustments?';
  if(height>(kind==='page'?pechaHeight:2*lineHeight))
    return kind==='page'?'This image is taller than the pecha. Continue to image adjustments?':'This image is more than twice the current line height. Continue to image adjustments?';
  return '';
}
