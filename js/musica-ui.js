/* Tu música: el reproductor pequeño de abajo y la hoja con la lista, los ajustes y la alarma. */
import { $, $$, esc, toast, hoja, confirmar, icono } from "./util.js";
import * as D from "./datos.js";
import * as A from "./audio.js";

const mmss = (s) => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const mb = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1).replace(".", ",")} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);

// ---------------------------------------------------------------- mini reproductor
export function montarMini(el) {
  const pintar = (e) => {
    const c = e.cancion;
    document.body.classList.toggle("con-musica", !!c);
    if (!c) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    if (!el.firstChild) {
      el.innerHTML = `<i class="mini-prog"><b></b></i>
        <button class="mini-info" type="button" data-abrir aria-label="Abrir tu música"><span class="ecual" aria-hidden="true"><i></i><i></i><i></i></span><span class="col"><span class="nom"></span><span class="art"></span></span></button>
        <button class="icono" type="button" data-play></button>
        <button class="icono" type="button" data-sig aria-label="Siguiente canción">${icono("siguiente")}</button>`;
    }
    $(".nom", el).textContent = c.nombre;
    $(".art", el).textContent = c.artista || "Tu música";
    const p = $("[data-play]", el);
    p.innerHTML = icono(e.sonando ? "pausa" : "play");
    p.setAttribute("aria-label", e.sonando ? "Pausar" : "Reproducir");
    el.classList.toggle("sonando", e.sonando);
    $(".mini-prog b", el).style.width = `${e.dur ? (e.pos / e.dur) * 100 : 0}%`;
  };
  A.escuchar(pintar);
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    A.activar();
    if (b.hasAttribute("data-abrir")) return hojaMusica();
    if (b.hasAttribute("data-play")) return A.alternar();
    if (b.hasAttribute("data-sig")) return A.siguiente();
  });
  A.cargarLista().then(() => pintar(A.estado()));
}

