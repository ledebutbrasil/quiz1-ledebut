#!/usr/bin/env python3
"""Restricted SSH receiver. Install with bootstrap.sh on the quiz server."""
import fcntl
import hashlib
import json
import os
import shutil
import sys
import tempfile
import urllib.request
from pathlib import Path

from release import HASH, LIMIT, SHA, MANIFEST, extract, verify_tree

BASE = Path("/srv/quiz-ledebut")
WEB_RELEASES = Path("/opt/apps/quiz-ledebut/_releases")
STAGE_URL = "http://127.0.0.1:18881"


def package_hash(directory, sha):
    value = (directory / "releases" / sha / "archive.sha256").read_text().strip()
    if not HASH.fullmatch(value):
        raise ValueError("Checksum salvo inválido.")
    return value


def require_release(directory, sha, expected=None):
    stored = package_hash(directory, sha)
    if expected is not None and expected != stored:
        raise ValueError("O pacote não corresponde ao SHA-256 aprovado.")
    release = directory / "releases" / sha
    verify_tree(release / "site", sha)
    return release


def upload(directory, sha, expected):
    with tempfile.TemporaryDirectory(prefix="incoming-", dir=BASE) as working:
        working = Path(working)
        package = working / "quiz.tar.gz"
        digest = hashlib.sha256()
        size = 0
        with package.open("wb") as out:
            while True:
                block = sys.stdin.buffer.read(262144)
                if not block:
                    break
                size += len(block)
                if size > LIMIT:
                    raise ValueError("Pacote excede o limite.")
                digest.update(block)
                out.write(block)
        if digest.hexdigest() != expected:
            raise ValueError("Checksum inválido no pacote recebido.")
        dest = directory / "releases" / sha
        if dest.exists():
            require_release(directory, sha, expected)
            return
        unpacked = working / "release"
        unpacked.mkdir()
        unpacked.chmod(0o755)
        extract(package, unpacked / "site", sha)
        (unpacked / "archive.sha256").write_text(expected + "\n")
        unpacked.rename(dest)


def copy_release(staging, production, sha, expected):
    src = require_release(staging, sha, expected)
    dest = production / "releases" / sha
    if dest.exists():
        require_release(production, sha, expected)
        return
    with tempfile.TemporaryDirectory(prefix="promote-", dir=BASE) as working:
        copy = Path(working) / "release"
        shutil.copytree(src, copy)
        copy.rename(dest)


def active(directory):
    production = directory.name == "production"
    path = (WEB_RELEASES if production else directory) / "current"
    if not path.is_symlink():
        return None
    target = Path(os.readlink(path))
    sha = target.name if production else target.parent.name
    if not SHA.fullmatch(sha):
        raise ValueError("Ponteiro ativo inválido.")
    return sha


def switch(directory, sha):
    previous = active(directory)
    production = directory.name == "production"
    pointer_dir = WEB_RELEASES if production else directory
    if production:
        destination = pointer_dir / sha
        if not destination.exists():
            with tempfile.TemporaryDirectory(prefix="web-release-", dir=BASE) as working:
                release = Path(working) / "site"
                shutil.copytree(directory / "releases" / sha / "site", release)
                verify_tree(release, sha)
                release.rename(destination)
        verify_tree(destination, sha)
    if previous != sha:
        with tempfile.TemporaryDirectory(prefix="switch-", dir=BASE) as working:
            link = Path(working) / "current"
            link.symlink_to(sha if production else f"releases/{sha}/site", target_is_directory=True)
            os.replace(link, pointer_dir / "current")
    return previous


def check_staging(sha):
    with urllib.request.urlopen(f"{STAGE_URL}/{MANIFEST}", timeout=8) as reply:
        served = json.load(reply)
    if served.get("sha") != sha:
        raise ValueError("O Nginx de staging serviu outro commit.")
    with urllib.request.urlopen(f"{STAGE_URL}/", timeout=8) as reply:
        if f"/_releases/{sha}/quiz-sales.js".encode() not in reply.read():
            raise ValueError("A página de staging não aponta para o release.")
    with urllib.request.urlopen(f"{STAGE_URL}/_releases/{sha}/quiz-sales.js", timeout=8) as reply:
        if hashlib.sha256(reply.read()).hexdigest() != served["files"]["quiz-sales.js"]:
            raise ValueError("O script servido em staging não passou na checagem.")


def main():
    role = sys.argv[1]
    args = os.environ.get("SSH_ORIGINAL_COMMAND", "").split()
    allowed = {"stage": {"stage", "rollback", "status"}, "production": {"promote", "rollback", "status"}}
    if not args or args[0] not in allowed.get(role, ()):
        raise ValueError("Operação não autorizada para esta chave.")
    command = args[0]
    expected_parts = {"status": 1, "rollback": 2, "stage": 3, "promote": 3}[command]
    if len(args) != expected_parts:
        raise ValueError("Número de argumentos inválido.")
    sha = args[1] if len(args) > 1 else None
    expected = args[2] if len(args) > 2 else None
    if (sha and not SHA.fullmatch(sha)) or (expected and not HASH.fullmatch(expected)):
        raise ValueError("Identificador de release ou checksum inválido.")

    stage = BASE / "staging"
    production = BASE / "production"
    target = stage if role == "stage" else production
    with (BASE / "deploy.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if command == "status":
            print(json.dumps({"sha": active(target)}))
            return
        if command == "stage":
            upload(stage, sha, expected)
        elif command == "promote":
            copy_release(stage, production, sha, expected)
        require_release(target, sha, expected)
        previous = switch(target, sha)
        if role == "stage":
            try:
                check_staging(sha)
            except Exception:
                if previous:
                    switch(target, previous)
                else:
                    (target / "current").unlink()
                raise
        print(json.dumps({"sha": sha, "previous": previous}, sort_keys=True))


if __name__ == "__main__":
    try:
        main()
    except (IndexError, KeyError, OSError, ValueError) as error:
        print(f"Deploy do quiz: {error}", file=sys.stderr)
        sys.exit(1)
