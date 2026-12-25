"""Zonas musculares del cuerpo (en la postura de reposo). Cada vértice guarda sus 2 músculos con más intensidad (0-1)."""
import json, sys
import numpy as np
D = sys.argv[1].rstrip("/") + "/"
pos = np.load(D + "_pos.npy"); tris = np.load(D + "_tris.npy"); sidx = np.load(D + "_sidx.npy"); sw = np.load(D + "_sw.npy").astype(float) / 255
esq = json.load(open(D + "_esqueleto.json")); H = {h["n"]: h for h in esq["huesos"]}; NOM = [h["n"] for h in esq["huesos"]]
nV = len(pos)
# normales
nr = np.zeros_like(pos)
a, b, c = pos[tris[:, 0]], pos[tris[:, 1]], pos[tris[:, 2]]
fn = np.cross(b - a, c - a)
for k in range(3): np.add.at(nr, tris[:, k], fn)
nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-12
x, y, z = pos[:, 0], pos[:, 1], pos[:, 2]; ax = np.abs(x); lado = np.sign(x)
nx, ny, nz = nr[:, 0], nr[:, 1], nr[:, 2]

def ss(e0, e1, v):  # smoothstep
    t = np.clip((v - e0) / (e1 - e0 + 1e-12), 0, 1); return t * t * (3 - 2 * t)
def ventana(v, a0, a1, r):  # 1 dentro de [a0,a1], suave en los bordes
    return ss(a0 - r, a0 + r, v) * (1 - ss(a1 - r, a1 + r, v))
def peso_grupo(nombres):
    w = np.zeros(nV)
    ids = [NOM.index(n) for n in nombres if n in NOM]
    for k in range(4):
        m = np.isin(sidx[:, k], ids); w[m] += sw[m, k]
    return w

def limb(base, j0, j1, sufijos=(".L", ".R"), t_cero=None):
    """devuelve t (0 en j0, 1 en j1), ángulo respecto a delante (grados, 0 = delante, 90 = lateral, ±180 = detrás), dominancia"""
    T = np.zeros(nV); ANG = np.zeros(nV); DOM = np.zeros(nV); MED = np.zeros(nV)
    for s in sufijos:
        p0 = np.array(H[j0[0] + s][j0[1]]); p1 = np.array(H[j1[0] + s][j1[1]])
        a = p1 - p0; L = np.linalg.norm(a); a /= L
        d = pos - p0; t = d @ a / L
        rad = d - np.outer(d @ a, a)
        fr = np.array([0, 0, 1.0]); fr -= (fr @ a) * a; fr /= np.linalg.norm(fr)
        lat = np.cross(a, fr)  # perpendicular
        # que "lat" apunte hacia fuera del cuerpo
        if lat @ np.array([1.0 if s == ".L" else -1.0, 0, 0]) < 0: lat = -lat
        ang = np.degrees(np.arctan2(rad @ lat, rad @ fr))   # + hacia fuera
        w = peso_grupo([n + s for n in base])
        m = w > DOM
        T[m] = t[m]; ANG[m] = ang[m]; DOM[m] = w[m]
    return T, ANG, DOM

M = {}
def elipse(cx, cy, rx, ry, rot=0.0, sim=True):
    """intensidad de una elipse en el plano x-y (en los dos lados si sim)"""
    xx = ax if sim else x
    c, s_ = np.cos(np.radians(rot)), np.sin(np.radians(rot))
    dx = (xx - cx); dy = (y - cy)
    u = (c * dx + s_ * dy) / rx; v = (-s_ * dx + c * dy) / ry
    r = np.sqrt(u * u + v * v)
    return 1 - ss(0.75, 1.05, r)
def ancho(t, t0, t1, a_max, pot=0.6):
    """ancho angular que crece y decrece a lo largo del músculo (forma de huso)"""
    u = np.clip((t - t0) / (t1 - t0), 0, 1)
    return a_max * np.power(np.sin(np.pi * u), pot) + 1e-3
# ---- brazos
t, ang, dom = limb(["upperarm01", "upperarm02"], ("upperarm01", "h"), ("upperarm02", "t"))
domb = ss(0.35, 0.6, dom)
w = ancho(t, 0.18, 0.98, 70)
M["biceps"] = domb * (1 - ss(w * 0.75, w * 1.05, np.abs(ang))) * ventana(t, 0.2, 0.95, 0.06)
w = ancho(t, 0.02, 0.92, 75)
M["triceps"] = domb * (1 - ss(w * 0.75, w * 1.05, 180 - np.abs(ang))) * ventana(t, 0.05, 0.9, 0.06)
t2, ang2, dom2 = limb(["lowerarm01", "lowerarm02"], ("lowerarm01", "h"), ("lowerarm02", "t"))
M["antebrazos"] = ss(0.35, 0.6, dom2) * (1 - ss(0.45, 0.72, t2)) * ss(-0.08, 0.06, t2)
# ---- hombros: alrededor de la articulación del hombro
for s_ in (".L", ".R"):
    c = np.array(H["upperarm01" + s_]["h"]) + np.array([2.2 if s_ == ".L" else -2.2, 0.5, 0])
    d = np.linalg.norm((pos - c) * [1, 0.85, 1.05], axis=1)
    v = (1 - ss(6.0, 9.2, d)) * ss(10.5, 13.0, ax) * (lado == (1 if s_ == ".L" else -1))
    M["hombros"] = np.maximum(M.get("hombros", np.zeros(nV)), v)
