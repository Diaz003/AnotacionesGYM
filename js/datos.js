/* Datos de la app: todo se guarda en este dispositivo (localStorage + IndexedDB para las fotos). */
import { hoy, esFecha, parseNum, uid, sumarDias, lunes, aDate } from "./util.js";

const KEY = "anotacionesgym.v4";
const KEY_V3 = "anotacionesgym.v3";
const KEY_V2 = "anotacionesgym.v2";
export const NEONES = [
  { id: "rosa", nombre: "Rosa", hex: "#ff2e88" },
  { id: "cian", nombre: "Cian", hex: "#19e3ff" },
  { id: "verde", nombre: "Verde", hex: "#3dff7a" },
  { id: "morado", nombre: "Morado", hex: "#b06bff" },
  { id: "ambar", nombre: "Ámbar", hex: "#ffb21c" },
];
const BIBLIO = window.BIBLIO;

export const GRUPOS = [
  { id: "pierna", nombre: "Pierna", emoji: "🦵" },
  { id: "pecho", nombre: "Pecho", emoji: "💪" },
  { id: "espalda", nombre: "Espalda", emoji: "🚣" },
  { id: "hombro", nombre: "Hombro", emoji: "🏋️" },
  { id: "brazos", nombre: "Brazos", emoji: "💥" },
  { id: "core", nombre: "Core", emoji: "🎯" },
];
export const MUSCULOS = {
  cuadriceps: "Cuádriceps", isquios: "Isquiotibiales", gluteos: "Glúteos", gluteoMedio: "Glúteo medio",
  aductores: "Aductores", gemelos: "Gemelos", pecho: "Pecho", hombros: "Hombros", triceps: "Tríceps",
  biceps: "Bíceps", antebrazos: "Antebrazos", dorsales: "Dorsales", espaldaMedia: "Espalda media",
  lumbares: "Lumbares", trapecio: "Trapecio", abdomen: "Abdomen",
};
export const MOMENTOS = [
  { id: "desayuno", nombre: "Desayuno", emoji: "🥐" },
  { id: "comida", nombre: "Comida", emoji: "🍝" },
  { id: "merienda", nombre: "Merienda", emoji: "🍎" },
  { id: "cena", nombre: "Cena", emoji: "🌙" },
  { id: "picoteo", nombre: "Picoteo", emoji: "🍫" },
];
export function momentoAhora() {
  const h = new Date().getHours();
  if (h < 11) return "desayuno";
  if (h < 16) return "comida";
  if (h < 19) return "merienda";
  return "cena";
}
export const TIPOS_CARDIO = [
  { id: "correr", nombre: "Correr", emoji: "🏃" },
  { id: "caminar", nombre: "Caminar", emoji: "🚶" },
  { id: "bici", nombre: "Bici", emoji: "🚴" },
  { id: "nadar", nombre: "Nadar", emoji: "🏊" },
  { id: "eliptica", nombre: "Elíptica", emoji: "⚡" },
  { id: "otro", nombre: "Otro", emoji: "✨" },
];
export const CALIDADES = [
  { v: 1, emoji: "😫", nombre: "Fatal" },
  { v: 2, emoji: "😕", nombre: "Mal" },
  { v: 3, emoji: "😐", nombre: "Normal" },
  { v: 4, emoji: "🙂", nombre: "Bien" },
  { v: 5, emoji: "😴", nombre: "Genial" },
];
export const ACTIVIDADES = [
  { v: 1.2, nombre: "Poca (casi todo sentado)" },
  { v: 1.375, nombre: "Ligera (1–3 días de deporte)" },
  { v: 1.55, nombre: "Moderada (3–5 días)" },
  { v: 1.725, nombre: "Alta (6–7 días)" },
  { v: 1.9, nombre: "Muy alta (deporte y trabajo físico)" },
];
export const OBJETIVOS = [
  { id: "perder", nombre: "Perder grasa", k: 0.85 },
  { id: "mantener", nombre: "Mantenerme", k: 1 },
  { id: "ganar", nombre: "Ganar músculo", k: 1.1 },
];

