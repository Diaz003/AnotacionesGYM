/* Movimientos de cada ejercicio para el muñeco 3D.
 *
 * Unidades: 1 = 1 cm aprox. Ejes: X = izquierda/derecha del cuerpo, Y = arriba, Z = hacia delante.
 * Casi todos los ejercicios se definen "de perfil" (como un dibujo 2D: x hacia delante, y hacia
 * abajo, suelo en y = 151) y luego se pasan a 3D poniendo un lado del cuerpo en cada X.
 * Cada ejercicio tiene una pose A (inicio) y una pose B (final); la animación va de una a otra.
 */

import { v3, add, sub, dot, cross, len, norm, mix, ik3 } from "./mates.js";
export { v3, add, sub, dot, cross, len, norm, mix, ik3 };
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAng = (a, b, t) => { let d = ((b - a) % 360 + 540) % 360 - 180; return a + d * t; };

// medidas del cuerpo 3D (salen de modelos/cuerpo-5.json; 1 unidad ≈ 1,17 cm)
export const M = {
  torso: 38.8,                     // de la pelvis (centro entre caderas) a la altura de los hombros
  hombro: [16.70, 38.78, 2.08],    // hombro respecto a la pelvis: hacia fuera, arriba, delante
  cadera: 9.07,                    // media anchura de caderas
  cabeza: [0, 55.73, 4.58],
  brazo: 21.22, antebrazo: 22.51, muslo: 35.2, pierna: 36.64,
  pie: 12.12,                      // del tobillo a la bola del pie
  tobillo: 8.23,                   // altura del tobillo con el pie apoyado
  pieAng: 17.6,                    // el pie apoyado baja 17,6º del tobillo a la bola
};
export const SUELO = 151 - M.tobillo;   // "y" de perfil del tobillo con el pie en el suelo
const esc = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
const desde = (pelvis, side, up, fwd, o, s = 1) => add(add(add(pelvis, side, o[0] * s), up, o[1]), fwd, o[2]);

// ---------- 2D de perfil ----------
const R = Math.PI / 180;
const d2 = (deg) => [Math.cos(deg * R), Math.sin(deg * R)];
const add2 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const sub2 = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len2 = (v) => Math.hypot(v[0], v[1]);
const lerp2 = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
const ang2 = (v) => Math.atan2(v[1], v[0]) / R;
// parte de v perpendicular a la dirección d
const perp2 = (v, d) => { const l = Math.hypot(d[0], d[1]) || 1, u = [d[0] / l, d[1] / l], k = v[0] * u[0] + v[1] * u[1]; return [v[0] - u[0] * k, v[1] - u[1] * k]; };

function ik2(root, target, a, b, bend) {
  const v = sub2(target, root);
  const th = Math.atan2(v[1], v[0]);
  const d = Math.min(Math.max(len2(v), Math.abs(a - b) + 0.01), a + b - 0.01);
  const al = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  return [root[0] + a * Math.cos(th + bend * al), root[1] + a * Math.sin(th + bend * al)];
}
function arco2(a, b, t, piv) {
  if (!piv) return lerp2(a, b, t);
  const va = sub2(a, piv), vb = sub2(b, piv);
  let aa = ang2(va), ab = ang2(vb);
  if (ab - aa > 180) ab -= 360;
  if (aa - ab > 180) ab += 360;
  return add2(piv, d2(lerp(aa, ab, t)), lerp(len2(va), len2(vb), t));
}
// de perfil 2D a 3D
export const P = (p, X = 0) => [X, 151 - p[1], p[0] - 100];
const D = (v) => [0, -v[1], v[0]];

// valor que puede ser distinto para cada lado: {L: .., R: ..}
const lado = (v, s) => (v && typeof v === "object" && !Array.isArray(v) && "L" in v ? (s < 0 ? v.L : v.R) : v);

function manoRel(h, hip, torso) {
  if (Array.isArray(h)) return h;
  const [f, off] = h.torso; // relativa al tronco: fracción a lo largo y separación hacia delante
  const u = d2(torso);
  const front = [-u[1], u[0]];
  return add2(add2(hip, u, M.torso * f), front, off);
}

// ---------- resolver un ejercicio "de perfil" ----------
// Devuelve objetivos para el cuerpo 3D: muñecas, tobillos y punta de los pies, más hacia dónde apuntan
// codos (pe) y rodillas (pk). El cuerpo 3D recalcula con sus huesos reales dónde quedan codos y rodillas.
function resolverPerfil(ex, t) {
  const A = ex.A, B = ex.B, C = ex.M || {};
  // M (opcional): postura que se quiere a mitad de recorrido; se pasa por ella con una curva suave
  const ck = 2 * t * (1 - t), pasa = (v, a, b, m) => v + (m - (a + b) / 2) * 2 * ck;
  const por2 = (v, a, b, m) => (m ? [pasa(v[0], a[0], b[0], m[0]), pasa(v[1], a[1], b[1], m[1])] : v);
  const hip2 = por2(lerp2(A.hip, B.hip, t), A.hip, B.hip, C.hip);
  const ta = C.torso === undefined ? lerpAng(A.torso, B.torso, t) : pasa(lerp(A.torso, B.torso, t), A.torso, B.torso, C.torso);
  const u2 = d2(ta), f2d = [-u2[1], u2[0]];
  const up = D(u2), fwd = [0, -u2[0], -u2[1]], side = cross(up, fwd);
  const S2 = add2(add2(hip2, u2, M.hombro[1]), f2d, M.hombro[2]);
  const pelvis = P(hip2);
  const J = { pelvis, up, fwd, side, chest: add(pelvis, up, M.torso), head: desde(pelvis, side, up, fwd, M.cabeza), curva: lerp(A.curva || 0, B.curva || 0, t), L: {}, R: {} };
  for (const s of [-1, 1]) {
    const k = s < 0 ? "L" : "R";
    // brazo
    const ha = lado(A.hand, s), hb = lado(B.hand, s);
    let h2;
    if (ha.torso && hb.torso) h2 = manoRel({ torso: lerp2(ha.torso, hb.torso, t) }, hip2, ta);   // la mano va con el tronco
    else {
      const hA = manoRel(ha, A.hip, A.torso), hB = manoRel(hb, B.hip, B.torso);
      h2 = por2(arco2(hA, hB, t, lado(ex.handArc, s)), hA, hB, C.hand);
    }
    const hx = lerp(lado(A.handX ?? ex.handX ?? 19, s), lado(B.handX ?? ex.handX ?? 19, s), t);
    const sh = desde(pelvis, side, up, fwd, M.hombro, s);
    const e2 = ik2(S2, h2, M.brazo, M.antebrazo, lado(ex.elbow, s));
    // hacia dónde sale el codo: lo que se separa de la línea hombro-mano (si el brazo va recto, hacia atrás y afuera)
    let pe = D(perp2(sub2(e2, S2), sub2(h2, S2)));
    const doblez = Math.min(1, len(pe) / 6);          // 0 = brazo recto, 1 = codo bien doblado
    const peDef = add(add(esc(fwd, -0.92), side, s * 0.18), up, -0.1);
    if (ex.poloCodo) pe = add(esc(up, ex.poloCodo[0]), fwd, ex.poloCodo[1]);
    else pe = add(esc(norm(pe.some((v) => v) ? pe : peDef), doblez), peDef, 1 - doblez);
    pe = norm(add(norm(pe), side, s * (ex.elbowOut ?? 0.25) * (ex.poloCodo ? 1 : doblez)));
    const wr = P(h2, s * hx);
    // pierna
    const f2 = arco2(lado(A.foot, s), lado(B.foot, s), t, lado(ex.footArc, s));
    const fx = lerp(lado(A.footX ?? ex.footX ?? 10, s), lado(B.footX ?? ex.footX ?? 10, s), t);
    const hip = desde(pelvis, side, up, fwd, [M.cadera, 0, 0], s);
    const k2 = ik2(hip2, f2, M.muslo, M.pierna, lado(ex.knee, s));
    let pk = D(perp2(sub2(k2, hip2), sub2(f2, hip2)));
    const pkDef = ex.kneePole || fwd;
    if (len(pk) < 2.5) pk = add(esc(norm(pk.some((v) => v) ? pk : pkDef), len(pk) / 2.5), pkDef, 1 - len(pk) / 2.5);
    pk = norm(pk); pk = norm(add(pk, side, s * (ex.kneeOut ?? 0.1)));
    const an = P(f2, s * fx);
    const toe = add(add(an, D(d2(lerpAng(lado(A.toe, s), lado(B.toe, s), t) + M.pieAng)), M.pie), [s * (ex.puntas ?? 1.5), 0, 0]);
    // aproximados (el cuerpo 3D da los definitivos)
    const [el] = ik3(sh, wr, M.brazo, M.antebrazo, pe);
    const [kn] = ik3(hip, an, M.muslo, M.pierna, pk);
    J[k] = { sh, el, wr, hip, kn, an, toe, pe, pk, agarre: lado(ex.agarre, s) ?? "libre", puntera: !!lado(ex.puntera, s), conTronco: !!(ha.torso && hb.torso) };
  }
  return J;
}

