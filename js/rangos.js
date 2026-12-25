/* Rangos de fuerza por músculo, rachas y logros.
   Los rangos comparan tu mejor serie de los últimos 4 meses (1RM estimado) con tu peso corporal.
   Las referencias son orientativas: cada máquina pesa distinto. */
import { hoy, sumarDias, lunes, fmtNum } from "./util.js";
import * as D from "./datos.js";

export const RANGOS = [
  { id: "hierro", nombre: "Hierro", c: "#8b8f9a", s: 0 },
  { id: "bronce", nombre: "Bronce", c: "#d0844b", s: 0.4 },
  { id: "plata", nombre: "Plata", c: "#cfd8e3", s: 0.6 },
  { id: "oro", nombre: "Oro", c: "#ffcc33", s: 0.8 },
  { id: "platino", nombre: "Platino", c: "#7ff5ea", s: 1.0 },
  { id: "esmeralda", nombre: "Esmeralda", c: "#2ee87c", s: 1.2 },
  { id: "diamante", nombre: "Diamante", c: "#7f9dff", s: 1.4 },
  { id: "campeon", nombre: "Campeón", c: "#ff2e63", s: 1.65 },
];
export const SIMETRICO = { id: "simetrico", nombre: "Simétrico", c: "#f5f5f5" };
export const nivelDe = (s) => { let n = 0; RANGOS.forEach((r, i) => { if (s >= r.s) n = i; }); return n; };

// referencia de nivel "intermedio" (1RM / peso corporal, hombre). t: "kg" | "reps" | "s"
// zona: para ajustar en mujeres (sup/inf/core). Valores orientativos, redondos a propósito.
const REF = {
  "press-piernas": { r: 2.5, z: "inf" }, sentadilla: { r: 1.5, z: "inf" }, "extension-cuadriceps": { r: 0.9, z: "inf" },
  "curl-femoral": { r: 0.75, z: "inf" }, zancadas: { r: 0.35, z: "inf" }, "hip-thrust": { r: 1.6, z: "inf" },
  "peso-muerto-rumano": { r: 1.3, z: "inf" }, gemelos: { r: 0.5, z: "inf" }, abduccion: { r: 0.9, z: "inf" }, aduccion: { r: 0.9, z: "inf" },
  "press-banca": { r: 1.0, z: "sup" }, "press-pecho": { r: 0.95, z: "sup" }, "press-inclinado": { r: 0.33, z: "sup" },
  aperturas: { r: 0.75, z: "sup" }, flexiones: { t: "reps", r: 30, z: "sup" }, "fondos-asistidos": { r: 1.25, z: "sup", corporal: true },
  "dominadas-asistidas": { r: 1.15, z: "sup", corporal: true }, "jalon-pecho": { r: 0.9, z: "sup" }, "remo-sentado": { r: 0.9, z: "sup" },
  "remo-barra": { r: 0.95, z: "sup" }, "peso-muerto": { r: 1.9, z: "inf" }, "extension-espalda": { t: "reps", r: 25, z: "core" },
  "press-hombro": { r: 0.65, z: "sup" }, "elevaciones-laterales": { r: 0.16, z: "sup" }, "curl-biceps": { r: 0.25, z: "sup" },
  "curl-martillo": { r: 0.27, z: "sup" }, "triceps-polea": { r: 0.55, z: "sup" }, "fondos-triceps": { r: 1.0, z: "sup" },
  crunch: { t: "reps", r: 50, z: "core" }, plancha: { t: "s", r: 120, z: "core" }, "elevacion-piernas": { t: "reps", r: 15, z: "core" },
};
const MUJER = { sup: 0.62, inf: 0.75, core: 0.85 };
const VENTANA = 120; // días

// grupos para el título "Simétrico"
export const GRUPOS_SIM = [
  ["Pierna", ["cuadriceps", "isquios", "gluteos"]], ["Pecho", ["pecho"]], ["Espalda", ["dorsales", "espaldaMedia"]],
  ["Hombro", ["hombros"]], ["Brazos", ["biceps", "triceps"]], ["Core", ["abdomen"]],
];

