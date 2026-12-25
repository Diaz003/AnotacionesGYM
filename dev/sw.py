"""Rehace la lista de archivos de sw.js (lo que se guarda para funcionar sin internet) y sube la versión.
Uso: python3 dev/sw.py 4.0.0"""
import os, re, sys
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
version = sys.argv[1] if len(sys.argv) > 1 else "4.0.0"
lista = ["./", "index.html", "manifest.webmanifest", "css/app.css"]
for carpeta, ext in [("js", ".js"), ("fonts", ".woff2"), ("icons", ""), ("img/ej", ".webp"), ("img/heroes", ".webp"), ("modelos", "")]:
    for f in sorted(os.listdir(os.path.join(RAIZ, carpeta))):
        if f.startswith(".") or (ext and not f.endswith(ext)) or f.endswith(".txt"): continue
        lista.append(f"{carpeta}/{f}")
p = os.path.join(RAIZ, "sw.js")
s = open(p).read()
s = re.sub(r'const CACHE = "[^"]*";', f'const CACHE = "anotacionesgym-v{version}";', s)
s = re.sub(r"const ARCHIVOS = \[[\s\S]*?\];", "const ARCHIVOS = [\n" + "".join(f'  "{x}",\n' for x in lista) + "];", s)
open(p, "w").write(s)
print(len(lista), "archivos en la caché, versión", version)
