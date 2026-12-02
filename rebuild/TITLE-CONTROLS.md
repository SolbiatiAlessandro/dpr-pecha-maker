# Title controls: unresolved original availability

Reviewed 2 December 2026 against the installed PechaMaker 2.9 executable. These are **static findings, not original runtime verification**. The web editor does not expose either control. Their labels alone do not establish a usable original workflow.

| Original Title-page control | Dialog resource state | Traced behavior | Remaining verification |
| --- | --- | --- | --- |
| Auto Adjust (1097) | Hidden and disabled | Its click handler reads the checkbox and enables/disables the top-margin controls. Direct references to its state cover initialization and dialog bookkeeping; no automatic layout calculation was found in this trace. | Whether a supported runtime path exposes it, what adjustment it performs, and whether any setting persists. |
| Make Second Title Page Blank (1089) | Visible and disabled | The checkbox state reaches a conditional drawing skip when the page record has number 2 and type 0. This does not establish blank-page insertion, text reflow or a usable checkbox. | Actual availability, which content is suppressed, page/print behavior and persistence. |

Resource styles are `0x48010003` and `0x58010003`, respectively: both contain the disabled flag; only the latter contains the visible flag. The Title dialog initializes and reads both checkboxes. The reviewed direct control references did not reveal an enabling/showing path for either checkbox. Indirect behavior remains possible and requires runtime observation.

No native file field or automatic spacing formula was established for these controls. Dialog Apply/Cancel snapshots are not evidence of file persistence. Existing manual top-margin, line-height and title-page-count controls remain available in the web editor.

The acceptance procedure is to capture the original Title tab in a fresh document and representative saved documents, record whether these controls are present/enabled, and compare any reachable effects on editing, pagination, saved copies and printing. Do not force-enable hidden/disabled native controls and treat that as normal application behavior. Do not implement an invented centering formula or insert a blank leaf from these labels.

UI-11 and UI-12 in the [complete workflow inventory](SCREEN-MAP.md) remain open. This investigation qualifies an uncertainty; it does not complete a feature or close an original Windows verification gate.
