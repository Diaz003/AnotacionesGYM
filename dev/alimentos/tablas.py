"""Lee las dos tablas oficiales: USDA SR28 (EE. UU.) y CIQUAL 2025 (Francia, ANSES).
Uso: python3 tablas.py <dir_usda> <csv_ciqual> buscar "palabras" ..."""
import csv, re, sys

def num(s):
    s = (s or "").strip().replace(",", ".")
    if s in ("", "-", "traces"): return 0.0 if s == "traces" else None
    if s.startswith("<"): return 0.0
    try: return float(s)
    except ValueError: return None

def usda(d):
    d = d.rstrip("/") + "/"
    desc = {}
    for ln in open(d + "FOOD_DES.txt", encoding="latin-1"):
        p = ln.rstrip("\r\n").split("^")
        desc[p[0].strip("~")] = p[2].strip("~")
    out = {}
    for ln in open(d + "ABBREV.txt", encoding="latin-1"):
        p = [x.strip("~") for x in ln.rstrip("\r\n").split("^")]
        k = p[0]
        f = lambda i: num(p[i])
        out[k] = dict(fuente="USDA", id=k, nombre=desc.get(k, p[1]), kcal=f(3), p=f(4), g=f(5), c=f(7),
                      fibra=f(8), azucar=f(9), sal=None if f(14) is None else round(f(14) * 2.5 / 1000, 2),
                      por=[(f(48), p[49]), (f(50), p[51])])
    return out

def ciqual(path):
    out = {}
    with open(path, encoding="utf-8") as fh:
        r = csv.reader(fh, delimiter="\t")
        cab = next(r)
        cab = [re.sub(r"\s+", " ", c) for c in cab]
        def col(pref):
            for i, c in enumerate(cab):
                if c.startswith(pref): return i
            raise KeyError(pref)
        iK = col("Energy, Regulation EU No 1169 2011 (kcal"); iP = col("Protein (g"); iC = col("Carbohydrate (g")
        iG = col("Fat (g"); iF = col("Fibres (g"); iA = col("Sugars (g"); iS = col("Salt (g")
        for row in r:
            if len(row) < 20: continue
            k = row[6]
            out[k] = dict(fuente="CIQUAL", id=k, nombre=row[7], grupo=row[4], kcal=num(row[iK]), p=num(row[iP]),
                          c=num(row[iC]), g=num(row[iG]), fibra=num(row[iF]), azucar=num(row[iA]), sal=num(row[iS]), por=[])
    return out

def buscar(tab, q, n=8):
    pal = [w.lower() for w in re.split(r"[ ,]+", q) if w]
    r = [v for v in tab.values() if all(w in v["nombre"].lower() for w in pal)]
    r.sort(key=lambda v: len(v["nombre"]))
    return r[:n]

if __name__ == "__main__":
    U = usda(sys.argv[1]); C = ciqual(sys.argv[2])
    print(len(U), "USDA,", len(C), "CIQUAL")
    for q in sys.argv[4:]:
        print("==", q)
        for v in buscar(C, q, int(__import__("os").environ.get("NC", 8))): print("   C", v["id"], v["nombre"], "|", v["kcal"], v["p"], v["c"], v["g"])
        for v in buscar(U, q, int(__import__("os").environ.get("NU", 4))): print("   U", v["id"], v["nombre"], "|", v["kcal"], v["p"], v["c"], v["g"])
