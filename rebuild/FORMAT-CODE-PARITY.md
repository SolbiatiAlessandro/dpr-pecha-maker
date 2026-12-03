# Exposed format-code editing contract

Expose Format Codes remains unavailable. Unchanged supported native bodies now
retain their ordered records through web saves and native export. Find
Next/Previous Format Code uses that validated order, including redundant
commands at the same visible position. Other bodies use the effective-style/ST
scan. This document specifies the remaining editing gate, not a Windows parity
claim.

## Implemented retention boundary

The modern PXC/PXP importer captures validated body records with stable IDs in
the optional `nativeBody` web-save field. The bounded format permits at most
65,536 source bytes, 240 ASCII font records, supported formatting commands,
single-byte text, ST records and known single-byte controls. Duplicate commands,
original order, padding, CR/LF form and source font/charset choices survive an
unchanged round trip. Images, unknown commands, uncertain or multibyte decoding,
lossy mid-paragraph alignment and named-style/section projections are excluded.
An unstored size inherited from a nondefault receiving document also falls back
to explicit-size export, so a full-file reopen cannot silently reset it to 12pt.

Saved metadata is untrusted. Every reuse validates framing, IDs, opcodes, font
references and decoding, re-renders the source and compares its sanitized HTML
with the current body. Mismatches drop whole-body provenance; existing supported
Unicode/glyph export remains available. Formatting or text edits therefore
cannot replay stale text. Undo can restore the original compatible snapshot.
Layout, numbering and annotation changes can retain the unchanged body.

Native export remaps font indices into its generated font table. If the source
begins without a font command, it makes the implicit initial font explicit once.
Consequently this is record-order/payload retention, not byte-identical full-file
preservation. Token IDs survive web saves; native reimport assigns new IDs.
The retained stream supports the bounded insertion and deletion below; it is not a general
editing model or a clipboard format.
Tests: `test/native-body-source.test.js` and
`rebuild/test/native-body-records.browser.mjs`.

## Retained-source navigation

For a still-compatible retained body, each supported formatting command has its
own navigation entry and native token ID. Explicit resets and repeated commands
are not collapsed. Native FN status includes the source font/charset; native FS
reports stored points, which can differ from the converted web font size.
ST, tabs, hard shads, paragraph and page breaks use logical text/BR bookmarks.
The importer treats CR/LF as one paragraph break, so navigation does too.

Same-position entries can be traversed and reversed without wrapping. Unsupported text or
format changes invalidate the retained stream and use effective-style navigation;
undo can restore native order. Browsing leaves document, source records, dirty
state, undo and print output unchanged. A trailing page marker can acquire an
extra editable paragraph during layout; when that changes the body projection,
the existing fallback applies rather than inventing source provenance.

After navigation to a retained style command, supported text insertion uses that
source boundary, including between same-position codes. Other editing drops
incompatible whole-body records. Expose Mode stays disabled until the remaining
token-aware transactions are complete.
Test: `rebuild/test/native-format-navigation.browser.mjs`.

## Bounded insertion before a retained style code

Find Next/Previous can select a retained style command as an insertion boundary.
A collapsed `insertText` of at most256 UTF-16 units is encoded atomically in the
already-active single-byte source font. It uses preceding formatting, preserves
all old token IDs/bytes and allocates fresh IDs for new bytes. Repeated printable
keys retain this boundary. Save/reopen, native export and undo/redo preserve the
resulting source stream and visible caret. After undo/redo, ambiguous style positions need code navigation again; unique
ordinary-text positions can resolve directly.

The entire input must decode back to the supplied Unicode in the active font.
Ambiguous encodings choose the lowest matching byte for new text; old aliases
remain unchanged. This does not implement TCC/Sambhota keyboard maps, font lifting
or stack construction. IME, locked keyboard, Typeover, selections, paste, control
characters, structural-code positions and unrepresentable input use the existing
editor. Stale or lossy projections cannot reuse the stream. Mouse/caret movement
clears affinity. Exposed-code deletion and selection remain unavailable.
Test: `rebuild/test/native-code-insertion.browser.mjs`.

