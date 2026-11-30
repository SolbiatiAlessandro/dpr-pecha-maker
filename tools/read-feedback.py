"""Fetch the private feedback inbox without putting credentials in URLs or logs."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

parser = argparse.ArgumentParser()
parser.add_argument("--token-file", required=True, type=Path)
parser.add_argument("--output", required=True, type=Path, help="Private JSON inbox, never a public source directory")
args = parser.parse_args()
token = args.token_file.read_text().strip()
saved = json.loads(args.output.read_text()) if args.output.exists() else {"feedback": []}
records = {r["id"]: r for r in saved["feedback"]}
original = len(records)
cursor = max(((r["created"], r["id"]) for r in records.values()), default=("1970-01-01T00:00:00.000Z", ""))
for _ in range(100):
    url = "https://pecha-feedback.lessand-ro.chatgpt.site/admin/feedback?" + urlencode({"after": cursor[0], "after_id": cursor[1]})
    request = Request(url, headers={"Authorization": "Bearer " + token, "User-Agent": "PechaMaker-Feedback-Worker/1.0", "Accept": "application/json"})
    with urlopen(request, timeout=30) as response:
        batch = json.load(response)["feedback"]
    for record in batch:
        records[record["id"]] = record
    if not batch:
        break
    cursor = (batch[-1]["created"], batch[-1]["id"])
    if len(batch) < 200:
        break
args.output.parent.mkdir(parents=True, exist_ok=True)
temporary = args.output.with_suffix(".tmp")
temporary.touch(mode=0o600, exist_ok=True)
temporary.chmod(0o600)
temporary.write_text(json.dumps({"feedback": sorted(records.values(), key=lambda r: (r["created"], r["id"]))}, ensure_ascii=False, indent=2))
temporary.replace(args.output)
print(f"Private inbox updated: {len(records) - original} new reports, {len(records)} total.")
