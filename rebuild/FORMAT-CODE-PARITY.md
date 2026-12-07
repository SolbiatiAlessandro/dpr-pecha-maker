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

## Palette insertion before a retained stack record

Find Next/Previous Format Code supplies the exact ST token ID. Character Select
can insert before that whole record while preserving its bytes and ID. Existing
same-font, special-slot and general-font rules still apply, and repeated clicks,
keyboard opening, history and recovery retain source affinity. A visible caret
alone does not establish this boundary. Representable text input also supports
this explicit cursor (see below); selected replacement retains its previous
guards.

Ninety-six bounded original receiver executions cover current font0/6, four
existing ST fonts, neutral/custom record bytes, paragraph-start/interior and
same/special/general palette targets. Browser transactions match their complete
bytes, byte-offset caret and active font. Original caret state is seeded; memory
copying and repaint are substituted and delegated window processing is omitted.
This is not native navigation, font metrics or Windows runtime verification.
Test: `rebuild/test/stack-character-palette.browser.mjs`.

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

Selections with unique ordinary source endpoints across supported paragraphs can
retain their native stream when both endpoints align with whole graphemes. The
interval can contain text, whole ST glyphs, tabs, CR/LF returns and supported persistent commands.
Typing or plain-text Paste first computes selected deletion and its cleanup/EOF
policy, then encodes the replacement in the font active before the surviving
source boundary. Selected commands can continue to affect the suffix; replacement
text uses preceding formatting. There is one validation and one undo transaction.

All replacement text must round-trip in that already-active single-byte font and
fit within256 UTF-16 units. Fresh IDs exceed the original maximum, including when
cleanup removed the highest old ID. Surviving IDs and payloads remain unchanged.
If encoding or projection fails, no cleanup or partial insertion is committed.
Save/reopen, native export, reversed selections and automatic page splits use the
same validated source model.

Ambiguous endpoints, partial source glyphs/graphemes, multi-paragraph or hard
shad/page-break intervals, rich paste, unsupported input/modes and a source emptied
by the deletion use the existing editor. IME, locked keyboard and Typeover remain
separate. Browser formatting invalidates incompatible source metadata before
replacement. Empty-body native format initialization and pending-format synthesis
are not implemented by this transaction. Expose Mode and Windows parity remain open.
Tests: `rebuild/test/native-range.browser.mjs` and
`rebuild/test/selection-replacement.browser.mjs`.

## Cut and plain-text paste

The editor serializes selected rich/plain clipboard data before an eligible Cut
uses the validated selected-deletion transaction, including eligible command
intervals and style cleanup. The surviving whole-body stream is retained;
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
or Windows equivalence. General rich source-stream paste, native RTF clipboard
interoperability and Expose Mode remain open. Test: `rebuild/test/native-clipboard.browser.mjs`.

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

## Implemented selected deletion and cleanup

Eligible Delete, Backspace and Cut now use the selected-deletion policy for both
text-only intervals and intervals containing supported persistent style commands,
whole ST glyphs and tabs. The endpoints must still identify unique ordinary source
boundaries aligned with whole graphemes in their respective paragraphs. An interior
range removes its text/ST/tab/return records, retains persistent commands, then runs the
font/size/color/emphasis cleanup across the whole retained body. Removing redundant
commands before the selection moves the source caret with its surviving records.
Selections through EOF truncate the interval, including styles, without cleanup.

Surviving IDs and exact payloads remain unchanged. Cleanup compares all three
payload bytes, including padding, and follows the native distinction between
content and LF/page markers. Cut creates rich/plain clipboard data before this
mutation. Undo/redo restores the whole original/resulting stream and selection or
caret in one step. Typing immediately afterward uses the retained source boundary;
save/reopen and native export reuse the revalidated result.

The pure token model matches **1,263 new synthetic original-instruction cases**,
including byte output and final caret, using the same bounded private harness and
menu-updater stub described above. Public tests add14 hand-expected model fixtures
and14 browser scenarios for integration, source identity, undo, native exports,
Tibetan/ST/tab text, pagination, numbering, PDF and mobile display. This is still
not original Windows runtime verification.

The web retains its Unicode grapheme policy and does not infer ambiguous visible
endpoints. Hard shads/page breaks inside the selection,
partial glyph/grapheme slices, unsupported modes, empty resulting source streams
and incompatible projections use the existing editor. Eligible nonempty text
replacement and plain paste compose this deletion with insertion as described
above; rich paste and collapsed deletion keep their separate policies. Expose Mode, native keyboard
maps, RTF/OS clipboard round trips and original rendering/printing remain open.
Tests: `test/native-selection.test.mjs` and
`rebuild/test/selection-cleanup.browser.mjs`.

## Replacement input evidence and limits

Static inspection of `WM_CHAR` at `41d762` shows selection deletion at `41d770`
before the printable-input path calls formatting preparation at `41da13`.
Plain legacy clipboard input similarly calls deletion at `4133f9`, then preparation
at `4133fe`. The preparation routine `412890` can synthesize font/size/emphasis/color
records when its pending-state flag is set; an empty body has a separate initial
formatting path. Neither is equivalent to blindly concatenating visible text.

**160 new bounded cases pass** through the original selected `WM_CHAR` dispatch,
formatting preparation with the pending flag `525038=0`, then original insertion
routine `411cf0` with preencoded bytes and preallocated capacity. Forward/backward
ranges, interior/EOF deletion, persistent commands, stacks/tabs, and short/long
insertions match the composed web byte output and final caret. The menu updater
is stubbed as above. The keyboard converter, live Windows messages, OS clipboard,
allocation/error paths, pending-format synthesis and empty-body initialization are
not exercised. This evidence supports the bounded sequence, not all native typing
semantics or Unicode encoding choices.

Web tests cover its active-font encoding and atomic rejection, selection undo,
fresh IDs after cleanup, native round trips, subsequent typing, menu/event plain
paste, Tibetan combining text and cross-page PDF numbering. Cases requiring an
empty source after deletion fall back explicitly instead of claiming native format
initialization. Original Windows runtime comparison remains required.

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

Extend the bounded transactions to unsupported boundaries and pending/empty-body
format initialization; verify native RTF clipboard and exposed-selection affinity. Preserve
the identity of surviving records and use reversible transactions. Do not enable
Expose Mode from the effective-style scan.

## Web RTF clipboard input

The modern body editor now accepts supported text from an RTF-only paste event
(`text/rtf` or `application/rtf`). It reuses the file reader and rich selection
replacement; it does not feed RTF's plain alternative to native byte insertion.
Mapped legacy glyph runs retain their bounded source metadata, while whole-body
native record retention falls back after rich replacement. Reader warnings and
unsupported-picture rejection are visible. Browser event tests establish web
behavior only. Original serializer `406040`, OS clipboard format delivery, original
RTF round trips and Windows rendering remain unverified.

Supported PNG pictures in RTF paste events reuse file-reader geometry and receive
new web placement IDs. Asset sharing requires matching pixels and density;
combined image limits are checked before mutation. Unsupported/cropped pictures
reject the whole paste. The internal image packet retains its separate placement
reset policy. Web save/native PXP round trips and browser PDFs are tested; these
are not original serializer or OS clipboard verification.

## Paragraph-spanning selected edits

Selected native transactions now admit CR/LF/CRLF records between unique ordinary
source endpoints. Grapheme checks run independently in both endpoint paragraphs.
The same selected-deletion cleanup, retained-style and EOF-truncation policies
apply; no partial CRLF pair can be selected through the eligible visible endpoints.
Hard pages and hard shads remain excluded. This does not enable multiline input
or arbitrary format-code selection.

180 additional bounded original-instruction cases compare output bytes and caret
with the web deletion/cleanup plus insertion model across one or more returns,
commands, reversed selections and EOF. The two auxiliary selection globals are
seeded differently and swap with reversed byte endpoints. Original412710 removes
CR/LF like ordinary selected bytes;412510/412280 cleanup remains unchanged. The
fixture executes no Windows messages, rendering, OS clipboard or keyboard mapping;
UI updater410a50 is stubbed. No native runtime gate is closed.


## Empty-body input initialization

Bounded execution of the original 412890 routine establishes two empty-body
branches. With no pending formatting it writes FN(current font), then FS(current
size). With pending formatting it writes FN(pending font), FS(pending size), and
FC(pending color) only when the color value is nonzero; it also updates the current
font and size globals. Nonempty/no-pending preparation leaves the body unchanged.
The shared 411e10 inserter produces six-byte records. FN padding is 127/127; FS has
127 followed by the little-endian size word. Caret advances over each record.

75 seeded checks cover these branches, varied font/size/color, nonempty controls,
and whole-text forward/reverse WM_CHAR selection replacement across CR/LF/CRLF.
The fixture executes original insertion and memmove in preallocated storage; the
UI updater is stubbed. Current/pending state is supplied by the fixture, not
observed from Windows. Allocation failures, keyboard conversion, actual layout,
original clipboard and rendering are unverified. Private executable/disassembly
and harnesses are not distributed.

The web transaction implements only the no-pending case for an entirely unstyled
source whose implicit font is zero and size is 12pt. Whole-body supported typing
or plain Paste writes these explicit records with fresh IDs and then maps the new
text through that source font. Full deletion, any style/ST/tab record, nondefault
implicit size or pending browser formatting keeps fallback. An arbitrary native
selection's current/pending state cannot be inferred from rendered HTML, so the
other branches are documented evidence only. Original runtime gates remain open.


## RTF body-fragment output and web clipboard alternatives

49 bounded checks execute the original `406344..40676c` body-dispatch branches.
The fixture supplies a preallocated output buffer and substitutes the allocation
helper and CRT `sprintf`; this verifies branch choices/control arguments, not the
full original serializer. Observed output includes FN `\fN`, FS `\fs(2*N)`, indexed
FC `\cfN`, emphasis on/off, left/right/center alignment, tab, paragraph and page
controls. Ordinary high bytes remain legacy bytes; backslash/braces are escaped.
An ST temporarily selects its glyph font and restores the preceding font when
different. Original opcode53 emits `\qd`, whereas the web writer uses standard
`\qj`; runtime interpretation of the original output remains unverified.

Header/font/color-table construction, initial selection-state extraction, image
serialization, allocation/errors and OS publication are outside this fixture.
No original runtime gate closes. The private binary and extracted code stay out
of the repository.

Web Copy/Cut now adds the existing Unicode RTF writer's output for the logical body
selection. This retains supported visible formatting and selected PNG geometry;
it does not claim byte identity with the original legacy-font RTF. HTML/plain text
and applicable internal packets remain available. RTF omission/warnings are
reported; successful alternatives precede Cut deletion. Synthetic clipboard tests,
web RTF-only paste and independent macOS RTF text reading are separate evidence
from Windows clipboard delivery and rendering. Original annotation-field serialization and
rich Paste-menu reading remain open.


## Annotation and ornament field RTF output

The shared field clipboard handler now reuses the Unicode RTF writer for the
selected annotation/yi-go/fixed-phrase fragment. This is a web implementation of
rich selection transfer; it does not establish the original dialog-specific RTF
path. The prior49 original body-dispatch checks are reference evidence only and
were not repeated or extended for fields. Field Copy leaves drafts unchanged;
Cut retains local undo, and Apply/Cancel retain document transaction boundaries.
Internal glyph source packets remain separate from visible Unicode RTF output.

14 browser cases cover all27 annotation fields, yi-go and folio phrases, selected
formatting, RTF-only body paste, native exports, field MIME rejection, warning
isolation, undo, draft cancellation, mobile and PDF. Independent macOS text reading
checks Unicode escapes. No Windows runtime gate closes; actual OS format delivery and original field serialization remain open.


## RTF-only field input

The shared field handler now validates supported RTF-only text before inserting a
normalized fragment through the field's local browser transaction. HTML/internal
packets retain precedence. Unsupported pictures, invalid/unmapped content, empty
text and combined-field overflow do not change the selected draft. Annotation,
yi-go and fixed-folio normalizers keep their existing one-line and size policies;
mapped Tibetan source metadata can survive web/native saves.

19 browser cases cover all 27 note fields, three field categories, formatting,
legacy glyph aliases, both RTF MIME names, input validation, local/document undo,
Cancel/Apply, independent lower-note preservation in PDF and mobile. Prior guide
and reader/serializer research is reused; no new original instruction experiment
or Windows runtime verification is claimed. Browser RTF delivery, original field
import defaults and full original serializer behavior remain open.

## Whole-document selection and formatted replacement gate

