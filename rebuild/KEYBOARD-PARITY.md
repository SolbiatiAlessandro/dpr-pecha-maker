# Original keyboard mapping: implementation boundary

Reviewed 2 December 2026 against PechaMaker 2.9. **TCC and Sambhota keyboard
mapping remain unimplemented. Original runtime verification remains OPEN.**
Normal/LOCKED Kbd selects the web insertion font. Unicode/system keyboard input,
native-file conversion and the converted legacy character palette are separate
features; none implements the original keyboard maps.

## Reference and confidence

The original guide §5.1 describes automatic keyboard selection by font, TCC1,
three Sambhota maps and disabling mapping for external keyboard software.
Dialog resources 121/122 corroborate the choices. Targeted static review of the
2.9 executable (SHA-256
`62c0f6c8bb885d29fa9391900a8e77b091372757f972fb8e46f2f301aca86560`)
identifies the paths below. Addresses identify evidence, not executable code
included in this repository. Proprietary binaries and mapping/stack tables are
not distributed here. Static findings do not establish Windows runtime results.

## Findings relevant to implementation

| Path | Static finding | Consequence |
| --- | --- | --- |
| Character routing, `41da34–41db81` | TCC handling depends on the current font slot and the TCC mapping flag. Sambhota routing checks Dedris-, Drutsa-, Khamdris-, Ume- and Ededris- prefixes and a separate map selection. | A Jomolhari replacement font or a recognized import mapping alone is insufficient to select an original keyboard mode. |
| TCC dispatcher, `433740` | Ordinary input uses a byte lookup. Special branches handle `#`, `$`, `*`, `C`, `b`, `g`, `n`, `h` and `j`. | Copying only a single-key lookup would omit required behavior. |
| Stack toggle, `4337af` | `h` changes stack state, clears counters and returns no character. | Stacking needs explicit state and reset rules. Typing `h` is not ordinary glyph insertion. |
| Preceding-vowel handling, `432ca0` | `*` can modify the preceding stored vowel and flag the input as consumed. Other paths insert a mark normally. | Implement a reversible edit to prior text; appending a mapped mark alone does not reproduce the stored stream. |
| Contextual vowels, `432d70` | `b`, `g` and `n` inspect preceding bytes and may choose an alternate byte. | Font/byte provenance and context are relevant even when Unicode conversion makes variants look equivalent. |
| Stack resolver, `433420`, and caller | Resolution can change earlier bytes, replace an ordinary byte with a font-qualified stack record, or collapse such a record. | A stack transaction must cover replacement, insertion and font identity together. The bounded resolver findings below do not yet specify the full editing transaction. |
| Sambhota preprocessing, `432140` | Maps 1/3 have distinct handling for space and punctuation; map 2 uses a separate translation table before the shared stateful path at `432490`. | A single generic Sambhota layout would be incorrect. |

Limited non-stacking examples cross-check the existing independent conversion
tables: TCC `q` → byte 33 → ཀ, `w` → byte 34 → ཁ, and space → byte 45 → ་.
These examples are **not a complete keyboard specification**. They do not
establish stack behavior, native font appearance or runtime equivalence.

## TCC resolver and cancellation contract

A further private check executed bounded x86 instructions from the fingerprinted
binary in Unicorn 2.1.4. It allowed only specified code ranges and imposed an
instruction limit. It did **not** run Windows, the application, imported APIs,
native file saving or rendering. The binary, extracted tables and harness remain
private. These results supplement static evidence; they are not original runtime
verification or a finished web keyboard implementation.