// ---------- resolver un ejercicio definido directamente en 3D (vistos de frente) ----------
// Se define el lado derecho; el izquierdo es su reflejo.
function resolver3D(ex, t) {
  const A = ex.A, B = ex.B, g = (k) => mix(A[k], B[k], t);
  const pelvis = g("pelvis");
  const up = norm(g("up"));
  const f0 = A.fwd ? norm(g("fwd")) : [0, 0, 1];
  const fwd = norm(sub(f0, [up[0] * dot(f0, up), up[1] * dot(f0, up), up[2] * dot(f0, up)]));
  const side = cross(up, fwd);
  const J = { pelvis, up, fwd, side, chest: add(pelvis, up, M.torso), head: desde(pelvis, side, up, fwd, M.cabeza), L: {}, R: {} };
  const mir = (p, s) => [s * p[0], p[1], p[2]];
  const baja = Math.tan(M.pieAng * Math.PI / 180);
  for (const s of [-1, 1]) {
    const k = s < 0 ? "L" : "R";
    const sh = desde(pelvis, side, up, fwd, M.hombro, s);
    const wr = mir(g("hand"), s), elbowAprox = mir(g("elbow"), s);
    const pe = norm(sub(elbowAprox, mix(sh, wr, 0.5)));
    const hip = desde(pelvis, side, up, fwd, [M.cadera, 0, 0], s);
    const an = mir(g("foot"), s), kneeAprox = mir(g("knee"), s);
    const pk = norm(sub(kneeAprox, mix(hip, an, 0.5)));
    const td0 = norm(mir(g("toeDir"), s));
    const td = norm(add(td0, [0, -baja * Math.hypot(td0[0], td0[2]), 0]));
    const [el] = ik3(sh, wr, M.brazo, M.antebrazo, pe);
    const [kn] = ik3(hip, an, M.muslo, M.pierna, pk);
    J[k] = { sh, el, wr, hip, kn, an, toe: add(an, td, M.pie), pe, pk, agarre: lado(ex.agarre, s) ?? "libre" };
  }
  return J;
}

export function resolver(ex, t) {
  return ex.modo === "3d" ? resolver3D(ex, t) : resolverPerfil(ex, t);
}

// ---------- ritmo: pausa, fase concéntrica (rápida), pausa, excéntrica (lenta) ----------
export const TEMPO = { pausaA: 450, con: 900, pausaB: 300, exc: 1500 };
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
export function fase(ex, ms) {
  if (ex && ex.estatico) return 0.5 + 0.5 * Math.sin(ms / 900) * 0.5; // plancha: solo respira
  const ida = ex && ex.exc ? TEMPO.exc : TEMPO.con;
  const vuelta = ex && ex.exc ? TEMPO.con : TEMPO.exc;
  const total = TEMPO.pausaA + ida + TEMPO.pausaB + vuelta;
  let x = ms % total;
  if (x < TEMPO.pausaA) return 0;
  x -= TEMPO.pausaA;
  if (x < ida) return ease(x / ida);
  x -= ida;
  if (x < TEMPO.pausaB) return 1;
  x -= TEMPO.pausaB;
  return 1 - ease(x / vuelta);
}

// ===================================================================================
//  EJERCICIOS
//  musculos: { p: [principales], s: [secundarios] } con estos nombres:
//  cuadriceps, isquios, gluteos, gluteoMedio, aductores, gemelos, pecho, hombros, triceps,
//  biceps, antebrazos, dorsales, espaldaMedia, lumbares, trapecio, abdomen
//  equipo(J, t, E): dibuja la máquina con E (ver visor3d.js)
// ===================================================================================

