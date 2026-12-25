/* Cuerpo humano 3D (malla y esqueleto de MakeHuman, CC0) que se mueve con las posturas de movimientos.js.
 *
 * pose(T) recibe objetivos (pelvis + orientación del tronco, dónde van las muñecas y los tobillos, hacia dónde
 * apuntan codos y rodillas, tipo de agarre) y coloca todos los huesos: tronco, clavículas, brazos con giro de
 * antebrazo, piernas, pies y dedos. Devuelve las articulaciones reales para que las máquinas se coloquen bien.
 */
import * as THREE from "three";
import { add, sub, dot, cross, len, norm, mix, ik3 } from "./mates.js";

const V3 = THREE.Vector3, Q = THREE.Quaternion;
const tv = (a) => new V3(a[0], a[1], a[2]);
const ta = (v) => [v.x, v.y, v.z];
const perp = (v, a) => sub(v, [a[0] * dot(v, a), a[1] * dot(v, a), a[2] * dot(v, a)]);
const esc = (v, k) => [v[0] * k, v[1] * k, v[2] * k];
function unidad(v, def) { const l = len(v); return l > 1e-6 ? esc(v, 1 / l) : def; }
// cuaternión de la base (r, q, r×q)
function qBase(r, q) {
  const m = new THREE.Matrix4().makeBasis(tv(r), tv(q), tv(cross(r, q)));
  return new Q().setFromRotationMatrix(m);
}
// rotación que lleva el marco (r0, q0) al marco (r1, q1)
function alinear(r0, q0, r1, q1) {
  return qBase(r1, q1).multiply(qBase(r0, q0).invert());
}

export async function cargar(base = "modelos/") {
  const [info, bin] = await Promise.all([
    fetch(base + "cuerpo.json").then((r) => { if (!r.ok) throw new Error("cuerpo.json"); return r.json(); }),
    fetch(base + "cuerpo.bin").then((r) => { if (!r.ok) throw new Error("cuerpo.bin"); return r.arrayBuffer(); }),
  ]);
  const P = info.partes;
  const qpos = new Int16Array(bin, P.pos[0], P.pos[1]);
  const pos = new Float32Array(qpos.length);
  for (let i = 0; i < qpos.length; i++) pos[i] = qpos[i] * info.q;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, P.idx[0], P.idx[1]), 1));
  g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(new Uint8Array(bin, P.skinIndex[0], P.skinIndex[1]), 4));
  g.setAttribute("skinWeight", new THREE.Uint8BufferAttribute(new Uint8Array(bin, P.skinWeight[0], P.skinWeight[1]), 4, true));
  g.setAttribute("musc", new THREE.Uint8BufferAttribute(new Uint8Array(bin, P.musc[0], P.musc[1]), 4));
  g.computeVertexNormals();
  return { info, geo: g };
}

