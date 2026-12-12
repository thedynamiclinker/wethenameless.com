"""Package an exported We Pages artifact for both Cloudflare accounts."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
import tempfile

SOURCE = Path(__file__).resolve().parent
VIDEO = "include/root-enterprise/spread-sheet-music.mp4"
PART_SIZE = 20 * 1024 * 1024
MEDIA_DIR = "_root-media"


def hashes(tree):
    return {
        path.relative_to(tree).as_posix(): sha256(path.read_bytes()).hexdigest()
        for path in sorted(tree.rglob("*")) if path.is_file()
    }


def worker_account(value):
    if not re.fullmatch("[a-f0-9]{32}", value):
        raise argparse.ArgumentTypeError("Expected a Cloudflare account ID")
    return value


def build(pages, output, com_account, org_account):
    if output.exists() or output.is_symlink() or output.resolve().is_relative_to(pages):
        raise ValueError("Use a new output directory outside the Pages artifact")
    if not (pages / "index.html").is_file() or any(path.is_symlink() for path in pages.rglob("*")):
        raise ValueError("Expected a complete Pages artifact without symlinks")
    source = json.loads((pages / "root-source.json").read_text())
    video = (pages / VIDEO).read_bytes()
    digest = sha256(video).hexdigest()
    worker = (SOURCE / "worker.mjs").read_bytes()
    if not (digest.encode() in worker and
            f"const videoSize = {len(video)};".encode() in worker and
            f"const partSize = {PART_SIZE};".encode() in worker):
        raise ValueError("The video or its Worker settings changed")
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        release = Path(temp) / "release"
        assets = release / "site"
        shutil.copytree(pages, assets)
        (assets / VIDEO).unlink()
        parts = {}
        for index, offset in enumerate(range(0, len(video), PART_SIZE)):
            data = video[offset:offset + PART_SIZE]
            name = f"{MEDIA_DIR}/{digest}/{index}.bin"
            part = assets / name
            part.parent.mkdir(parents=True, exist_ok=True)
            part.write_bytes(data)
            parts[name] = sha256(data).hexdigest()
        actual = hashes(assets)
        expected = hashes(pages)
        del expected[VIDEO]
        if actual != (expected | parts):
            raise ValueError("Cloudflare assets differ from the input")
        (release / "worker.mjs").write_bytes(worker)
        cfg = json.loads((SOURCE / "wrangler.jsonc").read_text())
        for suffix, name, account, routes in (
            ("com", "wethenameless-site", com_account, []),
            ("org", "the-book-of-we-site", org_account, []),
            ("org-bind", "the-book-of-we-site", org_account,
             [{"pattern": "the-book-of-we.org", "custom_domain": True}]),
        ):
            target = cfg | {"name": name, "routes": routes}
            if account:
                target["account_id"] = account
            (release / f"wrangler.{suffix}.jsonc").write_text(json.dumps(target, indent=2) + "\n")
        manifest = {
            "source": source, "asset_hashes": actual, "worker_sha256": sha256(worker).hexdigest(),
            "media": {"path": VIDEO, "bytes": len(video), "sha256": digest, "part_size": PART_SIZE, "parts": parts},
        }
        (release / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
        if output.exists() or output.is_symlink():
            raise FileExistsError(output)
        release.rename(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pages_artifact", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--com-account", type=worker_account)
    parser.add_argument("--org-account", type=worker_account)
    args = parser.parse_args()
    build(args.pages_artifact.resolve(), args.output.absolute(), args.com_account, args.org_account)


if __name__ == "__main__":
    main()
