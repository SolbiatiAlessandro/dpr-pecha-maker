"""Publish the welcome page and one modern editor for every entry point."""
from pathlib import Path
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
dest = root / "docs"
subprocess.run([sys.executable, str(root / "tools/build-rebuild-demo.py"), str(dest)], check=True)
for name in ("DPR-REQUESTS.md", "COMPATIBILITY.md"):
    source = root / "rebuild" / name
    if source.exists(): shutil.copy2(source, dest / "rebuild" / name)
(dest / ".nojekyll").touch()
(dest / "CNAME").write_text("makepecha.com\n")
(dest / "landing").mkdir(exist_ok=True)
for name in ("app.js", "style.css"):
    shutil.copy2(root / "landing" / name, dest / "landing" / name)
(dest / "landing/index.html").unlink(missing_ok=True)
shutil.copy2(root / "landing/index.html", dest / "index.html")
shutil.copytree(root / "designs", dest / "designs", dirs_exist_ok=True)
print("Production ready in docs/")
