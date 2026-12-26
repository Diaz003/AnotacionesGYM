"""Junta todo en modelos/cuerpo.bin + modelos/cuerpo.json (lo que carga la app)."""
import json, sys
import numpy as np
D = sys.argv[1].rstrip("/") + "/"; OUT = sys.argv[2].rstrip("/") + "/"
pos = np.load(D + "_pos.npy"); tris = np.load(D + "_tris.npy").astype(np.uint16)
sidx = np.load(D + "_sidx.npy").astype(np.uint8); sw = np.load(D + "_sw.npy").astype(np.uint8); musc = np.load(D + "_musc.npy").astype(np.uint8)
esq = json.load(open(D + "_esqueleto.json")); med = json.load(open(D + "_medidas.json")); nombres = json.load(open(D + "_musc_nombres.json"))
Q = 0.005
qpos = np.round(pos / Q).astype(np.int16)
assert np.abs(pos / Q).max() < 32767
partes = [("pos", qpos), ("idx", tris.flatten()), ("skinIndex", sidx.flatten()), ("skinWeight", sw.flatten()), ("musc", musc.flatten())]
off, buf = {}, b""
for k, a in partes:
    while len(buf) % 4: buf += b"\0"
    off[k] = [len(buf), int(a.size)]
    buf += a.tobytes()
open(OUT + "cuerpo.bin", "wb").write(buf)
huesos = [{k: h[k] for k in ("n", "p", "h", "t", "x", "z")} for h in esq["huesos"]]
json.dump({"v": 1, "q": Q, "nV": int(len(pos)), "partes": off, "huesos": huesos, "musculos": nombres, "medidas": med,
           "licencia": "Malla, esqueleto y pesos: MakeHuman (CC0 1.0). Formas musculares y zonas: AnotacionesGYM."},
          open(OUT + "cuerpo.json", "w"), separators=(",", ":"))
print("bin", len(buf) // 1024, "KB")
