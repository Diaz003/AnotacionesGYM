/* Utilidades: DOM, fechas, números, avisos y hojas (diálogos). */

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ESC[c]);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------------------------------------------------------------- fechas (siempre en hora local)
export const pad2 = (n) => String(n).padStart(2, "0");
export const fISO = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const hoy = () => fISO(new Date());
export const aDate = (f) => { const [y, m, d] = f.split("-").map(Number); return new Date(y, m - 1, d); };
export const sumarDias = (f, n) => { const d = aDate(f); d.setDate(d.getDate() + n); return fISO(d); };
export const diasEntre = (a, b) => Math.round((aDate(b) - aDate(a)) / 86400000);
export const esFecha = (f) => typeof f === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f);
const sinPunto = (t) => t.replace(/\./g, "");
export const fmtCorta = (f) => sinPunto(aDate(f).toLocaleDateString("es-ES", { day: "numeric", month: "short" }));
export const fmtLarga = (f) => sinPunto(aDate(f).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }));
export const fmtDiaSem = (f) => sinPunto(aDate(f).toLocaleDateString("es-ES", { weekday: "short" })).slice(0, 2);
export const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
export function hace(f) {
  const d = diasEntre(f, hoy());
  if (d === 0) return "hoy";
  if (d === 1) return "ayer";
  if (d > 1 && d < 7) return `hace ${d} días`;
  if (d >= 7 && d < 14) return "hace 1 semana";
  if (d >= 14 && d < 60) return `hace ${Math.floor(d / 7)} semanas`;
  if (d >= 60) return `hace ${Math.floor(d / 30)} meses`;
  return fmtCorta(f);
}
export function nombreDia(f) {
  const d = diasEntre(f, hoy());
  if (d === 0) return "Hoy";
  if (d === 1) return "Ayer";
  if (d === -1) return "Mañana";
  return cap(sinPunto(aDate(f).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" })));
}
// lunes de la semana de f
export function lunes(f) { const d = aDate(f); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return fISO(d); }

// ---------------------------------------------------------------- números
const NF1 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1, useGrouping: "always" });
const NF0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
const NF2 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2, useGrouping: "always" });
export const fmtNum = (n) => NF1.format(Math.round((Number(n) || 0) * 10) / 10);
export const fmtInt = (n) => NF0.format(Math.round(Number(n) || 0));
export const fmt2 = (n) => NF2.format(Number(n) || 0);
export const parseNum = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
export const r05 = (n) => Math.round(n * 2) / 2;
export function fmtHoras(h) {
  if (!(h > 0)) return "–";
  const t = Math.round(h * 60), hh = Math.floor(t / 60), mm = t % 60;
  return mm ? `${hh} h ${mm} min` : `${hh} h`;
}
export const fmtHorasCorto = (h) => { if (!(h > 0)) return "–"; const t = Math.round(h * 60); return `${Math.floor(t / 60)}:${pad2(t % 60)}`; };
export function fmtMin(min) {
  if (!(min > 0)) return "–";
  const t = Math.round(min * 60), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  if (h) return `${h} h ${pad2(m)} min`;
  return s ? `${m}:${pad2(s)} min` : `${m} min`;
}
// ritmo en min/km → "5:32 /km"
export function fmtRitmo(minKm) {
  if (!(minKm > 0) || !Number.isFinite(minKm)) return "–";
  const t = Math.round(minKm * 60);
  return `${Math.floor(t / 60)}:${pad2(t % 60)} /km`;
}

// ---------------------------------------------------------------- aviso
let toastT = 0;
export function toast(msg, ms = 2400, tipo = "") {
  const el = $("#toast");
  if (!el) return;
  el.textContent = msg;
  el.className = tipo ? `t-${tipo}` : "";
  void el.offsetWidth;
  el.classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove("on"), ms);
}

