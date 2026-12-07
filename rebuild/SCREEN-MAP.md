# Original workflow parity inventory

Reviewed 2 December 2026 (UTC) against the current rebuild. This replaces the obsolete first-slice status table. **Full parity is incomplete. All 36 original Windows runtime verification gates remain OPEN.**

The table separates implemented web behavior from missing or unverified original behavior. Linked test files are acceptance procedures and existing web regression coverage, not a claim that every suite was rerun on this date. Current-run results and source/runtime comparison evidence are recorded separately. A passing browser test is not a Windows comparison.

Reference baseline: the installed PechaMaker 2.0 guide, original 2.9 menu/dialog resources and targeted static analysis. These establish documented/resource/static findings. Original runtime screenshots and physical print verification remain outstanding. The modern website appearance follows the revised product direction; imitation Windows chrome is not required.

| ID / workflow | Current web behavior | Missing or unverified original behavior | Source and web checks |
| --- | --- | --- | --- |
| UI-01 Main shell | Modern responsive workspace, direct editor, menus and document naming. | Windows chrome matching is superseded; original command/workflow comparison remains open. | [app.js](app.js); [workspace.browser.mjs](test/workspace.browser.mjs); [landing.browser.mjs](test/landing.browser.mjs) |
| UI-02 Menus and access keys | Original command groups, enabled-state routing and Normal/LOCKED Kbd toggle. | Browser/OS access-key conflicts and exact native menu states. | [app.js](app.js); [menu-help.browser.mjs](test/menu-help.browser.mjs); [locked-keyboard.browser.mjs](test/locked-keyboard.browser.mjs) |
| UI-03 Menu status descriptions | Pointer/keyboard help restores the latest document status on dismissal. | Original wording and runtime comparison. | [menu-help.js](menu-help.js); [menu-help.browser.mjs](test/menu-help.browser.mjs) |
| UI-04 Caret and direct editing | Rendered typing, page navigation, grapheme-aware boundaries and structural bookmarks. | Native caret metrics, legacy-font input and other-browser/OS behavior. | [editor.js](editor.js); [page-navigation.cjs](test/page-navigation.cjs); [break-bookmarks.browser.mjs](test/break-bookmarks.browser.mjs) |
| UI-05 Selection and replacement | Cross-page ranges, backward selections, formatting and IME staging with undo. | Native exposed-code selection and actual Windows IME/clipboard comparison. | [editor.js](editor.js); [cross-page-selection.cjs](test/cross-page-selection.cjs); [cross-page-composition.browser.mjs](test/cross-page-composition.browser.mjs) |
| UI-06 Keyboard font versus caret font | Normal/LOCKED Kbd, fixed-font dialog, caret status and Unicode/IME typing. | Native defaults/persistence and TCC/Sambhota keyboard maps. | [editor.js](editor.js); [dialogs.js](dialogs.js); [locked-keyboard.browser.mjs](test/locked-keyboard.browser.mjs) |
| UI-07 Font dialog and selective changes | Selected attributes only; caret insertion, Apply/Cancel and toolbar size handling. | Native font availability, legacy faces and exact metrics. | [dialogs.js](dialogs.js); [font-toolbar.cjs](test/font-toolbar.cjs); [font-layout.browser.mjs](test/font-layout.browser.mjs) |
| UI-08 Document font history | Used family/size catalogs persist through saves and reset on document changes. | Original startup catalog and installed-font enumeration behavior. | [document.js](document.js); [font-inventory.cjs](test/font-inventory.cjs) |
| UI-09 Format codes | Compatible retained bodies navigate original command order, including redundant same-position codes and native values; other bodies use effective-format/ST navigation. Bounded source records survive saves/exports; supported insertion and whole-grapheme Backspace/Delete at selected style codes or unique ordinary caret boundaries preserve records; bounded text-only selections also preserve surrounding records. | Expose Format Codes is disabled; general token transactions, code selection/deletion, native keyboard mapping and original runtime remain missing. | [format-codes.js](format-codes.js); [native-format-codes.js](native-format-codes.js); [native-format-navigation.browser.mjs](test/native-format-navigation.browser.mjs); [exposed-code contract](FORMAT-CODE-PARITY.md) |
| UI-10 Document lifecycle | New/Open/Close/Save/Save As/Revert, unsaved prompts, history and closed state. | Native startup defaults and adjacent-file/printer preference persistence. | [app.js](app.js); [workspace.browser.mjs](test/workspace.browser.mjs); [close-document.browser.mjs](test/close-document.browser.mjs) |
| UI-11 Layout controls | Six tabs, validation, Apply/Cancel, independent dimensions and page-type settings. | Native preset geometry/live-apply timing; [Auto Adjust and blank second-title availability](TITLE-CONTROLS.md) is unresolved (original resource hides/disables Auto Adjust and disables blank second title). Historical invalid-Apply/Cancel defects have regression coverage. | [dialogs.js](dialogs.js); [validation-regressions.cjs](test/validation-regressions.cjs); [outer-box.browser.mjs](test/outer-box.browser.mjs) |
| UI-12 Page types and frames | Title/fancy/body transitions, single/double/no frames, inside inset, outside squeeze and measured first baseline. | Native font/printer geometry and [unresolved title-control behavior](TITLE-CONTROLS.md); resource labels do not establish automatic layout or blank-page insertion. | [editor.js](editor.js); [document.js](document.js); [outer-box.browser.mjs](test/outer-box.browser.mjs); [first-baseline.browser.mjs](test/first-baseline.browser.mjs) |
| UI-13 Normal/Pecha/Compact views | Mode switches, hints, margins, baselines, compact view and ordinary Wrap to Window. | Native spacing and runtime/print comparison. | [app.js](app.js); [editor.js](editor.js); [wrap-window.browser.mjs](test/wrap-window.browser.mjs); [print-options.browser.mjs](test/print-options.browser.mjs) |
| UI-14 Line formatting | Tab interval, kerning, ordinary line height/baseline and measured first baseline. Tibetan adjustment raises compatible retained TCC text and opted-in inline/yi-go images, and persists in full/layout/native files. | Other font families, Unicode-only text without source identity, native font metrics and Windows comparison remain incomplete. See [bounded text adjustment](TIBETAN-TEXT-ADJUSTMENT.md). | [dialogs.js](dialogs.js); [editor.js](editor.js); [first-baseline.browser.mjs](test/first-baseline.browser.mjs); [tibetan-adjustment.browser.mjs](test/tibetan-adjustment.browser.mjs); [validation-regressions.cjs](test/validation-regressions.cjs) |
| UI-15 Numbering | Independent Arabic/Tibetan starts, selectable Arabic number font, title visibility, final Jyon and rich fixed folio phrase. Supported PXP number-font names persist. Arabic Center/Bottom placement follows statically traced baseline/rotation relationships. DPR inward/outward orientation also centers rich fixed folio phrases. | Native legacy/symbol number fonts, installed-font enumeration, GDI device rounding, physical geometry and runtime comparison. | [editor.js](editor.js); [folio-phrase.js](folio-phrase.js); [folio-jyon.browser.mjs](test/folio-jyon.browser.mjs); [folio-phrase.browser.mjs](test/folio-phrase.browser.mjs); [number-font.browser.mjs](test/number-font.browser.mjs); [page-number.js](page-number.js); [number-placement.browser.mjs](test/number-placement.browser.mjs); [phrase-orientation.browser.mjs](test/phrase-orientation.browser.mjs) |
| UI-16 Annotations | Six front/back sets,24 main slots plus3 lower-left slots; rich copy/cut/paste/delete, font/size/inset and outside spacing. | Native clipboard behavior, exact metrics and lifecycle defaults. | [annotation-dialog.js](annotation-dialog.js); [annotations.js](annotations.js); [annotations.browser.mjs](test/annotations.browser.mjs); [annotation-file.browser.mjs](test/annotation-file.browser.mjs) |
| UI-17 Document and partial files | Web full/content/layout/annotation formats; PXT0.1/PXA0.1/PXC0.6 import/export; PXP0.5/0.6 import and0.6 export; bounded1.0/1.1 PNG records. Native exports use font-qualified ST records for Sanskrit glyphs while retaining the base TCC font. Missing font references and unmapped recognized Sambhota fonts warn with replacements in the classic reader; modern imports reject them. | Other versions/records/non-PNG, active narrow-namcad, exact font/pagination fidelity and original opening. Web section/style metadata is not native metadata. | [native-document-import.js](native-document-import.js); [native-document-export.js](native-document-export.js); [native-document-import.browser.mjs](test/native-document-import.browser.mjs); [native-document-export.browser.mjs](test/native-document-export.browser.mjs); [native-image-v10.browser.mjs](test/native-image-v10.browser.mjs); [native-stack-export.browser.mjs](test/native-stack-export.browser.mjs) |
| UI-18 Page setup and placement | Per-edge margins, orientation, top/centered placement and integral multi-up counts. | Native printer capabilities, clipping, device rounding and physical paper checks. | [paper.js](paper.js); [dialogs.js](dialogs.js); [paper-margins.browser.mjs](test/paper-margins.browser.mjs); [placement-regressions.cjs](test/placement-regressions.cjs) |
| UI-19 Print passes and marks | All/odd/even, even-sheet slot reversal, cut marks and PDF geometry. | Physical duplex alignment, original runtime order/device rounding and driver settings. | [print-options.js](print-options.js); [editor.js](editor.js); [print-options.browser.mjs](test/print-options.browser.mjs) |
| UI-20 Keyboard shortcuts | In-app command routing, dialog guards, composition isolation and Insert mode toggle. | Browser/OS-reserved conflicts, legacy maps and actual native IME. | [app.js](app.js); [editor.js](editor.js); [typeover.browser.mjs](test/typeover.browser.mjs); [composition.browser.mjs](test/composition.browser.mjs) |
| UI-21 TCC typeface and mapping | Native-file Unicode conversion resolves supported legacy font names case-insensitively; this remains separate from live keyboard mapping. | TCC Typeface control remains disabled; family switching, stateful stack/contextual-vowel mapping and active SkinnyNamcad are missing. [Keyboard mapping findings and acceptance cases](KEYBOARD-PARITY.md); guide/static spacing discrepancy still needs native verification. | [app.js](app.js); [native-content.js](native-content.js); [native-v05.browser.mjs](test/native-v05.browser.mjs) |
| UI-22 Sambhota/external mapping | Unicode entry via external/system keyboards is available. | Sambhota Keymaps remains disabled; three distinct preprocessing paths and shared composition need implementation; font resolution and record edits now have bounded fixture evidence; the bounded handler contract now distinguishes prefix/count state, modifiers and retained-state failures. [Keyboard mapping findings](KEYBOARD-PARITY.md); native activation and sequences unverified. | [app.js](app.js); [composition.browser.mjs](test/composition.browser.mjs) |
| UI-23 Character Select | Unicode ranges and converted legacy byte palettes for 103 mapped families; decimal/hex feedback, keyboard navigation, whole-stack insertion, selection replacement, Backspace/Delete controls and undo. Missing/ambiguous slots disabled. Validated collapsed native caret insertions preserve exact selected bytes and existing records, including Western charset-0 sources and unique existing-font switches via ST or FN/byte/FN; keyboard/menu entry retain the same source boundary, including explicit Find Format Code boundaries before ST records. | Source identity after ambiguous or missing target-font switches/selected replacement/unsupported contexts, exact original glyphs, full native font coverage, provisional Classic/Chogyal maps and native font/window behavior. | [character-select.js](character-select.js); [character-select.browser.mjs](test/character-select.browser.mjs); [legacy-character-palette.browser.mjs](test/legacy-character-palette.browser.mjs); [character-source.browser.mjs](test/character-source.browser.mjs); [character-shortcut.browser.mjs](test/character-shortcut.browser.mjs); [character-switch.browser.mjs](test/character-switch.browser.mjs); [western-character-palette.browser.mjs](test/western-character-palette.browser.mjs); [stack-character-palette.browser.mjs](test/stack-character-palette.browser.mjs) |
| UI-24 Structural editing and clipboard | Tab, hard page break, Hard Shad, scoped Remove Hard Returns, rich/plain clipboard and grapheme Typeover.  Eligible native Cut and plain-text paste retain whole-body source records; delayed menu paste checks document changes. | Native stream-code editing, actual OS clipboard and native Typeover/IME boundaries. | [editor.js](editor.js); [break-ranges.browser.mjs](test/break-ranges.browser.mjs); [hard-shad.browser.mjs](test/hard-shad.browser.mjs); [join-decoration.browser.mjs](test/join-decoration.browser.mjs); [typeover.browser.mjs](test/typeover.browser.mjs) |
| UI-25 Rinchen Pung | Live controls, Jomolhari projection, source-preserving conversion, reflow and bounded convergence. | Legacy eligibility/glyph metrics, native title rules and unresolved convergence cases. | [rinchen-layout.js](rinchen-layout.js); [rinchen-pung.js](rinchen-pung.js); [rinchen-controls.browser.mjs](test/rinchen-controls.browser.mjs); [rinchen-layout.browser.mjs](test/rinchen-layout.browser.mjs) |
| UI-26 Dzog thik | Final-page mark with separate lifts, distance/percentage rise and98% flattening rule. | Native descents, unusual baselines, device rounding and original runtime. | [dzog-thik.js](dzog-thik.js); [dzog-thik.browser.mjs](test/dzog-thik.browser.mjs) |
| UI-27 Yi-go text/images | Rich text or PNG/JPEG/single-image GIF/uncompressed BMP input, eligibility controls, image adjustments and measured shared first baseline. | Legacy font recognition, native defaults/metrics and runtime behavior. | [yi-go.js](yi-go.js); [yi-go-dialog.js](yi-go-dialog.js); [yi-go.browser.mjs](test/yi-go.browser.mjs); [yi-go-images.browser.mjs](test/yi-go-images.browser.mjs); [yi-go-baseline.browser.mjs](test/yi-go-baseline.browser.mjs) |
| UI-28 Inline images | PNG/JPEG/single-image GIF/uncompressed BMP (including RGB555) chooser/clipboard, width-first size checks, atom editing, adjustments, export/delete and native PNG interchange. Late dialog closes preserve newer selections/toolbar edits. | Other BMP headers/compression/bitfields, other formats/animated GIFs/rotated or CMYK JPEGs, actual OS clipboard and exact native DPI/baseline/threshold behavior. | [inline-image-dialog.js](inline-image-dialog.js); [image-size-checks.js](image-size-checks.js); [inline-images.browser.mjs](test/inline-images.browser.mjs); [inline-image-editing.browser.mjs](test/inline-image-editing.browser.mjs); [image-size-checks.browser.mjs](test/image-size-checks.browser.mjs); [bmp-import.browser.mjs](test/bmp-import.browser.mjs) |
| UI-29 Fixed-page images | Six anchors, full-column text reservation, attachment fallback, PNG/JPEG/single-image GIF/uncompressed BMP (including RGB555) chooser/adjustment/PNG export/delete and width/height checks. Late closes preserve newer selections/toolbar edits. DPR whole-text moves relocate fixed-page images at all six attachments, preserving relative text-column reservations. | Active-yi-go moves and automatic image anchoring after later reflow remain unsupported; other BMP variants/image formats, native clipping/availability/DPI thresholds and preview timing. | [page-image-dialog.js](page-image-dialog.js); [page-images.js](page-images.js); [page-images.browser.mjs](test/page-images.browser.mjs); [image-wrapping.browser.mjs](test/image-wrapping.browser.mjs); [page-image-anchor-fallback.browser.mjs](test/page-image-anchor-fallback.browser.mjs); [text-order-images.browser.mjs](test/text-order-images.browser.mjs); [text-column-order.browser.mjs](test/text-column-order.browser.mjs) |
| UI-30 RTF/DCT import | RTF body import/export with warnings and case-insensitive supported legacy font recognition; unmapped Sambhota glyph-byte imports reject before document replacement; bounded DCT import and script settings. | Full RTF layout/objects/non-PNG, wider DCT coverage and native font-choice dialogs. | [rtf-import.js](rtf-import.js); [dct-dialog.js](dct-dialog.js); [rtf-import.browser.mjs](test/rtf-import.browser.mjs); [rtf-font-case.browser.mjs](test/rtf-font-case.browser.mjs); [rtf-sambhota.browser.mjs](test/rtf-sambhota.browser.mjs); [rtf-export.browser.mjs](test/rtf-export.browser.mjs); [dct-import.browser.mjs](test/dct-import.browser.mjs) |
| UI-31 Autosave/recovery | Optional per-tab browser recovery, saved/unsaved baseline and restore/delete workflow. | Native adjacent.pxr location/timing, normal-exit deletion and restart semantics. | [recovery.js](recovery.js); [recovery.browser.mjs](test/recovery.browser.mjs) |
| UI-32 Scroll/caret independence | Ctrl-arrow scrolling, fine vertical scrolling and Cursor Movement Scrolls to Page toggle. | Native scrollbar widgets, device rounding and exact scroll placement. | [editor.js](editor.js); [keyboard-scroll.browser.mjs](test/keyboard-scroll.browser.mjs); [page-scroll.browser.mjs](test/page-scroll.browser.mjs) |
| UI-33 Help/About/update | Compatibility page, accurate independent-rebuild About and original prayer example. | Original English/Tibetan help and native updater remain disabled. | [app.js](app.js); [menu-help.browser.mjs](test/menu-help.browser.mjs) |
| UI-34 Startup/persistence/fonts | Document settings, session choices, browser recovery and font-load reflow are distinct. | Native.ini/window/mapping persistence, missing-font warning preferences and exact fallbacks. | [app.js](app.js); [font-layout.browser.mjs](test/font-layout.browser.mjs); [recovery.browser.mjs](test/recovery.browser.mjs) |
| UI-35 Native reference environment | Guide/resource/static evidence and recorded web test environments are available. | Windows-side control acceptance, fixed reference fonts/DPI/theme/zoom/printer and original screenshots remain OPEN. | No native runtime evidence |
| UI-36 Comparison gate | Modern website appearance is intentional; functional/document/print parity remains the target. | Every original-runtime comparison remains OPEN. Web tests cannot close this gate. | No native runtime evidence |

