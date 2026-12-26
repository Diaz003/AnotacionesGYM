"""Volumen de cada músculo, surcos y fibras: de ahí salen las normales y la sombra de la textura."""

import cv2
import numpy as np
import trimesh
from scipy.ndimage import distance_transform_edt

import malla as mh
from atlas import TRABAJO
from fibras import fibras
from malla import fina
from piezas import IP, NOM
from textura import desenfoca, lleno

A = dict(vientre=0.50, largo=1.25, real=0.42, fibra=0.035)
# surcos más suaves que los demás entre estas parejas (0 = sin surco)
SUAVE = {
    ("trapecio-alto", "trapecio-medio"): 0.0,
    ("trapecio-medio", "trapecio-bajo"): 0.0,
    ("psoas", "sartorio"): 0.5,
    ("psoas", "pectineo"): 0.4,
    ("psoas", "oblicuo"): 0.5,
    ("pectineo", "sartorio"): 0.6,
    ("tensor", "sartorio"): 0.7,
    ("tensor", "vasto-lateral"): 0.7,
    ("gluteo-medio", "vasto-lateral"): 0.6,
    ("pecho-alto", "pecho"): 0.45,
    ("hombro-delante", "hombro-lado"): 0.5,
    ("hombro-lado", "hombro-detras"): 0.5,
    ("cuello", "ecm"): 0.7,
    ("cuello", "trapecio-alto"): 0.35,
    ("aductor-largo", "pectineo"): 0.6,
    ("aductor-largo", "gracil"): 0.6,
    ("aductor-mayor", "gracil"): 0.15,
    ("semitendinoso", "semimembranoso"): 0.6,
    ("gluteo-medio", "gluteo-mayor"): 0.7,
    ("gluteo-medio", "tensor"): 0.6,
    ("redondo-menor", "infraespinoso"): 0.5,
    ("redondo-mayor", "redondo-menor"): 0.6,
    ("redondo-mayor", "dorsal"): 0.5,
    ("ext-dedos", "ext-radial-corto"): 0.6,
    ("flex-dedos", "flex-cubital"): 0.6,
    ("flex-dedos", "flex-radial"): 0.6,
    ("extensor-pie", "peroneos"): 0.6,
    ("extensor-pie", "tibial"): 0.7,
    ("lumbar", "dorsal"): 0.55,
    ("triceps-largo", "triceps-medial"): 0.7,
    ("triceps-lateral", "triceps-medial"): 0.7,
    ("biceps-largo", "biceps-corto"): 0.45,
}


def distancias(r, L):
    """Distancia (unidades) al borde de la pieza, por fuerza del surco."""
    I = lleno(r, L)
    m2 = r["m"] | r["g"]
    E = lleno(r, desenfoca(r, r["esc"], 16))
    par = {}
    for (a, b), w in SUAVE.items():
        par[(min(IP[a], IP[b]), max(IP[a], IP[b]))] = w
    B = {}
    for ax in (0, 1):
        a = I
        b = np.roll(I, -1, ax)
        q = (a != b) & m2 & np.roll(m2, -1, ax)
        lo, hi = np.minimum(a, b)[q], np.maximum(a, b)[q]
        w = np.ones(len(lo), np.float32)
        k = lo * 100 + hi
        for (x, y), v in par.items():
            w[k == x * 100 + y] = v
        w[(lo == 0)] = 0.0
        ys, xs = np.nonzero(q)
        for v in np.unique(w):
            B.setdefault(float(v), np.ones(I.shape, bool))
            s = w == v
            B[float(v)][ys[s], xs[s]] = False
    return {
        v: desenfoca(r, (distance_transform_edt(z) * E)[r["m"]].astype(np.float32), 1.7)
        for v, z in B.items()
        if v > 0
    }


def surco(D, lam):
    g = np.zeros_like(next(iter(D.values())))
    [np.maximum(g, v * np.exp(-d / lam), out=g) for v, d in D.items()]
    return g


