"""Fibras: ruido estirado a lo largo de la dirección de cada músculo (sigue también por las costuras)."""

import numba as nb
import numpy as np

from piezas import IP, NOM
from textura import desenfoca

# hacia dónde se juntan las fibras de los músculos en abanico y ángulo de las que van en diagonal
FAN = dict(
    pecho="lat",
    **{
        "pecho-alto": "lat",
        "dorsal": "axila",
        "infraespinoso": "lat",
        "redondo-menor": "lat",
        "redondo-mayor": "lat",
        "trapecio-alto": "lat",
        "trapecio-medio": "lat",
        "trapecio-bajo": "latalto",
        "hombro-delante": "bajo",
        "hombro-lado": "bajo",
        "hombro-detras": "bajo",
        "gluteo-medio": "bajo",
    },
)
PEN = {
    "recto-femoral": 15,
    "vasto-lateral": -17,
    "vasto-medial": 32,
    "gemelo-interno": -10,
    "gemelo-externo": 10,
    "triceps-largo": 12,
    "triceps-lateral": -12,
    "tibial": 7,
}


def direcciones(r, L):
    P, N = r["P"], r["N"]
    d = np.zeros_like(P)
    up = np.array([0, 1, 0], np.float32)
    atr = np.cross(up, N)
    atr /= np.linalg.norm(atr, axis=1, keepdims=True) + 1e-6
    for i, k in enumerate(NOM):
        q = np.flatnonzero(L == i)
        if i < 2 or not len(q):
            continue
        p = P[q]
        c = p.mean(0)
        w, v = np.linalg.eigh(np.cov((p - c).T))
        e = v[:, 2]
        e = e * np.sign(e[1] if abs(e[1]) > 0.3 else e[0])
        if k in FAN:
            m = {
                "lat": p[:, 0],
                "axila": p[:, 0] * 0.6 + p[:, 1],
                "latalto": p[:, 0] + p[:, 1] * 0.5,
                "bajo": -p[:, 1],
            }[FAN[k]]
            o = p[m >= np.quantile(m, 0.985)].mean(0)
            o = o + (o - c) / np.linalg.norm(o - c) * (3 if "trap" not in k else 9)
            d[q] = o - p
        elif k == "oblicuo":
            d[q] = -atr[q] * 0.62 - up * 0.78
        elif k == "serrato":
            d[q] = atr[q] * 0.85 + up * 0.42
        elif k == "gluteo-mayor":
            d[q] = -atr[q] * 0.78 - up * 0.62
        elif k.startswith("abdomen") or k == "lumbar":
            d[q] = up
        else:
            d[q] = e
            if k in PEN:
                la = np.cross(e, N[q])
                a = np.radians(PEN[k]) * (np.sign(((p - c) * la).sum(1)) if k in ("recto-femoral",) else 1)
                d[q] = (
                    e * np.cos(a)[..., None] + la * np.sin(a)[..., None]
                    if np.ndim(a)
                    else e * np.cos(a) + la * np.sin(a)
                )
    d = d - N * (d * N).sum(1, keepdims=True)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-6
    tz = np.isin(L, [IP[k] for k in ("trapecio-alto", "trapecio-medio", "trapecio-bajo")]).astype(np.float32)
    g = (
        np.stack([desenfoca(r, d[:, i] * tz, 26) for i in range(3)], 1)
        / np.maximum(desenfoca(r, tz, 26), 1e-3)[:, None]
    )
    return np.where(tz[:, None] > 0, g, np.stack([desenfoca(r, d[:, i], 3) for i in range(3)], 1))


def ruido3(P, c, sem):
    q = P / c
    i = np.floor(q).astype(np.int64)
    f = q - i
    f = f * f * (3 - 2 * f)
    v = np.zeros(len(P))
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = (
                    (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791 ^ sem
                ) & 0x7FFFFFFF
                h = (h * 1103515245 + 12345) & 0x7FFFFFFF
                h = ((h >> 13) ^ h) * 1274126177 & 0x7FFFFFFF
                v += (
                    (h / 0x7FFFFFFF)
                    * np.where(dx, f[:, 0], 1 - f[:, 0])
                    * np.where(dy, f[:, 1], 1 - f[:, 1])
                    * np.where(dz, f[:, 2], 1 - f[:, 2])
                )
    return v.astype(np.float32)


@nb.njit(parallel=True, cache=True)
def lic(num, ys, xs, ab, val, L, salto, paso, n):
    o = np.zeros(len(ys), np.float32)
    H, W = num.shape
    for i in nb.prange(len(ys)):
        if L[i] < 2:
            continue
        s = val[i]
        w = 1.0
        for sg in (1.0, -1.0):
            y = ys[i] + 0.5
            x = xs[i] + 0.5
            k = np.int64(i)
            for j in range(n):
                x += ab[k, 0] * paso * sg
                y += ab[k, 1] * paso * sg
                a, b = int(y), int(x)
                if a < 0 or b < 0 or a >= H or b >= W:
                    break
                q = np.int64(num[a, b])
                if q < 0:
                    if salto[a, b] < 0:
                        break
                    q = np.int64(salto[a, b])
                    y = ys[q] + 0.5
                    x = xs[q] + 0.5
                if L[q] != L[i]:
                    break
                k = q
                p = 1 - j / n
                s += val[q] * p
                w += p
        o[i] = s / w
    return o


def fibras(r, L):
    F = L.astype(np.int32).copy()
    F[np.isin(F, [IP["trapecio-medio"], IP["trapecio-bajo"]])] = IP["trapecio-alto"]
    d = direcciones(r, L)
    u, v = r["du"], r["dv"]
    a, b, c = (u * u).sum(1), (u * v).sum(1), (v * v).sum(1)
    k = np.maximum(a * c - b * b, 1e-9)
    du, dv = (d * u).sum(1), (d * v).sum(1)
    ab = np.stack([(c * du - b * dv) / k, (a * dv - b * du) / k], 1).astype(np.float32)
    ys, xs = np.nonzero(r["m"])
    sal = np.full(r["m"].shape, -1, np.int32)
    sal[r["g"]] = r["gde"]
    f = 0
    for cel, pe, se in ((0.62, 0.65, 1), (0.27, 0.35, 7)):
        z = lic(r["num"], ys, xs, ab, ruido3(r["P"], cel, se), F, sal, 0.055, 90)
        z = z - desenfoca(r, z, 16)
        f = f + pe * z / (np.sqrt(desenfoca(r, z * z, 24)) + 1e-4)
    return np.clip(f, -2, 2).astype(np.float32)