## Separate DPR extensions

[The DPR checklist](DPR-REQUESTS.md) tracks named text roles, content-boundary volumes, whole-text ordering and fitted end-box names. Those features do not establish original Windows parity. Text-column image relocation and moves with active yi-go, reference/physical-print alignment and any blank-leaf convention remain open.

## Remaining implementation priorities

- Original controls still absent: TCC typeface switching/maps, Sambhota maps, exposed native format-code editing and complete Tibetan text-font adjustment. Compatible retained TCC runs and opted-in images now share the editable adjustment. Resolve exact behavior with targeted evidence before implementation.
- Title controls: [targeted static review](TITLE-CONTROLS.md) found Auto Adjust hidden/disabled and Make Second Title Page Blank disabled in the original resource. Their availability and effects remain unverified; do not infer a usable original feature from the labels or invent a spacing/padding rule.
- Native file/font fidelity: active narrow-namcad and source-font provenance, unsupported file/image variants, conversion warnings and exact pagination.
- Native verification: capture the 36 procedures in a controlled Windows environment and compare editing, file interchange and printed output. Record font versions, OS/theme, DPI/display scale, viewport/zoom and printer/driver settings.

Do not mark a workflow complete when only its web tests pass or when a remaining behavior is unavailable. Missing and unverified features both keep the clone incomplete.

