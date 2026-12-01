# MakePecha

The landing page offers **Start a blank pecha**, **Choose a PDF**, and **See an example**. Built by Nalandabodhi under the guidance of Dzogchen Ponlop Rinpoche, by Alessandro Solbiati and Yudi Xia.

Create and edit traditional pecha documents in the modern web studio at **[makepecha.com](https://makepecha.com)**. Adjust typography, title/opening/body frames, numbering, annotations and print/PDF layout. The [DPR request checklist](rebuild/DPR-REQUESTS.md) records implemented requests and remaining limits. Full Windows compatibility is still in progress.

The original public **[PDF example](https://makepecha.com/classic/?sample)** and **[PDF import studio](https://makepecha.com/classic/)** remain available. The classic workflow also retains its earlier partial native PechaMaker importer. The modern editor uses its own `.pecha-web` format.

Documents stay in the browser. The **MakePecha Assistant** is a guided feedback conversation: only a report explicitly sent by the visitor is stored privately. It does not use a generative model or require provider signup/API keys. See [feedback operations](services/feedback/README.md).

## Working on it

```bash
python3 tools/build-production.py  # welcome page + modern studio + preserved PDF example
python3 -m http.server 8766 --bind 127.0.0.1
SITE_URL=http://127.0.0.1:8766/docs/ node rebuild/test/landing.browser.mjs
BASE_URL=http://127.0.0.1:8766/docs/rebuild/ node rebuild/test/dpr-feedback.browser.mjs
```

GitHub Pages serves `main:/docs`. [Modern studio development](rebuild/README.md) describes the broader test suite. The production builder refreshes the classic importer from shared parser sources before packaging both studios. `tools/build.py` writes only `classic/index.html`; the production builder also renders its welcome page at the site root.

`rebuild/` contains the modern editor; `classic/` preserves the previously published PDF workflow. `src/` and `SPEC.md` retain the original web implementation and shared parsers. `node test/engine.test.js` tests that older engine.

Credits and licences are in `NOTICE.md`.
