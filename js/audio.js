/* Sonido de la app: tu música, el pitido de las alarmas y la pantalla encendida.
   - La música pasa por Web Audio para poder bajarla cuando suena una alarma
     (en iPhone el volumen de <audio> no se puede cambiar desde una web).
   - El pitido y la bajada de la música se programan en el reloj del audio: así suenan
     a su hora aunque el navegador frene los temporizadores.
   - Si escuchas música de otra app, se pide al sistema que la baje mientras pita
     (Audio Session API; solo en Safari reciente). */

const LS = "anotacionesgym.musica";
let ctx = null, gMusica = null, gPitido = null, fuente = null;
const pref = (() => { try { return JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch (e) { return {}; } })();
const guardarPref = () => { try { localStorage.setItem(LS, JSON.stringify(pref)); } catch (e) {} };
let cfg = { duck: 0.15, volPitido: 1, bajar: true, sonido: true };
export function configurar(c) { cfg = { ...cfg, ...c }; if (gPitido) gPitido.gain.value = 0.55 + 0.45 * cfg.volPitido; }

// ---------------------------------------------------------------- motor
const el = new Audio();
el.preload = "auto";
el.setAttribute("playsinline", "");
el.crossOrigin = "anonymous";

function motor() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    ctx = new AC({ latencyHint: "playback" });
    gMusica = ctx.createGain();
    gMusica.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 8; comp.attack.value = 0.002; comp.release.value = 0.1;
    gPitido = ctx.createGain();
    gPitido.gain.value = 0.55 + 0.45 * cfg.volPitido;
    gPitido.connect(comp).connect(ctx.destination);
  } catch (e) { ctx = null; }
  return ctx;
}
function conectarMusica() {
  if (fuente || !motor()) return;
  try { fuente = ctx.createMediaElementSource(el); fuente.connect(gMusica); } catch (e) { fuente = null; }
}
// hay que llamarlo dentro de un toque (los móviles no dejan sonar sin tocar antes)
export function activar() {
  const c = motor();
  if (c && c.state !== "running") c.resume().catch(() => {});
}
const sesion = (tipo) => { try { if (navigator.audioSession) navigator.audioSession.type = tipo; } catch (e) {} };