Imported native glyph identity now has a bounded web implementation: unchanged
mapped runs preserve source family/charset, alternate bytes and direct/ST records
through modern saves and native re-export. Text edits invalidate the affected run;
formatting may divide records only at whole glyph boundaries. Classic/palette
provenance, partial-run preservation after text edits, native glyph appearance and
Windows editing/printing remain open. See README's source-record scope and tests.
This is web round-trip evidence; no original Windows verification gate is closed.

Modern RTF imports now preserve source glyph choices for unchanged mapped byte
runs through web saves and native export. Explicit Unicode, mixed runs and runs
above4096 glyphs are outside this preservation; RTF export stays Unicode. Hidden
content and skipped fallback bytes never acquire source identity. This is bounded
web/file evidence, not original RTF rendering or a closed Windows verification gate.

Body-editor partial rich Copy/Cut preserves retained source records when the
selection ends lie on complete glyph boundaries. Exact logical text offsets keep
alternate byte choices distinct even for identical Unicode text. Cross-page
ranges, native/RTF sources, images and annotation destinations have web tests.
Mid-glyph slices, finer source retention after edits and actual native OS
clipboard behavior remain open; no Windows gate is closed.

Annotation, yi-go and fixed-phrase source fields also support internal rich Copy/Cut,
including partial whole-glyph records, nested formatting, local cut undo and
dialog cancellation/application. All27annotation fields have browser coverage.
See [annotation-clipboard.js](annotation-clipboard.js) and
[annotation-copy.browser.mjs](test/annotation-copy.browser.mjs).
This does not establish original Windows clipboard behavior.


