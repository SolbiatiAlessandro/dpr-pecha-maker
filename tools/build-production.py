"""Publish the modern studio and preserve the public PDF example/import studio."""
from pathlib import Path
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
dest = root / "docs"
subprocess.run([sys.executable, str(root / "tools/build.py")], check=True)
subprocess.run([sys.executable, str(root / "tools/build-rebuild-demo.py"), str(dest)], check=True)
shutil.copytree(root / "classic", dest / "classic", dirs_exist_ok=True)
for name in ("DPR-REQUESTS.md", "COMPATIBILITY.md"):
    source = root / "rebuild" / name
    if source.exists(): shutil.copy2(source, dest / "rebuild" / name)
(dest / ".nojekyll").touch()
(dest / "CNAME").write_text("makepecha.com\n")
(dest / "index.html").write_text('''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PechaMaker</title><script>location.replace((new URLSearchParams(location.search).has('sample')?'classic/':'rebuild/')+location.search+location.hash)</script></head><body><p><a href="rebuild/">Open PechaMaker</a> · <a href="classic/?sample">PDF example</a> · <a href="classic/">Import a PDF</a></p></body></html>''')
print("Production ready in docs/")