// mejor marca de un ejercicio en la ventana: { s (puntuación), valor, txt }
function marca(id, ref, peso, desde) {
  const e = D.ej(id);
  let mejor = null;
  for (const f of D.fechasDe(id)) {
    if (f < desde) continue;
    for (const s of D.series(id, f)) {
      if (!(s.reps > 0)) continue;
      let v;
      if (ref.t === "reps" || ref.t === "s") v = s.reps;
      else if (ref.corporal || e.asistido) v = D.e1rm(Math.max(0, peso - s.kg), s.reps) / peso;
      else if (s.kg > 0) v = D.e1rm(s.kg, s.reps) / peso;
      else continue;
      if (!mejor || v > mejor.v) mejor = { v, s, f };
    }
  }
  return mejor;
}

// rangos de todos los músculos: { musculos: { id: {...} }, general, simetrico }
export function calcularRangos(f = hoy()) {
  const peso = D.pesoActual();
  const out = { peso, musculos: {}, general: null, simetrico: false, faltaPeso: !peso };
  if (!peso) return out;
  const mujer = D.db.perfil.sexo === "m";
  const desde = sumarDias(f, -VENTANA);
  // ejercicios con datos (los propios usan la referencia del "parecido")
  const ejs = [];
  for (const id of Object.keys(D.db.log)) {
    const e = D.ej(id);
    const base = REF[id] ? id : e.parecido && REF[e.parecido] ? e.parecido : null;
    if (!base) continue;
    const ref = REF[base];
    const m = marca(id, ref, peso, desde);
    if (!m) continue;
    const k = mujer ? MUJER[ref.z] : 1;
    const s = m.v / (ref.r * k);
    ejs.push({ id, e, ref, k, s, m });
  }
  for (const mus of Object.keys(D.MUSCULOS)) {
    let mejor = null;
    for (const x of ejs) {
      const p = x.e.musculos.p.includes(mus), sec = x.e.musculos.s.includes(mus);
      if (!p && !sec) continue;
      const s = p ? x.s : x.s * 0.8; // los secundarios cuentan menos
      if (!mejor || s > mejor.s) mejor = { s, x, sec };
    }
    if (!mejor) continue;
    const n = nivelDe(mejor.s);
    out.musculos[mus] = { s: mejor.s, nivel: n, rango: RANGOS[n], ej: mejor.x.id, sec: mejor.sec, siguiente: siguienteNivel(mejor, n, peso) };
  }
  const vals = Object.values(out.musculos);
  if (vals.length) {
    const sm = vals.reduce((a, v) => a + v.s, 0) / vals.length;
    out.general = { s: sm, nivel: nivelDe(sm), rango: RANGOS[nivelDe(sm)] };
  }
  // simétrico: los 6 grupos con datos, todos en Plata o más y a un rango de distancia como mucho
  const niveles = GRUPOS_SIM.map(([, ms]) => Math.max(-1, ...ms.map((m) => (out.musculos[m] ? out.musculos[m].nivel : -1))));
  out.grupos = GRUPOS_SIM.map(([n], i) => ({ nombre: n, nivel: niveles[i] }));
  out.simetrico = niveles.every((n) => n >= 2) && Math.max(...niveles) - Math.min(...niveles) <= 1;
  return out;
}

// qué te falta para el siguiente rango, con el mismo ejercicio
function siguienteNivel(mejor, n, peso) {
  if (n >= RANGOS.length - 1) return null;
  const x = mejor.x, obj = RANGOS[n + 1].s * (mejor.sec ? 1 / 0.8 : 1);
  const meta = obj * x.ref.r * x.k; // en las unidades de la referencia
  const reps = x.m.s.reps;
  if (x.ref.t === "reps") return { rango: RANGOS[n + 1], txt: `${Math.ceil(meta)} repeticiones seguidas en ${x.e.nombre}` };
  if (x.ref.t === "s") return { rango: RANGOS[n + 1], txt: `${Math.ceil(meta)} segundos en ${x.e.nombre}` };
  // 1RM objetivo -> kilos para hacer las mismas repeticiones que tu mejor serie
  const r1 = meta * peso, kg = r1 / (1 + Math.min(reps, 15) / 30);
  if (x.ref.corporal || x.e.asistido) {
    const ayuda = Math.max(0, peso - kg);
    return { rango: RANGOS[n + 1], txt: ayuda > 0 ? `${x.e.nombre} con ${fmtNum(Math.floor(ayuda * 2) / 2)} kg de ayuda × ${reps}` : `${x.e.nombre} sin ayuda × ${reps}` };
  }
  return { rango: RANGOS[n + 1], txt: `${fmtNum(Math.ceil(kg * 2) / 2)} kg × ${reps} en ${x.e.nombre}` };
}

