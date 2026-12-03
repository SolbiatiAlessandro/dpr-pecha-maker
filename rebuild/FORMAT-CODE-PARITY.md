# Exposed format-code editing contract

Expose Format Codes remains unavailable. The existing navigation scan reports
effective styles and retained ST glyph records; it cannot recover an original
ordered command stream. This document specifies the next implementation gate,
not a completed feature or Windows parity claim.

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

Start with lossless token retention and save/reopen tests, then implement caret
affinity and deletion. Do not enable Expose Mode from the effective-style scan.