Body replacement now slices and preserves whole-glyph source records for the
unchanged prefix/suffix: selected typing/deletion, Cut, rich paste, line/paragraph
breaks, locked insertion and staged selected IME. New typed text never inherits
source identity. Automatic cross-page ranges use reconstructed logical offsets.
Combining joins discard touching source records to preserve one shaping run.
Ordinary collapsed browser edits, field-local deletion and mid-glyph retained
fragments remain outside this scope. See [glyph-edit.browser.mjs](test/glyph-edit.browser.mjs).
Original Windows behavior remains unverified; all36 gates remain open.

Selected native Delete/Backspace/Cut now supports bounded command-containing
ranges with global font/size/color/emphasis cleanup for interior selections and
truncation for EOF. Undo restores removed source records and selection. Surviving
IDs/payloads remain stable. Unique glyph/grapheme endpoints in supported paragraphs are
required; rich paste and exposed selection remain open. Eligible command-spanning
typing/plain paste composes this cleanup with active-font insertion. See [selection-cleanup.browser.mjs](test/selection-cleanup.browser.mjs) and
[the contract](FORMAT-CODE-PARITY.md). Original Windows verification remains OPEN.

Native selected replacement now preserves surviving commands and glyph IDs through
one atomic typing/plain-paste transaction, including cleanup outside the range.
New IDs exceed the original maximum. Unsupported empty post-deletion source, ambiguous or
structural boundaries, rich paste and unsupported modes keep their existing paths.
See [selection-replacement.browser.mjs](test/selection-replacement.browser.mjs).
Original Windows verification remains OPEN.

RTF clipboard addition: body Ctrl/⌘V accepts supported RTF text when no HTML/private
rich packet is present. Status reports reader warnings or atomic rejection. Tests
cover selection/caret, typography at surviving edges, history, Tibetan sources,
paragraphs/page breaks and print. Non-PNG/cropped RTF picture paste and Windows OS
delivery remain open; no original-runtime gate is closed. Edit → Paste now reads
one supported HTML/RTF/plain item, or opens adjustments for a PNG-only item.
Multiple items and other image MIME types retain keyboard guidance. Tests:
menu-paste.browser.mjs and menu-image-paste.browser.mjs.

Supported RTF PNG clipboard pictures retain imported dimensions and baseline,
with new instance IDs, density-aware asset sharing and one-step undo. Internal
image paste continues to reset placement defaults. Test: rtf-pictures.browser.mjs.

Native paragraph-range addition: eligible selected edits cross CR/LF/CRLF returns
while retaining source records, styles, aliases, caret and one-step history.
Hard-page/hard-shad intervals and ambiguous/partial endpoints retain fallback.
Test: paragraph-range.browser.mjs. Original Windows selection/printing remains open.


Whole-body replacement addition: ordinary unstyled native text/returns with
implicit 12pt formatting can be replaced by supported typing/plain Paste without
losing native records. Explicit FN/FS initialize the result; undo restores the
original source/selection. Rich or pending formatting and empty deletion retain
fallback. Test: empty-replacement.browser.mjs. Windows runtime remains OPEN.


RTF Copy/Cut addition: body selections publish Unicode RTF, HTML and plain text;
selected PNGs and supported formatting reuse the RTF writer. Ordinary single-page
selections now share logical selection serialization and undoable Cut. Status
reports omitted/lossy RTF; HTML defaults are explicit. Test: rtf-copy.browser.mjs.
Annotation fields and rich Paste-menu access are covered below and above.
Actual OS/Windows clipboard delivery remains open.


