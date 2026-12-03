"""Copy only the rebuild runtime and its public assets into a static demo."""
from pathlib import Path
import argparse
import shutil
parser = argparse.ArgumentParser()
parser.add_argument("output", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
dest = args.output.resolve()
if dest == root:
    parser.error("Choose an output directory, not the source repository root.")
(dest / "rebuild").mkdir(parents=True, exist_ok=True)
(dest / "src").mkdir(exist_ok=True)
for path in (root / "rebuild").iterdir():
    if path.suffix in (".js", ".css", ".html"):
        shutil.copy2(path, dest / "rebuild" / path.name)
shutil.copytree(root / "fonts", dest / "fonts", dirs_exist_ok=True)
for name in ("folio.js", "images.js", "rtf.js", "dct.js", "pxp.js", "legacy-table.js", "legacy-fonts.js", "legacy-characters.js", "legacy-table.LICENSE", "pdfread.js", "sample.js"):
    shutil.copy2(root / "src" / name, dest / "src" / name)
shutil.copy2(root / "NOTICE.md", dest / "NOTICE.md")
# Old public links open the same modern editor. The old implementation remains
# in source for compatibility research, but is no longer a published interface.
if (dest / "classic").exists(): shutil.rmtree(dest / "classic")
(dest / "classic").mkdir()
(dest / "classic/index.html").write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><title>MakePecha</title><script>location.replace('../rebuild/?'+(new URLSearchParams(location.search).has('sample')||new URLSearchParams(location.search).has('demo')?'sample':'upload'))</script><a href="../rebuild/">Open MakePecha</a></html>''')
shutil.copytree(root / "classic/vendor", dest / "vendor", dirs_exist_ok=True)
if (root / "rebuild/DPR-REQUESTS.md").exists():
    shutil.copy2(root / "rebuild/DPR-REQUESTS.md", dest / "rebuild/DPR-REQUESTS.md")
(dest / "index.html").write_text('<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=rebuild/?demo"><title>PechaMaker Rebuild Demo</title></head><body><a href="rebuild/?demo">Open PechaMaker rebuild demo</a></body></html>')
print(dest)
