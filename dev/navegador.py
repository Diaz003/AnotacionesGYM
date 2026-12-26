"""Abre el Chrome del ordenador para las pruebas y las imágenes (con la tarjeta gráfica en Windows; por software en Linux)."""
import sys
BASE = "http://127.0.0.1:8794/"
ARGS = ["--ignore-gpu-blocklist", "--lang=es-ES"] + (["--use-angle=d3d11"] if sys.platform == "win32" else ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
def abrir(p, *extra): return p.chromium.launch(channel="chrome", args=ARGS + list(extra))
