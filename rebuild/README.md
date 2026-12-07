# PechaMaker web workspace

An independently written web workspace and direct editor for the original Windows PechaMaker workflows. The target is functional compatibility in a modern website; Windows visual imitation is no longer a goal. The welcome page is [makepecha.com](https://makepecha.com); the modern studio is at [/rebuild/](https://makepecha.com/rebuild/). PDF upload and the original prayer example use this same editor; `/classic/` redirects here. Full Windows parity remains incomplete.

Build production with `python3 tools/build-production.py`; GitHub Pages serves `main:/docs`. Do not run the old `tools/build.py` over production: it builds the preserved classic interface. Keep the assistant, classic assets and [DPR request checklist](DPR-REQUESTS.md) in subsequent releases.

Run from the repository root:

```sh
python3 -m http.server 8766 --bind 127.0.0.1
# Open http://127.0.0.1:8766/rebuild/
```

For the original prayer example, choose **Help → Open prayer example**. Test fixtures use `?fixture=formatting`. Type and select directly inside the pecha. Use the toolbar or **Format → Font**, and **Pecha → Layout Controls**. **File → Save** downloads `.pecha-web` files. **File → Print** uses the browser print dialog, including Save as PDF. Native `.pxp` 0.5/0.6 import and 0.6 export, including bounded 1.0/1.1 PNG images, are available within the compatibility limits below.

```sh
npm ci --prefix rebuild
node rebuild/test/editor.browser.mjs
```

The browser suite uses installed Chrome, runs against the server above, and writes screenshots/PDFs under ignored `rebuild/test-output/`. `BASE_URL` can override the URL.

## Evidence and scope

The functional reference is the installed PechaMaker **2.0** User's Guide, especially figures 1–3, 6–14, and the 2.9 executable's menu/dialog labels. The older downloadable guide is version 1.14. Source evidence was inspected privately; neither original screenshots, proprietary executable assets, decompiled code, nor user documents are included here. Icons are independently drawn SVG. The existing independently implemented `src/folio.js` is reused for Unicode number words; the previous UI/layout engine is not used.

This is not verified runtime parity with Windows 2.9. [SCREEN-MAP.md](SCREEN-MAP.md) separates implemented interactions from unfinished surfaces and assumptions. Browser rendering, Unicode fonts, and PDF metrics differ from the original GDI/legacy fonts. The web file format is deliberately distinct from PXP.

## Current review screenshots

These are synthetic examples rendered by the rebuild, not original PechaMaker screenshots.

![Direct visual editor](review/direct-editor.png)

![Modern layout controls](review/layout-controls.png)

![Selected rich text across compact pecha pages](review/selected-text.png)

## Rebuild demo and regression checks

The separate review demo is https://pechamaker-rebuild-demo.lessand-ro.chatgpt.site (owner-private; sign in with the owning ChatGPT account). Production remains separate. `?demo` opens synthetic content; the ordinary route opens an empty document.

Run the original browser suite and the targeted regressions from the repository root with the local server running:

```sh
node rebuild/test/editor.browser.mjs
node rebuild/test/workspace.browser.mjs
node rebuild/test/editor-boundaries.cjs
node rebuild/test/page-deletion.cjs http://127.0.0.1:8766/rebuild/
node rebuild/test/cross-page-selection.cjs http://127.0.0.1:8766/rebuild/
node rebuild/test/cross-page-formatting.cjs http://127.0.0.1:8766/rebuild/
node rebuild/test/page-navigation.cjs http://127.0.0.1:8766/rebuild/
node rebuild/test/font-toolbar.cjs http://127.0.0.1:8766/rebuild/
node rebuild/test/font-inventory.cjs http://127.0.0.1:8766/rebuild/
node rebuild/test/recovery.mjs
BASE_URL=http://127.0.0.1:8766/rebuild/ node rebuild/test/recovery.browser.mjs
BASE_URL=http://127.0.0.1:8766/rebuild/ node rebuild/test/page-images.browser.mjs
node rebuild/test/validation-regressions.cjs
node rebuild/test/placement-regressions.cjs
```

The workspace suite exercises renamed downloads, Save As, keyboard save, formatting and undo/redo, revert-to-saved, save/discard/cancel when replacing a document, reload protection, invalid-file preservation, and narrow-screen menus/dialogs. The boundary suite checks Latin/Tibetan Enter, blank paragraphs, soft line breaks and explicit page breaks. The validation suite checks invalid Apply values and Cancel. Placement checks margin-anchored four-up/two-up, centered single-page and top single-page output. These are web/reference-document checks, not Windows runtime equivalence.

The page-deletion suite checks Backspace/Delete across automatic page boundaries, paragraph joins, empty paragraphs and explicit page breaks, including Tibetan combining sequences and emoji. Undo/redo restores the caret or selection direction as well as content. Page splits preserve grapheme boundaries and enclosing inline styles.

The cross-page selection suite covers forward/backward replacement, deletion, paragraph/soft/page breaks, multiline plain and sanitized rich paste, copy/cut, select-all (including empty paragraphs), three-page ranges, undo/redo and visible selection highlighting. Clipboard tests dispatch browser ClipboardEvents with DataTransfer; they do not verify OS clipboard permissions or native Windows behavior. Vertical/word/page navigation, IME composition and drag/drop need further checks.

The cross-page formatting suite checks consistent Bold/Italic/Underline toggles across mixed selections, both selection directions, three pages and automatically continued Tibetan text. It checks that unselected text, font family, size and color survive, that each operation is one undo/redo step, and that the result survives save/reopen. Toolbar pressed states reflect the complete selection. Native Windows formatting equivalence remains unverified.

The navigation suite checks Left/Right across page boundaries, repeated Shift-selection and replacement, empty paragraph stops, Tibetan/emoji graphemes, selection collapse and Ctrl+Home/End (including Shift). Navigation scrolls the focused text into view and does not change document content or undo history. In-page movement stays with the browser; original cursor-scroll settings and native keyboard behavior remain unverified.

`python3 tools/build-rebuild-demo.py /absolute/path/to/dist` packages only the rebuild runtime, folio helper and public fonts for the separate demo. It excludes tests, reference files, private material and the old UI.

## Modern workspace and document safety

The header supports naming and downloading a document or printing to PDF. Formatting, undo/redo, alignment, layout, page setup and print placement are directly accessible. Original menu commands remain available in the web navigation; unfinished capabilities remain visibly disabled.

New, open and example replacement ask what to do with unsaved changes. Browser navigation/reload uses the browser’s unsaved-work warning. Optional Auto Save provides separate browser recovery copies as described below. Revert restores the last opened/downloaded snapshot in this session and can be undone. A successful file switch starts its own undo history. Save As downloads the web format under a chosen name.

Font-size keyboard checks cover Enter/Tab commits, Escape cancellation, invalid input recovery, mixed Latin/Tibetan selections, subsequent typing and one-step undo/redo. Escape discards an uncommitted size; invalid sizes restore the previous displayed value. Original Windows keyboard behavior and the intermittent font-control failure observed during concurrent QA remain unverified.

The toolbar lists document-used font families and suggests document-used point sizes. Add a new family through Format → Font. The list retains previously used fonts/sizes through text removal and undo, saves in `.pecha-web`, and resets when starting or opening another document. The Font dialog includes imported names and sizes alongside the rebuild's available choices. These names do not verify that a font is installed; original locked-keyboard defaults and native font availability remain open.

File → Auto Save enables browser recovery at a chosen interval of 1–60 minutes (off initially). Pending edits also save when the page is hidden or left, where browser events permit. File → Recover Auto Save restores text, formatting, layout and the saved baseline used by Revert. Each tab writes a separate copy; restoring retains the source until explicitly deleted. Saving a download or intentionally replacing a document removes only that working session's copy. Disabling Auto Save retains existing copies. Storage failures are reported without blocking editing.

Browser recovery is separate from native `.pxr` files: it does not write beside a source file or delete all recovery on normal application exit. Browser data removal, storage limits and a crash before the next save can still lose unsaved work; download files for lasting storage. Original Windows runtime verification remains open.

Pecha → Insert Pecha-page Image embeds a PNG at the current document page. Supports the four side-box corners and left/right text attachments, page reassignment, scale, Ignore DPI, inward/downward shifts, Apply/Cancel, PNG export and deletion. Right-click, double-click or keyboard activation reopens adjustments; Pecha → Pecha-page Images lists all placements, including overlapping images. Identical PNG data is shared between placements. Images survive save/reopen and recovery, hide outside Pecha Mode and appear in print/PDF. Text attachments reserve space for the full page text column, including above and below the image. The widest image reservation on each edge determines the inset; inward shift and Margin to Text contribute, while downward shift does not change text flow. Margin to Text is disabled for box attachments. Fully blocked pages carry text forward without inserting empty paragraphs. These semantics follow static reference analysis; native rounding, extreme placements, zero-width pagination and Windows runtime verification remain open. Other native image import formats and native image-file interoperability also remain open. Inline PNG support is described below. Without PNG density metadata, this browser uses96 CSS pixels per inch; native reference-device behavior may differ.

The image-wrapping browser suite checks full-column reservation and same-edge maxima, opposite/overlapping placements, margin state and geometry, Tibetan/rich-text pagination, direct typing/undo, blocked pages without phantom paragraphs, save/reopen, legacy default margins, validation, normal mode, mobile adjustments and two-up PDF text/image separation.

Insert/Typeover is a session editing mode. Toggle with the Insert key while editing, Edit → Typeover, or the status-bar button. Toggling does not dirty the document or create an undo step. Ordinary typed text replaces following grapheme clusters within the current formatting run and can extend beyond its end; paragraph, soft-line, hard-page and format boundaries are preserved. An automatic page split within the same run does not stop overwrite. Combining input extends the preceding cluster without deleting the next. Selected replacement and paste retain their usual behavior.

New, full Open, the example, Revert and recovery restore return to Insert; saving, layout changes and undo/redo retain the current mode. It is not serialized into documents. The Typeover browser suite covers Latin/EOF, Tibetan/emoji clusters, combining input, boundaries, cross-page typing and selection, undo/redo, lifecycle, modifier/repeat guards, mobile access and print. Unicode grapheme handling is a web adaptation. Composition input is not intercepted for Typeover; native IME, TCC/Sambhota, modifier behavior and original runtime equivalence remain unverified.

Composition input keeps its editing host alive while candidates change. On commit the editor collects and paginates once, with a single undo step restoring the original caret or selection; cancelling unchanged preedit leaves history and dirty state alone. Composition keys do not invoke app shortcuts. Explicit app commands such as Save finalize visible preedit before proceeding, while automatic recovery snapshots retain committed text and omit transient candidates. The composition suite drives Chromium composition through its protocol and separately checks final-input ordering; it does not establish Windows IME, TCC/Sambhota or other-browser equivalence. Selections spanning page editing hosts are staged in one temporary host for composition. Commit replaces the full logical range as one edit; cancellation restores the original text, page breaks, selection direction and dirty/history state. Recovery retains the original committed document during staging. Cross-page composition tests cover explicit/automatic page splits, mixed formatting, cancellation, undo, Typeover, recovery and PDF. Native OS IME and other-browser behavior remain unverified.


Pecha → Annotation Controls (Ctrl+M) edits separate front/back sets for Title, Fancy and Body pages. Each set has enabled inside/outside left/right notes with independent uniform point size and inset, plus a lower-left text field on fronts. Paste preserves supported mixed fonts, emphasis and color; typing and hard returns are blocked, while deletion works. Multiline paste becomes one line. Shared left/right outside space shifts the frame, text column, numbering and fixed-page image anchors; layout validation rejects a combination leaving no text width. Notes appear in Pecha Mode and print, stay separate from editable body content, survive web save/reopen and recovery, and are retained by New. Apply/Cancel and undo/redo operate on the document settings.

Run `BASE_URL=http://127.0.0.1:8766/rebuild/ node rebuild/test/annotations.browser.mjs` for the 12 annotation checks, including all positions/scopes, formatted paste and sanitizing, validation, reflow, image-anchor coupling, history, recovery, lifecycle and two-up PDF. Current browser geometry is provisional: native font/baseline metrics, rotation and lower-left placement, defaults/control limits, actual system clipboard interoperability, exact Close/New defaults and original PXA opening remain unverified. Experimental native PXA import/export is available as detailed below. These web checks do not establish original Windows runtime parity.


File → Close now offers the existing save/discard/cancel prompt, then removes the current editor and print content, clears its history and recovery copy, and shows New/Open actions. Cancelling restores the prior text selection. Document-only commands and keyboard shortcuts are inactive while closed; New, Open, the example, Auto Save settings and recovery remain available. New alone retains layout and annotation settings; New after Close starts from the rebuild defaults with Insert mode. Session recovery preferences and other recovery copies survive Close. The Close/New browser suite checks these transitions, formatted Tibetan text, embedded images, composition, malformed Open preservation, mobile controls and a fresh PDF without previous document content. Native startup defaults and the exact layout/font/printer persistence boundary remain unverified.


Insert → In-line Image embeds a PNG at the caret or replaces the selected text, including a range across pages. Each image is a single logical character that flows with text in both Pecha and ordinary modes. Right-click or double-click the image to adjust vertical offset, Tibetan Font Adjustment, blank space on each side, scale or Ignore DPI; Apply/Cancel, Export PNG and Delete are supported. Insertion checks width first, then twice the current line height; see Image size checks below. PNG clipboard files use the same workflow. Internal copy/cut/paste retains pixels and text formatting while resetting each new image placement to its defaults; identical pixels share a stored asset. Defaults follow static reference evidence:100% scale,0.03-inch side space, Tibetan adjustment enabled, and quarter image height rounded to0.01inch above the baseline.

The inline-image browser suite covers insertion/cancellation,14 interaction cases, undo/deletion, adjustment geometry, formatted Tibetan pagination, selection replacement across pages, copy across documents, save/reopen/recovery, validation, oversized warnings, mobile controls and PDF in both modes. Saved HTML contains logical image references; pixels and placements are separate embedded records, with unused placements/assets pruned on save. Bounded PNG native PXP/PXC integration is available as detailed below; non-PNG formats, actual OS clipboard interoperability and other-browser image/IME/navigation behavior remain open. The Paste menu currently handles text; image paste uses the editor clipboard event. Native baseline metrics, DPI rounding/fallback and extreme-image behavior remain unverified.

Selections containing inline images use the same temporary composition host as cross-page selections. Candidate text is visible, cancellation restores pixels and the original selection, and commit creates one undo step. Save finalizes a candidate; recovery preserves the committed document during preedit. Run `BASE_URL=http://127.0.0.1:8766/rebuild/ node rebuild/test/inline-image-editing.browser.mjs` for 15 checks covering image navigation, selected and adjacent composition, mixed/backward ranges, cancellation, history, formatting, page boundaries, recovery, save/reopen and PDF. These Chromium protocol checks do not establish native Windows IME or other-browser equivalence.


File → Print, Ctrl+P and the Print/PDF button open Pecha Printing Options before the browser print dialog. Choose all pages, odd fronts or even backs using document page order, independent of the displayed starting number. Enable Rotation of Even Pages reverses the placement slots within each even-side sheet, including an incomplete final sheet; text remains upright for the manual paper-turning workflow. Rotation is available only for the even pass. Top placement prints one pecha per sheet; centered placement retains the configured count. A one-page document cannot print an empty even pass.

Print Cut Marks draws short marks at the strip edges, including the top/bottom margins, using a bounded drawing layer to avoid extra blank sheets. The top marks apply only to centered placement. Choices persist in this browser session without changing document contents or undo history; cancellation restores the text selection. Compact View offers to switch off before the Pecha print options. Ordinary document mode prints directly. Browser-initiated printing outside the app's controls uses all pages without these optional marks; after a print dialog closes, a later print cannot reuse a stale filtered job.

Run `BASE_URL=http://127.0.0.1:8766/rebuild/ node rebuild/test/print-options.browser.mjs` for 14 checks of pass ordering, incomplete sheets, numbering, marks, cancellation, session state, compact/normal modes, composition, mobile controls, images, annotations and PDF sheet counts. The guide and targeted static analysis establish the intended ordering and mark geometry; original Windows runtime, native preference persistence, printer clipping/device rounding, asymmetric margins and physical duplex alignment remain unverified. Browser printer selection, sheet ranges and scaling remain in the browser print dialog.


Page Setup supports independent top, bottom, left and right paper margins in inches. Left/right margins set the text and pecha width; top/bottom margins set the usable sheet height. Centered single-page placement centers within that usable area, and multiple pages meet its top/bottom edges. Numbering, annotations, fixed-page images, margin guides, compact view and cut marks use the same edges. Invalid margins or a placement count that no longer fits cannot apply.

Existing web documents with one shared `paper.margin` keep their layout. Accepting Page Setup stores four explicit `paper.margins` values; Cancel leaves the old representation unchanged. Applied margins survive save/reopen, recovery and New; Close followed by New returns to the rebuild defaults. Swapping orientation keeps the named margin values. Settings dialogs retain the original text selection through Apply/reflow, Cancel/Escape and undo.

Run `BASE_URL=http://127.0.0.1:8766/rebuild/ node rebuild/test/paper-margins.browser.mjs` for 13 checks covering legacy files, independent geometry, two-up and centered-single print passes, partial sheets, validation, selection/history, ordinary mode, annotations/images, mobile setup and lifecycle. PDF checks include unequal-margin placement and Tibetan text. These follow the documented page-margin workflow; native printer limits, device rounding, exact default/persistence behavior and physical duplex alignment remain unverified.

Selection restoration resolves its bookmarks again after focus returns to the editor, because leaving a pending font-size field can synchronously commit formatting and replace the DOM. A targeted regression covers a delayed dialog-close event during that transition, preserving text, selected range and undo. This addresses the reproduced stale-node exception; earlier intermittent font-size timing observations remain a separate verification item.


Options → Yi-go Controls (Ctrl+Y) adds a pasted, formatted text prefix to eligible pages. Text yi-go follows the first character's point size, keeps pasted fonts/emphasis, and optionally adopts the line color. The paste-only field supports deletion, Apply/Cancel, undo, web save/reopen and recovery; New retains the applied settings. The prefix reserves first-line space during pagination while remaining outside editable body text, selection bookmarks and copied/saved body content. Screen and print share the prefix and reservation; font loading remeasures it.

In Pecha Mode, Body pages use odd physical pages plus the first page after the Title section. Fancy pages follow that same rule when enabled. Title pages use page 2 and subsequent odd pages when enabled. Ordinary mode starts after page 1. These page rules follow targeted static reference analysis; actual Windows runtime verification remains open. This Unicode rebuild recognizes an initial Tibetan Unicode character, rather than the original's legacy-font classification. Leading spaces, Latin text, empty paragraphs and inline-image starts do not receive a prefix.

Run `BASE_URL=http://127.0.0.1:8766/rebuild/ node rebuild/test/yi-go.browser.mjs` for page scopes, rich paste, color/size, first-character edits, font remeasurement, wrapping, selection/copy/history, persistence/recovery, mobile controls and two-up PDF. Native defaults and text limits, legacy font recognition, baseline equivalence, oversized prefix behavior and original file interoperability remain incomplete or unverified. The control starts disabled with empty text; that is a rebuild default, not a verified native startup setting.


Yi-go Controls also supports PNG images. Choosing Image opens a file picker when none is set, then the image adjustments; clicking the thumbnail reopens them. Vertical position is measured up from the text baseline, with optional Tibetan Font Adjustment, independent scale, blank space on each side and Ignore DPI. Image size follows its pixel dimensions/DPI/scale, not the first text character's point size. Page eligibility and first-line reservation are shared with text yi-go, including ordinary mode.

Text/image switching retains both settings in the working document, undo history and recovery. A downloaded web document includes the image only when automatic yi-go and Image mode are both enabled; otherwise its yi-go image reference and unused pixels are omitted. Pixels shared with an inline or fixed-page image remain. Downloading does not discard the inactive working image, so switching back in the same session still works. New retains yi-go settings/pixels while clearing body images; Close then New resets them. The image and adjustments stay in a dialog draft until the parent Apply/OK, and parent Cancel discards unapplied changes.

Run `BASE_URL=http://127.0.0.1:8766/rebuild/ node rebuild/test/yi-go-images.browser.mjs` for chooser/cancellation/validation, mode switching, DPI/scale/baseline/space, shared assets, save/reopen/recovery/history/New/Close, wrapping, mobile controls and embedded PDF output. PNG-only support and browser recovery/save behavior are explicit web adaptations. Native image formats, native image defaults, exact baseline/device metrics, session state after native Save, image adjustment cancellation semantics, extreme sizes and PXP/PXC interoperability remain unverified. These self-tests do not establish Windows runtime parity.


Options → Dzog Thik (end mark) Controls draws a solid end mark on the document's final page in Pecha or ordinary mode. It starts below the last visual text line and rises below the previous line when there is room. The left and right segments have separate upward adjustments; the rising point is either a fixed distance past the last character or a percentage of the remaining whitespace. Trailing spaces and tabs move that point. It stays flat beyond98% of the text width, and a blank first line on the final page receives no mark.

The mark is a separate drawing: body text, clipboard content, selection offsets and pagination stay unchanged. Screen and print share its geometry; an odd/even print pass never relocates it to a different page. Apply/Cancel/Escape, undo, save/reopen, recovery and New preserve the settings; Close then New restores defaults. Defaults and ranges follow static reference evidence: disabled,0.05in horizontal distance,20% alternate distance, zero vertical lifts; lifts0–1.25in, distance0–1.5in, percentage0–100. The physical stroke is0.02in; native device-pixel rounding remains unverified.

Run `BASE_URL=http://127.0.0.1:8766/rebuild/ node rebuild/test/dzog-thik.browser.mjs` for14 checks covering modes, threshold, blank/soft lines, mixed fonts, spacing, pagination/editing/history, validation, persistence/recovery, inline/yi-go images, mobile controls, print passes and PDF. The web uses browser font boxes and line baselines; exact native legacy-font descents, sub/superscript and unusual mixed-baseline behavior, printer metrics and original runtime equivalence remain open. No passing web test establishes Windows parity.

Remove Hard Returns now acts only on the selected range, removing paragraph
boundaries, explicit BRs and literal linefeeds without adding spaces. Automatic
page continuations and hard page breaks remain intact; a caret or a range without
returns makes no document/history change. Text styles, inline images, selection
direction, undo/redo and recovery are retained. Joined paragraphs keep the first
paragraph's alignment; exact native mid-line alignment-code behavior and selection
of zero-width format codes remain unverified. Native command resources and targeted
v2.9 static analysis support selected-code deletion rather than whitespace replacement;
this is not original runtime verification.

Paragraph-level underline and strikeout are scoped to their original text before
joining, so they do not spread into adjacent plain or differently decorated runs.
This also holds across automatic page fragments, save/reopen, recovery and PDF.
`test/join-decoration.browser.mjs` checks decoration boundaries, undo/redo,
empty paragraphs, Tibetan text, RTF and native PXC/PXP round trips. Native
content import likewise keeps underline/strikeout on individual runs so an
explicit off code works within a paragraph.

Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/remove-returns.browser.mjs`
for scoped joins, empty lines, BR/linefeed boundaries, page breaks, fonts, images,
persistence and PDF checks. `BASELINE=1` loads the current Git HEAD's application
and editor modules through browser routing for comparison with uncommitted changes.

Go To Page uses a responsive dialog with the current physical page and total,
whole-number validation and Cancel/Escape selection restoration. Edit menu,
toolbar, Ctrl+G and Command+G open the same dialog. Confirming moves the caret to
the target page's first editable position, including automatic continuation and
blank pages, without changing document content or undo history. Physical positions
include title pages and do not use the printed folio/page-number offset. Native
resource117 and targeted v2.9 code support current/total, bounded navigation and
caret movement; exact native parsing, format-code targeting and scroll placement
remain unverified. The web deliberately rejects fractional/malformed input.

Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/go-to-page.browser.mjs`
for dialog, shortcut, validation, selection, continuation/image/blank-page typing,
no-op history, mobile and PDF evidence.

Ctrl+arrow keys scroll the document workspace without moving the caret or changing
selection. Ctrl+Shift+Up/Down uses a finer vertical step. This follows the guide's
scroll/caret separation and native v2.9 scrollbar command routing. Vertical steps
use the rendered line height (fine: 2 CSS pixels); horizontal steps use 0.1 CSS inch,
including with Shift. Native device rounding and zoom equivalence remain unverified.
These shortcuts apply only in document editors, not dialogs or IME composition.
Normal arrow/Home/End navigation remains separate. The Cursor Movement Scrolls to
Page option is available and covered by `test/page-scroll.browser.mjs`; native
scrollbar-arrow widgets and exact device behavior remain unverified.

Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/keyboard-scroll.browser.mjs`
for caret/selection invariance, step size, bounds, dialog/composition isolation,
subsequent caret visibility, saved content and PDF checks.

Selection bookmarks also retain the number of explicit BR elements before each
endpoint. This distinguishes the two sides of a zero-text-length line break and
preserves break-only selections through dialog Cancel/Apply, reflow and undo,
including backward selection, adjacent breaks and nested formatting. Older
text-only bookmarks still work. Bookmark metadata is session state and does not
enter saved document HTML. This repair does not implement native exposed format
codes or claim complete structural-range parity for every editing command.

Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/break-bookmarks.browser.mjs`
for line-break selection and PDF regressions. `BASELINE=1` compares the current
Git HEAD editor with uncommitted changes using browser module routing.

Insert → Hard Shad (Ctrl+Backslash) inserts a persistent shad marker at a
Jomolhari insertion point. It behaves as one character through editing, undo,
rich copy/paste, save/reopen, pagination and printing. Plain-text clipboard data
contains the visible shad. This is a Unicode adaptation using the bundled font;
native legacy keyboard/font recognition and native file interchange remain open.
Automatic Rinchen conversion now preserves Hard Shad exclusions in web tests;
original runtime verification remains open. Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node
rebuild/test/hard-shad.browser.mjs` for the browser regression checks.

Hard Shad formatting also handles inherited decoration: removing underline from
only a shad preserves the underlined text on either side. Mixed selections use
one formatting state across text and markers, with a single application undo
step. `rebuild/test/shad-format.browser.mjs` covers nested and cross-page ranges,
undo/redo, saved documents and PDF output; `BASELINE=1` runs against Git HEAD.

`rinchen-pung.js` is an isolated, source-preserving analyzer for a caller-supplied
visual line. It covers vowel counting, tsheg boundaries, Hard Shad and explicit
Rinchen Pung exclusions, adjacent-shad cancellation and the Yang option. It is
used by the live layout bridge. Callers must establish line
eligibility, font recognition and original character positions; leading shads use the statically reconstructed 1-based native positions. Native legacy compound glyphs can differ
from Unicode vowel counting, so this is not a complete native compatibility rule.
Run `node rebuild/test/rinchen-pung.test.mjs` for its rule fixtures. Original
page/title runtime verification remains open.

`rinchen-lines.js` measures the mounted document editors without changing DOM,
selection, focus or scroll. It maps visible line events to logical block/text/BR
bookmarks and temporary DOM ranges, preserving continuation offsets and hard-shad
metadata. Inline images block conversion; yi-go, annotations and folio decorations
stay outside source events. Pass all pages after fonts/layout settle and outside
IME composition. Superscript/subscript or transformed runs are marked uncertain.
The static 2.9 eligibility helper uses the global line-record index; its title
behavior differs from the older guide wording and still needs Windows checks.
Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/rinchen-lines.browser.mjs`
for measured wrapping, mixed fonts, blank lines, images, source mapping and PDF
checks. The live renderer supplies the current page and yi-go context.

`rinchen-display.js` supplies a display projection for settled DOM. It
uses an OFL-licensed, renamed glyph subset built from the bundled public font:
U+0F0D displays the original U+0F11 outline while source text stays U+0F0D.
Color, size and decoration inherit. The sanitizer removes disposable wrappers.
The browser fixtures compare rasterized glyphs and full saved documents, plus
screen/PDF output. They are not evidence of Windows runtime equivalence.

Load the display face explicitly with `document.fonts.load` before projection.
The replacement advance is wider (324 versus 234 font units). Production use
requires reflow/re-pagination, candidate convergence and restoration of logical
selection outside IME. The application uses the converged layout API, rather
than painting wider glyphs onto already-paginated text. Run
`BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/rinchen-display.browser.mjs`.
Rebuild the derivative font with `python tools/build-rinchen-font.py` in an
environment with `fonttools[woff]`; its OFL notice is in `fonts/PechaRinchenShad.README`.

`rinchen-layout.js` provides an opt-in, bounded layout API. It applies logical
candidate bookmarks to sanitized source before pagination, then reevaluates
candidates using the projected font's actual metrics. The document model stays
unchanged. Stable results restore logical selection and scroll. Hidden layouts,
unloaded fonts and active composition defer without touching the DOM. Cycles,
errors or the pass budget restore the ordinary unconverted layout; they must
never be treated as successful conversion. The default budget is 12 passes,
with an explicit maximum of 32. A narrow 20-word fixture needs 21 passes, so
the live renderer explicitly allows32 passes and reports unresolved layouts.

Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/rinchen-layout.browser.mjs`
for physical/continuous wrapping, page changes, source/selection preservation,
convergence and fallback checks. Original Windows runtime verification remains
incomplete.

The layout solver now reuses physical pages before the earliest changed glyph,
rebuilding the preceding page too so shrinking a glyph can pull text backward.
A full document-settings snapshot guards reuse; continuous window layout stays
on the full path. Pass `{incremental:false}` to compare against full pagination.
The 21-pass fixture constructs 111 pages instead of 183 with identical measured
glyph geometry and source. This reduces page construction, not the number of
candidate passes; whole-source preparation/measurement and the default pass
budget remain limitations. Application conversion controls are available; see
`test/rinchen-controls.browser.mjs` and the controls description below.

Toolbar focus captures the document selection synchronously before a number or
text field can collapse the browser range. While an input, select or textarea
has focus, formatting and history use the captured logical selection. This
prevents delayed selection events from turning range formatting into a phantom
caret placeholder. Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/toolbar-selection.browser.mjs`
for Tibetan text, delayed font events, backward cross-page ranges, caret typing,
Escape and undo/redo checks. These are web regressions, not native parity proof.

Character Select is available from Insert or Ctrl+I (matching the original
guide shortcut). It lists document-used fonts, retains the target selection,
and supports repeated Unicode insertion, selected-text replacement, Escape
and one undo step per character. Italic remains available from the toolbar.
The Unicode grid has Tibetan/Latin/punctuation ranges, hex lookup, decimal/hex
feedback and keyboard navigation. The Legacy byte slots palette offers converted
Unicode equivalents for 103 mapped font families, using the same independent
conversion tables as the classic studio. Each chart covers bytes 32–255 with
decimal/hex labels; missing, ambiguous and Latin-fallback mappings are disabled.
Clicking a slot inserts its entire Tibetan stack in one undo step. Combining
marks insert without the dotted-circle display helper. Legacy mode defaults to
Jomolhari; Font chooses the web insertion face, while Legacy source chooses the
conversion chart. Classic/Chogyal mappings are visibly marked provisional.

These are Unicode equivalents, not original installed-font glyphs. At an
unambiguous collapsed caret in a retained native body, a matching legacy source
chart preserves the clicked byte (including aliases) and all existing records.
This requires validated mapped source fonts (charset 0 or 2) or Western
charset-0 source text, Jomolhari display and Normal keyboard/insert mode with no
pending style. Western text and punctuation stay in their original records. The decoded byte must exactly
match the chart text. A different uniquely identified existing font uses one ST
record for native slots 1–4, or FN/byte/FN records for other slots. The original
font restorer remains even at EOF; subsequent input stays before it. Same-font
clicks insert raw bytes, including when the active font is in slots 1–4. Missing
or ambiguous targets, selected replacement, unsupported boundaries and ordinary
web documents keep the Unicode insertion path. Opening through
Ctrl+I or the platform Command-key equivalent preserves the same source boundary as the Insert menu, including adjacent format codes.
Find Format Code can also supply an exact boundary before an ST stack record.
Palette clicks at that boundary retain the whole original record, its ID and
custom bytes. Representable typing and plain paste also retain source at that
explicit boundary, using the already-active font and canonical byte encoding.
Delete/Backspace also support this explicit boundary when the removed grapheme
aligns with complete glyph records. Ordinary visible ST carets remain guarded.
Escape returns without discarding the source position; actual caret movement
still resets it. Full web saves,
recovery and native exports retain supported byte-preserving edits. Complete
native font coverage, TCC/Sambhota keyboard mapping and native window behavior
remain unverified; browser fallback may display glyphs absent from a chosen face.

`test/stack-character-palette.browser.mjs` covers explicit ST boundaries, including
96 byte/caret/current-font comparisons with bounded original receiver execution,
history, custom-record export and print. The original caret location is seeded;
this does not verify native Find Format Code, selection or Windows rendering.

`test/character-source.browser.mjs` checks aliases, whole stacks, combining marks,
source IDs, history, fallback guards, recovery, web/native persistence and PDF.
`test/character-shortcut.browser.mjs` compares menu/Control/Command entry,
Cancel/navigation/history, composition guards and source-preserving exports.
`test/character-switch.browser.mjs` checks the receiver-derived ST/FN rules,
repeated input, EOF, history, target guards, recovery and native exports. A bounded
original trace executes dispatch and receiver record insertion (232 seeded
cases), with UI/delegated procedures omitted and memory copying substituted.
An additional 24 receiver cases cover four seeded Western source families,
interior/EOF and three Tibetan targets; the receiver does not inspect the font
names. `test/western-character-palette.browser.mjs` compares those byte/caret
rules and checks subsequent typing, history, recovery, imports/exports and PDF.
The same suite checks that Locked Keyboard and Typeover toggles keep the live
caret or backward selection even before a queued selectionchange event updates
the saved bookmark. This repairs a browser selection race; it does not verify
native mode behavior. Other Western charsets and unmapped Sambhota remain guarded. This is not Windows
runtime, font-metric or selection-lifecycle verification.
The receiver alone does not delete a seeded selection; keep the documented
visual replacement workflow until the complete Windows lifecycle is verified.

Equivalent insertion runs are joined so Tibetan combining marks stay with their
base character, including PDF text extraction. Distinct formatting and semantic
image/Hard Shad wrappers remain distinct. Run
`BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/character-select.browser.mjs`
and `node rebuild/test/legacy-character-palette.browser.mjs` with the same BASE_URL.

File → Save Template Only exports a `.pecha-layout` web template. Pecha → Load
Layout Template or File → Open applies it to the current document with one undo
step. Templates contain paper/margins, page types/counts, frame and line geometry,
placement, outside annotation space and number size/inset/position. They preserve
body text/styles, fonts, images, annotation text, numbering starts, yi-go/dzog
settings and view preferences. Exporting a template does not save dirty body text
or replace the last full-save baseline used by Revert. Opening a template after
Close starts a blank document with that layout. Invalid fields or geometry leave
the document unchanged. Native `.pxt` 0.1 layout import is also available; native template export is available through File → Export Layout to PXT.

Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/layout-template.browser.mjs`
for export boundaries, application, selection/history, lifecycle, invalid files,
file-read races, Wrap to Window and landscape PDF checks. This web file workflow
is not proof of native template compatibility or Windows layout equivalence.

File → Save Annotations Only exports `.pecha-annotations` files. Open applies
all six front/back note sets, lower-left notes, outside spacing and numbering
controls without replacing body text, fonts, images, paper or page-type settings.
Note font families that previously inherited the body font are made explicit in
the exported notes; mixed run fonts/styles remain intact. Fonts still need to be
available in the receiving browser. Annotation spacing may move the text frame.

Application validates the combined document, sanitizes note HTML and supports
selection restoration, undo/redo and blank-document startup after Close. Export
does not save dirty body edits or reset the full-save Revert baseline. Native
`.pxa` import and export are available experimentally. Run
`BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/annotation-file.browser.mjs`.

File → Save Content Only exports `.pecha-content` files. Open loads their body
text/styles, default fonts, font history, images, note sets, numbering starts/title
flags, yi-go, dzog thik and kerning into the current layout. Paper/margins, page
types/counts, frame and line geometry, outside annotation space, placement and
number appearance stay with the receiving document. Content export follows full
Save's policy of omitting inactive yi-go images and unreferenced assets.

Loading validates before replacement. Unsaved content or note changes prompt to
save/discard/cancel; preserved layout-only changes do not. Sequential content
files can reuse one loaded template. Content loading resets Typeover and old
undo history, retains Wrap to Window, and starts from default layout after Close.
The assembled content-plus-layout document stays unsaved until a full Save; its
initial assembled state is the Revert baseline. Content export does not move
that baseline. Native `.pxc` export is now available for text plus inline and yi-go images; 0.6 import, including bounded native1.0/1.1 PNG records, is also available; original runtime behavior remains open.
Run `BASE_URL=http://127.0.0.1:61845/rebuild/ node rebuild/test/content-file.browser.mjs`.

Pecha → Layout Controls → Folio Numbers now includes “Add jyon (བྱོན།) to the
final folio.” The suffix follows the last folio front after pagination, including
a final blank page created by a hard break. It respects disabled/title-hidden
folio numbering and stays outside editable body text. Reused pages refresh when
repagination moves the last folio. Print uses the complete document page count,
so odd/even passes and multi-up sheets keep the suffix on its original folio.
The existing setting survives full/content/annotation files and recovery; layout
templates leave it unchanged. The guide and prior static research support this
behavior; original Windows runtime and legacy font selection remain unverified
or incomplete. Run `node rebuild/test/folio-jyon.browser.mjs`.

The Folio Numbers tab also supports a fixed Rhino/Seru phrase. Paste formatted
text and edit it with Delete/Backspace; the folio point size applies uniformly,
while pasted font families, color and emphasis remain. Enabled phrases appear
on every front, including title pages and zero-numbered documents, replace
ordinary numbers, and omit Jyon. An empty enabled phrase stays blank. Disabling
retains the phrase for later use. Body text and normal document mode are unchanged.
Full, content and annotation web files and recovery preserve the settings;
layout templates retain the receiving phrase. Older v1 files without phrase
fields default to disabled/empty. Annotation exports materialize inherited fonts
so phrases can be reused with a different body font. The guide and existing
static dispatcher/stream research support these rules; native file encoding,
legacy font selection and original runtime/metrics remain open. Tests:
`node rebuild/test/folio-phrase.browser.mjs`.

File → Export to RTF downloads the logical body with Unicode text, fonts,
half-point sizes, color, emphasis, paragraph alignment, tabs, soft breaks,
explicit page breaks and inline PNGs. Automatic pagination adds no breaks;
page images, frames, annotations, numbering, yi-go and dzog thik stay outside
the export. Hard Shad exports its visible Unicode shad and disposable Rinchen
projections retain their original characters. Export does not mark the full
document saved, move its Revert baseline or clear recovery/history.

Inline PNG bytes and scaled dimensions are preserved with a half-point baseline
shift; side spacing is currently omitted with a status message. Sub/superscripts
use standard RTF positioning, translucent colors flatten against white, and
unsupported color syntaxes fall back to black with a message. Fonts are named,
not embedded; reader substitution and layout can differ. Native Windows comparison and exact image/font metrics remain open.
Run `node rebuild/test/rtf-export.browser.mjs`; its independent macOS text-reader
checks use `/usr/bin/textutil`. Control syntax follows Microsoft's
[RTF specification](https://www.biblioscape.com/rtf15_spec.htm).

File → Import RTF file and Open now import RTF body text into the current
layout. Unicode and supported legacy encodings map to editable formatted runs.
Supported legacy font names match regardless of ASCII letter case in both byte
parsing and conversion, retaining size scaling and provisional mapping warnings.
Tests cover all 103 mapped families and DBCS-declared legacy fonts in
`node test/rtf-font-case.test.js` and `node rebuild/test/rtf-font-case.browser.mjs`.
Paragraphs, soft breaks, explicit page breaks and inline PNG dimensions are
retained. Current annotations, numbering, yi-go and layout remain in place.
The imported combination is unsaved until saved as a full web document.
Replacement supports Save/Discard/Cancel, recovery and an imported Revert baseline.

Recognized Sambhota fonts without a Unicode mapping also reject visible glyph-byte
imports before replacing the current document. The classic reader and its rich
clipboard paths show replacement markers and a warning. Explicit Unicode text,
skipped Unicode fallback bytes, unused font entries and hidden text do not need
a glyph map. Supported Dedris/Ededris mappings are unchanged. Native and RTF
readers share the family classifier; neither invents missing mappings.
Tests: `node test/rtf-sambhota.test.js` and
`node rebuild/test/rtf-sambhota.browser.mjs`.

Cropped pictures reject the import before replacement. Non-PNG pictures and
embedded objects are skipped with warnings; tables become tabs and lines.
Raised/lowered text, paragraph spacing/indents, custom tab stops and highlighting
are not reproduced; applicable controls report a warning. Fonts may substitute,
legacy mappings remain provisional, and original font-selection dialogs and
Windows runtime/visual equivalence remain open. These are body imports, not
complete RTF page-layout conversions. Tests: `node rebuild/test/rtf-import.browser.mjs`.

Edit → Find Next/Previous Format Code now navigates effective formatting changes
with Ctrl+>/Ctrl+< (Ctrl+period/comma also work). The status names each font,
size, emphasis, color, alignment, tab, return, page-break or Hard Shad boundary;
changes sharing one position are visited individually. Navigation does not wrap
or alter content, save state, undo or print output. Automatic pagination adds
no codes. It works in ordinary and Wrap views too.

Compatible retained native bodies use original command order and distinct shared-offset
positions. Supported Unicode typing before a selected retained style command uses
preceding formatting and preserves old records. Other bodies use a canonical scan.
General code deletion/selection, native keyboard mapping and Expose Mode remain open.
See [the format-code contract](FORMAT-CODE-PARITY.md) for insertion limits.
Native runtime comparison is still required.
Run `node rebuild/test/format-codes.browser.mjs`.

Options → Rinchen Pung Shad Conversion now exposes all four choices through a
dialog: enable conversion, second shad, ignore yi-go shads and title pages.
The option starts disabled for new and older web documents. Choices persist in
full documents, content-only files and recovery; changes support Undo and Cancel.
The live renderer rechecks actual visual lines after edits, layout changes,
font loading and wrapped-window resizing. Print uses its own physical layout.
Single-page and cross-page Copy/Cut remove display wrappers and retain original
Unicode and the base font; Save and RTF export also keep source characters.

Conversion currently recognizes Jomolhari. Image yi-go first lines are skipped
unless Ignore yi-go is enabled; uncertain superscript/transformed lines are
skipped. Title eligibility follows the existing static2.9 global-line rule,
which still needs comparison with Windows and the older guide. Unstable layouts
fall back to ordinary shads with a visible status, after at most32 passes.
Legacy fonts, original defaults, exact native glyph/font metrics and runtime
parity remain open. Run `node rebuild/test/rinchen-controls.browser.mjs`.
Caret font controls, Character Select, Hard Shad recognition and yi-go prefixes
use the logical source font when a caret or first character is projected.
The temporary display face is excluded from document font history.

File → Import .DCT (TibetDoc) File and Open .dct now show import settings for
Latin, Tibetan and diacritical text. The bounded existing decoder supports one
PKTC5 or numeric TibetDoc2–5 body record, including known older-slot corrections,
CSX+ Unicode equivalents, center/left toggles, tabs, returns and explicit pages.
Consecutive same-kind glyphs share text runs for Tibetan shaping. Tibetan uses
Jomolhari at75% of the legacy point size; Latin and diacritical sizes/fonts are
independent. Diacritical text uses a Unicode substitute instead of Times_CSX+.
Accepted choices remain available for later imports in the current session.

The receiving page layout, notes, numbering, yi-go and Rinchen settings remain.
Imported body/page images are replaced; the yi-go asset is retained. The combined
document is unsaved, with Save/Discard/Cancel replacement, an imported Revert
baseline, recovery and stale-read/settings guards. Invalid headers, oversized
files, unsupported structural controls and multiple body records reject before
replacement. Unknown glyphs remain visible as U+FFFD with reported counts.

Import is experimental: most source formatting/layout, native TCC typeface and
installed-font checks, exact glyph/ornament mappings and Windows dialog/runtime
comparison remain open. This does not provide native DCT export or complete
TibetDoc compatibility. Run `node rebuild/test/dct-import.browser.mjs`.


Native layout templates (`.pxt`) load through Pecha → Load Layout Template or
File → Open. The bounded standalone INI reader preserves receiving content,
annotations, numbering starts, fonts, images, automatic marks and DPR settings.
It maps native thousandths-of-inch paper dimensions/margins, first-baseline
positions, frame BGR colors, cumulative page-type ends and number placement.
Tibetan number size uses the existing legacy-to-Unicode 0.75 ratio. Missing
settings retain current values. Unknown/duplicate fields, unsupported versions,
invalid geometry and unsupported settings reject before application.
A number-font index cannot identify a font without a font table and produces a
warning; active and inactive outer-box inset values are retained. DPR sections retain their
own title/opening counts. This is experimental format compatibility, with
original font metrics, print geometry and Windows runtime verification open.

Run `node rebuild/test/native-template.browser.mjs` with `BASE_URL` for native
layout mapping, atomic rejection, retention, undo, lifecycle, Save/Open and PDF.


File → Export Layout to PXT writes a standalone native 0.1 template with ASCII
fields and CRLF endings. It preserves the current document and its undo/Revert
state. Paper dimensions/margins use thousandths of an inch; number sizes use
whole native font points; other spacing uses six decimals. Rounding is reported
and the rounded file is validated before download. Export includes global layout
only, with no body/annotation text, images, font table, numbering starts, automatic
marks or DPR section overrides. Keep a full web save for those settings. Original
Windows acceptance and font/print fidelity remain unverified.

Run `node rebuild/test/native-template-export.browser.mjs` with `BASE_URL` for
framing, existing-parser agreement, exclusions, precision/rejection, document
state preservation, reimport and PDF checks.


File → Open accepts native `.pxa` 0.1 annotation files (up to 1 MB). The existing
length-aware native decoder supplies Windows codepages and legacy Tibetan
conversion; the modern adapter maps all 24 note slots and three front lower-left
notes, rich font/color/emphasis, folio/fixed phrase and Arabic numbering controls.
Body text, geometry, images, automatic marks and DPR settings remain intact;
application is one undo step and does not replace the full-save Revert baseline.
Missing notes clear the receiving note set; omitted counter settings keep their
receiving values. Number-font references without portable context produce a
warning. Unmapped glyphs stay visible as replacement characters.

Native inherited TCC faces use the TibetanMachine Unicode mapping, with
Jomolhari substitution and the existing 0.75 size ratio. Notes remain single-line:
breaks/tabs flatten, and embedded size/alignment codes use slot size and placement.
Unsupported codes warn; images, unresolved font references, malformed envelopes,
truncated records and invalid geometry reject before application. Original
Windows acceptance, font metrics and placement remain unverified. PXP versions outside 0.5/0.6 and PXP/PXC image integration are still open.

Run `node rebuild/test/native-annotations.browser.mjs` with `BASE_URL` for native
annotation scopes, Unicode/styles, retention, undo, malformed inputs and PDF.


File → Export Annotations to PXA writes native `.pxa` 0.1 through the shared
native encoder, using rendered rich-note styles rather than legacy markup.
All 24 note slots, three front lower-left notes, fixed folio phrase and global
numbering/placement are included. Disabled text is retained. Body, page layout,
automatic marks, images and DPR sections are excluded. Export leaves selection,
dirty state, undo and the full-save Revert baseline intact.

Tibetan Unicode is converted to legacy TCC slots; supported Windows charsets
carry other scripts. Unrepresentable characters, font names beyond the native
31-byte limit and streams above 256 encoded bytes (including formatting) reject
before download. Sizes round to native whole points and spacing to six decimals;
rounded results are revalidated. Warnings explain font substitution, numbering
font omissions, sub/sup positioning, color transparency and unsupported lower
slots. Native Windows acceptance and print/font equivalence remain OPEN.

Run `node rebuild/test/native-annotation-export.browser.mjs` with `BASE_URL`
for framing, all slots, valid font IDs including spaces, exclusions, errors,
history/selection preservation, charsets, native reimport and PDF checks.


Menu descriptions explain the current web workflow, including file formats and
unavailable-state reasons. Pointer hover and keyboard focus preview help in the
status area; dismissal restores the latest action/error message. Long menus
scroll above that area. Escape returns focus to the menu trigger; Tab continues
through the menubar. Undo/Redo availability follows document history. These are
web interaction checks; original runtime menu behavior remains unverified.

Run `node rebuild/test/menu-help.browser.mjs` with `BASE_URL` for menu coverage,
status restoration, async errors, keyboard/pointer dismissal, selection/history
preservation, disabled states and desktop/mobile menu geometry.


File → Export Content to PXC writes native `.pxc` 0.6 with text, inline images and active yi-go images.
Rendered rich text becomes native font/size/color/emphasis/alignment records;
paragraphs and explicit line breaks become hard returns, page breaks retain
native form feeds and fixed Hard Shad atoms retain their special control. Literal
legacy-looking braces remain text. Named DPR styles become explicit formatting;
section names/starts, style definitions and page layout are excluded.

Annotations, fixed folio phrase, numbering starts/title flags, text yi-go,
Rinchen and dzog-thik controls are included. The receiving native layout supplies
paper, line settings, numbering sizes/fonts and placement. Keep a full web save.
Unsupported glyphs, fonts beyond31bytes, oversized note streams, blank content
and out-of-range native image placements reject before download.
Sizes round to native whole points (Tibetan uses the existing0.75 ratio); raised
text positioning and yi-go color preferences warn. Export preserves document,
selection, history, dirty state and full-save Revert. Native PXC images
remain OPEN, as do original Windows opening/printing and font fidelity.

Run `node rebuild/test/native-content-export.browser.mjs` with `BASE_URL` for
framing/checksum, body/mark/settings scope, mixed scripts, rejection, named styles,
state preservation and independent classic import/print. These are web self-tests,
not original Windows runtime evidence.


File → Open accepts native `.pxc` 0.6 files up to12MB with body streams
up to8MB. Header/font table, native body length/checksum and length-prefixed
NONBODY streams are checked before content replacement. Unsupported versions,
duplicate/unknown settings, truncated controls, unresolved fonts, unsupported
text sizes and unsupported or invalid image records reject without changing the document.

The import keeps receiving paper, page types, line controls, placement, numbering
size/position and outside annotation spacing. It replaces body text, notes,
numbering starts/title flags and automatic text marks. Old image placements and
DPR section boundaries clear with the old body; named style definitions reset.
Unsaved-content Save/Discard/Cancel and batch content workflows use the existing
content-file lifecycle. Imported combined content/layout remains unsaved until a
full web save. Native body text without a size uses the receiving body size.

Legacy fonts substitute Unicode Jomolhari; adjacent equal-style subfont text is
merged for shaping. Unmapped glyphs stay visible as replacement characters.
Hard Shad controls stay fixed atoms; native alignment changes inside a paragraph
apply to the entire paragraph with a warning. Unsupported body codes warn.
Yi-go takes native font/color codes and web color preference; compare marks and
pagination with Windows. Native images, older PXC versions and original runtime comparison remain OPEN.

Run `node rebuild/test/native-content-import.browser.mjs` with `BASE_URL` for
body/annotation/mark scopes, layout retention, unsaved-content handling, framing
and checksum rejection, mixed scripts, unknown glyphs, save/re-export and PDF.


### Experimental native document export

File → Export Document to PXP writes `.pxp` 0.6 with body text, inline and yi-go images,
formatting, all native note slots, numbering starts, automatic text marks and
global layout. It combines the tested PXC payload and PXT settings using the
original full-document framing and body checksum. The selected Arabic number font is
registered in the full font table even when unused in the body. Unsupported
Tibetan-font substitutions are reported. Tibetan folio font selection remains a
Windows preference. Page-image export is supported; PXP 0.5/0.6 import with bounded native1.0/1.1 PNG images is available.

Native precision changes and unsupported formatting are reported; invalid images,
unrepresentable text, excessive native stream lengths and invalid geometry
reject before download. Export preserves the current selection, undo history,
dirty state and full-save Revert baseline. Per-text sections, reusable style
definitions, kerning and print preferences are omitted. Keep a full `.pecha-web`
save. Original Windows opening, font metrics, line breaks and printed geometry
remain unverified.

Run `node rebuild/test/native-document-export.browser.mjs` with `BASE_URL` for
full-file framing, independent classic loading/printing, complete template
fields, note slots, Tibetan text, atomic rejection and source-state checks.
These browser checks do not establish Windows parity.


### Experimental native document import

File → Open accepts `.pxp` 0.5 and 0.6 up to 12 MB. The complete binary envelope,
font table, length-prefixed notes and body checksum are validated using the
strict PXC reader. The embedded template is checked independently for duplicate,
unknown or invalid settings before applying its paper, frames, line geometry,
placement and number sizing. Both content and global layout replace the current
document. Unsupported versions, invalid or unsupported image records, unresolved
number-font references and malformed files leave the current document intact.

Save/Discard/Cancel protects unsaved work. Import clears prior image placements,
DPR section metadata and undo history, resets the view, and remains unsaved until
a full web copy is downloaded. Repeated native imports also require confirmation
when the previous conversion has not been saved. Ordinary native Arabic number
font names are retained; unavailable fonts use browser fallbacks. Legacy/symbol
number fonts receive an explicit Times New Roman substitution warning. Absent body sizes use the12pt web
default. Fonts, preferences, pagination and physical printed geometry still need
original Windows comparison. No native runtime parity is implied.

Run `node rebuild/test/native-document-import.browser.mjs` with `BASE_URL` for
full replacement and lifecycle, binary/template rejection, all27 note slots,
Tibetan/codepage text, native re-export, save/reopen and print/PDF evidence.


### Outside-box inset

Pecha → Layout Controls → Title, Fancy or Body now offers **Squeeze Outside Box**
and **Outside Box Inset**. The inset moves all four frame edges inward without
changing the physical pecha height, paper margins or sheet placement. Text,
inside annotations, numbering, volume labels and page-image attachments follow
the inset; outside annotations remain anchored to the paper margins. Existing
line counts and spacing remain under the layout controls. Ordinary mode ignores
the inset.

Each page type retains its own enabled state and amount, including an amount
stored while disabled. Invalid dimensions reject before application. Old web
documents and version-1 layout templates default to disabled with zero inset.
Save/open, undo/redo and native PXT/PXP layout import/export preserve the values.
The geometry follows the guide's Figures21–22 and the researched native fields;
exact original baseline, nested-box and printer measurements remain unverified.

Run `node rebuild/test/outer-box.browser.mjs` with `BASE_URL` for geometry,
selection/history, older files, native roundtrips, reflow, attachment positions,
DPR labels and print/PDF checks.


### Original PXP 0.5 files and wider text margins

The original 0.5 header, font table, length-prefixed notes, embedded layout and
body checksum now pass the same strict checks as 0.6. Native exports still use
0.6. The disabled `SkinnyNamcadEn=0` flag is accepted; enabled narrow-namcad
spacing rejects before replacing the current document because its legacy-font
behavior is not implemented. A disabled note with zero size retains its text
and uses 20 pt if enabled, with an explicit conversion warning. Enabled zero-size
notes and other out-of-range sizes still reject.

Side Margins (Box to Text) now supports widths beyond 0.5 in, bounded by the
remaining physical text column after frames, annotations and squeeze insets.
This allows the original multicolumn example's 1.46 in margin.

Run `node rebuild/test/native-v05.browser.mjs` with `BASE_URL`. Optionally set
`ORIGINAL_SAMPLE_DIR` to an external original sample directory: Chenrezig,
Jangchub, MultiColumnExample and textExample1 are checked for import, web
save/reopen, native re-exported body content and print/PDF. Mahaguru's enabled
narrow-namcad option is checked for explicit rejection. Original files are not
bundled in the repository. These tests establish conversion, not Windows
runtime or exact font, pagination and print equivalence.

### Stable formatting at automatic page boundaries

Pagination and partial reflow remove formatting wrappers emptied by cutting a
paragraph. Repeated save/reopen no longer accumulates empty spans at those
boundaries. Authored empty formatting, soft breaks, hard page breaks and
image/shad atoms are preserved. Existing empty runs in older saved documents
are not globally removed, and pagination can still split nonempty style runs.

Run `node rebuild/test/pagination-runs.browser.mjs` with `BASE_URL` for nested
formatting, Tibetan combining sequences, repeated saves, width changes and
continuation editing with undo/redo. The optional original PXP corpus now checks
exact saved-document equality after reopening, without ignoring empty spans.

### Locked Keyboard

Click **Normal Kbd** or press **Ctrl+K** to switch to **LOCKED Kbd**. Typed text
uses the fixed font chosen in **Format → Font for Locked Kbd** regardless of the
caret's surrounding font. The family/size toolbar fields show that choice and
are disabled; the status bar continues showing the caret font. The normal Font
dialog is disabled until Normal mode resumes. Changing the preset does not
reformat a selection or create a document undo step.

The preset supports family, size, bold, italic, underline/strikeout and color.
It applies to Unicode typing, IME composition, cross-page replacement, typeover,
tabs and hard shad. Clipboard formatting and explicit Character Select choices
remain separate. Mode and preset last for the current browser session across
document changes; they are not document settings and reset on reload. This web
version starts with Jomolhari 20 pt. Original defaults/preference persistence,
TCC/Sambhota keyboard mapping and Windows runtime equivalence remain unverified.
Use the system Tibetan keyboard for Unicode input.

Run `node rebuild/test/locked-keyboard.browser.mjs` with `BASE_URL` for selection,
fixed-font insertion, IME cancellation/commit, history, atoms, save/reopen and PDF.

### First-line baseline positioning

The editor measures the browser's actual first-line baseline after pagination
instead of estimating it from line height. It positions that baseline at the
configured page-type top distance (including outside-box inset), or the ordinary
mode baseline adjustment. Screen guides and printed pages use the measured
offset. Roman/Tibetan font sizes, blank first lines and mixed first-line fonts
therefore share a defined starting position. Temporary measuring elements never
enter saved content; Wrap to Window remains a continuous editing view.

Run `node rebuild/test/first-baseline.browser.mjs` with `BASE_URL` for independent
glyph-metric checks, history, page types, print placement and save/reopen.
This fixes the first baseline, not all subsequent mixed-font line heights or
native glyph metrics. The original font-specific Tibetan raising control still
needs a verified mapping to substituted Unicode fonts and remains unavailable.

Automatic yi-go text and images share this measured first baseline, including
when the prefix uses a different font or later text on the line is larger.
Image raising is relative to that baseline. The prefix stays outside editable
and saved body text, and its measured placement is reused for print.
`test/yi-go-baseline.browser.mjs` checks different fonts, mixed sizes, page types,
squeeze, ordinary continuations, image offsets, editing/history and print.
Original font recognition and exact native Tibetan glyph positioning remain open.

### Native inline and yi-go image export

PXC/PXP export adapts embedded PNG assets and each inline occurrence to native
1.1 image records. Active image yi-go has its own record; disabled drafts and
unused inline placements are omitted from the export. Pixel data stays unchanged;
PNG resolution metadata is normalized for native DPI rounding. Scale/DPI use
whole values and offsets use six decimals, with precision warnings. Image-only
body content is supported. Fixed-page images are also supported with the scope rules below.

Keep the full web save: native image import/export remains experimental.
The modern and preserved classic studios can reopen bounded 1.0/1.1 PNG records.
Original Windows image loading, rounding and physical printing remain unverified.
`test/native-image-export.browser.mjs` checks body checksums, ordered image
records, deduplication, resolution/offsets, PNG data, invalid files, no mutation,
classic reopening and PDF output.

### Native fixed-page image export

PXP export retains fixed-page images at all six anchors, including future-page
assignments. PXC exports only placements within the current paginated web page
count and reports omissions. It requires Wrap to Window to be off and fonts to
finish loading; full PXP export does not depend on that page count. The web copy
retains every placement. Page-image-only documents can export when an image falls
within the exported scope. Shared assets and inline/yi-go records remain intact.

Native page offsets below0.01in are raised to0.01in with a notice, matching the
observed native reload rule. Native scale/DPI/offset precision and placement
limits are validated before download. Native pagination, inner-box visibility
and the receiving layout can differ from the web preview; compare in Windows.
Native image import supports bounded 1.0/1.1 PNG records in the modern editor.
Run `test/native-page-image-export.browser.mjs` for scope, six anchors, future
assignments, font/wrap guards, image-only content, source preservation and print.

### Native1.1 image import

PXC0.6 and PXP0.5/0.6 can load native1.1 PNG image blocks, including inline
occurrences, image yi-go and all six fixed-page anchors. PXC retains the receiving
layout; PXP replaces it. Future-page image assignments are retained. Native integer
PNG density, the72DPI missing-density default and the explicit96DPI zero-density
fallback survive web save/reopen, clipboard and native re-export without altering
source pixels. Cached table DPI never overrides the embedded PNG density.

Import validates record counts/indices/fields, dimensions, offsets, checksums,
PNG structure and referenced images; the Open workflow decodes the PNG pixels
before confirmation/replacement. Malformed files leave the current document
intact. Limits:12MB file,100 assets,500 inline placements/500 page placements,
16 million pixels per image and64 million total; other legacy record sizes and non-PNG
payloads remain unsupported. Unreferenced records are reported and omitted.
Actual Windows import, glyph metrics, anchors and physical print remain unverified.
Run `test/native-image-import.browser.mjs` for valid roundtrips, malformed-record
and PNG rejection, density rules, editing/history, full-save reopening and PDF.

### Page-image attachment fallback

When an image adjustment opens, or its destination page changes, unavailable
box anchors fall back on the same side: outer box to inner box to text, or
inner box to outer box to text. The dialog reports the pending attachment
change; Apply/OK commits it and Cancel retains the last applied placement.
Existing assignments remain visible when box widths become zero until edited.
This follows static native drawing/dialog evidence; original runtime clipping
and exact width thresholds remain unverified. The classic renderer currently
suppresses zero-width box attachments and is not a reference for that edge.
Run `test/page-image-anchor-fallback.browser.mjs` for fallback combinations,
page-type changes, draft/history/save behavior and retained-image print checks.

### Image density when sharing assets

Inline/page insertion, yi-go selection, internal image paste and RTF import
share an embedded PNG only when its bytes and both effective DPI values match.
This preserves the size of native imports whose integer density or72DPI
missing-density default differs from a direct PNG import. Equal-density copies
still share one asset; differing density variants retain independent metadata
through save/reopen and export. Source PNG pixels are unchanged.
Run `test/image-density-sharing.browser.mjs` for insertion, clipboard/history,
yi-go, retained-image RTF import, equal-density reuse and print/native export.

### Legacy native1.0 image import

PXC0.6 and PXP0.5/0.6 also accept version 1.0 image blocks with complete
28-byte asset and 40-byte inline records. This older layout contains inline
and image yi-go placements, with no fixed-page records. Both variants use
the same bounded PNG/CRC/offset/density/geometry checks and pixel decoding.
Truncated records, unsupported sizes, nonfinite values and unresolved references
reject before replacing the document. Save a full web copy; native re-export
writes 1.1. No original image-bearing 1.0 fixture or Windows opening is verified.
Run `test/native-image-v10.browser.mjs` for binary variants,1.1 comparison,
image-only/yi-go-only content, malformed input, save/reopen and print/export.


### Text boundaries that follow content

In **Texts in volume**, choose current start pages and enable **Keep starts with
text**. The first line of each chosen page becomes a stored text boundary. Names,
folio resets and title/opening frame counts follow that content during editing,
font changes and repagination. Arabic page numbers remain continuous. A start
inside an automatically split paragraph creates two logical paragraphs while
retaining their text, direct formatting and named styles. Existing fixed-page
volumes remain supported until this option is enabled.

Each text begins on a new page; no blank back pages are added. Boundaries survive
full/content web saves and recovery. Removing an entry keeps its content and an
ordinary page break. Deleting a boundary in the editor removes its entry, reports
that change, and can be undone. Pasting text never duplicates volume identities.
Native and RTF exports retain ordinary page breaks but not the web section
metadata. Keep a web copy for editing the volume. Change boundaries in paginated
view; Wrap to Window retains the last physical start numbers until repagination.
Fixed-page image assignments continue to refer to physical page numbers.

`test/text-boundaries.browser.mjs` exercises reflow, Tibetan text, formatting,
undo/redo, empty sections, clipboard, save/content/recovery, native/RTF export,
Rinchen, ordinary mode and print. Automatic front/back padding, label collisions
and original runtime equivalence remain open.


### Whole-text reading order

After saving at least two texts with **Keep starts with text**, reopen **Texts in
volume** and use **Move up / Move down**. The rows stage a new reading order;
**Save volume** moves the complete text chunks and recalculates start pages.
Cancel or Escape discards the staged changes. One undo/redo restores/reapplies
the order and its settings. Names, folio resets, title/opening counts, paragraph
styles and inline images travel with each text. An unsectioned preface stays
first. Page numbers shown while staging refer to the pages before the move.

Save or cancel the order before adding/removing texts or changing boundary mode.
Use paginated view. Fixed-page images at all six attachment points move to the
same relative page within their text; images in an unsectioned preface or beyond
the current document keep their absolute page. Image IDs, assets and adjustments
are preserved. This relocation happens only for an explicit reading-order move;
later editing/reflow still uses fixed page assignments. Text-column attachments
(slots 2 and 4) preserve their relative page and width reservations during a move.
Active yi-go also blocks image moves because its odd/even eligibility can change
page lengths. Save title/opening-count changes separately before moving images.
Inline images remain supported. No blank front/back pages are inserted. Reading
order remains separate from odd/even printing and sheet-slot order. Full/content
web saves and recovery retain the new volume; native/RTF exports retain the body
order and ordinary page breaks but omit section metadata.

`test/text-column-order.browser.mjs` compares per-text pagination, wrapping, folios and image geometry across all five nonidentity permutations of three texts, plus cancel/history, recovery, web/native saves and print passes. These are DPR web acceptance checks, not original Windows runtime verification.

`test/text-order-images.browser.mjs` covers box-image relocation, preface/future assignments, guards, cancel/history, full/content/recovery, native export, print passes and mobile controls.

`test/text-order.browser.mjs` covers exact chunk/style/image preservation, staged
cancellation, selection/history, labels/frames/folios, metadata edits, reflow,
save/content/recovery, prefaces and empty sections, native/RTF output, fixed-image
and invalid-order guards, all/odd/even printing, keyboard controls and mobile.
This is a DPR workflow extension, not original Windows runtime verification.


### Fitting text names beside numbers

Volume names wrap and shrink to fit the free space in each end box beside the
Tibetan folio or Arabic number. **Label size** remains the saved maximum; fitting
changes the rendered name only, independently for each side and page. The text
is centered in that free space and retains its inward reading direction. The
minimum is 4 pt. No text is truncated and number sizes/insets are unchanged.

When a name still cannot fit, or a number overflows its named end box, **Texts in
volume** and **Print options** list affected pages. Widen the end boxes, shorten
the name or reduce the number size. These warnings do not prevent printing.
Print uses the same measured name positions and sizes as the editor, including
odd/even passes. Native exports still omit volume names; keep a web copy.

`test/end-labels.browser.mjs` checks long Latin/Tibetan names, page types, squeeze,
asymmetric margins, number collisions, save/content/history, impossible geometry,
legacy/custom folios, mobile settings and print/PDF. Physical printer results,
optical alignment and original Windows runtime equivalence remain unverified.


### Image size checks before insertion

Choosing or pasting an inline PNG checks whether its initial size exceeds the
current text-line width, then whether it exceeds twice the line height. Choosing
a fixed-page PNG checks half the current text-line width, then the pecha height.
Width takes precedence when both limits are exceeded; equality does not warn.
Continue opens image adjustments, where scaling remains available. Cancel keeps
the document, image assets, history and selection intact. Editing while a PNG
is decoding cancels the stale insertion.

Checks use the image's DPI-aware dimensions at100% scale and the destination
page's current web geometry, including reserved space for text-attached images.
Structural caret bookmarks distinguish the start of a page from the preceding
page's end. Native warning order and limits have guide/static-binary evidence;
exact Windows device-unit/DPI rounding and runtime behavior remain unverified.
These checks do not constrain subsequent image adjustments or existing imports.

Run `test/image-size-checks.browser.mjs` for warning priority/thresholds, clean
cancellation, DPI, hard-page boundaries, ordinary mode, PNG clipboard paste,
delayed decoding, undo/redo, reopening and scaled-image PDF output.


### Arabic page-number font

Pecha → Layout Controls → Page Numbers → **Number font** selects a family
independently of the body and Tibetan folio fonts. Apply changes the displayed
number and print output; Cancel discards unapplied choices and Undo restores an
applied change. Common font families, document-used families and the current
imported family appear in the list. Unavailable fonts use browser fallbacks.

Full web saves, web layout templates and web annotation files retain this choice.
Older version-1 files default to Times New Roman, preserving their previous
appearance. Native PXP import/export preserves supported font names through the
full font table. Native PXC/PXT/PXA partial files retain the receiver's number
font; exports report omitted choices. Native legacy/symbol number-font behavior,
installed-font enumeration and exact Windows metrics remain unverified.

Reference: original guide section 8.4.2 and the 2.9 Page Numbers dialog resource.
Run `node rebuild/test/number-font.browser.mjs` with `BASE_URL` for UI/history,
older-file migration, native font-table indexing, partial-file scope and print
checks. Passing these web tests does not establish original runtime parity.


### Arabic page-number placement

Center and Bottom now use the original baseline relationships for 0° and 90°
Arabic numbers. Rotated Center centers the full number's advance, including
multi-digit numbers. Horizontal Center uses the font descent below the box
midpoint. Bottom keeps the baseline 0.05 inches above the inner bottom edge;
the horizontal inset no longer changes its vertical placement. The right
baseline clearance includes 0.04 inches plus the double-frame gap and inset.
Squeezed frames and outside annotation space affect the available box.

These relationships come from targeted static analysis of the original 2.9
number drawing routine, supported by guide section 8.4.2. Browser measurements
supply font advance, baseline and descent. They do not reproduce GDI device
rounding or prove Windows/physical print equivalence. Numbers are positioned before
end-box label fitting; print copies the measured screen geometry. Authored number size and
inset are not automatically changed.

Run `node rebuild/test/number-placement.browser.mjs` with `BASE_URL` for baseline,
rotation, one/four-digit width, font/size, inset, double frame, squeeze, narrow
viewport, save and print checks. Original runtime verification remains open.


### Fixed folio phrase orientation (DPR extension)

Texts in volume → Tibetan number orientation now applies to rich fixed folio
phrases as well as ordinary numbers. Inward and outward modes center the phrase
on the end-box midpoint and retain its fonts, color, emphasis and authored size.
Original vertical layout restores the existing fixed-phrase orientation and
position. Phrases still appear only on their original front pages, including
titles, and do not gain a number or Jyon suffix.

Full/content web saves retain the orientation. End-box names fit around the
oriented phrase; an impossible fit with names still warns without shrinking the
phrase. Screen and print use the same orientation. This is a DPR extension,
not evidence of original Windows behavior. Optical alignment and physical print
comparison remain open. Run `node rebuild/test/phrase-orientation.browser.mjs`
with `BASE_URL` for geometry, history, rich-text persistence and print checks.


### Tibetan adjustment for images (partial support)

Format → Line → Tibetan Font Adjustment now shows the document's saved value
and lets you change it between -2 and 2 inches, the existing supported web layout
range. This shared offset raises inline and yi-go images whose Add Tibetan Font
Adjustment option is selected. Unchecked images keep their own vertical offset.
Apply, Cancel, undo/redo, recovery and print use the same saved setting. Full web,
web layout and supported native PXT/PXP files retain it; content-only files keep
the receiving layout's value. Malformed full-file values reject before replacing
the document; older files without the field retain the historical 0.11 default.

The original guide (sections 5.3.2 and image adjustments) describes a shared
adjustment for recognized legacy Tibetan fonts and opted-in images. Targeted
2.9 static analysis confirms the inch value, vertical-DPI conversion and image
addition. This increment exposes the existing image behavior. It does not apply
a speculative lift to Unicode Tibetan text: native font recognition, text lifting,
GDI rounding and original runtime comparison remain incomplete. The dialog states
that scope. Run `node rebuild/test/tibetan-adjustment.browser.mjs` with `BASE_URL`
for UI/history, validation, persistence, image opt-in, recovery and print checks.


### Native legacy-font name case

Native PXP/PXC/PXA import now resolves supported legacy conversion-table names
without regard to ASCII letter case, as the original font classifier does.
For example, `tibetanmachine` and `TibetanMachine` use the same existing Unicode
mapping, replacement font and point-size conversion. Notes, yi-go, fixed folio
phrases and number-font substitution share this rule with body text and the
classic reader. Classic/Chogyal provisional warnings remain visible.

Only exact names in the existing conversion table qualify: prefixes, extra
spaces, non-ASCII lookalikes and unrelated fonts do not acquire Tibetan mappings.
No glyph tables, charset policies or font assets were added. Original recognition
also checks the font charset and includes families without supported Unicode
maps; broader native recognition, text baseline lifting and runtime comparison
remain unfinished. `node test/native-font-case.test.js` checks all 103 mapped
families in lower/upper case. `node rebuild/test/native-font-case.browser.mjs`
with `BASE_URL` checks native imports, rich text, classic rendering and PDF.


### JPEG image input

Inline, fixed-page and yi-go image choosers now accept PNG and JPEG; JPEG clipboard
files use the same inline workflow. Baseline/progressive 8-bit grayscale and
three-component JPEGs are decoded and embedded as PNG, including PNG image export
and supported native PXP/PXC image interchange. This follows the original guide's
image-input/internal-PNG workflow; exact FreeImage decoding remains unverified.

JFIF inch/centimeter and EXIF IFD0 resolution preserve independent X/Y density.
Missing physical density uses the existing web default of96DPI. Conflicting
densities, non-square unitless pixels, EXIF rotation/mirroring, CMYK, other JPEG
coding modes and malformed records reject before replacing document content.
Apply orientation externally and save as PNG for the currently unsupported
orientation cases. Input and embedded PNG size limits and16million-pixel limits
remain enforced. Canvas conversion does not preserve JPEG metadata or color
profiles; exact original color management and DPI defaults remain unverified.

The PNG asset retains density and works with existing image adjustment,
deduplication, undo, save/reopen and print workflows. Existing PNG imports retain
their original bytes. Other original FreeImage formats remain incomplete.
Run `node rebuild/test/jpeg-import.browser.mjs` with `BASE_URL` for decoding,
metadata/rejection, all three choosers, clipboard, persistence and PDF checks.
References: [JFIF specification](https://www.w3.org/Graphics/JPEG/jfif3.pdf),
[EXIF tag definitions](https://www.w3.org/2003/12/exif/).


### Image dialog focus

A delayed close event from inline or fixed-page image adjustments now preserves
a newly selected image/text range and a pending toolbar edit. It also leaves a
newly opened dialog alone. When focus has returned to the editor, its current
selection is captured immediately instead of replaced with older bookmarks.
Normal Cancel/Escape return to editing; image settings and undo remain unchanged.
`node rebuild/test/image-dialog-focus.browser.mjs` reproduces the event ordering
and checks image copying, backward selections, font-size editing, dialog
lifecycle, undo and print. This is a web interaction repair, not original Windows
runtime verification. Other dialog close handlers are outside this bounded fix.


### Single-image GIF input

Inline, fixed-page and yi-go choosers accept GIF87a/89a files containing one
raster image. GIF clipboard files use the inline workflow. Global/local palettes,
interlace and transparency convert to embedded PNG; image export remains PNG.
The web's96DPI default applies because GIF has no physical-resolution field.

Before decoding, the reader validates screen/image bounds, palettes, sub-blocks,
LZW codes and exact pixel count. It rejects multiple images, animation/looping
extensions, interactive/plain-text/unknown rendering extensions, non-square
pixel ratios, truncated data and existing file/pixel/output size limits.
Comments and unrecognized application metadata are discarded during conversion.
The accepted image supports existing adjustment, deduplication, undo, web save,
supported native PNG interchange and print workflows. Original FreeImage frame
selection, color handling, DPI defaults and runtime equivalence remain unverified;
other original input formats remain incomplete.

Run `node rebuild/test/gif-import.browser.mjs` with `BASE_URL`. Synthetic fixtures
cover palette/interlace/transparency, compression validation, image workflows and
PDF; a larger palette fixture compares decoded pixel hashes with Pillow.
Format reference: [GIF89a specification](https://www.w3.org/Graphics/GIF/spec-gif89a.txt).
GIF and Graphics Interchange Format are identified by the specification as
CompuServe Incorporated's service mark and format.


### Uncompressed BMP input

Inline, fixed-page and yi-go choosers and BMP clipboard files accept Windows
40-byte BITMAPINFOHEADER images using BI_RGB at 1, 4, 8, 16, 24 or 32 bits per pixel.
Packed palette pixels, DWORD row padding and positive/negative heights decode to
opaque PNG. RGB555 words use rounded full-range channel expansion; their high bit is ignored.
The reserved palette byte and BI_RGB32 high byte are not alpha.
Independent X/Y pixels-per-meter density is retained; a zero axis uses the web
96 DPI default. Accepted images use existing adjustment, sharing, undo, save,
PNG export and supported native interchange workflows.

File/header sizes, offsets, rows, palette indices, planes, dimensions and density
are validated before insertion. The existing 9 MB input/output and 16 million
pixel bounds apply. OS/2 and extended headers, compression/bitfields (including RGB565)
and color profiles remain unsupported. Invalid inputs leave the document
unchanged. Exact original decoder behavior, color handling and print geometry
remain unverified. BMP support is evidenced by the original 2.9 chooser filter
and format descriptor; the guide's printed image-format list omits BMP.

Run `node rebuild/test/bmp-import.browser.mjs` with `BASE_URL`. Synthetic fixtures
exercise all six depths/both orientations, malformed files, density, clipboard,
three choosers, native/RTF round trips, PNG export and Tibetan PDF. Pixel output
is also checked against Chromium’s independent BMP decoding for all 65,536
RGB555 words in both row directions, including the ignored high bit and odd-width
padding. Exact Windows/FreeImage channel expansion remains unverified.
References: [BITMAPINFOHEADER](https://learn.microsoft.com/en-us/previous-versions/dd183376(v=vs.85)),
[bitmap storage](https://learn.microsoft.com/en-us/windows/win32/gdi/bitmap-storage),
[BITMAPFILEHEADER](https://learn.microsoft.com/en-us/windows/win32/api/wingdi/ns-wingdi-bitmapfileheader).


### Original keyboard mapping research

[Keyboard parity findings](KEYBOARD-PARITY.md) distinguish the existing Unicode,
LOCKED Kbd and converted character-palette features from original TCC/Sambhota
input. Targeted 2.9 analysis establishes stateful stacking, contextual vowels,
prior-byte edits and distinct Sambhota preprocessing. A single-key conversion
lookup is insufficient. The two original mapping controls remain disabled; full
state transitions, source-font identity and native runtime comparison are open.


### Native Sanskrit stack records

PXP/PXC/PXA exports now keep the base TCC font active and encode individual
TibetanMachineSkt1–4 glyphs in neutral six-byte ST records. Previously they
changed the active font to a Sanskrit subfont. Targeted original dispatcher and
insertion-code checks establish the ST form; Unicode conversion alone had
hidden the difference. Body text, yi-go, fixed folio phrases and annotations
use the shared writer. Mixed Latin/Tibetan text still changes the active font
when required.

This generates canonical glyph choices from the existing independent conversion
tables. It does not preserve imported byte aliases or noncanonical ST padding bytes, enable
TCC/Sambhota typing, or establish original Windows rendering/input parity.
`node test/native-stack-export.test.js` checks byte structure and all four
subfonts. `BASE_URL=... node rebuild/test/native-stack-export.browser.mjs` checks
downloads, modern reopening, rich text, subsequent editing and PDF.


### Missing native font references

The shared reader now shows a replacement character and a missing-font warning
when a glyph refers to an absent font-table entry, instead of silently decoding
it as Windows-1252. This covers ordinary text and ST glyphs in the classic
reader, including annotations; the modern importer continues to reject such
references without replacing the document. Defined fonts retain their existing
charset conversion. `native-missing-font.test.js` and
`native-missing-font.browser.mjs` cover this distinction.

Earlier notes called ST's extra bytes positioning offsets. The original writers
use 127 in both fields; the inspected drawing path reads the font and glyph fields
without using those bytes as offsets. Their broader semantics remain unverified. No
positioning control or positioning-loss warning is inferred from these bytes.

Native Sambhota font coverage remains partial. PXP/PXC/PXA imports reject
recognized Sambhota font runs without a Unicode map before replacing the current
document; the classic reader shows replacement glyphs and an explicit warning.
Native export rejects those unmapped font names. Existing Dedris/Ededris maps
are unchanged. Tests: `node test/native-sambhota-unmapped.test.js` and
`node rebuild/test/native-sambhota.browser.mjs`. See KEYBOARD-PARITY.md for
bounded font-resolution/stream evidence and remaining keyboard/runtime work.

### Retaining imported native glyph choices

Modern native PXP/PXC/PXA imports retain validated source records for supported
legacy text runs: font family and charset, byte choices (including aliases), and
direct versus ST form with its active family and padding. Native export remaps
these families through its new font table instead of selecting a Unicode alias.
The browser still displays converted Unicode in Jomolhari. Source record equality
does not establish original glyph shape, metrics, keyboard context or runtime parity.

Full/content/annotation web files, recovery, unchanged pagination, whole-glyph rich
copy, formatting at glyph boundaries, and undo retain the records. Current text
must re-decode exactly from a bounded list of permitted mapped glyphs. Changed
text or family invalidates the affected source run; formatting that splits one
multi-codepoint glyph also falls back to Unicode encoding. A text edit can discard
choices for other glyphs in the same run. Selections cutting through source glyphs, unsupported active ST
families, classic imports, palette input and old saves without source records
are not covered. External HTML strips the records; the internal rich clipboard
revalidates them. No arbitrary native format commands or font assets are stored.

Body sizes retain the existing 0.75 conversion ratio and native whole-point
rounding; note/yi-go/fixed-phrase size policies are unchanged. Exact native typing,
font availability, shaping and print comparison remain open. Tests:
`node test/native-glyph-source.test.js` and
`BASE_URL=... node rebuild/test/native-glyph-source.browser.mjs`.

### Legacy RTF glyph choices

Modern RTF import also retains mapped font family, explicit charset and byte
choices for visible legacy byte runs, including raw bytes and hex/literal escapes.
The shared parser's optional structured events carry the bytes; ordinary classic
markup and default events are unchanged. Unicode escapes, skipped fallback bytes,
hidden content and ignored destinations do not acquire byte identity.

Unchanged runs survive full/content/recovery saves, normal glyph formatting and
native PXP/PXC/PXA export, including text pasted into native annotation slots.
Different mapped families stay distinct even when their Unicode display matches.
To keep combining text in a single shaping run, mixing explicit Unicode and legacy
bytes in the same display run discards that run's source record. Runs above4096
glyphs and invalid source records also fall back, with an import warning. Text
edits have the same run-level invalidation as native imports.

RTF export remains Unicode and does not retain legacy byte choices. Original RTF
font selection, shaping and Windows rendering remain unverified. Tests:
`node test/rtf-glyph-source.test.js` and
`BASE_URL=... node rebuild/test/rtf-glyph-source.browser.mjs`.

### Partial rich copy of source glyphs

Body-editor Copy and Cut now slice retained native/RTF source records using the
selection's exact UTF-16 offsets in the logical document. Identical Unicode text
can come from different bytes: the selected byte choice, source family/charset
and direct/ST form are preserved, without searching for a matching substring.
The operation changes a detached clipboard clone only. Cross-page/backward
selections, formatting, soft/hard breaks and inline images keep their existing
clipboard behavior. Internal paste supports body, annotation, yi-go and fixed
phrase destinations; external HTML still discards source metadata.

Both ends of a retained slice must lie on whole source-glyph boundaries. A
selection cutting inside one multi-codepoint glyph loses source metadata for
that copied run and exports from Unicode. Body Cut retains unchanged prefix/suffix records at whole-glyph boundaries;
undo restores the original. Other edits still have bounded retention as detailed
below. Native OS clipboard and original
Windows selection semantics remain unverified. Tests:
`node test/native-glyph-slice.test.js` and
`BASE_URL=... node rebuild/test/glyph-clipboard.browser.mjs`.


### Copy from annotation fields

Copy and Cut from all 27 annotation fields, text yi-go and the fixed folio phrase
now create the same validated internal rich-text packet accepted by the body
editor and other fields. Full and partial selections retain nested formatting,
whole source-glyph records and the field's displayed font/size. Exact text offsets
preserve alternate bytes even when they display the same Unicode. Mid-glyph
selections retain text but discard that copied run's source metadata.

Only selections wholly inside the emitting field are handled. Copy works on a
detached clone; Cut uses the field's browser undo transaction. Cancel discards the
draft and Apply/OK creates the ordinary document undo step. Editing the surviving
field-local run still follows existing source-record invalidation. Plain text and HTML are
also supplied; external HTML paste still strips original glyph records.

The guide permits another text entry field as an annotation's copy source.
Native OS clipboard formats, original font metrics and Windows behavior remain
unverified. Browser checks use ClipboardEvent/DataTransfer fixtures, not an
inter-application OS clipboard. Test:
`BASE_URL=... node rebuild/test/annotation-copy.browser.mjs`.


### Retain source glyphs around body replacements

Replacing a selected native/RTF run in the body now preserves the exact source
records for its unchanged prefix and suffix when the retained ends are whole
glyph boundaries. This includes typing, selection deletion, Cut, internal rich
paste, paragraph/soft breaks, locked-font insertion and the editor's cross-page
replacement path. A selected source run uses the same one-host IME staging and
cancellation/undo path as a cross-page selection. New typed text inherits style,
never the old glyph records, even if its Unicode equals the replaced text.

The slicer uses exact logical offsets so equal Unicode aliases remain distinct.
Cut's packet and the surviving body fragments are validated separately. A fragment
cut inside a source glyph loses its source records and re-encodes from Unicode.
If an edit joins a combining sequence across a retained boundary, the touching
run also drops its source records so equivalent text wrappers can merge into a
single shaping run; this preserves combining marks in PDF text extraction.
Ordinary collapsed-caret browser edits, field-local deletion, mixed/long RTF and
RTF-export byte identity remain outside this scope. Original native keyboard and
Windows behavior remain unverified. Test:
`BASE_URL=... node rebuild/test/glyph-edit.browser.mjs`.


### Navigate retained stack records

Find Next/Previous Format Code also visits validated native ST records retained
through import, web saves and internal copies. Status shows ST, the source glyph
font and byte. Ordinary Unicode stacks, direct subfont glyphs and RTF byte runs
do not create ST stops just because they look the same. The scan uses logical
UTF-16 offsets and BR positions, so multi-codepoint glyphs, nested styles and
automatic page splits retain the correct caret destination.

Without compatible whole-body native records, this remains a canonical web scan:
effective style changes come before a stack at the same text position, and
redundant original commands are not reconstructed. Metadata intersecting structural atoms or nested
source records is not used for stack stops. Navigation does not enable Expose
Mode or change text, source records, dirty state, undo or print output. Original
Windows navigation and exposed-code editing remain unverified. Tests:
`BASE_URL=... node rebuild/test/stack-navigation.browser.mjs`.

The [exposed format-code contract](FORMAT-CODE-PARITY.md) records bounded
original deletion findings and the ordered-token, selection and round-trip
requirements that must be met before Expose Mode can be enabled.

### Retain unchanged native body records

Supported PXC/PXP bodies now retain redundant commands, original ordering,
record padding, break bytes and font/charset choices through a web save and
native re-export. Optional `nativeBody` metadata contains validated ordered
records and stable IDs. It is limited to 65,536 bytes and 240 ASCII font entries;
images, unknown codes, uncertain/multibyte text, nondefault inherited sizes and lossy projections fall back
to the existing supported-format export. Every reuse re-renders the source and
compares it with the current sanitized body, so edited text or formatting cannot
silently export old content. Undo can restore compatible provenance.

Native font indices are remapped, and an implicit initial font is made explicit
when necessary. This does not preserve complete native files byte for byte or
enable exposed-code navigation/editing. Those workflows and original Windows
runtime verification remain open. Tests: `node test/native-body-source.test.js`
and `BASE_URL=... node rebuild/test/native-body-records.browser.mjs`.

### Browse retained original format-code order

Find Next/Previous Format Code now uses compatible whole-body records to visit
every supported source command in order, including explicit resets and repeated
codes at one text position. Source token IDs distinguish those entries. Native
FN status shows font/charset and native FS shows stored points; converted web
font sizes can differ. Structural stops retain logical bookmarks across empty
paragraphs, CR/LF pairs, hard pages, pagination and Wrap to Window.

Unsupported editing or invalid provenance returns to the existing effective-style/ST scan;
undo can restore source-order navigation. Browsing does not change saves, native
exports, undo, dirty state or print content. A trailing-page placeholder that
changes the body projection also uses the fallback. Expose Mode editing and
Windows runtime comparison remain open. Test:
`BASE_URL=... node rebuild/test/native-format-navigation.browser.mjs`.


### Insert before a retained style command

After Find Next/Previous Format Code selects a retained style command, supported
Unicode typing inserts immediately before that source record using the preceding
formatting. This includes the boundary between two commands at one visible
position. Old token IDs, payloads and aliases remain intact; new text receives
fresh tokens encoded in the active source font. Repeated printable keys, web
save/reopen, PXC/PXP export and undo/redo have browser coverage, including Tibetan
combining marks, Cyrillic, pagination, Wrap and PDF.

This is bounded to collapsed insertText transactions of at most256 UTF-16 units
that round-trip in the active single-byte font. Other input uses the existing
editor. It does not implement native keyboard maps, font switches or stack
construction, selection replacement, deletion, IME, locked keyboard, Typeover,
paste or structural-code insertion. Moving the caret clears source affinity;
after undo/redo, navigate to a code again. Expose Mode stays unavailable.
See [the contract](FORMAT-CODE-PARITY.md) and
`BASE_URL=... node rebuild/test/native-code-insertion.browser.mjs`.


### Delete text at a retained style-code boundary

After Find Next/Previous Format Code, Backspace/Delete can remove the adjacent
whole text grapheme while retaining all persistent native formatting commands.
Whole source bytes and ST records are removed; surviving aliases and IDs remain.
Repeated deletion and supported typing retain the selected command boundary.
Undo/redo, web save/reopen, PXC/PXP export, pagination and PDF have browser coverage.

This follows the web editor's whole-grapheme policy and is not proof of native
keyboard equivalence. Mid-grapheme positions, partial multi-grapheme source glyphs,
paragraph/tab/shad boundaries, selections and other unsupported operations use
the ordinary editor. No formatting code is deleted; Expose Mode stays disabled.
See [the contract](FORMAT-CODE-PARITY.md) and
`BASE_URL=... node rebuild/test/native-code-deletion.browser.mjs`.


### Preserve source records during ordinary caret edits

Supported typing and Backspace/Delete now retain native records inside ordinary
text runs and at the end of a text-bearing stream without first using Find Format
Code. The visible caret must identify exactly one whole source boundary. Later
paragraphs, source font changes, Tibetan combining text, pagination, Wrap,
undo/redo, save/reopen and PXC/PXP export have browser coverage.

Offsets shared by several native commands remain ambiguous and use the existing
editor unless Find Format Code supplies explicit affinity. Mid-glyph offsets,
structural/ST targets, selections and unsupported input also fall back. No native
keyboard mapping or exposed-code editing is enabled. Original Windows behavior
and print equivalence still require verification. Test:
`BASE_URL=... node rebuild/test/native-caret.browser.mjs`.


### Retain native records around selected-text replacement

Typing over a selected text range preserves surrounding native records
when its endpoints identify whole source glyph/grapheme boundaries in one logical
paragraph. Text, whole ST glyphs, tabs and persistent commands can be included.
The selected-deletion cleanup/EOF policy runs before encoding new text in the
font active at the resulting source boundary. Surviving IDs and aliases stay intact. Backward selections,
automatic page splits, undo/redo, save/reopen and native export have browser tests.

Ambiguous endpoints, partial glyphs, hard structural/paragraph boundaries, rich
paste and unsupported modes/input retain the existing
editor path. Expose Mode and native command-selection behavior remain open.
Test: `BASE_URL=... node rebuild/test/native-range.browser.mjs`.


### Preserve native records through Cut and plain-text paste

Eligible Cut selections now copy their rich/plain content before removing the
native interval, applying the selected-deletion cleanup described below and
supporting one-step undo.
Plain-text paste events and Edit → Paste reuse the supported native caret/range
transactions. The Paste menu rejects a delayed result if the document was replaced
or edited while clipboard access was pending.

The existing single-line/256UTF16 and source-boundary limits apply. Rich HTML,
internal image/glyph packets, multiline or unrepresentable text and unsupported
ranges retain their current paths. Copy does not change the document. No native
command-stream clipboard format or OS/Windows clipboard equivalence is claimed.
Test: `BASE_URL=... node rebuild/test/native-clipboard.browser.mjs`.

### Native selection and clipboard contract

Targeted original-instruction checks now distinguish interior selection deletion
with document-wide style cleanup from EOF truncation. They also establish a
bounded legacy `CF_TEXT` conversion path; static analysis identifies RTF as the
rich clipboard representation. The [format-code contract](FORMAT-CODE-PARITY.md)
records 188 selection checks and 22 text-conversion checks, their seeded/stubbed
environment, and the remaining verification work. The selected-deletion subset
below uses those findings; original Windows clipboard verification remains open. Expose Mode is still unavailable.

### Delete selected native text with style cleanup

Eligible Delete, Backspace and Cut now handle intervals containing persistent
style commands, whole ST glyphs and tabs. Interior deletion applies native-style
cleanup across the body, including redundant commands outside the selection;
EOF deletion truncates without cleanup. Surviving source IDs/payloads remain
stable, and one undo restores all removed text/commands plus the selection.
Typing after deletion, save/reopen, native export and paginated Tibetan print
have browser checks. The token model matches1,263 bounded original-instruction
cases; this does not establish Windows runtime parity.

Endpoints still need unique whole glyph/grapheme boundaries; complete CR/LF returns
between paragraphs are supported.
Rich paste, ambiguous or structural endpoints, unsupported modes and source
streams emptied by deletion use the existing editor. Eligible typing/plain paste
uses the replacement transaction below. Expose Mode
remains unavailable. See [the contract](FORMAT-CODE-PARITY.md),
`test/native-selection.test.mjs` and
`BASE_URL=... node rebuild/test/selection-cleanup.browser.mjs`.

### Replace native selections across formatting commands

Typing and plain Paste now compose selected deletion/cleanup with source-encoded
insertion, including command-containing intervals. The replacement uses the font
before the resulting source boundary while surviving commands keep their effect
on the suffix. Cleanup can remove redundant commands outside the selection.
Fresh IDs exceed the original maximum; one undo restores all text, commands and
selection. Unsupported input fails atomically into the existing editor path.

Unambiguous whole glyph/grapheme endpoints, active single-byte
font and256UTF16 limits remain. Empty post-deletion source, pending formatting,
rich paste, multiline input and unsupported modes retain existing paths.160bounded
native dispatch/insertion cases support the no-pending-format sequence;16browser
cases cover encoding, IDs, undo, plain menu/event Paste, native exports, Tibetan
PDF and pagination. Windows runtime/clipboard/print parity remains unverified.
See [the contract](FORMAT-CODE-PARITY.md) and
`BASE_URL=... node rebuild/test/selection-replacement.browser.mjs`.

### RTF clipboard text

When a body paste event contains RTF but no HTML or MakePecha rich packet, the
editor imports supported RTF text at the selection. Both `text/rtf` and
`application/rtf` are accepted. Unicode, mapped Tibetan glyph choices, font/size,
color/emphasis, tabs, soft lines, paragraphs and hard page breaks use the existing
RTF reader. Surrounding text keeps its typography; one Undo restores the selection
and content. The receiving document layout, annotations and assets stay intact.

Invalid or unmapped RTF, non-PNG pictures and cropped pictures reject before
changing the selection. Supported PNG pictures retain the RTF reader’s dimensions
and baseline position. New placement IDs prevent collisions; matching pixels and
density share assets. Combined asset/placement limits are validated before edits.
Internal MakePecha image packets keep their documented reset-to-default policy. Empty RTF does not delete text.
Reader warnings appear in the status bar. HTML and private rich packets retain
precedence; plain paste and the Paste menu retain their existing behavior. The
browser/OS must expose an RTF MIME type in the paste event: this does not claim
Windows clipboard delivery, original byte-identical RTF, or native runtime parity.
Run `node rebuild/test/rtf-clipboard.browser.mjs` and
`node rebuild/test/rtf-pictures.browser.mjs`.

### Native selections across paragraph returns

Eligible selected typing, Delete/Backspace, Cut and plain paste now retain the
validated native body through CR, LF and CRLF paragraph records. Endpoints must
still be unique ordinary-text/EOF source positions aligned to whole source glyphs
and Unicode graphemes. Complete returns and intervening empty paragraphs can be
removed, joining the retained prefix and suffix. Selected style commands follow
the existing native cleanup policy; EOF selection uses native truncation.

Hard-page/hard-shad intervals, ambiguous return/code boundaries, partial glyphs,
unsupported input and pending formatting retain their existing fallback. New text
still uses the active source font with the 256 UTF-16 limit; multiline insertion and general
empty-body initialization are separate gaps. Run `test/paragraph-range.browser.mjs`
from the rebuild directory. Bounded original-byte comparisons and web tests do not
verify original Windows selection, caret rendering or printer output.


### Whole-body native replacement with implicit formatting

Replacing all text in an unstyled retained native body now initializes explicit
font-zero and 12pt records before inserting supported text. The source may contain
ordinary bytes and CR/LF returns, and its implicit size must be 12pt. New records
receive IDs above the original maximum. Typing and plain event/menu Paste share
this transaction; selection history, subsequent typing and native PXC/PXP exports
retain the initialized records. Tibetan input still uses the active single-byte
font and the 256 UTF-16 limit.

Full deletion without insertion, styled/stack/tab bodies, pending formatting,
unsupported text and ambiguous endpoints keep their existing fallback. This is a
bounded implementation, not general native empty-body/pending-format support.
Run `test/empty-replacement.browser.mjs` from the rebuild directory. 75 seeded
original-instruction checks establish byte initialization and selection dispatch;
13 browser cases establish web behavior. Neither verifies original Windows UI,
keyboard conversion, clipboard delivery, rendering or printer output.


### RTF alternatives for body Copy and Cut

Body selections now supply Unicode `text/rtf` alongside HTML and plain text,
including ordinary selections within one page. The existing RTF writer preserves
supported fonts, sizes, emphasis, colors, paragraphs, soft/page breaks and selected
PNG geometry. It exports logical text without automatic folios, annotations or
ornaments; automatic pagination adds no RTF breaks. HTML alternatives materialize
inherited document typography and named text styles. Internal glyph/image packets
retain their existing separate policies.

Copy leaves document content and history unchanged. Cut publishes its alternatives
before one undoable deletion. If RTF generation or that MIME write fails, HTML and
plain text remain available and status explains the omission; writer warnings are
also shown. Collapsed/unrelated selections and active composition stay with the
browser. Annotation-dialog fields and the plain-only Paste menu remain separate.

Run `test/rtf-copy.browser.mjs` from the rebuild directory. Synthetic ClipboardEvent
checks and independent macOS RTF text reading verify web output, not delivery of
RTF through the operating-system clipboard. Original Windows clipboard and full
serializer equivalence remain unverified.


### RTF alternatives from annotation and ornament fields

Copy/Cut in the 27 annotation fields, text yi-go and fixed folio phrase now adds
Unicode `text/rtf` alongside existing HTML, plain text and native glyph packets.
The selected fragment carries its effective dialog-field font, size, color and
emphasis. The RTF export context contains only this fragment; document body,
other notes and layout settings do not enter the output. Yi-go's later on-page
size still follows the first body character, independently of its dialog preview.

Cut remains a local browser undo transaction. Cancel discards the draft; Apply/OK
keeps the existing document history behavior. If the RTF MIME is rejected or the
writer reports a lossy representation, a field-local status message explains it
while the other alternatives remain available. Status text is not copied or saved.

Run `test/field-rtf.browser.mjs` from the rebuild directory. Web event tests and
independent macOS RTF reading verify output only. OS clipboard delivery and original Windows field serialization remain open.
RTF-only field input is described below.


### RTF-only paste into annotation and ornament fields

When no HTML or internal glyph packet is present, annotation, text yi-go and fixed
folio fields accept `text/rtf` or `application/rtf`. The shared reader preserves
supported fonts, color, emphasis and mapped Tibetan source glyphs. Each field's
existing normalizer flattens paragraph/soft/page breaks and tabs to one line,
removes imported point sizes and applies the field's own size policy.

Parsing, picture rejection and the combined-result length check happen before
changing the selection. Invalid, unmapped, empty or picture-containing RTF cannot
erase selected text or silently fall back to a plain alternative. Yi-go retains
its 10,000-character HTML limit; annotation and fixed-phrase fields retain 100,000.
The local insertion remains undoable; Cancel discards it and Apply/OK keeps the
usual document transaction. Reader warnings are shown outside editable content.
HTML/internal packet precedence remains unchanged.

Run `test/field-rtf-input.browser.mjs` from the rebuild directory. This verifies web
behavior, including RTF copy/paste between fields, native exports and PDF. Actual
OS clipboard delivery, original field defaults and Windows rendering remain open.


### Native keyboard-mode evidence correction

The original flag previously called “pending formatting” in bounded binary
experiments controls Normal/Locked Keyboard mode. Fifteen targeted instruction
checks confirm its label, font/size choice and requested control enablement using
intercepted UI calls. Earlier paired-command results used a seeded Locked preset;
they do not establish ordinary Font-dialog pending state. The web's temporary
collapsed formatting choice remains a separate, tested behavior. See
[the parity notes](FORMAT-CODE-PARITY.md#keyboard-mode-identification-and-earlier-evidence-correction-2026-12-05).
Original post-dialog typing and Windows runtime parity remain unverified.


### Normal typing after formatting native text

For a retained native document, typing printable ASCII immediately after formatting
a selection in one Western font can now preserve the original source records.
The transaction follows the bounded original Normal-mode cleanup: replacing a
newly formatted selection removes its selected formatting and uses the surviving
prefix style. Undo restores the formatted selection, and native exports retain
the surviving records. Explicit source font/size and validated endpoints are
required. Clipboard input, Tibetan/Unicode text, implicit defaults and uncertain
selection positions retain their existing paths. Original Windows runtime
verification remains open; see the parity notes for evidence and limits.


### Continuing native edits after Undo and Redo

History now restores a previously validated native insertion position or formatted
selection, so the next supported edit can keep original source records. The saved
position must match the restored document, token and visible selection. Moving
the pointer or reopening a file still discards it. This context exists only in
local history and is not included in saved documents or native exports.
This repairs web Undo/Redo; the bundled original guide does not provide that
feature, and Windows runtime parity remains unverified.


### Selected native font families (2026-12-06)

Font family changes can retain native body records for a whole-grapheme Western
selection in one paragraph with explicit, known Western charset-zero fonts. The
target uses the first existing record matching its name and Western charset;
four standard families may also be appended as described below. The transaction adds
FN before the selection, restores its ending font afterward, and removes only
interior FN records. The original selected branch brackets even a same-family
request. Unselected records, glyph bytes and supported formatting remain intact.
The Font dialog and toolbar share this path; validated endpoints survive repeated
formatting and web Undo/Redo. Supported size/effect/color combinations nest inside
the font pair and commit atomically.

The reference consists of 32 bounded original-instruction checks with synthetic
font/line caches: 16 selected FN cases and 16 sequences continuing through selected
size/effects/color. The endpoint scanner and body mutations execute original
instructions; font lookup/registration, intervening dialog dispatch and Windows
UI do not. The size UI update is stubbed without changing globals; MulDiv uses
72 DPI and memory movement is substituted. These checks are static behavioral
evidence, not original Windows runtime or visual verification.

Other missing target families, legacy/Sambhota/nonzero charsets, undecodable
selected bytes, implicit initial fonts, structural boundaries and ambiguous
endpoints retain visual fallback. Compound size changes still require their
existing single-font contract. Other font registration, legacy conversion, actual
Font-dialog lifecycle, GDI layout and original runtime remain unverified.
Test: `rebuild/test/selected-family.browser.mjs`, including 16 synthetic byte
fixtures, selection direction, repeated changes, history, fallback guards, native
exports and Tibetan surroundings with pagination/PDF/mobile checks.


Selected family formatting also supports the 218 printable Windows-1252 bytes,
including accented letters, euro signs, curly quotes and dashes. Each selected
byte must decode without warnings or replacement/control characters and produce
the same Unicode text in its current font and the selected existing font.
Undefined/control bytes still use visual fallback. The original raw-byte FN
transaction was checked for all bytes32–255 in both directions (448 bounded
instruction cases); web eligibility intentionally excludes six invalid/control
values. These byte checks do not verify Windows font rendering or registration.
The existing Western charset-zero, existing-font, whole-grapheme and explicit-source
boundaries remain. Typed replacement retains its separate ASCII contract.
Test: `rebuild/test/western-family.browser.mjs`, including an exhaustive218-byte
projection check,12 synthetic original byte examples, mixed-font restorers,
combined formatting, history, exports and Tibetan pagination/print/mobile.


### Font lookup includes charset (2026-12-06)

Selected-family formatting and pending typed font changes now look up an existing
Western target by charset zero and case-insensitive family name. A same-name
Cyrillic or symbol record does not make a Western record ambiguous. If identical
name/charset records repeat, the first matching table entry wins. Stored names,
font-table order, other charset records and original source identities remain
unchanged. Pending missing targets, unsupported selected families, legacy mappings and
unsupported encodings retain fallback. The lookup itself never rewrites font
records; selected registration is described below.

Twenty-four bounded original lookup checks execute the lookup and ASCII
case-insensitive comparator with synthetic font records and C locale. They
confirm exact charset matching, table-order selection and the font-count sentinel
for no match. No Win32 font enumeration, registration, dialog lifecycle or glyph
rendering is verified. The registration path separately checks installed fonts,
capacity and cached font classification; it still needs further verification.
Test: `rebuild/test/font-charset-lookup.browser.mjs`, covering both table orders,
repeated identical records, selected and pending UI paths, source/export/history,
negative guards and mixed Tibetan/Cyrillic/Western pagination and PDF.


### Selected standard Western font registration (2026-12-06)

A supported Western selection can now append a charset-zero record for Arial,
Courier New, Georgia or Times New Roman when no matching record exists. These
four chooser families have an explicit Western encoding contract here; this
does not infer a native charset for arbitrary browser fonts. Existing matching
records are reused. A same-name record in another charset stays intact while
the Western record is appended. The existing web retained-body limit remains 240 records (new indices through 239);
the original registration routine has a separate 255 sentinel.

The appended record and selected FN transaction commit together only after every
requested size/effect/color change and final source projection passes validation.
Undo removes the added record with the edit; Redo, save/reopen and native exports
preserve the resulting font/charset semantics. No source glyph bytes or unrelated
records are rewritten. A full table or unsupported compound edit leaves no
partially registered font. Pending typed-font changes still require an existing
record. Other missing families, legacy source/targets, nonzero source charsets
and the existing source-boundary/encoding exclusions retain visual fallback.

Twenty-six bounded original registration checks cover record append, lookup reuse,
charset distinction, capacity growth/failure, the 255 sentinel, and 8 shared-memory
registration-then-selected-FN sequences. Original lookup, record writes, count and
capacity handling, classification and selected-body instructions execute. Font
enumeration, allocator and warning/error UI are substituted; installed-font
availability, actual warning text, full dialog lifecycle and GDI rendering are
unverified. The same source-record append occurs in the original modeled
unavailable-font branch after its warning. This is not Windows runtime evidence.
Test: `rebuild/test/font-registration.browser.mjs`, with 8 synthetic original
examples, all four families and both selection directions, compound/repeated
changes, table limits, atomic rejection, history, native exports and Tibetan
pagination/save/reopen/PDF/mobile checks.


Pending font choices can register Arial, Courier New, Georgia or Times New Roman
when typing or plain Paste succeeds from a retained Western charset-zero source.
For toolbar and unsupported Font-dialog contexts, the record and inserted text
share one transaction; choosing a toolbar font alone leaves the table unchanged. Existing record limits, representability
checks and suffix restoration remain. See `FORMAT-CODE-PARITY.md` and
`test/pending-registration.browser.mjs` for the bounded evidence and remaining
Windows runtime limitations.


Registering a standard Western font while typing now also preserves mapped
Tibetan source records with a stored size and nonlegacy charset-204 records.
Existing glyph bytes and the suffix font/size remain intact; new text must still
encode completely in the target. See `test/source-font-registration.browser.mjs`
and the parity notes for evidence and original runtime limitations.


Normal-mode Font Apply/OK now commits supported collapsed-caret source formatting
before typing. Explicit supported font/size state retains the exact native caret;
interior commands restore the suffix, while actual EOF omits restorers. Repeated
Apply, Cancel, separate font/input history and EOF save/reopen are covered. The
14 bounded original examples match before and after input. See
`FORMAT-CODE-PARITY.md`, `test/collapsed-font-reference.browser.mjs` and
`test/collapsed-font-commit.browser.mjs`. Windows runtime gates remain OPEN.


Immediate Normal Font commits also support mapped Tibetan and charset-204 source
fonts with explicit native font/size state. Existing glyph aliases remain intact;
new input uses the supported canonical encoding. Tibetan visible-size conversion
is preserved. A 32-case browser comparison matches bounded original records
before and after input; native Windows dialog/rendering verification remains open.
See `test/collapsed-source-font.browser.mjs` and `FORMAT-CODE-PARITY.md`.


Tibetan Font Adjustment now raises validated imported TibetanMachine,
TibetanClassic and TibetanChogyal runs (base plus Skt1–4, charset zero), alongside
opted-in images. The offset is a disposable display/print effect: text, native
bytes, line boxes and saved character formatting stay intact. Other source fonts
and Unicode-only Jomolhari text keep their baseline. Rinchen line grouping and
Dzog Thik use logical baselines while retaining painted ink geometry. See
`TIBETAN-TEXT-ADJUSTMENT.md` and `test/tibetan-text-adjustment.browser.mjs`.

## Side annotation direction

Left-side notes now read downward and right-side notes upward, following the
original annotation angle assignments. Front-left upper/lower endpoint placement,
rich source text and saved settings are preserved. Screen and print share the
correction. See [annotation direction evidence](ANNOTATION-ORIENTATION.md); exact
Windows metrics and physical print verification remain open.

Front-left note spacing now follows the original asymmetric endpoint rules:
7 CSS units above and 5 below in the 96-unit document model, replacing 9 on both
edges. Native font metrics, device rounding and Windows verification remain open.


### Text input before retained stack records

Find Format Code supplies an exact source boundary before an imported ST record.
In Normal/Insert mode, representable typing and plain paste at that boundary
retain the original record, custom bytes, IDs and earlier glyph aliases. New
text uses the existing canonical encoding; typing does not preserve an alias
that only a palette slot can identify. Multi-character input is atomic.

`test/stack-text-input.browser.mjs` covers 64 byte/caret/current-font comparisons
with bounded original WM_CHAR execution, repeated input, history, web/native
exports, recovery, pagination and PDF. Original keyboard maps were disabled and
the native caret was seeded. These comparisons establish neither keyboard-map
parity nor Windows runtime behavior; clipboard integration is a web self-test.
Unrepresentable text, ordinary ambiguous carets, Locked and Typeover contexts
retain their existing handling. Deferred styles and selected whole-stack
replacement are covered by the bounded extensions below.


### Delete at an explicit stack-record boundary

After Find Format Code selects an ST record, Delete removes its whole glyph
record and Backspace removes the preceding complete grapheme. Other source IDs,
aliases and custom record bytes survive. Repeated deletion, undo/redo and fresh
typing retain the source cursor. The existing whole-grapheme and projection
checks reject partial or ambiguous deletions; ordinary collapsed visible carets
retain their existing handling. Whole-stack selections are covered below.

`test/stack-text-delete.browser.mjs` covers 80 body/caret comparisons with bounded
original Normal Delete/Backspace branches, plus history, exports, recovery and
PDF. Native caret state is seeded; keyboard dispatch, Windows UI and font metrics
are not verified. Whole-grapheme behavior is a web adaptation, not a claim that
the native byte editor implements Unicode grapheme deletion.

Backspace at an explicit ST cursor returns before formatting commands skipped
while finding the preceding glyph. Subsequent typing therefore uses the style
before those commands. A browser regression covers this source affinity.


### Font Apply at an explicit stack boundary

A Find Format Code ST cursor now supplies the preceding base font and size to
Font, including when the stack is the paragraph's first glyph. Supported Normal
Font Apply/OK commits records immediately before input, restores the old suffix
style and preserves the existing stack's custom bytes and ID. Repeated Apply,
Cancel, history, subsequent typing and native exports retain source affinity.
Ordinary ambiguous caret paths remain unchanged.

`test/stack-font.browser.mjs` covers 96 before/after byte-and-caret comparisons
with bounded original Font execution, chooser defaults, registration, history,
recovery and PDF. An additional32 original cases cover modeled Cancel. Native
ChooseFont/UI/GDI and keyboard input are substituted or omitted; original
Windows runtime verification remains open. Tibetan point sizes use the existing
web conversion rather than a claim of native metric equivalence.

Partial Font choices use this same preceding source state when applied. An
accepted native commit clears deferred formatting, so an unchanged Font choice
does not cause the next input to abandon retained source records. The dialog
lookup is separate from ordinary typing/deletion state.


### Deferred toolbar input before stack records

At an explicit Find Format Code ST cursor, supported deferred size, emphasis
and Western-font choices retain source records when typing or plain paste
commits the change. The inserted text is bracketed by native formatting and
reverse-order restorers. Original stack payloads, IDs and glyph aliases survive.
Choosing the style reads the preceding source font even at paragraph start;
that read does not itself activate deferred typing or alter deletion behavior.

`test/stack-pending.browser.mjs` covers 96 byte/caret comparisons with bounded
original formatting preparation and insertion, plus toolbar/history/clipboard,
Font Cancel/reset, exports, recovery and print. The original preparation mode
is seeded to1; this establishes record bracketing, not native Normal-toolbar
event timing or Windows Locked-keyboard parity. Those UI/keyboard paths remain
unverified. Explicit source font/size are required at ST; implicit state, invalid
styles, unrepresentable text and ambiguous ordinary carets retain fallback.


### Whole-stack selection replacement

Normal/Insert deletion, Cut, typing and plain paste now retain native records
when a selection starts or ends at a unique whole-stack boundary. Both endpoints
must align with complete Unicode graphemes and native records. The existing
selected deletion cleanup and EOF rules still apply; surviving aliases, custom
stack payloads and token IDs remain intact. Undo restores the original source
and selection. Collapsed ST caret inference and selected Font formatting are
unchanged; partial glyphs, ambiguous boundaries and unsupported modes keep fallback.

`test/stack-selection.browser.mjs` covers 192 byte/caret comparisons against
bounded original selected deletion and Normal WM_CHAR preparation/insertion,
plus Cut/paste, history, exports, recovery and print. Seeded native selections
and a substituted UI updater do not establish Windows input or rendering parity.
Unicode grapheme guards are a web adaptation of the native byte editor.


### Character Select deletion controls

Character Select now provides Backspace and Delete beside Close. Each button
edits the saved document caret or selection and leaves the picker open for
continued editing. Palette mode, font and byte choice remain available. The
buttons use the same source-aware and logical-boundary deletion handlers as
document input, with ordinary browser deletion as fallback; each change is
undoable. The character grid scrolls within the available height so the footer
controls and legacy byte labels stay visible on mobile. Typing Backspace in the
code field still edits that field.

The original2.9 controls are BkSp (ID245) and Delete (ID246). Eight bounded
original command-dispatch cases confirm WM_CHAR8 and WM_KEYDOWN46 forwarding
to the document, with SendMessage captured. This proves routing, not Windows
focus, receiver behavior or rendering. Existing deletion evidence is reused;
`test/palette-delete.browser.mjs` covers web integration, exports and print.
The original palette selected-character replacement lifecycle remains open.

Selected whole Tibetan stack records now retain native source when applying emphasis, including repeated changes and subsequent deletion. See the bounded stack-emphasis evidence in FORMAT-CODE-PARITY.md and `test/stack-effects.browser.mjs`; Windows runtime verification remains open.

Selected whole-stack color changes now retain native records, including combined color/emphasis and subsequent deletion. Partial selections and stack size/family changes remain guarded. See `test/stack-color.browser.mjs`; original runtime verification remains open.

Selected whole-stack sizes now retain native records when persistent and stack fonts use the same size conversion. Supported combinations with color/emphasis, history and native exports are covered by `test/stack-size.browser.mjs`. Mixed scaling, implicit Tibetan sizes and selected stack family changes remain guarded.

Normal-mode typing over a just-formatted Tibetan selection now retains mapped native source, including whole stacks. Input must be representable in the explicit surviving charset-0/2 legacy font. Paste, composition, Locked/Typeover and stale selection hints keep separate fallback paths. See `test/formatted-tibetan-input.browser.mjs`.

Formatted Western replacement now retains mapped charset-0 extended characters, including accents, euro signs, smart punctuation and nonbreaking spaces. Selected bytes and the full replacement string must be representable. Normal styling/history and separate paste/IME/Locked paths are covered in `test/formatted-western-input.browser.mjs`.

Western font changes can now preserve complete Tibetan stack records within the selection. The persistent font changes for ordinary Western text; each ST glyph retains its own temporary font, bytes and appearance. This includes source aliases, repeated changes, emphasis/color, undo, native exports and recovery. Legacy persistent-font conversion and mixed native/web size scales remain guarded. See `test/western-stack-family.browser.mjs`; original Windows chooser and runtime verification remain open.

Typing after a selected Western font change now retains native source while restoring the surrounding Normal font. Whole temporary stack records may be included in the replaced selection; they do not determine the replacement input font. Complete mapped input, source-boundary validation and history remain required. Legacy font conversion, paste, composition and Locked Keyboard keep separate behavior. See `test/family-selection-input.browser.mjs`; Windows keyboard/runtime verification remains open.

### Pasting into one-line fields

Annotations, text yi-go and fixed folio phrases now validate HTML, internal glyph packets and plain text before changing the selection, using the same staged replacement checks as RTF. Empty or image-only content and oversized combined fields leave the text, selection and local Undo history intact. Successful pastes retain rich text, validated internal glyph metadata, receiving point size and single-line normalization. Folio plain text retains the document font. Apply, Cancel and document Undo keep their existing draft behavior.

`test/field-paste.browser.mjs` covers all 27 note positions, the other two fields, limits, retry, rich/plain precedence, local/document history, native export/reopen, Tibetan pagination, PDF and mobile. These are web checks; actual Windows clipboard delivery and field behavior remain unverified.

Formatted selections in supported Windows-1251 (charset 204) fonts now keep native source when replaced by fully representable Normal-mode typed text. The surviving persistent font must remain the same; temporary stacks do not choose the replacement font. Original bounded byte-edit comparisons and `test/formatted-cyrillic-input.browser.mjs` cover the transaction and exports/history. Native keyboard input and Windows runtime remain unverified.

Copy shortcuts (Ctrl+C and Command+C without Alt/Shift) now preserve exact native caret and formatted-selection positions. Copy remains nonmutating; the next supported edit, deletion or format-code navigation uses the same source position as before Copy. Real movement and composition still invalidate it. See `test/copy-affinity.browser.mjs`; original Windows runtime remains unverified.

Save, Print, Font and Character Select shortcuts now preserve native caret/selection positions when the command leaves them unchanged, matching their menu entry points. Cancelled dialogs and completed downloads no longer make subsequent supported edits lose source records. Font Apply still uses validated native editing; actual movement/composition and unsupported modifiers remain guarded. See `test/dialog-shortcut-affinity.browser.mjs`.

AltGraph text-entry events bypass document shortcut dispatch. Run `node rebuild/test/altgraph-commands.browser.mjs` for the targeted routing, input/history, native export and Tibetan print/mobile checks. These use browser-generated modifier events; physical Windows keyboard parity remains unverified.

Selected text now opens Font with explicit Unchanged choices for family and size. Only changed fields apply; returning either field to Unchanged cancels that pending choice. Caret and Locked Font choices keep their own values. See `test/selection-font-dialog.browser.mjs` for selection direction/history, partial Apply, exports and Tibetan print/mobile checks.

For selected text, Font style also starts at Unchanged. Clicking Regular now removes bold directly; reverting to Unchanged discards an unapplied weight choice. Caret and Locked Font keep definite values. `test/selected-regular.browser.mjs` covers actual option clicks, keyboard selection, history, native exports and Tibetan print/mobile.
