/* Gráficas SVG propias: barras y línea, con cruz + tooltip, teclado y vista de tabla. */
import { esc } from "./util.js";

const NS = "http://www.w3.org/2000/svg";

function escala(max) {
  if (!(max > 0)) return { top: 1, paso: 0.5 };
  const bruto = max / 4;
  const p10 = Math.pow(10, Math.floor(Math.log10(bruto)));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * p10).find((p) => p >= bruto) || 10 * p10;
  return { top: Math.ceil(max / paso) * paso, paso };
}
const barraRedonda = (x, y, w, h, r) => {
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};

/**
 * cont: elemento donde dibujar
 * o: { tipo: "barras"|"linea", datos: [{etq, etqLarga, v, txt}], color, objetivo: {v, txt}, fmtEje, alto, nombre }
 */
export function grafica(cont, o) {
  cont.classList.add("grafica");
  cont.innerHTML = `<div class="g-lienzo"></div><div class="g-tip" hidden></div>
    <button class="btn-txt g-tabla-btn" type="button" aria-expanded="false">Ver tabla</button><div class="g-tabla" hidden></div>`;
  const lienzo = cont.querySelector(".g-lienzo"), tip = cont.querySelector(".g-tip");
  const btnT = cont.querySelector(".g-tabla-btn"), tabla = cont.querySelector(".g-tabla");
  const datos = o.datos;
  let sel = -1, geom = null;

  tabla.innerHTML = `<table><thead><tr><th>${esc(o.colFecha || "Día")}</th><th>${esc(o.nombre || "Valor")}</th></tr></thead><tbody>${
    datos.filter((d) => d.v !== null && d.v !== undefined).map((d) => `<tr><td>${esc(d.etqLarga || d.etq)}</td><td>${esc(d.txt)}</td></tr>`).join("") ||
    `<tr><td colspan="2">Sin datos en este periodo</td></tr>`}</tbody></table>`;
  btnT.onclick = () => {
    const abrir = tabla.hidden;
    tabla.hidden = !abrir;
    btnT.setAttribute("aria-expanded", String(abrir));
    btnT.textContent = abrir ? "Ocultar tabla" : "Ver tabla";
  };

  function dibujar() {
    const W = Math.max(260, Math.round(lienzo.clientWidth || cont.clientWidth || 320));
    const H = o.alto || 180;
    const izq = 34, der = 10, arr = 14, aba = 24;
    const vals = datos.map((d) => d.v).filter((v) => v !== null && v !== undefined);
    let maxV = Math.max(0, ...vals, o.objetivo ? o.objetivo.v : 0);
    let minV = 0;
    if (o.tipo === "linea" && vals.length) {
      const lo = Math.min(...vals), hi = Math.max(...vals);
      const marg = Math.max((hi - lo) * 0.25, hi * 0.04, 1);
      minV = Math.max(0, lo - marg); maxV = hi + marg;
    }
    const { top, paso } = escala(maxV - minV);
    const y0 = o.tipo === "linea" ? Math.floor(minV / paso) * paso : 0;
    const yTop = o.tipo === "linea" ? Math.max(y0 + paso, Math.ceil(maxV / paso) * paso) : top;
    const n = datos.length;
    const banda = (W - izq - der) / Math.max(n, 1);
    const Y = (v) => arr + (H - arr - aba) * (1 - (v - y0) / (yTop - y0 || 1));
    const X = (i) => izq + banda * (i + 0.5);
    geom = { X, Y, banda, izq, W, H, arr, aba };

    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", `0 0 ${W} ${H}`);
    s.setAttribute("width", W); s.setAttribute("height", H);
    s.setAttribute("role", "img");
    s.setAttribute("aria-label", o.aria || o.nombre || "Gráfica");
    s.setAttribute("tabindex", "0");
    let h = "";
    // rejilla y eje Y
    for (let v = y0; v <= yTop + 1e-9; v += paso) {
      const y = Y(v);
      h += `<line class="g-rej" x1="${izq}" x2="${W - der}" y1="${y}" y2="${y}"/>`;
      h += `<text class="g-eje" x="${izq - 6}" y="${y + 3.5}" text-anchor="end">${esc(o.fmtEje ? o.fmtEje(v) : v)}</text>`;
    }
    // eje X: etiquetas espaciadas
    const cada = Math.max(1, Math.ceil(n / Math.floor((W - izq - der) / 38)));
    datos.forEach((d, i) => {
      if ((n - 1 - i) % cada !== 0) return;
      h += `<text class="g-eje" x="${X(i)}" y="${H - 7}" text-anchor="middle">${esc(d.etq)}</text>`;
    });
    // marcas
    if (o.tipo === "barras") {
      const bw = Math.max(2, Math.min(26, banda - 2, banda * 0.66));
      datos.forEach((d, i) => {
        if (!(d.v > 0)) return;
        const y = Y(d.v), hh = Math.max(1, Y(0) - y);
        h += `<path class="g-barra" data-i="${i}" d="${barraRedonda(X(i) - bw / 2, y, bw, hh, 4)}" fill="${o.color}"/>`;
      });
    } else {
      const pts = datos.map((d, i) => (d.v === null || d.v === undefined ? null : [X(i), Y(d.v)])).filter(Boolean);
      if (pts.length > 1) h += `<path class="g-linea" d="M${pts.map((p) => p.join(",")).join("L")}" stroke="${o.color}"/>`;
      datos.forEach((d, i) => {
        if (d.v === null || d.v === undefined) return;
        h += `<circle class="g-punto" data-i="${i}" cx="${X(i)}" cy="${Y(d.v)}" r="4.5" fill="${o.color}"/>`;
      });
    }
    // objetivo
    if (o.objetivo && o.objetivo.v > 0 && o.objetivo.v <= yTop && o.objetivo.v >= y0) {
      const y = Y(o.objetivo.v);
      h += `<line class="g-obj" x1="${izq}" x2="${W - der}" y1="${y}" y2="${y}"/>`;
      h += `<text class="g-obj-txt" x="${W - der}" y="${y - 5}" text-anchor="end">${esc(o.objetivo.txt)}</text>`;
    }
    h += `<line class="g-cruz" x1="0" x2="0" y1="${arr}" y2="${H - aba}" visibility="hidden"/>`;
    h += `<rect class="g-capa" x="${izq}" y="0" width="${W - izq - der}" height="${H}" fill="transparent"/>`;
    s.innerHTML = h;
    lienzo.innerHTML = "";
    lienzo.appendChild(s);

    const capa = s.querySelector(".g-capa");
    const elegir = (ev) => {
      const r = s.getBoundingClientRect();
      const x = ((ev.clientX - r.left) / r.width) * W;
      const i = Math.max(0, Math.min(n - 1, Math.floor((x - izq) / banda)));
      marcar(i);
    };
    capa.addEventListener("pointermove", elegir);
    capa.addEventListener("pointerdown", elegir);
    capa.addEventListener("pointerleave", (ev) => { if (ev.pointerType === "mouse") marcar(-1); });
    s.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowRight" || ev.key === "ArrowLeft") {
        ev.preventDefault();
        let i = sel < 0 ? n - 1 : sel + (ev.key === "ArrowRight" ? 1 : -1);
        marcar(Math.max(0, Math.min(n - 1, i)));
      } else if (ev.key === "Escape") marcar(-1);
    });
    s.addEventListener("blur", () => marcar(-1));
    if (sel >= 0) marcar(sel);
  }

  function marcar(i) {
    sel = i;
    const s = lienzo.querySelector("svg");
    if (!s) return;
    const cruz = s.querySelector(".g-cruz");
    s.querySelectorAll(".activo").forEach((e) => e.classList.remove("activo"));
    if (i < 0) { cruz.setAttribute("visibility", "hidden"); tip.hidden = true; return; }
    const d = datos[i], x = geom.X(i);
    cruz.setAttribute("x1", x); cruz.setAttribute("x2", x);
    cruz.setAttribute("visibility", "visible");
    const m = s.querySelector(`[data-i="${i}"]`);
    if (m) m.classList.add("activo");
    tip.hidden = false;
    tip.innerHTML = `<span>${esc(d.etqLarga || d.etq)}</span><b>${esc(d.v === null || d.v === undefined ? "Sin datos" : d.txt)}</b>`;
    const r = s.getBoundingClientRect(), rc = cont.getBoundingClientRect();
    const px = (x / geom.W) * r.width + (r.left - rc.left);
    const tw = tip.offsetWidth || 120;
    tip.style.left = Math.max(0, Math.min(rc.width - tw, px - tw / 2)) + "px";
    const y = d.v === null || d.v === undefined ? geom.arr : geom.Y(d.v);
    tip.style.top = Math.max(0, (y / geom.H) * r.height + (r.top - rc.top) - 52) + "px";
  }

  dibujar();
  let ancho = lienzo.clientWidth;
  const ro = new ResizeObserver(() => { if (lienzo.clientWidth !== ancho) { ancho = lienzo.clientWidth; dibujar(); } });
  ro.observe(lienzo);
  return { destruir: () => ro.disconnect() };
}
