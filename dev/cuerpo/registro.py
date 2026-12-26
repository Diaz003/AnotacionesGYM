"""Pone el muñeco en la postura del atlas y ajusta su piel a la del atlas (ICP no rígido, simétrico).

Así, cada punto del muñeco sabe a qué punto del cuerpo del atlas corresponde.
"""

import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sl
from scipy.spatial import cKDTree

import malla as mh
from atlas import TRABAJO, Q, pieza

U = 11.45  # milímetros del atlas por unidad del muñeco


def n1(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def esfera(p):
    A = np.c_[2 * p, np.ones(len(p))]
    s = np.linalg.lstsq(A, (p**2).sum(1), rcond=None)[0]
    return s[:3], np.sqrt(s[3] + s[:3] @ s[:3])


def articulaciones():
    h = {k[2:]: pieza(k)[0] for k in Q if k[0] in "hc" and k != "c_skin"}
    J = {}
    f = h["femur"]
    c = f[(f[:, 1] > f[:, 1].max() - 60) & (f[:, 0] < f[:, 0].min() + 34)]
    J["cadera"], r1 = esfera(c)
    k = f[f[:, 1] < f[:, 1].min() + 40]
    J["rodilla"] = (k.min(0) + k.max(0)) / 2
    u = h["humerus"]
    c = u[(u[:, 1] > u[:, 1].max() - 40) & (u[:, 0] < u[:, 0].min() + 26)]
    J["hombro"], r2 = esfera(c)
    e = u[u[:, 1] < u[:, 1].min() + 30]
    J["codo"] = (e.min(0) + e.max(0)) / 2
    a, b = e[e[:, 0].argmin()], e[e[:, 0].argmax()]
    J["epi"] = b - a
    d = np.vstack([h["radius"], h["ulna"]])
    w = d[d[:, 1] < d[:, 1].min() + 18]
    J["muneca"] = (w.min(0) + w.max(0)) / 2
    t = h["talus"]
    J["tobillo"] = np.array([t[:, 0].mean(), t[:, 1].max() - 8, t[t[:, 1] > t[:, 1].max() - 12][:, 2].mean()])
    m = h["third-metatarsal-bone"]
    J["bola"] = m[m[:, 2] > m[:, 2].max() - 8].mean(0)
    m = h["third-metacarpal-bone"]
    J["mano"] = m[m[:, 1] < m[:, 1].min() + 8].mean(0)
    for k in (
        "sacrum",
        "fifth-lumbar-vertebra",
        "first-lumbar-vertebra",
        "seventh-thoracic-vertebra",
        "first-thoracic-vertebra",
        "atlas",
        "clavicle",
        "sternum",
        "scapula",
        "patella",
    ):
        J[k] = h[k].mean(0)
    print("radio cabeza fémur", round(r1, 1), "húmero", round(r2, 1))
    return J


def postura(J):
    """Muñeco -> atlas con sus propios pesos: cada tramo gira y se estira lo justo; el tronco va por alturas."""
    I = mh.ix

    def h(b):
        return mh.hd[I[b + ".L"]]

    X = mh.pos
    med = mh.med

    def marco(r, q):
        r = n1(r)
        q = n1(q - r * (q @ r))
        return np.c_[r, q, np.cross(r, q)]

    sh, el, wr, hi, kn, an = (h(b) for b in ("upperarm01", "lowerarm01", "wrist", "upperleg01", "lowerleg01", "foot"))
    bola = an + np.array(med["bolaRest"])
    pal = np.array(med["palma.L"])
    z = np.array([0, 0, 1.0])
    ant = np.cross(J["epi"], J["codo"] - J["hombro"])
    ant = ant * np.sign(ant[2])
    tr = {
        "brazo": (sh, el, el * 0 + (wr - el), J["hombro"], J["codo"], ant),
        "ante2": (el, wr, pal, J["codo"], J["muneca"], z),
        "mano": (wr, h("finger3-1"), pal, J["muneca"], J["mano"], z),
        "muslo": (hi, kn, z, J["cadera"], J["rodilla"], z),
        "pierna": (kn, an, z, J["rodilla"], J["tobillo"], z),
        "pie": (an, bola, np.array([0, 1.0, 0]), J["tobillo"], J["bola"], np.array([0, 1.0, 0])),
    }
    F = {}
    for k, (a, b, q, a2, b2, q2) in tr.items():
        M, N = marco(b - a, q), marco(b2 - a2, q2)
        s = np.linalg.norm(b2 - a2) / np.linalg.norm(b - a)
        F[k] = (N @ np.diag([s, U, U] if k != "mano" else [U] * 3) @ M.T, a, a2)
    # medio giro en la primera mitad del antebrazo
    M = marco(wr - el, pal)
    B = F["brazo"][0]
    q0 = B @ pal
    r2 = n1(J["muneca"] - J["codo"])
    q0 = n1(q0 - r2 * (q0 @ r2))
    N = marco(r2, n1(q0 + marco(r2, z)[:, 1]))
    F["ante1"] = (
        N @ np.diag([np.linalg.norm(J["muneca"] - J["codo"]) / np.linalg.norm(wr - el), U, U]) @ M.T,
        el,
        J["codo"],
    )
    dueño = {
        "upperarm": "brazo",
        "lowerarm01": "ante1",
        "lowerarm02": "ante2",
        "wrist": "mano",
        "finger": "mano",
        "metacarpal": "mano",
        "upperleg": "muslo",
        "lowerleg": "pierna",
        "foot": "pie",
        "toe": "pie",
    }

    def y(b):
        return mh.hd[I[b]][1]

    ym = [0, y("upperleg01.L"), y("spine03"), y("upperarm01.L"), y("neck01"), y("head"), X[:, 1].max()]
    ya = [
        0,
        J["cadera"][1],
        J["first-lumbar-vertebra"][1],
        J["hombro"][1],
        J["first-thoracic-vertebra"][1] + 12,
        J["atlas"][1],
        1641,
    ]

    def zz(b):
        return mh.hd[I[b]][2]

    zm = [0, zz("upperleg01.L"), zz("spine03"), zz("upperarm01.L"), zz("neck01"), zz("head"), zz("head")]
    za = [
        0,
        J["cadera"][2],
        J["first-lumbar-vertebra"][2] + 0,
        J["hombro"][2],
        J["first-thoracic-vertebra"][2],
        J["atlas"][2] + 10,
        J["atlas"][2] + 10,
    ]
    x = X.copy()
    m = x[:, 0] < 0
    x[m, 0] *= -1
    tronco = np.c_[
        x[:, 0] * U * J["hombro"][0] / (sh[0] * U),
        np.interp(x[:, 1], ym, ya),
        (x[:, 2] - np.interp(x[:, 1], ym, zm)) * U + np.interp(x[:, 1], ym, za),
    ]
    r = np.zeros_like(x)
    wt = np.zeros(len(x))
    for c in range(4):
        for b, H in enumerate(mh.H):
            k = next((v for a, v in dueño.items() if H["n"].startswith(a)), None)
            q = (mh.si[:, c] == b) & (mh.sw[:, c] > 0)
            if not q.any():
                continue
            w = mh.sw[q, c][:, None]
            wt[q] += w[:, 0]
            r[q] += w * (tronco[q] if k is None else (x[q] - F[k][1]) @ F[k][0].T + F[k][2])
    r /= wt[:, None]
    r[m, 0] *= -1
    return r, tronco


def ajustar(x0, piel, vueltas=26, fijo=None, ver=None):
    t = mh.tri
    e = np.unique(np.sort(np.vstack([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1), axis=0)
    n = len(x0)
    A = sp.coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr()
    L = sp.eye(n) - sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A
    LL = (L.T @ L).tocsr()
    LE = sp.diags(np.asarray(A.sum(1)).ravel()) - A
    v, f = piel
    c = v[f].mean(1)
    nf = n1(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]))
    T1 = cKDTree(c)
    esp = cKDTree(x0).query(x0 * [-1, 1, 1])[1]
    x = x0.copy()
    for i in range(vueltas):
        a = i / (vueltas - 1)
        lam = 60 * (0.35 / 60) ** a
        tope = 70 * (1 - a) + 22 * a
        N = mh.normales(x)
        d, k = T1.query(x, k=24, distance_upper_bound=tope)
        k2 = np.minimum(k, len(c) - 1)
        ok = np.isfinite(d) & ((nf[k2] * N[:, None]).sum(2) > 0.45)
        j = np.where(ok.any(1), ok.argmax(1), 0)
        q = ok.any(1)
        kk = k2[np.arange(n), j]
        obj = x + nf[kk] * ((c[kk] - x) * nf[kk]).sum(1)[:, None]
        lado = c[kk] - x
        tang = lado - nf[kk] * (lado * nf[kk]).sum(1)[:, None]
        obj += tang * 0.25
        w = np.where(q, 1.0, 0.0) * (fijo if fijo is not None else 1)
        u = sl.spsolve((sp.diags(w + 1e-4) + lam * (LL * 4 + LE * 0.02)).tocsc(), w[:, None] * (obj - x))
        u = (u + u[esp] * [-1, 1, 1]) / 2
        x = x + u
        if ver and i % 5 == 0:
            print(
                i,
                "λ",
                round(lam, 2),
                "con pareja",
                q.mean().round(3),
                "error medio",
                np.abs(((c[kk] - x) * nf[kk]).sum(1))[w > 0.5].mean().round(2),
            )
    return x


def registrar():
    """Posición en el atlas de cada punto del muñeco (se guarda en _trabajo)."""
    f = TRABAJO / "registro.npy"
    if f.exists():
        return np.load(f)
    x0, _ = postura(articulaciones())
    fijas = (
        "finger",
        "metacarpal",
        "wrist",
        "toe",
        "foot",
        "eye",
        "orbic",
        "oris",
        "levator",
        "risor",
        "tongue",
        "jaw",
        "special",
        "oculi",
        "temporalis",
    )
    quieto = np.array([H["n"].startswith(fijas) for H in mh.H])  # manos, pies y cara no se ajustan
    k = np.zeros(mh.nV)
    for c in range(4):
        k += mh.sw[:, c] * quieto[mh.si[:, c]]
    x = ajustar(x0, pieza("c_skin"), fijo=np.clip(1 - k, 0, 1) ** 2)
    np.save(f, x)
    return x
