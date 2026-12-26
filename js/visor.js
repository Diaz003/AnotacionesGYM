/* Carga el muñeco 3D solo cuando hace falta (three.js + el cuerpo pesan lo suyo). */
import { icono } from "./util.js";

let promesa = null;
export function cargarVisor() {
  if (window.Visor3D) return Promise.resolve(window.Visor3D);
  if (!promesa) promesa = new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = "js/visor3d.js";
    s.async = true;
    s.onload = () => (window.Visor3D ? ok(window.Visor3D) : ko(new Error("visor")));
    s.onerror = () => { promesa = null; ko(new Error("visor")); };
    document.head.appendChild(s);
  });
  return promesa;
}

const quieto = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const neonActual = () => getComputedStyle(document.documentElement).getPropertyValue("--neon").trim() || "#ff2e88";

// monta el muñeco en "cont"; si no hay WebGL, enseña la miniatura
export function montarVisor(cont, anim, musculos, opciones = {}) {
  let v = null, destruido = false, io = null, visible = true, quiereJugar = !quieto();
  cont.innerHTML = `<div class="lienzo"><div class="cargando"><span class="girando" aria-hidden="true"></span>Cargando el muñeco…</div></div><div class="barra"></div>`;
  const plan = () => { if (!destruido) cont.innerHTML = `<div class="lienzo"><span class="fig img-fallback"><img src="img/ej/${anim}.webp" alt=""><i style="-webkit-mask-image:url('img/ej/${anim}-m.webp');mask-image:url('img/ej/${anim}-m.webp')"></i></span></div>`; };
  const ctrl = {
    cambiar(nuevoAnim, mus) { anim = nuevoAnim; if (v) { v.mostrar(nuevoAnim, mus); if (quiereJugar && visible) v.play(); else v.pose(0.5); } else if (!destruido && cont.querySelector(".img-fallback")) plan(); },
    marcar(mus) { v && v.marcar(mus); },
    destruir() { destruido = true; io && io.disconnect(); v && v.destruir(); v = null; },
  };
  cargarVisor().then(async (V) => {
    if (destruido) return;
    if (!V.soportado()) return plan();
    cont.innerHTML = `<div class="lienzo"><canvas aria-label="Muñeco 3D haciendo el ejercicio. Arrastra para girarlo."></canvas></div>
      <div class="barra"><span class="pista">Arrastra para girar</span>
        <button class="icono peq" type="button" data-vista aria-label="Volver a la vista inicial">${icono("girar")}</button>
        <button class="icono peq" type="button" data-play aria-label="${quiereJugar ? "Pausar" : "Reproducir"}">${icono(quiereJugar ? "pausa" : "play")}</button>
      </div>`;
    const canvas = cont.querySelector("canvas");
    try { v = await V.crear(canvas, { base: "modelos/", neon: neonActual(), ...opciones }); } catch (e) { return plan(); }
    if (destruido) { v.destruir(); v = null; return; }
    v.mostrar(anim, musculos);
    if (quiereJugar) v.play(); else v.pose(0.5);
    const bPlay = cont.querySelector("[data-play]");
    bPlay.onclick = () => {
      quiereJugar = !v.jugando;
      if (quiereJugar) v.play(); else v.pause();
      bPlay.innerHTML = icono(quiereJugar ? "pausa" : "play");
      bPlay.setAttribute("aria-label", quiereJugar ? "Pausar" : "Reproducir");
    };
    cont.querySelector("[data-vista]").onclick = () => v.reiniciarVista();
    // no gastar batería si no se ve
    io = new IntersectionObserver((ents) => {
      visible = ents[0].isIntersecting;
      if (!v) return;
      if (!visible) v.pause(); else if (quiereJugar) v.play();
    });
    io.observe(cont);
  }).catch(plan);
  return ctrl;
}

// fotos del muñeco con cada músculo pintado de un color (mapa de rangos)
export async function fotosMapa(colores, { ancho = 560, alto = 1080 } = {}) {
  const V = await cargarVisor();
  if (!V.soportado()) throw new Error("sin WebGL");
  const canvas = document.createElement("canvas");
  canvas.width = ancho; canvas.height = alto;
  const v = await V.crear(canvas, { base: "modelos/", neon: neonActual(), captura: true, interactivo: false, dpr: 1, margen: 1 });
  try {
    v.mostrar("neutro");
    v.mapa(colores);
    const [delante, detras] = v.fotos([0, 180], 0.04);
    return { delante, detras };
  } finally { v.destruir(); }
}
