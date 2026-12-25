"""GIF del cuerpo 3D: python3 dev/gif.py ej1,ej2 salida.gif [n] [tamaño]"""
import asyncio, base64, io, sys
from playwright.async_api import async_playwright
from PIL import Image
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
async def main(ids, out, n, S, azs):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        g = await b.new_page(viewport={"width": 400, "height": 400})
        await g.goto(f"http://127.0.0.1:8794/dev/gif.html?ej={ids}&n={n}&az={azs}")
        await g.wait_for_function("window.listo===true", timeout=600000)
        frames = await g.evaluate("window.frames")
        await b.close()
    ims = [Image.open(io.BytesIO(base64.b64decode(f.split(",", 1)[1]))).convert("RGBA") for f in frames]
    fondo = Image.new("RGBA", ims[0].size, (6, 6, 8, 255))
    ims = [Image.alpha_composite(fondo, i).convert("RGB").resize((S, S), Image.LANCZOS) for i in ims]
    mos = Image.new("RGB", (S * 6, S * (len(ims[::3]) // 6 + 1)))
    for k, im in enumerate(ims[::3]): mos.paste(im, ((k % 6) * S, (k // 6) * S))
    pal = mos.quantize(colors=160, method=Image.MEDIANCUT)
    q = [i.quantize(palette=pal, dither=Image.Dither.NONE) for i in ims]
    q[0].save(out, save_all=True, append_images=q[1:], duration=66, loop=0, optimize=True, disposal=1)
ids = sys.argv[1]; out = sys.argv[2]; n = int(sys.argv[3]) if len(sys.argv) > 3 else 20; S = int(sys.argv[4]) if len(sys.argv) > 4 else 320
azs = sys.argv[5] if len(sys.argv) > 5 else ""
asyncio.run(main(ids, out, n, S, azs))