## Bounded normal-mode deletion

At a retained style-code boundary, Backspace/Delete removes the adjacent whole
Unicode grapheme when it aligns with complete source glyph records. Persistent
formatting records are skipped and retained, including redundant commands and
commands inside the grapheme. Direct bytes and ST records can be removed;
surviving IDs, payloads, font switches and aliases stay intact. Repeated deletion
and supported insertion keep source affinity. Undo/redo restores source and caret.

This preserves the existing web editor's grapheme policy. The bounded native
instruction evidence below establishes byte/record skipping, not equivalence of
all native grapheme behavior. A multi-grapheme source glyph cannot be partially
removed through this transaction. Mid-grapheme caret positions, structural
boundaries, selections, word deletion, composing/locked/Typeover modes and stale
or lossy projections use the existing editor. Formatting codes themselves are
never deleted here. Expose Mode and original Windows verification remain open.
Test: `rebuild/test/native-code-deletion.browser.mjs`.

## Ordinary caret transactions

The source map includes boundaries before ordinary glyph records and an explicit
end-of-stream bookmark. A collapsed visible caret can use bounded insertion or
whole-grapheme deletion when exactly one source boundary matches its logical
paragraph/text offset. Pointer and keyboard movement re-resolve that boundary.
Forward deletion follows the surviving token when its original anchor is removed.
Repeated edits and Find Next/Previous share the map without restarting navigation
at the beginning of the document. Formatting commands clear whole-body provenance
before changing browser typing state, so pending bold/italic/underline choices
are respected even when the visible HTML has not changed. Undo restores the
prior compatible source snapshot.

No source order is guessed at a visible offset shared by multiple records.
Those positions need explicit Find Format Code affinity or use ordinary editing.
ST/structural targets, mid-glyph offsets, selections, unsupported input and
incompatible projections retain their existing fallback. EOF is eligible only
after a text-bearing record. Native keyboard maps, code selection/clipboard and
Expose Mode remain unavailable; Windows/runtime/print comparison remains open.
Test: `rebuild/test/native-caret.browser.mjs`.

## Bounded selected-text replacement

A selection can retain whole-body source records when both visible endpoints
identify unique ordinary source boundaries in the same logical paragraph and
align with grapheme boundaries. The interval may contain complete text bytes and
ST glyph records, but no formatting commands, tabs, shads, returns or page codes.
Typing replaces it atomically in the active single-byte font; Backspace/Delete
removes it. New records receive IDs beyond the original maximum. All surrounding
records retain their IDs, aliases and payloads. Reversed selections and selections
across automatic page splits use the same transaction and undo restores selection.

This deliberately excludes command-selection semantics. Ambiguous endpoints,
partial glyph/grapheme slices, multi-paragraph ranges, unsupported text, rich Paste,
IME, locked keyboard and Typeover use existing paths. Replacement input remains
bounded to256 UTF-16 units. The source map is revalidated against rendered text;
stale metadata never authorizes reuse. No Expose Mode or native runtime claim.
Test: `rebuild/test/native-range.browser.mjs`.

## Cut and plain-text paste

The editor serializes selected rich/plain clipboard data before an eligible Cut
uses the validated range transaction. The surviving whole-body stream is retained;
Copy leaves content/history unchanged. Western native runs use the same serializer,
and collapsed Copy/Cut does not replace clipboard data. Existing rich glyph packets
remain available; this does not introduce a native command-stream clipboard format.

A paste event carrying only plain text can use supported caret/range insertion.
HTML, internal rich packets and image files continue through their existing paths.
The Paste menu uses the same plain-text transaction and checks document identity
and body content after awaiting clipboard access; a replacement or edited document
is left untouched and asks the user to paste again. One-line/256UTF16/font and
source-boundary limits remain. Unsupported input is handled by the existing editor.

