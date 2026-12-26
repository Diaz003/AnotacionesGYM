"""Comprueba que en ninguna postura el cuerpo se atraviesa a sí mismo ni se hunde en el suelo.
Uso: python dev/posturas.py [ejercicios separados por comas]     (con el servidor de dev/navegador.py en marcha)

Saca la malla de cada ejercicio en cinco momentos y lanza rayos desde manos, antebrazos y brazos para saber si
quedan dentro de otra parte del cuerpo. Hace falta numpy, trimesh y embreex."""
import asyncio, base64, sys
import numpy as np, trimesh
from playwright.async_api import async_playwright
from navegador import abrir, BASE

TIEMPOS = [0, 0.25, 0.5, 0.75, 1]
SOBRE_ESTERILLA = ("flexiones", "plancha", "crunch")
ZONAS = {
    "finger": "mano", "wrist": "mano", "metacarpal": "mano", "lowerarm": "antebrazo", "upperarm": "brazo",
    "upperleg": "muslo", "lowerleg": "pierna", "foot": "pie", "toe": "pie",
    "head": "cabeza", "neck": "cabeza", "jaw": "cabeza", "eye": "cabeza", "tongue": "cabeza",
}
# varias direcciones: la malla que se mira tiene huecos (le faltan los brazos) y con una sola habría falsos avisos
RAYOS = [(0.123, 0.981, 0.15), (0.97, 0.2, -0.13), (0.15, -0.2, 0.97), (-0.6, 0.5, -0.62), (0.3, -0.9, -0.3)]

PREPARA = """async () => {
  document.body.innerHTML = '<canvas id="gl" style="width:100px;height:100px"></canvas>';
  window.v = await Visor3D.crear(document.getElementById("gl"), { base: "../modelos/", captura: true, dpr: 1, interactivo: false });
  const g = v.cuerpo.mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, hueso = [];
  for (let i = 0; i < si.count; i++) {
    let m = 0;
    for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, m)) m = k;
    hueso.push(v.cuerpo.info.huesos[si.getComponent(i, m)].n);
  }
  return { tri: [...g.index.array], hueso, ids: Visor3D.ids.filter((i) => i !== "neutro") };
}"""
MALLA = """([id, t]) => {
  v.mostrar(id); v.pose(t);
  const m = v.cuerpo.mesh, p = m.geometry.attributes.position, a = new Float32Array(p.count * 3), q = m.position.clone();
  m.updateMatrixWorld(true); m.skeleton.update();
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i); m.applyBoneTransform(i, q); q.applyMatrix4(m.matrixWorld);
    a.set([q.x, q.y, q.z], i * 3);
  }
  const u = new Uint8Array(a.buffer); let s = "";
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
}"""


def dentro(P, tri, puntos, normales):
    """Cuáles de estos puntos están dentro de la malla."""
    m = trimesh.Trimesh(P, tri, process=False)
    r = trimesh.ray.ray_pyembree.RayMeshIntersector(m)
    o = P[puntos] + normales[puntos] * 0.06
    vueltas = []
    for u in RAYOS:
        d = np.tile(np.array(u) / np.linalg.norm(u), (len(puntos), 1))
        _, rayo, cara = r.intersects_location(o, d, multiple_hits=True)
        w = np.zeros(len(puntos))
        np.add.at(w, rayo, np.sign((m.face_normals[cara] * d[rayo]).sum(1)))
        vueltas.append(w)
    return np.median(vueltas, 0) > 0.5


def revisa(id, P, tri, zona, lado):
    avisos = []
    N = trimesh.Trimesh(P, tri, process=False).vertex_normals
    extremos = np.flatnonzero(np.isin(zona, ("mano", "antebrazo")))
    cuerpo = tri[np.isin(zona[tri[:, 0]], ("tronco", "cabeza", "muslo", "pierna"))]
    mal = dentro(P, cuerpo, extremos, N)
    for z in ("mano", "antebrazo"):
        n = int((mal & (zona[extremos] == z)).sum())
        if n > 20: avisos.append(f"{z} dentro del cuerpo ({n} puntos)")
    for a, b in (("L", "R"), ("R", "L")):
        otro = tri[np.isin(zona[tri[:, 0]], ("mano", "antebrazo", "brazo")) & (lado[tri[:, 0]] == b)]
        n = int(dentro(P, otro, np.flatnonzero(np.isin(zona, ("mano", "antebrazo")) & (lado == a)), N).sum())
        if n > 70: avisos.append(f"un brazo dentro del otro ({n} puntos)")
    hundido = P[:, 1].min() - (1.2 if id in SOBRE_ESTERILLA else 0)
    if hundido < -0.35: avisos.append(f"se hunde {-hundido:.1f} en el suelo")
    return avisos


async def main():
    async with async_playwright() as p:
        nav = await abrir(p)
        pag = await nav.new_page(viewport={"width": 300, "height": 300})
        await pag.goto(f"{BASE}dev/visor.html?ej=neutro&t=0&s=20")
        await pag.wait_for_function("window.listo===true", timeout=60000)
        d = await pag.evaluate(PREPARA)
        tri = np.array(d["tri"]).reshape(-1, 3)
        zona = np.array([next((z for k, z in ZONAS.items() if h.startswith(k)), "tronco") for h in d["hueso"]])
        lado = np.array([h[-1] if h.endswith((".L", ".R")) else "-" for h in d["hueso"]])
        ids = sys.argv[1].split(",") if len(sys.argv) > 1 else d["ids"]
        mal = 0
        for id in ids:
            for t in TIEMPOS:
                P = np.frombuffer(base64.b64decode(await pag.evaluate(MALLA, [id, t])), np.float32).reshape(-1, 3).astype(float)
                for a in revisa(id, P, tri, zona, lado):
                    mal += 1
                    print(f"{id} ({t}): {a}")
        await nav.close()
        print(f"{len(ids)} ejercicios, {len(ids) * len(TIEMPOS)} posturas, {mal} avisos")


asyncio.run(main())
