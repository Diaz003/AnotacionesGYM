# Cómo se fabrica el muñeco

`python dev/cuerpo/hacer.py` crea los archivos de `modelos/` partiendo de un cuerpo de MakeHuman y de un atlas de anatomía. La primera vez baja lo que necesita (unos 60 MB, en `_trabajo/`, que no se sube).

| Paso | Qué hace |
|---|---|
| `base/` | El cuerpo de partida: proporciones de alguien que entrena, esqueleto y pesos. `construir.py`, `musculos.py` y `exportar.py` lo sacan de [MakeHuman](http://www.makehumancommunity.org) (CC0) |
| `atlas.py` | Baja de [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html) solo las 121 piezas que hacen falta (las de `atlas.json`) |
| `registro.py` | Pone el muñeco en la postura del atlas y ajusta una piel a la otra, para saber qué punto de un cuerpo es cada punto del otro |
| `textura.py` | Lanza un rayo hacia dentro desde cada punto de la piel y apunta qué músculo encuentra y a qué profundidad |
| `piezas.py` | Decide el músculo de cada punto. Traza lo que el atlas no trae (dorsal, abdomen y lumbares) y limpia los bordes |
| `fibras.py`, `relieve.py` | Dan volumen a cada músculo, dibujan los surcos y las fibras en su dirección y calculan la sombra |
| `exporta.py` | Suaviza la malla y escribe lo que carga la app |

Los músculos quedan en 59 piezas con nombre (`dorsal`, `vasto-lateral`, `pecho-alto`…), agrupadas en los 16 grupos de la app. En `src/movimientos.js`, un ejercicio puede encender un grupo entero o solo algunas piezas (`piezas`).

`python dev/posturas.py` comprueba después que ningún ejercicio se atraviesa a sí mismo ni se hunde en el suelo.

Hace falta Python con `numpy scipy numba opencv-python pillow matplotlib trimesh embreex` (y `playwright` para las pruebas).

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.
