# Annotation reading direction

Side annotations read downward on the left and upward on the right. This applies
to inside and outside notes in all six Title/Fancy/Body front/back sets. Front-left
upper and lower notes keep their respective endpoint anchors. Screen and print
use the same renderer; the correction changes no saved annotation text, font,
source glyph records, inset or size.

## Original evidence

Targeted inspection of PechaMaker 2.9 maps annotation LOGFONT structures to the
original save labels in `4080e8–4083ad`: inside-left `523df8`, inside-right
`5235b8`, outside-left `522d78`, outside-right `522538`, with a per-set stride
of `15c`. The initializer at `415df2–415e1e` writes escapement 2700 to both left
positions and 900 to both right positions. These angles apply to every set.
The drawing caller at `404eb3–4051df` supplies those structures to `403f60`.
The run-advance branch at `404098–4040d2` adds the measured advance to screen Y
for 2700 and subtracts it for 900, independently confirming reading direction.

A private bounded execution checks the six original angle-assignment blocks
and twelve seeded advance cases (0, 1, 12.5 and 96 units at 0, 900 and 2700).
All 18 checks pass. Font measurement, GDI, the full initializer, Windows UI and
physical rendering are not executed. No proprietary binary or extracted table
is distributed. These are instruction-level findings, not original runtime
verification or exact font-metric equivalence.

## Web verification and limits

Browser checks measure first/last character positions, side and midpoint/endpoint
anchors in all 27 rendered note fields. They cover rich Tibetan/Latin text,
retained native glyph aliases, web and native annotation round trips, Cancel,
Apply, undo/redo, ordinary mode, mobile controls and three-sheet PDF output.
The preceding build reproduces the incorrect upward left-side direction.
Existing annotation, clipboard, native-file and print regressions remain covered.

Exact original insets, optical baseline alignment, fonts, physical printing and
Windows screenshots remain open. The investigation began with Tibetan Font
Adjustment, but did not establish a new annotation-specific baseline rule;
annotation adjustment remains unchanged. Body-text adjustment and DPR text-name
orientation are separate behaviors. All 36 original Windows runtime gates remain
OPEN.
