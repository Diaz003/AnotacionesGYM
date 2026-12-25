/* Insignias de rango y medallas de logros (dibujos propios en SVG). */
import { RANGOS, SIMETRICO } from "./rangos.js";
import { icono } from "./util.js";

let n = 0;
const hex = (r, cx = 50, cy = 50) => Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i - Math.PI / 2; return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`; }).join(" ");

// dibujo de dentro según el rango
const EMBLEMAS = [
  `<path d="M34 46l16 12 16-12" />`,
  `<path d="M34 40l16 12 16-12M34 52l16 12 16-12" />`,
  `<path d="M34 34l16 12 16-12M34 46l16 12 16-12M34 58l16 12 16-12" />`,
  `<path d="M50 28l5.5 16.5L72 50l-16.5 5.5L50 72l-5.5-16.5L28 50l16.5-5.5z" class="lleno"/>`,
  `<path d="M50 30l4.5 13.5L68 48l-13.5 4.5L50 66l-4.5-13.5L32 48l13.5-4.5z" class="lleno"/><circle cx="50" cy="48" r="23" />`,
  `<path d="M40 30h20l10 12-20 28-20-28z" class="lleno"/><path d="M30 42h40M44 30l-4 12 10 28 10-28-4-12" class="fino"/>`,
  `<path d="M50 24l20 26-20 26-20-26z" class="lleno"/><path d="M30 50h40M50 24v52M40 37l20 26M60 37 40 63" class="fino"/>`,
  `<path d="M28 64l-4-30 13 11 13-19 13 19 13-11-4 30z" class="lleno"/><path d="M28 70h44" /><circle cx="50" cy="26" r="3" class="lleno"/>`,
];
const EMB_SIM = `<path d="M50 24v52" class="fino"/><path d="M44 30 28 50l16 20M56 30l16 20-16 20" /><circle cx="50" cy="50" r="5" class="lleno"/>`;

export function insignia(nivel, { tam = 64, simetrico = false, apagado = false, titulo = "" } = {}) {
  const r = simetrico ? SIMETRICO : RANGOS[Math.max(0, Math.min(RANGOS.length - 1, nivel))];
  const id = `ig${++n}`;
  const c = apagado ? "#3a3a3a" : r.c;
  const alas = !simetrico && nivel >= 6 && !apagado
    ? `<path d="M8 40 2 50l6 10M14 34 6 50l8 16M92 40l6 10-6 10M86 34l8 16-8 16" stroke="${c}" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : "";
  return `<svg class="insignia" viewBox="0 0 100 100" width="${tam}" height="${tam}" role="img" aria-label="${titulo || `Rango ${r.nombre}`}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="${apagado ? 0.1 : 0.42}"/><stop offset="1" stop-color="#000" stop-opacity="0.9"/></linearGradient>
    ${simetrico && !apagado ? `<linearGradient id="${id}h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2e88"/><stop offset=".35" stop-color="#ffcc33"/><stop offset=".65" stop-color="#19e3ff"/><stop offset="1" stop-color="#b06bff"/></linearGradient>` : ""}</defs>
    ${alas}
    <polygon points="${hex(42)}" fill="url(#${id})" stroke="${simetrico && !apagado ? `url(#${id}h)` : c}" stroke-width="4.5" stroke-linejoin="round"/>
    <polygon points="${hex(34)}" fill="none" stroke="${c}" stroke-opacity="${apagado ? 0.5 : 0.55}" stroke-width="1.4"/>
    <g class="emb" stroke="${apagado ? "#555" : simetrico ? `url(#${id}h)` : c}" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" style="--c:${apagado ? "#555" : c}">${simetrico ? EMB_SIM : EMBLEMAS[nivel] || EMBLEMAS[0]}</g>
  </svg>`;
}

// medalla de un logro: hexágono con el icono del logro
export function medalla(l, conseguido) {
  return `<span class="medalla ${conseguido ? "si" : "no"}" aria-hidden="true">
    <svg viewBox="0 0 100 100"><polygon points="${hex(44)}" /><polygon class="in" points="${hex(36)}" /></svg>
    <span class="ic">${icono(l.icono)}</span></span>`;
}
