#!/usr/bin/env python3
"""Mesure reproductible du parcours public, avec pic cgroup v2 si Docker est fourni."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import statistics
import subprocess
import time
from urllib.request import urlopen


PATHS = (
    "/", "/assets/delta-ebre.webp", "/collection", "/objet/rosee", "/defis/cgi",
    "/defis/brandak", "/defis/frugal-ai", "/defis/red-bull",
    "/assets/catalogue.json", "/assets/cartels/rosee.jpg", "/sw.js",
)


def fetch(base_url, path):
    start = time.perf_counter()
    with urlopen(base_url.rstrip("/") + path, timeout=10) as response:
        if response.status != 200 or not response.read():
            raise ValueError(f"Réponse inattendue pour {path}: {response.status}")
    return round((time.perf_counter() - start) * 1000, 2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://localhost:8080")
    parser.add_argument("--visiteurs", type=int, default=10)
    parser.add_argument("--tours", type=int, default=2)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--conteneur", help="Nom ou ID d’un conteneur Docker sur cgroup v2")
    group.add_argument("--pid", type=int, help="PID du serveur PHP local sous Linux")
    parser.add_argument("--rapport", type=Path, help="Fichier de sortie dans le dossier courant")
    args = parser.parse_args()
    if args.visiteurs < 1 or args.tours < 1:
        parser.error("Le nombre de visiteurs et de tours doit être positif.")

    if args.conteneur is not None and not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]*", args.conteneur):
        parser.error("Indiquez un nom ou un identifiant de conteneur Docker valide.")
    if args.pid is not None and args.pid < 1:
        parser.error("Le PID doit être un entier positif.")

    destination = None
    if args.rapport is not None:
        dossier = Path.cwd().resolve()
        destination = args.rapport.resolve()
        if destination == dossier or not destination.is_relative_to(dossier):
            parser.error("Le rapport doit rester dans le dossier courant.")

    start = time.perf_counter()

    def visit(_):
        return [fetch(args.url, path) for _ in range(args.tours) for path in PATHS]

    with ThreadPoolExecutor(max_workers=args.visiteurs) as pool:
        timings = sorted(duration for route in pool.map(visit, range(args.visiteurs)) for duration in route)
    report = {
        "visiteurs": args.visiteurs,
        "tours_par_visiteur": args.tours,
        "requetes": len(timings),
        "duree_s": round(time.perf_counter() - start, 3),
        "mediane_ms": statistics.median(timings),
        "p95_ms": statistics.quantiles(timings, n=100, method="inclusive")[94],
    }
    if args.conteneur:
        peak = int(subprocess.check_output(
            ["docker", "exec", args.conteneur, "cat", "/sys/fs/cgroup/memory.peak"], text=True
        ).strip())
        report.update(perimetre="Conteneur Docker · cgroup v2 depuis son démarrage", pic_octets=peak,
                      sous_300_mo=peak <= 300_000_000)
    if args.pid is not None:
        status = (Path("/proc") / str(args.pid) / "status").read_text(encoding="utf-8").splitlines()
        peak_kib = int(next(line.split()[1] for line in status if line.startswith("VmHWM:")))
        report.update(perimetre="Processus PHP local · pic RSS depuis son démarrage", pic_octets=peak_kib * 1024)

    document = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if destination is not None:
        destination.write_text(document, encoding="utf-8")
    print(document, end="")
    return int(report.get("sous_300_mo") is False)


if __name__ == "__main__":
    raise SystemExit(main())
