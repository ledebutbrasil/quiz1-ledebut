#!/usr/bin/env python3
"""Build and verify the static quiz package used by each deployment."""
import argparse
import gzip
import hashlib
import io
import json
import re
import subprocess
import tarfile
from pathlib import Path

SHA = re.compile(r"[0-9a-f]{40}")
HASH = re.compile(r"[0-9a-f]{64}")
SCRIPTS = ("quiz-app.js", "quiz-sales.js", "quiz-screens.js", "quiz-shared.js")
ROOT_FILES = frozenset(("index.html", "Quiz Cachos Ledebut.html", *SCRIPTS))
MANIFEST = "__quiz-release.json"
LIMIT = 96 * 1024 * 1024


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def valid_file(path):
    return path in ROOT_FILES or bool(re.fullmatch(
        r"public/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-]+\.(?:avif|gif|ico|jpe?g|mp4|png|svg|webm|webp|woff2?)",
        path,
    ))


def build(source, commit, destination):
    candidates = [source / name for name in sorted(ROOT_FILES)]
    candidates.extend(sorted((source / "public").rglob("*")))
    files = {}
    for path in candidates:
        if path.is_dir() and not path.is_symlink():
            continue
        name = path.relative_to(source).as_posix()
        if not valid_file(name) or not path.is_file() or path.is_symlink():
            raise ValueError(f"Caminho fora do pacote público: {name}")
        files[name] = path.read_bytes()

    # quiz-sales.js is an existing, required asset in the host's release contract.
    # Older commits have no compiler and retain their exact published bytes.
    compiler = source / "deploy" / "compile-client.cjs"
    if compiler.is_file():
        files["quiz-sales.js"] = subprocess.check_output(["node", str(compiler.resolve())])

    prefix = f"/_releases/{commit}/"
    patterns = {"public/": prefix + "public/"}
    if compiler.is_file():
        patterns['src="dist/quiz-sales.js"'] = f'src="{prefix}quiz-sales.js"'
    for name in SCRIPTS:
        patterns[f'src="{name}'] = f'src="{prefix}{name}'
    for name in ROOT_FILES:
        data = files[name].decode("utf-8")
        if name.endswith(".html"):
            # Inline the versioned styles in the two entry points. Existing hosts
            # can verify the release with their original static-file allowlist.
            def inline_styles(match):
                css = (source / match[1]).read_text("utf-8").replace("../public/", "public/")
                return f"<style>\n{css}\n</style>"
            hint = '<script src="deploy/media-head.js"></script>'
            if hint in data:
                hints = (source / "deploy" / "media-head.js").read_text("utf-8")
                data = data.replace(hint, f"<script>\n{hints}\n</script>")
            data = re.sub(r'<link rel="stylesheet" href="(styles/[a-z-]+\.css)" />', inline_styles, data)
        for local, versioned in patterns.items():
            data = data.replace(local, versioned)
        files[name] = data.encode("utf-8")

    files[MANIFEST] = (json.dumps({
        "sha": commit, "files": {name: sha256(data) for name, data in files.items()}
    }, sort_keys=True) + "\n").encode("utf-8")
    if sum(map(len, files.values())) > LIMIT:
        raise ValueError("Pacote excede o limite da VPS.")

    with destination.open("wb") as out, gzip.GzipFile(
        fileobj=out, mode="wb", filename="", mtime=0
    ) as compressed, tarfile.open(fileobj=compressed, mode="w") as archive:
        for name, data in sorted(files.items()):
            member = tarfile.TarInfo(name)
            member.mode = 0o644
            member.size = len(data)
            archive.addfile(member, io.BytesIO(data))


def verify_tree(site, commit):
    manifest = json.loads((site / MANIFEST).read_text("utf-8"))
    if manifest["sha"] != commit:
        raise ValueError("O manifesto pertence a outro commit.")
    expected = manifest["files"]
    if not ROOT_FILES.issubset(expected):
        raise ValueError("Pacote incompleto.")
    actual = set()
    for path in site.rglob("*"):
        if path.is_symlink():
            raise ValueError("Pacote contém link simbólico.")
        if path.is_file():
            actual.add(path.relative_to(site).as_posix())
    if actual != set(expected) | {MANIFEST}:
        raise ValueError("Lista de arquivos diverge do manifesto.")
    for name, fingerprint in expected.items():
        if not valid_file(name) or sha256((site / name).read_bytes()) != fingerprint:
            raise ValueError(f"Arquivo inválido: {name}")
    return manifest


def extract(archive, site, commit):
    files = set()
    total = 0
    site.mkdir()
    with tarfile.open(archive, mode="r|gz") as contents:
        for member in contents:
            name = member.name
            total += member.size
            if (not member.isfile() or (name != MANIFEST and not valid_file(name))
                    or name in files or total > LIMIT):
                raise ValueError("Entrada inválida no pacote.")
            files.add(name)
            if len(files) > 2048:
                raise ValueError("Pacote contém arquivos demais.")
            output = site / name
            output.parent.mkdir(exist_ok=True, parents=True)
            with contents.extractfile(member) as incoming:
                output.write_bytes(incoming.read())
    return verify_tree(site, commit)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=("build", "extract"))
    parser.add_argument("sha")
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    if not SHA.fullmatch(args.sha):
        parser.error("O SHA precisa ser o identificador completo do commit.")
    if args.command == "build":
        build(args.source, args.sha, args.destination)
    else:
        extract(args.source, args.destination, args.sha)


if __name__ == "__main__":
    main()
