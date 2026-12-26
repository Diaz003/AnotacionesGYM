"""La malla del muñeco: puntos, caras, esqueleto, pesos y coordenadas de textura.

El cuerpo de partida (base/) sale de MakeHuman, CC0. Las caras y las coordenadas de textura se leen de su base.obj.
"""

import json
import pickle
import urllib.request

import numpy as np
import scipy.sparse as sp

from atlas import AQUI, TRABAJO

OBJ = "https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/3dobjs/base.obj"
if not (TRABAJO / "base.obj").exists():
    urllib.request.urlretrieve(OBJ, TRABAJO / "base.obj")

I = json.loads((AQUI / "base/cuerpo.json").read_text(encoding="utf-8"))
_bin = (AQUI / "base/cuerpo.bin").read_bytes()


def _lee(k, tipo):
    o, n = I["partes"][k]
    return np.frombuffer(_bin, tipo, n, o)


pos = _lee("pos", np.int16).reshape(-1, 3) * I["q"]
tri = _lee("idx", np.uint16).reshape(-1, 3).astype(int)
si = _lee("skinIndex", np.uint8).reshape(-1, 4).astype(int)
sw = _lee("skinWeight", np.uint8).reshape(-1, 4) / 255
H = I["huesos"]
ix = {h["n"]: i for i, h in enumerate(H)}
med = I["medidas"]
nV = len(pos)
hd = np.array([h["h"] for h in H])

VT, _caras, _grupo = [], [], None
for _l in open(TRABAJO / "base.obj"):
    if _l.startswith("vt "):
        VT.append([float(x) for x in _l.split()[1:3]])
    elif _l.startswith("g "):
        _grupo = _l.split()[1]
    elif _l.startswith("f ") and _grupo == "body":
        _caras.append([tuple(int(x) - 1 for x in t.split("/")[:2]) for t in _l.split()[1:]])
VT = np.array(VT)
cara = np.array([[a[0] for a in c] for c in _caras if len(c) == 4])
uvc = np.array([[a[1] for a in c] for c in _caras if len(c) == 4])


def normales(p, t=tri):
    n = np.zeros_like(p)
    f = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    for k in range(3):
        np.add.at(n, t[:, k], f)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def subdivide(q, n):
    """Matriz de Catmull-Clark (vértices nuevos x viejos) y caras nuevas."""
    e = np.stack([q, np.roll(q, -1, 1)], 2).reshape(-1, 2)
    es = np.sort(e, 1)
    u, inv, cu = np.unique(es, axis=0, return_inverse=True, return_counts=True)
    inv = inv.ravel()
    nf, ne = len(q), len(u)
    F = sp.csr_matrix((np.full(nf * 4, 0.25), (np.repeat(np.arange(nf), 4), q.ravel())), (nf, n))
    E2 = sp.csr_matrix((np.full(ne * 2, 0.5), (np.repeat(np.arange(ne), 2), u.ravel())), (ne, n))
    fe = sp.csr_matrix((np.ones(nf * 4), (inv, np.repeat(np.arange(nf), 4))), (ne, nf))
    b = cu == 1
    Ei = E2 * 0.5 + sp.diags(0.5 / cu) @ fe @ F
    D = sp.diags(b.astype(float))
    E = D @ E2 + (sp.eye(ne) - D) @ Ei
    vf = sp.csr_matrix((np.ones(nf * 4), (q.ravel(), np.repeat(np.arange(nf), 4))), (n, nf))
    ve = sp.csr_matrix((np.ones(ne * 2), (u.ravel(), np.repeat(np.arange(ne), 2))), (n, ne))
    k = np.maximum(np.asarray(vf.sum(1)).ravel(), 1)
    ke = np.maximum(np.asarray(ve.sum(1)).ravel(), 1)
    bv = np.zeros(n, bool)
    bv[u[b].ravel()] = True
    V = sp.diags(1 / k) @ (sp.diags(1 / k) @ vf @ F + 2 * sp.diags(1 / ke) @ ve @ E2) + sp.diags((k - 3) / k)
    B = sp.diags(bv.astype(float))
    V = (sp.eye(n) - B) @ V + B
    fi = n + np.arange(nf)
    ei = (n + nf + inv).reshape(-1, 4)
    Q2 = np.stack([q, ei, np.repeat(fi[:, None], 4, 1), np.roll(ei, 1, 1)], 2).reshape(-1, 4)
    return sp.vstack([V, F, E]).tocsr(), Q2


def fina(niv):
    f = TRABAJO / f"fina{niv}.pkl"
    if f.exists():
        return pickle.load(open(f, "rb"))
    q, n = cara, nV
    S = sp.eye(n).tocsr()
    uv = VT[uvc]
    for _ in range(niv):
        M, q2 = subdivide(q, n)
        S = (M @ S).tocsr()
        n = M.shape[0]
        c = uv.mean(1, keepdims=True)
        m = (uv + np.roll(uv, -1, 1)) / 2
        uv = np.stack([uv, m, np.repeat(c, 4, 1), np.roll(m, 1, 1)], 2).reshape(-1, 4, 2)
        q = q2
    r = dict(S=S, q=q, uv=uv, t=np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]))
    pickle.dump(r, open(f, "wb"))
    return r


def islas():
    from scipy.sparse.csgraph import connected_components

    n = uvc.max() + 1
    e = np.stack([uvc, np.roll(uvc, -1, 1)], 2).reshape(-1, 2)
    k, c = connected_components(sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False)
    return c[uvc[:, 0]]