Field RTF addition: annotation, text yi-go and fixed folio phrase Copy/Cut publish
selected Unicode RTF while retaining existing packets, effective field styles,
local undo and draft Apply/Cancel semantics. Warnings are local to the field and
excluded from copied/saved text. Test: field-rtf.browser.mjs. Original Windows/OS clipboard delivery remains unverified.


Field RTF input: annotation, text yi-go and folio phrase accept RTF-only text after
validation, then apply existing one-line and receiving-size rules. Pictures,
invalid/unmapped/empty input and combined-length overflow leave selection intact.
HTML/internal packets retain precedence; local/document undo and Cancel are tested.
Test: field-rtf-input.browser.mjs. Original Windows/OS delivery remains OPEN.

Selection-boundary coverage: native-format selections copy their effective font,
size, color and decorations in either direction, including on/off boundaries,
adjacent zero-width commands, paragraph spans and Tibetan automatic page splits.
Cut Undo restores complete native source records. Fourteen browser cases in
selection-format-copy.browser.mjs pass. A separate 48-case original-code fixture
establishes the copy path's earlier-endpoint format scan with synthetic line/style
caches; it does not establish post-selection current/pending typing state or
close Windows runtime verification.

Collapsed formatting: toolbar font/size and emphasis choices are pending editor
state, without hidden characters, dirty text or an empty document undo step.
The next input applies the style; moving the caret or opening another document
clears it. Plain paste, composition commit/cancel, Typeover, line breaks, native
exports, print and delayed clipboard guards are covered by pending-format.browser.mjs.
The native-caret regression now expects one Undo for typed text, since choosing
its pending format no longer mutates the document. Original runtime parity is OPEN.

Font dialog: a collapsed caret initializes controls and the sample from its
effective or pending font, size, emphasis, decorations and color. The sample
updates with draft changes; underline and strikeout can be combined. Cancel
discards unapplied changes; Apply retains the pending choice without changing
saved text or creating an empty Undo step. Mixed selections still apply only
changed properties. Locked Keyboard font settings remain separate. Coverage:
font-dialog-pending.browser.mjs, including native exports, Tibetan PDF and mobile.
Original Windows dialog initialization and full pending-state equivalence remain OPEN.

Initial style-cache reference: 37 bounded original-code checks now distinguish
cache initialization from previously seeded scanner inputs. The first cache
uses slot 5/11pt before GDI; this does not establish loaded-font identity or
post-selection typing state. Web import/export defaults remain a separate
contract. The 16-case empty-replacement suite covers unstored 11pt/18pt imports,
explicit-size export, guarded replacement/Undo and explicit slot-five source
preservation. Full cache formation, pending transitions and Windows runtime
remain OPEN. See FORMAT-CODE-PARITY.md for scope.

Pending native typing: supported same-font size/emphasis/color changes now
retain source bytes for ordinary input and plain Paste, with paired restoring
commands and fresh IDs. Repeated typing, Undo/Redo, source round trips, explicit
Tibetan sizes, pagination/PDF and mobile have browser coverage in
native-pending.browser.mjs. Font switches, implicit legacy sizes, unsupported
CSS/text, composition, Typeover and ambiguous caret positions retain fallback.
36 seeded original-code cases support the paired-command model; full pending
UI state and Windows runtime parity remain OPEN.

Pending font switches: one existing nonlegacy charset-zero target can now
retain native source through typing/plain Paste, preserving original table
records and suffix style. Duplicate/absent names and other target charsets stay
on fallback. An explicit Tibetan source size is converted to preserve visible
size when switching to Western text. Eighteen browser cases cover source/target
indices, encoding, Undo, exports, pagination/PDF and mobile. Thirty bounded
original lookup checks support face+charset identity; original Windows UI state,
font availability and runtime parity remain OPEN.

Selected size: size-only toolbar/Font-dialog changes now preserve retained native
records for unambiguous glyph/grapheme ranges in one paragraph and font, including
ranges across visual pages. Interior FS records are replaced and the end size is
restored; other formatting/aliases and selection direction survive. Thirteen
browser cases cover Undo, exports, guarded fallback, Tibetan pagination/PDF and
mobile. Forty seeded original-code checks support this narrow transaction; all
original Windows verification gates remain OPEN.

Selected color: color-only Font-dialog changes preserve native source for unique
whole-glyph/grapheme ranges in one paragraph, including mixed persistent fonts
and visual pages. Interior FC commands are replaced and end color restored;
other bytes, sizes, emphasis, IDs and font records survive. Fourteen browser cases
cover Undo/Redo, Apply/Cancel, exports, fallback, Tibetan PDF and mobile. Forty-eight
seeded original-code checks support the changed-color branch. Choosing the end color when earlier selected glyphs differ retains web
normalization fallback, an explicit difference from the original branch's no-op. Original Windows runtime gates remain OPEN.

Selected emphasis: eligible toolbar B/I/U and single-property Font-dialog
weight/style/decoration changes retain native records, selection direction and
Undo. Underline toolbar preserves mixed strikeout; dialog decoration can change
both. Other formats/aliases survive, with original-order commands and reversed
restorers. Seventeen browser cases cover on/off, mixed formats, dialog actions,
exports, fallbacks, Tibetan pagination/PDF and mobile. Sixty-four seeded original
checks support the Font-dialog effect branches; toolbar dispatch/full Windows
runtime remain OPEN. Mixed same-end effect normalization remains an explicit
fallback difference, as with selected color.

Combined Font-dialog emphasis: multiple supported weight/style/decoration fields
now preserve native records together, including all four effects and opposite
on/off choices. Apply is one Undo step; unchanged repeated Apply adds none.
Unrelated or unsupported fields and existing range/state guards fall back for the
whole action. Seventeen new browser cases reuse the prior 64 original effect
checks; no new original runtime or visual-equivalence verification is claimed.

Combined Font formatting: eligible size/effect/color combinations now retain
native records in one transaction with original command order and reverse
restorers. Each component is validated against the original source, then fresh
IDs are allocated together; failure falls back for the whole action. Family
changes, prior range/state guards and mixed-font size changes remain fallback.
Seventeen new browser cases cover combined styles, source bytes/IDs, Undo,
exports, Tibetan pagination/PDF and mobile. Forty-eight seeded original sequence
checks support the composition; all Windows runtime verification gates stay OPEN.