The original Select All command selects the complete native byte interval,
including invisible leading/trailing formatting commands. Resource command40021
and Ctrl+A route to the same command handler. Bounded execution of its dispatch,
selection initializer and byte endpoints confirms start0, end equal to body
length and caret0. This also holds for empty bodies, CR/LF, ST, tabs and hard
page/shad fixture bytes, with either Expose or pending-format flags seeded.
The body remains unchanged. The menu updater is substituted and execution stops
before window invalidation/paint; this is not an original UI test.

76 private instruction checks cover48 endpoint/state combinations,10 image-free
whole-stream deletions and18 formatted-source replacements with seeded current
font/size. Whole-stream deletion removes the included formatting records. For
the same formatted source, different seeded current font/size values produce
different fresh FN/FS prefixes on replacement. The experiment does **not**
establish which values the real application sets during repaint after Select
All. It cannot justify copying the first visible run's style, the last run's
style or a default font into a generalized replacement transaction.

The modern Select All command selects all logical body paragraphs across pages.
When a formatted body's endpoints are ambiguous or its empty-body initializer
state is unsupported, replacement uses existing visual editing and drops stale
whole-body provenance. Undo restores the original source snapshot. Ten browser
cases cover menu/Ctrl+A, nonmutating rich Copy, typing/plain Paste/Cut/Backspace,
leading/trailing empty paragraphs, web/native save/reopen, undo/redo, pagination, numbering,
PDF and mobile. These tests verify the current fallback, not native style parity.
See `rebuild/test/select-all-native.browser.mjs`.

Before retaining source records for general Select All replacement, track the
explicit whole-stream selection separately from a visually identical mouse
range; establish current/pending formatting after selection and paint; and test
replacement, delete-then-type, clipboard and undo through that state. Capture
Windows results with leading/trailing/redundant FN/FS/emphasis commands and
multiple fonts, both selection entry points and previous caret positions. Native
runtime rendering, initialization and Expose acceptance gates remain open.

The single-page browser Paste fallback now checkpoints application history before
`insertHTML`, which can emit `input` without `beforeinput`. Plain and HTML paste
therefore have their own undo step, including after earlier typing. This corrects
a web history defect; it does not broaden native formatting-state retention.

## Rich Edit → Paste

Edit → Paste now reads one supported clipboard item using the browser's
[Clipboard.read API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/read).
It chooses HTML, then either RTF MIME type, then plain text. RTF bytes remain
byte-valued until the existing reader applies code pages and legacy Tibetan font
maps; UTF-8 decoding must not replace those bytes first. The shared editor paste
path retains its sanitization, native plain-text transactions, RTF validation,
PNG-in-RTF geometry and application undo. Clipboard events still use that path;
no synthetic paste event or extra permission attempt is dispatched by the menu.

A browser without `read` retains the `readText` fallback. Empty, denied, unreadable,
unsupported or multiple-item reads do not replace the selection. Raw image-only
clipboards retain keyboard-paste guidance; supported RTF picture import remains
available. A 24 MB bound applies before processing. There is no silent plain-text
fallback after invalid RTF or a denied rich read.

Reads are asynchronous. Replaced/edited documents, changed settings, open dialogs,
active toolbar fields and composition cancel a pending insertion. A later Paste
request supersedes an older one. A valid completion restores the original logical
selection before applying one transaction.

22 browser cases cover format priority, HTML sanitization, both RTF MIME types,
Unicode and literal legacy bytes, supported/rejected pictures, native plain-text
retention, undo/redo, readText fallback, failed/empty/oversized reads, stale and
out-of-order completion, Tibetan pagination/PDF and mobile. The tests substitute
ClipboardItem API results and do not inspect or overwrite the user's OS clipboard.
Browser permission prompts, format exposure across browsers and original Windows
clipboard behavior remain unverified. Existing original RTF/CF_TEXT research is
reused; this integration adds no original binary or runtime verification.
Test: `rebuild/test/menu-paste.browser.mjs`.

## PNG Paste-menu insertion

A single clipboard item with PNG data and no preferred text representation now
opens In-line Image Adjustments from Edit → Paste. HTML/RTF/plain text keep their
existing priority. PNG decoding, the 9 MB/16-million-pixel limits, density metadata,
size warnings and placement controls reuse the image-file/keyboard-paste path.
Cancel leaves the selection and document intact. Apply/OK inserts at the original
logical selection, with scale, spacing, baseline and Ignore DPI settings. Repeated
unchanged Apply/OK no longer creates an empty application undo step; changed
adjustments remain separate transactions.

The menu's request/document/settings/dialog/toolbar/composition guards now extend
through image decoding. An older read or decode cannot replace a newer dialog.
Supported text and picture-in-RTF behavior is unchanged. Non-PNG image MIME types
and multiple clipboard items retain keyboard guidance.

22 browser cases cover previews/cancellation, backward and cross-page selection,
Apply/OK history, scale/DPI/baseline/spacing, repeated-pixel sharing, web/PXC/PXP
round trips, corrupt/oversized images, size warnings, async read/getType/decode
changes, superseded requests, text priority, Tibetan pagination/PDF and mobile.
The clipboard API is mocked; actual OS format delivery remains unverified. This
integration reuses existing image reference evidence and does not close any
original Windows runtime gate.
Test: `rebuild/test/menu-image-paste.browser.mjs`.

## Original RTF output and distributed-alignment fallback

37 further bounded checks execute the original image-free serializer from entry
through return, including its color collection and floating-point tab conversion.
Synthetic font records and initial font/size/color/LOGFONT values are supplied;
allocation, free and CRT formatting are substituted. Checks cover header/font-table
construction, initial formatting, zero-size omission, the weight threshold,
unique ordered colors, tabs, paragraph/page controls and all four alignment codes.
These are CPU experiments, not Windows clipboard or application verification.
Actual selection-state extraction, images, allocation failures and OS publication
remain outside these checks.

