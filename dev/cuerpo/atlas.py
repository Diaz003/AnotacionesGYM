"""Atlas de anatomía BodyParts3D: baja solo las piezas que hacen falta y las lee.

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International
https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html

En atlas.json está qué archivos forman cada pieza ("m_" músculo, "h_" hueso, "c_" centro del cuerpo).
"""

import io
import json
import os
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
import trimesh

AQUI = Path(__file__).resolve().parent
TRABAJO = Path(os.environ.get("CUERPO_TRABAJO", AQUI / "_trabajo"))
TRABAJO.mkdir(parents=True, exist_ok=True)
Q = json.loads((AQUI / "atlas.json").read_text(encoding="utf-8"))
ZIP = "https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip"


class Remoto(io.RawIOBase):
    """Archivo de internet del que solo se piden los trozos que se leen (el atlas entero pesa mucho)."""

    def __init__(self, url):
        self.url, self.pos = url, 0
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=60) as r:
            self.tam = int(r.headers["Content-Length"])

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, d, desde=0):
        self.pos = {0: 0, 1: self.pos, 2: self.tam}[desde] + d
        return self.pos

    def readinto(self, b):
        n = min(len(b), self.tam - self.pos)
        if n <= 0:
            return 0
        pide = urllib.request.Request(self.url, headers={"Range": f"bytes={self.pos}-{self.pos + n - 1}"})
        with urllib.request.urlopen(pide, timeout=60) as r:
            d = r.read()
        b[: len(d)] = d
        self.pos += len(d)
        return len(d)


def bajar():
    """Baja a _trabajo/atlas las piezas que falten."""
    dest = TRABAJO / "atlas"
    dest.mkdir(exist_ok=True)
    faltan = [e for e in sorted({e for v in Q.values() for e in v}) if not (dest / f"{e}.obj").exists()]
    if not faltan:
        return
    with zipfile.ZipFile(io.BufferedReader(Remoto(ZIP), 1 << 18)) as z:
        nombres = {Path(n).stem: n for n in z.namelist()}
        for i, e in enumerate(faltan):
            (dest / f"{e}.obj").write_bytes(z.read(nombres[e]))
            print(f"atlas: {i + 1} de {len(faltan)}", end="\r")
    print()


def lee(e):
    V, F = [], []
    for l in open(TRABAJO / "atlas" / f"{e}.obj", encoding="latin-1"):
        if l.startswith("v "):
            V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("f "):
            f = [int(t.split("/")[0]) - 1 for t in l.split()[1:]]
            F += [(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)]
    v = np.array(V)
    return np.c_[v[:, 0], v[:, 2], -v[:, 1]], np.array(F)  # X izquierda, Y arriba, Z delante (mm)


def pieza(k):
    P, C, n = [], [], 0
    for e in Q[k]:
        v, f = lee(e)
        P.append(v)
        C.append(f + n)
        n += len(v)
    return np.vstack(P), np.vstack(C)


class Junto:
    """Varias mallas en una, sabiendo de quién es cada triángulo."""

    def __init__(s, d):
        P, C, L, n = [], [], [], 0
        s.n = list(d)
        for i, k in enumerate(s.n):
            v, f = d[k]
            P.append(v)
            C.append(f + n)
            L.append(np.full(len(f), i))
            n += len(v)
        s.v = np.vstack(P)
        s.f = np.vstack(C)
        s.l = np.concatenate(L)
        s.m = trimesh.Trimesh(s.v, s.f, process=False)
        s.r = trimesh.ray.ray_pyembree.RayMeshIntersector(s.m)