Uniform unchanged format groups: color or emphasis already matching every
selected glyph now preserves exact source and can accompany another changed
format group. Redundant commands, aliases and font records survive; no new IDs
are needed for no-op groups. Mixed same-end selections still use the guarded
whole-action fallback. Fifteen new browser cases include native round trips,
Undo, Tibetan print and mobile. Prior original no-op branch evidence is reused;
all Windows runtime gates remain OPEN. Verified unchanged native Font-dialog actions now preserve saved state and
Undo/Redo as described below.


Font-dialog no-op history: an unchanged validated native result no longer marks
a saved document dirty, adds an empty Undo step or clears Redo. Changed native
results and visual fallback still checkpoint before mutation. Collapsed choices
remain pending until typing. This is verified web behavior; original Windows
Undo/dirty-state equivalence remains OPEN. Source-less/ambiguous/family/size
no-op detection and toolbar checkpoint handling are outside this change.


Repeated selected formatting: valid native size/color/effect edits now retain
explicit source endpoints for the next formatting action on the same selection.
Toolbar emphasis and the Font dialog share these transient hints; repeated
Apply and reopened dialogs preserve source, direction and separate Undo steps.
Pointer/input/unrelated-key activity, changed selection/source/document and
Undo/Redo invalidate hints. Fresh ambiguous selections still fall back; hints
are not saved in files. Fifteen browser cases and24 original seeded sequences
(72 format transactions) verify this bounded behavior. Original Windows UI
selection lifecycle and runtime equivalence remain OPEN.


Formatting shortcuts: existing Control/Meta+B/U and Font T routes now preserve
known formatting endpoints for repeated native edits. The guide/resource-backed
Ctrl+T command and existing web emphasis routes keep their modifier rules.
Composition and unrelated keys still invalidate hints. Fourteen browser cases
cover keyboard input/page dispatch, Undo, native exports and Tibetan print.
Reserved OS/browser delivery and original Windows accelerator/runtime behavior
remain separate open verification gates.


Deletion after formatting: Backspace/Delete and Cut can consume known source
endpoints from a preceding native formatting edit. Cleanup, clipboard-before-Cut,
source-caret placement and one Undo step are preserved. Control/Meta+X keeps the
hint until Cut; typing/paste replacements do not gain this path. Fresh ambiguous
or stale selections and unsupported modes still fall back. Fifteen browser cases
include24 original-output fixtures;30 new original seeded format/delete sequences
verify body cleanup, including retained restorers. Original key/Cut runtime and
OS clipboard delivery remain OPEN.


Single-line plain paste now keeps the receiving run formatting through browser text
insertion after native/pending/cross-page routes decline. Event and menu paste,
Undo/Redo, exports and Tibetan PDF are covered by17 replacement-reference cases.
36 seeded original checks show that native formatted replacement depends on
current/pending state beyond known endpoints; its source-retention extension
remains guarded. Original UI state and Windows runtime remain OPEN.


Logical selection replacement now inherits the first selected text run at a
format boundary, including cross-page input and selected native glyphs. This
fixes pagination-dependent loss of size/emphasis/color. Collapsed carets,
paragraph ends, empty deletion, BR ordinals and explicit pending/Locked Keyboard
styles retain their own handling. Eighteen browser cases cover typing/paste,
composition, history, native exports and four-sheet Tibetan print. Original
Windows current/pending state and exact visual/runtime parity remain OPEN.


Multiline plain paste within one logical source paragraph now retains receiving
font size/emphasis/color through the logical editor, including LF/CRLF/CR and
blank lines. Event/menu routes, caret before the suffix, Undo/Redo, soft breaks,
exports and four-sheet Tibetan PDF are covered by14 browser cases. Selections
across distinct source paragraphs keep their existing route. Original Windows
clipboard/current-pending state and full runtime parity remain OPEN.


Logical replacement across differently styled paragraphs now scopes inherited
font/size/emphasis/decoration/color to the surviving text before joining it.
Sixteen browser cases include composition, history, native typography round trips
and a three-sheet Tibetan PDF. Font-relative inline metrics prevent the reproduced
one-glyph-page regression. Existing native/rich/same-page browser routes remain
unchanged; exact original Windows state and layout parity remain OPEN.


Same-page multiline plain paste across ordinary source paragraphs now preserves
receiving and surviving typography through the logical editor. Sixteen cases
cover line endings, selection direction, menu/event paste, blank paragraphs,
caret/history, native round trips, structural-route isolation and one-sheet
Tibetan print. Native/rich/single-line and structural routes retain their existing
handling. This supersedes the earlier same-page multiline limitation for ordinary
paragraph ranges only. All original Windows runtime gates remain OPEN.


Single-line typing, plain paste and deletion across ordinary paragraphs now
preserve surviving decorations through logical replacement; composition uses
that path with cancellation recovery. A reproduced paragraph underline leak is
covered in both directions. Twenty-four cases include history, soft breaks,
menu/Cut/Backspace, composition, structural-route guards, native round trips and
one-sheet Tibetan print. Same-page Enter/Shift+Enter and structural selections
retain their existing handling. All original Windows runtime gates remain OPEN.


Enter/Shift+Enter across ordinary paragraphs now preserve survivor typography.
Logical soft returns use BR bookmarks so text typed after a paginated return
stays on the following line. Eighteen cases cover selection direction, same/cross
page ranges, soft/empty paragraphs, history/caret, native exports, structural
route guards and both Tibetan print fixtures. This supersedes the prior ordinary
selected-return limitation. Original Windows post-return style and full runtime
parity remain OPEN.


Toolbar/status font lookup now uses an element caret's own style instead of its
parent's, fixing12-point display for24-point paragraphs/spans. Thirteen checks
cover element/text anchors, directional selection, draft retention, BR bookmark
history, native round trips and Tibetan print. The earlier cleared-selection
screenshot discrepancy was reproduced as queued-update timing; captures now wait
for the requested font state before clearing selection. Original Windows state
and full runtime parity remain OPEN.


