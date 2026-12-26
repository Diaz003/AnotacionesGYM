"""Construye el cuerpo 3D de la app a partir de MakeHuman (CC0).
Uso: python3 construir.py <carpeta makehuman/data> <carpeta de salida>
Salida: cuerpo.bin (malla, pesos de huesos, zonas musculares) y cuerpo.json (huesos y datos).
"""
import json, sys, struct
import numpy as np

B = sys.argv[1].rstrip("/") + "/"
OUT = sys.argv[2].rstrip("/") + "/"

# ---------------------------------------------------------------- malla base
V, caras = [], []
grupo = None
for ln in open(B + "3dobjs/base.obj"):
    if ln.startswith("v "): V.append([float(x) for x in ln.split()[1:4]])
    elif ln.startswith("g "): grupo = ln.split()[1]
    elif ln.startswith("f "): caras.append((grupo, [int(t.split("/")[0]) - 1 for t in ln.split()[1:]]))
V = np.array(V, dtype=np.float64)

def target(ruta):
    d = np.zeros_like(V)
    for ln in open(B + "targets/" + ruta + ".target"):
        if ln.startswith("#") or not ln.strip(): continue
        p = ln.split(); d[int(p[0])] += [float(x) for x in p[1:4]]
    return d

# cuerpo atlético: joven, mucha masa muscular y poca grasa
P = V.copy()
for r in ("african", "asian", "caucasian"): P += target(f"macrodetails/{r}-male-young") / 3
for k, w in {"averagemuscle-averageweight": 0.21, "averagemuscle-minweight": 0.09, "maxmuscle-averageweight": 0.49, "maxmuscle-minweight": 0.21}.items():
    P += w * target(f"macrodetails/universal-male-young-{k}")
for ruta, w in [("torso/torso-muscle-pectoral-incr", 0.55), ("torso/torso-muscle-dorsi-incr", 0.6), ("torso/torso-vshape-incr", 0.45),
                ("stomach/stomach-tone-incr", 0.5), ("buttocks/buttocks-volume-incr", 0.15), ("neck/neck-scale-horiz-incr", 0.25)] + \
               [(f"armslegs/{s}-{p}-incr", w) for s in "lr" for p, w in (("upperarm-muscle", 0.55), ("upperarm-shoulder-muscle", 0.6), ("lowerarm-muscle", 0.35), ("upperleg-muscle", 0.45), ("lowerleg-muscle", 0.4))]:
    P += w * target(ruta)

# ---------------------------------------------------------------- escala a las unidades de la app (≈ 1,17 cm)
pies = P[:, 1].min()
ESC = 151.0 / (P[:, 1].max() - pies) * 0.985    # un pelín más bajo que el muñeco viejo (la cabeza ya no es una bola)
P = (P - [0, pies, 0]) * ESC                     # suelo en y = 0

# ---------------------------------------------------------------- esqueleto
sk = json.load(open(B + "rigs/default.mhskel"))
juntas = {k: P[v].mean(axis=0) for k, v in sk["joints"].items()}
nombres = list(sk["bones"].keys())
# orden: padres antes que hijos
orden, puestos = [], set()
while len(orden) < len(nombres):
    for n in nombres:
        par = sk["bones"][n]["parent"]
        if n not in puestos and (par is None or par in puestos): orden.append(n); puestos.add(n)
idx = {n: i for i, n in enumerate(orden)}
def unit(v): n = np.linalg.norm(v); return v / n if n > 1e-9 else v
huesos = []
for n in orden:
    b = sk["bones"][n]
    h, t = juntas[b["head"]], juntas[b["tail"]]
    y = unit(t - h)
    pl = [juntas[j] for j in sk["planes"][b["rotation_plane"]]]
    nrm = unit(np.cross(pl[1] - pl[0], pl[2] - pl[1]))
    x = nrm - np.dot(nrm, y) * y
    if np.linalg.norm(x) < 1e-6: x = np.cross(y, [0, 0, 1])
    x = unit(x); z = np.cross(x, y)
    huesos.append({"n": n, "p": idx[b["parent"]] if b["parent"] else -1, "h": h.round(4).tolist(), "t": t.round(4).tolist(), "x": x.round(5).tolist(), "z": z.round(5).tolist()})