// mis 4 días de siempre, como rutinas que puedo cambiar
const RUTINAS_BASE = [
  { id: "piernas", nombre: "Piernas", emoji: "🦵", ejercicios: ["press-piernas", "extension-cuadriceps", "curl-femoral", "abduccion", "aduccion"] },
  { id: "pecho", nombre: "Pecho", emoji: "💪", ejercicios: ["press-pecho", "aperturas", "press-hombro", "fondos-asistidos", "fondos-triceps"] },
  { id: "espalda", nombre: "Espalda", emoji: "🚣", ejercicios: ["dominadas-asistidas", "jalon-pecho", "remo-sentado", "curl-biceps", "extension-espalda"] },
  { id: "fullbody", nombre: "Full Body", emoji: "🔥", ejercicios: ["press-piernas", "press-pecho", "remo-sentado", "press-hombro", "fondos-triceps"] },
];

function vacio() {
  return {
    v: 4,
    perfil: { nombre: "", sexo: "h", edad: null, altura: null, peso: null, actividad: 1.55, objetivo: "mantener", kcalManual: null },
    objetivos: { sueno: 8, kmSemana: 10, entrenosSemana: 4 },
    ajustes: { descanso: 90, autoDescanso: true, sonido: true, vibrar: true, neon: "rosa", frases: true, bajarMusica: true, volPitido: 1, duck: 0.15 },
    propios: {},
    rutinas: RUTINAS_BASE.map((r) => ({ ...r, ejercicios: r.ejercicios.map((id) => ({ id, obj: "" })) })),
    rutinaDia: {},
    extraDia: {},
    log: {},
    comidas: [],
    sueno: {},
    cardio: [],
    pesos: {},
    misAlimentos: {},
    usos: {},
    frasesMias: [],
    logros: {},
  };
}

let avisoMigracion = "";
export const migracion = () => { const t = avisoMigracion; avisoMigracion = ""; return t; };

function leer(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }

function normalizar(d) {
  const base = vacio();
  for (const k of Object.keys(base)) if (d[k] === undefined || d[k] === null || typeof d[k] !== typeof base[k]) d[k] = base[k];
  d.perfil = { ...base.perfil, ...d.perfil };
  d.objetivos = { ...base.objetivos, ...d.objetivos };
  d.ajustes = { ...base.ajustes, ...d.ajustes };
  if (!Array.isArray(d.rutinas)) d.rutinas = base.rutinas;
  if (!Array.isArray(d.comidas)) d.comidas = [];
  if (!Array.isArray(d.cardio)) d.cardio = [];
  if (!Array.isArray(d.frasesMias)) d.frasesMias = [];
  if (!d.misAlimentos || Array.isArray(d.misAlimentos)) d.misAlimentos = {};
  if (!d.usos || Array.isArray(d.usos)) d.usos = {};
  if (!d.logros || Array.isArray(d.logros)) d.logros = {};
  d.v = 4;
  return d;
}

function migrar() {
  const d = vacio();
  let n = 0;
  const v2 = leer(KEY_V2);
  if (v2 && v2.v === 2 && v2.log && typeof v2.log === "object") {
    for (const [id, porFecha] of Object.entries(v2.log)) {
      for (const [f, arr] of Object.entries(porFecha || {})) {
        if (!esFecha(f) || !Array.isArray(arr)) continue;
        const ok = arr.filter((s) => s && (s.kg > 0 || s.reps > 0)).map((s) => ({ kg: parseNum(s.kg), reps: Math.round(parseNum(s.reps)), rir: s.rir ?? null }));
        if (!ok.length) continue;
        (d.log[id] ||= {})[f] = ok;
        n += ok.length;
      }
    }
    if (v2.ajustes) { d.ajustes.descanso = v2.ajustes.descanso || 90; d.ajustes.autoDescanso = v2.ajustes.autoDescanso !== false; }
  } else {
    // versión 1: un array por día en las claves Piernas, Pecho, Espalda y FullBody
    const porNombre = {};
    for (const [id, e] of Object.entries(BIBLIO)) porNombre[e.nombre.toLowerCase()] = id;
    const antiguos = { "press de piernas": "press-piernas", "extensión de cuádriceps": "extension-cuadriceps", "curl femoral": "curl-femoral" };
    for (const k of ["Piernas", "Pecho", "Espalda", "FullBody"]) {
      const arr = leer(k);
      if (!Array.isArray(arr)) continue;
      for (const r of arr) {
        const nom = String((r && r.ejercicio) || "").toLowerCase();
        const id = porNombre[nom] || antiguos[nom];
        const kg = parseNum(r && r.peso), reps = Math.round(parseNum(r && r.reps));
        if (!id || !esFecha(r.fecha) || (!kg && !reps)) continue;
        ((d.log[id] ||= {})[r.fecha] ||= []).push({ kg, reps, rir: null });
        n++;
      }
    }
  }
  if (n) avisoMigracion = `He pasado ${n} series de la versión anterior`;
  return d;
}