Alignment from a continued paragraph now updates every fragment of that source
paragraph, so reflow/save retain Left/Right/Centered/Full Justify. Seventeen cases
cover menu/toolbar, selection/caret/history, outside paragraphs, Wrap/Pecha,
native exports and a three-sheet Tibetan PDF. The mixed-font pagination defect
is repaired below; original Windows alignment/geometry remain OPEN.


Mixed-font inline boxes now use font-relative height while paragraphs retain the
configured line spacing. A Tibetan paragraph ending with a Georgia label now
uses three sheets instead of six; the E/N/D single-character overflow pages are
removed without saved HTML overrides. Seventeen checks cover supported inline
tags, mixed sizes, editing/history, plain/Wrap modes, native round trips and PDF.
Large text may still enlarge line boxes. Original Windows font metrics and all
runtime parity gates remain OPEN.


Hard Page Break now preserves each surviving paragraph's typography and alignment
through one logical edit for menu/keyboard and same/cross-page selections. It
removes the extra blank paragraph from the former browser route and the font loss
from the former cross-page route. Twenty checks cover range direction, empty and
BR positions, history, existing page boundaries, native glyph/font/page exports,
Wrap/Pecha and a two-sheet Tibetan PDF. Original Windows behavior remains OPEN.


Collapsed Backspace/Delete at ordinary paragraph boundaries now preserve each
surviving run's typography using the tested range-edit path. Same-page underline
leakage and cross-page suffix-style loss are repaired. Twenty-three checks cover
empty paragraphs, real soft breaks, images, native glyphs/exports, volume anchors,
history and an80-glyph one-sheet PDF. Native transactions still precede; explicit
page/section markers and interior deletions keep existing handling. The adjacent-BR defect is repaired below; original Windows parity stays OPEN.


Deleting an adjacent soft break now removes one BR by ordinal, retaining other
returns and paragraph boundaries. It fixes both extra-break deletion on one page
and a paginated Delete no-op. Twenty browser cases and36 bounded original
control-byte instruction checks support the repair, with guide§5.3.5 as reference.
Empty placeholders, native transactions and image routes retain their handling.
The Tibetan PDF retains its blank line,80 glyphs and folio41. Original Windows
runtime/current-font/CRLF-pair and geometry verification remain OPEN.


Explicit soft breaks now participate in pagination, including leading, repeated,
trailing and blank-only lines. A one-line page no longer overflows a leading BR
plus the first glyph or splits CD into separate pages unnecessarily. Logical
BR ordinals preserve source content; typing, returns, plain/rich paste and composition
in split paragraphs retain those breaks instead of browser placeholder cleanup.
The break-pagination suite checks page geometry, caret/history, nested typography,
Tibetan/emoji clusters, native exports/glyphs, Wrap and a four-sheet Tibetan PDF.
Original Windows runtime, GDI metrics and print equivalence remain OPEN.


Deleting a selection that contains a soft break now uses its logical BR
boundaries. Chromium previously emitted Delete beforeinput without removing
selected trailing/blank-page breaks. Both keys and selection directions retain
unselected text, breaks and styling, with history and native export coverage.
This is a web consistency fix; original Windows runtime remains OPEN.


Document Home/End targets include BR ordinals, so leading/trailing blank lines
remain reachable. Left/right page navigation consumes adjacent BRs individually,
and Shift-arrow keeps a selected trailing break in its anchor. Ordinary text
within a page retains native movement. Navigation preserves document content,
clipboard ranges, exports and print. Original Windows runtime remains OPEN.


Typing, plain/rich paste, Enter/ShiftEnter and composition after a real trailing
return now preserve its ordinal even in a single rendered paragraph. Chromium
previously inserted before the last BR, removed it or created a new paragraph.
The empty-paragraph placeholder retains normal typing behavior. Existing split
paragraph handling and native transactions remain in place. Original Windows
current-font and insertion/CRLF runtime verification remain OPEN.


Replacing a selection containing BR now uses logical insertion for typing,
plain/rich paste, returns and composition. Unselected returns and paragraph
structure survive, including a trailing return beside a blank-only selection.
Existing native transactions retain precedence. Web source preservation and
clipboard consistency are tested; original Windows runtime stays OPEN.


Keyboard Tab and Insert > Tab use logical insertion at real trailing/selected
returns and across ordinary paragraphs. Unselected returns, the following
caret position and each surviving run's typography remain intact. Ordinary
text and empty placeholders keep their existing path; locked/pending formatting
and automatic-page continuations remain supported. Windows runtime stays OPEN.


Typeover resolves element-based caret positions at paragraph starts and after
BRs, including automatic-page continuations. It replaces whole following
graphemes while keeping real returns and format boundaries. A following
image/Hard Shad/return stays intact and receives insertion before it. Native
glyph survivors, pending/locked formatting and history are tested. Original
Typeover/IME semantics remain OPEN; Unicode graphemes are a web adaptation.


Ordinary insertion after a return and before an image or Hard Shad now keeps
the caret on the correct side of the return. The shared guard covers typing,
plain/rich/menu paste, composition, Enter/ShiftEnter and Tab. Nested styles,
source glyphs, image records and subsequent typing/history remain intact.
Original Windows insertion and clipboard runtime verification stay OPEN.


Tibetan text adjustment now uses validated source family and charset for the three
mapped TCC families (base/Skt1–4, charset0). Unicode-only text is not inferred from
Jomolhari display. Rendering shifts glyphs without rewriting source or reflowing
line boxes; Rinchen/Dzog Thik retain logical line grouping and painted ink geometry.
Tests: tibetan-text-adjustment.browser.mjs. Other recognized families and original
runtime/font metrics remain OPEN; see TIBETAN-TEXT-ADJUSTMENT.md.

### Annotation reading direction

UI-16/UI-19: left inside/outside notes read downward; right notes read upward in
all six sets. Front-left upper/lower endpoints and native source records remain
intact. Eighteen bounded original angle/advance checks support the correction;
original Windows runtime and exact metrics remain OPEN. See
[ANNOTATION-ORIENTATION.md](ANNOTATION-ORIENTATION.md).

UI-16 front-left endpoints now use original .08/.06-inch padding truncated in
the web's 96-unit model (7/5 units). A 126-case bounded original placement check
supports the rule; original font measurement, arbitrary DPI and runtime are OPEN.