// ---------------------------------------------------------------- pitidos
// un pitido corto; devuelve el oscilador por si hay que cancelarlo
function bip(t, frec, dur, vol = 1, forma = "square") {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = forma; o.frequency.setValueAtTime(frec, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.setValueAtTime(vol, t + dur - 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(gPitido);
  o.start(t); o.stop(t + dur + 0.02);
  return o;
}
// patrón de alarma: 3 cortos + 3 cortos más agudos (fuerte y claro, no molesto)
function patron(t0) {
  const os = [];
  [0, 0.16, 0.32].forEach((d) => os.push(bip(t0 + d, 2093, 0.11, 0.9)));
  [0.7, 0.86, 1.02].forEach((d) => os.push(bip(t0 + d, 2637, 0.11, 0.95)));
  os.push(bip(t0 + 1.25, 3136, 0.32, 0.8, "triangle"));
  return os;
}
// cuenta atrás suave antes de acabar
function previos(t0) { return [3, 2, 1].map((s) => bip(t0 - s, 1318, 0.07, 0.35, "sine")); }

function bajarMusica(t0) {
  if (!cfg.bajar || !gMusica) return;
  const g = gMusica.gain, ahora = ctx.currentTime;
  g.cancelScheduledValues(ahora);
  g.setValueAtTime(1, ahora);
  g.setValueAtTime(1, Math.max(ahora, t0 - 3.4));
  g.linearRampToValueAtTime(Math.max(0.05, cfg.duck * 2), Math.max(ahora + 0.01, t0 - 3));
  g.setValueAtTime(Math.max(0.05, cfg.duck * 2), Math.max(ahora + 0.02, t0 - 0.2));
  g.linearRampToValueAtTime(cfg.duck, Math.max(ahora + 0.03, t0));
  g.setValueAtTime(cfg.duck, t0 + 1.7);
  g.linearRampToValueAtTime(1, t0 + 2.8);
}
function musicaNormal() {
  if (!gMusica || !ctx) return;
  const g = gMusica.gain;
  g.cancelScheduledValues(ctx.currentTime);
  g.setValueAtTime(g.value, ctx.currentTime);
  g.linearRampToValueAtTime(1, ctx.currentTime + 0.3);
}

// programa la alarma dentro de "seg" segundos. Devuelve { cancelar }
export function programarAlarma(seg) {
  if (!cfg.sonido || !motor()) return { cancelar() {} };
  activar();
  const t0 = ctx.currentTime + Math.max(0.05, seg);
  const nodos = [...(seg > 3.2 ? previos(t0) : []), ...patron(t0)];
  bajarMusica(t0);
  // si escuchas música de otra app, que el sistema la baje mientras pita
  const tSes = setTimeout(() => { if (!sonando()) sesion("transient"); }, Math.max(0, seg * 1000 - 3300));
  const tFin = setTimeout(() => { if (!sonando()) sesion("auto"); }, seg * 1000 + 3000);
  return {
    cancelar() {
      clearTimeout(tSes); clearTimeout(tFin);
      for (const o of nodos) { try { o.stop(0); o.disconnect(); } catch (e) {} }
      musicaNormal();
      if (!sonando()) sesion("auto");
    },
  };
}
// pitido ya (por ejemplo, si el móvil estaba bloqueado cuando tocaba)
export function pitarYa() {
  if (!cfg.sonido || !motor()) return;
  activar();
  if (!sonando()) sesion("transient");
  bajarMusica(ctx.currentTime + 0.05);
  patron(ctx.currentTime + 0.05);
  setTimeout(() => { if (!sonando()) sesion("auto"); }, 3000);
}
export function probarPitido() { activar(); setTimeout(pitarYa, 60); }

// ---------------------------------------------------------------- tu música (IndexedDB)
const DBN = "anotacionesgym-musica";
let dbp = null;
function abrir() {
  return (dbp ||= new Promise((ok, ko) => {
    if (!("indexedDB" in window)) return ko(new Error("Este navegador no guarda archivos"));
    const r = indexedDB.open(DBN, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("canciones", { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  }));
}
function pedirDB(modo, fn) {
  return abrir().then((d) => new Promise((ok, ko) => {
    const t = d.transaction("canciones", modo);
    const r = fn(t.objectStore("canciones"));
    t.oncomplete = () => ok(r && "result" in r ? r.result : undefined);
    t.onerror = () => ko(t.error);
    t.onabort = () => ko(t.error || new Error("No se ha podido guardar (¿falta espacio?)"));
  }));
}

// título y artista de las etiquetas ID3 de un mp3 (si las tiene)
async function etiquetas(blob) {
  try {
    const b = new Uint8Array(await blob.slice(0, 262144).arrayBuffer());
    if (b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return {};
    const v = b[3];
    const total = ((b[6] & 127) << 21) | ((b[7] & 127) << 14) | ((b[8] & 127) << 7) | (b[9] & 127);
    const fin = Math.min(b.length, 10 + total);
    let i = 10;
    if (b[5] & 0x40) i += v === 4 ? ((b[10] & 127) << 21) | ((b[11] & 127) << 14) | ((b[12] & 127) << 7) | (b[13] & 127) : ((b[10] << 24) | (b[11] << 16) | (b[12] << 8) | b[13]) + 4;
    const out = {};
    const leerTxt = (s, e) => {
      const enc = b[s], d = b.subarray(s + 1, e);
      let t;
      if (enc === 1 || enc === 2) t = new TextDecoder(enc === 2 ? "utf-16be" : d[0] === 0xfe ? "utf-16be" : "utf-16le").decode(d[0] === 0xff || d[0] === 0xfe ? d.subarray(2) : d);
      else t = new TextDecoder(enc === 3 ? "utf-8" : "latin1").decode(d);
      return t.replace(/\u0000/g, "").trim();
    };
    while (i + (v === 2 ? 6 : 10) < fin) {
      let id, tam, cab;
      if (v === 2) { id = String.fromCharCode(b[i], b[i + 1], b[i + 2]); tam = (b[i + 3] << 16) | (b[i + 4] << 8) | b[i + 5]; cab = 6; }
      else {
        id = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
        tam = v === 4 ? ((b[i + 4] & 127) << 21) | ((b[i + 5] & 127) << 14) | ((b[i + 6] & 127) << 7) | (b[i + 7] & 127) : (b[i + 4] << 24) | (b[i + 5] << 16) | (b[i + 6] << 8) | b[i + 7];
        cab = 10;
      }
      if (!/^[A-Z0-9]+$/.test(id) || tam <= 0) break;
      const s = i + cab, e = Math.min(fin, s + tam);
      if (id === "TIT2" || id === "TT2") out.nombre = leerTxt(s, e);
      if (id === "TPE1" || id === "TP1") out.artista = leerTxt(s, e);
      if (out.nombre && out.artista) break;
      i = s + tam;
    }
    return out;
  } catch (e) { return {}; }
}
const duracion = (blob) => new Promise((ok) => {
  const a = new Audio(), u = URL.createObjectURL(blob);
  const fin = (v) => { URL.revokeObjectURL(u); ok(v); };
  a.preload = "metadata";
  a.onloadedmetadata = () => fin(Number.isFinite(a.duration) ? a.duration : 0);
  a.onerror = () => fin(-1);
  setTimeout(() => fin(0), 8000);
  a.src = u;
});
const limpiarNombre = (n) => n.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();

let lista = [];
let cargada = null;
export function cargarLista() {
  return (cargada ||= pedirDB("readonly", (s) => s.getAll()).then((arr) => {
    lista = (arr || []).map(({ blob, ...m }) => m).sort((a, b) => (a.orden ?? a.ts) - (b.orden ?? b.ts));
    avisar();
    return lista;
  }).catch(() => { lista = []; return lista; }));
}
export const canciones = () => lista;

export async function importar(files, alProgreso) {
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
  await cargarLista();
  let ok = 0, mal = 0;
  const arr = [...files];
  for (let k = 0; k < arr.length; k++) {
    const f = arr[k];
    alProgreso && alProgreso(k + 1, arr.length, f.name);
    if (f.type && !f.type.startsWith("audio/") && !/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(f.name)) { mal++; continue; }
    const dur = await duracion(f);
    if (dur < 0) { mal++; continue; }
    const tags = await etiquetas(f);
    const c = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nombre: tags.nombre || limpiarNombre(f.name), artista: tags.artista || "", dur, tipo: f.type || "audio/mpeg", tam: f.size, ts: Date.now(), orden: Date.now() + k };
    try { await pedirDB("readwrite", (s) => s.put({ ...c, blob: f })); lista.push(c); ok++; }
    catch (e) { mal++; if (/quota|espacio/i.test(String(e && (e.name + e.message)))) break; }
  }
  avisar();
  return { ok, mal };
}
export async function borrar(id) {
  if (est.actual === id) { siguiente(true); if (est.actual === id) parar(); }
  await pedirDB("readwrite", (s) => s.delete(id));
  lista = lista.filter((c) => c.id !== id);
  avisar();
}
export async function espacio() {
  try { const e = await navigator.storage.estimate(); return { usado: e.usage || 0, max: e.quota || 0 }; } catch (e) { return null; }
}

// ---------------------------------------------------------------- reproductor
const est = { actual: pref.actual || null, sonando: false, aleatorio: !!pref.aleatorio, repetir: pref.repetir || "todo" };
let urlActual = null;
const subs = new Set();
export const estado = () => ({ ...est, cancion: lista.find((c) => c.id === est.actual) || null, pos: el.currentTime || 0, dur: el.duration || 0 });
export function escuchar(fn) { subs.add(fn); return () => subs.delete(fn); }
function avisar() { const e = estado(); subs.forEach((f) => { try { f(e); } catch (err) {} }); }
export const sonando = () => est.sonando;

async function cargarCancion(id) {
  const c = await pedirDB("readonly", (s) => s.get(id));
  if (!c || !c.blob) return false;
  if (urlActual) URL.revokeObjectURL(urlActual);
  urlActual = URL.createObjectURL(c.blob);
  el.src = urlActual;
  est.actual = id; pref.actual = id; guardarPref();
  metadatos(c);
  return true;
}
function metadatos(c) {
  if (!("mediaSession" in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: c.nombre, artist: c.artista || "Tu música", album: "AnotacionesGYM", artwork: [{ src: "icons/icon-512.png", sizes: "512x512", type: "image/png" }] });
  } catch (e) {}
}
export async function reproducir(id) {
  activar();
  conectarMusica();
  await cargarLista();
  if (!lista.length) return false;
  if (id && id !== est.actual) { if (!(await cargarCancion(id))) return false; }
  else if (!el.src || !lista.some((c) => c.id === est.actual)) { if (!(await cargarCancion((lista.find((c) => c.id === est.actual) || lista[0]).id))) return false; }
  sesion("playback");
  try { await el.play(); } catch (e) { est.sonando = false; avisar(); return false; }
  return true;
}
export function pausar() { el.pause(); }
export function alternar() { return est.sonando ? (pausar(), true) : reproducir(); }
export function parar() { el.pause(); el.removeAttribute("src"); el.load(); est.actual = null; est.sonando = false; avisar(); }
function indice() { return lista.findIndex((c) => c.id === est.actual); }
export function siguiente(auto = false) {
  if (!lista.length) return;
  if (auto && est.repetir === "una") { el.currentTime = 0; return reproducir(); }
  let i;
  if (est.aleatorio && lista.length > 1) { do { i = Math.floor(Math.random() * lista.length); } while (lista[i].id === est.actual); }
  else { i = indice() + 1; if (i >= lista.length) { if (auto && est.repetir === "no") { est.sonando = false; avisar(); return; } i = 0; } }
  return reproducir(lista[i].id);
}
export function anterior() {
  if (!lista.length) return;
  if (el.currentTime > 4) { el.currentTime = 0; return; }
  const i = (indice() - 1 + lista.length) % lista.length;
  return reproducir(lista[i].id);
}
export function irA(seg) { if (Number.isFinite(seg)) el.currentTime = Math.max(0, seg); }
export function setAleatorio(v) { est.aleatorio = !!v; pref.aleatorio = est.aleatorio; guardarPref(); avisar(); }
export function setRepetir(v) { est.repetir = v; pref.repetir = v; guardarPref(); avisar(); }

el.addEventListener("play", () => { est.sonando = true; avisar(); if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing"; pantallaEncendida("musica", true); });
el.addEventListener("pause", () => { est.sonando = false; avisar(); if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused"; pantallaEncendida("musica", false); });
el.addEventListener("ended", () => siguiente(true));
el.addEventListener("error", () => { est.sonando = false; avisar(); });
let tPos = 0;
el.addEventListener("timeupdate", () => { const n = Date.now(); if (n - tPos > 900) { tPos = n; avisar(); } });

if ("mediaSession" in navigator) {
  const h = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch (e) {} };
  h("play", () => reproducir());
  h("pause", () => pausar());
  h("previoustrack", () => anterior());
  h("nexttrack", () => siguiente());
  h("seekto", (d) => irA(d.seekTime));
}

// ---------------------------------------------------------------- pantalla encendida
let lock = null;
const razones = new Set();
let tEntreno = 0;
async function pedirLock() {
  if (lock || !("wakeLock" in navigator) || document.visibilityState !== "visible") return;
  try { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); } catch (e) { lock = null; }
}
function soltarLock() { if (lock) { lock.release().catch(() => {}); lock = null; } }
// razón: "descanso", "musica", "entreno"
export function pantallaEncendida(razon, on) {
  if (on) razones.add(razon); else razones.delete(razon);
  if (pref.sinPantalla) razones.clear();
  if (razones.size) pedirLock(); else soltarLock();
}
// cada serie apuntada mantiene la pantalla encendida 20 minutos
export function entrenando() {
  pantallaEncendida("entreno", true);
  clearTimeout(tEntreno);
  tEntreno = setTimeout(() => pantallaEncendida("entreno", false), 20 * 60 * 1000);
}
export const pantallaActiva = () => !pref.sinPantalla;
export function setPantallaActiva(v) { pref.sinPantalla = !v; guardarPref(); if (!v) soltarLock(); }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && razones.size) pedirLock(); });
