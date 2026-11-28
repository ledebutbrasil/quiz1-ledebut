#!/usr/bin/env python3
"""Verify the SHA and every published file against the artifact."""
import argparse
import json
import urllib.parse
import urllib.request
from pathlib import Path

from release import MANIFEST, sha256


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "Ledebut-Quiz-Deploy/1"})
    with urllib.request.urlopen(request, timeout=25) as response:
        return response.read()


def verify(base, site):
    expected = json.loads((site / MANIFEST).read_text("utf-8"))
    actual = json.loads(fetch(f"{base}/{MANIFEST}"))
    if actual != expected:
        raise ValueError("O manifesto público diverge do artefato.")
    for name, digest in expected["files"].items():
        uri = urllib.parse.quote(name, safe="/")
        if name.startswith(("public/", "quiz-")):
            uri = f"_releases/{expected['sha']}/{uri}"
        if sha256(fetch(f"{base}/{uri}")) != digest:
            raise ValueError(f"Hash incorreto para {name}.")
    if sha256(fetch(f"{base}/")) != expected["files"]["index.html"]:
        raise ValueError("A rota principal não entrega a versão esperada.")
    for route in ("pergunta-1", "comprar"):
        if sha256(fetch(f"{base}/{route}")) != expected["files"]["index.html"]:
            raise ValueError(f"A rota /{route} não entrega a versão esperada.")
    print(f"Release {expected['sha']} e {len(expected['files'])} arquivos verificados.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("base")
    parser.add_argument("site", type=Path)
    args = parser.parse_args()
    verify(args.base.rstrip("/"), args.site)
