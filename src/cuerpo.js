/* Cuerpo humano 3D que se mueve con las posturas de movimientos.js (lo fabrica dev/cuerpo).
 * Malla y esqueleto: MakeHuman (CC0). Músculos: BodyParts3D, © The Database Center for Life Science (CC BY 4.0).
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

// ---------------------------------------------------------------- lo que se descarga
// La malla lleva cada vértice con su sitio en la textura de medio cuerpo (el otro lado es su reflejo).
// musculos: qué pieza muscular hay en cada punto (valor / 4). relieve: normales con el volumen y las fibras. sombra: surcos.
export const FICHEROS = { info: "cuerpo-5.json", malla: "cuerpo-5.bin", musculos: "musculos-5.png", relieve: "relieve-5.webp", sombra: "sombra-5.webp" };
const imagen = (url) => new Promise((ok, mal) => {
  const i = new Image();
  i.onload = () => ok(i); i.onerror = () => mal(new Error(url)); i.src = url;
});
export async function cargar(base = "modelos/") {
  const bajar = (f, tipo) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(f); return r[tipo](); });
  const [info, bin, musculos, relieve, sombra] = await Promise.all([
    bajar(FICHEROS.info, "json"), bajar(FICHEROS.malla, "arrayBuffer"),
    imagen(base + FICHEROS.musculos), imagen(base + FICHEROS.relieve), imagen(base + FICHEROS.sombra),
  ]);
  const P = info.partes;
  const qpos = new Int16Array(bin, P.pos[0], P.pos[1]);
  const pos = new Float32Array(qpos.length);
  for (let i = 0; i < qpos.length; i++) pos[i] = qpos[i] * info.q;
  const quv = new Uint16Array(bin, P.uv[0], P.uv[1]);
  const uv = new Float32Array(quv.length);
  for (let i = 0; i < quv.length; i++) uv[i] = quv[i] === 65535 ? -1 : quv[i] / 65534;   // -1: cabeza, manos y pies (sin textura)
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(bin, P.nor[0], P.nor[1]), 3, true));
  g.setAttribute("uvm", new THREE.BufferAttribute(uv, 2));
  g.setAttribute("vientre", new THREE.Uint8BufferAttribute(new Uint8Array(bin, P.vientre[0], P.vientre[1]), 2));   // pieza y 0..255 (borde..centro)
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, P.idx[0], P.idx[1]), 1));
  g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(new Uint8Array(bin, P.skinIndex[0], P.skinIndex[1]), 4));
  g.setAttribute("skinWeight", new THREE.Uint8BufferAttribute(new Uint8Array(bin, P.skinWeight[0], P.skinWeight[1]), 4, true));
  return { info, geo: g, musculos, relieve, sombra };
}

function textura(img, fina, renderer) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.NoColorSpace; t.flipY = false;
  t.generateMipmaps = fina;
  t.minFilter = fina ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
  t.magFilter = fina ? THREE.LinearFilter : THREE.NearestFilter;
  if (fina) t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  return t;
}

const MAX_PIEZAS = 64;
const ATAJOS = { "recto-abdominal": ["abdomen-1", "abdomen-2", "abdomen-3", "abdomen-4"] };
// Pinta, una sola vez por cambio, qué músculos están encendidos en una textura con bordes suaves.
class Encendido {
  constructor(renderer, etiquetas) {
    this.r = renderer;
    const w = etiquetas.image.width, h = etiquetas.image.height;
    this.rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.piezas = Array.from({ length: MAX_PIEZAS }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
      uniforms: { et: { value: etiquetas }, pz: { value: this.piezas } },
      vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `uniform sampler2D et; uniform vec4 pz[${MAX_PIEZAS}];
        void main() {
          ivec2 c = ivec2(gl_FragCoord.xy), m = textureSize(et, 0) - 1; vec4 s = vec4(0.0);
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            int k = int(texelFetch(et, clamp(c + ivec2(x, y), ivec2(0), m), 0).r * 255.0 / 4.0 + 0.5);
            s += pz[clamp(k, 0, ${MAX_PIEZAS - 1})] * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0);
          }
          gl_FragColor = s / 16.0;
        }`,
    });
    this.esc = new THREE.Scene();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); m.frustumCulled = false; this.esc.add(m);
    this.cam = new THREE.Camera();
  }
  pintar() {
    const antes = this.r.getRenderTarget();
    this.r.setRenderTarget(this.rt); this.r.render(this.esc, this.cam); this.r.setRenderTarget(antes);
  }
  soltar() { this.rt.dispose(); this.mat.dispose(); }
}

// Cuerpo blanco tipo escultura, con el relieve real de cada músculo; los que trabajan se encienden en neón.
export function materialCuerpo(datos, renderer, opciones = {}) {
  const m = new THREE.MeshStandardMaterial({ color: opciones.color ?? 0xdcdce3, roughness: 0.46, metalness: 0.0 });
  const etiquetas = textura(datos.musculos, false, renderer);
  const enc = new Encendido(renderer, etiquetas);
  const u = {
    relieve: { value: textura(datos.relieve, true, renderer) },
    sombra: { value: textura(datos.sombra, true, renderer) },
    encendido: { value: enc.rt.texture },
    colP: { value: new THREE.Color(opciones.colP ?? 0xff2e88) },
    colS: { value: new THREE.Color(opciones.colS ?? 0x9b5cff) },
    brillo: { value: 1 },
    mapa: { value: 0 },
    hincha: { value: new Float32Array(MAX_PIEZAS) },
  };
  m.userData.u = u; m.userData.enc = enc;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec2 uvm; attribute vec2 vientre; uniform float hincha[${MAX_PIEZAS}]; varying vec2 vUvm; varying float vLado; varying mat3 vGiro;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed += normal * hincha[int(vientre.x + 0.5)] * vientre.y / 255.0;`)
      .replace("#include <skinnormal_vertex>", `#include <skinnormal_vertex>
        vUvm = uvm; vLado = position.x; vGiro = mat3(bindMatrixInverse) * mat3(skinMatrix) * mat3(bindMatrix);`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform mat3 normalMatrix; uniform sampler2D relieve; uniform sampler2D sombra; uniform sampler2D encendido;
        uniform vec3 colP; uniform vec3 colS; uniform float brillo; uniform float mapa;
        varying vec2 vUvm; varying float vLado; varying mat3 vGiro;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        bool conTex = vUvm.x > -0.001;
        vec4 en = conTex ? texture2D(encendido, vUvm) : vec4(0.0);
        float so = conTex ? min(texture2D(sombra, vUvm).r * 255.0 / 220.0, 1.12) : 1.0;
        float iP = en.r * (1.0 - mapa), iS = en.g * (1.0 - mapa), iM = en.a * mapa;
        vec3 cM = en.rgb / max(en.a, 0.001);
        diffuseColor.rgb = mix(diffuseColor.rgb, colP * 0.62, iP * 0.96);
        diffuseColor.rgb = mix(diffuseColor.rgb, colS * 0.72, iS * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.13, 0.15), mapa);
        diffuseColor.rgb = mix(diffuseColor.rgb, cM, iM);
        diffuseColor.rgb *= so * mix(1.0, so, 0.6);`)
      .replace("#include <normal_fragment_maps>", `
        if (conTex) {
          vec3 nr = texture2D(relieve, vUvm).xyz * 2.0 - 1.0;
          if (vLado < 0.0) nr.x = -nr.x;
          normal = normalize(normalMatrix * (vGiro * nr));
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += (colP * iP * 0.42 + colS * iS * 0.10 + cM * iM * 0.42) * brillo * so * so;`)
      .replace("#include <opaque_fragment>", `
        float vivo = max(max(iP, iS), iM), filo = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.30, 0.55, 0.15))) * vec3(0.985, 0.99, 1.02), outgoingLight, max(vivo, filo * 0.85));
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "cuerpo-anatomia";
  return m;
}

const G2R = Math.PI / 180;
const LADOS = { L: ".R", R: ".L" };   // en las posturas "L" es el lado -X; en MakeHuman ".L" está en +X
const DEDOS = ["finger2", "finger3", "finger4", "finger5"];

export class Cuerpo {
  constructor({ info, geo }, material) {
    this.fuerza = new Float32Array(MAX_PIEZAS);
    this.piezas = info.piezas;   // [nombre de la pieza, grupo muscular de la app]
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

  // mus = { p: [principales], s: [secundarios] }: grupos ("hombros") o piezas sueltas ("hombro-delante")
  setMusculos(mus, colores) {
    // una pieza suelta manda sobre su grupo; "recto-abdominal" es un atajo de varias
    const lee = (l) => new Set((l || []).flatMap((x) => ATAJOS[x] || [x]));
    const p = lee(mus && mus.p), s = lee(mus && mus.s);
    const { u, enc } = this.material.userData;
    this.piezas.forEach(([pieza, grupo], i) => {
      const fuerza = p.has(pieza) ? 1 : s.has(pieza) ? 0.5 : p.has(grupo) ? 1 : s.has(grupo) ? 0.5 : 0;
      enc.piezas[i].set(fuerza === 1 ? 1 : 0, fuerza === 0.5 ? 1 : 0, 0, 0);
      this.fuerza[i] = fuerza;
    });
    enc.pintar();
    u.mapa.value = 0;
    if (colores) {
      if (colores.p) u.colP.value.set(colores.p);
      if (colores.s) u.colS.value.set(colores.s);
    }
  }

  // contracción de 0 a 1: los músculos que trabajan se hinchan un poco y brillan más
  contraer(c) {
    const { u } = this.material.userData;
    for (let i = 0; i < this.piezas.length; i++) u.hincha.value[i] = this.fuerza[i] * c * 0.85;
    u.brillo.value = 0.55 + 0.75 * c;
  }

  // mapa de colores por músculo (rangos): { cuadriceps: "#ffcc33", ... }
  setMapa(colores) {
    const { u, enc } = this.material.userData, c = new THREE.Color();
    this.piezas.forEach(([, grupo], i) => {
      if (grupo && colores[grupo]) { c.set(colores[grupo]); enc.piezas[i].set(c.r, c.g, c.b, 1); } else enc.piezas[i].set(0, 0, 0, 0);
    });
    this.fuerza.fill(0); this.contraer(0.6);
    enc.pintar();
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
    // espalda que se encoge o se arquea: el giro se reparte entre las vértebras y lo de arriba (hombros, cabeza) lo sigue
    const curva = (T.curva || 0) * G2R;
    const doblar = (fr) => new Q().setFromAxisAngle(tv(side), curva * fr).multiply(Dt);
    if (curva) [0.1, 0.32, 0.58, 0.82, 1].forEach((fr, k) => { const i = this.idx["spine0" + (5 - k)]; fija(i, doblar(fr).multiply(this.rq[i])); });
    // cintura escapular: al levantar el brazo, un tercio del giro lo pone el hombro entero (clavícula + escápula);
    // al llevarlo delante o detrás, la clavícula también avanza o retrocede
    const cintura = (s, i) => {
      const k = s === ".L" ? "R" : "L", t = T[k], sg = k === "R" ? 1 : -1, R = this.reposo[k];
      const p = this.par[i], Dp = curva ? doblar(1) : Dt, gira = (v) => ta(tv(v).applyQuaternion(Dp));
      const arr = gira([0, 1, 0]), del = gira([0, 0, 1]);
      if (curva && t.conTronco) {   // la mano se mueve con el pecho
        const quieto = tv(sub(ta(this.rp[p]), med.pelvis)).applyQuaternion(Dt).add(tv(T.pelvis));
        const vuelta = Dp.clone().multiply(Dt.clone().invert()), v = (x) => ta(tv(x).applyQuaternion(vuelta));
        t.wr = add(ta(wp[p]), v(sub(t.wr, ta(quieto)))); if (t.pe) t.pe = v(t.pe); if (t.mano) t.mano = { dir: v(t.mano.dir), palma: v(t.mano.palma) };
      }
      const hombro0 = add(ta(wp[i]), gira(sub(R.sh, ta(this.rp[i]))));
      const [codo0] = ik3(hombro0, t.wr, med.brazo, med.antebrazo, t.pe || esc(del, -1));
      const dir = norm(sub(codo0, hombro0));
      const elev = Math.acos(Math.max(-1, Math.min(1, -dot(dir, arr)))) * 180 / Math.PI;
      const alza = Math.max(0, elev - 48) * 0.36 * (T.clavicula ?? 24) / 24 * G2R;
      const avance = Math.max(-16, Math.min(20, dot(dir, del) * 20)) * G2R;
      const giro = (fr, fa) => new Q().setFromAxisAngle(tv(del), sg * alza * fr).multiply(new Q().setFromAxisAngle(tv(arr), -sg * avance * fa));
      const hi = this.idx["shoulder01" + s];
      fija(i, giro(0.55, 0.8).multiply(Dp).multiply(this.rq[i]));
      fija(hi, giro(1, 1).multiply(Dp).multiply(this.rq[hi]));
    };
    // recorrer el esqueleto (padres antes que hijos)
    for (let i = 0; i < this.n; i++) {
      const p = this.par[i];
      if (p < 0) { wp[i] = rootPos.clone(); }
      else wp[i] = this.lp[i].clone().applyQuaternion(wq[p]).add(wp[p]);
      const nombre = this.bones[i].name;
      if (nombre.startsWith("clavicle")) cintura(nombre.slice(-2), i);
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
    out.chest = mix(P("upperarm01.L"), P("upperarm01.R"), 0.5);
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
    const m = /^(upperarm01|upperarm02|lowerarm01|lowerarm02|wrist|upperleg01|lowerleg01|foot|toe[1-5]-1|finger[1-5]-[123])(\.[LR])$/.exec(nombre);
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
      // el hombro solo "bascula"; el giro del húmero sobre sí mismo se reparte a lo largo del brazo (si no, la axila se retuerce)
      const p = this.par[i], dp = this.wq[p].clone().multiply(this.rq[p].clone().invert());
      const d0 = tv(R.brazo[0]).applyQuaternion(dp);
      S.bascula = new Q().setFromUnitVectors(d0, tv(r1)).multiply(dp);
      S.giro = S.qBrazo.clone().multiply(S.bascula.clone().invert());
      if (S.giro.w < 0) S.giro.set(-S.giro.x, -S.giro.y, -S.giro.z, -S.giro.w);
      return new Q().slerp(S.giro, 0.3).multiply(S.bascula).multiply(this.rq[i]);
    }
    if (parte === "upperarm02") return new Q().slerp(S.giro, 0.85).multiply(S.bascula).multiply(this.rq[i]);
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
    if (parte === "lowerleg01") {   // la rodilla es una bisagra: la pierna gira desde el muslo sin retorcerse
      const r1 = norm(sub(S.an, S.kn));
      S.qPierna = new Q().setFromUnitVectors(tv(R.pierna[0]).applyQuaternion(S.qMuslo), tv(r1)).multiply(S.qMuslo);
      return S.qPierna.clone().multiply(this.rq[i]);
    }
    if (parte === "foot") {
      const toe = t.toe || add(S.an, esc(fwd, med.pie));
      const r1 = norm(sub(toe, S.an)), Y = [0, 1, 0];
      // apoyado: la suela, plana en el suelo. En el aire: gira lo justo desde la pierna
      if (Math.abs(r1[1] - R.pie[0][1]) < 0.02) return alinear(R.pie[0], unidad(perp(Y, R.pie[0]), Y), r1, unidad(perp(Y, r1), Y)).multiply(this.rq[i]);
      return new Q().setFromUnitVectors(tv(R.pie[0]).applyQuaternion(S.qPierna), tv(r1)).multiply(S.qPierna).multiply(this.rq[i]);
    }
    if (parte.startsWith("toe")) {   // de puntillas: los dedos se doblan y siguen planos en el suelo
      if (!t.puntera) return null;
      const fi = this.idx["foot" + s], qf = this.wq[fi].clone().multiply(this.rq[fi].clone().invert());
      const f = new V3(0, 0, 1).applyQuaternion(qf), d = new V3(0, 1, 0).applyQuaternion(qf);
      return alinear([0, 0, 1], [0, 1, 0], norm([f.x + d.x * 0.6, 0, f.z + d.z * 0.6]), [0, 1, 0]).multiply(this.rq[i]);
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