# ---------------------------------------------------------------- solo la piel del cuerpo
tris, usados = [], set()
for g, f in caras:
    if g != "body": continue
    for i in range(1, len(f) - 1): tris.append((f[0], f[i], f[i + 1]))
    usados.update(f)
usados = sorted(usados)
nuevo = {v: i for i, v in enumerate(usados)}
pos = P[usados]
nV = len(pos)

# pesos: 4 huesos por vértice
w = json.load(open(B + "rigs/default_weights.mhw"))["weights"]
lista = [[] for _ in range(nV)]
for n, pares in w.items():
    if n not in idx: continue
    for v, peso in pares:
        if v in nuevo: lista[nuevo[v]].append((peso, idx[n]))
sIdx = np.zeros((nV, 4), np.uint8 if len(orden) < 256 else np.uint16)
sW = np.zeros((nV, 4), np.uint8)
sinPeso = 0
for i, l in enumerate(lista):
    l.sort(reverse=True); l = l[:4]
    if not l: sinPeso += 1; l = [(1.0, idx["root"])]
    tot = sum(p for p, _ in l)
    q = [int(round(255 * p / tot)) for p, _ in l]
    q[0] += 255 - sum(q)
    for k, (p, b) in enumerate(l): sIdx[i, k] = b; sW[i, k] = q[k]

np.save(OUT + "_pos.npy", pos); np.save(OUT + "_tris.npy", np.array(tris)); np.save(OUT + "_sidx.npy", sIdx); np.save(OUT + "_sw.npy", sW)
json.dump({"huesos": huesos, "escala": ESC, "usados": usados}, open(OUT + "_esqueleto.json", "w"))
print("vértices", nV, "triángulos", len(tris), "huesos", len(orden), "sin peso", sinPeso, "escala", round(ESC, 3), "alto", round(pos[:, 1].max(), 1))
# lado izquierdo del personaje = +X ?
print("hombro .L x =", round(juntas[sk["bones"]["upperarm01.L"]["head"]][0], 2), " nariz z =", round(P[usados][:, 2].max(), 2))

# ---------------------------------------------------------------- medidas para las animaciones
J = {h["n"]: h for h in huesos}
def pt(n, k="h"): return np.array(J[n][k])
cad = (pt("upperleg01.L") + pt("upperleg01.R")) / 2          # centro de la pelvis (entre las caderas)
bola = np.mean([pt(f"toe{i}-1.L") for i in range(1, 6)], axis=0)
med = {
    "pelvis": cad.round(4).tolist(),
    "cadera": (pt("upperleg01.L") - cad).round(4).tolist(),
    "hombro": (pt("upperarm01.L") - cad).round(4).tolist(),
    "cuello": (pt("neck01") - cad).round(4).tolist(),
    "cabeza": (pt("head") - cad).round(4).tolist(),
    "brazo": float(np.linalg.norm(pt("lowerarm01.L") - pt("upperarm01.L"))),
    "antebrazo": float(np.linalg.norm(pt("wrist.L") - pt("lowerarm01.L"))),
    "muslo": float(np.linalg.norm(pt("lowerleg01.L") - pt("upperleg01.L"))),
    "pierna": float(np.linalg.norm(pt("foot.L") - pt("lowerleg01.L"))),
    "pie": float(np.linalg.norm(bola - pt("foot.L"))),
    "tobillo": float(pt("foot.L")[1]),
    "bolaRest": (bola - pt("foot.L")).round(4).tolist(),
    "mano": (pt("finger3-1.L") - pt("wrist.L")).round(4).tolist(),
}
# normal de la palma en reposo (hacia donde se doblan los dedos)
for s in (".L", ".R"):
    base_ = pt("finger3-1" + s); punta = pt("finger3-3" + s, "t"); a = unit(base_ - pt("wrist" + s))
    v = punta - base_; med["palma" + s] = unit(v - np.dot(v, a) * a).round(5).tolist()
print(json.dumps({k: (round(v, 2) if isinstance(v, float) else v) for k, v in med.items()}))
json.dump(med, open(OUT + "_medidas.json", "w"))