| State or transition | Bounded finding | Required check in the original application |
| --- | --- | --- |
| Start after `h` | The toggle resets the input count and previous-result flag. It leaves prefix memory in place; the first resolver call clears the four-byte suffix and normally records the first mapped byte for ordinary insertion. A byte-55 skip happens before that reset when the prior font-result flag is set; this edge case needs a sequence test. | Toggle twice, restart after cancellation, and verify that a previous stack cannot leak into a new one. |
| Resolve a prefix | `433490` scans 585 eight-byte entries, comparing a four-byte prefix. The first matching entry normally wins. Two explicit fifth-component forms select the following entry. | Exercise two-, three-, four- and five-component forms, including repeated bases and invalid continuations. |
| Result identity | A result may carry a font index and glyph byte. The resolver's return flag is retained across later calls; it is not simply a Unicode string or a success Boolean. | Check ordinary-byte → stack-record, stack-record → stack-record and stack-record → ordinary-byte edits and native save/reopen. |
| A-chung key `c` | Its mapped byte 55 can request an additional glyph. The fallback uses the saved base to choose bytes 162, 163 or 164; the existing independent conversion tables map all three to ཱ. The caller has a `c` completion path that clears mode and count. | Compare base-dependent placement and font/byte identity, not just converted text. Test `c` both with and without an active valid stack. |
| Implicit component | Two explicit prefix forms recursively add mapped byte 61. | Compare the resulting glyphs and following input against Windows. Do not infer a general transliteration rule. |
| Invalid continuation | A resolver miss outside its special cases clears stack mode and leaves the current mapped byte available to the caller. | Check the preceding stack, appended character, caret and undo together. |
| Common cancellation | `41b4a0` clears stack mode and reports whether it was active; it does not clear the input count or previous-result flag. Navigation, Insert/Delete and Backspace/Tab/Enter paths contain conditional branches that skip their normal action when this helper reports cancellation. Selection/modifier guards still apply. | Press each key once and twice during a stack. Confirm whether the first press only cancels and the second moves/edits. Include selections and modifiers. |

Limited resolver examples, **not complete typing tests**: after an initial
mapped `q`, a second `q` resolves to font index 1 / byte 33; `r` instead resolves
to font index 1 / byte 35. The independent TibetanMachineSkt1 conversion maps
these to ཀྐ and ཀྔ. The web must still implement the caller's stream replacement,
source identity and undo before these can become supported keyboard sequences.

Three comparisons in the resolver sign-extend an input byte and then compare
it with positive 223 (`433452`, `4335a9`, `4336a9`). None can match for any byte
value. Do not turn the apparent byte-223 branches into live behavior merely by
translating their constants. Intended behavior and compatibility treatment need
an original runtime comparison.

The private checks cover all 585 scanned table rows, all 256 first-input and
saved-base values, the two fifth-component and two recursive cases, all 256
values at each of the three signed comparisons, toggle/cancellation behavior,
and 13 statically decoded cancellation call sites: **1,886 bounded checks pass**.
The row checks seed resolver state directly; they do not prove that every row
is reachable through a real sequence. Full dispatcher integration, all event
reset paths, exact stream edits, source identity and Sambhota remain open.

## Native export record form

The native exporter now emits neutral font-qualified ST records for selected
Sanskrit glyphs and retains active TCC font slot 0. Bounded original dispatcher
and insertion-code checks produce the same six-byte record for repeated-base
stacks and the special `#`, `$` and `C` glyphs. Eleven private stream-sequence
checks execute the original routines with preallocated memory and a fixture
adapter for outer character insertion. No Windows API or application UI runs.

This fixes generated file structure, including body and annotation streams.
It does not implement the live keyboard state machine or preserve the original
source-byte choice of imported Unicode text. Full caller/event integration,
Windows opening/rendering and typing after reopening remain unverified.

## Required implementation and verification

1. Specify the full TCC stack transition/reset rules and all three Sambhota
   preprocessing/state paths. Keep source font/byte identity separate from
   converted Unicode. Document unsupported or ambiguous conversions.
2. Define how an explicitly selected web mapping coexists with original
   font-dependent activation. Do not automatically remap all Tibetan Unicode
   fonts. External IME/Keyman input must not be mapped twice.
3. Implement whole composition transactions with undo, selection replacement,
   backward/cross-page ranges, caret movement, deletion, font changes, mode
   changes, document replacement and cancellation.
4. Verify ordinary characters, shifted keys, stack toggle/repetition, valid and
   invalid stacks, contextual vowels, `*` after each eligible vowel, punctuation,
   special font-qualified stack records and each map's disabled state.
5. Compare each sequence with the original in a fixed Windows environment,
   including native save/reopen, converted text, pagination and PDF/print.
   Record OS, font versions, keyboard layout, DPI, zoom and printer settings.

The available web tests protect Unicode/IME input, locked font typing and legacy
palette insertion. Passing them cannot close the keyboard mapping gates. The
TCC Typeface and Sambhota Keymaps controls remain disabled until a coherent
implementation is ready for testing.
