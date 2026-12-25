"""Genera las miniaturas de los ejercicios (img/ej) y las figuras grandes de fondo (img/heroes).
Cada figura va en dos archivos: x.webp (el muñeco) y x-m.webp (máscara de los músculos que trabajan).
Uso: python3 dev/arte.py   (con el servidor de dev/ en el puerto 8794)"""
import asyncio, base64, io, json, os, glob, urllib.parse
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
MINI = {"press-banca": 0.45, "flexiones": 0.5, "plancha": 0.5, "crunch": 0.8, "sentadilla": 0.75, "zancadas": 0.8, "peso-muerto": 0.35,
        "peso-muerto-rumano": 0.8, "hip-thrust": 0.9, "curl-biceps": 0.65, "curl-martillo": 0.65, "elevaciones-laterales": 0.85,
        "dominadas-asistidas": 0.7, "jalon-pecho": 0.7, "remo-sentado": 0.8, "remo-barra": 0.8, "triceps-polea": 0.6, "press-hombro": 0.6,
        "aperturas": 0.6, "abduccion": 0.9, "aduccion": 0.2, "extension-cuadriceps": 0.8, "curl-femoral": 0.8, "press-piernas": 0.4,
        "gemelos": 0.85, "extension-espalda": 0.7, "elevacion-piernas": 0.85, "fondos-asistidos": 0.6, "fondos-triceps": 0.7,
        "press-pecho": 0.7, "press-inclinado": 0.45, "neutro": 0.5}
HEROES = [("press-banca", "press-banca", 0.5, None, None), ("sentadilla", "sentadilla", 0.8, None, None),
          ("dominadas-asistidas", "dominadas-asistidas", 0.8, 200, 0.08), ("curl-biceps", "curl-biceps", 0.8, None, None),
          ("peso-muerto", "peso-muerto", 0.5, None, None), ("zancadas", "zancadas", 0.8, None, None),
          ("remo-sentado", "remo-sentado", 0.8, None, None), ("press-hombro", "press-hombro", 0.8, None, None)]

def img(durl):
    return Image.open(io.BytesIO(base64.b64decode(durl.split(",", 1)[1]))).convert("RGBA")

def guardar(base, brillo, ruta, calidad, recortar=False):
    if recortar:
        al = np.asarray(base)[..., 3]
        ys, xs = np.nonzero(al > 8)
        pad = int(0.03 * max(base.size))
        caja = (max(0, xs.min() - pad), max(0, ys.min() - pad), min(base.size[0], xs.max() + pad), min(base.size[1], ys.max() + pad))
        base, brillo = base.crop(caja), brillo.crop(caja)
    b = np.asarray(brillo).astype(np.float32)
    r, g, bl, a = b[..., 0], b[..., 1], b[..., 2], b[..., 3]
    m = np.clip((r - (g + bl) / 2) * 1.6, 0, 255) * (a / 255)
    mascara = np.zeros(b.shape, dtype=np.uint8)
    mascara[..., :3] = 255
    mascara[..., 3] = m.astype(np.uint8)
    base.save(ruta + ".webp", "WEBP", quality=calidad, alpha_quality=90, method=6)
    Image.fromarray(mascara, "RGBA").save(ruta + "-m.webp", "WEBP", quality=70, alpha_quality=70, method=6)
    return os.path.getsize(ruta + ".webp") + os.path.getsize(ruta + "-m.webp")

async def tanda(pg, lista, w, h, margen):
    q = urllib.parse.urlencode({"w": w, "h": h, "margen": margen, "lista": json.dumps(lista)})
    await pg.set_viewport_size({"width": w, "height": h})
    await pg.goto("http://127.0.0.1:8794/dev/arte.html?" + q)
    await pg.wait_for_function("window.listo===true", timeout=600000)
    err = await pg.evaluate("window.err||''")
    if err: raise SystemExit(err)
    return await pg.evaluate("window.res")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await b.new_page()
        pg.on("pageerror", lambda e: print("ERR", e))
        os.makedirs("img/ej", exist_ok=True); os.makedirs("img/heroes", exist_ok=True)
        res = await tanda(pg, [[k, k, t, None, None] for k, t in MINI.items()], 320, 320, 1.0)
        for f in glob.glob("img/ej/*.webp"): os.remove(f)
        tot = sum(guardar(img(v[0]), img(v[1]), f"img/ej/{k}", 82) for k, v in res.items())
        print(len(res), "miniaturas", tot // 1024, "KB")
        res = await tanda(pg, [list(x) for x in HEROES], 720, 960, 1.0)
        for f in glob.glob("img/heroes/*.webp"): os.remove(f)
        tot = sum(guardar(img(v[0]), img(v[1]), f"img/heroes/{k}", 80, recortar=True) for k, v in res.items())
        print(len(res), "figuras grandes", tot // 1024, "KB")
        await b.close()
asyncio.run(main())
