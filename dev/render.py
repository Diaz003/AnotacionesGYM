import sys, asyncio
from playwright.async_api import async_playwright
ARGS=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist","--enable-webgl"]
async def main(ids, ts, out, az=None, size=300, el=None):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        pg = await b.new_page(viewport={"width":size*len(ts),"height":size*len(ids)})
        msgs=[]
        pg.on("console", lambda m: msgs.append(m.type+": "+m.text))
        pg.on("pageerror", lambda e: msgs.append("PAGEERROR: "+str(e)))
        url=f"http://127.0.0.1:8794/dev/visor.html?ej={','.join(ids)}&t={','.join(map(str,ts))}&s={size}"
        if az not in (None,"-"): url+=f"&az={az}"
        if el not in (None,"-"): url+=f"&el={el}"
        await pg.goto(url)
        await pg.wait_for_function("window.listo===true", timeout=240000)
        err = await pg.evaluate("window.err||''")
        if err: print("ERR:", err)
        await pg.screenshot(path=out)
        for m in msgs:
            if "GPU stall" in m or "ReadPixels" in m: continue
            print(m)
        await b.close()
ids=sys.argv[1].split(","); ts=[float(x) for x in sys.argv[2].split(",")]; out=sys.argv[3]
az=sys.argv[4] if len(sys.argv)>4 else None
size=int(sys.argv[5]) if len(sys.argv)>5 else 300
el=sys.argv[6] if len(sys.argv)>6 else None
asyncio.run(main(ids,ts,out,az,size,el))