// ================================================================ RACHAS
// semanas seguidas cumpliendo tu objetivo de entrenos (la semana actual cuenta si ya lo cumples)
export function racha(f = hoy()) {
  const obj = Math.max(1, D.db.objetivos.entrenosSemana || 3);
  const dias = D.diasEntreno();
  const cuenta = (l) => Array.from({ length: 7 }, (_, i) => sumarDias(l, i)).filter((d) => dias.has(d)).length;
  const l0 = lunes(f);
  const esta = cuenta(l0);
  let n = 0;
  for (let l = sumarDias(l0, -7); cuenta(l) >= obj; l = sumarDias(l, -7)) n++;
  const actual = n + (esta >= obj ? 1 : 0);
  // la mejor racha de siempre
  let mejor = actual;
  const fs = [...dias].sort();
  if (fs.length) {
    let l = lunes(fs[0]), r = 0;
    while (l <= l0) { r = cuenta(l) >= obj ? r + 1 : 0; mejor = Math.max(mejor, r); l = sumarDias(l, 7); }
  }
  return { semanas: actual, enJuego: esta < obj, estaSemana: esta, objetivo: obj, mejor };
}

// ================================================================ LOGROS
const volumenDia = (f) => { let t = 0; for (const porF of Object.values(D.db.log)) for (const s of porF[f] || []) t += (s.kg || 0) * (s.reps || 0); return t; };
const diasSeguidos = (fn, f) => { let n = 0, mejor = 0; const fs = new Set(fn); for (let d = f, k = 0; k < 400; d = sumarDias(d, -1), k++) { if (fs.has(d)) { n++; mejor = Math.max(mejor, n); } else if (k > 0) n = 0; } return mejor; };
function totalRecords() {
  let n = 0;
  for (const id of Object.keys(D.db.log)) {
    const e = D.ej(id);
    let mejor = null;
    for (const f of D.fechasDe(id)) {
      const m = D.mejorSerie(D.series(id, f), e.asistido);
      if (!m) continue;
      const v = e.asistido ? -m.kg : m.kg > 0 ? D.e1rm(m.kg, m.reps) : m.reps;
      if (mejor !== null && v > mejor) n++;
      if (mejor === null || v > mejor) mejor = v;
    }
  }
  return n;
}

export const LOGROS = [
  { id: "primera", nombre: "Primera serie", txt: "Apunta tu primera serie.", icono: "chispa" },
  { id: "e10", nombre: "Diez", txt: "10 días de entreno.", icono: "rayo" },
  { id: "e50", nombre: "Medio centenar", txt: "50 días de entreno.", icono: "rayo" },
  { id: "e100", nombre: "Cien", txt: "100 días de entreno.", icono: "corona" },
  { id: "semana", nombre: "Semana cumplida", txt: "Cumple tu objetivo de entrenos de una semana.", icono: "ok" },
  { id: "racha4", nombre: "Un mes sin fallar", txt: "4 semanas seguidas cumpliendo.", icono: "llama" },
  { id: "racha12", nombre: "Tres meses de hierro", txt: "12 semanas seguidas cumpliendo.", icono: "llama" },
  { id: "record", nombre: "Techo roto", txt: "Bate un récord personal.", icono: "copa" },
  { id: "record10", nombre: "Coleccionista", txt: "10 récords personales.", icono: "copa" },
  { id: "ton10", nombre: "10 toneladas", txt: "Mueve 10.000 kg en un solo día.", icono: "peso" },
  { id: "todo", nombre: "Cuerpo entero", txt: "Entrena pierna, pecho, espalda, hombro y brazos en la misma semana.", icono: "cuerpo" },
  { id: "oro", nombre: "Oro", txt: "Llega a Oro en algún músculo.", icono: "escudo" },
  { id: "diamante", nombre: "Diamante", txt: "Llega a Diamante en algún músculo.", icono: "escudo" },
  { id: "simetrico", nombre: "Simétrico", txt: "Todo el cuerpo compensado: Plata o más en todo y sin diferencias grandes.", icono: "simetria" },
  { id: "escaner", nombre: "Lector", txt: "Escanea tu primer producto.", icono: "codigo" },
  { id: "diario", nombre: "Una semana apuntando", txt: "Apunta la comida 7 días seguidos.", icono: "comida" },
  { id: "prote7", nombre: "Proteína en su sitio", txt: "Llega a tu proteína 7 días seguidos.", icono: "comida" },
  { id: "sueno", nombre: "Bien dormido", txt: "Duerme 8 horas de media en una semana.", icono: "luna" },
  { id: "km50", nombre: "50 km", txt: "Suma 50 km de cardio.", icono: "correr" },
];

