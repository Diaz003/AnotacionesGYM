#!/bin/bash
# empaqueta el visor 3D (three.js + cuerpo + movimientos) en js/visor3d.js
cd "$(dirname "$0")/.." && npx esbuild src/entrada.js --bundle --minify --format=iife --target=es2020,safari15 --legal-comments=eof --outfile=js/visor3d.js --log-level=warning
