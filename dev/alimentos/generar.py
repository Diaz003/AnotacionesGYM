"""Genera js/alimentos.js con valores reales por 100 g sacados de CIQUAL 2025 y USDA SR28.
Uso: python3 generar.py <dir_usda> <csv_ciqual> <salida.js> [--revisar]
De dónde sacar las tablas (no van en el repo porque pesan mucho):
  - USDA SR28: paquete npm "fda-nutrient-database", carpeta data/ (ABBREV.txt y FOOD_DES.txt).
  - CIQUAL 2025: https://ciqual.anses.fr (también está en el repo de Open Food Facts:
    openfoodfacts-server/external-data/ciqual/ciqual/CIQUAL2025_ENG_2025_11_03.csv).
Los hidratos del USDA vienen con la fibra dentro; se resta para que cuadre con las etiquetas europeas."""
import json, sys
import tablas
from lista import L

U = tablas.usda(sys.argv[1])
C = tablas.ciqual(sys.argv[2])
salida = sys.argv[3]
revisar = "--revisar" in sys.argv

r1 = lambda x: round(x + 1e-9, 1)
filas, malos, ids = [], [], set()
for nombre, ref, cat, por, alias in L:
    src, k = ref.split(":")
    v = (C if src == "C" else U).get(k)
    if not v:
        malos.append((nombre, ref, "no existe")); continue
    kcal, p, c, g, fib = v["kcal"], v["p"], v["c"], v["g"], v["fibra"]
    if src == "U" and c is not None:
        c = max(0.0, c - (fib or 0))
    if None in (kcal, p, c, g):
        malos.append((nombre, ref, f"faltan datos {kcal} {p} {c} {g}")); continue
    id_ = ("c" if src == "C" else "u") + k
    if id_ in ids: malos.append((nombre, ref, "repetido"))
    ids.add(id_)
    porciones = []
    for trozo in por.split("|"):
        t, gr = trozo.rsplit(":", 1)
        porciones.append(f"{t}:{float(gr):g}")
    filas.append([id_, nombre, cat, round(kcal), r1(p), r1(c), r1(g), r1(fib or 0), "|".join(porciones), alias])
    if revisar:
        print(f"{nombre[:38]:38} {ref:9} {round(kcal):4} {r1(p):5} {r1(c):5} {r1(g):5} | {v['nombre'][:70]}")

if malos:
    print("PROBLEMAS:")
    for m in malos: print("  ", m)
    sys.exit(1)

cab = """/* Tabla de alimentos de AnotacionesGYM. Valores por 100 g (o 100 ml).
   Fuentes oficiales, sin inventar nada:
   - CIQUAL 2025, ANSES (Francia): https://ciqual.anses.fr  (Licence Ouverte / Etalab 2.0)
   - USDA SR28, Departamento de Agricultura de EE. UU. (dominio público)
   Los hidratos son los "disponibles" (sin fibra), igual que en las etiquetas europeas.
   Generado con dev/alimentos/generar.py: no editar a mano.
   [id, nombre, categoría, kcal, proteína, hidratos, grasa, fibra, "porción:g|…", "palabras para buscar"] */
"""
cats = {"carne": "Carne", "pescado": "Pescado y marisco", "huevo": "Huevos", "lacteo": "Lácteos", "cereal": "Pan, cereales y pasta",
        "legumbre": "Legumbres", "verdura": "Verdura", "fruta": "Fruta", "seco": "Frutos secos", "grasa": "Aceites y salsas",
        "dulce": "Dulces y picoteo", "bebida": "Bebidas", "suple": "Suplementos", "plato": "Platos"}
with open(salida, "w", encoding="utf-8") as fh:
    fh.write(cab)
    fh.write("export const CATEGORIAS = " + json.dumps(cats, ensure_ascii=False) + ";\n")
    fh.write("export const ALIMENTOS = [\n")
    for f in filas:
        fh.write(json.dumps(f, ensure_ascii=False, separators=(",", ":")) + ",\n")
    fh.write("];\n")
print(len(filas), "alimentos ->", salida)
