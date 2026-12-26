/* Visor 3D de AnotacionesGYM: cuerpo humano con sus músculos + máquinas + animación.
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
    disco: std(0x101012, 0.78, 0.05),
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
      grupo.add(this._mesh(new THREE.CylinderGeometry(3.2, 3.2, g * 1.15, 24), "marco2"));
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

// si se piden los músculos de siempre del ejercicio, se pinta la versión afinada por piezas
const igual = (a = [], b = []) => a.length === b.length && a.every((x) => b.includes(x));
function afinar(ex, mus) {
  if (mus && !(igual(mus.p, ex.musculos.p) && igual(mus.s, ex.musculos.s))) return mus;
  return ex.piezas || ex.musculos;
}

let datosCuerpo = null;
export async function precargar(base) { datosCuerpo ||= cargar(base); return datosCuerpo; }

export async function crear(canvas, opciones = {}) {
  const datos = await precargar(opciones.base || "modelos/");
  const neon = opciones.neon || "#ff2e88";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opciones.captura });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opciones.dpr || 2));
  renderer.toneMapping = THREE.NeutralToneMapping;   // respeta el color del neón (no lo lava a blanco)
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.16;
  pmrem.dispose();

  const cam = new THREE.PerspectiveCamera(28, 1, 5, 3000);
  // luces de estudio: giran con la cámara para que el relieve se marque igual por delante que por detrás
  const luces = new THREE.Group(); scene.add(luces);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x08080a, 0.28));
  const sol = new THREE.DirectionalLight(0xffffff, 2.25);
  sol.position.set(165, 250, 120);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 50, far: 700 });
  sol.shadow.radius = 4; sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.5;
  const relleno = new THREE.DirectionalLight(0xeef0ff, 0.42); relleno.position.set(-150, 60, 190);
  // contornos: neón por un lado, blanco frío por el otro
  const contra = new THREE.DirectionalLight(new THREE.Color(neon), 3.0); contra.position.set(-190, 110, -140);
  const contra2 = new THREE.DirectionalLight(0xdfe8ff, 1.9); contra2.position.set(190, 80, -170);
  luces.add(sol, sol.target, relleno, contra, contra2);

  const suelo = new THREE.Mesh(new THREE.CircleGeometry(300, 64), new THREE.ShadowMaterial({ opacity: 0.55 }));
  suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true;
  const halo = new THREE.Mesh(new THREE.CircleGeometry(130, 96), new THREE.MeshBasicMaterial({ map: texturaSuelo(neon), transparent: true, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = -0.15;
  if (opciones.halo === false) halo.visible = false;
  scene.add(halo, suelo);

  const mats = materiales(neon);
  const matCuerpo = materialCuerpo(datos, renderer, { colP: neon, colS: new THREE.Color(neon).lerp(new THREE.Color(0xffffff), 0.55) });
  const cuerpo = new Cuerpo(datos, matCuerpo);
  const equipo = new Equipo(mats);
  scene.add(cuerpo.mesh, equipo.g);

  let ex = null, t = 0, az = 0, el = 0.2, dist = 400, distObj = 400, puntos = [];
  const mira = new V(0, 70, 0), miraObj = new V(0, 70, 0), centro = new V(0, 70, 0);
  let jugando = false, raf = 0, t0 = 0, arrastrando = false, ultimoX = 0, ultimoY = 0, velAz = 0, ultJ = null;
  const W = () => canvas.clientWidth || canvas.width, Hh = () => canvas.clientHeight || canvas.height;

  function aplicar(tt) {
    const J0 = resolver(ex, tt);
    const T = { pelvis: J0.pelvis, up: J0.up, fwd: J0.fwd, clavicula: ex.clavicula, curva: J0.curva, L: {}, R: {} };
    for (const k of ["L", "R"]) {
      const j = J0[k];
      T[k] = { wr: j.wr, pe: j.pe, an: j.an, pk: j.pk, toe: j.toe, agarre: j.agarre, cierre: j.cierre ?? ex.cierre, puntera: j.puntera, conTronco: j.conTronco };
      // mano plana (flexiones, plancha...): dedos hacia delante y palma al suelo
      if (ex.manoPlana) {
        const h = Math.hypot(J0.up[0], J0.up[2]) > 0.3 ? [J0.up[0], 0, J0.up[2]] : [J0.fwd[0], 0, J0.fwd[2]];
        T[k].mano = { dir: norm(add(norm(h), [0, ex.manoSube ?? -0.03, 0])), palma: [0, -1, 0] };
      }
      // manos detrás de las orejas, codos abiertos
      if (ex.manoCabeza) {
        const s = k === "L" ? -1 : 1, d = J0.side.map((x) => -x * s);
        T[k].mano = { dir: norm(add(add(J0.up.map((x) => x * 0.8), d, 0.2), J0.fwd, -0.5)), palma: norm(add(d, J0.fwd, 0.25)) };
      }
      // brazos cruzados: cada mano sobre el hombro contrario, con la palma en el pecho
      if (ex.manoPecho) {
        const s = k === "L" ? 1 : -1, f = J0.fwd;
        T[k].mano = { dir: norm(add(add(J0.side.map((x) => x * s), J0.up, 0.75), f, -0.12)), palma: f.map((x) => -x) };
      }
    }
    const J = cuerpo.pose(T);
    cuerpo.contraer(ex.exc ? 1 - tt : tt);
    J.t = tt;
    equipo.empezar();
    ex.equipo && ex.equipo(J, tt, equipo);
    equipo.terminar();
    ultJ = J;
    return J;
  }

  // puntos que tienen que caber en la foto: el cuerpo entero (con su grosor) y las máquinas, que pueden asomar un poco menos
  function medir() {
    puntos = [];
    const caja = new THREE.Box3(), c = new THREE.Box3(), q = new V();
    const pon = (p, r) => { const w = tv(p); w.r = r; puntos.push(w); caja.expandByPoint(w); };
    const maquinas = [];
    for (const tt of [0, 0.5, 1]) {
      const J = aplicar(tt);
      pon(add(J.head, J.up, 3), 9); pon(J.pelvis, 12); pon(J.chest, 12);
      for (const k of ["L", "R"]) { const j = J[k]; pon(j.sh, 9); pon(j.el, 5); pon(add(j.wr, j.dirMano, 8), 7); pon(j.kn, 7); pon(j.an, 5); pon(add(j.toe, sub(j.toe, j.an), 0.3), 4); }
      equipo.g.updateMatrixWorld(true);
      for (const o of equipo.g.children) {
        if (!o.visible) continue;
        c.setFromObject(o, true);
        if (!c.isEmpty()) for (let i = 0; i < 8; i++) maquinas.push(new V(i & 1 ? c.max.x : c.min.x, i & 2 ? c.max.y : c.min.y, i & 4 ? c.max.z : c.min.z));
      }
    }
    caja.getCenter(centro);
    for (const m of maquinas) { q.copy(m).lerp(centro, 0.14); if (q.y < 0) q.y = 0; const w = q.clone(); w.r = 0; puntos.push(w); }
  }
  // distancia y punto de mira para que todo quepa lo más grande posible desde el ángulo actual
  function encuadre() {
    const w = W(), h = Hh(), tvv = Math.tan((cam.fov * Math.PI) / 360), thh = tvv * w / Math.max(h, 1), m = opciones.margen || 1.05;
    const dir = new V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const der = new V(Math.cos(az), 0, -Math.sin(az)), arr = new V().crossVectors(dir, der);
    const P = puntos.map((p) => { const d = p.clone().sub(centro); return [d.dot(der), d.dot(arr), d.dot(dir), p.r]; });
    let sx = 0, sy = 0, D = 300;
    for (let v = 0; v < 6; v++) {
      D = 0;
      for (const [x, y, z, r] of P) D = Math.max(D, z + (Math.abs(x - sx) + r) * m / thh, z + (Math.abs(y - sy) + r) * m / tvv);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y, z, r] of P) { const k = 1 / (D - z); x0 = Math.min(x0, (x - sx - r) * k); x1 = Math.max(x1, (x - sx + r) * k); y0 = Math.min(y0, (y - sy - r) * k); y1 = Math.max(y1, (y - sy + r) * k); }
      sx += (x0 + x1) / 2 * D; sy += (y0 + y1) / 2 * D;
    }
    miraObj.copy(centro).addScaledVector(der, sx).addScaledVector(arr, sy);
    return D;
  }
  function colocarCamara() {
    cam.aspect = W() / Math.max(Hh(), 1); cam.updateProjectionMatrix();
    const dir = new V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    cam.position.copy(mira).addScaledVector(dir, dist); cam.lookAt(mira);
    luces.rotation.y = az;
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
    dist += (distObj - dist) * 0.15; mira.lerp(miraObj, 0.15);
    if (ex) { t = fase(ex, now - t0); aplicar(t); }
    dibujar();
  }
  function mostrar(id, mus) {
    ex = EJERCICIOS3D[id] || EJERCICIOS3D.neutro;
    equipo.vaciar();
    cuerpo.setMusculos(afinar(ex, mus));
    suelo.position.y = ex.suelo ?? 1.95; halo.position.y = suelo.position.y - 0.15;   // la planta del pie queda a 1,95
    az = ((opciones.az ?? ex.camara) * Math.PI) / 180;
    el = opciones.el ?? ex.elev ?? (ex.modo === "3d" ? 0.14 : 0.18);
    medir();
    redimensionar();
    dist = distObj = encuadre(); mira.copy(miraObj);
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
    if (!jugando) { dist = distObj; mira.copy(miraObj); dibujar(); }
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
    marcar(mus) { cuerpo.setMusculos(ex ? afinar(ex, mus) : mus); if (!jugando && ex) dibujar(); },
    // mapa de rangos: cada músculo con su color; devuelve imágenes de frente y de espaldas
    mapa(colores, { halo: conHalo = false } = {}) {
      cuerpo.setMapa(colores);
      halo.visible = suelo.visible = conHalo;
      if (!jugando && ex) dibujar();
    },
    foto(azGrados, elev = 0.05, tipo = "image/png") { az = (azGrados * Math.PI) / 180; el = elev; dist = distObj = encuadre(); mira.copy(miraObj); dibujar(); return renderer.domElement.toDataURL(tipo); },
    // varias fotos a la misma escala (para que delante y detrás midan lo mismo)
    fotos(grados, elev = 0.05, tipo = "image/png") {
      el = elev;
      const vistas = grados.map((g) => { az = (g * Math.PI) / 180; const d = encuadre(); return { az, d, m: miraObj.clone() }; });
      const d = Math.max(...vistas.map((v) => v.d)), y = vistas.reduce((n, v) => n + v.m.y, 0) / vistas.length;
      return vistas.map((v) => { az = v.az; dist = distObj = d; v.m.y = y; mira.copy(miraObj.copy(v.m)); dibujar(); return renderer.domElement.toDataURL(tipo); });
    },
    girar(grados) { az += (grados * Math.PI) / 180; dist = distObj = encuadre(); mira.copy(miraObj); dibujar(); },
    vista(azGrados, elev) { az = (azGrados * Math.PI) / 180; if (elev !== undefined) el = elev; dist = distObj = encuadre(); mira.copy(miraObj); dibujar(); },
    reiniciarVista() { if (!ex) return; az = (ex.camara * Math.PI) / 180; el = ex.elev ?? (ex.modo === "3d" ? 0.14 : 0.18); dist = distObj = encuadre(); mira.copy(miraObj); dibujar(); },
    get J() { return ultJ; },
    destruir() {
      jugando = false; cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", abajo); canvas.removeEventListener("pointermove", mover);
      canvas.removeEventListener("pointerup", arriba); canvas.removeEventListener("pointercancel", arriba);
      equipo.vaciar(); envRT.dispose(); matCuerpo.userData.enc.soltar(); renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) {}
    },
    get ejercicio() { return ex; },
    renderer, scene, cam, cuerpo,
  };
}

export const ids = Object.keys(EJERCICIOS3D);
export const musculosDe = (id) => (EJERCICIOS3D[id] ? afinar(EJERCICIOS3D[id]) : null);
export function soportado() {
  try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; }
}