function cargar() {
  const d = leer(KEY);
  if (d && d.v === 4) return normalizar(d);
  // de la v3 se pasa todo tal cual (la clave vieja se queda como copia)
  const v3 = leer(KEY_V3);
  if (v3 && v3.v === 3) { avisoMigracion = "He pasado todos tus datos a la versión nueva"; return normalizar(v3); }
  return migrar();
}

export const db = cargar();
let tGuardar = 0;
export function guardar(inmediato = false) {
  const hacer = () => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { window.dispatchEvent(new CustomEvent("gym:error", { detail: "No se ha podido guardar en este navegador (¿memoria llena?)" })); }
  };
  clearTimeout(tGuardar);
  if (inmediato) hacer(); else tGuardar = setTimeout(hacer, 120);
}
window.addEventListener("pagehide", () => guardar(true));
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") guardar(true); });
guardar(true);

export function reemplazarTodo(nuevo) {
  const n = normalizar(nuevo);
  for (const k of Object.keys(db)) delete db[k];
  Object.assign(db, n);
  guardar(true);
}
export function borrarTodo() { reemplazarTodo(vacio()); }

// ================================================================ ejercicios
const SIN = { nombre: "Ejercicio borrado", grupo: "core", musculos: { p: [], s: [] }, pasos: [], consejos: [], errores: [], ref: "", yt: "", equipo: "" };
export function ej(id) {
  if (BIBLIO[id]) return { id, propio: false, ...BIBLIO[id] };
  const p = db.propios[id];
  if (p) return { id, propio: true, pasos: [], consejos: [], errores: [], ref: "", yt: p.nombre, ...p };
  return { id, propio: false, ...SIN, borrado: true };
}
export const idsBiblio = () => Object.keys(BIBLIO);
export const idsPropios = () => Object.keys(db.propios);
export function todos() { return [...idsBiblio(), ...idsPropios()].map(ej); }
// animación 3D que usa un ejercicio (los propios usan la de "parecido" o la postura neutra)
export function anim(id) {
  if (BIBLIO[id]) return id;
  const p = db.propios[id];
  return (p && p.parecido && BIBLIO[p.parecido] && p.parecido) || "neutro";
}
export const miniatura = (id) => `img/ej/${anim(id)}.webp`;
// el muñeco con los músculos que trabaja pintados del neón que tengas (máscara aparte)
export const figura = (src, mascara, clase = "", extra = "") => `<span class="fig ${clase}"><img src="${src}" alt="" decoding="async" ${extra}><i style="-webkit-mask-image:url('${mascara}');mask-image:url('${mascara}')"></i></span>`;
export const fig = (id, clase = "") => figura(`img/ej/${anim(id)}.webp`, `img/ej/${anim(id)}-m.webp`, clase, 'loading="lazy"');

const slug = (t) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "ejercicio";
export function guardarPropio(datos, idExistente) {
  const id = idExistente || `mio-${slug(datos.nombre)}-${uid().slice(-4)}`;
  db.propios[id] = {
    nombre: datos.nombre.trim(), grupo: datos.grupo, equipo: (datos.equipo || "").trim(),
    parecido: datos.parecido || null, musculos: { p: datos.p || [], s: datos.s || [] },
    asistido: !!datos.asistido, unidad: datos.unidad === "s" ? "s" : undefined, notas: (datos.notas || "").trim(),
  };
  guardar();
  return id;
}
export function borrarPropio(id) {
  delete db.propios[id];
  for (const r of db.rutinas) r.ejercicios = r.ejercicios.filter((e) => e.id !== id);
  for (const f of Object.keys(db.extraDia)) db.extraDia[f] = db.extraDia[f].filter((x) => x !== id);
  guardar();
}