// piezas que se repiten
// asiento: ySup = altura (de perfil) de la superficie donde apoya el culo
function asiento(E, x1, x2, ySup, ancho = 40) { E.caja("asiento", P([x1, ySup + 4.5]), P([x2, ySup + 4.5]), 9, ancho, "cojin"); }
// respaldo detrás de la espalda (sep = distancia del eje del cuerpo al centro del cojín)
function respaldo(E, hip, torso, largo = 54, sep = 12.3, ancho = 36, desde = -4) {
  const u = d2(torso), back = [u[1], -u[0]];
  const a = add2(add2(hip, back, sep), u, desde), b = add2(a, u, largo);
  E.caja("respaldo", P(a), P(b), 10, ancho, "cojin");
}
function pilaPesas(E, x, yTop, t, lift = 14, X = 0) { E.pila("pila", P([x, 151], X), 20, 13, 151 - yTop, 8, lift * t); }
function mancuerna(E, key, c, eje, largo = 16, r = 6.2) {
  const a = add(c, eje, -largo / 2), b = add(c, eje, largo / 2);
  E.tubo(key + "b", a, b, 1.5, "cromo");
  E.disco(key + "1", add(c, eje, -largo / 2 + 2), eje, r, 4, "disco");
  E.disco(key + "2", add(c, eje, largo / 2 - 2), eje, r, 4, "disco");
}
// mancuerna en la mano (por el punto de agarre real)
const enMano = (E, J, s, largo = 16, r = 6.2) => mancuerna(E, "m" + s, J[s].ag, J[s].agEje, largo, r);
function barra(E, key, c, mitad = 64, discoR = 19.5, conDiscos = true) {
  E.tubo(key, add(c, [-mitad, 0, 0]), add(c, [mitad, 0, 0]), 1.4, "cromo");
  if (conDiscos) for (const s of [-1, 1]) {
    E.disco(key + "d" + s, add(c, [s * (mitad - 12), 0, 0]), [1, 0, 0], discoR, 5, "disco");
    E.disco(key + "e" + s, add(c, [s * (mitad - 17.5), 0, 0]), [1, 0, 0], discoR * 0.78, 4, "disco");
  }
}
// barra cogida con las dos manos
const barraManos = (E, J, key = "barra", mitad = 64, r = 19.5) => barra(E, key, mix(J.L.ag, J.R.ag, 0.5), mitad, r);
// asa (empuñadura) en la mano
const asa = (E, J, s, key = "asa", largo = 12, r = 1.6) => E.tubo(key + s, add(J[s].ag, J[s].agEje, -largo / 2), add(J[s].ag, J[s].agEje, largo / 2), r, "agarre");
const F = SUELO;   // tobillo con el pie apoyado
// brazos cruzados sobre el pecho: cada muñeca pasa al otro lado, una por delante de la otra
const CRUZADOS = { x: { L: -4, R: -4 }, mano: { L: { torso: [0.82, 16.8] }, R: { torso: [0.7, 20.3] } } };

