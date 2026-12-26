"""Rehace la lista de archivos de sw.js (lo que se guarda para funcionar sin internet) con la versión de package.json.
Uso: python dev/sw.py     (cada vez que se publica algo nuevo, subiendo antes la versión)"""
import json, os, re
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
version = json.load(open(os.path.join(RAIZ, "package.json"), encoding="utf-8"))["version"]
lista = ["./", "index.html", "manifest.webmanifest", "css/app.css"]
for carpeta, ext in [("js", ".js"), ("fonts", ".woff2"), ("icons", ""), ("img/ej", ".webp"), ("img/heroes", ".webp"), ("modelos", "")]:
    for f in sorted(os.listdir(os.path.join(RAIZ, carpeta))):
        if f.startswith(".") or (ext and not f.endswith(ext)) or f.endswith(".txt"): continue
        lista.append(f"{carpeta}/{f}")
p = os.path.join(RAIZ, "sw.js")
s = open(p, encoding="utf-8").read()
s = re.sub(r'const CACHE = "[^"]*";', f'const CACHE = "anotacionesgym-v{version}";', s)
s = re.sub(r"const ARCHIVOS = \[[\s\S]*?\];", "const ARCHIVOS = [\n" + "".join(f'  "{x}",\n' for x in lista) + "];", s)
open(p, "w", encoding="utf-8", newline="\n").write(s)
peso = sum(os.path.getsize(os.path.join(RAIZ, x)) for x in lista[1:])
print(f"{len(lista)} archivos en la caché, versión {version}, {peso / 1e6:.1f} MB")