// silencioso: la primera vez se apuntan los que ya tenías sin avisar (y sin fecha)
export function comprobarLogros(f = hoy(), silencioso = false) {
  const ya = D.db.logros;
  const nuevos = [];
  const dar = (id) => { if (!ya[id]) { ya[id] = silencioso ? "antes" : f; nuevos.push(LOGROS.find((l) => l.id === id)); } };
  const dias = D.diasEntreno();
  if (dias.size >= 1) dar("primera");
  if (dias.size >= 10) dar("e10");
  if (dias.size >= 50) dar("e50");
  if (dias.size >= 100) dar("e100");
  const r = racha(f);
  if (r.mejor >= 1) dar("semana");
  if (r.mejor >= 4) dar("racha4");
  if (r.mejor >= 12) dar("racha12");
  if (!ya.record10 || !ya.record) { const n = totalRecords(); if (n >= 1) dar("record"); if (n >= 10) dar("record10"); }
  if (!ya.ton10 && [...dias].some((d) => volumenDia(d) >= 10000)) dar("ton10");
  if (!ya.todo) {
    const semanas = new Map();
    for (const d of dias) { const l = lunes(d); if (!semanas.has(l)) semanas.set(l, new Set()); for (const id of D.ejerciciosDelDia(d)) semanas.get(l).add(D.ej(id).grupo); }
    if ([...semanas.values()].some((s) => ["pierna", "pecho", "espalda", "hombro", "brazos"].every((g) => s.has(g)))) dar("todo");
  }
  const rg = calcularRangos(f);
  const niveles = Object.values(rg.musculos).map((m) => m.nivel);
  if (niveles.some((n) => n >= 3)) dar("oro");
  if (niveles.some((n) => n >= 6)) dar("diamante");
  if (rg.simetrico) dar("simetrico");
  if (Object.values(D.db.misAlimentos).some((a) => a.codigo)) dar("escaner");
  const conComida = [...new Set(D.db.comidas.map((c) => c.f))];
  if (diasSeguidos(conComida, f) >= 7) dar("diario");
  const obj = D.objetivoMacros();
  if (obj && !ya.prote7) { const ok = conComida.filter((d) => D.totalesDia(d).p >= obj.p * 0.95); if (diasSeguidos(ok, f) >= 7) dar("prote7"); }
  if (!ya.sueno) {
    for (let l = lunes(f), k = 0; k < 26; l = sumarDias(l, -7), k++) {
      const hs = Array.from({ length: 7 }, (_, i) => D.suenoDe(sumarDias(l, i))).filter(Boolean).map((s) => s.horas);
      if (hs.length >= 5 && hs.reduce((a, b) => a + b, 0) / hs.length >= 8) { dar("sueno"); break; }
    }
  }
  if (D.db.cardio.reduce((a, c) => a + (+c.km || 0), 0) >= 50) dar("km50");
  if (nuevos.length) D.guardar();
  return nuevos;
}