// ===================================================================================
//  EJERCICIOS (posturas para el cuerpo 3D; de perfil: x hacia delante, y hacia abajo, suelo en y = 151)
//  musculos: { p: [principales], s: [secundarios] } con: cuadriceps, isquios, gluteos, gluteoMedio,
//  aductores, gemelos, pecho, hombros, triceps, biceps, antebrazos, dorsales, espaldaMedia, lumbares,
//  trapecio, abdomen.   agarre: "supino" | "prono" | "neutro" | "libre" | [fuera, arriba, delante]
//  piezas: lo mismo, pero afinando qué parte de cada grupo trabaja más (solo para pintar el muñeco): "pecho-alto",
//  "hombro-lado", "recto-abdominal"… (los nombres están en modelos/cuerpo-5.json)
//  equipo(J, t, E): dibuja la máquina (J = articulaciones reales del cuerpo: J.L.ag = punto de agarre)
// ===================================================================================
export const EJERCICIOS3D = {
  // ------------------------------- PIERNAS -------------------------------
  "press-piernas": {
    elbow: 1, knee: -1, kneeOut: 0.18, camara: 125, elev: 0.28, agarre: "neutro", handX: 23,
    musculos: { p: ["cuadriceps", "gluteos"], s: ["isquios", "aductores"] },
    A: { hip: [82, 118], torso: -145, hand: [88, 113], foot: [110.8, 94.3], toe: -135 },
    B: { hip: [82, 118], torso: -145, hand: [88, 113], foot: [132.2, 72.9], toe: -135 },
    equipo(J, t, E) {
      const u = [0, 0.707, 0.707], v = [0, -0.707, 0.707];
      E.caja("respaldo", P([75.5, 128.4]), P([28.5, 95.4]), 10, 40, "cojin");
      E.caja("asiento", P([75, 129]), P([97, 126]), 9, 40, "cojin");
      for (const s of [-1, 1]) {
        E.tubo("riel" + s, P([100, 140], s * 30), P([178, 62], s * 30), 2.6, "marco");
        E.tubo("pata" + s, P([116, 151], s * 30), P([116, 124], s * 30), 2.2, "marco");
        E.tubo("pata2" + s, P([152, 151], s * 30), P([152, 88], s * 30), 2.2, "marco");
      }
      E.tubo("base", P([50, 150], 0), P([172, 150], 0), 2.5, "marco");
      E.tubo("asiP", P([86, 131]), P([86, 150]), 2.5, "marco");
      for (const s of ["L", "R"]) asa(E, J, s, "asa", 12, 1.6);
      const pie = mix(J.L.an, J.R.an, 0.5), punta = mix(J.L.toe, J.R.toe, 0.5);
      const c = add(mix(pie, punta, 0.35), u, 7.2);
      E.cajaEjes("plataforma", c, [64, 44, 4], [[1, 0, 0], v, u], "marco2");
      for (const s of [-1, 1]) E.disco("peso" + s, add(add(c, u, 16), [s * 41, 0, 0]), [1, 0, 0], 20, 5, "disco");
      E.tubo("eje", add(add(c, u, 16), [-47, 0, 0]), add(add(c, u, 16), [47, 0, 0]), 1.8, "cromo");
    },
  },

  sentadilla: {
    elbow: 1, knee: -1, kneeOut: 0.35, footX: 13, exc: true, camara: 38, elev: 0.14, poloCodo: [-1, -0.7], elbowOut: 0.15, agarre: "prono", handX: 27,
    musculos: { p: ["cuadriceps", "gluteos"], s: ["isquios", "lumbares"] },
    A: { hip: [100, 72], torso: -88, hand: { torso: [0.98, -7.5] }, foot: [104, F], toe: 0 },
    B: { hip: [80, 104], torso: -52, hand: { torso: [0.98, -7.5] }, foot: [104, F], toe: 0 },
    equipo(J, t, E) { barraManos(E, J); },
  },

  "extension-cuadriceps": {
    elbow: 1, knee: -1, footArc: [115.2, 106], camara: 56, elev: 0.28, agarre: "neutro", handX: 24,
    musculos: { p: ["cuadriceps"], s: [] },
    A: { hip: [80, 106], torso: -98, hand: [90, 105], foot: [116, 142.4], toe: 0 },
    B: { hip: [80, 106], torso: -98, hand: [90, 105], foot: [151.2, 100.5], toe: -95 },
    equipo(J, t, E) {
      asiento(E, 60, 108, 112.3);
      respaldo(E, [80, 106], -98, 50);
      E.tubo("poste", P([92, 124]), P([92, 151]), 3, "marco");
      E.tubo("base", P([36, 150]), P([128, 150]), 2.5, "marco");
      for (const s of ["L", "R"]) asa(E, J, s, "asa", 11, 1.6);
      pilaPesas(E, 14, 84, t);
      const an = mix(J.L.an, J.R.an, 0.5), kn = mix(J.L.kn, J.R.kn, 0.5);
      const d = norm(sub(an, kn)), n = norm(cross(d, [1, 0, 0]));   // el rodillo empuja por delante de la espinilla
      const rod = add(add(an, d, -5), n, 8.8);
      E.cilindroX("rodillo", rod, 5.5, 34, "cojin");
      for (const s of [-1, 1]) E.tubo("palanca" + s, add(kn, [s * 24, 0, 0]), add(rod, [s * 18, 0, 0]), 2.2, "marco");
      for (const s of [-1, 1]) E.cilindroX("eje" + s, add(kn, [s * 25, 0, 0]), 3.4, 9, "marco2");
    },
  },

  "curl-femoral": {
    elbow: 1, knee: -1, footArc: [113, 103], camara: 52, elev: -0.03, agarre: "neutro", handX: 24,
    musculos: { p: ["isquios"], s: ["gemelos"] },
    piezas: { p: ["isquios"], s: ["gemelo-externo", "gemelo-interno"] },
    A: { hip: [78, 103], torso: -104, hand: [88, 103], foot: [149.4, 99.5], toe: -95 },
    B: { hip: [78, 103], torso: -104, hand: [88, 103], foot: [103.5, 137.5], toe: 15 },
    equipo(J, t, E) {
      asiento(E, 58, 104, 109.4);
      respaldo(E, [78, 103], -104, 50);
      E.tubo("poste", P([76, 121]), P([76, 151]), 3, "marco");
      E.tubo("base", P([36, 150]), P([128, 150]), 2.5, "marco");
      for (const s of ["L", "R"]) asa(E, J, s, "asa", 11, 1.6);
      E.cilindroX("rodillo-muslo", P([102, 87.6]), 5, 34, "cojin");
      pilaPesas(E, 14, 84, t);
      const an = mix(J.L.an, J.R.an, 0.5), kn = mix(J.L.kn, J.R.kn, 0.5);
      const d = norm(sub(an, kn)), n = norm(cross([1, 0, 0], d));   // y aquí, por detrás del tobillo
      const rod = add(add(an, d, -4), n, 9);
      E.cilindroX("rodillo", rod, 5.5, 34, "cojin");
      for (const s of [-1, 1]) E.tubo("palanca" + s, add(kn, [s * 24, 0, 0]), add(rod, [s * 18, 0, 0]), 2.2, "marco");
    },
  },

  zancadas: {
    elbow: 1, knee: -1, exc: true, handX: 24, footX: 11, puntera: { L: false, R: true }, camara: 66, elev: 0.14, agarre: "neutro",
    musculos: { p: ["cuadriceps", "gluteos"], s: ["isquios"] },
    A: { hip: [92, 79], torso: -90, hand: { torso: [-0.1, 1.5] }, foot: { L: [124, F], R: [52, 137.4] }, toe: { L: 0, R: 30 } },
    B: { hip: [89, 108], torso: -87, hand: { torso: [-0.1, 1.5] }, foot: { L: [124, F], R: [52, 137.4] }, toe: { L: 0, R: 30 } },
    equipo(J, t, E) { for (const s of ["L", "R"]) enMano(E, J, s, 17, 6); },
  },

  "hip-thrust": {
    elbow: 1, knee: -1, kneeOut: 0.2, footX: 14, handX: 26, camara: 98, elev: -0.02, agarre: "prono",
    musculos: { p: ["gluteos"], s: ["isquios", "cuadriceps"] },
    A: { hip: [72, 125], torso: -140, hand: { torso: [0.08, 12] }, foot: [112, F], toe: 0 },
    B: { hip: [80, 100], torso: 180, hand: { torso: [0.08, 12] }, foot: [112, F], toe: 0 },
    equipo(J, t, E) {
      E.cajaEjes("banco", P([30, 129.5]), [90, 43, 24], null, "cojin");
      for (const s of [-1, 1]) E.tubo("pata" + s, P([30, 150], s * 38), P([30, 109], s * 38), 2.2, "marco");
      barraManos(E, J, "barra", 64, 14);
    },
  },

  gemelos: {
    elbow: 1, knee: -1, handX: 22.5, puntera: true, camara: 148, elev: 0.12, agarre: "neutro",
    musculos: { p: ["gemelos"], s: [] },
    A: { hip: [97, 69], torso: -90, hand: { torso: [-0.1, 1.5] }, foot: [97.9, 140], toe: -20 },
    B: { hip: [103, 57.5], torso: -90, hand: { torso: [-0.1, 1.5] }, foot: [104.4, 128.8], toe: 45 },
    equipo(J, t, E) {
      E.cajaEjes("escalon", P([123, 146.45]), [60, 9.1, 34], null, "marco2");
      for (const s of ["L", "R"]) enMano(E, J, s, 17, 6);
    },
  },

  "peso-muerto-rumano": {
    elbow: 1, knee: -1, handX: 26.5, exc: true, camara: 142, elev: 0.16, agarre: "prono",
    musculos: { p: ["isquios", "gluteos"], s: ["lumbares"] },
    A: { hip: [99, 72], torso: -90, hand: [108, 76], foot: [102, F], toe: 0 },
    B: { hip: [80, 77], torso: -18, hand: [115, 110], foot: [102, F], toe: 0 },
    equipo(J, t, E) { barraManos(E, J); },
  },

  abduccion: {
    modo: "3d", camara: 236, elev: 0.14, agarre: "neutro",
    musculos: { p: ["gluteoMedio"], s: ["gluteos"] },
    A: { pelvis: [0, 50, -2], up: [0, 1, -0.06], hand: [30, 50, -3], elbow: [33, 70, -9], foot: [11, 12, 38], knee: [11, 49, 33], toeDir: [0.05, 0, 1] },
    B: { pelvis: [0, 50, -2], up: [0, 1, -0.06], hand: [30, 50, -3], elbow: [33, 70, -9], foot: [28, 12, 34], knee: [30, 49, 28], toeDir: [0.35, 0, 1] },
    equipo(J, t, E) { maquinaAbAd(J, t, E, 1); },
  },

  aduccion: {
    modo: "3d", camara: 12, elev: 0.26, agarre: "neutro",
    musculos: { p: ["aductores"], s: [] },
    A: { pelvis: [0, 50, -2], up: [0, 1, -0.06], hand: [30, 50, -3], elbow: [33, 70, -9], foot: [28, 12, 34], knee: [30, 49, 28], toeDir: [0.35, 0, 1] },
    B: { pelvis: [0, 50, -2], up: [0, 1, -0.06], hand: [30, 50, -3], elbow: [33, 70, -9], foot: [11, 12, 38], knee: [11, 49, 33], toeDir: [0.05, 0, 1] },
    equipo(J, t, E) { maquinaAbAd(J, t, E, -1); },
  },

  // ------------------------------- PECHO -------------------------------
  "press-banca": {
    elbow: 1, knee: -1, exc: true, handX: 30, elbowOut: 0.9, kneeOut: 0.25, footX: 22, camara: 146, elev: 0.36, agarre: "prono",
    musculos: { p: ["pecho"], s: ["triceps", "hombros"] },
    piezas: { p: ["pecho"], s: ["triceps", "hombro-delante"] },
    A: { hip: [70, 101], torso: 180, hand: [32, 56], foot: [108, F], toe: 0 },
    B: { hip: [70, 101], torso: 180, hand: [38, 85], foot: [108, F], toe: 0 },
    equipo(J, t, E) {
      E.caja("banco", P([-2, 113.6]), P([88, 113.6]), 9, 30, "cojin");
      for (const x of [8, 78]) E.tubo("pata" + x, P([x, 120]), P([x, 151]), 2.6, "marco");
      for (const s of [-1, 1]) {
        E.tubo("rack" + s, P([22, 151], s * 52), P([22, 40], s * 52), 2.4, "marco");
        E.tubo("gancho" + s, P([22, 52], s * 52), P([30, 52], s * 52), 1.6, "marco");
      }
      barraManos(E, J);
    },
  },

  "press-pecho": {
    elbow: 1, knee: -1, handX: 22, elbowOut: 0.5, camara: 32, elev: 0.14, agarre: "neutro",
    musculos: { p: ["pecho"], s: ["triceps", "hombros"] },
    piezas: { p: ["pecho"], s: ["triceps", "hombro-delante"] },
    A: { hip: [70, 106], torso: -95, hand: [84, 68], foot: [108, F], toe: 0 },
    B: { hip: [70, 106], torso: -95, hand: [111, 66], foot: [108, F], toe: 0 },
    equipo(J, t, E) {
      asiento(E, 54, 94, 112.4);
      respaldo(E, [70, 106], -95, 56);
      E.tubo("poste", P([74, 124]), P([74, 151]), 3, "marco");
      E.tubo("columna", P([44, 151]), P([44, 14]), 3.2, "marco");
      E.tubo("base", P([18, 150]), P([120, 150]), 2.5, "marco");
      pilaPesas(E, 12, 84, t, 12);
      for (const s of ["L", "R"]) {
        const sg = s === "L" ? -1 : 1, g = J[s].ag;
        E.tubo("agarre" + s, add(g, [0, 7, 0]), add(g, [0, -7, 0]), 1.8, "agarre");
        E.tubo("brazoA" + s, add(g, [sg * 3, 7, 0]), [sg * 30, 126, g[2]], 2.4, "marco2");
        E.tubo("brazoB" + s, [sg * 30, 126, g[2]], [sg * 30, 126, -56], 2.4, "marco2");
      }
    },
  },

  "press-inclinado": {
    elbow: 1, knee: -1, exc: true, elbowOut: 0.8, footX: 20, camara: 26, elev: 0.6, agarre: "prono",
    musculos: { p: ["pecho"], s: ["hombros", "triceps"] },
    piezas: { p: ["pecho-alto"], s: ["pecho-bajo", "hombro-delante", "triceps"] },
    A: { hip: [70, 104], torso: -145, hand: [38, 37], handX: 15, foot: [106, F], toe: 0 },
    B: { hip: [70, 104], torso: -145, hand: [44, 66], handX: 30, foot: [106, F], toe: 0 },
    equipo(J, t, E) {
      E.caja("respaldo", P([63.5, 113.9]), P([20.5, 83.9]), 9, 30, "cojin");
      E.caja("asiento", P([62, 117]), P([92, 117]), 9, 30, "cojin");
      E.tubo("poste", P([76, 122]), P([76, 151]), 3, "marco");
      E.tubo("apoyo", P([38, 100]), P([48, 151]), 2.6, "marco");
      E.tubo("base", P([18, 150]), P([100, 150]), 2.5, "marco");
      for (const s of ["L", "R"]) enMano(E, J, s, 19, 7);
    },
  },

  aperturas: {
    modo: "3d", camara: 20, elev: 0.14, agarre: "libre", cierre: 0.45,
    musculos: { p: ["pecho"], s: ["hombros"] },
    piezas: { p: ["pecho"], s: ["hombro-delante"] },
    A: { pelvis: [0, 50, -2], up: [0, 1, -0.04], hand: [37, 108, -3], elbow: [36, 86, -5], foot: [12, 8.2, 36], knee: [11, 50, 32], toeDir: [0.05, 0, 1] },
    B: { pelvis: [0, 50, -2], up: [0, 1, -0.04], hand: [12, 108, 20], elbow: [13, 86, 18], foot: [12, 8.2, 36], knee: [11, 50, 32], toeDir: [0.05, 0, 1] },
    equipo(J, t, E) {
      E.cajaEjes("asiento", [0, 36.9, 10], [40, 9, 44], null, "cojin");
      E.cajaEjes("respaldo", [0, 78, -15.7], [34, 66, 10], null, "cojin");
      E.tubo("poste", [0, 32, 10], [0, 0, 10], 3, "marco");
      E.tubo("columna", [0, 0, -30], [0, 150, -30], 3.4, "marco");
      E.tubo("base", [-40, 1, 0], [40, 1, 0], 2.5, "marco");
      for (const s of ["L", "R"]) {
        const sg = s === "L" ? -1 : 1, el = J[s].el, wr = J[s].wr;
        const d = norm(sub(wr, el)), atras = norm(cross(d, [sg, 0, 0]));
        const fuera = norm(cross([0, 1, 0], d));
        const c0 = add(mix(el, wr, 0.5), atras, 0);
        E.caja("pad" + s, add(add(el, d, -3), fuera, sg * 0), add(add(wr, d, 2), fuera, 0), 6.5, 9, "cojin", [sg, 0, 0]);
        void c0;
        E.tubo("brazo" + s, add(wr, [0, 8, 0]), [sg * 10, 148, -30], 2.4, "marco2");
      }
    },
  },

  flexiones: {
    elbow: -1, knee: -1, exc: true, handX: 28, elbowOut: 0.7, footX: 9, puntera: true, manoSube: 0.05, camara: 42, elev: 0.1, manoPlana: true, suelo: 0, agarre: "libre", cierre: -0.18,
    musculos: { p: ["pecho"], s: ["triceps", "hombros", "abdomen"] },
    piezas: { p: ["pecho"], s: ["triceps", "hombro-delante", "abdomen"] },
    A: { hip: [63, 113.5], torso: -17.2, hand: [100, 146.4], foot: [-5.6, 134.7], toe: 75 },
    B: { hip: [66.1, 132.4], torso: -3.6, hand: [100, 146.4], foot: [-5.6, 134.7], toe: 75 },
    equipo(J, t, E) { E.caja("esterilla", P([-30, 150.4]), P([128, 150.4]), 1.2, 62, "suelo"); },
  },

  "fondos-asistidos": {
    elbow: 1, knee: -1, exc: true, handX: 24, elbowOut: 0.15, camara: 40, elev: 0.14, agarre: "neutro",
    musculos: { p: ["pecho", "triceps"], s: ["hombros"] },
    piezas: { p: ["pecho-bajo", "triceps"], s: ["pecho-alto", "hombro-delante"] },
    A: { hip: [96, 79], torso: -92, hand: [99, 86], foot: [60, 114], toe: 180 },
    B: { hip: [92, 101], torso: -95, hand: [99, 86], foot: [56, 136], toe: 180 },
    equipo(J, t, E) {
      const y = 151 - (J.L.ag[1]);
      for (const s of [-1, 1]) {
        E.tubo("paralela" + s, P([76, y], s * 24), P([130, y], s * 24), 2.0, "agarre");
        E.tubo("poste" + s, P([130, y], s * 24), P([130, 151], s * 24), 2.6, "marco");
      }
      const yk = Math.min(J.L.kn[1], J.L.an[1]) - 7.5;
      const zA = J.L.an[2] - 7, zK = J.L.kn[2] + 8;
      E.cajaEjes("plataforma", [0, yk, (zA + zK) / 2], [34, 6, zK - zA], null, "cojin");
      E.tubo("guia", [0, yk - 3, zK - 4], [0, 0, 50], 2.8, "marco2");
      E.pila("pila", [0, 0, 64], 20, 13, 64, 8, 12 * t);
    },
  },

  // ------------------------------- ESPALDA -------------------------------
  "dominadas-asistidas": {
    elbow: 1, knee: -1, handX: 30, elbowOut: 0.6, camara: 152, elev: 0.1, agarre: "prono", clavicula: 26,
    musculos: { p: ["dorsales"], s: ["biceps", "espaldaMedia"] },
    A: { hip: [97, 88], torso: -97, hand: [111, 5.5], foot: [62, 122], toe: 180 },
    B: { hip: [94, 56], torso: -100, hand: [111, 5.5], foot: [59, 90], toe: 180 },
    equipo(J, t, E) {
      const yb = 151 - mix(J.L.ag, J.R.ag, 0.5)[1];
      E.tubo("barra", P([111, yb], -46), P([111, yb], 46), 1.6, "agarre");
      for (const s of [-1, 1]) E.tubo("poste" + s, P([121, yb - 4], s * 46), P([121, 151], s * 46), 2.8, "marco");
      E.tubo("viga", P([121, yb - 4], -46), P([121, yb - 4], 46), 2.6, "marco");
      const y = Math.min(J.L.kn[1], J.L.an[1]) - 7.5;
      const zA = J.L.an[2] - 7, zK = J.L.kn[2] + 8;
      E.cajaEjes("plataforma", [0, y, (zA + zK) / 2], [34, 6, zK - zA], null, "cojin");
      E.tubo("guia", [0, y - 3, zK - 4], [0, 0, 44], 2.8, "marco2");
      E.pila("pila", [0, 0, 58], 20, 13, 62, 8, 12 * t);
    },
  },

  "jalon-pecho": {
    elbow: 1, knee: -1, handX: 33, elbowOut: 0.9, camara: 150, elev: 0.14, agarre: "prono", clavicula: 22,
    musculos: { p: ["dorsales"], s: ["biceps", "espaldaMedia"] },
    A: { hip: [78, 106], torso: -100, hand: [89, 26], foot: [114, F], toe: 0 },
    B: { hip: [78, 106], torso: -100, hand: [88, 62], foot: [114, F], toe: 0 },
    equipo(J, t, E) {
      asiento(E, 60, 100, 112.4);
      E.tubo("poste", P([80, 124]), P([80, 151]), 3, "marco");
      E.cilindroX("rodillo", P([106, 92.8]), 5.2, 36, "cojin");
      E.tubo("soporteR", P([106, 92.8]), P([132, 92.8]), 2.4, "marco");
      E.tubo("columna", P([132, 151]), P([132, -4]), 3.4, "marco");
      E.tubo("viga", P([132, -2]), P([100, -2]), 3, "marco");
      const c = mix(J.L.ag, J.R.ag, 0.5);
      E.tubo("barra", add(J.L.ag, [-9, 0, 0]), add(J.R.ag, [9, 0, 0]), 1.6, "agarre");
      E.cable("cable", c, P([100, 0]));
      E.pila("pila", P([150, 151]), 20, 13, 70, 8, 14 * t);
    },
  },

  "remo-sentado": {
    elbow: 1, knee: -1, handX: 17, elbowOut: 0.25, footX: 11, camara: 142, elev: 0.16, agarre: "neutro",
    musculos: { p: ["espaldaMedia", "dorsales"], s: ["biceps"] },
    A: { hip: [61, 110], torso: -78, hand: [112, 85], foot: [128, 114], toe: -82 },
    B: { hip: [61, 110], torso: -97, hand: [77, 92], foot: [128, 114], toe: -82 },
    equipo(J, t, E) {
      E.caja("banco", P([26, 119.4]), P([112, 119.4]), 8, 30, "cojin");
      for (const x of [36, 106]) E.tubo("pata" + x, P([x, 123]), P([x, 151]), 2.4, "marco");
      E.cajaEjes("reposapies", P([138.5, 114]), [36, 34, 4], [[1, 0, 0], [0, 1, 0]], "marco2");
      E.tubo("columna", P([160, 151]), P([160, 28]), 3.4, "marco");
      const c = mix(J.L.ag, J.R.ag, 0.5);
      for (const s of ["L", "R"]) {
        asa(E, J, s, "asa", 11, 1.6);
        E.tubo("brazo" + s, J[s].ag, add(c, [0, 0, 9]), 1.3, "cromo");
      }
      E.cable("cable", add(c, [0, 0, 9]), P([152, 88]));
      E.pila("pila", P([172, 151]), 20, 13, 74, 8, 14 * t);
    },
  },

  "remo-barra": {
    elbow: 1, knee: -1, handX: 27, elbowOut: 0.35, footX: 12, camara: 140, elev: 0.26, agarre: "prono",
    musculos: { p: ["dorsales", "espaldaMedia"], s: ["biceps", "lumbares"] },
    A: { hip: [84, 80], torso: -25, hand: [121, 112], foot: [100, F], toe: 0 },
    B: { hip: [84, 80], torso: -25, hand: [108, 84], foot: [100, F], toe: 0 },
    M: { hand: [119, 98] },
    equipo(J, t, E) { barraManos(E, J); },
  },

  "peso-muerto": {
    elbow: 1, knee: -1, handX: 26, kneeOut: 0.12, footX: 11, camara: 146, elev: 0.14, agarre: "prono",
    musculos: { p: ["gluteos", "isquios", "lumbares"], s: ["cuadriceps", "trapecio"] },
    A: { hip: [84, 102], torso: -32, hand: [115, 126], foot: [104, F], toe: 0 },
    B: { hip: [99, 72], torso: -90, hand: [108, 76], foot: [104, F], toe: 0 },
    M: { hip: [81, 84], torso: -40, hand: [115, 104] },
    equipo(J, t, E) {
      const c = mix(J.L.ag, J.R.ag, 0.5);
      barra(E, "barra", [c[0], Math.max(c[1], 19.6), c[2]]);
    },
  },

  "extension-espalda": {
    elbow: -1, knee: -1, footX: 9, camara: 118, elev: 0.42, handX: CRUZADOS.x, agarre: "libre", cierre: 0.12, manoPecho: true, poloCodo: [-1, 0.25], elbowOut: 0.6,
    musculos: { p: ["lumbares"], s: ["gluteos", "isquios"] },
    A: { hip: [88, 64], torso: 34, curva: 26, hand: CRUZADOS.mano, foot: [38, 114], toe: 45 },
    B: { hip: [88, 64], torso: -42, curva: -4, hand: CRUZADOS.mano, foot: [38, 114], toe: 45 },
    equipo(J, t, E) {
      E.caja("pad", P([99, 73]), P([82, 90]), 11, 34, "cojin");
      E.cilindroX("rodillo", P([36, 103]), 5.5, 30, "cojin");
      E.caja("pies", P([26.5, 115.5]), P([43.5, 132.5]), 3, 34, "marco2");
      E.tubo("barra1", P([34, 106]), P([52, 151]), 2.8, "marco");
      E.tubo("barra2", P([88, 84]), P([74, 151]), 2.8, "marco");
      E.tubo("base", P([28, 150]), P([140, 150]), 2.6, "marco");
    },
  },

  // ------------------------------- HOMBRO -------------------------------
  "press-hombro": {
    modo: "3d", camara: 24, elev: 0.16, agarre: "neutro", clavicula: 22,
    musculos: { p: ["hombros"], s: ["triceps", "trapecio"] },
    piezas: { p: ["hombro-delante", "hombro-lado"], s: ["hombro-detras", "triceps", "trapecio"] },
    A: { pelvis: [0, 50, -2], up: [0, 1, -0.05], hand: [34, 96, 6], elbow: [38, 76, 2], foot: [12, 8.2, 36], knee: [11, 50, 32], toeDir: [0.05, 0, 1] },
    B: { pelvis: [0, 50, -2], up: [0, 1, -0.05], hand: [26, 130, 5], elbow: [33, 110, 3], foot: [12, 8.2, 36], knee: [11, 50, 32], toeDir: [0.05, 0, 1] },
    equipo(J, t, E) {
      E.cajaEjes("asiento", [0, 36.9, 10], [40, 9, 44], null, "cojin");
      E.cajaEjes("respaldo", [0, 82, -15.7], [34, 74, 10], null, "cojin");
      E.tubo("poste", [0, 32, 10], [0, 0, 10], 3, "marco");
      E.tubo("base", [-40, 1, 0], [40, 1, 0], 2.5, "marco");
      for (const s of ["L", "R"]) {
        const sg = s === "L" ? -1 : 1, g = J[s].ag;
        E.tubo("guia" + s, [sg * 48, 0, -8], [sg * 48, 152, -8], 2.6, "marco");
        asa(E, J, s, "asa", 12, 1.7);
        E.tubo("brazo" + s, add(g, [0, 0, 0]), [sg * 48, g[1], -8], 2.2, "marco2");
      }
    },
  },

  "elevaciones-laterales": {
    modo: "3d", camara: 36, elev: 0.14, agarre: [-0.55, -1, 0.1],
    musculos: { p: ["hombros"], s: ["trapecio"] },
    piezas: { p: ["hombro-lado"], s: ["hombro-delante", "hombro-detras", "trapecio"] },
    A: { pelvis: [0, 79, 0], up: [0, 1, 0.02], hand: [22, 76, 6], elbow: [22, 97, -1], foot: [11, 8.2, 2], knee: [11, 44, 5], toeDir: [0.1, 0, 1] },
    B: { pelvis: [0, 79, 0], up: [0, 1, 0.02], hand: [58, 116, 8], elbow: [38, 119, 3], foot: [11, 8.2, 2], knee: [11, 44, 5], toeDir: [0.1, 0, 1] },
    equipo(J, t, E) { for (const s of ["L", "R"]) enMano(E, J, s, 15, 5.5); },
  },

  // ------------------------------- BRAZOS -------------------------------
  "curl-biceps": {
    elbow: 1, knee: -1, handArc: [92.5, 54.4], handX: 20.5, elbowOut: 0.08, camara: 36, elev: 0.14, agarre: "supino",
    musculos: { p: ["biceps"], s: ["antebrazos"] },
    A: { hip: [90, 72], torso: -90, hand: [93, 77.5], foot: [92, F], toe: 0 },
    B: { hip: [90, 72], torso: -90, hand: [105.4, 36], foot: [92, F], toe: 0 },
    equipo(J, t, E) { for (const s of ["L", "R"]) enMano(E, J, s, 16, 6); },
  },

  "curl-martillo": {
    elbow: 1, knee: -1, handArc: [92.5, 54.4], handX: 20.5, elbowOut: 0.08, camara: 44, elev: 0.14, agarre: "neutro",
    musculos: { p: ["biceps", "antebrazos"], s: [] },
    piezas: { p: ["biceps", "braquiorradial"], s: ["antebrazos"] },
    A: { hip: [90, 72], torso: -90, hand: [93, 77.5], foot: [92, F], toe: 0 },
    B: { hip: [90, 72], torso: -90, hand: [105.4, 36], foot: [92, F], toe: 0 },
    equipo(J, t, E) { for (const s of ["L", "R"]) enMano(E, J, s, 16, 6); },
  },

  "triceps-polea": {
    elbow: 1, knee: -1, handArc: [110.4, 55.9], handX: 9, elbowOut: 0.05, camara: 140, elev: 0.12, agarre: "prono",
    musculos: { p: ["triceps"], s: [] },
    A: { hip: [94, 72], torso: -76, hand: [129.5, 44], foot: [98, F], toe: 0 },
    B: { hip: [94, 72], torso: -76, hand: [112.8, 78.2], foot: [98, F], toe: 0 },
    equipo(J, t, E) {
      const c = mix(J.L.ag, J.R.ag, 0.5);
      E.tubo("barra", add(J.L.ag, [-6, 0, 0]), add(J.R.ag, [6, 0, 0]), 1.6, "agarre");
      E.cable("cable", c, P([138, -8]));
      E.tubo("columna", P([148, 151]), P([148, -14]), 3.4, "marco");
      E.tubo("viga", P([148, -12]), P([136, -12]), 3, "marco");
      E.pila("pila", P([160, 151]), 20, 13, 80, 8, 14 * t);
    },
  },

  "fondos-triceps": {
    elbow: 1, knee: -1, handX: 22, elbowOut: 0.1, camara: 108, elev: 0.16, agarre: "neutro",
    musculos: { p: ["triceps"], s: ["pecho", "hombros"] },
    piezas: { p: ["triceps"], s: ["pecho-bajo", "hombro-delante"] },
    A: { hip: [80, 106], torso: -92, hand: [96, 78], foot: [116, F], toe: 0 },
    B: { hip: [80, 106], torso: -92, hand: [88, 109], foot: [116, F], toe: 0 },
    equipo(J, t, E) {
      asiento(E, 62, 100, 112.3);
      respaldo(E, [80, 106], -92, 54);
      E.tubo("poste", P([82, 124]), P([82, 151]), 3, "marco");
      E.tubo("base", P([18, 150]), P([120, 150]), 2.5, "marco");
      E.cilindroX("rodillo", P([104, 93]), 4.8, 34, "cojin");
      pilaPesas(E, 12, 84, t, 12);
      for (const s of ["L", "R"]) {
        const sg = s === "L" ? -1 : 1, g = J[s].ag;
        asa(E, J, s, "asa", 13, 1.8);
        E.tubo("brazo" + s, add(g, J[s].agEje, -6), [sg * 32, g[1] + 4, -42], 2.3, "marco2");
      }
    },
  },

  // ------------------------------- CORE -------------------------------
  crunch: {
    elbow: 1, knee: -1, handX: 15, footX: 11, camara: 70, elev: 0.32, suelo: 0, agarre: "libre", cierre: 0.12, manoCabeza: true, poloCodo: [0.15, 0.3], elbowOut: 1.3,
    musculos: { p: ["abdomen"], s: [] },
    piezas: { p: ["recto-abdominal"], s: ["oblicuo"] },
    A: { hip: [86, 142.4], torso: 180, hand: { torso: [1.33, 3.2] }, foot: [120, F + 0.7], toe: 0 },
    B: { hip: [86, 142.4], torso: -174, curva: 40, hand: { torso: [1.33, 3.2] }, foot: [120, F + 0.7], toe: 0 },
    equipo(J, t, E) { E.caja("esterilla", P([14, 150.4]), P([140, 150.4]), 1.2, 62, "suelo"); },
  },

  plancha: {
    elbow: 1, knee: -1, handX: 13, footX: 9, puntera: true, manoSube: 0.05, estatico: true, camara: 62, elev: 0.1, manoPlana: true, suelo: 0, agarre: "libre", cierre: -0.18,
    musculos: { p: ["abdomen"], s: ["hombros", "gluteos"] },
    A: { hip: [61.6, 126.4], torso: -9.4, hand: [122, 146.2], foot: [-9.7, 134.7], toe: 75 },
    B: { hip: [61.6, 125.6], torso: -9.9, hand: [122, 146.2], foot: [-9.7, 134.7], toe: 75 },
    equipo(J, t, E) { E.caja("esterilla", P([-36, 150.4]), P([138, 150.4]), 1.2, 62, "suelo"); },
  },

  "elevacion-piernas": {
    elbow: -1, knee: -1, handX: 26, footX: 9, camara: 40, elev: 0.18, agarre: "prono", clavicula: 28,
    musculos: { p: ["abdomen"], s: ["cuadriceps"] },
    piezas: { p: ["abdomen"], s: ["recto-femoral"] },
    A: { hip: [100, 64], torso: -90, hand: [100, -18.6], foot: [101, 134], toe: 55 },
    B: { hip: [104, 60], torso: -100, hand: [100, -18.6], foot: [138, 97], toe: 30 },
    equipo(J, t, E) {
      const yb = 151 - mix(J.L.ag, J.R.ag, 0.5)[1];
      E.tubo("barra", P([100, yb], -62), P([100, yb], 62), 1.7, "agarre");
      for (const s of [-1, 1]) E.tubo("poste" + s, P([100, yb], s * 62), P([100, 151], s * 62), 2.8, "marco");
    },
  },
};