// ---------------------------------------------------------------- hoja de la música
export function hojaMusica() {
  A.activar();
  let quitar = null;
  const h = hoja({
    titulo: "Tu música",
    clase: "hoja-musica",
    cuerpo: `
      <div id="mu-ahora"></div>
      <div class="fila entre mu-cab"><h3 class="st">Canciones</h3>
        <label class="btn sec peq-btn">${icono("mas")} Añadir<input type="file" id="mu-file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" multiple hidden></label></div>
      <div id="mu-lista" class="mu-lista"></div>
      <p class="peq suave" id="mu-esp"></p>
      <h3 class="st">Alarma del descanso</h3>
      <label class="interruptor"><span>Bajar la música cuando pita</span><input type="checkbox" id="mu-bajar" ${D.db.ajustes.bajarMusica !== false ? "checked" : ""}></label>
      <div class="campo"><span class="etq">Volumen del pitido</span><div class="seg" id="mu-vol">${[[0.4, "Normal"], [0.75, "Fuerte"], [1, "Al máximo"]].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${Math.abs((D.db.ajustes.volPitido ?? 1) - v) < 0.01}">${t}</button>`).join("")}</div></div>
      <div class="campo"><span class="etq">Cuánto baja la música</span><div class="seg" id="mu-duck">${[[0.35, "Un poco"], [0.15, "Bastante"], [0.03, "Casi del todo"]].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${Math.abs((D.db.ajustes.duck ?? 0.15) - v) < 0.01}">${t}</button>`).join("")}</div></div>
      <button class="btn sec ancho" type="button" data-probar>${icono("campana")} Probar la alarma</button>
      <p class="peq suave mu-nota">Las canciones se quedan guardadas en este móvil, no se suben a ningún sitio. Mientras entrenas, la app deja la pantalla encendida para que el descanso pite a su hora: si bloqueas el iPhone, Safari puede pausar la web. Si usas Spotify u otra app, al pitar se le pide al sistema que la baje (en iPhone con iOS reciente).</p>`,
    alCerrar: () => quitar && quitar(),
  });
  const el = h.el;

  const pintarAhora = (e) => {
    const c = e.cancion, cont = $("#mu-ahora", el);
    if (!c) { cont.innerHTML = A.canciones().length ? `<button class="btn ancho" type="button" data-play>${icono("play")} Poner música</button>` : `<div class="vacio"><b>Aún no tienes canciones</b>Añade tus mp3 desde Archivos: se guardan en el móvil y suenan sin internet.</div>`; return; }
    if (!cont.querySelector(".mu-ahora")) {
      cont.innerHTML = `<div class="mu-ahora">
        <div class="disco ${e.sonando ? "gira" : ""}" aria-hidden="true"><i></i></div>
        <div class="col"><b class="nom"></b><span class="art"></span></div></div>
        <input type="range" id="mu-pos" min="0" max="100" step="0.5" value="0" aria-label="Posición">
        <div class="fila entre peq suave num"><span id="mu-t1">0:00</span><span id="mu-t2">0:00</span></div>
        <div class="mu-ctrl">
          <button class="icono" type="button" data-alea aria-label="Aleatorio">${icono("aleatorio")}</button>
          <button class="icono" type="button" data-ant aria-label="Anterior">${icono("anterior")}</button>
          <button class="icono grande" type="button" data-play></button>
          <button class="icono" type="button" data-sig aria-label="Siguiente">${icono("siguiente")}</button>
          <button class="icono" type="button" data-rep aria-label="Repetir"></button>
        </div>`;
    }
    $(".nom", cont).textContent = c.nombre;
    $(".art", cont).textContent = c.artista || "Tu música";
    $(".disco", cont).classList.toggle("gira", e.sonando);
    const p = $("[data-play]", cont);
    p.innerHTML = icono(e.sonando ? "pausa" : "play");
    p.setAttribute("aria-label", e.sonando ? "Pausar" : "Reproducir");
    $("[data-alea]", cont).classList.toggle("on", e.aleatorio);
    $("[data-alea]", cont).setAttribute("aria-pressed", String(e.aleatorio));
    const rep = $("[data-rep]", cont);
    rep.innerHTML = icono(e.repetir === "una" ? "repetir1" : "repetir");
    rep.classList.toggle("on", e.repetir !== "no");
    rep.setAttribute("aria-label", { todo: "Repetir la lista", una: "Repetir esta canción", no: "Sin repetir" }[e.repetir]);
    const pos = $("#mu-pos", cont);
    if (document.activeElement !== pos) { pos.max = String(e.dur || 100); pos.value = String(e.pos || 0); }
    $("#mu-t1", cont).textContent = mmss(e.pos);
    $("#mu-t2", cont).textContent = mmss(e.dur || (c.dur > 0 ? c.dur : 0));
  };
  const pintarLista = () => {
    const ls = A.canciones(), e = A.estado();
    $("#mu-lista", el).innerHTML = ls.length ? ls.map((c, i) => `<div class="mu-item ${c.id === e.actual ? "on" : ""}">
      <button type="button" class="mu-tema" data-id="${esc(c.id)}"><span class="n num">${c.id === e.actual && e.sonando ? `<span class="ecual"><i></i><i></i><i></i></span>` : i + 1}</span>
        <span class="col"><span class="nom">${esc(c.nombre)}</span><span class="art">${esc(c.artista || "")}${c.artista && c.dur > 0 ? " · " : ""}${c.dur > 0 ? mmss(c.dur) : ""}</span></span></button>
      <button class="icono peq" type="button" data-borrar="${esc(c.id)}" aria-label="Quitar ${esc(c.nombre)}">${icono("papelera")}</button></div>`).join("") : "";
    A.espacio().then((s) => { if (s && el.isConnected) $("#mu-esp", el).textContent = ls.length ? `${ls.length} ${ls.length === 1 ? "canción" : "canciones"}. Usado en el móvil: ${mb(s.usado)}${s.max ? ` de ${mb(s.max)} disponibles` : ""}.` : ""; });
  };
  let ultimo = "";
  quitar = A.escuchar((e) => {
    pintarAhora(e);
    const firma = `${A.canciones().length}|${e.actual}|${e.sonando}`;
    if (firma !== ultimo) { ultimo = firma; pintarLista(); }
  });
  A.cargarLista().then(() => { pintarAhora(A.estado()); pintarLista(); });

  el.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    A.activar();
    if (b.hasAttribute("data-play")) { const ok = await A.alternar(); if (ok === false) toast("No he podido poner la canción"); return; }
    if (b.hasAttribute("data-sig")) return A.siguiente();
    if (b.hasAttribute("data-ant")) return A.anterior();
    if (b.hasAttribute("data-alea")) return A.setAleatorio(!A.estado().aleatorio);
    if (b.hasAttribute("data-rep")) { const r = A.estado().repetir; return A.setRepetir(r === "todo" ? "una" : r === "una" ? "no" : "todo"); }
    if (b.dataset.id) return A.reproducir(b.dataset.id);
    if (b.dataset.borrar) {
      const c = A.canciones().find((x) => x.id === b.dataset.borrar);
      if (c && (await confirmar(`Se quitará <b>${esc(c.nombre)}</b> de la app (el archivo original sigue en Archivos).`, { ok: "Quitar", peligro: true }))) await A.borrar(c.id);
      return;
    }
    if (b.hasAttribute("data-probar")) { A.probarPitido(); return; }
    const seg = b.closest("#mu-vol, #mu-duck");
    if (seg) {
      const v = +b.dataset.v;
      if (seg.id === "mu-vol") D.db.ajustes.volPitido = v; else D.db.ajustes.duck = v;
      $$("button", seg).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      D.guardar(); configurarAudio();
      if (seg.id === "mu-vol") A.probarPitido();
    }
  });
  el.addEventListener("input", (ev) => { if (ev.target.id === "mu-pos") A.irA(+ev.target.value); });
  el.addEventListener("change", async (ev) => {
    const t = ev.target;
    if (t.id === "mu-bajar") { D.db.ajustes.bajarMusica = t.checked; D.guardar(); configurarAudio(); }
    if (t.id === "mu-file") {
      const files = t.files ? [...t.files] : [];
      t.value = "";
      if (!files.length) return;
      const nota = $("#mu-esp", el);
      const r = await A.importar(files, (i, n, nom) => { nota.textContent = `Guardando ${i} de ${n}: ${nom}`; });
      toast(r.ok ? `${r.ok} ${r.ok === 1 ? "canción añadida" : "canciones añadidas"}${r.mal ? ` (${r.mal} no se han podido leer)` : ""}` : "No he podido añadir esos archivos");
      pintarLista();
      if (r.ok && !A.estado().cancion) pintarAhora(A.estado());
    }
  });
}

export function configurarAudio() {
  const a = D.db.ajustes;
  A.configurar({ duck: a.duck ?? 0.15, volPitido: a.volPitido ?? 1, bajar: a.bajarMusica !== false, sonido: a.sonido !== false });
}