// ---------------------------------------------------------------- hojas (diálogos)
// abre una hoja; devuelve { el, cerrar }. cuerpo es HTML (ya escapado).
export function hoja({ titulo = "", cuerpo = "", clase = "", alAbrir, alCerrar, ancho = false } = {}) {
  const d = document.createElement("dialog");
  d.className = "hoja " + clase + (ancho ? " ancha" : "");
  d.innerHTML = `<div class="hoja-in">
      <header class="hoja-cab"><h2>${titulo}</h2><button class="icono cerrar" type="button" aria-label="Cerrar">${ICONOS.x}</button></header>
      <div class="hoja-cuerpo">${cuerpo}</div></div>`;
  document.body.appendChild(d);
  let cerrada = false;
  const cerrar = () => {
    if (cerrada) return;
    cerrada = true;
    d.classList.add("saliendo");
    setTimeout(() => { try { d.close(); } catch (e) {} d.remove(); alCerrar && alCerrar(); }, 160);
  };
  d.addEventListener("cancel", (e) => { e.preventDefault(); cerrar(); });
  d.addEventListener("click", (e) => { if (e.target === d) cerrar(); });
  $(".cerrar", d).addEventListener("click", cerrar);
  d.showModal();
  document.activeElement && document.activeElement.blur && d.contains(document.activeElement) && document.activeElement.blur();
  alAbrir && alAbrir(d, cerrar);
  return { el: d, cerrar };
}

export function confirmar(texto, { ok = "Sí", no = "Cancelar", peligro = false, titulo = "¿Seguro?" } = {}) {
  return new Promise((res) => {
    let r = false;
    const h = hoja({
      titulo, clase: "mini",
      cuerpo: `<p class="texto">${texto}</p>
        <div class="acciones"><button class="btn sec" data-no type="button">${no}</button>
        <button class="btn ${peligro ? "peligro" : ""}" data-si type="button">${ok}</button></div>`,
      alCerrar: () => res(r),
    });
    $("[data-no]", h.el).onclick = () => h.cerrar();
    $("[data-si]", h.el).onclick = () => { r = true; h.cerrar(); };
  });
}