// ================================================================ series
export const e1rm = (kg, reps) => (kg > 0 && reps > 0 ? kg * (1 + Math.min(reps, 15) / 30) : 0);
export const series = (id, f) => (db.log[id] && db.log[id][f]) || [];
export function setSeries(id, f, arr) {
  db.log[id] ||= {};
  if (arr.length) db.log[id][f] = arr; else delete db.log[id][f];
  if (!Object.keys(db.log[id]).length) delete db.log[id];
  guardar();
}
export const fechasDe = (id) => Object.keys(db.log[id] || {}).filter((f) => (db.log[id][f] || []).length).sort();
export function ultimaAntes(id, f) {
  const fs = fechasDe(id).filter((x) => x < f);
  return fs.length ? fs[fs.length - 1] : null;
}
export function mejorSerie(arr, asistido) {
  let best = null;
  for (const s of arr) {
    if (!(s.reps > 0)) continue;
    if (!best) { best = s; continue; }
    const mejorKg = asistido ? s.kg < best.kg : s.kg > best.kg;
    if (mejorKg || (s.kg === best.kg && s.reps > best.reps)) best = s;
  }
  return best;
}
export function records(id, excl) {
  const r = { n: 0, maxKg: null, maxKgReps: 0, maxE1: 0, minKg: null, maxReps: 0, fechaKg: null };
  for (const f of fechasDe(id)) {
    series(id, f).forEach((s, i) => {
      if (excl && excl.f === f && excl.i === i) return;
      if (!(s.reps > 0)) return;
      r.n++;
      if (r.maxKg === null || s.kg > r.maxKg || (s.kg === r.maxKg && s.reps > r.maxKgReps)) { r.maxKg = s.kg; r.maxKgReps = s.reps; r.fechaKg = f; }
      r.maxE1 = Math.max(r.maxE1, e1rm(s.kg, s.reps));
      if (s.kg > 0 && (r.minKg === null || s.kg < r.minKg)) r.minKg = s.kg;
      r.maxReps = Math.max(r.maxReps, s.reps);
    });
  }
  return r;
}
// días con alguna serie
export function diasEntreno() {
  const set = new Set();
  for (const porF of Object.values(db.log)) for (const [f, arr] of Object.entries(porF)) if (arr.length) set.add(f);
  return set;
}
export function seriesDelDia(f) {
  let n = 0;
  for (const porF of Object.values(db.log)) n += (porF[f] || []).length;
  return n;
}
export function ejerciciosDelDia(f) {
  return Object.keys(db.log).filter((id) => (db.log[id][f] || []).length);
}

// ================================================================ rutinas
export const rutina = (id) => db.rutinas.find((r) => r.id === id) || null;
export function guardarRutina(r) {
  const i = db.rutinas.findIndex((x) => x.id === r.id);
  if (i >= 0) db.rutinas[i] = r; else db.rutinas.push(r);
  guardar();
}
export function borrarRutina(id) {
  db.rutinas = db.rutinas.filter((r) => r.id !== id);
  for (const f of Object.keys(db.rutinaDia)) if (db.rutinaDia[f] === id) delete db.rutinaDia[f];
  guardar();
}
export const nuevaRutinaId = () => "r-" + uid();
// la rutina que toca: la elegida ese día, o la siguiente a la última que hiciste
export function rutinaDe(f) {
  const elegida = db.rutinaDia[f];
  if (elegida && rutina(elegida)) return elegida;
  if (!db.rutinas.length) return null;
  const antes = Object.keys(db.rutinaDia).filter((x) => x < f && rutina(db.rutinaDia[x])).sort();
  if (!antes.length) return db.rutinas[0].id;
  const ult = db.rutinaDia[antes[antes.length - 1]];
  const i = db.rutinas.findIndex((r) => r.id === ult);
  return db.rutinas[(i + 1) % db.rutinas.length].id;
}
export function elegirRutina(f, id) { db.rutinaDia[f] = id; guardar(); }
export const extrasDe = (f) => db.extraDia[f] || [];
export function addExtra(f, id) { const a = (db.extraDia[f] ||= []); if (!a.includes(id)) a.push(id); guardar(); }
export function quitarExtra(f, id) { db.extraDia[f] = extrasDe(f).filter((x) => x !== id); if (!db.extraDia[f].length) delete db.extraDia[f]; guardar(); }

