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

## Front-left endpoint spacing

The original front-left upper note starts 0.08 inch below its placement origin;
the lower note ends approximately 0.06 inch above the lower origin. The original
placement code truncates the horizontal-DPI products to integer device units and
subtracts the truncated measured lower-note advance from its starting coordinate.
At the web document's 96 CSS units per inch, the edge padding is 7 units above
and 5 below. Earlier builds used 9 for both. The lower note still uses its web
layout width to align its endpoint; original fractional advances and ink metrics
are not assumed equal to browser font metrics.

A new private check executes the complete original annotation placement routine
`404ea0–4051e0`, including its original x87 integer conversion. The drawing helper
is intercepted; font structures, widths, geometry and DPI are seeded. All 126
cases pass across six sets, seven DPI values (72–600) and three lower-note widths.
Front sets use the asymmetric padding; back-left notes retain centered placement.
This is stronger placement evidence than reading constants alone, but it does not
execute GDI, measure original fonts, prove callers supplied identical geometry or
verify Windows screenshots. Browser device-pixel ratio does not change the web
model's 96-unit document space. Arbitrary native-DPI rounding remains unverified.

`test/annotation-anchors.browser.mjs` checks all three front page types at two
sizes, asymmetric paper margins and squeezed boxes, DPR 1/2, web/native annotation
reopen, all 27 note directions, mobile controls and three-sheet PDF output.
The prior build reproduces the incorrect equal 9-unit padding. Other annotation
insets, optical baselines and Tibetan Font Adjustment remain separate open issues.
