import {setupAnnotationClipboard} from './annotation-clipboard.js';
import { paperMargins } from "./paper.js";
import { clone, validate, primaryFont } from "./document.js";
import {annotationHTML} from './annotations.js';
import {normalizeFolioPhrase} from './folio-phrase.js';
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const get = (o, path) => path.split(".").reduce((v, k) => v[k], o);
const fontPreview = values => ({...values,fontFamily:values.fontFamily.includes(',') ? JSON.stringify(values.fontFamily) : values.fontFamily});
const optionalFontChoices = ['fontFamily','fontSize','fontWeight'];
const set = (o, path, value) => {
  const p = path.split("."),
    key = p.pop();
  p.reduce((v, k) => v[k], o)[key] = value;
};
export class Dialogs {
  constructor(getDoc, applyDoc, editor, checkpoint) {
    this.getDoc = getDoc;
    this.applyDoc = applyDoc;
    this.editor = editor;
    this.checkpoint = checkpoint;
    this.el = document.querySelector("#dialog");
    this.content = document.querySelector("#dialog-content");
    this.form = this.el.querySelector("form");
    this.form.querySelectorAll('[value="cancel"]').forEach(b => b.formNoValidate = true);
    this.form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (e.submitter?.value === "cancel") { this.close("cancel"); return; }
      if (this.apply()) this.close("ok");
    });
    document.querySelector("#apply").onclick = () => this.apply();
    this.el.addEventListener("cancel", e => { e.preventDefault(); this.close("cancel"); });
  }
  // Restore once, synchronously. A queued close event can arrive after the
  // user starts editing a toolbar field and must not move focus again.
  close(result) {
    this.el.close(result);
    this.editor.restore(this.selection);
  }
  number(label, path, min = 0, max = 100, step = 0.01) {
    return `<label class="field"><span>${label}</span><span><input aria-label="${esc(label)}" name="${path}" type="number" min="${min}" max="${max}" step="${step}" value="${get(this.draft, path)}"></span></label>`;
  }
  check(label, path) {
    return `<label class="row"><input type="checkbox" name="${path}" ${get(this.draft, path) ? "checked" : ""}>${label}</label>`;
  }
  select(label, path, values) {
    return `<label class="field"><span>${label}</span><select name="${path}" aria-label="${esc(label)}">${values.map(([v, t]) => `<option value="${esc(v)}" ${String(get(this.draft, path)) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  }
  open(kind) {
    this.kind = kind;
    this.selection = this.editor.selection() || this.editor.savedSelection;
    this.draft = clone(this.getDoc());
    if (kind === "paper") this.draft.paper.margins = { ...paperMargins(this.draft.paper) };
    this.dirty = new Set();
    this.tab = "style";
    this.fontValues = {
      fontFamily: this.getDoc().font,
      fontSize: this.getDoc().size + "pt",
      fontWeight: "normal",
      fontStyle: "normal",
      textDecoration: "none",
      color: "#000000",
    };
    if(kind==='font') {
      const style=this.editor.caretTypingStyle();
      if(style) {
        const size=Math.round(parseFloat(style.fontSize)*(style.fontSize.endsWith('px')?.75:1)*1000)/1000;
        const rgb=style.color.match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)/);
        this.fontValues={...style,fontFamily:primaryFont(style.fontFamily),fontSize:size+'pt',
          fontWeight:style.fontWeight==='bold'||Number(style.fontWeight)>=600?'bold':'normal',
          fontStyle:/italic|oblique/.test(style.fontStyle)?'italic':'normal',
          color:rgb?'#'+rgb.slice(1,4).map(n=>Math.round(Number(n)).toString(16).padStart(2,'0')).join(''):style.color};
      }
      const a=this.selection?.anchor,b=this.selection?.focus;
      this.selectedFont=!!(a&&b&&(a.block!==b.block||a.offset!==b.offset||(a.breaks||0)!==(b.breaks||0)));
      // Leave partial selection choices unspecified so choosing Regular is
      // an explicit action even when the selected text is already bold.
      if(this.selectedFont) {
        for(const name of optionalFontChoices)this.fontValues[name]='';
      }
    }
    if (kind === 'lockedFont') this.fontValues = {...this.editor.lockedFont};
    this.content.onchange = (e) => {
      const n = e.target;
      if (n.name) {
        if (kind === "font" || kind === 'lockedFont') {
          this.dirty.add(n.name);
          if(n.value===''&&optionalFontChoices.includes(n.name))this.dirty.delete(n.name);
          this.fontValues[n.name] = n.value;
          Object.assign(this.content.querySelector('.sample').style,fontPreview(this.fontValues));
        } else
          set(
            this.draft,
            n.name,
            n.type === "checkbox"
              ? n.checked
              : n.type === "number"
                ? Number(n.value)
                : n.dataset.number
                  ? Number(n.value)
                  : n.value,
          );
        if (kind === 'dzog') this.syncDzogControls();
        if (kind === 'rinchen') this.syncRinchenControls();
        if (kind === 'placement' && n.name === 'placement.center') {
          this.content.querySelector('[name="placement.count"]').disabled = !n.checked;
        }
      }
    };
    this.render();
    this.el.showModal();
  }
  render() {
    const d = this.draft,
      N = this.number.bind(this),
      C = this.check.bind(this),
      S = this.select.bind(this);
    let html = "",
      title = "";
    if (this.kind === "layout") {
      title = "Pecha Layout Controls";
      html = `<div class="tabs" role="tablist">${[
        ["style", "Style"],
        ["title", "Title"],
        ["fancy", "Fancy"],
        ["body", "Body"],
        ["folio", "Folio Numbers"],
        ["number", "Page Numbers"],
      ]
        .map(
          ([v, t]) =>
            `<button type="button" role="tab" data-tab="${v}" aria-selected="${this.tab === v}">${t}</button>`,
        )
        .join("")}</div><div class="tab-panel">`;
      if (this.tab === "style") {
        html += `<fieldset><legend>Pecha Style Settings</legend><div class="columns"><div>${N("Pecha Height (all page types)", "height", 0.5, 30)}${N("Double Line Thickness", "doubleGap", 0.01, 0.2)}<fieldset><legend>Pecha Template Options</legend><div class="row">${[1, 2, 3].map((n) => `<label><input type="radio" name="preset" data-preset="${n}" ${n === 1 && !d.counts.title && !d.counts.fancy ? "checked" : ""}>Default ${n}</label>`).join("")}</div><p class="note">Saved layouts include the box and text adjustments for each Page Type.</p></fieldset></div><div>${N("Title page count", "counts.title", 0, 99, 1)}${N("Fancy page count", "counts.fancy", 0, 100, 1)}<p>Body &nbsp; * (remainder)</p><p class="note">Title count should be odd.<br>Fancy count should be even.<br><br>Dimensions are in inches.</p></div></div></fieldset>`;
      } else if (["title", "fancy", "body"].includes(this.tab)) {
        const k = this.tab,
          label = k[0].toUpperCase() + k.slice(1);
        html += `<div class="columns"><fieldset><legend>Text Adjustments for ${label} Pages</legend>${N(`Lines of Text on ${label} Pages`, `types.${k}.lines`, 1, k === "title" ? 6 : k === "fancy" ? 12 : 20, 1)}${N(`Line Height on ${label} Pages`, `types.${k}.lineHeight`, 0.05, 2)}${N("Top Margin (Box to top Baseline)", `types.${k}.top`, 0, 5)}${N("Side Margins (Box to Text)", `types.${k}.side`, 0, 15)}</fieldset><fieldset><legend>Box Drawing Adjustments for ${label} Pages</legend><div class="frame-style-row"><fieldset><legend>Line Style</legend><div class="row">${["double", "single", "none"].map((v) => `<label><input type="radio" name="types.${k}.style" value="${v}" ${d.types[k].style === v ? "checked" : ""}>${v[0].toUpperCase() + v.slice(1)}</label>`).join("")}</div></fieldset><fieldset><legend>Line Color</legend><input aria-label="Line Color" type="color" name="types.${k}.color" value="${d.types[k].color}"></fieldset></div>${N("Inner Side Box Width", `types.${k}.inner`, 0, 1)}${N("Outer Side Box Width", `types.${k}.outer`, 0, 2)}<div class="inside-box-row">${C("Use Inside Box", `types.${k}.insideOn`)}${N("Inset", `types.${k}.inside`, 0, 1)}</div><div class="inside-box-row">${C("Squeeze Outside Box", `types.${k}.squeezeOn`)}${N("Outside Box Inset", `types.${k}.squeeze`, 0, 10)}</div></fieldset></div>`;
      } else if (this.tab === "number") {
        html += `<fieldset><legend>Arabic Page Numbers (appearing on the right side of the page)</legend>${N("Beginning Number", "number.start", 0, 9999, 1)}<p class="note">0 to disable</p>${C("Show Page Numbers on Title Pages", "number.title")}${C("also the first Title Page", "number.firstTitle")}<div class="columns"><div>${S(
          "Position",
          "number.position",
          [
            ["bottom", "Bottom"],
            ["center", "Center"],
          ],
        )}${S("Angle", "number.angle", [
          [0, "0°"],
          [90, "90°"],
        ])}</div><div>${N("Inset (inches)", "number.inset", 0, 1)}${S("Number font", "number.font", [...new Set(["Times New Roman", "Arial", "Courier New", "Georgia", "Verdana", "Jomolhari", ...d.fontCatalog.families, d.number.font])].map(f=>[f,f]))}${N("Font Size", "number.size", 4, 72, 1)}</div></div><p class="note">Unavailable fonts use the browser's fallback. The body font is unchanged.</p></fieldset>`;
      } else
        html += `<fieldset><legend>Tibetan Folio Numbers (appearing on the left side of odd pages)</legend>${N("Beginning Number", "folio.start", 0, 999, 1)}<p class="note">0 to disable</p>${C("Show Folio Numbers on Title Pages", "folio.title")}${C("Add jyon (བྱོན།) to the final folio", "folio.jyon")}${C("Use a fixed phrase (Rhino / Seru)", "folio.rhinoEnabled")}<div id="folio-phrase-entry" class="annotation-entry" contenteditable="true" role="textbox" aria-label="Fixed folio phrase" aria-multiline="false" spellcheck="false"></div><p class="note">Paste formatted text; Delete and Backspace edit it. The phrase replaces numbering on every folio front, including title pages. Font size below applies to the whole phrase.</p>${N("Font Size", "folio.size", 4, 72, 1)}${N("Inset (inches)", "folio.inset", 0, 1)}<p class="note">Automatic numbers use Jomolhari. Fixed phrases keep pasted fonts and formatting.</p></fieldset>`;
      html += "</div>";
    } else if (this.kind === "rinchen") {
      title = "Rinchen Pung Shad Conversion";
      html = `${C("Enable automatic conversion", "rinchen.enabled")}<fieldset><legend>Conversion choices</legend>${C("Convert the second shad in a spaced pair", "rinchen.yang")}${C("Ignore shads in the yi-go", "rinchen.afterYigo")}${C("Convert on title pages", "rinchen.titlePages")}</fieldset><p>Conversion changes display and printing only. Saved text, Copy and RTF export keep the original shads.</p><p class="note">Currently supports Jomolhari. Hard Shads and typed Rinchen shads stay unchanged. Image yi-go lines are skipped unless the yi-go is ignored.</p>`;
    } else if (this.kind === "dzog") {
      title = "Dzog Thik (end mark) Controls";
      html = `${C("Enable Dzog Thik", "dzog.enabled")}<p>The end mark crosses below the last line of text, then rises under the previous line where space permits.</p><fieldset><legend>Vertical adjustment · inches up</legend>${N("Left segment", "dzog.leftUp", 0, 1.25)}${N("Right segment", "dzog.rightUp", 0, 1.25)}</fieldset><fieldset><legend>Horizontal adjustment</legend>${S("Position of rising segment", "dzog.mode", [["inches","Inches past the last character"],["percent","Percentage of remaining whitespace"]])}${N("Inches past the last character", "dzog.rise", 0, 1.5)}${N("Percentage of remaining whitespace", "dzog.percent", 0, 100, 1)}</fieldset><p class="note">The mark stays flat past 98% of the text width. A blank first line on the final page receives no mark.</p>`;
    } else if (this.kind === "font" || this.kind === 'lockedFont') {
      const families = [...new Set(["Times New Roman", "Arial", "Courier New", "Georgia", "Jomolhari", ...d.fontCatalog.families, this.fontValues.fontFamily])].filter(Boolean);
      const sizes = [...new Set([8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 72, ...d.fontCatalog.sizes, parseFloat(this.fontValues.fontSize)])].filter(Number.isFinite).sort((a, b) => a - b);
      title = this.kind === 'lockedFont' ? 'Font for Locked Keyboard' : "Font";
      html = `<div class="font-columns"><label>Font:<select name="fontFamily" size="7">${families.map((f) => `<option ${f === this.fontValues.fontFamily ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></label><label>Font style:<select name="fontWeight" size="7"><option value="normal">Regular</option><option value="bold">Bold</option></select></label><label>Size:<select name="fontSize" size="7">${sizes.map((n) => `<option value="${n}pt" ${n + "pt" === this.fontValues.fontSize ? "selected" : ""}>${n}</option>`).join("")}</select></label></div><div class="columns"><fieldset><legend>Effects</legend><label class="row">Italic <select name="fontStyle"><option value="normal">No</option><option value="italic">Yes</option></select></label><label class="row">Decoration <select name="textDecoration"><option value="none">None</option><option value="underline">Underline</option><option value="line-through">Strikeout</option><option value="underline line-through">Underline and strikeout</option></select></label><label class="field">Color <input type="color" name="color" value="#000000"></label></fieldset><fieldset><legend>Sample</legend><div class="sample">AaBbYyZz</div></fieldset></div>`;
    } else if (this.kind === "line") {
      title = "Line Formatting";
      html = `<div class="columns"><fieldset><legend>Document-wide Settings (Pecha and Non-Pecha Modes)</legend>${N("Tab Width", "line.tab", 0.05, 3)}${C("Apply Kerning (slows the display)", "line.kerning")}${N("Tibetan Font Adjustment (inches)", "line.raise", -2, 2)}<p class="note">Applies to compatible imported TCC text and in-line or yi-go images with Add Tibetan Font Adjustment selected. Other text keeps its baseline.</p></fieldset><fieldset><legend>Non-Pecha Settings (no effect in Pecha Mode)</legend>${N("Line Height", "line.height", 0.05, 2)}${N("Baseline Adjustment", "line.baseline", 0, 2)}</fieldset></div>`;
    } else if (this.kind === "paper") {
      title = "Page Setup";
      html = `<fieldset><legend>Paper</legend>${N("Width (inches)", "paper.width", 3, 30)}${N("Height (inches)", "paper.height", 3, 40)}</fieldset><fieldset><legend>Paper margins (inches)</legend>${["top", "bottom", "left", "right"].map(side => N(side[0].toUpperCase() + side.slice(1) + " margin", "paper.margins." + side, 0, ["top", "bottom"].includes(side) ? d.paper.height : d.paper.width)).join("")}<button type="button" id="landscape">Swap Portrait / Landscape</button></fieldset><p class="note">Select a printer or Save as PDF in the browser print dialog.</p>`;
    } else if (this.kind === "placement") {
      title = "Pecha Placement on the Paper";
      html = `<fieldset><legend>Vertical Placement</legend>${C("Centered between the Top and Bottom Margins", "placement.center")}<p>When unchecked: Single Pecha at the Top Margin</p></fieldset><fieldset><legend>Pecha Pages per Sheet</legend>${N("Pecha Pages per Sheet", "placement.count", 1, 9, 1)}</fieldset><p class="note">Horizontal Placement: Pecha pages always extend from the left paper margin to the right paper margin.</p>`;
    }
    document.querySelector("#dialog-title").textContent = title;
    this.content.innerHTML = html;
    if (this.kind === 'lockedFont' || this.kind === 'font') {
      if(this.kind==='font'&&this.selectedFont) {
        this.content.querySelector('.font-columns').classList.add('font-selection');
        for(const name of optionalFontChoices)this.content.querySelector(`[name="${name}"]`).prepend(new Option('Unchanged',''));
        const note=document.createElement('p');note.className='note';note.textContent='Only changed settings are applied to selected text.';
        this.content.prepend(note);
      }
      const decoration=this.content.querySelector('[name="textDecoration"]');
      if(![...decoration.options].some(o=>o.value===this.fontValues.textDecoration))
        decoration.add(new Option(this.fontValues.textDecoration,this.fontValues.textDecoration));
      for (const [key,value] of Object.entries(this.fontValues)) this.content.querySelector(`[name="${key}"]`).value=value;
      this.content.querySelector('.sample').textContent='AaBb བོད་';
      Object.assign(this.content.querySelector('.sample').style,fontPreview(this.fontValues));
    }
    if (this.kind === 'layout' && this.tab === 'folio') this.setupFolioPhrase();
    if (this.kind === "dzog") this.syncDzogControls();
    if (this.kind === "rinchen") this.syncRinchenControls();
    if (this.kind === 'placement') this.content.querySelector('[name="placement.count"]').disabled = !d.placement.center;
    this.content.querySelectorAll("[data-tab]").forEach(
      (b) =>
        (b.onclick = () => {
          this.tab = b.dataset.tab;
          this.render();
        }),
    );
    this.content.querySelectorAll("[data-preset]").forEach(
      (b) =>
        (b.onchange = (e) => {
          e.stopPropagation();
          const n = Number(b.dataset.preset);
          this.draft.counts = {
            title: n === 1 ? 0 : 1,
            fancy: n === 3 ? 2 : 0,
          };
          this.render();
        }),
    );
    this.content
      .querySelectorAll('select[name="number.angle"]')
      .forEach((n) => (n.dataset.number = "true"));
    const landscape = this.content.querySelector("#landscape");
    if (landscape)
      landscape.onclick = () => {
        [d.paper.width, d.paper.height] = [d.paper.height, d.paper.width];
        this.render();
      };
  }
  syncRinchenControls() {
    for(const n of this.content.querySelectorAll("input"))n.disabled=n.name!=="rinchen.enabled"&&!this.draft.rinchen.enabled;
  }
  syncDzogControls() {
    const d=this.draft.dzog;
    for(const n of this.content.querySelectorAll('input,select'))
      n.disabled=n.name!=='dzog.enabled' && (!d.enabled || n.name==='dzog.rise' && d.mode!=='inches' || n.name==='dzog.percent' && d.mode!=='percent');
  }
  setupFolioPhrase() {
    const entry = this.content.querySelector('#folio-phrase-entry');
    entry.innerHTML = this.draft.folio.rhinoHtml;
    entry.style.fontFamily = this.draft.font;
    entry.style.fontSize = this.draft.folio.size + 'pt';
    setupAnnotationClipboard(entry,html=>normalizeFolioPhrase({rhinoHtml:html}).rhinoHtml,100000,html=>{
      const text=document.createElement('span');text.style.fontFamily=this.draft.font;
      text.innerHTML=annotationHTML(html);return text.outerHTML;
    });
    entry.addEventListener('beforeinput', e => {
      if (!e.inputType.startsWith('delete') && !['historyUndo','historyRedo'].includes(e.inputType)) e.preventDefault();
    });
    entry.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
    entry.addEventListener('drop', e => e.preventDefault());
    entry.addEventListener('input', () => { this.draft.folio.rhinoHtml = normalizeFolioPhrase({rhinoHtml:entry.innerHTML}).rhinoHtml; });
    this.content.querySelector('[name="folio.size"]').addEventListener('input', e => {
      if (e.target.validity.valid) entry.style.fontSize = e.target.value + 'pt';
    });
  }
  apply() {
    try {
      if (!this.form.reportValidity()) return false;
      this.editor.savedSelection = this.selection;
      if (this.kind === 'lockedFont') {
        this.editor.lockedFont = {...this.fontValues};
        this.editor.onSelection?.();
        this.dirty.clear();
      } else if (this.kind === "font") {
        const properties = Object.fromEntries(
          [...this.dirty].map((k) => [k, this.fontValues[k]]),
        );
        if (properties.fontFamily?.includes(",")) properties.fontFamily = JSON.stringify(properties.fontFamily);
        if (Object.keys(properties).length) {
          this.editor.format(properties,()=>this.checkpoint(this.selection),true);
          this.dirty.clear();
        }
      } else {
        validate(this.draft);
        this.checkpoint(this.selection);
        this.applyDoc(clone(this.draft));
      }
      return true;
    } catch (e) {
      let error = this.content.querySelector(".dialog-error");
      if (!error) {
        error = document.createElement("p");
        error.className = "dialog-error";
        error.setAttribute("role", "alert");
        this.content.append(error);
      }
      error.textContent = e.message;
      return false;
    }
  }
}
