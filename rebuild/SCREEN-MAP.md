# Original functionality / web workflow checklist

Evidence baseline: installed original guide v2.0 (June 2008), original 2.9 menu resource 103 and dialog resource labels 114–141, official release history, and privately ingested original forum topics. No live Windows session was used for this rebuild. “Tested” below means browser tests, not original-runtime comparison.

| Screen / workflow | Original evidence | Rebuild state and finite acceptance check |
| --- | --- | --- |
| Main window | Guide fig. 1, 6, 10, 11, 12; menu 103, toolbar 114 | Modern website header, document naming, web menu navigation, formatting toolbar, layout shortcuts and scrollable paper workspace. User direction (2026-11-28) explicitly replaces Windows visual imitation with a modern website. Original blue body/red title/green fancy hint frames remain a document-view option. |
| Direct editing | Guide §5.3, fig. 12–14 | Caret typing, Enter, selection, paste, mixed font/color/style spans and reflow implemented. Browser tests cover text retention after reflow/save/reopen, boundary deletion, cross-page range replacement/copy/cut/paste, three-page and empty selections, Tibetan/emoji boundaries, inline-style preservation, Bold/Italic/Underline, horizontal boundary navigation/Shift-selection, Ctrl+Home/End and caret/selection undo/redo. Clipboard events tested in Chrome; OS permissions/native clipboard unverified. No raw code textarea. Vertical/word/page navigation, IME composition, drag/drop and original typeover remain open. |
| Font selection | Guide §5.1.2, §5.3.1; Windows ChooseFont import | Toolbar family/size and modal Font controls. Document-used family lists and size suggestions derive from rendered text, retain usage history, survive save/reopen, reset on New/Open, and include imported names/sizes in the Font dialog. Original locked-keyboard second defaults and native font availability remain OPEN. Size-only selected changes preserve bold and font family; tested. Escape cancels a pending toolbar size, invalid values restore the previous display, and Enter/Tab commits, caret typing and one-step undo/redo have browser coverage. Original keyboard behavior and intermittent font-control timing remain OPEN. Available modern system/bundled Unicode fonts differ from legacy TCC/CSX fonts. Font controls use a modern web dialog; the original functional grouping is preserved. |
| Layout: Style | Guide fig. 2, 5, 8; resource 128 | Six original tabs; height, double-line separation, Default 1/2/3 counts and explicit Title/Fancy counts. Page types transition into Body; tested. Default 2/3 counts follow documented examples, but their full native geometry presets require runtime capture. |
| Layout: Title/Fancy/Body | Guide fig. 3, 7, §8.3; resources 129–131 | Lines, line height, top/side margin, double/single/no frame, color, inner/outer side widths and inside inset frame. Apply/Cancel and reflow tested. Squeeze Outside Box, Auto Adjust and second-title blank rules unfinished. Baseline placement approximates browser metrics. |
| Layout: Folio Numbers | Guide §8.4.1; resource 133 | Independent start, title visibility, font size and inset. Existing Unicode number-word routine reused. Native legacy font choices, Jyon and single-folio phrase unfinished. Exact native orientation/placement pending live reference. |
| Layout: Page Numbers | Guide §8.4.2; resource 132 | Independent Arabic start, title/first-title visibility, bottom/center position, angle, size and inset. Title/fancy transition starting at 101 tested. Native font picker/precise inset anchoring pending. |
| Line Formatting | Guide fig. 13; resource 123 | Modern dialog retaining both original settings groups; tab width, kerning and ordinary-page line/baseline controls work. Tibetan baseline adjustment disabled pending font/run implementation. |
| Normal / Pecha / Compact / hints | Guide fig. 1 and §8.8; resource 103 | Frame toggling, compact page height, hint colors, page margins and baselines. Normal/Pecha toggling preserves text; tested. Native compact spacing and cursor-follow settings need runtime comparison. |
| Page Setup / Placement | Guide §8.2, §8.6; resource 134 | Paper size, equal margin and portrait/landscape swap; top or centered placement and pages per sheet. Two-up sheet count and PDF generation tested. Native per-edge margins and printer capabilities not reproduced. |
| File lifecycle | Guide §4, resource 103 | New, plain-text open, validated web document open/save. Rich text and settings round trip tested. Renaming, Save As, save/discard/cancel replacement, reload warning and undoable revert-to-last-opened/downloaded snapshot are implemented and tested. Undo history resets on file switches. Native PXP/PXC/PXT/PXA/RTF/DCT import/export and automatic crash recovery remain disconnected; unavailable menu items disabled. |
| Print | Guide §8.7, resource 135 | Print-ready paper geometry; screen-only margins/baselines/hint colors excluded. Letter PDF rendered and visually checked, Tibetan text extracted correctly. Odd/even passes, reverse/rotate/cut marks and original Print Options dialog unfinished. |
| Annotation Controls | Guide §8.5, resources 126–127 | Disabled; original multi-position/page-type rich paste workflow still to build. |
| Tibetan options / keyboards | Guide §5.1–2, §7; resources 121, 122, 124, 125 | TCC mapping, locked keyboard, Sambhota, shad transformation, yi-go, dzog thik and CharSelect disabled. No Kathmandu-only semantic roles added. |
| Images / advanced editing | Guide §9; resources 118–120 | Inline/page images, format-code navigation/exposure, hard shad and native typeover remain unfinished. Hard page break insertion exists but needs a larger fixture suite. |
| Help / About | Resource 136–141 | About states independent rebuild scope. Synthetic sample available for review; original help/update commands disabled. |

## Review artifacts

`test-output/01-new-document.png` through `08-pecha-menu.png` show the implemented browser surfaces. `output.pdf` and `two-up.pdf` exercise printing. These are generated locally and ignored by Git. Side-by-side original-vs-rebuild comparisons are kept in the private evidence directory because they include original manual screenshots; they are not published in this repository.

## Next original-runtime captures

1. Main window at a recorded viewport/DPI, every menu, toolbar on/off, empty/default document.
2. Font dialog with a mixed selection, caret font changes, locked keyboard, cross-page caret/delete/selection.
3. Every Layout tab for each default preset, including all numeric defaults and controls absent from this first slice.
4. Ordinary/compact pecha views with identical synthetic input and original fonts; baseline and wrap positions.
5. Save/reopen the synthetic fixture, then print normal and two-up pages to compare physical dimensions and folio/page-number orientation.

No full-parity claim follows from this checklist or the automated browser tests.
