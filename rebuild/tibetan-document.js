import {newDocument} from './document.js';
export const prayerSource = 'dorje-chang-tungma-lotsawa-house';
export function tibetanDocument({title = '', body, name = 'Untitled'}) {
  const d = newDocument();
  d.name = name; d.font = 'Jomolhari'; d.size = 23;
  d.compact = true; d.hints = false; d.marginsVisible = false;
  d.textStyles.baseSize = 23;
  d.textStyles.roles.heading = {font:'Jomolhari', scale:122, bold:false};
  d.paper = {width:11.69, height:8.27, margin:0.3, margins:{left:0.3,right:0.3,top:0,bottom:0}};
  d.height = 2.55; d.doubleGap = 0.03;
  d.placement = {count:3, center:true};
  d.counts = {title:title ? 1 : 0, fancy:0};
  for (const [kind, type] of Object.entries(d.types)) Object.assign(type, {
    lines:kind === 'title' ? 2 : 4, lineHeight:0.44, top:kind === 'title' ? 1.25 : 0.7,
    outer:0.55, inner:0.2, insideOn:true, inside:0.3,
  });
  d.number.angle = -90; d.number.font = 'Georgia';
  const p = (text, role) => {
    const el = document.createElement('p');
    el.dataset.textStyle = role;
    el.textContent = text;
    if (!text) el.append(document.createElement('br'));
    if (role === 'heading') el.style.textAlign = 'center';
    return el.outerHTML;
  };
  d.html = (title ? p(title, 'heading') + '<p data-hard-break="true"><br></p>' : '') +
    body.split(/\r?\n/).map(line => p(line, 'main')).join('');
  return d;
}
export function prayerExample() {
  // Interpret only the known example's fixed wrapper; the public prayer is unchanged.
  const [title, body] = SAMPLE_TEXT.slice('{c}{28}'.length).split('\n\n{page}{j}{size}');
  const d = tibetanDocument({title, body, name:'Dorje Chang Tungma'});
  d.source = prayerSource;
  return d;
}
