/* El "coach": frases, consejos según tus datos, qué peso poner hoy y la calculadora de discos. */
import { hoy, sumarDias, lunes, aDate, fmtNum, fmtInt, diasEntre } from "./util.js";
import * as D from "./datos.js";
import { deTabla, paraGramos } from "./tabla.js";

// ================================================================ FRASES (todas originales)
const FRASES = {
  hoy: [
    ["El hierro no miente.", "鉄"], ["Hoy no se negocia.", "闘"], ["Una serie más. Siempre una más.", "魂"],
    ["Tu rival de hoy es el de ayer.", "己"], ["No hacen falta ganas. Hace falta venir.", "志"], ["Respira. Agarra. Empuja.", "力"],
    ["La barra pesa lo mismo. El que cambia eres tú.", "変"], ["Sin público y sin excusas.", "闘"], ["Cada repetición cuenta, aunque nadie la cuente.", "努"],
    ["El cansancio avisa. La cabeza manda.", "心"], ["Sube el peso o sube las reps. Pero sube.", "昇"], ["Entrenas hoy para el tú de dentro de un año.", "未来"],
    ["La constancia pega más fuerte que la motivación.", "継続"], ["Si tiembla, es que funciona.", "震"], ["La última serie es la que te cambia.", "限界"],
    ["Silencio. Foco. Serie.", "集中"], ["Las agujetas son el recibo.", "痛"], ["Nadie va a venir a levantarlo por ti.", "独"],
    ["Despacio también se llega. Pero se llega.", "道"], ["Hoy toca romper tu propio techo.", "突破"], ["El cuerpo se queja. Tú decides.", "決"],
    ["Lo difícil era venir. Ya estás aquí.", "来"], ["Un día flojo también suma.", "積"], ["Fuerza es aparecer cuando no apetece.", "力"],
    ["Más fuerte que ayer. Con eso vale.", "強"], ["La disciplina es tu superpoder.", "律"], ["Para en la técnica, no en el dolor.", "技"],
    ["Que el peso te tenga miedo a ti.", "鬼"], ["Calla, aprieta, sigue.", "黙"], ["El progreso no grita. Se nota.", "進"],
    ["Lento al bajar, fuerte al subir.", "制"], ["Esto es tuyo. Nadie te lo regala.", "己"], ["Tu límite está más lejos de lo que crees.", "限界突破"],
    ["Lo que hoy pesa, mañana es calentamiento.", "鍛"], ["Entra, entrena y sal mejor.", "磨"], ["Pequeños pasos. Montaña conquistada.", "山"],
    ["Hoy, modo bestia.", "獣"], ["Forjado a base de repeticiones.", "鍛"], ["No eres de cristal. Eres de hierro.", "鉄"],
  ],
  descanso: [
    "¡Vamos! Siguiente serie.", "Se acabó el descanso. A por ella.", "Arriba. Esta es la buena.", "Agarra y empuja.",
    "Ahora. Sin pensarlo.", "Que se note que has descansado.", "Vuelve al hierro.", "Dale como si fuera la última.",
  ],
  record: [
    "¡Récord! Esto ya es otro nivel.", "Récord personal. El de ayer ya no te alcanza.", "Has roto tu techo. Apuntado queda.",
    "Nuevo récord. Sigue así y no te reconoce ni el espejo.",
  ],
};
// frase al azar (o la del día, fija para todo el día)
export function frase(tipo = "hoy", delDia = false) {
  if (tipo === "hoy") {
    const mias = (D.db.frasesMias || []).filter(Boolean).map((t) => [t, "魂"]);
    const todas = [...FRASES.hoy, ...mias, ...mias];
    const i = delDia ? semilla(hoy()) % todas.length : Math.floor(Math.random() * todas.length);
    return todas[i];
  }
  const l = FRASES[tipo] || FRASES.descanso;
  return l[Math.floor(Math.random() * l.length)];
}
const semilla = (t) => [...t].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