# ---- piernas
t, ang, dom = limb(["upperleg01", "upperleg02"], ("upperleg01", "h"), ("upperleg02", "t"))
domm = ss(0.3, 0.55, dom)
w = 92 - 48 * ss(0.55, 0.95, t)
M["cuadriceps"] = domm * (1 - ss(w * 0.8, w * 1.08, np.abs(ang + 8 * ss(0.6, 0.95, t)))) * ventana(t, 0.12 + 0.06 * (ang < 0), 0.93, 0.07)
w = ancho(t, 0.1, 0.95, 62)
M["isquios"] = domm * (1 - ss(w * 0.75, w * 1.05, 180 - np.abs(ang))) * ventana(t, 0.14, 0.9, 0.06)
M["aductores"] = domm * (1 - ss(28, 48, np.abs(ang + 95))) * (1 - ss(0.35, 0.68, t)) * ss(-0.05, 0.05, t)
t, ang, dom = limb(["lowerleg01", "lowerleg02"], ("lowerleg01", "h"), ("lowerleg02", "t"))
w = ancho(t, 0.0, 0.62, 80, 0.5)
M["gemelos"] = ss(0.35, 0.6, dom) * (1 - ss(w * 0.75, w * 1.05, 180 - np.abs(ang))) * ventana(t, 0.03, 0.6, 0.05)
# ---- tronco
tronco = ss(0.3, 0.6, peso_grupo(["spine01", "spine02", "spine03", "spine04", "spine05", "breast.L", "breast.R", "clavicle.L", "clavicle.R", "pelvis.L", "pelvis.R", "root", "neck01"]))
fr = ss(0.15, 0.45, nz); de = ss(0.1, 0.45, -nz)
M["pecho"] = tronco * fr * ss(2, 6, z) * np.maximum(elipse(7.2, 113.2, 8.2, 6.4, -14), elipse(12.5, 116.5, 4.2, 4.2) * ss(1, 4, z)) * (1 - ss(0.3, 1.2, 1.3 - ax))
# abdominales: recto con sus "cuadritos" y oblicuos
recto = ventana(y, 84, 105.5 - 0.15 * ax, 1.6) * (1 - ss(5.0, 6.8, ax))
surcos = np.clip(np.exp(-(ax / 0.55) ** 2) + sum(np.exp(-((y - yy) / 0.55) ** 2) for yy in (91.0, 95.6, 100.2)) * (1 - ss(4, 6, ax)), 0, 1)
oblicuo = ventana(y, 84, 101, 2.2) * ventana(ax, 6.0, 11.0, 1.2) * 0.8
M["abdomen"] = tronco * fr * np.maximum(recto * (1 - 0.55 * surcos), oblicuo)
M["dorsales"] = tronco * ss(-0.3, 0.1, -nz) * ventana(y, 93 + (16 - np.minimum(ax, 16)) * 0.55, 117, 1.8) * ventana(ax, 6.0, 17.5, 1.5) * (1 - ss(1, 5, z))
rombo = 1 - ss(0.8, 1.05, ax / 9.5 + np.abs(y - 112.0) / 8.5)
M["espaldaMedia"] = tronco * de * rombo
M["lumbares"] = tronco * de * ventana(y, 83, 102, 1.8) * np.exp(-((ax - 3.0) / 2.2) ** 2)
hw = np.where(y > 121, 15.5 - (y - 121) * 0.95, 15.5 - (121 - y) * 0.78)
M["trapecio"] = (tronco + ss(0.3, 0.6, peso_grupo(["neck01", "neck02"]))).clip(0, 1) * ss(-0.1, 0.3, -nz + 0.6 * ny) * ventana(y, 102, 133, 1.5) * (1 - ss(hw - 2.5, hw + 0.5, ax))
glu = ss(0.2, 0.5, peso_grupo(["pelvis.L", "pelvis.R", "upperleg01.L", "upperleg01.R", "root", "spine05"]))
M["gluteos"] = glu * ss(0.0, 0.4, -nz) * elipse(6.6, 75.5, 7.6, 8.8, 8) * ss(0.3, 1.2, ax)
M["gluteoMedio"] = glu * ss(0.35, 0.7, np.abs(nx)) * elipse(11.5, 83.5, 3.6, 5.5, -10) * (1 - ss(0.2, 0.6, -nz))

NOMBRES = ["cuadriceps", "isquios", "gluteos", "gluteoMedio", "aductores", "gemelos", "pecho", "hombros", "triceps", "biceps", "antebrazos", "dorsales", "espaldaMedia", "lumbares", "trapecio", "abdomen"]
mat = np.stack([M[n] for n in NOMBRES], axis=1)
mat = np.clip(mat, 0, 1)
orden = np.argsort(-mat, axis=1)
musc = np.zeros((nV, 4), np.uint8)
for k in range(2):
    ids = orden[:, k]; val = mat[np.arange(nV), ids]
    musc[:, 2 * k] = ids; musc[:, 2 * k + 1] = np.round(val * 255).astype(np.uint8)
np.save(D + "_musc.npy", musc)
for i, n in enumerate(NOMBRES): print(f"{n:13s} vértices>0.5: {(mat[:, i] > 0.5).sum()}")
json.dump(NOMBRES, open(D + "_musc_nombres.json", "w"))
