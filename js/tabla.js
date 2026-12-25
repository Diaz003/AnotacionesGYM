/* Buscar en la tabla de alimentos (CIQUAL + USDA) y en mis productos escaneados. */
import { ALIMENTOS, CATEGORIAS } from "./alimentos.js";

export { CATEGORIAS };
export const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ñ/g, "n");
const VACIAS = new Set(["de", "del", "con", "la", "el", "los", "las", "en", "y", "a", "al", "un", "una", "sin"]);

const leerPorciones = (t) => (t ? t.split("|").map((x) => { const i = x.lastIndexOf(":"); return [x.slice(0, i), +x.slice(i + 1)]; }) : []);
export const TABLA = ALIMENTOS.map(([id, nombre, cat, kcal, p, c, g, fibra, por, alias]) => ({
  id, nombre, cat, kcal, p, c, g, fibra, porciones: leerPorciones(por), alias,
  fuente: id[0] === "c" ? "ciqual" : "usda",
}));
const porIdTabla = new Map(TABLA.map((a) => [a.id, a]));
export const deTabla = (id) => porIdTabla.get(id) || null;

export const FUENTES = {
  ciqual: { corto: "CIQUAL", largo: "Tabla oficial CIQUAL (ANSES, Francia)" },
  usda: { corto: "USDA", largo: "Tabla oficial USDA (EE. UU.)" },
  off: { corto: "Etiqueta", largo: "Etiqueta del producto (Open Food Facts)" },
  mio: { corto: "Mío", largo: "Lo apuntaste tú" },
};

const raiz = (w) => (w.length > 4 && w.endsWith("es") && !w.endsWith("ses") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);
const trozos = (q) => norm(q).split(/[^a-z0-9%]+/).filter((w) => w && !VACIAS.has(w)).map(raiz);
const clave = new WeakMap();
const claveDe = (a) => {
  let k = clave.get(a);
  if (!k) { k = { nom: norm(a.nombre), pal: norm(`${a.nombre} ${a.marca || ""} ${a.alias || ""}`).split(/[^a-z0-9%]+/).filter(Boolean) }; clave.set(a, k); }
  return k;
};

// lo más típico sale antes (y lo que tú más apuntas, todavía antes)
const POPULARES = new Set(["c36018", "u20045", "c22000", "c26039", "u08120", "c13005", "c19041", "u01256", "c17270", "c7001", "c9811",
  "c4003", "c22010", "c6207", "c13039", "c20360", "c20532", "c19593", "c7200", "u14066", "c13034", "c15000", "c26036", "c26044", "c28845"]);
let usos = {};
export const ponerUsos = (u) => { usos = u || {}; };

// puntúa un alimento para una búsqueda (0 = no sale)
function puntos(a, ws, qn) {
  const k = claveDe(a);
  let s = 0;
  for (const w of ws) {
    let mejor = 0;
    for (const p of k.pal) {
      if (p === w) { mejor = 3; break; }
      if (p.startsWith(w)) mejor = Math.max(mejor, 2);
      else if (w.length >= 4 && p.includes(w)) mejor = Math.max(mejor, 1);
    }
    if (!mejor) return 0;
    s += mejor;
  }
  if (k.nom === qn) s += 8;
  if (k.nom.startsWith(qn)) s += 4;
  else if (k.nom.split(/[^a-z0-9]+/)[0].startsWith(ws[0])) s += 2;
  if (POPULARES.has(a.id)) s += 5;
  const u = usos[a.id];
  if (u) s += Math.min(4, Math.log2(1 + u.n) * 1.5);
  if (/\((crud|seco|seca)/.test(k.nom)) s -= 0.5; // lo normal es apuntarlo hecho
  return s - k.nom.length / 200;
}

// busca en mis productos (primero) y en la tabla
export function buscar(q, mios = [], max = 40) {
  const ws = trozos(q);
  if (!ws.length) return [];
  const qn = norm(q).trim();
  const out = [];
  for (const a of mios) { const s = puntos(a, ws, qn); if (s > 0) out.push([s + 2, a]); }
  for (const a of TABLA) { const s = puntos(a, ws, qn); if (s > 0) out.push([s, a]); }
  out.sort((x, y) => y[0] - x[0]);
  return out.slice(0, max).map((x) => x[1]);
}

export const deCategoria = (cat) => TABLA.filter((a) => a.cat === cat);

// valores para unos gramos
const r1 = (n) => Math.round(n * 10) / 10;
export function paraGramos(a, g) {
  const k = (+g || 0) / 100;
  return { kcal: Math.round((a.kcal || 0) * k), p: r1((a.p || 0) * k), c: r1((a.c || 0) * k), gr: r1((a.g || 0) * k) };
}