Browser event/menu tests do not establish cross-application OS clipboard behavior
or Windows equivalence. Command-aware clipboard, general rich native stream paste
and Expose Mode remain open. Test: `rebuild/test/native-clipboard.browser.mjs`.

## Evidence and limits

The original PechaMaker 2.9 guide, section 5.3.6, documents individual code stops,
Backspace/Delete on either side of the caret, and removal of codes inside a
selection. Deleting a persistent format command can change following text.
Expose Mode also changes the second status field to red. The guide describes no
Undo; the web app should retain its existing reversible editing transactions.

Targeted private analysis used executable SHA-256
`62c0f6c8bb885d29fa9391900a8e77b091372757f972fb8e46f2f301aca86560`.
Menu resource 103 identifies command 40041. Its handler at `42dc45` updates
the mode flag at `521ffc`; menu synchronization and status handling read the
same flag. Original binaries, extracted resources and the harness stay private.

A bounded Unicorn experiment executes the original deletion branches and their
memory-move helper. **506 checks pass**: 448 ordinary-byte/direction cases,
36 framed-width cases, 18 adjacent-record/order cases and four normal-mode
retention cases. It seeds internal branch entries, including the Backspace
dispatcher's `EDI=1`, uses preallocated buffers, and stops before layout/UI.
It does not execute Windows, keyboard dispatch, selection handling, clipboard,
rendering, document saving or boundary-error paths. These are instruction-level
findings, not original application runtime tests.

| Operation | Bounded finding | Web requirement |
| --- | --- | --- |
| Delete with Expose enabled (`41d3ba`) | A leading marker in 17–22 removes six bytes; other tested bytes remove one. The caret stays at the deletion point. | Delete one logical record, never one payload byte or an inferred style transition. |
| Backspace with Expose enabled (`41d843`) | A trailing marker in 17–22 removes six bytes and moves the caret back six; ordinary bytes remove one. | Address both sides of a code independently, including consecutive codes at one visible text offset. |
| Adjacent or repeated records | Removing either record retains the other in its original order. | Preserve identity, redundant commands and ordering through edits, copies and saves. |
| Normal-mode deletion | Tested persistent font records are skipped and retained while the adjacent character is deleted. A stack record is deleted as one unit. | Keep normal-mode and exposed-mode policies separate; test both against the same stream. |

The marker-range probes do **not** establish that 18, 21 or 22 are supported
commands. Nor do the branches validate framing before deleting. Import must
continue validating records; do not reproduce unchecked native memory behavior.
Image resource cleanup and malformed/truncated input remain separate questions.

## Selected deletion and clipboard findings

Further bounded analysis of the same executable distinguishes selection deletion
from the single-record Delete/Backspace branches above. **188 checks pass** across
80 scenario groups: 11 expected-result fixtures in both selection directions and
both Expose flag states, plus 36 command-pair fixtures compared across those four
variants. The latter establish direction/mode invariance, not independent
expected-output coverage. The experiment runs the original `412710` routine,
`412510`/`412280` cleanup and memory moves. Selection endpoints, font count and
an image-free document are seeded; the menu updater at `410a50` is stubbed.
No Windows clipboard, layout, rendering or input dispatch executes.

| Selection case | Observed instruction behavior | Implementation consequence |
| --- | --- | --- |
| Interior range containing text and persistent formatting | Removes text, ST and tab records; initially retains persistent commands, then runs cleanup. | A raw slice deletion would lose formatting affecting surviving text. |
| Interior cleanup | Scans the whole document for font, size, color and emphasis codes. Tested redundant font records can disappear outside the selected range; adjacent same-property commands can collapse to the last value. | Preserve surviving token IDs, but model cleanup as part of the same reversible transaction. Do not promise every unselected command survives. |
| Selection reaches EOF | Truncates the body at the lower endpoint, including selected formatting, and bypasses the interior style cleanup. | EOF needs its own branch; a universal “retain selected styles” rule is incorrect. |
| Reversed selection / Expose flag | Tested results and final caret match in both directions and flag states. | This routine alone does not establish exposed-selection UI semantics. Verify the actual Windows dispatch and endpoint affinity. |