def gradiente(r, H):
    """Gradiente sobre la superficie (vector 3D por punto)."""
    h = lleno(r, H.astype(np.float32))
    hu = (np.roll(h, -1, 1) - np.roll(h, 1, 1))[r["m"]] / 2
    hv = (np.roll(h, -1, 0) - np.roll(h, 1, 0))[r["m"]] / 2
    u, v = r["du"], r["dv"]
    a, b, c = (u * u).sum(1), (u * v).sum(1), (v * v).sum(1)
    k = np.maximum(a * c - b * b, 1e-9)
    return u * ((c * hu - b * hv) / k)[:, None] + v * ((a * hv - b * hu) / k)[:, None]


def suavepaso(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fundido(r):
    return (
        (1 - suavepaso(r["w_mano"], 0.15, 0.85))
        * (1 - suavepaso(r["w_pie"], 0.1, 0.8))
        * (1 - suavepaso(r["P"][:, 1], 127.5, 131.5) * (r["w_cab"] > 0.3))
    )


def tamano(L):
    t = np.ones(len(NOM), np.float32)
    for k, v in {
        "abdomen-1": 1.35,
        "abdomen-2": 1.45,
        "abdomen-3": 1.35,
        "lumbar": 1.3,
        "vasto-medial": 1.25,
        "hombro-lado": 1.15,
        "gemelo-interno": 1.2,
        "gemelo-externo": 1.15,
        "biceps-largo": 1.15,
        "biceps-corto": 1.15,
        "triceps-lateral": 1.15,
        "triceps-largo": 1.1,
        "serrato": 0.9,
        "sartorio": 0.8,
        "cuello": 0.7,
    }.items():
        t[IP[k]] = v
    return t[L]


def volumen(r, L, h, fib=None, a=A):
    D = distancias(r, L)
    musc = L > 1
    g = surco(D, a["largo"])
    b = (1 - g) * musc
    b = desenfoca(r, b, 1.8)
    h8 = np.clip((np.where(np.isfinite(h), h, -40) + 40) * 5, 0, 255).astype(np.uint8)
    md = cv2.medianBlur(lleno(r, h8), 41)[r["m"]] / 5.0 - 40
    h = np.where(np.abs(h - md) < 1.6, h, np.nan)
    hn = np.where(np.isfinite(h), h, 0)
    w = np.isfinite(h).astype(np.float32)

    def f(s):
        return desenfoca(r, hn, s) / np.maximum(desenfoca(r, w, s), 1e-3)

    band = np.clip((f(3.5) - f(42)) / 11.45, -0.28, 0.28)
    prop = np.isin(
        L,
        [
            IP[k]
            for k in (
                "dorsal",
                "lumbar",
                "abdomen-1",
                "abdomen-2",
                "abdomen-3",
                "abdomen-4",
                "trapecio-alto",
                "trapecio-medio",
                "trapecio-bajo",
                "infraespinoso",
                "redondo-menor",
                "redondo-mayor",
                "ecm",
                "cuello",
                "psoas",
                "pectineo",
                "gluteo-mayor",
                "gluteo-medio",
                "tensor",
                "aductor-mayor",
                "gracil",
                "hombro-delante",
                "hombro-lado",
                "hombro-detras",
            )
        ],
    ) | (L <= 1)
    band = band * suavepaso(desenfoca(r, w, 6), 0.7, 0.99)
    band = band * (1 - desenfoca(r, prop.astype(np.float32), 8))
    fu = fundido(r) * (1 - 0.45 * suavepaso(r["P"][:, 1], 122, 125) * suavepaso(-r["P"][:, 0], -9, -6))
    H = (a["vientre"] * b * tamano(L) + a["real"] * band * np.where(musc, 1, 0.4)) * fu
    if fib is not None:
        H = H + a["fibra"] * fib * np.clip(b * 1.4 - 0.15, 0, 1) * fu
    return desenfoca(r, H, 0.9), b, band, D


# cuánta masa de más lleva cada músculo
MASA = {
    "hombro-lado": 0.75,
    "hombro-delante": 0.5,
    "hombro-detras": 0.5,
    "biceps-largo": 0.5,
    "biceps-corto": 0.45,
    "braquial": 0.2,
    "triceps-lateral": 0.6,
    "triceps-largo": 0.55,
    "triceps-medial": 0.25,
    "pecho": 0.6,
    "pecho-alto": 0.4,
    "dorsal": 0.55,
    "redondo-mayor": 0.35,
    "infraespinoso": 0.3,
    "trapecio-alto": 0.35,
    "trapecio-medio": 0.3,
    "recto-femoral": 0.6,
    "vasto-lateral": 0.65,
    "vasto-medial": 0.7,
    "biceps-femoral": 0.4,
    "semitendinoso": 0.3,
    "gemelo-externo": 0.55,
    "gemelo-interno": 0.6,
    "soleo": 0.2,
    "gluteo-mayor": 0.35,
    "gluteo-medio": 0.2,
    "braquiorradial": 0.3,
    "flex-cubital": 0.2,
    "flex-radial": 0.2,
    "ext-dedos": 0.2,
    "ext-radial": 0.2,
    "tibial": 0.25,
    "lumbar": 0.3,
    "serrato": 0.15,
}


def cupula(r, L, D):
    """0 en el borde del músculo, 1 en el vientre: para darle masa y para que se hinche al contraerse."""
    d = np.full(len(L), 99, np.float32)
    [np.minimum(d, x + (0 if v > 0.3 else 99), out=d) for v, x in D.items()]
    c = (1 - np.exp(-((d / 2.6) ** 1.3))) * (L > 1)
    return desenfoca(r, c, 7) * fundido(r)


def masa(L):
    m = np.zeros(len(NOM), np.float32)
    [m.__setitem__(IP[k], v) for k, v in MASA.items()]
    return m[L]


def normales(r, H):
    n = r["N"] - gradiente(r, H)
    return n / np.linalg.norm(n, axis=1, keepdims=True)


def sombra(r, H, D):
    c = np.clip((desenfoca(r, H, 12) - H) / 0.22, 0, 1)
    f = np.zeros(len(H), np.float32)
    [np.maximum(f, v * np.exp(-((d / 0.20) ** 2)), out=f) for v, d in D.items()]
    return 1 - 0.42 * c * fundido(r) - 0.30 * f * fundido(r)


def oclusion(r, n=96):
    """Sombra propia del cuerpo en reposo (entre las piernas, axilas, bajo el pecho)."""
    f = TRABAJO / "oclu.npy"
    if f.exists():
        return np.load(f)
    G = fina(1)
    m = trimesh.Trimesh(G["S"] @ mh.pos, G["t"], process=False)
    R = trimesh.ray.ray_pyembree.RayMeshIntersector(m)
    ys, xs = np.nonzero(r["m"])
    q = np.flatnonzero((ys % 4 == 0) & (xs % 4 == 0))
    g = np.random.default_rng(3)
    a = np.zeros(len(q), np.float32)
    o = r["P"][q] + r["N"][q] * 0.35
    for i in range(n):
        d = g.normal(size=(len(q), 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        d = d + r["N"][q] * 1.001
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        t = R.intersects_any(o, d)
        a += ~t
    v = np.zeros(len(ys), np.float32)
    v[q] = a / n
    w = np.zeros(len(ys), np.float32)
    w[q] = 1
    o = desenfoca(r, v, 6) / np.maximum(desenfoca(r, w, 6), 1e-4)
    np.save(f, o)
    return o


def relieve(r, L, h):
    fib = fibras(r, L)
    H, b, _, D = volumen(r, L, h, fib)
    c = cupula(r, L, D)
    C = desenfoca(r, c * masa(L), 5)
    s = sombra(r, H, D) * (1 + 0.07 * fib * np.clip(b * 1.3, 0, 1) * fundido(r))
    s = s * (1 - 0.62 * (1 - np.clip(oclusion(r) * 1.12, 0, 1)) ** 1.15)
    return dict(H=H, n=normales(r, H + C), s=s, C=C, c=c)
