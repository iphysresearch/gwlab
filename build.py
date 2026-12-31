"""Build the static site from the pinned, published inputs using only Python 3.9+."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import shutil
import tempfile

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
STATIC = ROOT / "static"
REFERENCE = ROOT / "reference"
LEGACY = Path("legacy/gwlab-v1.7.html")
INCLUDE = re.compile(rb"@@(include|base64)\(([A-Za-z0-9_./-]+)\)@@")


def expand(name, stack=()):
    """Insert original bytes without reformatting, decoding or normalizing data."""
    path = (SRC / name).resolve()
    if not path.is_relative_to(SRC) or path in stack:
        raise ValueError(f"Unsafe or recursive include: {name}")
    data = path.read_bytes()
    if b"@@include(" not in data and b"@@base64(" not in data:
        return data

    def insert(match):
        source = match[2].decode("ascii")
        if match[1] == b"base64":
            binary = (SRC / source).resolve()
            if not binary.is_relative_to(SRC):
                raise ValueError(f"Unsafe binary include: {source}")
            return base64.b64encode(binary.read_bytes())
        return expand(source, stack + (path,))

    return INCLUDE.sub(insert, data)


def copy_public(out):
    """Copy the public shell. Skip editor metadata and never follow symlinks."""
    for p in sorted(STATIC.rglob("*")):
        rel = p.relative_to(STATIC)
        if p.is_symlink():
            raise ValueError(f"Symlink in public tree: {rel}")
        if not p.is_file() or any(part.startswith(".") for part in rel.parts):
            continue
        dest = out / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(p, dest)


def pin_baseline(out):
    """Retain the previous manifest only if all published bytes match it."""
    release = json.loads((REFERENCE / "RELEASE.json").read_bytes())
    expected = {f["path"]: f["sha256"] for f in release["files"]}
    found = {p.relative_to(out).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
             for p in out.rglob("*") if p.is_file()}
    changed = [p for p in sorted(expected.keys() | found.keys())
               if expected.get(p) != found.get(p)]
    if changed:
        raise ValueError("Baseline mismatch: " + ", ".join(changed))
    for name in ("MANIFEST.sha256", "RELEASE.json", "ROLLBACK.json"):
        shutil.copyfile(REFERENCE / name, out / name)


def assemble(out, baseline=False):
    copy_public(out)
    legacy = out / LEGACY
    legacy.parent.mkdir(parents=True, exist_ok=True)
    html = expand("workspace.html").decode("utf-8")
    if baseline or not (ROOT / "augment.py").is_file():
        legacy.write_bytes(html.encode("utf-8"))
        pin_baseline(out)
        return
    import augment
    html = augment.apply(html, out)
    legacy.write_bytes(html.encode("utf-8"))
    if hasattr(augment, "finalize"):
        augment.finalize(out)


def build(out, baseline=False):
    if not baseline and (ROOT/'PAGES_BUILD.json').exists():
        from materialize import restore
        return restore(out)
    out = out.resolve()
    if ROOT.is_relative_to(out) or any(out.is_relative_to(p) for p in (SRC, STATIC, REFERENCE)):
        raise ValueError("Output must be separate from the source tree")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        stage = Path(tmp)
        assemble(stage, baseline)
        if out.exists():
            # Avoid silently publishing stale assets or deleting user files.
            stale = [p for p in out.rglob("*") if p.is_symlink() or
                     (p.is_file() and not (stage / p.relative_to(out)).is_file())]
            if stale:
                raise ValueError(f"Choose an empty output directory. Unmanaged file: {stale[0]}")
        shutil.copytree(stage, out, dirs_exist_ok=True)
    print(f"Built {sum(p.is_file() for p in out.rglob('*'))} files in {out}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path("dist"))
    parser.add_argument("--baseline", action="store_true",
                        help="Check the NR24 reference without the optional release overlay")
    args = parser.parse_args()
    build(args.out, args.baseline)