The original AF code emits `\qd`. Microsoft's RTF specification defines this as
distributed alignment, distinct from ordinary `\qj` justification.
See the [RTF specification, paragraph alignment](https://latex2rtf.sourceforge.net/RTF-Spec-1.7.pdf#page=48).
The reader previously ignored `\qd`, which could retain preceding center or right
alignment. It now imports it as ordinary justification and explicitly warns that
last-line spacing may differ. This is a limited fallback, not full distributed
layout support. Web saves and native exports retain the fallback; RTF output uses
`\qj`. Exact distributed spacing and original runtime comparison remain open.

The fallback respects group scope, paragraph reset, later alignment commands,
hidden text and ignored destinations. Visible text following a hidden `\qd`
still reports the approximation. File import and both RTF clipboard MIME types
share the reader. Ten browser cases cover these behaviors, menu paste, one-step
undo/redo, web/native/RTF round trips, Tibetan pagination/PDF and mobile.
Tests: `test/rtf-distributed.test.js`, `rebuild/test/rtf-distributed.browser.mjs`.

## Original RTF image serialization

34 bounded original-code checks extend the serializer fixture through its image
getter and PNG hex loop. Synthetic asset and placement tables establish that a
16-bit placement index selects an asset, and the stored bytes are emitted as an
uppercase PNG picture group. Repeated references emit repeated groups. The path
does not add picture goals, scale, baseline, side spacing, Tibetan adjustment or
Ignore DPI controls; varying those placement fields leaves the output unchanged.
The PNG's own density bytes remain intact. This is original-code evidence with
substituted allocation/formatting and seeded tables, not a Windows export capture.

The getter returns null without setting its output length for disabled images or
an out-of-range placement. The full serializer was deliberately not run on that
inconsistent state; no malformed-document error behavior is claimed. Stored image
bytes are not revalidated by this bounded export path. The web importer still
validates PNGs and rejects corrupt file imports before replacing the document.

31 generated serializer outputs pass reader checks, including invalid-payload
reporting. Twelve browser acceptance cases cover the corresponding synthetic
PNG-only RTF form: per-axis density, absent/unitless density, repeated assets,
surrounding styles, web/native/RTF round trips, image adjustment and undo, both
event and menu paste, invalid-data rejection, Tibetan pagination/PDF and mobile.
No parser change was required for this subset. Physical size without density uses
the existing web 96 DPI default; the original receiver's default is unverified.

The web exporter intentionally retains its existing explicit physical size and
baseline output. Source placement settings omitted by an original RTF export
cannot be recovered; users should keep the native/full web document. Original
runtime screenshots, OS clipboard publication and exact image rendering remain
open. Test: `rebuild/test/native-rtf-images.browser.mjs`.

## Copy-start formatting scan

48 bounded original-code checks execute the copy path's earlier-endpoint choice
and its font-format scanner. Forward and backward selection use the same earlier
byte endpoint and corresponding line. The scanner starts with a cached style and
walks records before that endpoint, updating font/charset, size, color and
emphasis. A command at the endpoint has not yet taken effect in this initial
state; when included in the selected stream, serialization handles the command
itself. Stack/image/structural records do not change this persistent format state.

The fixture seeds line/style/font caches and substitutes an identity MulDiv at
72 DPI. Cache creation, other DPI rounding, GDI rendering and the later typing
state remain outside the experiment. Copy's serializer initialization must not
be mistaken for the current/pending format used by whole-selection replacement.
No broader native replacement path is enabled by this evidence.

Fourteen browser cases verify effective copied typography at native format
boundaries in both directions, adjacent on/off commands, paragraph spans, Cut
Undo with complete source restoration, and Tibetan cross-page RTF-only copy/paste
with print/PDF. No editor change was required for this subset. Actual Windows
clipboard publication and post-selection typing behavior remain unverified.
Test: `rebuild/test/selection-format-copy.browser.mjs`.

## Caret refresh and pending typing format

**Reference terminology correction (2026-12-05):** the original global used as
the "pending-state flag" in earlier seeded experiments is the persistent
Normal/Locked Keyboard mode. The preset it selects is the Locked Keyboard font.
The web editor's temporary collapsed formatting choice is a separate mechanism.
See the bounded mode check at the end of this document; neither concept proves
the original ordinary Font dialog's complete post-Apply typing lifecycle.

61 bounded original-code checks cover a separate caret font/size refresh and
its paint-call slice. The routine loads the cached font and point size, then
processes FN/FS records strictly before the caret byte. Other format commands
do not change these two outputs. Locked Keyboard preset bytes and its mode
flag remain unchanged in the experiment (terminology corrected below). Select
All followed by this refresh uses the initial cached style at byte zero, even
with leading FN/FS commands.
Line/style caches are synthetic and MulDiv is an identity at 72 DPI; the complete
paint path, cache construction and subsequent typing remain unverified.

The web editor now keeps a collapsed font/size/emphasis choice outside document
HTML until input. Previously a size or family choice inserted a persistent
zero-width character. Choosing a format now leaves saved text and native source
unchanged, and the next insertion creates the document undo step. Movement or a
document change discards the choice. Typing, plain paste, composition, Typeover,
line breaks and Hard Shad use the pending style; delayed menu paste detects a
new formatting choice. Intentional source zero-width characters are preserved.
This fixes a reproduced web defect, not an assertion of exact native pending
format equivalence. Test: `rebuild/test/pending-format.browser.mjs`.

## Initial layout style cache: bounded reference

37 additional original-code checks execute the initial layout-cache prefix,
followed by the existing caret refresh, and a separate later-cache write slice.
When rebuilding from byte zero, the prefix clears its first style record and
sets line 1, normal weight, no emphasis, black, font-table slot 5 and an 11pt
height converted through the device DPI. A leading FN/FS record has not yet been
consumed at byte zero. Checks use 72, 96, 120, 144 and 192 DPI with a substituted
signed, rounded MulDiv. A nonzero line offset resumes the existing cache;
the separately executed later-cache write copies the supplied font, height,
weight, emphasis and color into its new record.

This corrects a possible interpretation of the earlier seeded scanner tests:
their font-zero/18pt or other supplied caches were inputs, not discovered native
initial defaults. Font-table slot 5 is an index, not an established font name.
The initial prefix stops before GDI font creation. Font-table population,
allocation, complete line breaking, subsequent glyph consumption, pending-state
transitions and Windows runtime behavior remain unverified. The later write
slice does not establish when a cache boundary is selected.

The web importer has a distinct source contract: implicit font zero and the
receiving document size. Its whole unstyled replacement optimization remains
limited to a 12pt source and writes explicit FN0/FS12. The cache finding does
not justify substituting FN5/FS11 into arbitrary imported files. Three browser
acceptance cases verify that unstored 11pt/18pt imports omit byte provenance,
export explicit sizes, and retain visible size through replacement and Undo,
plus preservation and native export of an explicit slot-five,
11pt source. Unsupported whole replacement drops byte provenance and retains
editable web content. These checks do not establish original typing parity.
Test: `rebuild/test/empty-replacement.browser.mjs` (16 cases total).

## Nonempty Locked Keyboard preparation and web pending-format insertion

36 bounded original-code checks execute the nonempty insertion-preparation
routine and two byte insertions with synthetic current/cache state and Locked
Keyboard enabled. Earlier notes called this flag "pending formatting"; the
keyboard-mode trace below corrects that interpretation.
A changed font, size, bold/italic/underline/strike or color emits a new-state
command followed by a restoring command; the caret moves between them. Multiple
changes nest in that order, with restoring commands in reverse order. Turning
existing effects off restores the prior suffix effects. Preparing a second
insertion at the resulting caret adds no duplicate commands in these cases.
This covers seeded state, original scanner and byte movement at 72 DPI; it does
not establish toolbar/Font-dialog state capture, the full keyboard path, GDI,
allocation failures or original Windows runtime behavior.

The rebuild now retains native body records for same-font pending size,
emphasis and color followed by supported text input or plain Paste. It writes
the paired commands, assigns fresh IDs and leaves original records untouched.
Repeated typing stays before the restoring commands. A single insertion has a
single document Undo step. Western sizes must be whole native points; mapped
Tibetan fonts require an explicit existing size and an exactly representable
native size (the existing 0.75 display conversion still applies).

Unresolved font switches, implicit legacy sizes, unsupported CSS/characters, composition,
Typeover, selected replacement and unresolved caret boundaries keep their
existing fallback. Native format navigation can supply an explicit token
boundary. General empty-body/pending initialization is still not implemented.
Tests: `rebuild/test/native-pending.browser.mjs`; the existing native-caret
regression now requires source retention for supported emphasis changes.

A separate static startup trace shows a branch reserving five font records,
then registering a face/charset from a LOGFONT buffer at the next index. The
Tibetan-group branch also builds five entries before that registration. The
face buffer's population and later loaded-font remapping remain unverified;
slot 5 must not be treated as a universal font name. This trace does not justify
changing imported-file defaults or enabling font-switch synthesis.

## Pending switches to an existing font

30 new bounded original-code checks execute font lookup and its ASCII
case-insensitive comparator using synthetic tables and the basic locale path.
Lookup compares charset and face name, returns the first matching record, and
returns the record count when absent. The experiment does not execute font
registration/allocation, installed-font discovery or Windows rendering. The
previous 36 preparation checks establish paired FN commands in seeded Locked
Keyboard mode; those results are reused rather than rerun as new evidence.

The web family picker does not expose charset. It now retains native source for
a switch to exactly one existing nonlegacy charset-zero face, matched without
ASCII case distinctions. Duplicate faces remain ambiguous even if their stored
charsets match. New characters are encoded in the target record, and FN plus any
size/effect changes are bracketed with restoring commands. Font-table identity,
original aliases/IDs, suffix appearance, repeated input and Undo are preserved.
Switching from an explicitly sized mapped Tibetan font to a supported Western
font preserves the visible point size by converting each side separately.

No font record is created. Absent supported faces, nonzero target charsets,
legacy targets, implicit legacy sizes and unrepresentable input keep the
ordinary web fallback. Font availability, substitution and the original
Font-dialog/toolbar pending-state capture remain unverified. Same-family edits
continue to use the already-known current record. Tests:
`rebuild/test/pending-font-switch.browser.mjs` (18 browser cases), including
source index zero, target slot five, CP1252 input, both Paste paths, native
round trips and a mixed Tibetan/Western PDF.

### Selected size commands (2026-12-04)

Forty bounded checks executed the original selected-size branch, end-size
scanner, command insertion and selected-opcode removal. With synthetic line and
style caches, a 72-DPI identity MulDiv and substituted memmove, the code inserts
FS at the earlier endpoint, restores the size active strictly before the later
endpoint (including EOF), and removes only interior FS records. Other commands
and forward/backward endpoint order survive. These are seeded CPU checks, not
Windows Font-dialog or rendering verification.

Size-only toolbar and Font-dialog edits now retain native source for unique
whole-glyph/grapheme endpoints in one logical paragraph and one persistent font.
Interior size commands are replaced; unrelated bytes, aliases, IDs and font
records survive. New command IDs exceed the original maximum. Selection direction,
Undo/Redo, web save and PXC/PXP round trips are covered. Explicit mapped Tibetan
sizes convert between stored native points and displayed points; a paragraph may
span multiple visual pages.

Ambiguous endpoints, implicit legacy sizes, partial graphemes, stacked/structural
records, multiple font records in the range, cross-paragraph ranges, fractional
native sizes and combined formatting properties retain the existing web fallback.
Subsequent formatting can now reuse explicit endpoints from a preceding valid
transaction, as described below. Fresh ambiguous selections remain guarded.
Runtime screenshot comparison, cache/default
font semantics and the full Font-dialog state machine remain OPEN.
Test: `rebuild/test/selection-size.browser.mjs`.

### Selected color commands (2026-12-04)

Forty-eight seeded original-code checks cover the Font dialog's selected-endpoint
format scan and its selected-color branch, command insertion and opcode removal.
A changed color is inserted at the start, the end color is restored (also at
EOF), and only interior FC commands are removed. If the requested color equals
the scanned end color, this original branch does nothing, even when the interior
contains other colors. Synthetic caches, a 72-DPI identity MulDiv and substituted
memmove were used; ChooseFont, cache construction, GDI and Windows runtime were
not executed.

Color-only Font-dialog edits now retain native source at unambiguous complete
glyph/grapheme endpoints in one paragraph, including across visual pages. Other
format commands, aliases, IDs and font records survive. Persistent font switches
and implicit Tibetan sizes are eligible because RGB does not require a font-size
conversion. New command IDs exceed the original maximum. Unsupported CSS colors,
ambiguous endpoints, partial graphemes, stacked/structural records, cross-paragraph
ranges retain the visual editor fallback. Supported combined properties are
covered below.

Matching the end color with differing selected glyphs retains that fallback:
the existing web action normalizes the selected text to the chosen color. That
behavior differs from the original branch's no-op and remains an explicit parity
gap. Uniform matching selections preserve source as described below. No original runtime
verification gate is closed. Fourteen browser cases cover color channels,
selection direction, Apply/Cancel, Undo/Redo, native round trips, fallback,
Tibetan print/PDF and mobile: `rebuild/test/selection-color.browser.mjs`.

### Selected emphasis commands (2026-12-04)

Sixty-four seeded checks execute the original selected-endpoint format scan and
bold/italic/underline/strikeout branches. Changed effects are inserted in that
order, restored in reverse order at the end (including EOF), and only their
interior commands are removed. Unchanged effects are left alone. The scan uses
synthetic caches; ChooseFont result fields are supplied directly, with a 72-DPI
identity MulDiv and substituted memmove. No ChooseFont, GDI or original Windows
runtime verification is implied.

Eligible toolbar bold/italic/underline toggles and single-property Font-dialog
weight/style/decoration changes now retain native source. The decoration field
may change underline and strikeout together. The toolbar's underline toggle
changes only underline, preserving mixed strikeout. Unrelated font/size/color
records, aliases, IDs and source tables survive. New IDs exceed the original
maximum; selection direction, one-step Undo/Redo and native round trips are
preserved. The range must have unique whole-glyph/grapheme endpoints in one
paragraph; visual page boundaries and persistent font changes are supported.

If a requested effect already equals the end state but differs inside the
selection, the visual normalization fallback remains: the original branch leaves
that effect untouched. Unchanged uniform requested effects may pass through when
another requested effect changes. Ambiguous/partial/structural/cross-paragraph
ranges, invalid effects and unrelated combined Font-dialog properties retain
fallback. Full dialog-state semantics, native toolbar dispatch and runtime parity
remain OPEN. Test: `rebuild/test/selection-emphasis.browser.mjs` (17 cases).

### Combined Font-dialog emphasis (2026-12-04)

The Font dialog now passes supported weight, italic and decoration fields to one
native selected-effects transaction, rather than limiting preservation to a
single field. Bold/italic/underline/strikeout combinations, removals and opposite
on/off changes preserve command order, suffix restoration and one Undo step.
An unchanged uniform requested effect can coexist with other changed effects.
The existing 64 seeded original effect-branch checks support this composition;
no additional binary experiment or Windows runtime verification is claimed.

Every requested property is checked before mutation. A family or unsupported
field causes the entire action to use the visual editor fallback. Size and color
can now compose with effects as described below.
The existing ambiguous/structural/grapheme and mixed same-end-state guards also
apply to the entire combination. Seventeen new browser cases exercise the dialog
controls, Apply/Cancel, unchanged repeated Apply, selection direction, mixed
formats, exports, Tibetan pagination/PDF and mobile:
`rebuild/test/compound-emphasis.browser.mjs`.

### Combined size, effects and color (2026-12-04)

Forty-eight new seeded original-code checks execute the selected-size branch
through effects and color. Size is inserted first, changed effects follow in
bold/italic/underline/strike order, and changed color follows last. Restorers are
inserted in the reverse order, including at EOF. Each component removes only its
own selected commands. Synthetic caches and ChooseFont result fields, a 72-DPI
identity MulDiv and substituted memmove were used. Full dialog/Windows runtime
verification is still OPEN.

Supported Font-dialog size, effect and color combinations now preserve native
records atomically. Each existing component validates against the same original
source; the combined edit preserves surviving original records and allocates all
new command IDs together, with an aggregate overflow check. The final projection
must validate before the editor commits one Undo step. This extends the earlier
single-size/color and combined-emphasis limits above.

All existing component guards apply. A changed family, unsupported value,
ambiguous/partial/structural/cross-paragraph range, mixed font range with a size
change, implicit legacy size, or mixed same-end color/effects keeps the whole
action on visual fallback. Color+effects can still
span persistent font changes. No partial native change is committed. Tests:
`rebuild/test/compound-format.browser.mjs` (17 cases); earlier size/color/effect
suites now expect preservation for the newly supported combinations. Original
runtime and same-end normalization differences remain unverified/open.


### Uniform unchanged format components (2026-12-04)

Choosing a color or effect group already used by every selected glyph now
returns the unchanged native source. This allows unchanged groups to compose
with changed size, effects or color without losing source records. No redundant
commands or IDs are allocated for an unchanged group, even at the ID limit.
Existing redundant commands and persistent font switches remain intact. A
transient command that has no intervening glyph does not make the text mixed.

The existing 48 color, 64 effect and 48 compound seeded original checks support
the no-op branches; they were not rerun or counted as new evidence. Mixed
selections where the requested state matches the end but differs on an earlier
glyph still use whole-action visual fallback. Original Windows runtime remains
OPEN. Size handling is unchanged. The dialog history safeguard below now
avoids an Undo checkpoint for a verified unchanged native result; repeated Apply
with no pending dialog changes also adds none.

Fifteen cases in `rebuild/test/unchanged-components.browser.mjs` cover uniform
no-ops, composition, redundant commands, mixed guards, ID exhaustion, font
switches, direction, Apply/Cancel/Undo, native exports, Tibetan pagination/PDF
and mobile. The compound-format regression now expects source preservation
for size plus an entirely unchanged effect group.


### Font-dialog no-op history (2026-12-04)

A verified unchanged native format result now leaves saved/dirty state, Undo
and Redo untouched. The Font dialog supplies a deferred checkpoint callback;
the editor calls it only before applying a changed native result or the complete
visual fallback. A no-op is identified by equality of both validated projected
HTML and the complete native source, not merely the selected CSS values.
Selection restoration still occurs. Pending collapsed-caret choices retain
their existing behavior and create history when text is inserted.

This is a web history safeguard, supported by the previously established native
body no-op branches; original Windows Undo/dirty behavior is not established.
No native runtime gate is closed. The change does not generalize no-op detection
to source-less HTML, ambiguous ranges, family changes or same-size native
transactions. Toolbar checkpoint ownership is unchanged. Tests in
`rebuild/test/format-noop-history.browser.mjs` cover clean/dirty state, Redo
preservation, prior Undo, real native changes, visual fallback, pending typing,
Tibetan pagination, native round trips and print/mobile output.


### Repeated selection formatting (2026-12-04)

Twenty-four seeded original-code sequences execute three selected-format
transactions each, reusing the returned byte endpoints. The selected BCD bytes
remain between the new prefix and restoring commands; older brackets remain
outside the selection. Both directions and size/effect/color changes were
checked. These 72 transactions reuse the previously bounded branches and
synthetic cache/ChooseFont setup with 72-DPI substitutes. They establish endpoint
reuse inside the original formatting routine, not the Windows UI selection
lifecycle, pointer behavior, Undo or visual output.

After a successful native selection format, the web editor now remembers the
first selected source token and the first restoring token (or the prior end
boundary for a no-op). A following format validates the entire source signature
and both logical endpoint positions before using those explicit IDs. Single
size/color/effects and combined formatting return the same endpoint contract;
toolbar emphasis and Font-dialog actions share it. Each real action remains its
own Undo step, and eligible uniform no-ops preserve saved state/history.

Hints are temporary editor state. They are discarded on root pointer input,
beforeinput/composition, non-modifier keys other than the supported formatting
shortcuts below, a changed logical selection,
source changes or document replacement. Save/reopen and Undo/Redo retain source
bytes but do not serialize or revive these hints. Fresh ambiguous boundaries,
including a new selection at the beginning of formatting commands, keep the
existing fallback. The deletion-only extension below can consume known endpoints;
text insertion inference is unchanged. No general command affinity is guessed.
All previous format-value/range guards still apply.

Fifteen cases in `rebuild/test/format-selection-affinity.browser.mjs` cover
repeated source bytes, bracket restoration, direction, Apply/Cancel, toolbar
combinations, no-op history, invalidation, stale hints, EOF, native exports,
Tibetan pagination/PDF and mobile. Original Windows runtime remains OPEN.


### Formatting shortcut endpoint retention (2026-12-04)

The original guide and decoded resources identify Ctrl+T as Font; the existing
web app routes Control/Meta+B and U to bold/underline and Control/Meta+T to
Font. Those commands now retain known formatting selection endpoints until
their own transaction validates them. Previously the root keydown listener
cleared the hints before the application command ran, causing a repeated
keyboard format to lose native source. This changes invalidation only; existing
shortcut routing and modifier behavior remain unchanged.

Composing events, keyCode229 and unrelated keys still discard hints. T with Alt
remains unhandled by the application, while the existing B/U routes accept Alt
and Shift. Input/dialog guards, ordinary movement, document/signature checks
and fresh ambiguous fallback remain in place. The prior 24 original repeated
sequences support the underlying transactions; they were not rerun or counted
as new evidence. Original B/U accelerator behavior and Windows/OS key delivery
are not established by this fix.

Fourteen cases in `rebuild/test/format-shortcuts.browser.mjs` cover repeated
Control+B/U keyboard input, synthetic Control/Meta+T and Meta/modifier dispatch,
composition guards, movement invalidation, Cancel/no-op history, direction,
native exports and Tibetan print/mobile. Browser-reserved shortcuts are tested
through page dispatch where necessary, not claimed as OS interception.


### Deleting a previously formatted selection (2026-12-04)

Thirty new seeded sequences run original selection formatting followed by original
selected deletion and cleanup: 24 use two formatting transactions, and six check
one-format interior/EOF/Tibetan-byte ranges in both directions. Returned format
endpoints remain usable for deletion. Cleanup can leave FC black, FB off and FS
restorers even after their selected glyphs disappear; it is not a general minimal
command normalizer. Visible EOF with restoring commands is still an interior
source boundary, so it uses cleanup rather than raw EOF truncation.

These checks use synthetic caches and ChooseFont fields, 72-DPI substitutions,
actual deletion memmove and a stubbed non-body UI updater. They do not establish
Windows keyboard/Cut dispatch or rendering. The larger Tibetan fixture needed
a higher bounded instruction cap. Synthetic ASCII input/output fixtures for24
sequences are public test data, with no binary code or private document content.

Backspace/Delete and Cut now consume a preceding formatting transaction's known
endpoints when source signature, logical positions and grapheme/range guards
match. Plain deletion keys and Control/Meta+X retain hints until the eligible
handler runs. Its existing deletion/cleanup/projected-caret transaction commits
once, then clears the formatting hint. Clipboard serialization still precedes
Cut. Subsequent collapsed editing uses the existing source-caret transaction.

Nonempty typing or paste replacement does not use these hints. Fresh ambiguous
selections, invalid/stale hints, pointer/reopen changes, composition, Locked
Keyboard and Typeover keep existing fallback rules. No new generic affinity
inference is introduced. Fifteen browser cases include24 byte/caret fixture
comparisons, both deletion keys/directions, Cut/menu/key dispatch, Undo/Redo,
negative guards, EOF, native exports, Tibetan pagination/PDF and mobile:
`rebuild/test/formatted-selection-delete.browser.mjs`. Windows runtime stays OPEN.


### Formatted replacement state and plain paste (2026-12-05)

Thirty-six new bounded original-code checks combine 12 selected-format
transactions with selection deletion dispatch, cleanup, insertion preparation and
byte insertion. Each formatted body and pair of endpoints is reused with three
explicitly seeded states: Normal Keyboard, Locked Keyboard with the base current
size, and Locked Keyboard with the selected current size. These mode names
correct the earlier "pending disabled/enabled" interpretation. Interior/visible-EOF,
forward/backward, size-only, emphasis/color and compound cases are covered.
Insertion preparation produces different bytes for the same source and endpoints;
current size also changes preparation when the chosen size differs. Endpoints
alone therefore do not establish native replacement semantics across these modes.
This does not demonstrate an ambiguous transient pending flag after an ordinary
Font-dialog change: the experiment changed the keyboard mode explicitly.

The checks use synthetic caches, ChooseFont result fields, 72-DPI substitutions,
a stubbed menu updater, a disabled repaint flag and direct final byte insertion.
They deliberately do not infer actual post-dialog current-font state or run
the complete keyboard mapping and Windows UI. At the time, native nonempty
replacement rejected all ambiguous formatted endpoints. The later Normal-mode
ASCII continuation below enables a bounded subset with validated endpoints.

Browser checks exposed a separate web defect: single-line plain paste used a new
paragraph and reset the receiving selection's font size, emphasis and color to
document defaults. That fallback now uses browser text insertion, like typing.
Native record edits, pending-format insertion, cross-page edits, multiline paste
and HTML/RTF input retain their existing routes. Menu ClipboardItem/readText and
event paste share the fix. One Undo restores the formatted selection and source;
Redo restores the inserted result. The visual fallback still drops native-body
provenance, and native exports reconstruct the edited visible content.

`rebuild/test/formatted-replacement-reference.browser.mjs` covers 17 cases:
forward/backward typing and plain paste for three formatting combinations,
menu read/readText, literal Unicode/markup, the native endpoint guard, and
Tibetan pagination, exports and PDF. These are web behavior checks, not original
Windows typing/paste equivalence. All original runtime gates remain OPEN.


### Style at the start of a replacement selection (2026-12-05)

The web fallback for cross-page replacement and selected native glyphs previously
looked up the preceding run when the selection started exactly at a formatting
boundary. A newly formatted 24-point bold italic red selection could therefore
be replaced with 18-point normal black text. Single-host browser typing used the
selected style, making the result depend on pagination and source wrappers.

The logical replacement now reads the first selected text run's style. Only
nonempty replacement of a noncollapsed range opts into the following text run;
collapsed input, empty deletion and paragraph-end selections keep their previous
caret-side behavior. Soft-break ordinals remain authoritative: before a BR the
ordinary boundary is retained, while after it the selected following run can
supply the style. Explicit pending/Locked Keyboard styles still override inherited
formats. New text does not acquire a replaced run's native glyph identity.

Eighteen cases in `rebuild/test/selection-insertion-style.browser.mjs` cover
single-page/cross-page typing and plain paste in both directions, composition
commit/cancel, eight logical style-boundary cases, Undo/Redo, surviving styles,
native exports and Tibetan print. The 180-glyph fixture replaces60 selected glyphs
with40, preserving160 glyphs and END; the formatted replacement produces four
sheets numbered41–44 in the recorded environment. Browser-generated composition
checks use CDP; they do not establish OS IME or Windows behavior.

This is a reproduced web consistency repair, not a new original runtime claim.
The prior36 seeded native state checks remain relevant: explicit source endpoints
alone cannot determine original current/pending preparation. Native nonempty
replacement at ambiguous formatted boundaries remains guarded. Full Windows
state, typography, pagination and print verification remain OPEN.


### Multiline plain paste within a paragraph (2026-12-05)

On a single visual page, plain text containing newlines previously became fresh
unstyled paragraphs. Pasting over 32-point bold italic blue text therefore reset
the inserted lines to the document's12-point normal black defaults. The same
paragraph had a different result when it spanned multiple pages.

After native, pending-format and cross-page handling, multiline plain paste within
one logical source paragraph now uses the existing logical replacement routine.
It inherits the receiving run's style, normalizes LF/CRLF/CR to paragraph breaks,
keeps blank/trailing lines and leaves the caret before the surviving suffix.
Clipboard events and menu ClipboardItem/readText routes share this path. One Undo
restores the original document and selection; Redo restores the pasted result.
Single-line browser insertion, rich paste, files and selections across distinct
source paragraphs keep their existing routes. Different source-paragraph edge
styles need separate verification before expanding this new path.

Fourteen cases in `rebuild/test/multiline-paste-style.browser.mjs` cover line-ending
variants and direction, menu routes, blank/trailing/newline-only input, collapsed
carets, literal Unicode/markup, both surrounding soft breaks, history, PXC/PXP
paragraphs and Tibetan print. The two-line Tibetan fixture inserts120 glyphs while
retaining4 original glyphs and END; the reviewed four sheets use folios41–44.
This is visual fallback: native-body provenance is released and exports rebuild
supported visible content. No original Windows clipboard/runtime equivalence is
claimed; current/pending state and full native parity remain OPEN.


### Surviving text across paragraph replacement (2026-12-05)

Logical plain replacement could restyle untouched suffix text when joining
paragraphs with different defaults. A suffix in18-point blue italic Arial became
24-point red underlined Georgia because its paragraph was removed and the new
paragraph inherited the first paragraph's defaults.

When the two source paragraphs have different font family, size, weight, style,
decoration or color, the logical editor now captures their rendered defaults and
scopes each to its original content before making the selection fragments.
Paragraph decoration moves onto those runs so it cannot paint through the
suffix's own setting. Nested inline overrides survive. Equal defaults avoid new
wrappers. This applies to the existing logical plain typing/paste/deletion and
composition routes; native transactions, HTML/RTF handling and same-page browser
paths retain their existing routing. Paragraph alignment still follows the
surviving paragraph rather than becoming inline text formatting.

The scoped spans use font-relative inline line height1. In the one-line fixture,
inheriting the paragraph's fixed48px line height made an18-point inline run51px
high, causing one-glyph pages; natural `normal` height also made the24-point run
51px high. Line height1 keeps both tested runs within48px while the paragraph
continues to control baseline spacing. Sanitizing permits only that specific
value on SPAN, not arbitrary heights or paragraph spacing. This is a measured
browser correction, not original Windows layout evidence.

Sixteen cases in `rebuild/test/paragraph-edge-style.browser.mjs` cover both
directions, typing/plain/multiline paste/deletion, default resets, nested styles,
decoration isolation, composition commit/cancel, PXC/PXP typography round trips,
sanitizing and a three-sheet Tibetan PDF. The fixture preserves40 ka and40 kha,
inserts20 ba, and retains END with folios41–43. Full original runtime, native
current/pending state and exact Windows pagination remain OPEN.


### Same-page multiline paste across ordinary paragraphs

Multiline plain paste now uses the logical editor across ordinary source
paragraphs on one page, retaining the first selected run's typography and both
surviving paragraph styles. The previous browser HTML insertion dropped the
inserted text from24-point bold red to12-point normal black in the reproduced
fixture. LF, CRLF and CR normalize to paragraph boundaries; blank paragraphs and
the caret before the suffix survive. Native transactions, pending styles,
HTML/RTF, files, single-line paste and structural marker routes retain their
existing handling. Ranges containing hard-page or section markers are excluded
from this new same-page route.

Sixteen cases in `rebuild/test/cross-paragraph-paste.browser.mjs` cover forward
and backward selection, event and menu clipboard paths, empty paragraphs,
Unicode/literal markup, default resets, nested overrides, decoration isolation,
PXC/PXP typography round trips, history and a structural-route guard. The Tibetan
fixture retains 40 ka and 40 kha, inserts 20 ba across two paragraphs and prints
one sheet with END and folio 41. This is web test evidence; original Windows
clipboard/current-pending state, OS input and exact layout remain OPEN.


### Same-page text replacement and surviving decorations

Single-line typing, plain paste and deletion across ordinary paragraphs could
propagate the first paragraph's underline into the untouched suffix. The browser
preserved its other font properties but could not cancel the paragraph-level
text decoration. Forward and backward baseline tests reproduced all three paths.

These selections now use the logical editor's existing survivor-style handling.
Composition across ordinary paragraphs also stages its candidate through that
path, with cancellation restoring the original content. A shared range check
requires distinct ordinary paragraphs and excludes hard-page and section markers.
Native transactions still run first. Collapsed carets, one-paragraph typing,
HTML/RTF, and same-page structural-marker selections keep their existing routes;
Enter/Shift+Enter are outside this new beforeinput route.

Twenty-four cases in `rebuild/test/same-page-replacement.browser.mjs` cover
selection directions, typing, plain/multiline paste, Delete/Backspace/Cut, menu
clipboard paths, default resets, decoration isolation, nested overrides, soft
breaks, caret/history, composition commit/cancel and structural-route isolation.
PXC/PXP round trips preserve survivor typography. The Tibetan fixture retains
40 ka and 40 kha, inserts 20 ba and prints one sheet with END and folio 41.
These are web checks, including CDP composition rather than an OS IME test.
Original Windows current/pending state, input and exact layout remain OPEN.


### Selected paragraph and soft returns

Enter and Shift+Enter across ordinary paragraphs now use the logical replacement
path. Baseline Enter propagated an underline into an untouched suffix; Shift+Enter
changed the surviving prefix color. The existing survivor-style handling prevents
both changes while retaining paragraph versus soft-line structure.

Logical soft returns now insert BR instead of a literal newline. In the one-line
page fixture, a literal newline left the next typed character before the new
break after pagination. BR uses the editor's existing break ordinal to restore
the caret after it. This applies to logical soft-return paths, including pending
formatting; browser-only collapsed input and same-page structural-marker routes
keep their existing handling.

Eighteen cases in `rebuild/test/selected-returns.browser.mjs` cover both keys and
selection directions on one or multiple pages, empty source paragraphs,
unselected soft breaks, caret/history, structural-route guards, PXC/PXP returns
and survivor typography, and Tibetan export/print for both return types. Each
Tibetan fixture keeps 40 ka and 40 kha, then inserts 20 ba after the return, with
END and folio 41 on one sheet. Native export retains its existing mapping of
both web return types to native hard returns. Original Windows current/pending
style after Return, input behavior and exact layout remain OPEN.


### Font controls at element-anchored carets

Toolbar/status font lookup now distinguishes a text-node caret from an element
caret. Text uses its parent element; paragraph, span and BR-boundary bookmarks
use their own element. Previously a24-point paragraph or span reported its
parent's12-point size. This changes font display only; editing routes and pending
format semantics retain their existing handling.

Thirteen cases in `rebuild/test/toolbar-element-caret.browser.mjs` cover paragraph,
span, empty paragraph, text and editor-container anchors; forward/backward
selection; field drafts; Cut/Undo/Redo at a BR bookmark; native round trips; and
Tibetan print. Two cases also distinguish clearing a newly moved selection before
its queued update from waiting for it first: controls retain the last observed
state. The selected-return screenshot suite now waits for the requested caret's
font update before clearing the range. This resolves its prior timing-dependent
capture difference without changing cleared-selection behavior. Original Windows
current/pending font state and UI/runtime parity remain OPEN.


### Alignment of continued paragraphs

Alignment now applies to every page fragment of each affected source paragraph.
Previously, a caret in a later fragment changed only that visible P element;
collecting and reflowing retained the first fragment's old style, immediately
losing the requested alignment. Grouping the already-tracked continuations fixes
Left, Right, Centered and Full Justify without changing text or inline typography.

Seventeen cases in `rebuild/test/paragraph-alignment.browser.mjs` cover all four
modes through menu and toolbar, continued carets, following typing, history and
reopen, forward/backward cross-paragraph selection with an outside paragraph,
Wrap/Pecha transitions, empty paragraphs/hard-page markers, and native PXC/PXP
alignment round trips. A three-sheet Tibetan fixture retains 120 ka plus END and
folios 41–43. Its inline Latin end label uses explicit font-relative line height1.
That fixture originally expanded to six pages with inherited inline line height;
the font-relative inline box repair below supersedes this browser gap and removes
the explicit height override from the alignment fixture.
Original alignment commands, distributed justification, GDI geometry and runtime
comparison remain OPEN. These checks establish web paragraph consistency only.


### Mixed-font inline line boxes

Inline text now uses font-relative line height while paragraph struts retain the
configured baseline spacing. Previously, inheriting the same fixed height into
fonts with different ascents/descents enlarged a nominal 48px line to 50px. In a
one-line-per-page document this stranded E, N and D on separate pages after the
Tibetan text. The repaired 120-ka plus Georgia END fixture takes three sheets,
with no line-height override in its saved HTML. Larger text can still expand a
line; inline image and yi-go explicit geometry remains authoritative.

Seventeen `mixed-font-lines.browser.mjs` cases cover all supported inline text
tags, reversed font roles, nested sizes/emphasis, soft-return baseline spacing,
large text, normal/Wrap modes, toolbar formatting, history, save/reopen, native
PXC/PXP text/font round trips and three-sheet print output. Baseline, late-font,
image, yi-go, Rinchen display, native glyph provenance, paragraph-survivor and
alignment regressions remain checked. This is a browser consistency repair;
original Windows mixed-font/GDI metrics and exact print parity remain OPEN.


### Hard page break insertion

Insert > Hard Page Break and Ctrl+Enter now use the same structural replacement
for collapsed carets and selections within or across visual pages. The surviving
prefix and suffix retain their own paragraph defaults, alignment and nested runs.
Previously the browser insertion route added an extra blank paragraph when a
selection crossed same-page paragraphs; the cross-page HTML route instead lost
paragraph-level font size, emphasis and color. A single logical page marker now
separates the survivors, with the caret at the beginning of the following text.

Twenty `hard-page-style.browser.mjs` cases cover both commands and selection
directions, paragraph start/middle/end and empty text, BR ordinals, nested styles,
existing page boundaries, Wrap/Pecha, history/reopen, PXC/PXP page and font round
trips, retained native glyph records, and a two-sheet100-glyph Tibetan PDF with
folios41–42. This preserves the web fallback's existing source-command semantics;
original Windows insertion/current-font behavior and runtime parity remain OPEN.


### Collapsed paragraph-boundary deletion

Backspace at an ordinary paragraph start and Delete at its end now select only
that paragraph boundary and use the existing survivor-preserving range edit.
Previously same-page browser joins propagated underline into the suffix, while
cross-page DOM joins replaced all of its paragraph-level typography. Both paths
now keep surviving family, size, emphasis, color and native glyph/image records;
left paragraph alignment remains the receiving alignment. Empty-paragraph BR
placeholders are removed, while real soft breaks on either side are retained.
Native source transactions still precede this fallback. Explicit page/section
markers and deletions within a paragraph retain their existing routes.

Twenty-three `paragraph-boundary-delete.browser.mjs` cases cover both keys and
page arrangements, empty left/right/both, real BR edges and interior deletion,
nested styles, outside paragraphs, hard-page removal, Wrap/history/reopen,
inline image assets, native text/font/glyph exports, volume anchors and an
80-glyph Tibetan PDF. A separate baseline probe confirms the browser's existing
Delete normalization across adjacent trailing/leading BRs can remove both; the soft-break deletion repair below supersedes that browser defect. Original
runtime equivalence remains unverified. Original
Windows current-font, line-breaking and runtime comparison remain OPEN.


### Delete one addressed soft break

The guide (§5.3.5) treats returns, page returns and tabs as deletable characters.
A further36 private instruction-level cases execute original normal/Expose
Delete and Backspace against each of three consecutive HT, HP and HR bytes.
Each removes only the addressed byte and retains its neighbors. The harness
seeds internal branch state, executes memmove and stops before layout/UI;
it does not establish Windows keyboard dispatch or CRLF-pair behavior.

The visual editor now selects a single adjacent BR by its logical ordinal before
range deletion. This fixes two reproduced Delete failures: removing a following
paragraph's leading BR as well, and failing to delete at a paginated BR. A lone
BR in empty text remains an editing placeholder. Existing native transactions,
image handling, paragraph/page boundaries and interior text deletion precede or
retain their routes; no new native source-stream edit is enabled.

Twenty `soft-break-delete.browser.mjs` cases cover both keys and page arrangements,
all three repeated-BR positions, placeholders, ordinary text, nested styles,
inline images, glyph identity, history/reopen, Wrap/Pecha, native export of the
two retained returns and an80-glyph Tibetan PDF retaining its blank line.
These are bounded guide/static and web consistency findings. Original runtime,
post-deletion current font, CRLF semantics and exact layout remain OPEN.


## Explicit-break pagination consistency

Pagination searches text plus BR positions and retains each break by ordinal.
Previously a leading BR forced an overflowing first glyph; blank-only/trailing
breaks could not be split because they added no text offsets. A BR can now end a
page fragment without moving or deleting source content. Grapheme boundaries
remain intact, and logical insertion handles browser placeholder normalization
in these continued paragraphs. Saved structure and native return/glyph export
are checked alongside editing, history, Wrap and PDF geometry.

The guide's fixed page line-height description supports the layout constraint;
this is a web consistency repair, with no new original binary/runtime claim.
Original page wrapping, current-font behavior and print fidelity remain OPEN.


## Selected soft-break deletion

A noncollapsed deletion containing BR now follows logical range replacement.
The original-guide return-as-character rule (§5.3.5) provides the documented
reference. Chromium was observed to emit beforeinput but leave selected trailing
or blank-fragment BRs untouched; both selection directions and deletion keys
are checked along with exact remaining returns, native glyph bytes, images,
styles, history and Tibetan PDF/folio changes. Native transactions retain
precedence. No new binary/runtime inference is made; Windows verification stays
OPEN, including original selected-return and CRLF behavior.


## Navigation through explicit returns

The guide (§5.3.5) says the cursor stops at return codes. Web document-edge and
cross-page navigation now carry BR ordinals as well as text offsets, preventing
skipped leading/trailing/blank-fragment returns. Arrow traversal consumes each
adjacent break once; Shift-arrow retains the original selection boundary when
the selected range includes a BR. This also repairs browser normalization that
dropped the final selected return from a copied backward range. Existing Home/End
shortcuts are repaired, not asserted to be original Windows shortcut evidence.
Native format/stack navigation and unchanged save/export/PDF paths are checked.
Original keyboard dispatch, CRLF and runtime equivalence remain OPEN.


## Input after trailing returns

The logical insertion guard also recognizes a collapsed caret after all real
trailing BRs in one rendered paragraph. Text, paste, returns and composition use
the existing logical replacement path there, preserving the returns and caret
side instead of browser placeholder normalization. A sole BR in an empty P is
still a placeholder. Internal-text positions retain their existing routes.

Guide§5.3.5 supplies the return-as-character reference; tests establish web
consistency, including nested styles, native glyph bytes/returns, image records,
history/reopen, Tibetan PDF and Wrap. No new native stream editing or original
binary/runtime claim is made. Original insertion affinity remains OPEN.


## Replacement of selected returns

The logical insertion guard recognizes a noncollapsed range containing BR.
This prevents browser rich paste from adding paragraph boundaries and prevents
blank-line typing/plain paste from removing an unselected trailing return.
The existing replacement implementation retains styles, glyph bytes, image
records and history, with exact remaining return counts in native exports.

Guide§5.3.5 provides the return-as-character reference. These are web consistency
checks; no new native source editing, binary or original-runtime claim is made.
Windows selection/insertion affinity, CRLF and Expose Mode remain OPEN.


## Tab insertion at return and paragraph boundaries

Both Tab entry points share the break-aware/paragraph-aware insertion path.
This fixes browser removal of an unselected trailing return and underline
leakage into the surviving paragraph when Tab replaces a selected boundary.
Tests cover both page capacities, backward selections, subsequent typing,
history, typography, images, source glyph bytes, native HT/HR records and PDF.

The installed guide's Format > Lines discussion describes tabs as characters
advancing to configured stops; section 5.3.5 describes return caret stops.
These references support source preservation, not exact Windows GDI geometry
or selection/font affinity. Prior binary evidence is reused; no new original
runtime or binary experiment is claimed. All original runtime gates stay OPEN.


## Typeover at element-based caret positions

A collapsed bookmark immediately after BR can point to an element instead of
a text node. Typeover now resolves the following text run across automatic
page fragments without crossing another return, paragraph or semantic atom.
Paragraph-start element positions receive the same treatment. Ordinary
format-boundary positions retain their existing insertion behavior.

Normal text replacement keeps the existing browser run intact so consecutive
keys continue overwriting; mapped-glyph survivors use logical replacement.
When the next item is an image, Hard Shad or return, logical insertion preserves
the caret's side of the prior BR. Locked/pending styles retain precedence.

These tests establish consistent web caret representations, grapheme handling,
native exports and history. The original resource/menu inventory supports
Typeover availability, but original runtime character/format/IME affinity is
unverified. No new binary or runtime experiment is claimed. The corresponding ordinary
Insert-mode adjacency repair is described below.


## Insert mode between a return and an atom

The shared insertion guard detects a collapsed caret whose preceding visible
node is BR and following node is an inline image or Hard Shad, including nested
format wrappers. Logical insertion prevents Chromium from moving new text
before the BR or splitting the source paragraph during rich paste. This closes
the ordinary Insert-mode gap recorded in the Typeover element-caret section.

The existing logical paths cover typing, clipboard events/menu paste, IME
staging/cancel, return keys and Tab. Ordinary text neighbors retain their
existing route. Tests retain atom identities, source glyph bytes, native HR/
Hard Shad/image records, history, Tibetan text and print. Guide return/image/
Hard Shad references support source preservation; original Windows runtime,
clipboard/IME behavior and GDI geometry remain OPEN. No new binary experiment
or original runtime capture is claimed.


### Keyboard mode identification and earlier evidence correction (2026-12-05)

A targeted trace identifies the previously named native pending-state flag as
Normal/Locked Keyboard mode. Fifteen new bounded original-instruction checks
execute the mode UI routine or the toggle prefix followed by that routine. They
cover two modes, three distinct current/preset font-size pairs, and toggling zero,
one and a noncanonical nonzero input. The original branch selects the matching
Normal/LOCKED menu label, the current or locked font/size, and enabled/disabled
font selectors and normal Font command. Import-table names and existing menu
resource identities establish the requested API operations. This agrees with
the guide's Locked Keyboard description.

The OS calls and font/size UI setters are intercepted recorders. No real window,
menu, toolbar, font rendering or full toggle continuation runs. The check proves
the identity and bounded branch behavior of the seeded mode, not Windows runtime
parity. The original source bytes and caret remain unchanged within this slice.

Earlier 36 paired-format insertion checks ran with Locked Keyboard enabled. The
36 formatted-replacement checks compare Normal mode with two supplied Locked-mode
current sizes; their byte results remain valid, but their old pending-flag labels
were misleading. Selected compound-format probes also supplied Locked mode,
which bypasses ordinary font/size UI refresh calls. Their selected-stream
operations do not establish the current-font state after normal Font Apply.
Historical private results are retained with an explicit correction.

The web pending style and native-source eligibility guards remain unchanged.
Existing Locked Keyboard, collapsed Font dialog, pending-format and native paired
command suites check web behavior independently. Next reference work must trace
the Normal-mode current-font/size updates, complete selection/cache lifecycle and
subsequent input. Original Windows UI and all runtime acceptance gates stay OPEN.


### Normal-mode typing after native selected formatting (2026-12-05)

Twenty-four new bounded original-instruction checks keep the same memory through
Normal-mode selected size/effect/color formatting, optional explicit caret refresh,
selected deletion, insertion preparation and direct byte insertion. Forward and
backward selections end either inside the visible body or at visible EOF. The
Normal-mode size UI call requests the previous current size; explicit caret
refresh then reads the selected size. Both variants produce identical replacement
bytes: preparation leaves a nonempty Normal-mode body unchanged after cleanup.
Current-size refresh does not cause Locked-mode paired-command insertion.

The web native transaction now accepts known formatting endpoints for typed
printable ASCII in one Western charset-zero font. It requires explicit FN/FS
records before the surviving insertion boundary, whole source glyphs/graphemes,
a matching source signature and logical selection, and a nonempty result after
deletion. Existing token IDs and surviving commands are retained; new text gets
fresh IDs. For example, selecting BC in 24pt ABCD, changing it to 32pt and typing X
produces 24pt AXD through the tested original cleanup path. Immediate further
typing retains source records, and Undo/Redo restores each document transaction.

This is confined to typed beforeinput. Plain/rich/menu clipboard paths keep their
existing behavior. Unicode input, legacy/Sambhota/nonzero-charsets, font changes,
implicit defaults, pointer/reopen changes, composition, Typeover and Locked or
pending typing styles do not acquire this new endpoint permission. Other unique
native boundaries retain their previous contract. The later history-context
repair below restores previously validated native positions through Undo/Redo;
unknown or invalidated boundaries still use visual fallback.

Test: `rebuild/test/normal-formatted-replacement.browser.mjs`, including 12 clean
synthetic original-result fixtures, keyboard events, source identities, history,
exports, negative guards, Tibetan surroundings, pagination and print. Existing
formatted deletion/replacement suites distinguish typed Normal-mode behavior from
clipboard fallback. The original checks use synthetic caches and ChooseFont
fields, intercepted UI calls, disabled repaint and a direct final byte insertion.
Actual Windows event ordering, font registration, keyboard mapping and GDI output
remain unverified; all Windows acceptance gates stay OPEN.


### Native editing context through web history (2026-12-05)

Web Undo/Redo now snapshots the validated native insertion position or selected
formatting endpoints alongside its document and logical selection. Restoring a
history entry first clears current native context, then requires the saved
document signature, source projection, token identity and logical position to
match. Font-catalog merging does not change these document/source checks.
Menu, Control+Z and Meta+Z preserve context until history consumes it.

Typing after Redo can therefore continue before the same native restoring
commands, and Undo of a replacement can restore the formatted selection's exact
source endpoints. Further formatting, deletion and a new typing branch remain
source-preserving when their existing guards permit the operation. This does not
create permissions for previously unsupported input or synthesize missing token
positions. Pointer movement, stale signatures, different logical positions,
missing token IDs and reopening a saved file still invalidate context. The extra
state is session-local history data and is never written into document exports.

This is a repair to the rebuild's existing history feature. The bundled guide
explicitly says the original has no Undo/Redo, so these checks are not an original
Windows history-equivalence claim. Prior native byte-transaction evidence is
reused; no new binary experiment or Windows runtime capture is claimed.
Test: `rebuild/test/native-history.browser.mjs`, with menu/keyboard, forward and
backward ranges, repeated edits, branching, stale-context guards, exports and a
mixed Tibetan/Western paginated PDF. Original runtime gates remain OPEN.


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


### Pending standard Western font registration (2026-12-06)

Choosing Arial, Courier New, Georgia or Times New Roman at a collapsed caret
can now retain native source when the chosen charset-zero record is absent.
Registration happens atomically with successfully encoded typing or plain Paste;
the choice alone adds no record. This extends the existing web pending-style
transaction, with its paired FN/size/effect/color commands and reversed suffix
restorers. New registration requires a nonlegacy Western charset-zero source,
representable input and the existing 240-record limit. Existing targets retain
their prior charset-aware first-match behavior, including supported transitions
from explicitly sized mapped Tibetan fonts. Other new families, nonzero source
charsets, legacy registration, unsupported styles and unrepresentable strings
keep fallback without partially modifying the original document.

Twenty-four new bounded original-code sequences register one of these four faces,
then execute insertion preparation and two byte insertions in shared memory at
interior and end positions, with family-only or compound formatting. Desired
Locked Keyboard state is explicitly seeded after registration. Original lookup,
record writes, preparation/scanning and insertion execute; font enumeration,
allocator and warning/UI helpers are substituted as in the selected registration
experiment. These results support the byte transaction, not actual Font dialog
state capture, Normal-mode event ordering, Windows keyboard mapping, availability
or rendering. The web pending choice behavior remains a web interaction contract;
full native runtime verification stays OPEN.

Test: `rebuild/test/pending-registration.browser.mjs`, including 24 synthetic
instruction examples, toolbar/dialog input, Apply/Cancel, both plain Paste paths,
source records/charsets, no partial mutation on rejection, repeated typing,
Undo/Redo, native exports, save/reopen, Tibetan pagination, numbering, PDF and
mobile rendering. Earlier statements that all absent pending target faces require
fallback are superseded only for the four guarded standard families above.


### New Western fonts inside retained Tibetan/charset-204 text (2026-12-06)

The pending registration transaction now also accepts a mapped Tibetan source
with an explicit stored native size, or a nonlegacy charset-204 source. Existing
glyph records are not re-encoded. Only the newly inserted text uses the registered
Western charset-zero face; paired FN/FS commands preserve the source font and
native size after the insertion. Mapped Tibetan keeps its existing 0.75 web size
conversion when inheriting a visual size. The change makes a missing standard
Western target behave like the already-supported existing-target switch.

The target remains limited to Arial, Courier New, Georgia or Times New Roman.
The 240-record limit, strict character encoding, projection/bookmark validation,
implicit legacy-size guard and unsupported-style rejection remain. Other new
nonlegacy source charsets and unmapped Sambhota sources stay unsupported. Choosing
the same current family does not infer an unrequested charset change. Selected
family conversion is unchanged and retains its Western-source restrictions.

32 new bounded original shared-memory sequences register one of four Western
faces from synthetic TibetanMachine/charset2 or Verdana/charset204 records, then
run seeded Locked Keyboard preparation and two byte insertions at interior/end
positions, with family-only or compound formatting. Original registration,
lookup, scanning and byte insertion execute; desired size/state and line/font
caches are supplied, while enumeration, allocator and UI helpers are substituted.
The desired18-point size in Tibetan cases models the existing web display
conversion; it is not a claim about original Font dialog choices or Windows DPI.
These checks verify the byte transaction, not original font rendering, full
keyboard/Unicode processing or Normal-mode dialog event ordering.

Test: `rebuild/test/source-font-registration.browser.mjs` covers the 32 synthetic
examples, both source families and four targets, toolbar/dialog, plain Paste,
compound Apply, original alias/ID retention, case-folded names, rejected inputs,
capacity, same-family charset semantics, history, native exports, save/reopen,
Tibetan pagination/folios, PDF and mobile. Original Windows runtime remains OPEN.
Earlier statements that all new registration from legacy/nonzero source fonts is
blocked are superseded only within these guards.


### Collapsed Font handler audit and bounded implementation (2026-12-06)

A new 56-case bounded experiment executes the original collapsed-caret scanner,
a modeled ChooseFont result, registration and the nonselected Font command path,
then optionally calls the original caret refresh and executes preparation plus
one direct byte insertion. It covers Normal/Locked mode seeds, interior/EOF,
unchanged/family/size/effects/color/compound choices and Cancel. Font caches and
72-DPI conversion are synthetic. ChooseFont/hook/event-loop behavior, installed
font enumeration, allocation and UI helpers are omitted or substituted. These
are instruction observations, not Windows runtime verification.

In the accepted Normal-mode cases, changed FN/FS/effect/color records are written
before typing. At an interior caret, new-state commands precede reverse-order
restorers and the caret sits between them. At actual byte EOF, the handler writes
only the new-state commands. Cancel leaves the body unchanged. A no-op accepted
choice also leaves these body bytes unchanged. The body bytes and the current
font/size globals are distinct: modeled dialog return leaves the latter at their
seeded values; an explicit original caret refresh reads the newly inserted
commands and updates them. Normal-mode preparation then leaves the body/caret
unchanged before direct byte insertion.

Locked-mode runs keep their separately seeded fixed-font state. Preparation can
add further commands, with different results after explicit refresh. This does
not demonstrate actual menu availability, hook callbacks, fixed-state updates or
Windows event ordering; it must not be interpreted as ordinary transient pending
formatting or used to infer the full Locked Keyboard UI lifecycle.

The initial audit found 10 pre-input differences and 5 EOF post-input differences
in 14 Normal-mode examples. The implementation now commits supported Font Apply/OK
transactions before typing and omits restorers at actual EOF. All 14 examples
match the original fixture bytes both before and after input. The earlier audit
results describe the pre-fix behavior, not the current supported path.

The new path requires retained native source, an unambiguous or already validated
source caret and explicit font/size commands in a supported current font (see
the source-font extension below). It reuses existing target lookup, four-family registration and 240-record
limits. A failed transaction changes nothing and retains deferred browser
formatting. Toolbar choices, unsupported source charsets, implicit state,
Locked Keyboard, Typeover and composition keep their existing paths.

Exact in-memory source caret affinity survives history after signature/position
validation. A visible EOF after supported trailing style records can recover its
explicit supported state after web/PXC/PXP reopen. Interior positions with multiple
source boundaries still need an already validated caret; save/reopen does not
persist arbitrary interior affinity. Font commits and subsequent input are
separate Undo steps. Repeated Apply/no-op does not create a history step; Cancel
does not alter source. Undo is a web enhancement, not original history parity.

`test/collapsed-font-reference.browser.mjs` asserts byte equality against 14 clean
synthetic examples in `test/collapsed-font-reference-fixtures.json`, and separately
checks exports, Tibetan pagination, PDF and mobile. `test/collapsed-font-commit.browser.mjs`
covers Apply/OK, repeated Apply/no-op/Cancel, history, committed EOF reopen in three
formats, toolbar/charset fallbacks and atomic capacity/style rejection. The prior
56 original instruction runs are reused evidence, not new experiments. Actual
ChooseFont callbacks, event ordering, keyboard mapping, Locked-mode lifecycle and
Windows rendering remain unverified. This bounded repair does not close the full
original runtime acceptance gates.


### Collapsed Font with Tibetan and charset-204 source (2026-12-06)

The immediate-commit path now includes mapped Tibetan and nonlegacy charset-204
fonts with explicit FN and FS state. Current same-family choices retain the source
charset. New standard Western families use the existing charset-zero registration
path. Native size is converted to the existing Jomolhari display size for mapped
Tibetan, including the empty caret after a committed Font change and EOF reopen.
Existing source glyph bytes, aliases and IDs are preserved. New Unicode input uses
the existing canonical encoding; it does not reproduce Windows keyboard mapping.
Implicit sizes, unsupported charsets, unmapped Sambhota fonts, ambiguous interior
carets, target/encoding limitations and the 240-record cap retain their guards.

A new 64-case bounded experiment executes the original collapsed scanner,
modeled ChooseFont result with an explicit returned charset, font registration,
body writes, optional explicit refresh, Normal preparation and direct insertion.
It covers TibetanMachine charset 2 and Verdana charset 204, interior/EOF, no-op,
size/effects/color, Arial at native sizes 24/18, compound style and Cancel.
All expected record/caret and font-table assertions pass. UI, font enumeration,
allocator and cache substitutes remain; 72-DPI state is synthetic. The original
scanner prepares height -24 for the source native size 24. The web still displays
mapped Tibetan at 18pt under its existing conversion. These choices exercise
specified returned native sizes, not default chooser-size or GDI equivalence.

`test/collapsed-source-font-fixtures.json` contains 32 clean no-explicit-refresh
examples. `test/collapsed-source-font.browser.mjs` asserts before/after byte matches,
source-font identities, exports, repeated Apply/history, same-font effects through
web/PXC/PXP EOF reopen, guarded contexts and mixed Tibetan PDF/mobile output.
Native exports may renumber font-table indexes; reopen comparisons resolve font
identity. The fixtures use canonical byte 33 for newly inserted Tibetan ka while
preserving existing alias byte 180. Neither that choice nor direct original byte
insertion proves native keyboard behavior. Original Windows runtime gates remain
OPEN; this extends only the bounded Font transaction.


## Text insertion before an explicit ST boundary

Representable text insertion now accepts a validated source cursor immediately
before an ST record. Existing payloads and IDs are unchanged; new text receives
canonical bytes in the preceding source font. The same atomic transaction serves
plain paste. Supported deferred styles are described below.

Bounded original WM_CHAR dispatch, Normal preparation, ASCII-locale font-name
checks and raw-byte insertion passed 80 synthetic cases: Tibetan/Western source,
four stack fonts, neutral/custom bytes and paragraph-initial/interior boundaries.
The web matches 64 canonical byte/caret/font cases. The other 16 native cases
insert alias180; Unicode input canonicalizes that glyph to33, so they are not
claimed as exact web comparisons. TCC/Sambhota maps were disabled; memory/cache
helpers were substituted, and execution stopped before repaint/delegation. No
original UI, clipboard, native caret establishment or Windows rendering claim.

See `test/stack-text-input.browser.mjs` for explicit cursor input, Western keys,
atomic paste, history, fallback guards, custom ST export, recovery and PDF.


## Deletion at an explicit ST boundary

The existing native text-deletion transaction accepts a validated cursor before
an ST record. Delete removes a complete glyph-bearing stack and Backspace removes
the preceding whole grapheme when all source glyph boundaries align. It retains
all surviving tokens and projects the surviving source cursor. No visible-caret
inference or partial-record removal is introduced.

Eighty bounded original Normal deletion cases cover two source fonts, four
ST fonts, neutral/custom bytes, paragraph-initial Delete and interior Delete/
Backspace, including an intervening bold command. Seeded branches41d38c/41d82a and original CRT memmove run; processing
stops before layout/UI. Body and byte caret match web transactions. These are
not keyboard dispatch, original Find Format Code, Unicode-grapheme or Windows
runtime checks. Stale source and unsupported boundaries retain their guards;
whole-stack selection endpoints are covered below. See `test/stack-text-delete.browser.mjs`.

Backspace at an explicit ST cursor returns before formatting commands skipped
while finding the preceding glyph. Subsequent typing therefore uses the style
before those commands. A browser regression covers this source affinity.


## Collapsed Font at an explicit ST cursor

The validated ST cursor now supplies preceding source font state to the chooser
and accepts supported immediate Normal Font commits. A paragraph-initial stack
no longer causes the chooser to substitute its displayed Jomolhari glyph font
for a preceding Western font. Formatting records bracket subsequent input while
restoring the original suffix, including the whole original ST record. Selected/ambiguous source contexts retain their guards.

128 bounded original cases execute the collapsed scanner, modeled ChooseFont
return, registration, record writes, explicit caret refresh and Normal preparation
before direct byte insertion. Two source fonts, four ST fonts, neutral/custom
records and paragraph-start/interior cover size, effects, Western family/color
and Cancel. The scanner reports the preceding base font.96 accepted cases match
web commit bytes/caret and post-input bytes;32 Cancel cases remain original
evidence, with browser Cancel integration tested separately. Font/cache/DPI/UI/
enumeration/allocator behavior is substituted; no Windows runtime or native
keyboard mapping claim. See `test/stack-font.browser.mjs`.

Partial Font choices use this same preceding source state when applied. An
accepted native commit clears deferred formatting, so an unchanged Font choice
does not cause the next input to abandon retained source records. The dialog
lookup is separate from ordinary typing/deletion state.


## Deferred style insertion before ST

The validated whole-ST boundary also supports the existing styled insertion
transaction. A complete explicit source font/size state is required. New bytes
are encoded atomically in the requested supported font, with formatting before
and reverse-order restoration after. Existing ST records and IDs are unchanged.
Read-only source state now feeds style selection through caretTypingStyle; it is
kept separate from pendingTypingStyle, which controls actual edit routing.

96 bounded original412890 preparation plus411cf0 direct insertion cases cover
two source fonts, four ST fonts, neutral/custom records, initial/interior
boundaries, size/effects and existing Arial switches. Complete result bytes and
byte caret match web transactions. Desired/current state, font table/cache and
72DPI are seeded; preparation mode525038=1. This validates a formatting-record
contract used by the web deferred-style adaptation, not native Normal toolbar
events, real keyboard mapping, Locked-mode behavior or Windows rendering.
See `test/stack-pending.browser.mjs` for UI, history, paste, export and PDF checks.


## Whole-stack selection endpoints

Selected deletion/replacement opts into unique ST boundaries in the source map.
It still requires complete source records and Unicode grapheme endpoints; no
ordinary collapsed caret or selected-format contract is broadened. Existing
selected deletion cleanup removes obsolete style records for interior edits,
while EOF truncation preserves unselected redundant records. All edits remain
atomic and allocate new IDs beyond the original maximum.

192 bounded original cases cover two source fonts, four stack fonts, neutral
and custom payloads, selections starting at ST, ending before ST or reaching
EOF, both directions, deletion and one-byte input. Original selected deletion/
cleanup and the Normal WM_CHAR preparation path execute with seeded globals
and an eight-record font table; the UI updater is substituted. Complete output
bytes and byte carets match web transactions. This is not Windows runtime,
physical keyboard mapping, clipboard integration or Unicode segmentation proof.
See `test/stack-selection.browser.mjs` for browser and native-file checks.


## Character Select Backspace/Delete

The picker delegates its two deletion controls to existing document beforeinput
handlers, restoring its saved range after releasing modal focus. A completed
native or logical-boundary edit suppresses browser fallback; otherwise ordinary
contenteditable deletion applies. The picker reopens at the same settings and
retains the resulting document bookmark for the next operation.

Original control creation links IDs245/246 to BkSp/Delete. Eight bounded
4022f0 WM_COMMAND executions capture WM_CHAR8 and WM_KEYDOWN46, respectively,
with lParam0 and document HWND520700; hover state is cleared. Selection/mode
seeds do not alter this isolated forwarding. No actual Windows event loop,
receiver, focus, GDI or screenshots execute. Prior original deletion contracts
remain separate evidence. See `test/palette-delete.browser.mjs`.

## Whole-stack selected emphasis

The selected-effects path now accepts unique, complete ST records. Existing
changed-effect prefixes and reverse-order restorers preserve custom stack bytes,
aliases and record IDs. A validated session selection also supports deletion
immediately after formatting. Repeated emphasis keeps forward/backward selection,
and undo restores source and selection. ST content participates in the existing
mixed-state guard; matching end-state mixed selections retain normalization fallback.

160 bounded original sequences cover four stack slots, neutral/custom padding,
interior/EOF selections, both directions, individual bold/italic/underline and
all four effects on/off, followed by selected deletion. Original endpoint scan,
effect branches and deletion instructions execute with a synthetic font/cache
setup, modeled ChooseFont fields, 72-DPI state and substituted memory helpers.
Exact bytes, returned endpoints and deletion caret are compared with web results.
This is bounded instruction evidence, not native dialog, rendering or runtime proof.

Partial graphemes, ambiguous/stale endpoints, cross-paragraph selections and
selected stack family/size/color remain guarded. Subsequent formatted Tibetan
replacement remains fallback; this change adds empty replacement/deletion only.
`test/stack-effects.browser.mjs` covers UI/history, recovery, PXC/PXP/web persistence,
Tibetan pagination, numbering, print and mobile. All Windows runtime gates remain open.

## Whole-stack selected color

Color now accepts unique complete ST selection boundaries and retains stack
records, custom padding and aliases. ST content participates in mixed-color
scanning; uniform no-op preserves source, while a mixed selection matching the
end color keeps the established normalization fallback. Changed color brackets
and removes interior FC records through the existing transaction.

The composite formatter can combine independently validated color and emphasis
parts on the same stack range. Selected stack size and family still reject, so
unsupported combinations fall back as a whole. Partial graphemes, ambiguous or
stale endpoints and cross-paragraph selections remain guarded.

128 bounded original selected-color cases cover four stack slots, neutral/custom
padding, interior/EOF endpoints, both directions, three changes and a uniform
no-op. Original endpoint scan and color insertion/removal instructions execute
with synthetic caches/font table, modeled ChooseFont color, 72-DPI state and
memory helpers. Result bytes and returned endpoints match web transactions.
These are instruction-level checks, not native dialog, GDI or Windows runtime
verification. Combined color/emphasis behavior uses the existing composition
contract and web checks; no new original combined-dialog claim is made.

`test/stack-color.browser.mjs` covers retained source, combined/repeated changes,
Apply/Cancel, mixed colors, guards, history/deletion, web/PXC/PXP, recovery,
Tibetan pagination, numbering, PDF and mobile. All original runtime gates remain open.

## Whole-stack selected size

Size changes now accept validated complete ST selection boundaries. The existing
FS transaction retains custom stack bytes, aliases and IDs, replaces interior FS
records, and restores the original ending size. Combinations with supported
color/emphasis use the existing independently validated composition contract.

A stack temporarily selects its own glyph font. All selected stack fonts must
use the same native-to-web size scale as the persistent font: mapped legacy
fonts use 0.75, Western fonts use 1. Mixed scales keep complete visual fallback.
Existing single persistent font, stored Tibetan size, integer native size,
4–144 web-point and full-grapheme checks remain. Selected stack family changes,
ambiguous/stale/cross-paragraph endpoints and partial glyphs remain guarded.

256 bounded original selected-size cases cover two source font IDs, four stack
slots, two padding patterns, interior/EOF, both directions and four native sizes.
Original size scanning and FS insertion/removal instructions execute with
synthetic font/cache table, modeled size, 72-DPI MulDiv and memory substitutes.
Exact bytes and returned endpoints match web transactions. Native font metrics,
ChooseFont UI and runtime rendering are not established by these checks.

`test/stack-size.browser.mjs` verifies source retention, combined/repeated changes,
Apply/Cancel, deletion/history, interior FS cleanup, mixed scaling and other guards,
web/PXC/PXP/recovery, Tibetan pagination, numbering, PDF and mobile. All original
Windows runtime verification gates remain open.

## Typing over formatted Tibetan selections

A valid format-selection hint now permits Normal-mode mapped Tibetan replacement
as well as the existing Western/ASCII path. The active persistent font must be
recognized legacy charset 0 or 2; selection stays within one persistent font and
complete grapheme boundaries. Explicit surviving FN and FS records are required.
Insertion still encodes the complete string through the existing round-trip
mapping before committing. Unrepresentable text, stale hints and partial glyphs
fail atomically. Extended Western input support is described below.

Original selected deletion removes the newly applied formatting before insertion,
while ending restoration records survive after the inserted bytes. New text
therefore uses the surrounding Normal style. Existing aliases remain unchanged;
new Unicode input uses canonical mapped bytes. Undo restores both the replaced
source and its formatted selection. This does not model native keyboard maps.

256 bounded original sequences combine bold or FS/all-effects/FC formatting with
selected WM_CHAR deletion, Normal preparation and pre-encoded byte insertion.
They cover two source font IDs, four stack slots, padding variants, interior/EOF,
both directions and one/two inserted bytes. Synthetic font/cache tables, modeled
ChooseFont fields, 72-DPI and memory/UI substitutes remain. Formatted bytes and
endpoints, replacement bytes and caret match the web model. This is instruction
execution evidence, not original Windows input, font metrics or UI verification.

Only typed input receives the validated hint. Plain paste, composition, Locked
Keyboard, Typeover and pending style keep their separate behavior. See
`test/formatted-tibetan-input.browser.mjs` for UI/history, guards, web/PXC/PXP,
recovery, Tibetan pagination, numbering, PDF and mobile checks. All Windows
runtime gates remain open.

## Extended Western input after selection formatting

The validated Normal-mode replacement path now accepts representable Western
charset-0 input beyond ASCII. Selected ordinary bytes must exist in the active
font's readable alphabet; the complete replacement string must encode through
the existing round-trip mapping. Accents, euro signs, smart punctuation and
nonbreaking spaces retain native records and the ending restoration commands.
New text uses surrounding Normal styling, and undo restores the original
formatted selection. Existing Tibetan handling is unchanged.

128 bounded original sequences cover two source font IDs, forward/backward and
interior/EOF selections containing bytes 233/128, bold or compound formatting,
and eight extended replacement bytes. Original selected formatting, deletion,
Normal preparation and insertion execute with synthetic font/cache state and
pre-encoded input. Formatted/output bytes, endpoints and caret match web results.
This establishes bounded document-record behavior, not Windows keyboard input,
font rendering or runtime parity.

Unknown/control characters, unsupported charsets, mixed persistent fonts, stale
hints and unrepresentable strings remain guarded. Whole ST selections and
Western family restoration are covered by the Normal-input section below.
Typed input alone receives the format-selection hint. Changed-text
paste retains its separate fallback; a paste that makes no document change can
retain existing native source. Composition, Locked/Typeover and pending style
remain separate. See `test/formatted-western-input.browser.mjs` for browser,
history, export/recovery, mixed Tibetan/Western print and mobile checks.
All original Windows runtime gates remain open.

## Western font changes containing temporary stack fonts

A selected FN change now admits whole ST records when the persistent source and target fonts are supported Western charset-0 families. The original operation brackets the selection with FN/restorer records and removes interior FN commands. ST records keep their temporary glyph font and exact payload; they are not converted to the requested Western face. Ordinary selected bytes must still decode identically in both persistent fonts. Validated projection preserves noncanonical ST aliases as well as canonical bytes.

128 bounded original endpoint-scanner and selected-FN cases cover two persistent font IDs, four temporary stack slots, neutral/custom padding, stack-only/mixed extended Western text, EOF/interior and forward/backward selections. Bytes and endpoints match the web transactions. Synthetic font/cache state, memory-copy and size-UI substitutes remain; native chooser/registration, glyph mapping, complete dialog lifecycle and Windows rendering were not executed. This evidence does not establish original UI parity.

The browser suite `test/western-stack-family.browser.mjs` checks toolbar/OK/Apply, new standard Western font registration, Cancel, temporary glyph appearance, exact source preservation, repeated family/color/emphasis, interior FN cleanup, deletion/history, aliases, web/PXC/PXP/recovery and mixed Tibetan/Western pagination, folios, PDF and mobile. Legacy persistent sources, partial/stale ranges, unsupported targets and compound sizes with mismatched native/web scaling retain the existing visual fallback. All 36 Windows runtime gates remain open.

## Normal input after selected Western font changes

Validated typed replacement now accepts whole ST records within a Western selection, including selections just changed to another Western family. Original selected deletion can remove that new FN and restore the surrounding font before insertion. The replacement string is encoded in the surviving font; the temporary ST glyph font does not route new input. When that font differs from the selected font, both must be supported Western charset-0 fonts. Explicit surviving FN/FS, full-grapheme boundaries, source signatures and complete input encoding remain required. Legacy/charset conversion is still guarded.

336 bounded original sequences combine selected FN or bold changes with WM_CHAR selected deletion, Normal preparation and pre-encoded insertion. They cover two persistent font IDs, four temporary stack slots, custom padding, EOF/interior, both directions and ordinary/stack-only/mixed selections. Formatted bytes/endpoints and replacement bytes/caret match the web model. Synthetic font/cache state, modeled chooser fields, 72-DPI and memory/UI substitutes remain. No native keyboard mapping, complete chooser lifecycle, font metrics or Windows rendering claim is made.

`test/family-selection-input.browser.mjs` covers three reproduced source-loss cases, surrounding Normal styling, smart punctuation/NBSP, Undo/Redo selection, whole-stack replacement, partial/stale/unrepresentable and restored-legacy guards, navigation invalidation, paste, Locked Keyboard, actual browser composition, web/PXC/PXP/recovery, Tibetan pagination, folios, PDF and mobile. Paste and composition still use their existing paths. All 36 original Windows runtime gates remain open.

### One-line field paste preflight

The shared field clipboard handler now stages HTML, internal glyph packets and plain-text replacement as well as RTF. It validates the selection belongs to the receiving editable field, normalizes the incoming one-line representation, and checks both incoming and combined field lengths before the browser insertion transaction. Empty normalized content does not delete selected text. The existing format precedence, trusted packet validation, external HTML provenance removal, receiving size and folio default-font wrapper remain intact. Successful insertion is still one browser Undo transaction; Apply/OK creates the document checkpoint.

This fixes reproduced web data-loss and invalid-draft cases. It does not assert Windows size limits, original clipboard delivery or runtime equivalence. No new binary experiment was necessary for this web validation repair; all 36 original runtime gates remain open. Partial field edits still do not promise native source retention for surviving changed runs.

### Formatted Windows-1251 replacement

A verified formatting selection may now be replaced by text mapped in its supported nonlegacy charset204 font. Both selected ordinary bytes and the complete input must map through the source alphabet. Whole temporary stacks may be removed, but their glyph font does not route new input. The deletion must leave explicit font/size state; a changed surviving Cyrillic font, ambiguous/stale endpoints, partial graphemes, implicit state and unrepresentable characters remain guarded. Paste, IME, Locked Keyboard and pending formatting keep their separate paths.

128 bounded original selected emphasis/compound-format → selected WM_CHAR deletion → Normal preparation → pre-encoded byte insertion sequences match web records, endpoints and caret. Formatting uses a synthetic charset204 font/cache table; chooser fields, memory/UI helpers and72DPI are modeled. The nonpending input path bypasses native font/keyboard routing. This verifies byte editing only, not keyboard translation, GDI metrics or original Windows runtime. Browser checks separately verify Unicode↔Windows-1251 encoding, style/history, temporary stacks, PXC/PXP/web/recovery, Tibetan pages, numbering, PDF and mobile.

### Copy shortcut preserves native position

Ctrl+C/Command+C without Alt/Shift now retain both the exact native format-code caret and a validated formatted-selection range. Copy does not change the logical selection or source. Previously keydown discarded these hints before the read-only copy handler, so the next edit could fall back to Unicode despite no intervening edit or movement. Existing source signatures and selection checks still validate the hints at use time; pointer movement, navigation, composition, modified variants and unsupported input keep their guards.

`test/copy-affinity.browser.mjs` reproduces four baseline source-loss cases and verifies subsequent typing, deletion, adjacent-code navigation, history, a real platform Copy event, exports/recovery, pagination, PDF and mobile. This is a browser event-lifecycle repair; no new original binary/runtime evidence or Windows clipboard parity is claimed.

### Document command shortcut affinity

Save and opening Print/Font now retain the precise native caret; Save, Print and Character Select also retain known formatted-selection endpoints. Font already preserved selected endpoints and Character Select already preserved collapsed positions. These keyboard paths now match the corresponding menus. Downloads and cancelled dialogs leave the source unchanged; Font Apply continues through its validated native transaction. Source signature, document identity and selection checks still run before reuse, and movement/composition/Alt variants invalidate affinity. Existing Shift variants accepted by the app remain accepted; Copy keeps its separate stricter modifier rule.

`test/dialog-shortcut-affinity.browser.mjs` compares both command modifiers at adjacent format codes and formatted selections, Font Apply versus menu, actual movement/unsupported modifiers, downloads, web/PXC/PXP/recovery, Tibetan pagination, numbering, PDF and mobile. This corrects browser keydown lifecycle behavior; no new original binary or Windows runtime claim is made.


### AltGraph command guard (2026-12-07)

Keyboard events explicitly reporting AltGraph now bypass application command
routing. Previously Control/Meta+B, U, Z, Shift+Z and Enter could toggle styles,
change history or insert a hard page break while that text-entry modifier was
active. Ordinary shortcuts, legacy Alt-only emphasis routing and actual input
events keep their existing paths. This relies on the browser's AltGraph flag;
it does not infer AltGraph from Control+Alt alone.

`test/altgraph-commands.browser.mjs` covers ten baseline command conflicts,
mapped commands with an independent AltGraph flag, ordinary shortcuts/history,
extended text input, composition, Tibetan source/exports/recovery, pagination,
numbering, PDF and mobile. Synthetic browser events establish the routing guard,
not physical Windows keyboard delivery or original accelerator parity.


### Selected Font family and size choices

The Font dialog no longer presents document defaults as the selected text’s
family and size. Both fields start at Unchanged for a noncollapsed selection;
choosing Unchanged again removes an unapplied family or size change. Applying
another property preserves those existing values. A caret still initializes
from its supported source, pending choice or visible style.

A bounded original dialog-argument check distinguishes these paths: selected
text supplies an empty face and zero height to ChooseFont, while the collapsed
path copies the scanned face and height. The selected endpoint scan still
supplies restoration state and color; it is not the initial family/size choice.
This is evidence of application arguments, not a Windows dialog screenshot or
proof of common-dialog display behavior. Original runtime verification remains
open. The web’s explicit Unchanged label expresses its partial-edit behavior.

`test/selection-font-dialog.browser.mjs` checks forward/backward selections,
Undo/download/refocus, mixed formatting, no-op OK, reverting pending choices,
effect-only and repeated Apply, family/size commits, native exports, caret
initialization and Tibetan pagination/PDF/mobile. Existing field editing and
source-eligibility guards remain in place.


### Explicit Regular on a selection

Selected Font weight starts at Unchanged. Previously the dialog displayed
Regular initially, so clicking that already selected option generated no change
and left selected bold text untouched. A real Regular click now records a
weight change; returning to Unchanged removes an unapplied weight choice.
Size-only changes preserve existing emphasis. Caret and Locked Font retain
explicit initial weights.

Eight bounded original scanner/hook/record-write comparisons cover initially
bold selections, Regular versus an empty style choice, both directions and an
end-of-body selection. The modeled Regular result removes bold only within the
selection; an empty style choice skips the weight change. Common-dialog control
text and its returned font structure were supplied, so these are binary
transaction checks, not actual Windows dialog or runtime verification.

`test/selected-regular.browser.mjs` covers real option clicks, keyboard Regular,
no-op/reverted choices, repeated Apply/Cancel and Undo/Redo, size-only choices,
eight original byte comparisons, native exports/reopen and Tibetan print/mobile.