Explicit native ST cursors now support representable text input and plain paste
while preserving original records. `test/stack-text-input.browser.mjs` covers
input/history/native exports/recovery/PDF and 64 canonical byte/caret/font
comparisons against bounded original WM_CHAR execution. Native keyboard maps
were disabled and caret state seeded; all original runtime gates remain OPEN.

Explicit ST source cursors also support bounded whole-grapheme Delete/Backspace
with retained survivors. `test/stack-text-delete.browser.mjs` covers80 original
branch body/caret comparisons plus history, exports, recovery and PDF; original
Windows runtime gates remain OPEN.

Backspace at an explicit ST cursor returns before formatting commands skipped
while finding the preceding glyph. Subsequent typing therefore uses the style
before those commands. A browser regression covers this source affinity.

Explicit ST source cursors supply preceding font state and support immediate
Normal Font Apply/OK. `test/stack-font.browser.mjs` covers chooser defaults,
96 original byte/caret comparisons before/after input, history, exports, recovery
and PDF. Modeled native UI/cache calls do not verify Windows runtime gates.

Explicit ST cursors support bounded deferred toolbar input with retained native
records. `test/stack-pending.browser.mjs` covers96 original preparation/insertion
byte/caret comparisons and web toolbar/history/clipboard/export/recovery/PDF.
Native preparation mode is seeded; Windows toolbar/keyboard gates remain OPEN.


Unique whole-stack selection endpoints now retain native source during Normal
deletion, Cut, typing and plain paste. `test/stack-selection.browser.mjs` covers
192 original byte/caret comparisons plus undo, exports, recovery and PDF. Partial
glyphs, ambiguous boundaries and unsupported modes remain guarded. Original
Windows runtime verification remains OPEN.


Character Select Backspace/Delete now operate on the saved document position
without closing the picker. Eight bounded original button-dispatch cases
establish message routing; `test/palette-delete.browser.mjs` covers source
preservation, history, boundaries, exports, recovery and mobile/print. Original
Windows focus, selected-character replacement lifecycle and runtime stay OPEN.

Selected whole-stack emphasis: toolbar bold/italic/underline and supported Font effects preserve native records and forward/backward selection. Delete/Backspace after formatting retain surviving source; undo restores both transactions. Partial glyphs and ambiguous endpoints remain guarded. Browser evidence: `test/stack-effects.browser.mjs`. Original runtime remains unverified.

Selected whole-stack color: Format > Font color Apply/OK retains custom ST bytes, aliases, selection and history, including combined emphasis. Cancel discards unapplied choices; repeated changes and subsequent deletion retain validated source. Browser evidence: `test/stack-color.browser.mjs`; original Windows runtime remains unverified.

Selected whole-stack size: toolbar size and Format > Font Apply/OK retain ST records for representable sizes with consistent font scaling. Color/emphasis combinations, repeated changes, deletion, history and Cancel are covered by `test/stack-size.browser.mjs`. Windows runtime remains unverified.

Formatted Tibetan typing: after supported selected formatting, Normal-mode text replacement uses the saved source endpoints and restores surrounding native formatting. Old aliases survive; new text uses canonical mapped bytes. Typing/history, stale hints, paste, Locked Keyboard, composition, exports/recovery and PDF are checked in `test/formatted-tibetan-input.browser.mjs`; native keyboard mapping/runtime remain open.

Formatted Western typing: replacing a just-formatted selection containing accents/symbols, or typing those characters into it, retains native source for readable charset-0 bytes. Normal surrounding style and undo selection are restored. Changed-text paste, no-op paste, Locked Keyboard and composition retain their existing behavior. Test: `test/formatted-western-input.browser.mjs`; native keyboard/runtime verification remains open.

Western family changes containing whole ST records: toolbar and Font Apply/OK preserve temporary stack fonts while changing ordinary Western text. Forward/backward selections, custom payloads, aliases, repeated family/color/emphasis, Cancel, history, exports/recovery and mobile/PDF are checked in `test/western-stack-family.browser.mjs`. Legacy persistent-font conversion, mixed size scales and original runtime remain open.

Normal typing after Western family changes: ordinary, stack-only and mixed Western/Tibetan selections retain native source when replacement uses a supported surviving Western charset-0 font. The surrounding Normal font/style and ending restoration records survive; Undo restores the formatted selection. `test/family-selection-input.browser.mjs` covers 336 bounded original byte/caret comparisons, UI/history, guards, exports/recovery and mobile/PDF. Original runtime remains open.

One-line field paste validation: annotation, yi-go and fixed-folio fields reject empty or oversized HTML/plain/internal replacements before editing, preserving selection and local Undo. The shared transaction retains valid formatting and source glyph packets. `test/field-paste.browser.mjs` covers all 27 annotation slots, both other fields, draft history, native export/reopen, print and mobile. Original Windows runtime gates remain OPEN.

Formatted Cyrillic selection replacement: supported charset204 input retains source bytes and restores surrounding Normal styling, with exact source affinity and unchanged surviving persistent font. `test/formatted-cyrillic-input.browser.mjs` covers typing, stacks, history, formats, exports/recovery and PDF. Clipboard/IME/Locked behavior stays separate; Windows runtime remains OPEN.

Copy shortcut affinity: Ctrl+C/Command+C preserve native source position and formatted-selection endpoints for subsequent typing/deletion/navigation. Alt/Shift/composition variants and actual movement still reset them. `test/copy-affinity.browser.mjs` covers copy payload/history, exports/recovery, Tibetan PDF and mobile; Windows runtime remains OPEN.

Document command shortcuts preserve native position: Ctrl/Command+S/P/T/I match menu behavior for downloads, dialog cancellation and Font Apply. Subsequent typing and Undo retain supported source records. `test/dialog-shortcut-affinity.browser.mjs` covers both caret and formatted selections, modifiers, movement, export/recovery and print/mobile; original runtime remains OPEN.

AltGraph keyboard guard: events explicitly marked AltGraph bypass application commands so text-entry modifiers cannot invoke formatting, Undo/Redo or hard-page-break shortcuts. Ordinary shortcuts and text input retain their paths. `test/altgraph-commands.browser.mjs` verifies browser routing and document regressions; physical Windows delivery remains OPEN.
