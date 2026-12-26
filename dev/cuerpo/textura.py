"""Medio cuerpo (lado +X) punto a punto en su propia textura; el otro lado es su reflejo.

Para cada píxel se guarda dónde está en el muñeco y en el atlas, su normal y a qué punto continúa por las costuras.
"""

import pickle

import cv2
import numba as nb
import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

import malla as mh
from atlas import TRABAJO, Junto, Q, pieza
from malla import fina, islas
from registro import registrar

ALTO = 2048  # alto de la textura en píxeles
MARG = 10
PAD = 40
SIN = ("c_skin", "m_iliotibial-tract", "m_serratus-posterior-inferior", "m_palmaris-longus")


@nb.njit(cache=True)
def pinta(uv, tri, w, idx, bar, isla, isl):
    for t in range(len(tri)):
        a, b, c = uv[t, 0], uv[t, 1], uv[t, 2]
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9:
            continue
        x0, x1 = int(np.floor(min(a[0], b[0], c[0]) - 0.5)), int(np.ceil(max(a[0], b[0], c[0]) + 0.5))
        y0, y1 = int(np.floor(min(a[1], b[1], c[1]) - 0.5)), int(np.ceil(max(a[1], b[1], c[1]) + 0.5))
        for y in range(max(y0, 0), min(y1, w - 1) + 1):
            for x in range(max(x0, 0), min(x1, w - 1) + 1):
                px, py = x + 0.5, y + 0.5
                u = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / d
                v = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / d
                s = 1 - u - v
                m = min(u, v, s)
                if m >= -1e-4:
                    idx[y, x] = t
                    bar[y, x, 0] = s
                    bar[y, x, 1] = u
                    bar[y, x, 2] = v
                    isla[y, x] = isl[t]


def disposicion():
    """Caras del medio cuerpo y su posición (en píxeles) en la textura."""
    i = islas()
    q = (
        i
        == i[
            np.argmax(
                [
                    (i == k).sum()
                    * (mh.pos[mh.cara[i == k]][:, :, 1].min() < 20)
                    * (mh.pos[mh.cara[i == k]][:, :, 1].max() > 120)
                    for k in i
                ]
            )
        ]
    ) & (mh.pos[mh.cara][:, :, 0].mean(1) > 0)
    u = mh.VT[mh.uvc[q]]
    a, b = u.min((0, 1)), u.max((0, 1))
    s = (ALTO - 2 * MARG) / (b[1] - a[1])
    an = int(np.ceil(((b[0] - a[0]) * s + 2 * MARG) / 4) * 4)
    return q, a, b, s, an


def a_px(uv, d):
    _, a, b, s, an = d
    return np.stack([(uv[..., 0] - a[0]) * s + MARG, (b[1] - uv[..., 1]) * s + MARG], -1)