// material blanco con los músculos que brillan (rosa/lila o el neón que toque)
export function materialCuerpo(opciones = {}) {
  const m = new THREE.MeshStandardMaterial({ color: opciones.color ?? 0xf1f0f4, roughness: 0.36, metalness: 0.0 });
  const u = {
    activos: { value: new Array(16).fill(0) },
    colP: { value: new THREE.Color(opciones.colP ?? 0xff2e88) },
    colS: { value: new THREE.Color(opciones.colS ?? 0x9b5cff) },
    brillo: { value: 1 },
    colMus: { value: Array.from({ length: 16 }, () => new THREE.Color(0xffffff)) },
    mapa: { value: 0 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec4 musc; uniform float activos[16]; uniform vec3 colMus[16]; varying float vP; varying float vS; varying vec3 vCM; varying float vWM;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float aA = activos[int(musc.x + 0.5)], aB = activos[int(musc.z + 0.5)];
        float wA = musc.y / 255.0, wB = musc.w / 255.0;
        vP = (aA > 0.75 ? wA : 0.0) + (aB > 0.75 ? wB : 0.0);
        vS = (aA > 0.25 && aA < 0.75 ? wA : 0.0) + (aB > 0.25 && aB < 0.75 ? wB : 0.0);
        float mA = step(0.5, aA) * wA, mB = step(0.5, aB) * wB;
        vCM = colMus[int(musc.x + 0.5)] * mA + colMus[int(musc.z + 0.5)] * mB; vWM = mA + mB;`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 colP; uniform vec3 colS; uniform float brillo; uniform float mapa; varying float vP; varying float vS; varying vec3 vCM; varying float vWM;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float iP = clamp(vP, 0.0, 1.0) * (1.0 - mapa), iS = clamp(vS, 0.0, 1.0) * (1.0 - iP) * (1.0 - mapa);
        float iM = smoothstep(0.18, 0.55, vWM) * mapa;
        vec3 cM = vCM / max(vWM, 0.001);
        diffuseColor.rgb = mix(diffuseColor.rgb, colP, iP * 0.92);
        diffuseColor.rgb = mix(diffuseColor.rgb, colS, iS * 0.8);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.13, 0.15), mapa);
        diffuseColor.rgb = mix(diffuseColor.rgb, cM, iM);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += (colP * iP * 0.95 + colS * iS * 0.45 + cM * iM * 0.42) * brillo;`);
  };
  m.customProgramCacheKey = () => "cuerpo-musculos";
  return m;
}

const LADOS = { L: ".R", R: ".L" };   // en las posturas "L" es el lado -X; en MakeHuman ".L" está en +X
const DEDOS = ["finger2", "finger3", "finger4", "finger5"];