// ================================================================ CONSEJOS GENERALES
const CONSEJOS = [
  "Calienta con 1 o 2 series ligeras del primer ejercicio antes de meter peso.",
  "Controla la bajada (2–3 segundos). La fuerza también se gana bajando.",
  "Si la última repetición sale con mala técnica, no cuenta: baja un poco el peso.",
  "En los ejercicios grandes descansa 2–3 minutos entre series. En los pequeños, con 60–90 segundos vale.",
  "Para ganar músculo, la mayoría de estudios hablan de unas 10–20 series por músculo a la semana.",
  "Quedarte a 1 o 2 repeticiones del fallo da casi lo mismo que llegar al fallo, y te cansa bastante menos.",
  "Proteína: entre 1,6 y 2,2 g por kilo de peso al día es lo que más respaldan los estudios para ganar músculo.",
  "Reparte la proteína en 3–5 comidas, unos 25–40 g cada vez.",
  "Dormir menos de 7 horas frena la recuperación y la fuerza. El sueño también es entreno.",
  "Bebe agua durante el entreno: un poco cada pocas series.",
  "La creatina monohidrato (3–5 g al día) es el suplemento con más pruebas a favor. No hace falta hacer carga.",
  "Si un ejercicio te molesta en una articulación, prueba otro agarre u otro rango antes de quitarlo.",
  "Apunta todas tus series. Lo que no se apunta, no se puede mejorar.",
  "Sube el peso cuando hagas todas las series en el tope de tu rango de repeticiones.",
  "Descansar no es perder el tiempo: el músculo crece mientras te recuperas.",
  "Las máquinas no son de segunda: te dejan acercarte al fallo sin jugarte la espalda.",
  "Para perder grasa sin perder músculo: comer unas 300–500 kcal menos, proteína alta y seguir entrenando fuerte.",
  "Para ganar músculo sin coger grasa de más, come solo un poco más de lo que gastas (200–300 kcal).",
  "Pésate a la misma hora y fíjate en la media de la semana, no en el número de un día.",
  "Pesas y cardio se llevan bien. Si van el mismo día, mejor primero las pesas.",
  "Coge aire antes de la parte difícil y suéltalo al terminarla.",
  "El recorrido completo casi siempre gana a meter más kilos a medias.",
  "No cambies de ejercicios cada semana: dales 6–8 semanas para ver si progresas.",
  "El cansancio se acumula. Cada 6–10 semanas, una semana más suave te deja volver más fuerte.",
  "Fruta, verdura y fibra también cuentan: el entreno rinde más con buena comida.",
  "El alcohol empeora la recuperación, sobre todo el día que entrenas.",
  "Tener agujetas no significa que el entreno haya sido mejor.",
  "Una comida con hidratos 1–3 horas antes de entrenar da más energía.",
  "Después de entrenar no hay prisa por comer, pero que en la siguiente comida haya proteína.",
  "Si un día no puedes ir al gym, flexiones, sentadillas y zancadas en casa mantienen la fuerza.",
];
export const consejoDelDia = (f = hoy()) => CONSEJOS[semilla("c" + f) % CONSEJOS.length];

// ================================================================ CONSEJOS CON TUS DATOS
const media = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

// comidas con mucha proteína de la tabla, para proponer
const PROTE = [["c36018", 120], ["c26039", 56], ["u01256", 150], ["c22001", 250], ["c19663", 150], ["c22010", 120], ["u14066", 30]];
function ideasProteina(falta) {
  const ops = PROTE.map(([id, g]) => { const a = deTabla(id); return a ? { a, g, p: paraGramos(a, g).p } : null; }).filter(Boolean);
  const out = [];
  let resto = falta;
  for (const o of ops.sort((x, y) => y.p - x.p)) {
    if (out.length >= 2 || resto <= 4) break;
    if (o.p <= resto + 8) { out.push(o); resto -= o.p; }
  }
  if (!out.length && ops.length) out.push(ops.sort((x, y) => x.p - y.p)[0]);
  return out.map((o) => `${o.a.nombre.replace(/\s*\(.*?\)/, "").toLowerCase()} (${fmtNum(o.g)} g, ${fmtInt(o.p)} g de proteína)`);
}