// ---------------------------------------------------------------- iconos (trazos propios)
const sv = (p, extra = "") => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ${extra}>${p}</svg>`;
export const ICONOS = {
  hoy: sv('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'),
  gym: sv('<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>'),
  comida: sv('<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16.5 21V3c-2.2 1.2-3.5 3.7-3.5 7.2V13h3.5"/>'),
  stats: sv('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
  ajustes: sv('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  x: sv('<path d="M6 6l12 12M18 6 6 18"/>'),
  mas: sv('<path d="M12 5v14M5 12h14"/>'),
  menos: sv('<path d="M5 12h14"/>'),
  izq: sv('<path d="M15 5l-7 7 7 7"/>'),
  der: sv('<path d="M9 5l7 7-7 7"/>'),
  arriba: sv('<path d="M6 15l6-6 6 6"/>'),
  abajo: sv('<path d="M6 9l6 6 6-6"/>'),
  camara: sv('<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  lapiz: sv('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  papelera: sv('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>'),
  luna: sv('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  correr: sv('<circle cx="14.5" cy="4.5" r="2"/><path d="M7 21l3.5-6 3 2.5V22M5.5 11.5 9 8.5l4 .5 2.5 3.5 3 .5M10.5 15l2-6"/>'),
  play: sv('<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>'),
  pausa: sv('<path d="M8 5v14M16 5v14" stroke-width="3"/>'),
  girar: sv('<path d="M3 12a9 9 0 0 1 15.5-6.2M21 12a9 9 0 0 1-15.5 6.2"/><path d="M18.5 2.5v3.3h-3.3M5.5 21.5v-3.3h3.3"/>'),
  info: sv('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  reloj: sv('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>'),
  copa: sv('<path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20.5h7M9.5 17h5"/>'),
  ok: sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  buscar: sv('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  video: sv('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3"/>'),
  peso: sv('<path d="M6 8h12l2 12H4z"/><circle cx="12" cy="5" r="2"/>'),
  chispa: sv('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
  ojo: sv('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  llave: sv('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2.5 2.5M14.5 8.5 16.5 10.5"/>'),
  codigo: sv('<path d="M4 6v12M7 6v12M10.5 6v12M13 6v12M17 6v12M20 6v12" stroke-width="1.6"/><path d="M2.5 4.5h3M18.5 4.5h3M2.5 19.5h3M18.5 19.5h3" stroke-width="1.4"/>'),
  siguiente: sv('<path d="M6 5.5v13l9-6.5z" fill="currentColor" stroke="none"/><path d="M18 5.5v13" stroke-width="2.4"/>'),
  anterior: sv('<path d="M18 5.5v13l-9-6.5z" fill="currentColor" stroke="none"/><path d="M6 5.5v13" stroke-width="2.4"/>'),
  aleatorio: sv('<path d="M3 7h3.5c4.5 0 6.5 10 11 10H21M3 17h3.5c1.6 0 2.8-1.2 3.8-2.8M13.7 9.8C14.7 8.2 15.9 7 17.5 7H21M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5"/>'),
  repetir: sv('<path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19M16.5 3.5 19 6l-2.5 2.5M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M7.5 20.5 5 18l2.5-2.5"/>'),
  repetir1: sv('<path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19M16.5 3.5 19 6l-2.5 2.5M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M7.5 20.5 5 18l2.5-2.5"/><path d="M11.3 10.6l1.2-.8v4.6"/>'),
  campana: sv('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>'),
  musica: sv('<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'),
  discos: sv('<path d="M2.5 12h19" stroke-width="2.2"/><rect x="5" y="5" width="3" height="14" rx="1"/><rect x="16" y="5" width="3" height="14" rx="1"/><rect x="8.5" y="7.5" width="2" height="9" rx=".8"/><rect x="13.5" y="7.5" width="2" height="9" rx=".8"/>'),
  rayo: sv('<path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z"/>'),
  llama: sv('<path d="M12 21.5c-4 0-7-2.7-7-6.6 0-3.3 2.3-5.4 3.8-7.8.5 1.9 1.6 3 2.7 3.5C11.3 7 12.6 4.4 15 2.5c.3 3.4 4 5.6 4 11.4 0 4-3 7.6-7 7.6z"/><path d="M12 21.5c-1.7 0-3-1.2-3-3 0-2 1.6-3.1 2.4-4.6.9 1.5 3.6 2.5 3.6 4.7 0 1.6-1.3 2.9-3 2.9z"/>'),
  corona: sv('<path d="M3.5 8l4.3 4 4.2-7 4.2 7 4.3-4-1.8 10.5H5.3z"/><path d="M5.5 21h13"/>'),
  escudo: sv('<path d="M12 2.5 20 6v6c0 4.7-3.4 8.3-8 9.5-4.6-1.2-8-4.8-8-9.5V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'),
  simetria: sv('<path d="M12 2.5v19" stroke-dasharray="2 2.2"/><path d="M9.5 6.5 4 12l5.5 5.5M14.5 6.5 20 12l-5.5 5.5"/>'),
  cuerpo: sv('<circle cx="12" cy="4.5" r="2"/><path d="M5 8.5c2.3 1 4.6 1.3 7 1.3s4.7-.3 7-1.3M12 9.8v5.2M12 15l-3 6.5M12 15l3 6.5"/>'),
  bombilla: sv('<path d="M9 17.5h6M10 21h4M8.2 14.2A6.5 6.5 0 1 1 15.8 14.2c-.9.8-1.3 1.6-1.3 2.5V17.5h-5v-.8c0-.9-.4-1.7-1.3-2.5z"/>'),
};
export const icono = (n) => ICONOS[n] || "";

// imagen a dataURL reducida (para fotos de comida)
export async function reducirImagen(file, max = 1024, calidad = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    c.getContext("2d").drawImage(img, 0, 0, w, h);
    return c.toDataURL("image/jpeg", calidad);
  } finally { URL.revokeObjectURL(url); }
}
export async function miniDesde(dataUrl, max = 240) {
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = dataUrl; });
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  const c = document.createElement("canvas"); c.width = c.height = max;
  c.getContext("2d").drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, max, max);
  return c.toDataURL("image/jpeg", 0.74);
}

export function descargar(nombre, contenido, tipo = "text/plain") {
  const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}

export function vibrar(ms = 30) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
