/* Visor 3D de AnotacionesGYM v4: cuerpo humano real (MakeHuman, CC0) + máquinas + animación.
 * Uso:
 *   const v = await Visor3D.crear(canvas, { neon: "#ff2e88" });
 *   v.mostrar("curl-biceps"); v.play();   // o v.pose(0.5) para un fotograma fijo
 *   v.destruir();
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EJERCICIOS3D, resolver, fase } from "./movimientos.js";
import { add, sub, dot, cross, len, norm, mix } from "./mates.js";
import { cargar, materialCuerpo, Cuerpo } from "./cuerpo.js";

const V = THREE.Vector3;
const tv = (a) => new V(a[0], a[1], a[2]);
const perp = (v, axis) => sub(v, [axis[0] * dot(v, axis), axis[1] * dot(v, axis), axis[2] * dot(v, axis)]);

// ---------------------------------------------------------------- materiales de las máquinas (negro, cromo y un toque de neón)
function materiales(neon) {
  const std = (c, r, m, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra });
  return {
    marco: std(0x222226, 0.4, 0.8),
    marco2: std(0x2c2c32, 0.5, 0.65),
    cojin: std(0x0d0d0e, 0.8, 0.0),
    cromo: std(0xe4e4ea, 0.14, 1),
    disco: std(0x101012, 0.62, 0.15),
    agarre: std(0x0c0c0d, 0.88, 0),
    suelo: std(0x0b0b0c, 0.95, 0),
    cable: std(0x111113, 0.4, 0.4),
    neon: new THREE.MeshBasicMaterial({ color: new THREE.Color(neon) }),
  };
}

// ---------------------------------------------------------------- máquinas
function orientar(obj, x, y, z) { obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(tv(x), tv(y), tv(z))); }
class Equipo {
  constructor(m) { this.m = m; this.g = new THREE.Group(); this.cache = new Map(); this.usados = new Set(); }
  vaciar() {
    for (const o of this.cache.values()) { o.traverse((c) => { if (c.isMesh && !c.userData.compartida) c.geometry.dispose(); }); this.g.remove(o); }
    this.cache.clear();
  }
  empezar() { this.usados.clear(); }
  terminar() { for (const [k, o] of this.cache) o.visible = this.usados.has(k); }
  _obj(key, crear, firma) {
    let o = this.cache.get(key);
    if (o && firma !== undefined && o.userData.firma !== firma) { o.traverse((c) => { if (c.isMesh) c.geometry.dispose(); }); this.g.remove(o); o = null; }
    if (!o) {
      o = crear(); o.userData.firma = firma;
      o.traverse((c) => { if (c.isMesh) { c.castShadow = c.material !== this.m.neon; c.receiveShadow = true; } });
      this.cache.set(key, o); this.g.add(o);
    }
    this.usados.add(key);
    return o;
  }
  _mesh(geo, mat) { return new THREE.Mesh(geo, this.m[mat] || this.m.marco); }
  tubo(key, a, b, r, mat = "marco") {
    const o = this._obj(key, () => this._mesh(new THREE.CylinderGeometry(r, r, 1, 18), mat), r + mat);
    const d = sub(b, a), l = len(d);
    o.position.set(...mix(a, b, 0.5));
    o.quaternion.setFromUnitVectors(new V(0, 1, 0), tv(norm(d)));
    o.scale.set(1, Math.max(l, 0.01), 1);
  }
  cable(key, a, b) { this.tubo(key, a, b, 0.4, "cable"); }
  caja(key, a, b, grosor, ancho, mat = "cojin", ref = [1, 0, 0]) {
    const d = sub(b, a), l = Math.max(len(d), 0.5);
    const firma = [Math.round(l), grosor, ancho, mat].join();
    const o = this._obj(key, () => this._mesh(new RoundedBoxGeometry(ancho, l, grosor, 3, Math.min(grosor, ancho) * 0.32), mat), firma);
    const y = norm(d);
    let x = perp(ref, y); x = len(x) < 0.05 ? perp([0, 0, 1], y) : x; x = norm(x);
    orientar(o, x, y, cross(x, y));
    o.position.set(...mix(a, b, 0.5));
  }
  cajaEjes(key, c, tam, ejes, mat = "cojin") {
    const firma = tam.map(Math.round).join() + mat;
    const o = this._obj(key, () => this._mesh(new RoundedBoxGeometry(tam[0], tam[1], tam[2], 3, Math.min(...tam) * 0.3), mat), firma);
    o.position.set(...c);
    if (ejes) { const x = norm(ejes[0]), y = norm(perp(ejes[1], x)); orientar(o, x, y, cross(x, y)); } else o.quaternion.identity();
  }
  disco(key, c, eje, r, g, mat = "disco") {
    const o = this._obj(key, () => {
      const pts = [[2.2, -g / 2], [r * 0.9, -g / 2], [r, -g * 0.3], [r, g * 0.3], [r * 0.9, g / 2], [2.2, g / 2], [2.2, -g / 2]].map(([x, y]) => new THREE.Vector2(x, y));
      const grupo = new THREE.Group();
      grupo.add(this._mesh(new THREE.LatheGeometry(pts, 48), mat));
      grupo.add(this._mesh(new THREE.CylinderGeometry(3.2, 3.2, g * 1.15, 24), "cromo"));
      // anillo de neón en el canto del disco
      const aro = this._mesh(new THREE.TorusGeometry(r * 0.985, Math.max(0.28, r * 0.016), 6, 64), "neon");
      aro.rotation.x = Math.PI / 2; grupo.add(aro);
      return grupo;
    }, [r, g, mat].join());
    o.position.set(...c);
    o.quaternion.setFromUnitVectors(new V(0, 1, 0), tv(norm(eje)));
  }
  cilindroX(key, c, r, largo, mat = "cojin") {
    const o = this._obj(key, () => {
      const me = this._mesh(new THREE.CapsuleGeometry(r, Math.max(largo - 2 * r, 0.5), 8, 24), mat);
      me.rotation.z = Math.PI / 2;
      const g = new THREE.Group(); g.add(me); return g;
    }, [r, largo, mat].join());
    o.position.set(...c);
  }
  pila(key, base0, ancho, fondo, alto, n, sube) {
    const o = this._obj(key, () => {
      const g = new THREE.Group();
      const placaH = 3.6, hueco = 0.7;
      const geoPlaca = new RoundedBoxGeometry(ancho, placaH, fondo, 2, 0.8);
      g.userData.placas = [];
      for (let i = 0; i < n; i++) {
        const p = this._mesh(geoPlaca, "disco");
        p.position.y = 2 + placaH / 2 + i * (placaH + hueco);
        p.userData.y0 = p.position.y;
        g.add(p); g.userData.placas.push(p);
      }
      const geoPoste = new THREE.CylinderGeometry(1.6, 1.6, alto, 14);
      for (const s of [-1, 1]) {
        const poste = this._mesh(geoPoste, "marco"); poste.position.set(s * (ancho / 2 + 2.6), alto / 2, 0); g.add(poste);
        const guia = this._mesh(new THREE.CylinderGeometry(0.55, 0.55, alto - 4, 10), "cromo"); guia.position.set(s * ancho * 0.3, alto / 2, 0); g.add(guia);
        const tira = this._mesh(new THREE.BoxGeometry(0.5, alto * 0.86, 0.5), "neon"); tira.position.set(s * (ancho / 2 + 2.6), alto / 2, fondo / 2 + 1.2); g.add(tira);
      }
      const techo = this._mesh(new RoundedBoxGeometry(ancho + 9, 3, fondo + 3, 2, 1), "marco"); techo.position.y = alto; g.add(techo);
      const pie = this._mesh(new RoundedBoxGeometry(ancho + 9, 2.4, fondo + 6, 2, 1), "marco"); pie.position.y = 1.2; g.add(pie);
      return g;
    }, [ancho, fondo, Math.round(alto), n].join());
    o.position.set(...base0);
    const placas = o.userData.placas, k = Math.min(3, placas.length);
    placas.forEach((p, i) => { p.position.y = p.userData.y0 + (i >= placas.length - k ? sube : 0); });
  }
}

// ---------------------------------------------------------------- escena
function texturaSuelo(neon) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d");
  const col = new THREE.Color(neon), rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  const g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, "rgba(255,255,255,0.07)"); g.addColorStop(0.6, "rgba(255,255,255,0.025)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  // anillos finos de neón
  for (const [r, a, w] of [[236, 0.55, 2.2], [214, 0.16, 1], [150, 0.08, 1]]) {
    x.strokeStyle = `rgba(${rgb},${a})`; x.lineWidth = w; x.beginPath(); x.arc(256, 256, r, 0, Math.PI * 2); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

let datosCuerpo = null;
export async function precargar(base) { datosCuerpo ||= cargar(base); return datosCuerpo; }

export async function crear(canvas, opciones = {}) {
  const datos = await precargar(opciones.base || "modelos/");
  const neon = opciones.neon || "#ff2e88";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opciones.captura });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opciones.dpr || 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  const cam = new THREE.PerspectiveCamera(28, 1, 5, 3000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x0a0a0c, 0.55));
  const sol = new THREE.DirectionalLight(0xffffff, 2.6);
  sol.position.set(70, 260, 170);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 50, far: 700 });
  sol.shadow.radius = 4; sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.5;
  scene.add(sol, sol.target);
  // luces de contorno: neón por un lado, blanca fría por el otro
  const contra = new THREE.DirectionalLight(new THREE.Color(neon), 2.6); contra.position.set(-190, 120, -150); scene.add(contra);
  const contra2 = new THREE.DirectionalLight(0xdfe8ff, 1.6); contra2.position.set(200, 90, -140); scene.add(contra2);

  const suelo = new THREE.Mesh(new THREE.CircleGeometry(300, 64), new THREE.ShadowMaterial({ opacity: 0.55 }));
  suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true;
  const halo = new THREE.Mesh(new THREE.CircleGeometry(130, 96), new THREE.MeshBasicMaterial({ map: texturaSuelo(neon), transparent: true, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = -0.15;
  if (opciones.halo === false) halo.visible = false;
  scene.add(halo, suelo);

  const mats = materiales(neon);
  const matCuerpo = materialCuerpo({ colP: neon, colS: new THREE.Color(neon).lerp(new THREE.Color(0xffffff), 0.55) });
  const cuerpo = new Cuerpo(datos, matCuerpo);
  const equipo = new Equipo(mats);
  scene.add(cuerpo.mesh, equipo.g);

  let ex = null, t = 0, az = 0, el = 0.2, dist = 400, distObj = 400, centro = new V(0, 70, 0), caja = new THREE.Box3();
  let jugando = false, raf = 0, t0 = 0, arrastrando = false, ultimoX = 0, ultimoY = 0, velAz = 0, ultJ = null;
  const W = () => canvas.clientWidth || canvas.width, Hh = () => canvas.clientHeight || canvas.height;

  function aplicar(tt) {
    const J0 = resolver(ex, tt);
    const T = { pelvis: J0.pelvis, up: J0.up, fwd: J0.fwd, clavicula: ex.clavicula, L: {}, R: {} };
    for (const k of ["L", "R"]) {
      const j = J0[k];
      T[k] = { wr: j.wr, pe: j.pe, an: j.an, pk: j.pk, toe: j.toe, agarre: j.agarre, cierre: j.cierre ?? ex.cierre };
      // mano plana (flexiones, plancha...): dedos hacia delante y palma al suelo
      if (ex.manoPlana) {
        const h = Math.hypot(J0.up[0], J0.up[2]) > 0.3 ? [J0.up[0], 0, J0.up[2]] : [J0.fwd[0], 0, J0.fwd[2]];
        T[k].mano = { dir: norm(add(norm(h), [0, -0.03, 0])), palma: [0, -1, 0] };
      }
    }
    const J = cuerpo.pose(T);
    J.t = tt;
    equipo.empezar();
    ex.equipo && ex.equipo(J, tt, equipo);
    equipo.terminar();
    ultJ = J;
    return J;
  }

  function medir() {
    caja.makeEmpty();
    const b = new THREE.Box3();
    for (const tt of [0, 0.5, 1]) {
      const J = aplicar(tt);
      const pts = [J.head, add(J.head, J.up, 9)];
      for (const k of ["L", "R"]) { const j = J[k]; pts.push(j.sh, j.el, j.wr, add(j.wr, j.dirMano, 17), j.hip, j.kn, j.an, add(j.toe, sub(j.toe, j.an), 0.35)); }
      for (const p of pts) caja.expandByPoint(tv(p));
      caja.expandByScalar(0); // nada
      equipo.g.updateMatrixWorld(true);
      b.setFromObject(equipo.g, true); if (!b.isEmpty()) caja.union(b);
    }
    caja.expandByVector(new V(9, 6, 9));
    caja.min.y = Math.max(caja.min.y, -2);
    caja.getCenter(centro);
  }
  function encuadre() {
    const w = W(), h = Hh(), asp = w / Math.max(h, 1);
    const fov = (cam.fov * Math.PI) / 180, tvv = Math.tan(fov / 2), thh = tvv * asp;
    const dir = new V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const f = dir.clone().negate();
    const der = new V().crossVectors(f, new V(0, 1, 0)).normalize();
    const arr = new V().crossVectors(der, f);
    let need = 0; const q = new V();
    for (let i = 0; i < 8; i++) {
      q.set(i & 1 ? caja.max.x : caja.min.x, i & 2 ? caja.max.y : caja.min.y, i & 4 ? caja.max.z : caja.min.z).sub(centro);
      const x = q.dot(der), y = q.dot(arr), z = q.dot(dir);
      need = Math.max(need, z + Math.abs(x) / thh, z + Math.abs(y) / tvv);
    }
    return need * (opciones.margen || 1.06);
  }
  function colocarCamara() {
    cam.aspect = W() / Math.max(Hh(), 1); cam.updateProjectionMatrix();
    const dir = new V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    cam.position.copy(centro).addScaledVector(dir, dist); cam.lookAt(centro);
  }
  let ultW = 0, ultH = 0;
  function redimensionar() {
    const w = W(), h = Hh();
    if (!w || !h || (w === ultW && h === ultH)) return;
    ultW = w; ultH = h; renderer.setSize(w, h, false);
  }
  function dibujar() { redimensionar(); colocarCamara(); renderer.render(scene, cam); }
  function bucle(now) {
    raf = requestAnimationFrame(bucle);
    if (!t0) t0 = now;
    if (!arrastrando && Math.abs(velAz) > 0.0001) { az += velAz; velAz *= 0.92; distObj = encuadre(); }
    dist += (distObj - dist) * 0.15;
    if (ex) { t = fase(ex, now - t0); aplicar(t); }
    dibujar();
  }
  function mostrar(id, mus) {
    ex = EJERCICIOS3D[id] || EJERCICIOS3D.neutro;
    equipo.vaciar();
    cuerpo.setMusculos(mus || ex.musculos);
    az = ((opciones.az ?? ex.camara) * Math.PI) / 180;
    el = opciones.el ?? ex.elev ?? (ex.modo === "3d" ? 0.14 : 0.18);
    medir();
    redimensionar();
    dist = distObj = encuadre();
    t0 = 0;
    aplicar(0);
    dibujar();
  }
  const abajo = (e) => { arrastrando = true; ultimoX = e.clientX; ultimoY = e.clientY; velAz = 0; canvas.setPointerCapture?.(e.pointerId); };
  const mover = (e) => {
    if (!arrastrando) return;
    const dx = e.clientX - ultimoX, dy = e.clientY - ultimoY;
    ultimoX = e.clientX; ultimoY = e.clientY;
    velAz = -dx * 0.012; az += velAz;
    el = Math.min(0.75, Math.max(-0.05, el + dy * 0.006));
    distObj = encuadre();
    if (!jugando) dibujar();
  };
  const arriba = () => { arrastrando = false; };
  if (opciones.interactivo !== false) {
    canvas.addEventListener("pointerdown", abajo);
    canvas.addEventListener("pointermove", mover);
    canvas.addEventListener("pointerup", arriba);
    canvas.addEventListener("pointercancel", arriba);
    canvas.style.touchAction = "pan-y";
  }
  return {
    mostrar,
    play() { if (jugando) return; jugando = true; t0 = 0; raf = requestAnimationFrame(bucle); },
    pause() { jugando = false; cancelAnimationFrame(raf); },
    get jugando() { return jugando; },
    pose(tt) { if (!ex) return; t = tt; aplicar(tt); dibujar(); },
    marcar(mus) { cuerpo.setMusculos(mus || (ex && ex.musculos)); if (!jugando && ex) dibujar(); },
    // mapa de rangos: cada músculo con su color; devuelve imágenes de frente y de espaldas
    mapa(colores, { halo: conHalo = false } = {}) {
      cuerpo.setMapa(colores);
      halo.visible = conHalo;
      if (!jugando && ex) dibujar();
    },
    foto(azGrados, elev = 0.05, tipo = "image/png") { az = (azGrados * Math.PI) / 180; el = elev; dist = distObj = encuadre(); dibujar(); return renderer.domElement.toDataURL(tipo); },
    girar(grados) { az += (grados * Math.PI) / 180; dist = distObj = encuadre(); dibujar(); },
    vista(azGrados, elev) { az = (azGrados * Math.PI) / 180; if (elev !== undefined) el = elev; dist = distObj = encuadre(); dibujar(); },
    reiniciarVista() { if (!ex) return; az = (ex.camara * Math.PI) / 180; el = ex.elev ?? (ex.modo === "3d" ? 0.14 : 0.18); dist = distObj = encuadre(); dibujar(); },
    get J() { return ultJ; },
    destruir() {
      jugando = false; cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", abajo); canvas.removeEventListener("pointermove", mover);
      canvas.removeEventListener("pointerup", arriba); canvas.removeEventListener("pointercancel", arriba);
      equipo.vaciar(); envRT.dispose(); renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) {}
    },
    get ejercicio() { return ex; },
    renderer, scene, cam, cuerpo,
  };
}

export const ids = Object.keys(EJERCICIOS3D);
export const musculosDe = (id) => (EJERCICIOS3D[id] ? EJERCICIOS3D[id].musculos : null);
export function soportado() {
  try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; }
}
