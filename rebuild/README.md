# Original desktop workflow rebuild

A separate, independently written UI and direct editor for the original Windows PechaMaker workflow. This is a review branch, not the production app. The previous `src/app.js`, its UI, and `docs/index.html` are unchanged.

Run from the repository root:

```sh
python3 -m http.server 8766 --bind 127.0.0.1
# Open http://127.0.0.1:8766/rebuild/
```

For the synthetic demonstration, choose **Help → Open synthetic example (rebuild)**. Type and select directly inside the pecha. Use the toolbar or **Format → Font**, and **Pecha → Layout Controls**. **File → Save** downloads `.pecha-web` files. **File → Print** uses the browser print dialog, including Save as PDF. Native `.pxp` files are not yet connected to this editor.

```sh
npm ci --prefix rebuild
node rebuild/test/editor.browser.mjs
```

The browser suite uses installed Chrome, runs against the server above, and writes screenshots/PDFs under ignored `rebuild/test-output/`. `BASE_URL` can override the URL.

## Evidence and scope

The primary visual reference is the installed PechaMaker **2.0** User's Guide, especially figures 1–3, 6–14, and the 2.9 executable's menu/dialog labels. The older downloadable guide is version 1.14. Source evidence was inspected privately; neither original screenshots, proprietary executable assets, decompiled code, nor user documents are included here. Icons are independently drawn SVG. The existing independently implemented `src/folio.js` is reused for Unicode number words; the previous UI/layout engine is not used.

This is not verified runtime parity with Windows 2.9. [SCREEN-MAP.md](SCREEN-MAP.md) separates implemented interactions from unfinished surfaces and assumptions. Browser rendering, Unicode fonts, and PDF metrics differ from the original GDI/legacy fonts. The web file format is deliberately distinct from PXP.

## Current review screenshots

These are synthetic examples rendered by the rebuild, not original PechaMaker screenshots.

![Direct visual editor](review/direct-editor.png)

![Original-style layout controls](review/layout-controls.png)

![Selected rich text across compact pecha pages](review/selected-text.png)

## Rebuild demo and regression checks

The separate review demo is https://pechamaker-rebuild-demo.lessand-ro.chatgpt.site (owner-private; sign in with the owning ChatGPT account). Production remains separate. `?demo` opens synthetic content; the ordinary route opens an empty document.

Run the original browser suite and the targeted regressions from the repository root with the local server running:

```sh
node rebuild/test/editor.browser.mjs
node rebuild/test/editor-boundaries.cjs
node rebuild/test/validation-regressions.cjs
node rebuild/test/placement-regressions.cjs
```

The boundary suite checks Latin/Tibetan Enter, blank paragraphs, soft line breaks and explicit page breaks. The validation suite checks invalid Apply values and Cancel. Placement checks margin-anchored four-up/two-up, centered single-page and top single-page output. These are web/reference-document checks, not Windows runtime equivalence.

`python3 tools/build-rebuild-demo.py /absolute/path/to/dist` packages only the rebuild runtime, folio helper and public fonts for the separate demo. It excludes tests, reference files, private material and the old UI.
