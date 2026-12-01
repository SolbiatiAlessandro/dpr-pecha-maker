"""Publish the MakePecha welcome page, modern studio and preserved PDF workflow."""
from pathlib import Path
import shutil
import subprocess
import sys
from build import render_page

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
# The welcome page uses the existing PDF/example workflow in the same tab.
# Its PDF reader and OCR assets must also resolve at the root on a fresh build.
shutil.copytree(root / "classic/vendor", dest / "vendor", dirs_exist_ok=True)
(dest / "index.html").write_text(render_page("./"), encoding="utf-8")
print("Production ready in docs/")