// devuelve [{ id, titulo, texto, ir? }] ordenados por importancia
export function consejos(f = hoy()) {
  const out = [];
  const obj = D.objetivoMacros();
  const h = new Date().getHours();

  // proteína de hoy
  if (obj && f === hoy() && h >= 13) {
    const t = D.totalesDia(f);
    const falta = Math.round(obj.p - t.p);
    if (t.n && falta >= 15) out.push({ id: "prote", titulo: `Te faltan ${falta} g de proteína hoy`, texto: `Para llegar: ${ideasProteina(falta).join(" + ")}.`, ir: "comida" });
  }
  // sueño
  const noches = D.rango(f, 7).map((d) => D.suenoDe(d)).filter(Boolean).map((s) => s.horas);
  if (noches.length >= 3 && media(noches) < 7) out.push({ id: "sueno", titulo: `Duermes ${fmtNum(media(noches))} h de media`, texto: "Por debajo de 7 horas cuesta más ganar fuerza y músculo. Prueba a acostarte 30 minutos antes esta semana." });
  // días seguidos entrenando
  const dias = D.diasEntreno();
  let seguidos = 0;
  for (let d = f; dias.has(d); d = sumarDias(d, -1)) seguidos++;
  if (seguidos >= 6) out.push({ id: "descanso", titulo: `Llevas ${seguidos} días seguidos entrenando`, texto: "Un día de descanso ahora te va a hacer rendir más que otro entreno. El músculo crece cuando descansas." });
  // estancado en algún ejercicio
  const estancados = [];
  for (const id of Object.keys(D.db.log)) {
    const e = D.ej(id);
    if (e.borrado || e.asistido || e.unidad === "s") continue;
    const fs = D.fechasDe(id).filter((x) => x <= f).slice(-6);
    if (fs.length < 6 || diasEntre(fs[5], f) > 21) continue;
    const mejor = (arr) => Math.max(...arr.map((d) => Math.max(...D.series(id, d).map((s) => D.e1rm(s.kg, s.reps)))));
    if (mejor(fs.slice(3)) <= mejor(fs.slice(0, 3)) + 0.01) estancados.push(e.nombre);
  }
  if (estancados.length) out.push({ id: "estancado", titulo: `Estancado en ${estancados[0]}${estancados.length > 1 ? ` y ${estancados.length - 1} más` : ""}`, texto: "Tres sesiones sin mejorar. Prueba a bajar un 10% el peso y hacer 2–3 repeticiones más, o cambia el rango de repeticiones unas semanas.", ir: "stats" });
  // objetivo semanal
  const sem = D.semanaDe(f), objS = D.db.objetivos.entrenosSemana || 0;
  const hechos = sem.filter((d) => d <= f && dias.has(d)).length;
  const quedanDias = 7 - ((aDate(f).getDay() + 6) % 7) - (dias.has(f) ? 1 : 0);
  if (objS && hechos >= objS) out.push({ id: "semana", titulo: "Objetivo de la semana cumplido", texto: `${hechos} ${hechos === 1 ? "entreno" : "entrenos"} esta semana. Lo que hagas ahora es extra.` });
  else if (objS && objS - hechos > quedanDias) out.push({ id: "semana", titulo: "Esta semana no llegas al objetivo", texto: `Llevas ${hechos} de ${objS}. No pasa nada: lo importante es no cortar la racha de venir.` });
  else if (objS && objS - hechos === quedanDias && quedanDias > 0) out.push({ id: "semana", titulo: quedanDias === 1 ? "Para cumplir te queda 1 entreno" : `Para cumplir te quedan ${quedanDias} entrenos`, texto: quedanDias === 1 ? "Y solo queda un día. Hoy es buen día." : `Y quedan ${quedanDias} días. Hoy es buen día.`, ir: "gym" });
  // grupos sin tocar esta semana (a partir del jueves)
  if ((aDate(f).getDay() + 6) % 7 >= 3) {
    const tocados = new Set();
    for (const d of sem) for (const id of D.ejerciciosDelDia(d)) tocados.add(D.ej(id).grupo);
    const nada = D.GRUPOS.filter((g) => g.id !== "core" && !tocados.has(g.id)).map((g) => g.nombre.toLowerCase());
    if (hechos >= 1 && nada.length && nada.length <= 3) out.push({ id: "grupos", titulo: `Esta semana no has hecho ${nada.join(" ni ")}`, texto: "Si puedes, mételo en el próximo entreno para ir compensado." });
  }
  // peso
  const fsP = Object.keys(D.db.pesos).sort();
  if (D.db.perfil.peso || fsP.length) {
    const ult = fsP[fsP.length - 1];
    if (!ult || diasEntre(ult, f) >= 14) out.push({ id: "peso", titulo: "Hace tiempo que no te pesas", texto: "Con un peso cada semana calculo mejor tus calorías y tus rangos de fuerza." });
  }
  // calorías frente al objetivo
  if (obj) {
    const ks = D.rango(sumarDias(f, -1), 7).map((d) => D.totalesDia(d)).filter((t) => t.n >= 2).map((t) => t.kcal);
    if (ks.length >= 4) {
      const m = media(ks), p = D.db.perfil.objetivo;
      if (p === "perder" && m > obj.kcal + 300) out.push({ id: "kcal", titulo: `Vas ${fmtInt(m - obj.kcal)} kcal por encima`, texto: "De media esta semana. Para bajar grasa, recorta un poco las raciones o el picoteo." });
      if (p === "ganar" && m < obj.kcal - 300) out.push({ id: "kcal", titulo: `Comes ${fmtInt(obj.kcal - m)} kcal de menos`, texto: "Para ganar músculo necesitas comer un poco más de lo que gastas. Suma un tentempié con proteína." });
    }
  }
  return out;
}

