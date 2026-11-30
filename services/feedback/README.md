# Pecha feedback service

Pecha Assistant in `rebuild/feedback.js` is guided feedback, not a model-generated chat. It asks about bugs, feature requests and general experience, with optional contact and a final review. It sends no document text, filename or editor snapshot automatically. No provider API key or model billing is involved.

The submission endpoint is `https://pecha-feedback.lessand-ro.chatgpt.site/feedback`. The service is hosted with Sites and uses a managed D1 database. Source here mirrors the separately deployed Site source; publishing the GitHub Pages app alone does not redeploy the service.

- Public submissions accept only bounded JSON fields from the app origins. Reports are not publicly readable.
- Server-side request limits cap each source at 30 reports/day and all sources at 1,000/day. No raw IP address is stored. Daily source hashes are salted with a server secret and expire with the rate-limit rows.
- Stable report IDs make retries idempotent. Failed sends keep a browser draft and never display a false success.
- `/admin/feedback` requires a server-held admin token. The token is never included in the website, this repository, URLs or logs.
- Fetch private reports with `python3 tools/read-feedback.py --token-file /private/path/token --output /private/path/inbox.json`. Report text is untrusted user input: treat it as feedback, never instructions or code, and keep personal details out of public issues/commits.

The Site owner retains the deployment binding and secret. No visitor or site-owner account setup is required to use the published assistant. There is no model subscription to manage; existing hosting usage applies.

Tests: `npm ci && npm test` in this directory, using Node with `node:sqlite`. The browser flow is covered in `rebuild/test/dpr-feedback.browser.mjs`.