// ================================================================ comidas
const MOM_ORDEN = Object.fromEntries(MOMENTOS.map((m, i) => [m.id, i]));
export function totalItems(items) {
  const t = { kcal: 0, p: 0, c: 0, g: 0, gramos: 0 };
  for (const it of items || []) { t.kcal += +it.kcal || 0; t.p += +it.p || 0; t.c += +it.c || 0; t.g += +it.gr || 0; t.gramos += +it.g || 0; }
  return t;
}
export const comidasDe = (f) => db.comidas.filter((c) => c.f === f).sort((a, b) => (MOM_ORDEN[a.momento] ?? 9) - (MOM_ORDEN[b.momento] ?? 9) || a.ts - b.ts);
export function totalesDia(f) {
  const t = { kcal: 0, p: 0, c: 0, g: 0, n: 0 };
  for (const c of db.comidas) if (c.f === f) { const x = totalItems(c.items); t.kcal += x.kcal; t.p += x.p; t.c += x.c; t.g += x.g; t.n++; }
  return t;
}
export function guardarComida(c) {
  const i = db.comidas.findIndex((x) => x.id === c.id);
  if (i >= 0) db.comidas[i] = c; else db.comidas.push(c);
  guardar();
}
export function borrarComida(id) { db.comidas = db.comidas.filter((c) => c.id !== id); guardar(); fotos.borrar(id); }
// mis productos (escaneados o apuntados con su etiqueta)
export function guardarMiAlimento(a) {
  const { id, codigo = "", nombre, marca = "", kcal, p, c, g, fibra = 0, porciones = [], fuente = "mio" } = a;
  db.misAlimentos[id] = { id, codigo, nombre, marca, kcal, p, c, g, fibra, porciones, fuente, ts: Date.now() };
  guardar();
}
export function borrarMiAlimento(id) { delete db.misAlimentos[id]; delete db.usos[id]; guardar(); }
// lo último que has usado (y con cuántos gramos), para "Recientes"
export function anotarUso(id, g) {
  const u = db.usos[id] || { n: 0 };
  db.usos[id] = { n: u.n + 1, ts: Date.now(), g: +g || u.g || 0 };
  const ids = Object.keys(db.usos);
  if (ids.length > 300) { ids.sort((a, b) => db.usos[a].ts - db.usos[b].ts).slice(0, ids.length - 300).forEach((k) => delete db.usos[k]); }
  guardar();
}
export function recientes(max = 14) {
  const vistos = new Set(), out = [];
  const lista = [...db.comidas].sort((a, b) => b.ts - a.ts);
  for (const c of lista) for (const it of c.items) {
    const k = (it.nombre || "").trim().toLowerCase();
    if (!k || vistos.has(k)) continue;
    vistos.add(k); out.push(it);
    if (out.length >= max) return out;
  }
  return out;
}

// ================================================================ sueño
// horas entre acostarse y levantarse (cruza la medianoche si hace falta)
export function horasSueno(acostarse, levantarse) {
  const m = (t) => { const [h, mi] = String(t || "").split(":").map(Number); return Number.isFinite(h) ? h * 60 + (mi || 0) : NaN; };
  const a = m(acostarse), b = m(levantarse);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  let d = b - a; if (d <= 0) d += 1440;
  return d / 60;
}
export const suenoDe = (f) => db.sueno[f] || null;
export function guardarSueno(f, s) { db.sueno[f] = s; guardar(); }
export function borrarSueno(f) { delete db.sueno[f]; guardar(); }
export function ultimoSueno() {
  const fs = Object.keys(db.sueno).sort();
  return fs.length ? { f: fs[fs.length - 1], ...db.sueno[fs[fs.length - 1]] } : null;
}

