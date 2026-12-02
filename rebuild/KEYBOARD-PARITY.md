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
| Stack resolver, `433420`, and caller | Resolution can change earlier bytes, replace an ordinary byte with a font-qualified stack record, or collapse such a record. | A stack transaction must cover replacement, insertion and font identity together. The complete resolver remains to be specified. |
| Sambhota preprocessing, `432140` | Maps 1/3 have distinct handling for space and punctuation; map 2 uses a separate translation table before the shared stateful path at `432490`. | A single generic Sambhota layout would be incorrect. |

Limited non-stacking examples cross-check the existing independent conversion
tables: TCC `q` → byte 33 → ཀ, `w` → byte 34 → ཁ, and space → byte 45 → ་.
These examples are **not a complete keyboard specification**. They do not
establish stack behavior, native font appearance or runtime equivalence.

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
