"""Fabrica el muñeco de la app: python dev/cuerpo/hacer.py [carpeta de salida]

Pasos: atlas -> registro -> textura -> piezas -> relieve -> exporta. Lo intermedio se guarda en _trabajo
(si cambias un paso, borra de ahí lo que dependa de él). Hace falta: numpy, scipy, numba, opencv-python, pillow,
matplotlib, trimesh y embreex.
"""

import sys
import time
from pathlib import Path

import atlas

atlas.bajar()

from exporta import exporta  # noqa: E402  (necesitan el atlas ya bajado)
from piezas import etiquetas, suaviza  # noqa: E402
from relieve import relieve  # noqa: E402
from textura import base  # noqa: E402

if __name__ == "__main__":
    t0 = time.time()
    r = base()
    L, fuera, extra = etiquetas(r)
    L = suaviza(r, L, fuera)
    z = relieve(r, L, extra["h"])
    exporta(sys.argv[1] if len(sys.argv) > 1 else str(Path(__file__).resolve().parents[2] / "modelos"), r, L, z)
    print(round(time.time() - t0), "s")