// ================================================================ QUÉ PESO PONER HOY (doble progresión)
// "3×8-12", "4x10", "3 x 12–15", "30-45 s"
export function rangoReps(texto, e) {
  const t = String(texto || "").replace(/\s+/g, " ");
  let m = t.match(/(\d+)\s*[x×]\s*(\d+)\s*(?:[-–a]\s*(\d+))?/i);
  if (m) { const lo = +m[2], hi = m[3] ? +m[3] : lo + 2; return { series: +m[1], lo: Math.min(lo, hi), hi: Math.max(lo, hi) }; }
  m = t.match(/(\d+)\s*(?:[-–a]\s*(\d+))\s*(reps|rep|s\b|seg)/i);
  if (m) return { series: 3, lo: +m[1], hi: +m[2] };
  return e && e.unidad === "s" ? { series: 3, lo: 30, hi: 60 } : { series: 3, lo: 8, hi: 12 };
}
function salto(e, kg) {
  const eq = (e.equipo || "").toLowerCase();
  if (/mancuerna/.test(eq)) return kg < 10 ? 1 : 2;
  if (/prensa/.test(eq)) return kg >= 100 ? 10 : 5;
  if (/máquina|maquina|polea|placas|pila|contractora/.test(eq)) return kg >= 60 ? 5 : 2.5;
  return 2.5;
}
const red = (kg, paso) => Math.max(0, Math.round(kg / paso) * paso);

// propuesta para la próxima serie: { kg, reps, txt, porque }
export function sugerencia(id, f = hoy(), objetivo = "") {
  const e = D.ej(id);
  const u = D.ultimaAntes(id, f);
  if (!u) return null;
  const arr = D.series(id, u).filter((s) => s.reps > 0);
  if (!arr.length) return null;
  const r = rangoReps(objetivo || e.ref, e);
  if (e.unidad === "s") {
    const mx = Math.max(...arr.map((s) => s.reps));
    return { kg: arr[0].kg, reps: mx + 5, txt: `${mx + 5} s`, porque: "5 segundos más que tu mejor serie" };
  }
  const pesos = arr.map((s) => s.kg);
  const top = e.asistido ? Math.min(...pesos) : Math.max(...pesos);
  const conTop = arr.filter((s) => s.kg === top);
  const minReps = Math.min(...conTop.map((s) => s.reps));
  const kgTxt = (k) => (k > 0 ? `${fmtNum(k)} kg × ` : "");
  if (top === 0 && !e.asistido) {
    const obj = Math.min(minReps + 1, r.hi + 5);
    return { kg: 0, reps: obj, txt: `${obj} reps`, porque: "Una repetición más que la última vez" };
  }
  const paso = salto(e, top);
  if (minReps >= r.hi) {
    const nuevo = e.asistido ? red(top - paso, 0.5) : red(top + paso, paso === 1 ? 1 : 0.5);
    return { kg: nuevo, reps: r.lo, txt: `${kgTxt(nuevo)}${r.lo}`, porque: e.asistido ? `Hiciste ${minReps} o más en todas: toca quitar ayuda` : `Hiciste ${minReps} o más en todas: toca subir` };
  }
  if (minReps < r.lo - 1) {
    const ant = D.ultimaAntes(id, u);
    const fallo2 = ant && D.series(id, ant).filter((s) => s.kg === top && s.reps > 0).some((s) => s.reps < r.lo - 1);
    if (fallo2 && !e.asistido) {
      const nuevo = red(top * 0.9, paso === 1 ? 1 : 0.5);
      return { kg: nuevo, reps: r.lo + 1, txt: `${kgTxt(nuevo)}${r.lo + 1}`, porque: "Dos días sin llegar al rango: baja un poco y vuelve a subir" };
    }
    return { kg: top, reps: r.lo, txt: `${kgTxt(top)}${r.lo}`, porque: `Mismo peso hasta llegar a ${r.lo} limpias` };
  }
  const obj = Math.min(r.hi, minReps + 1);
  return { kg: top, reps: obj, txt: `${kgTxt(top)}${obj}`, porque: `Una más que la última vez (rango ${r.lo}–${r.hi})` };
}

// ================================================================ DISCOS
export const DISCOS = [
  { kg: 25, c: "#e8253b" }, { kg: 20, c: "#2b6cff" }, { kg: 15, c: "#ffcf1f" }, { kg: 10, c: "#27c25c" },
  { kg: 5, c: "#f2f2f2" }, { kg: 2.5, c: "#ff2e88" }, { kg: 1.25, c: "#b8b8c0" }, { kg: 0.5, c: "#8a8a92" },
];
// discos por lado para un total con una barra; usa solo los que tengas
export function calcularDiscos(total, barra = 20, tengo = DISCOS.map((d) => d.kg)) {
  let lado = (total - barra) / 2;
  if (lado < 0) return { lado: [], sobra: 0, error: "Pesa menos que la barra" };
  const out = [];
  for (const d of DISCOS) {
    if (!tengo.includes(d.kg)) continue;
    while (lado + 1e-9 >= d.kg) { out.push(d); lado -= d.kg; }
  }
  return { lado: out, sobra: Math.round(lado * 2 * 100) / 100 };
}
