"""Escribe lo que carga la app: malla suavizada, pesos, coordenadas y texturas."""

import json
import os

import cv2
import numpy as np
import scipy.sparse as sp
from PIL import Image
from scipy.spatial import cKDTree

import malla as mh
from malla import subdivide
from piezas import GR, NOM, PZ
from textura import ALTO, a_px, desenfoca, disposicion, lleno

LICENCIA = (
    "Malla, esqueleto y pesos: MakeHuman (CC0 1.0). Músculos: BodyParts3D, © The Database Center for Life Science "
    "licensed under CC Attribution 4.0 International, adaptados a este cuerpo."
)


def malla_suave():
    """Malla suavizada solo en el cuerpo (cara, manos y pies se quedan como están), con uv y pesos."""
    q, n = mh.cara, mh.nV
    d = disposicion()
    esp = cKDTree(mh.pos).query(mh.pos * [-1, 1, 1])[1]
    cm = {tuple(sorted(f)): i for i, f in enumerate(q)}
    izq = d[0]
    der = np.array([cm.get(tuple(sorted(esp[f])), -1) for f in q])
    der = (der >= 0) & izq[np.maximum(der, 0)]
    cu = izq | der
    S, q2 = subdivide(q, n)
    nf = len(q)
    e = np.sort(np.stack([q, np.roll(q, -1, 1)], 2).reshape(-1, 2), 1)
    u, inv = np.unique(e, axis=0, return_inverse=True)
    inv = inv.reshape(-1, 4)
    corta = np.zeros(len(u), bool)
    corta[inv[cu].ravel()] = True
    W = np.zeros((n, len(mh.H)), np.float32)
    np.add.at(W, (np.repeat(np.arange(n), 4), mh.si.ravel()), mh.sw.ravel())
    W = sp.csr_matrix(W)
    F0 = sp.csr_matrix((np.full(nf * 4, 0.25), (np.repeat(np.arange(nf), 4), q.ravel())), (nf, n))
    E0 = sp.csr_matrix((np.full(len(u) * 2, 0.5), (np.repeat(np.arange(len(u)), 2), u.ravel())), (len(u), n))
    Wt = sp.vstack([W, F0 @ W, E0 @ W]).tocsr()
    P = np.vstack([mh.pos, (S @ mh.pos)[n:]])
    vc = np.zeros(n, bool)
    vc[q[cu].ravel()] = True
    vf = np.zeros(n, bool)
    vf[q[~cu].ravel()] = True
    den = vc & ~vf
    Pl = S @ mh.pos
    P[:n][den] = Pl[:n][den]
    UV = a_px(mh.VT[mh.uvc], d)
    caras = []  # (vértices, uv) por triángulo

    def tri(a, b, c, ua, ub, uc):
        caras.append(((a, b, c), (ua, ub, uc)))

    no = np.array([-1.0, -1.0])
    for i in range(nf):
        f = q[i]
        m = n + nf + inv[i]
        if cu[i]:
            if izq[i]:
                uv = UV[i]
            else:
                j = cm[tuple(sorted(esp[f]))]
                o = {a: b for a, b in zip(q[j], UV[j])}
                uv = np.array([o[esp[a]] for a in f])
            um = (uv + np.roll(uv, -1, 0)) / 2
            uc = uv.mean(0)
            c = n + i
            for k in range(4):
                a, b, z = f[k], m[k], m[k - 1]  # cuadrito: esquina, medio, centro, medio anterior
                if np.linalg.norm(P[a] - P[c]) <= np.linalg.norm(P[b] - P[z]):
                    tri(a, b, c, uv[k], um[k], uc)
                    tri(a, c, z, uv[k], uc, um[k - 1])
                else:
                    tri(a, b, z, uv[k], um[k], um[k - 1])
                    tri(b, c, z, um[k], uc, um[k - 1])
        else:
            pol = []
            for k in range(4):
                pol.append(f[k])
                if corta[inv[i][k]]:
                    pol.append(m[k])
            if len(pol) == 4:
                a, b, c, z = pol
                t = (
                    ((a, b, c), (a, c, z))
                    if np.linalg.norm(P[a] - P[c]) <= np.linalg.norm(P[b] - P[z])
                    else ((a, b, z), (b, c, z))
                )
            else:
                k = next(k for k in range(len(pol)) if pol[k] >= n)
                pol = pol[k:] + pol[:k]
                t = [(pol[0], pol[k], pol[k + 1]) for k in range(1, len(pol) - 1)]
            for a, b, c in t:
                tri(a, b, c, no, no, no)
    clave, orden, idx = {}, [], []
    for v, uv in caras:
        for a, b in zip(v, uv):
            k = (int(a), round(float(b[0]), 2), round(float(b[1]), 2))
            if k not in clave:
                clave[k] = len(orden)
                orden.append((a, b))
            idx.append(clave[k])
    vo = np.array([a for a, _ in orden])
    uvv = np.array([b for _, b in orden])
    return dict(P=P, vo=vo, uv=uvv, idx=np.array(idx, np.int32).reshape(-1, 3), W=Wt, an=d[4], cu=cu, n=n)


