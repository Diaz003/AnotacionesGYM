/* AnotacionesGYM v5 — arranque, pestañas y navegación. */
import { $, $$, icono, toast } from "./util.js";
import * as D from "./datos.js";
const { migracion } = D;
import { ponerNeon } from "./tema.js";
import { vistaHoy } from "./hoy.js";
import { vistaGym, pararTimer } from "./gym.js";
import { vistaComida } from "./comida.js";
import { vistaStats } from "./stats.js";
import { vistaAjustes } from "./ajustes.js";
import { montarMini, configurarAudio } from "./musica-ui.js";
import { descansoActivo } from "./descanso.js";
import { sonando } from "./audio.js";
import { comprobarLogros } from "./rangos.js";

ponerNeon(D.db.ajustes.neon);
configurarAudio();
// la v3 guardaba aquí la clave de Gemini: ya no se usa, así que se borra del móvil
try { localStorage.removeItem("anotacionesgym.ia"); } catch (e) {}

const TABS = [
  { id: "hoy", nombre: "Hoy", vista: vistaHoy },
  { id: "gym", nombre: "Gym", vista: vistaGym },
  { id: "comida", nombre: "Comida", vista: vistaComida },
  { id: "stats", nombre: "Stats", vista: vistaStats },
  { id: "ajustes", nombre: "Ajustes", vista: vistaAjustes },
];

let main = $("#vista");
let limpiar = null;
let rutaActual = "";

function leerRuta() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  const [tab, ...resto] = h.split("/");
  return { tab: TABS.some((t) => t.id === tab) ? tab : "hoy", sub: resto.join("/") };
}

export function ir(ruta) {
  const nueva = "#" + ruta;
  if (location.hash === nueva) pintar(); else location.hash = nueva;
}
export function refrescar() { pintar(true); }

function pintar(mantenerScroll = false) {
  const { tab, sub } = leerRuta();
  const y = window.scrollY;
  if (typeof limpiar === "function") { try { limpiar(); } catch (e) {} }
  limpiar = null;
  $$(".tabs button").forEach((b) => (b.dataset.tab === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  const t = TABS.find((x) => x.id === tab);
  // contenedor nuevo en cada pintado: así no se acumulan escuchadores de eventos
  const nuevo = main.cloneNode(false);
  main.replaceWith(nuevo);
  main = nuevo;
  limpiar = t.vista(main, sub, { ir, refrescar }) || null;
  const ruta = tab + "/" + sub;
  if (mantenerScroll && ruta === rutaActual) window.scrollTo(0, y); else window.scrollTo(0, 0);
  rutaActual = ruta;
  document.title = `${t.nombre} · AnotacionesGYM`;
}

// barra de pestañas
$("#tabs").innerHTML = `<div>${TABS.map((t) => `<button type="button" data-tab="${t.id}">${icono(t.id)}<span>${t.nombre}</span></button>`).join("")}</div>`;
$("#tabs").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-tab]");
  if (!b) return;
  const { tab } = leerRuta();
  if (b.dataset.tab === tab) { window.scrollTo({ top: 0, behavior: "smooth" }); if (leerRuta().sub) ir(tab); return; }
  ir(b.dataset.tab);
});

window.addEventListener("hashchange", () => pintar());
let tLogros = 0;
window.addEventListener("gym:cambio", () => {
  refrescar();
  clearTimeout(tLogros);
  tLogros = setTimeout(revisarLogros, 900);
});
function revisarLogros() {
  const nuevos = comprobarLogros();
  nuevos.forEach((l, i) => setTimeout(() => toast(`Logro conseguido: ${l.nombre}`, 3200, "logro"), i * 3400));
}
window.addEventListener("gym:error", (e) => toast(e.detail));
pintar();
montarMini($("#mini"));
// los logros que ya tenías se apuntan sin avisar (la primera vez)
if (!Object.keys(D.db.logros).length) { comprobarLogros(undefined, true); D.db.logros._ok = "antes"; D.guardar(); } else setTimeout(revisarLogros, 1500);

const aviso = migracion();
if (aviso) setTimeout(() => toast(aviso, 3500), 600);

// app instalable / sin conexión. Si al abrirla había guardada una versión anterior, la nueva se baja sola y la app se
// recarga en cuanto no molesta: sin descanso en marcha, sin música y sin nada a medio escribir.
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  const sw = navigator.serviceWorker, habiaOtra = !!sw.controller;
  const ocupado = () => descansoActivo() || sonando() || !!$("dialog[open]") || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
  let espera = 0;
  const estrenar = () => { if (ocupado()) return; clearInterval(espera); D.guardar(true); location.reload(); };
  sw.addEventListener("controllerchange", () => { if (!habiaOtra || espera) return; espera = setInterval(estrenar, 2000); estrenar(); });
  window.addEventListener("load", () => sw.register("sw.js").catch(() => {}));
}
window.__gym = { ir, refrescar, pararTimer, D };