export class Cuerpo {
  constructor({ info, geo }, material) {
    this.info = info;
    this.med = info.medidas;
    const H = info.huesos;
    this.n = H.length;
    this.idx = Object.fromEntries(H.map((h, i) => [h.n, i]));
    this.par = H.map((h) => h.p);
    // orientación de cada hueso en reposo (base x, y = a lo largo del hueso, z)
    this.rq = H.map((h) => new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(tv(h.x), tv(norm(sub(h.t, h.h))), tv(h.z))));
    this.rp = H.map((h) => tv(h.h));
    this.lq = []; this.lp = [];
    this.bones = H.map((h, i) => {
      const b = new THREE.Bone(); b.name = h.n;
      const p = h.p;
      const lq = p < 0 ? this.rq[i].clone() : this.rq[p].clone().invert().multiply(this.rq[i]);
      const lp = p < 0 ? this.rp[i].clone() : this.rp[i].clone().sub(this.rp[p]).applyQuaternion(this.rq[p].clone().invert());
      b.quaternion.copy(lq); b.position.copy(lp);
      this.lq.push(lq); this.lp.push(lp);
      return b;
    });
    H.forEach((h, i) => { if (h.p >= 0) this.bones[h.p].add(this.bones[i]); });
    this.mesh = new THREE.SkinnedMesh(geo, material);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    const raices = H.map((h, i) => (h.p < 0 ? i : -1)).filter((i) => i >= 0);
    raices.forEach((i) => this.mesh.add(this.bones[i]));
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones));
    this.material = material;
    this.musculos = info.musculos;
    // datos de reposo de cada segmento
    const P = (n) => ta(this.rp[this.idx[n]]);
    this.reposo = {};
    for (const [k, s] of Object.entries(LADOS)) {
      const sh = P("upperarm01" + s), el = P("lowerarm01" + s), wr = P("wrist" + s);
      const hip = P("upperleg01" + s), kn = P("lowerleg01" + s), an = P("foot" + s);
      const bola = add(an, this.med.bolaRest.map((v, i) => (i === 0 && s === ".R" ? -v : v)));
      const rB = norm(sub(el, sh)), rA = norm(sub(wr, el)), rM = norm(sub(kn, hip)), rP = norm(sub(an, kn)), rF = norm(sub(bola, an));
      const palma = this.med["palma" + s];
      const dirM = norm(sub(P("finger3-1" + s), wr));
      this.reposo[k] = {
        mano: [dirM, unidad(perp(palma, dirM), [0, -1, 0])],
        sh, el, wr, hip, kn, an, bola, palma,
        brazo: [rB, unidad(perp(sub(wr, el), rB), [0, 0, 1])],
        antebrazo: [rA, unidad(perp(palma, rA), [0, -1, 0])],
        muslo: [rM, unidad(perp([0, 0, 1], rM), [0, 0, 1])],
        pierna: [rP, unidad(perp([0, 0, 1], rP), [0, 0, 1])],
        pie: [rF, unidad(perp(sub(kn, an), rF), [0, 1, 0])],
      };
    }
    // sentido en que se cierran los dedos (hacia la palma)
    this.cierre = {};
    for (const s of [".L", ".R"]) {
      const pal = this.med["palma" + s];
      for (const d of ["finger1", ...DEDOS]) for (let j = 1; j <= 3; j++) {
        const i = this.idx[`${d}-${j}${s}`];
        if (i === undefined) continue;
        const h = H[i];
        const eje = h.x, dir = norm(sub(h.t, h.h));
        // girar un poco alrededor de x: ¿la punta va hacia la palma?
        const g = tv(dir).applyAxisAngle(tv(eje), 0.3);
        this.cierre[i] = dot(sub(ta(g), dir), pal) > 0 ? 1 : -1;
      }
    }
    this.wq = new Array(this.n); this.wp = new Array(this.n);
  }

  setMusculos(mus, colores) {
    const a = new Array(16).fill(0);
    const p = new Set((mus && mus.p) || []), s = new Set((mus && mus.s) || []);
    this.musculos.forEach((m, i) => { a[i] = p.has(m) ? 1 : s.has(m) ? 0.5 : 0; });
    this.material.userData.u.activos.value = a;
    this.material.userData.u.mapa.value = 0;
    if (colores) {
      if (colores.p) this.material.userData.u.colP.value.set(colores.p);
      if (colores.s) this.material.userData.u.colS.value.set(colores.s);
    }
  }

  // mapa de colores por músculo (rangos): { cuadriceps: "#ffcc33", ... }
  setMapa(colores) {
    const u = this.material.userData.u;
    const a = new Array(16).fill(0);
    this.musculos.forEach((m, i) => { if (colores[m]) { a[i] = 1; u.colMus.value[i].set(colores[m]); } });
    u.activos.value = a;
    u.mapa.value = 1;
  }

  /* T = { pelvis, up, fwd, L: { wr, pe, an, pk, toe, agarre, cierre }, R: {...}, cuello }
   * pe/pk: hacia dónde apunta el codo / la rodilla. agarre: "supino" | "prono" | "neutro" | "libre" | [x,y,z]
   */
  pose(T) {
    const up = norm(T.up), fwd = norm(perp(T.fwd, up)), side = cross(up, fwd);
    const med = this.med;
    const Dt = alinear([0, 1, 0], [0, 0, 1], up, fwd);
    const out = { pelvis: T.pelvis, up, fwd, side, L: {}, R: {} };
    // ---- objetivo de cada lado (se resuelven al llegar a cada hueso)
    const seg = {};   // índice de hueso -> cuaternión de mundo deseado
    const conducido = new Map();
    const rootI = this.idx.root;
    const pelvisRest = tv(med.pelvis);
    const rootPos = tv(T.pelvis).add(this.rp[rootI].clone().sub(pelvisRest).applyQuaternion(Dt));
    const wq = this.wq, wp = this.wp;
    const fija = (i, q) => conducido.set(i, q);
    fija(rootI, Dt.clone().multiply(this.rq[rootI]));
    // clavículas: se elevan si el brazo va por encima del hombro
    for (const k of ["L", "R"]) {
      const s = LADOS[k], t = T[k];
      const R = this.reposo[k];
      const hombro0 = add(T.pelvis, ta(tv(sub(R.sh, med.pelvis)).applyQuaternion(Dt)));
      const dirMano = norm(sub(t.wr, hombro0));
      const elev = Math.acos(Math.max(-1, Math.min(1, dot(dirMano, esc(up, -1))))) * 180 / Math.PI;
      const g = Math.max(0, Math.min(1, (elev - 75) / 95)) * (T.clavicula ?? 24) * Math.PI / 180;
      const ci = this.idx["clavicle" + s];
      const qc = new Q().setFromAxisAngle(tv(fwd), (k === "R" ? 1 : -1) * g).multiply(Dt).multiply(this.rq[ci]);
      fija(ci, qc);
    }
    // recorrer el esqueleto (padres antes que hijos)
    for (let i = 0; i < this.n; i++) {
      const p = this.par[i];
      if (p < 0) { wp[i] = rootPos.clone(); }
      else wp[i] = this.lp[i].clone().applyQuaternion(wq[p]).add(wp[p]);
      const nombre = this.bones[i].name;
      let q = conducido.get(i);
      if (!q) q = this.resolverHueso(nombre, i, T, out, up, fwd, side, Dt);
      if (q) wq[i] = q;
      else wq[i] = p < 0 ? this.lq[i].clone() : wq[p].clone().multiply(this.lq[i]);
      const b = this.bones[i];
      b.quaternion.copy(p < 0 ? wq[i] : wq[p].clone().invert().multiply(wq[i]));
      if (p < 0) b.position.copy(wp[i]);
    }
    // datos para colocar las máquinas
    const P = (n) => ta(wp[this.idx[n]]);
    out.chest = add(T.pelvis, esc(up, med.hombro[1]));
    out.head = add(P("head"), esc(ta(tv([0, 1, 0]).applyQuaternion(wq[this.idx.head])), 6.5));
    for (const k of ["L", "R"]) {
      const s = LADOS[k], o = out[k];
      Object.assign(o, { sh: P("upperarm01" + s), el: P("lowerarm01" + s), wr: P("wrist" + s), hip: P("upperleg01" + s), kn: P("lowerleg01" + s), an: P("foot" + s) });
      const R = this.reposo[k];
      const qw = wq[this.idx["wrist" + s]].clone().multiply(this.rq[this.idx["wrist" + s]].clone().invert());
      const dirMano = norm(ta(tv(R.mano[0]).applyQuaternion(qw)));
      const palma = norm(ta(tv(R.mano[1]).applyQuaternion(qw)));
      o.dirMano = dirMano; o.palma = palma;
      o.ag = add(add(o.wr, esc(dirMano, 5.4)), esc(palma, 2.6));
      o.agEje = norm(cross(dirMano, palma));
      if (k === "L") o.agEje = esc(o.agEje, -1);
      const tq = wq[this.idx["foot" + s]];
      o.toe = add(o.an, esc(ta(tv(R.pie[0]).applyQuaternion(this.rq[this.idx["foot" + s]].clone().invert()).applyQuaternion(tq)), med.pie));
    }
    return out;
  }

  // calcula la rotación de los huesos que mueven brazos y piernas
  resolverHueso(nombre, i, T, out, up, fwd, side, Dt) {
    const m = /^(upperarm01|lowerarm01|lowerarm02|wrist|upperleg01|lowerleg01|foot|finger[1-5]-[123])(\.[LR])$/.exec(nombre);
    if (!m) return null;
    const parte = m[1], s = m[2];
    const k = s === ".L" ? "R" : "L";
    const t = T[k], R = this.reposo[k], med = this.med;
    const st = (this._st ||= {});
    const S = (st[k] ||= {});
    const wpI = ta(this.wp[i]);
    if (parte === "upperarm01") {
      const sh = wpI;
      const pole = t.pe || esc(fwd, -1);
      const [el, wr] = ik3(sh, t.wr, med.brazo, med.antebrazo, pole);
      S.sh = sh; S.el = el; S.wr = wr;
      const r1 = norm(sub(el, sh));
      const q1 = unidad(add(perp(sub(wr, el), r1), esc(perp(esc(pole, -1), r1), 0.25)), unidad(perp(esc(pole, -1), r1), fwd));
      S.qBrazo = alinear(R.brazo[0], R.brazo[1], r1, q1);
      return S.qBrazo.clone().multiply(this.rq[i]);
    }
    if (parte === "lowerarm01" || parte === "lowerarm02") {
      if (parte === "lowerarm01") {
        const r1 = norm(sub(S.wr, S.el));
        // palma "sin girar": la de reposo llevada por el brazo
        const libre = unidad(perp(ta(tv(R.palma).applyQuaternion(S.qBrazo)), r1), [0, -1, 0]);
        let des = libre;
        const ag = t.agarre || "libre";
        const upperDir = norm(sub(S.el, S.sh));
        const flexion = unidad(add(perp(esc(upperDir, -1), r1), esc(perp(R.brazo[1] && ta(tv(R.brazo[1]).applyQuaternion(S.qBrazo)), r1), 0.3)), libre);
        const medial = esc(side, k === "L" ? 1 : -1);
        if (ag === "supino") des = flexion;
        else if (ag === "prono") des = esc(flexion, -1);
        else if (ag === "neutro") des = unidad(perp(medial, r1), flexion);
        else if (Array.isArray(ag)) des = unidad(perp(add(add(esc(side, ag[0] * (k === "L" ? -1 : 1)), esc(up, ag[1])), esc(fwd, ag[2])), r1), libre);
        S.qAnt2 = alinear(R.antebrazo[0], R.antebrazo[1], r1, des);
        const medio = unidad(add(libre, des), unidad(perp(add(libre, esc(des, 1.01)), r1), libre));
        S.qAnt1 = alinear(R.antebrazo[0], R.antebrazo[1], r1, medio);
        return S.qAnt1.clone().multiply(this.rq[i]);
      }
      return S.qAnt2.clone().multiply(this.rq[i]);
    }
    if (parte === "wrist") {
      if (!t.mano) return null;
      const d = norm(t.mano.dir), pa = unidad(perp(t.mano.palma, d), [0, -1, 0]);
      return alinear(R.mano[0], R.mano[1], d, pa).multiply(this.rq[i]);
    }
    if (parte === "upperleg01") {
      const hip = wpI;
      const pole = t.pk || fwd;
      const [kn, an] = ik3(hip, t.an, med.muslo, med.pierna, pole);
      S.hip = hip; S.kn = kn; S.an = an; S.pk = pole;
      const r1 = norm(sub(kn, hip));
      S.qMuslo = alinear(R.muslo[0], R.muslo[1], r1, unidad(perp(pole, r1), fwd));
      return S.qMuslo.clone().multiply(this.rq[i]);
    }
    if (parte === "lowerleg01") {
      const r1 = norm(sub(S.an, S.kn));
      S.qPierna = alinear(R.pierna[0], R.pierna[1], r1, unidad(add(perp(S.pk, r1), esc(perp(sub(S.kn, S.hip), r1), -0.0)), fwd));
      return S.qPierna.clone().multiply(this.rq[i]);
    }
    if (parte === "foot") {
      const toe = t.toe || add(S.an, esc(fwd, med.pie));
      const r1 = norm(sub(toe, S.an));
      const q1 = unidad(add(perp(sub(S.kn, S.an), r1), esc(perp(S.pk, r1), 0.3)), up);
      return alinear(R.pie[0], R.pie[1], r1, q1).multiply(this.rq[i]);
    }
    if (parte.startsWith("finger")) {
      const cierre = t.cierre ?? (t.agarre && t.agarre !== "libre" ? 1 : 0.25);
      if (!cierre) return null;
      const dedo = parte.slice(0, 7), j = +parte.slice(8);
      let ang = dedo === "finger1" ? [0.15, 0.35, 0.4][j - 1] : [0.95, 1.25, 0.75][j - 1];
      ang *= cierre * (this.cierre[i] || 1);
      const p = this.par[i];
      const local = this.lq[i].clone().multiply(new Q().setFromAxisAngle(new V3(1, 0, 0), ang));
      return this.wq[p].clone().multiply(local);
    }
    return null;
  }
}