def sube_ingle(M, alto=3.0):
    """Entre las piernas la malla cuelga al doblar la cadera: se recoge un poco hacia arriba."""
    P = M["P"]
    W = M["W"].toarray()
    nom = [h["n"] for h in mh.H]
    t = W[:, [i for i, n in enumerate(nom) if n in ("root", "spine05", "spine04", "pelvis.L", "pelvis.R")]].sum(1)

    def s(v, a, b):
        return np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))

    k = (
        s(t, 0.35, 0.8)
        * (1 - s(np.abs(P[:, 0]), 1.2, 6))
        * (1 - s(P[:, 1], 73.2, 79))
        * (P[:, 1] > 66)
        * (1 - s(P[:, 2], 1, 6))
    )
    P[:, 1] += alto * k
    d = np.sqrt((P[:, 0] / 9) ** 2 + ((P[:, 1] - 76) / 9) ** 2 + ((P[:, 2] - 8) / 10) ** 2)
    g = (1 - s(d, 0.3, 1)) * s(t, 0.25, 0.6)
    P[:, 2] -= 3.2 * g
    P[:, 1] += 1.2 * g
    print("ingle:", int((k > 0.05).sum()), "vértices")


def muestra(r, v, uv):
    im = lleno(r, v.astype(np.float32))
    k = np.maximum(uv, 0).astype(np.float32).reshape(1, -1, 2) - 0.5
    t = [cv2.remap(im, k[:, i : i + 20000], None, cv2.INTER_LINEAR).reshape(-1) for i in range(0, k.shape[1], 20000)]
    return np.concatenate(t)


def exporta(dest, r, L, z):
    """Escribe la malla, los pesos y las texturas que carga la app."""
    M = malla_suave()
    sube_ingle(M)
    con = M["uv"][:, 0] >= 0
    nn = len(M["P"])
    H = desenfoca(r, z["H"], 5)
    D = H + z["C"]
    dv = np.zeros(nn)
    k = np.zeros(nn)
    h = muestra(r, D, M["uv"])
    np.add.at(dv, M["vo"][con], h[con])
    np.add.at(k, M["vo"][con], 1)
    dv /= np.maximum(k, 1)
    t = M["vo"][M["idx"]]
    N = mh.normales(M["P"], t)
    P = M["P"] + N * dv[:, None]
    V = P[M["vo"]]
    W = M["W"][M["vo"]].toarray()
    o = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, o, 1)
    w /= w.sum(1, keepdims=True)
    wi = np.floor(w * 255).astype(int)
    wi[:, 0] += 255 - wi.sum(1)
    N = mh.normales(P, t)[M["vo"]]
    uv = np.where(con[:, None], M["uv"] / [M["an"], ALTO], -1.0)
    part = {}
    buf = bytearray()
    q = 0.005

    def mete(k, a):
        while len(buf) % 4:
            buf.append(0)
        part[k] = [len(buf), int(a.size)]
        buf.extend(a.tobytes())

    mete("pos", np.round(V / q).astype(np.int16))
    mete("idx", M["idx"].astype(np.uint16))
    mete("skinIndex", o.astype(np.uint8))
    mete("skinWeight", wi.astype(np.uint8))
    mete("uv", np.where(con[:, None], np.round(uv * 65534), 65535).astype(np.uint16))
    mete("nor", np.round(N * 127).astype(np.int8))
    cc = muestra(r, z["c"], M["uv"])
    ys, xs = np.nonzero(r["m"])
    A_ = lleno(r, L.astype(np.uint8))
    ip = np.clip(M["uv"].astype(int), 0, [M["an"] - 1, ALTO - 1])
    lv = A_[ip[:, 1], ip[:, 0]]
    mete("vientre", np.where(con[:, None], np.c_[lv, np.clip(np.round(cc * 255), 0, 255)], 0).astype(np.uint8))
    I = dict(mh.I)
    I["partes"] = part
    I["q"] = q
    I["musculos"] = GR
    I["piezas"] = [["pecho-bajo" if k == "pecho" else k, PZ[k][0]] for k in NOM]
    I["licencia"] = LICENCIA
    os.makedirs(dest, exist_ok=True)
    open(os.path.join(dest, "cuerpo-5.bin"), "wb").write(bytes(buf))
    json.dump(
        I, open(os.path.join(dest, "cuerpo-5.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")
    )
    la = lleno(r, (L * 4).astype(np.uint8))
    Image.fromarray(la).save(os.path.join(dest, "musculos-5.png"), optimize=True)
    nm = lleno(r, z["n"].astype(np.float32))
    nm = np.clip(np.round((nm * 0.5 + 0.5) * 255), 0, 255).astype(np.uint8)
    vac = ~(r["m"] | r["g"])
    nm[vac] = 128
    Image.fromarray(nm).save(os.path.join(dest, "relieve-5.webp"), quality=88, method=6)
    s = np.clip(np.round(lleno(r, z["s"].astype(np.float32), 0.9) * 220), 0, 255).astype(np.uint8)
    Image.fromarray(s).save(os.path.join(dest, "sombra-5.webp"), quality=72, method=6)
    print(
        "vértices",
        len(V),
        "triángulos",
        len(M["idx"]),
        {
            f: os.path.getsize(os.path.join(dest, f)) // 1024
            for f in ("cuerpo-5.bin", "cuerpo-5.json", "musculos-5.png", "relieve-5.webp", "sombra-5.webp")
        },
        "KB",
    )
    return V, M