// máquina de abductores / aductores (dir = 1 almohadillas por fuera, -1 por dentro)
function maquinaAbAd(J, t, E, dir) {
  E.cajaEjes("asiento", [0, 39.1, 10], [42, 9, 44], null, "cojin");
  E.cajaEjes("respaldo", [0, 78, -16], [38, 60, 10], null, "cojin");
  E.tubo("poste", [0, 32, 10], [0, 0, 10], 3, "marco");
  E.tubo("base", [-40, 1, 10], [40, 1, 10], 2.5, "marco");
  for (const s of ["L", "R"]) {
    const sg = s === "L" ? -1 : 1, kn = J[s].kn;
    E.cajaEjes("pad" + s, add(kn, [dir * sg * 8.8, 0, -7]), [5, 13, 20], null, "cojin");
    asa(E, J, s, "asa", 10, 1.5);
    E.cajaEjes("reposa" + s, add(J[s].an, [0, -7.8, 3]), [11, 3, 20], null, "marco2");
  }
  E.pila("pila", [62, 0, -30], 20, 13, 76, 8, 14 * t);
}

// postura neutra (para ejercicios creados por ti sin animación parecida)
EJERCICIOS3D.neutro = {
  elbow: 1, knee: -1, handX: 20.5, estatico: true, camara: 30, agarre: "libre",
  musculos: { p: [], s: [] },
  A: { hip: [100, 71.5], torso: -90, hand: [101, 76], foot: [101, F], toe: 0 },
  B: { hip: [100, 72.2], torso: -88.8, hand: [101.6, 76.4], foot: [101, F], toe: 0 },
  equipo() {},
};

// por defecto
for (const ex of Object.values(EJERCICIOS3D)) {
  if (!ex.modo) ex.modo = "perfil";
  if (ex.camara === undefined) ex.camara = ex.modo === "3d" ? 26 : 62;
}
