"""Imágenes del README: la portada, las capturas de dev/prueba.py y la animación del muñeco.
Uso: python dev/docs.py <carpeta de capturas> [portada | capturas | animacion]"""
import asyncio, base64, io, os, sys
from PIL import Image, ImageDraw
from playwright.async_api import async_playwright
from navegador import abrir, BASE

DOCS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs")
CAPTURAS = {
    "hoy": "01-hoy", "descanso": "03-gym-descanso", "tecnica": "06-tecnica", "comida": "09-comida", "anadir": "12-anadir-plato",
    "escaner": "16-escaner-resultado", "ejercicios": "07-ejercicios", "rangos": "18-rangos", "logros": "19-logros", "musica": "05-musica", "cian": "21-hoy-cian",
}
EJERCICIOS = ("sentadilla", "dominadas-asistidas", "press-banca", "elevaciones-laterales", "curl-biceps", "crunch")
MARCO = (58, 58, 64)


def esquinas(im, radio):
    """Recorta en redondo y pone un borde fino, para que se vea bien en claro y en oscuro."""
    w, h = im.size
    m = Image.new("L", (w * 2, h * 2), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 2 - 1, h * 2 - 1), radio * 2, fill=255)
    borde = Image.new("RGBA", (w * 2, h * 2), (0, 0, 0, 0))
    ImageDraw.Draw(borde).rounded_rectangle((1, 1, w * 2 - 2, h * 2 - 2), radio * 2, outline=MARCO + (255,), width=5)
    im = Image.alpha_composite(im.convert("RGBA"), borde.resize((w, h), Image.LANCZOS))
    im.putalpha(m.resize((w, h), Image.LANCZOS))
    return im


def guardar(im, nombre, calidad=90):
    p = os.path.join(DOCS, nombre)
    im.save(p, quality=calidad, method=6)
    print(f"{nombre}: {im.width}x{im.height}, {os.path.getsize(p) // 1024} KB")


def capturas(carpeta):
    for k, f in CAPTURAS.items():
        guardar(esquinas(Image.open(os.path.join(carpeta, f"{f}.png")), 54), f"{k}.webp")


async def portada():
    async with async_playwright() as p:
        nav = await abrir(p)
        for nombre, movil, escala in (("portada", 0, 2), ("portada-movil", 1, 2.5)):
            pag = await nav.new_page(viewport={"width": 900, "height": 700}, device_scale_factor=escala)
            await pag.goto(f"{BASE}dev/portada.html?m={movil}")
            await pag.wait_for_function("window.listo===true", timeout=60000)
            guardar(Image.open(io.BytesIO(await pag.locator("#p").screenshot(omit_background=True))), f"{nombre}.webp", 88)
            if not movil:
                guardar(Image.open(io.BytesIO(await pag.locator("#b").screenshot(omit_background=True))), "abrir.webp", 92)
        await nav.close()


async def animacion(lado=640, n=34, ms=62):
    cuadros = []
    async with async_playwright() as p:
        nav = await abrir(p)
        pag = await nav.new_page(viewport={"width": 400, "height": 400})
        await pag.goto(f"{BASE}dev/animacion.html?s={lado}")
        await pag.wait_for_function("window.listo===true")
        for e in EJERCICIOS:
            for f in await pag.evaluate("([id, n]) => fotogramas(id, n)", [e, n]):
                cuadros.append(esquinas(Image.open(io.BytesIO(base64.b64decode(f.split(",", 1)[1]))), 40))
        await nav.close()
    p = os.path.join(DOCS, "muneco.webp")
    cuadros[0].save(p, save_all=True, append_images=cuadros[1:], duration=ms, loop=0, quality=80, method=4)
    print(f"muneco.webp: {len(cuadros)} fotogramas de {lado}, {os.path.getsize(p) // 1024} KB")


if __name__ == "__main__":
    que = sys.argv[2:] or ["portada", "capturas", "animacion"]
    if "portada" in que:
        asyncio.run(portada())
    if "capturas" in que:
        capturas(sys.argv[1])
    if "animacion" in que:
        asyncio.run(animacion())