def base():
    F = TRABAJO / f"textura{ALTO}.pkl"
    if F.exists():
        return pickle.load(open(F, "rb"))
    d = disposicion()
    G = fina(3)
    q = np.repeat(d[0], 64)
    fq = G["q"][q]
    u = a_px(G["uv"][q], d)
    tr = np.vstack([fq[:, [0, 1, 2]], fq[:, [0, 2, 3]]])
    uv = np.vstack([u[:, [0, 1, 2]], u[:, [0, 2, 3]]])
    an = d[4]
    M = max(an, ALTO)
    idx = np.full((M, M), -1, np.int32)
    bar = np.zeros((M, M, 3), np.float32)
    isl = np.full((M, M), -1, np.int32)
    pinta(uv.astype(np.float64), tr, M, idx, bar, isl, np.zeros(len(tr), np.int32))
    idx, bar = idx[:ALTO, :an], bar[:ALTO, :an]
    X = G["S"] @ registrar()
    P = G["S"] @ mh.pos
    NN = mh.normales(P, G["t"])
    NX = mh.normales(X, G["t"])
    pre = dict(
        brazo=("upperarm", "lowerarm", "wrist", "finger", "metacarpal"),
        ante=("lowerarm", "wrist", "finger", "metacarpal"),
        pierna=("upperleg", "lowerleg", "foot", "toe"),
        esp=("lowerleg", "foot", "toe"),
        cab=("head", "jaw", "neck03"),
        mano=("wrist", "finger", "metacarpal"),
        pie=("foot", "toe"),
    )
    W = {k: G["S"] @ (mh.sw * np.array([H["n"].startswith(p) for H in mh.H])[mh.si]).sum(1) for k, p in pre.items()}
    m = idx >= 0
    t = tr[idx[m]]
    b = bar[m]

    def I(a):
        return (a[t] * (b[..., None] if a.ndim > 1 else b)).sum(1).astype(np.float32)

    r = dict(m=m, P=I(P), X=I(X), N=I(NN), NX=I(NX), **{"w_" + k: I(v) for k, v in W.items()})
    r["N"] /= np.linalg.norm(r["N"], axis=1, keepdims=True)
    r["NX"] /= np.linalg.norm(r["NX"], axis=1, keepdims=True)
    Pi = np.zeros(m.shape + (3,), np.float32)
    Pi[m] = r["P"]

    def der(A, e):
        a, c = np.roll(A, 1, e), np.roll(A, -1, e)
        oa, oc = np.roll(m, 1, e), np.roll(m, -1, e)
        k = oa.astype(np.float32) + oc
        return ((np.where(oc[..., None], c, A) - np.where(oa[..., None], a, A)) / np.maximum(k, 1)[..., None])[m]

    r["du"], r["dv"] = der(Pi, 1), der(Pi, 0)
    num = np.full(m.shape, -1, np.int32)
    num[m] = np.arange(m.sum())
    di, (iy, ix) = distance_transform_edt(~m, return_indices=True)
    g = (~m) & (di <= PAD)
    gy, gx = np.nonzero(g)
    bn = num[iy[g], ix[g]]
    Pe = r["P"][bn] + r["du"][bn] * (gx - ix[g])[:, None] + r["dv"][bn] * (gy - iy[g])[:, None]
    Pe[:, 0] = np.abs(Pe[:, 0])
    dd, kk = cKDTree(r["P"]).query(Pe, workers=8)
    r["g"] = g
    r["gde"] = kk.astype(np.int32)
    r["num"] = num
    r["esc"] = np.sqrt(np.linalg.norm(np.cross(r["du"], r["dv"]), axis=1))
    pickle.dump(r, open(F, "wb"), protocol=4)
    return r


def lleno(r, v, fondo=0):
    a = np.full(r["m"].shape + v.shape[1:], fondo, v.dtype)
    a[r["m"]] = v
    a[r["g"]] = v[r["gde"]]
    return a


def desenfoca(r, v, s):
    return (
        cv2.GaussianBlur(lleno(r, v.astype(np.float32)), (0, 0), s)[r["m"]]
        if v.ndim == 1
        else np.stack([desenfoca(r, v[:, i], s) for i in range(v.shape[1])], 1)
    )


def rayos(r):
    f = TRABAJO / f"rayos{ALTO}.npz"
    if f.exists():
        z = np.load(f)
        return z["lab"], z["h"], [k[2:] for k in z["nombres"]]
    d = {k: pieza(k) for k in Q if k not in SIN}
    j = Junto(d)
    o2 = r["X"] + r["NX"] * 6
    n = r["NX"]
    tt = j.r.intersects_first(o2, -n)
    ok = tt >= 0
    a = j.m.triangles[tt[ok]]
    fn = j.m.face_normals[tt[ok]]
    c = (-n[ok] * fn).sum(1)
    dd = ((a[:, 0] - o2[ok]) * fn).sum(1) / np.where(np.abs(c) < 1e-4, 1e-4, c)
    lab = np.full(len(n), -1, np.int16)
    h = np.full(len(n), np.nan, np.float32)
    w = np.flatnonzero(ok)
    b = (dd > 0) & (dd < 60)
    lab[w[b]] = j.l[tt[ok][b]]
    h[w[b]] = 6 - dd[b]
    np.savez(f, lab=lab, h=h, nombres=j.n)
    return lab, h, [k[2:] for k in j.n]