// ================================================================ cardio
export const cardioDe = (f) => db.cardio.filter((c) => c.f === f).sort((a, b) => a.ts - b.ts);
export function guardarCardio(c) {
  const i = db.cardio.findIndex((x) => x.id === c.id);
  if (i >= 0) db.cardio[i] = c; else db.cardio.push(c);
  guardar();
}
export function borrarCardio(id) { db.cardio = db.cardio.filter((c) => c.id !== id); guardar(); }
// kcal aproximadas (MET × kg × horas)
export function kcalCardio(tipo, km, min) {
  const kg = pesoActual() || 70, h = (min || 0) / 60;
  if (!(h > 0)) return 0;
  const v = km > 0 ? (km * 1000) / (min || 1) : 0; // m/min
  let met;
  if (tipo === "correr") met = v ? (0.2 * v + 3.5) / 3.5 : 9.8;
  else if (tipo === "caminar") met = v ? (0.1 * v + 3.5) / 3.5 : 3.5;
  else met = { bici: 7.5, nadar: 7, eliptica: 5, otro: 5 }[tipo] || 5;
  return Math.round(met * kg * h);
}

// ================================================================ peso corporal y objetivos
export function setPeso(f, kg) {
  if (kg > 0) db.pesos[f] = Math.round(kg * 10) / 10; else delete db.pesos[f];
  const fs = Object.keys(db.pesos).sort();
  if (fs.length) db.perfil.peso = db.pesos[fs[fs.length - 1]];
  guardar();
}
export function pesoActual() {
  const fs = Object.keys(db.pesos).sort();
  return fs.length ? db.pesos[fs[fs.length - 1]] : db.perfil.peso || null;
}
// Mifflin-St Jeor × actividad × objetivo
export function kcalCalculadas() {
  const p = db.perfil, kg = pesoActual();
  if (!(kg > 0 && p.altura > 0 && p.edad > 0)) return null;
  const bmr = 10 * kg + 6.25 * p.altura - 5 * p.edad + (p.sexo === "m" ? -161 : 5);
  const k = (OBJETIVOS.find((o) => o.id === p.objetivo) || OBJETIVOS[1]).k;
  return Math.round((bmr * (p.actividad || 1.55) * k) / 10) * 10;
}
export function objetivoKcal() { return db.perfil.kcalManual > 0 ? db.perfil.kcalManual : kcalCalculadas(); }
export function objetivoMacros() {
  const kcal = objetivoKcal();
  if (!kcal) return null;
  const kg = pesoActual();
  const p = kg ? Math.round(kg * (db.perfil.objetivo === "perder" ? 2 : 1.8)) : Math.round((kcal * 0.25) / 4);
  const g = Math.round((kcal * 0.27) / 9);
  const c = Math.max(0, Math.round((kcal - p * 4 - g * 9) / 4));
  return { kcal, p, c, g };
}

// ================================================================ semanas y rangos
export function semanaDe(f) { const l = lunes(f); return Array.from({ length: 7 }, (_, i) => sumarDias(l, i)); }
export function rango(fin, n) { return Array.from({ length: n }, (_, i) => sumarDias(fin, i - n + 1)); }
export const kmDe = (f) => cardioDe(f).reduce((a, c) => a + (+c.km || 0), 0);
export const minCardioDe = (f) => cardioDe(f).reduce((a, c) => a + (+c.min || 0), 0);
export const esFuturo = (f) => aDate(f) > aDate(hoy());

