# MakePecha

The landing page offers **Start a blank pecha**, **Choose a PDF**, and **See an example**. Built by Nalandabodhi under the guidance of Dzogchen Ponlop Rinpoche, by Alessandro Solbiati and Yudi Xia.

Create and edit traditional pecha documents in the modern web studio at **[makepecha.com](https://makepecha.com)**. Adjust typography, title/opening/body frames, numbering, annotations and print/PDF layout. The [DPR request checklist](rebuild/DPR-REQUESTS.md) records implemented requests and remaining limits. Full Windows compatibility is still in progress.

The original public **[prayer example](https://makepecha.com/rebuild/?sample)** and **[PDF import](https://makepecha.com/rebuild/?upload)** now use the same modern editor as blank documents. PDF text extraction and Tibetan OCR run in the browser. The old public editor has been retired; `/classic/` URLs redirect. The modern editor saves `.pecha-web` files.

Documents stay in the browser. The **MakePecha Assistant** is a guided feedback conversation: only a report explicitly sent by the visitor is stored privately. It does not use a generative model or require provider signup/API keys. See [feedback operations](services/feedback/README.md).

## Working on it

```bash
python3 tools/build-production.py  # welcome page + modern studio + preserved PDF example
python3 -m http.server 8766 --bind 127.0.0.1
SITE_URL=http://127.0.0.1:8766/docs/ node rebuild/test/landing.browser.mjs
BASE_URL=http://127.0.0.1:8766/docs/rebuild/ node rebuild/test/dpr-feedback.browser.mjs
```

GitHub Pages serves `main:/docs`. [Modern studio development](rebuild/README.md) describes the broader test suite. The production builder packages `landing/`, the modern editor, shared PDF/OCR assets and redirects. `tools/build.py` builds the old reference UI locally only. Design proposals live separately under `/designs/`.

`rebuild/` contains the modern editor; `classic/` retains the old reference source and vendored PDF/OCR libraries; its UI is not published. `src/` and `SPEC.md` retain the original web implementation and shared parsers. `node test/engine.test.js` tests that older engine.

Credits and licences are in `NOTICE.md`.
