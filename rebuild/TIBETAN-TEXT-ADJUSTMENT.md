# Bounded Tibetan text adjustment

Format → Line → Tibetan Font Adjustment now moves compatible imported TCC text
as well as opted-in inline and yi-go images. Positive inches raise glyphs;
negative values lower them. It applies in Pecha, ordinary and Wrap views and in
print. This is partial functional support, not a Windows visual-parity claim.

## Supported source identity

The text path requires a validated mapped glyph run from TibetanMachine,
TibetanClassic or TibetanChogyal, including each family's Skt1–4 faces, with
charset 0. Names match case-insensitively. Same-named charset-2/204 runs, the
TibetanClassicSkt alias, other families and Unicode-only Jomolhari text do not
qualify. A display font alone does not establish original source identity.
Invalid or edited provenance is never used to classify text.

The original guide §5.3.2 describes a document-wide raise for recognized Tibetan
fonts. Bounded original classification at `432c20` compares the font name and
charset, storing a nonzero recognition index. Paint paths `4057d8–40580a` and
`413da1–413dce` gate subtraction of the device offset on that index. The native
TibFontAdj value and inches-to-device conversion were traced separately; image
adjustment already uses the same value in the web editor.

A private experiment passes 96 original registration/classification cases for the
supported names, case variations, charsets and negative controls, plus 15 seeded
paint-offset cases covering both paths and positive/zero/negative device offsets.
Font enumeration and allocation are substituted; no GDI, Windows UI, installed
font metrics or real DPI conversion runs. The fingerprinted binary remains private.
These observations do not establish exact original rendered baselines.

## Rendering and editing

The offset is temporary relative positioning on an existing source span, before
pagination. It changes neither horizontal advance nor line-box height. Normal
HTML sanitization removes the temporary attributes and positioning from saved or
exported content. Existing byte aliases and token IDs remain unchanged.

Line analysis subtracts the paint offset when grouping logical baselines. This
keeps mixed Tibetan/Latin text on one logical line for Rinchen Pung and Dzog Thik.
Dzog Thik still measures the painted descent when positioning the end mark.
Print copies the same view offset. Native files retain the global adjustment
setting rather than embedding this display effect as character formatting.

Tests cover all 15 supported faces, recognition guards, signed offsets, ordinary
and Wrap views, source preservation, history, native typing/formatting, clipboard,
save/reopen, PXC/PXP exports, line analysis, end-mark geometry, pagination,
numbering, PDF and mobile output. Image adjustment remains independently tested.

Other original recognized families, source-free Unicode text, annotation-specific
placement, native font appearance, device rounding and physical print comparison
remain open. TCC Typeface switching and TCC/Sambhota keyboard maps remain disabled;
this feature does not implement them. All original Windows runtime gates remain
OPEN.