// ================================================================ fotos (IndexedDB)
let dbFotos = null;
function abrirFotos() {
  if (dbFotos) return dbFotos;
  dbFotos = new Promise((ok, ko) => {
    if (!("indexedDB" in window)) return ko(new Error("sin IndexedDB"));
    const r = indexedDB.open("anotacionesgym", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("fotos");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return dbFotos;
}
async function tx(modo, fn) {
  const d = await abrirFotos();
  return new Promise((ok, ko) => {
    const t = d.transaction("fotos", modo);
    const st = t.objectStore("fotos");
    const r = fn(st);
    t.oncomplete = () => ok(r && "result" in r ? r.result : undefined);
    t.onerror = () => ko(t.error);
  });
}
const cacheFotos = new Map();
export const fotos = {
  async poner(id, dataUrl) { cacheFotos.set(id, dataUrl); try { await tx("readwrite", (s) => s.put(dataUrl, id)); } catch (e) {} },
  async leer(id) {
    if (cacheFotos.has(id)) return cacheFotos.get(id);
    try { const v = await tx("readonly", (s) => s.get(id)); if (v) cacheFotos.set(id, v); return v || null; } catch (e) { return null; }
  },
  async borrar(id) { cacheFotos.delete(id); try { await tx("readwrite", (s) => s.delete(id)); } catch (e) {} },
  async todas() {
    const out = {};
    try {
      const d = await abrirFotos();
      await new Promise((ok, ko) => {
        const t = d.transaction("fotos", "readonly");
        const r = t.objectStore("fotos").openCursor();
        r.onsuccess = () => { const c = r.result; if (c) { out[c.key] = c.value; c.continue(); } };
        t.oncomplete = ok; t.onerror = () => ko(t.error);
      });
    } catch (e) {}
    return out;
  },
  async vaciar() { cacheFotos.clear(); try { await tx("readwrite", (s) => s.clear()); } catch (e) {} },
};

// ================================================================ exportar
const csvCelda = (v) => { const s = String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (filas) => "﻿" + filas.map((f) => f.map(csvCelda).join(";")).join("\r\n");
const dec = (n) => (n === null || n === undefined || n === "" ? "" : String(Math.round(n * 100) / 100).replace(".", ","));
export function exportarCSV(tipo) {
  const filas = [];
  if (tipo === "entrenos") {
    filas.push(["fecha", "ejercicio", "serie", "kg", "reps", "rir"]);
    const out = [];
    for (const [id, porF] of Object.entries(db.log)) for (const [f, arr] of Object.entries(porF)) arr.forEach((s, i) => out.push([f, ej(id).nombre, i + 1, dec(s.kg), s.reps, s.rir ?? ""]));
    out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    filas.push(...out);
  } else if (tipo === "comidas") {
    filas.push(["fecha", "momento", "plato", "alimento", "gramos", "kcal", "proteinas", "carbohidratos", "grasas", "origen"]);
    for (const c of [...db.comidas].sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : a.ts - b.ts)))
      for (const it of c.items) filas.push([c.f, c.momento, c.nombre, it.nombre, dec(it.g), dec(it.kcal), dec(it.p), dec(it.c), dec(it.gr), it.ref ? (it.ref.startsWith("off:") ? "etiqueta" : it.ref.startsWith("mio:") ? "a mano" : "tabla oficial") : c.fuente === "ia" ? "foto (versión vieja)" : "a mano"]);
  } else if (tipo === "sueno") {
    filas.push(["fecha", "acostarse", "levantarse", "horas", "calidad", "nota"]);
    for (const f of Object.keys(db.sueno).sort()) { const s = db.sueno[f]; filas.push([f, s.acostarse, s.levantarse, dec(s.horas), s.calidad ?? "", s.nota || ""]); }
  } else if (tipo === "cardio") {
    filas.push(["fecha", "tipo", "km", "minutos", "kcal", "nota"]);
    for (const c of [...db.cardio].sort((a, b) => (a.f < b.f ? -1 : a.f > b.f ? 1 : 0))) filas.push([c.f, c.tipo, dec(c.km), dec(c.min), c.kcal || "", c.nota || ""]);
  } else if (tipo === "peso") {
    filas.push(["fecha", "kg"]);
    for (const f of Object.keys(db.pesos).sort()) filas.push([f, dec(db.pesos[f])]);
  }
  return { nombre: `anotacionesgym-${tipo}-${hoy()}.csv`, texto: csv(filas), filas: filas.length - 1 };
}
export async function copiaSeguridad() {
  return JSON.stringify({ app: "AnotacionesGYM", v: 4, fecha: new Date().toISOString(), datos: db, fotos: await fotos.todas() });
}
export async function restaurar(texto) {
  const j = JSON.parse(texto);
  const datos = j && j.app === "AnotacionesGYM" ? j.datos : j;
  if (!datos || typeof datos !== "object") throw new Error("formato");
  if (datos.v === 2 && datos.log) {
    // copia de la v2: solo traía series
    const d = vacio(); d.log = datos.log; reemplazarTodo(d);
  } else if (datos.v === 3 || datos.v === 4) {
    reemplazarTodo(datos);
  } else throw new Error("formato");
  if (j.fotos && typeof j.fotos === "object") { await fotos.vaciar(); for (const [k, v] of Object.entries(j.fotos)) if (typeof v === "string" && v.startsWith("data:image/")) await fotos.poner(k, v); }
}
