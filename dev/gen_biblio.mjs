// Genera js/biblioteca.js juntando los textos de la v2 con los nuevos y los músculos del visor 3D.
import fs from "fs"; import vm from "vm";
import { EJERCICIOS3D } from "../src/movimientos.js";
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(process.argv[2], "utf8"), ctx); // ruta del js/ejercicios.js de la v2
const V2 = ctx.window.EJERCICIOS;
const N = JSON.parse(fs.readFileSync(new URL("./nuevos.json", import.meta.url), "utf8"));
const GRUPO = {
  pierna: ["press-piernas","sentadilla","extension-cuadriceps","curl-femoral","zancadas","hip-thrust","peso-muerto-rumano","gemelos","abduccion","aduccion"],
  pecho: ["press-banca","press-pecho","press-inclinado","aperturas","flexiones","fondos-asistidos"],
  espalda: ["dominadas-asistidas","jalon-pecho","remo-sentado","remo-barra","peso-muerto","extension-espalda"],
  hombro: ["press-hombro","elevaciones-laterales"],
  brazos: ["curl-biceps","curl-martillo","triceps-polea","fondos-triceps"],
  core: ["crunch","plancha","elevacion-piernas"],
};
const extraMus = { "press-piernas": { s: ["isquios", "aductores"] } };
const out = {};
for (const [g, ids] of Object.entries(GRUPO)) for (const id of ids) {
  const src = V2[id] || N[id];
  if (!src) throw new Error("falta texto: " + id);
  if (!EJERCICIOS3D[id]) throw new Error("falta 3D: " + id);
  const mus = { ...EJERCICIOS3D[id].musculos, ...(extraMus[id] || {}) };
  out[id] = {
    nombre: src.nombre, grupo: g, equipo: src.maquina || src.equipo,
    ...(src.asistido ? { asistido: true } : {}), ...(src.unidad ? { unidad: src.unidad } : {}),
    musculos: mus, pasos: src.pasos, consejos: src.consejos, errores: src.errores, ref: src.ref, yt: src.yt,
  };
}
const head = `/* Biblioteca de ejercicios de AnotacionesGYM (textos propios).
 * musculos.p = principales (rosa en el muñeco), musculos.s = secundarios (lila).
 * asistido: el peso es la AYUDA de la máquina: progresar es necesitar menos kg.
 */
`;
fs.writeFileSync(new URL("../js/biblioteca.js", import.meta.url), head + "window.BIBLIO = " + JSON.stringify(out, null, 1) + ";\n");
console.log(Object.keys(out).length, "ejercicios");