For example, an interior selection containing `B, FN(same font), C` leaves the
surrounding text joined and removes the redundant font during cleanup. A selected
font change to a different font remains and affects the suffix. Selecting that
same change through EOF removes it. A separate fixture shows cleanup removing a
redundant font command before the selection and adjusting the caret accordingly.
These are synthetic fixtures, not captured user documents.

The Copy/Cut routine at `412c50` statically registers **Rich Text Format**, calls
the serializer at `406040`, and separately publishes `CF_TEXT`. Its Cut branch
calls selection deletion only after at least one publication succeeds. This is
not evidence of a private native-record clipboard format, nor a byte-identical
round trip through RTF. The serializer and Windows clipboard calls were not
executed in this experiment.

**22 additional bounded checks pass** for the original `CF_TEXT` conversion loop
after allocation and before publication. Tested persistent format records are
stripped; ST becomes its stored glyph byte, tabs become byte9, LF becomes CR/LF,
and the tested page byte is retained. The source buffer stays unchanged. This is
legacy byte text, not Unicode text suitable for a modern browser clipboard.
Hard-shad font resolution, image cleanup, malformed records, allocation failures
and inter-application paste remain unverified. Keep the web's Unicode and rich
HTML clipboard paths; do not substitute these legacy bytes for Unicode.

Command-containing web ranges still use the ordinary editor fallback. The current
text-only native range transaction also preserves surrounding records without
running this document-wide cleanup. Thus even a text-only deletion can differ
from the original when redundant commands exist elsewhere in the body. No Expose
editing, native cleanup transaction or Windows clipboard compatibility is enabled
by these findings. Next implement and test bounded selected deletion, including
existing text-only ranges, with cleanup and EOF handling; then investigate RTF
selection serialization and actual native clipboard round trips. Original runtime
verification remains open.

## Required representation and acceptance

Use an ordered logical stream with stable token identity and validated original
record payloads. Store caret/selection affinity between tokens as well as the
visible-text bookmark. Two font commands at one text offset are two positions,
even if their effective appearance is identical. ST remains a glyph-bearing
atom, distinct from a direct subfont glyph with the same Unicode text.

Derive rendering from that stream's active formatting state. Removing a font,
size or alignment command must recompute following content until superseded;
deleting a DOM wrapper alone cannot implement this. Existing HTML documents
need an explicitly canonical migration, without invented original provenance.
Unsupported records must remain visible as unsupported or block the operation.

Before enabling the menu, verify these workflows together:

- Import, save/reopen and export retain redundant commands, same-position order,
  source glyph identity and token boundaries, including empty paragraphs.
- Arrow and mouse movement reach individual codes; previous/next navigation
  agrees with those positions across pagination and Wrap to Window.
- Delete/Backspace and forward/backward selections remove exactly the intended
  tokens; replacement, Cut/Paste and IME use one reversible transaction.
- Removing persistent commands changes following text correctly; undo restores
  stream, caret, dirty state and rendering. Normal mode retains its own policy.
- Tibetan stacks, hard breaks/shads, images and annotations retain their
  structural meaning; exposed indicators never leak into print/PDF.
- Original Windows comparison records the OS/theme, DPI/display scale, fonts,
  viewport, zoom and printer settings. Static findings and web self-tests alone
  cannot close this gate.

Extend the bounded caret/range transactions to command-containing selections,
accounting for the selected-deletion cleanup and EOF distinction above. Preserve
the identity of surviving records and use reversible transactions. Do not enable
Expose Mode from the effective-style scan.
