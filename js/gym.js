/* Pestaña Gym: entrenar (series), rutinas, biblioteca de ejercicios y técnica con el muñeco 3D. */
import { $, $$, esc, hoy, sumarDias, nombreDia, fmtCorta, hace, fmtNum, parseNum, toast, hoja, confirmar, icono, vibrar, uid, cap, aDate } from "./util.js";
import * as D from "./datos.js";
import { montarVisor } from "./visor.js";
import * as A from "./audio.js";
import { empezarDescanso, pararDescanso } from "./descanso.js";
import { sugerencia, calcularDiscos, DISCOS, frase } from "./coach.js";
import { hojaMusica } from "./musica-ui.js";

let fecha = hoy();
let filtro = "todos", busqueda = "";
let nav = null;
const abrirCal = (e) => { if (e.target.matches('.navfecha input[type="date"]')) { try { e.target.showPicker(); } catch (err) {} } };

const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const fmtKgIn = (kg) => (kg ? String(Math.round(kg * 100) / 100).replace(".", ",") : "0");
function txtSerie(s, e) {
  const u = e.unidad === "s" ? " s" : "";
  return s.kg > 0 ? `${fmtNum(s.kg)}×${s.reps}${u}` : `${s.reps}${u || " reps"}`;
}
function txtRecord(id, e) {
  const r = D.records(id);
  if (!r.n) return "";
  if (e.asistido) return r.minKg !== null ? `Mín. ${fmtNum(r.minKg)} kg` : "";
  if (r.maxKg > 0) return `${fmtNum(r.maxKg)} kg × ${r.maxKgReps}`;
  return `${r.maxReps}${e.unidad === "s" ? " s" : " reps"}`;
}

export function vistaGym(main, sub, n) {
  nav = n;
  const parte = ["rutinas", "ejercicios"].includes(sub) ? sub : "entrenar";
  if (D.esFuturo(fecha)) fecha = hoy();
  const rid = D.rutinaDe(hoy()), r = D.rutina(rid);
  main.innerHTML = `
    <header class="cab" data-kanji="鍛"><div><h1>Gym</h1><div class="sub">${r ? `Hoy toca ${esc(r.nombre)}` : "Crea tu primera rutina"}</div></div>
      <div class="lado"><button class="icono" type="button" data-musica aria-label="Tu música">${icono("musica")}</button><button class="icono" type="button" data-discos aria-label="Calculadora de discos">${icono("discos")}</button></div>
      ${r && r.ejercicios[0] ? D.fig(r.ejercicios[0].id, "cab-img") : ""}</header>
    <div class="seg" role="group" aria-label="Partes del gym">
      ${[["entrenar", "Entrenar"], ["rutinas", "Rutinas"], ["ejercicios", "Ejercicios"]].map(([k, t]) => `<button type="button" data-p="${k}" aria-pressed="${k === parte}">${t}</button>`).join("")}
    </div>
    <div id="gym-cont"></div>`;
  $(".seg", main).onclick = (e) => {
    const b = e.target.closest("[data-p]");
    if (b) nav.ir("gym" + (b.dataset.p === "entrenar" ? "" : "/" + b.dataset.p));
  };
  $(".cab .lado", main).onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    A.activar();
    if (b.hasAttribute("data-musica")) hojaMusica();
    if (b.hasAttribute("data-discos")) hojaDiscos();
  };
  const cont = $("#gym-cont", main);
  if (parte === "entrenar") pintarEntrenar(cont);
  else if (parte === "rutinas") pintarRutinas(cont);
  else pintarBiblioteca(cont);
  return null;
}

// =============================================================== ENTRENAR
function listaDelDia(f) {
  const r = D.rutina(D.rutinaDe(f));
  const ids = r ? r.ejercicios.map((e) => e.id) : [];
  for (const id of D.extrasDe(f)) if (!ids.includes(id)) ids.push(id);
  for (const id of D.ejerciciosDelDia(f)) if (!ids.includes(id)) ids.push(id);
  return { r, ids };
}

function pintarEntrenar(cont) {
  const { r, ids } = listaDelDia(fecha);
  const rid = r ? r.id : null;
  const esHoy = fecha === hoy();
  cont.innerHTML = `
    <div class="navfecha">
      <button class="icono" type="button" data-dia="-1" aria-label="Día anterior">${icono("izq")}</button>
      <div class="centro">
        <b>${esc(nombreDia(fecha))}</b><span>${esc(esHoy ? cap(fmtCorta(fecha)) : hace(fecha))}</span>
        <input type="date" id="g-fecha" value="${fecha}" max="${hoy()}" aria-label="Elegir otro día">
      </div>
      <button class="icono" type="button" data-dia="1" aria-label="Día siguiente" ${esHoy ? "disabled" : ""}>${icono("der")}</button>
    </div>
    <div class="chips rutinas-chips" role="group" aria-label="Rutina de este día">
      ${D.db.rutinas.map((x) => `<button type="button" class="chip ${x.id === rid ? "on" : ""}" data-rut="${x.id}" aria-pressed="${x.id === rid}">${esc(x.nombre)}</button>`).join("")}
    </div>
    <div id="lista-ej" style="margin-top:12px">${ids.length ? ids.map((id) => tarjeta(id, r)).join("") : `<div class="vacio"><b>No hay ejercicios en esta rutina</b>Añade alguno desde Rutinas o aquí abajo.</div>`}</div>
    <button class="btn sec ancho" type="button" data-anadir>${icono("mas")} Añadir otro ejercicio hoy</button>`;

  cont.onclick = (e) => {
    abrirCal(e);
    const t = e.target;
    const b = t.closest("button");
    if (!b) return;
    if (b.dataset.dia) { fecha = sumarDias(fecha, +b.dataset.dia); if (D.esFuturo(fecha)) fecha = hoy(); return pintarEntrenar(cont); }
    if (b.dataset.rut) { D.elegirRutina(fecha, b.dataset.rut); return pintarEntrenar(cont); }
    if (b.hasAttribute("data-anadir")) return selector({ titulo: "Añadir ejercicio", alElegir: (ids2) => { ids2.forEach((id) => D.addExtra(fecha, id)); pintarEntrenar(cont); } });
    const art = b.closest(".ejc");
    if (!art) return;
    const id = art.dataset.id;
    if (b.hasAttribute("data-tecnica")) return abrirTecnica(id);
    if (b.hasAttribute("data-add")) return anadirSerie(art, id);
    if (b.hasAttribute("data-usar")) return anadirSerie(art, id, true);
    if (b.hasAttribute("data-disc")) { const arr = D.series(id, fecha); const sg = sugerencia(id, fecha, objetivoDe(id)); return hojaDiscos(arr.length ? arr[arr.length - 1].kg : sg ? sg.kg : 60); }
    if (b.hasAttribute("data-quitar")) { D.quitarExtra(fecha, id); return pintarEntrenar(cont); }
    const fila = b.closest(".serie");
    if (fila) {
      const i = +fila.dataset.i;
      if (b.hasAttribute("data-op")) { const op = fila.nextElementSibling; op.hidden = !op.hidden; b.setAttribute("aria-expanded", String(!op.hidden)); return; }
      if (b.dataset.d) return paso(art, id, i, b.closest(".paso").dataset.campo, +b.dataset.d);
    }
    const ops = b.closest(".serie-op");
    if (ops) {
      const i = +ops.dataset.i;
      if (b.dataset.rir !== undefined) return cambiarSerie(art, id, i, { rir: b.dataset.rir === "" ? null : +b.dataset.rir }, true);
      if (b.hasAttribute("data-borrar")) {
        const arr = D.series(id, fecha).slice(); arr.splice(i, 1); D.setSeries(id, fecha, arr);
        return repintarTarjeta(art, id);
      }
    }
  };
  cont.onchange = (e) => {
    const t = e.target;
    if (t.id === "g-fecha") { if (t.value) { fecha = t.value > hoy() ? hoy() : t.value; pintarEntrenar(cont); } return; }
    const fila = t.closest(".serie"), art = t.closest(".ejc");
    if (!fila || !art) return;
    const campo = t.closest(".paso").dataset.campo;
    const v = campo === "kg" ? Math.max(0, Math.round(parseNum(t.value) * 100) / 100) : Math.max(0, Math.round(parseNum(t.value)));
    cambiarSerie(art, art.dataset.id, +fila.dataset.i, { [campo]: v });
  };
  cont.onfocusin = (e) => { if (e.target.matches(".paso input")) setTimeout(() => e.target.select(), 0); };
}

function objetivoDe(id) {
  const r = D.rutina(D.rutinaDe(fecha));
  const item = r && r.ejercicios.find((x) => x.id === id);
  return (item && item.obj) || D.ej(id).ref || "";
}
const conDiscos = (e) => /barra|prensa|disco/i.test(e.equipo || "") && !e.asistido;

function tarjeta(id, r) {
  const e = D.ej(id);
  const arr = D.series(id, fecha);
  const ult = D.ultimaAntes(id, fecha);
  const item = r && r.ejercicios.find((x) => x.id === id);
  const obj = (item && item.obj) || e.ref || "";
  const rec = txtRecord(id, e);
  const esExtra = !item && D.extrasDe(fecha).includes(id);
  const sg = fecha === hoy() ? sugerencia(id, fecha, obj) : null;
  return `<article class="ejc" data-id="${esc(id)}">
    <div class="ejc-cab">
      <button class="mini" type="button" data-tecnica aria-label="Ver cómo se hace ${esc(e.nombre)}">${D.fig(id)}</button>
      <div class="col"><h3>${esc(e.nombre)}</h3>${obj ? `<div class="meta">${esc(obj)}</div>` : ""}</div>
      ${rec ? `<span class="badge" title="Tu récord">${icono("copa")}${esc(rec)}</span>` : ""}
    </div>
    ${ult ? `<div class="ultima">La última vez, ${esc(hace(ult))}: <b>${esc(D.series(id, ult).map((s) => txtSerie(s, e)).join(", "))}</b></div>` : ""}
    ${sg ? `<div class="sugerencia"><span class="col"><span class="etq">Hoy ve a por</span><b class="num">${esc(sg.txt)}</b><span class="peq">${esc(sg.porque)}</span></span>
      ${arr.length ? "" : `<button class="btn sec" type="button" data-usar>Usar</button>`}</div>` : ""}
    <div class="series">${arr.map((s, i) => filaSerie(s, i, e)).join("")}</div>
    <div class="ejc-pie">
      <button class="btn" type="button" data-add>${icono("mas")} Serie</button>
      <button class="btn sec" type="button" data-tecnica>Cómo se hace</button>
      ${conDiscos(e) ? `<button class="icono" type="button" data-disc aria-label="Qué discos poner">${icono("discos")}</button>` : ""}
      ${esExtra && !arr.length ? `<button class="btn sec" type="button" data-quitar>Quitar</button>` : ""}
    </div>
  </article>`;
}

function filaSerie(s, i, e) {
  const u = e.unidad === "s" ? "s" : "reps";
  return `<div class="serie" data-i="${i}">
      <button class="n" type="button" data-op aria-expanded="false" aria-label="Opciones de la serie ${i + 1}">${i + 1}${s.rir !== null && s.rir !== undefined ? `<small>RIR ${s.rir}</small>` : ""}</button>
      <div class="paso" data-campo="kg"><button type="button" data-d="-1" aria-label="Menos kilos">${icono("menos")}</button><input inputmode="decimal" enterkeyhint="done" value="${fmtKgIn(s.kg)}" aria-label="Kilos de la serie ${i + 1}${e.asistido ? " (ayuda)" : ""}"><span class="u">kg</span><button type="button" data-d="1" aria-label="Más kilos">${icono("mas")}</button></div>
      <div class="paso" data-campo="reps"><button type="button" data-d="-1" aria-label="Menos ${u}">${icono("menos")}</button><input inputmode="numeric" enterkeyhint="done" value="${s.reps}" aria-label="${u === "s" ? "Segundos" : "Repeticiones"} de la serie ${i + 1}"><span class="u">${u}</span><button type="button" data-d="1" aria-label="Más ${u}">${icono("mas")}</button></div>
    </div>
    <div class="serie-op" data-i="${i}" hidden>
      <span class="peq suave">¿Cuántas te quedaban? (RIR)</span>
      <div class="rirs">${["", 0, 1, 2, 3, 4].map((v) => `<button type="button" class="chip ${String(s.rir ?? "") === String(v) ? "on" : ""}" data-rir="${v}">${v === "" ? "–" : v === 4 ? "4+" : v}</button>`).join("")}</div>
      <button class="btn-txt peligro-txt" type="button" data-borrar>${icono("papelera")} Borrar serie</button>
    </div>`;
}

function repintarTarjeta(art, id) {
  const { r } = listaDelDia(fecha);
  const nuevo = document.createElement("div");
  nuevo.innerHTML = tarjeta(id, r);
  art.replaceWith(nuevo.firstElementChild);
}

let tPR = 0;
function cambiarSerie(art, id, i, cambios, repintar = false) {
  const arr = D.series(id, fecha).map((s) => ({ ...s }));
  if (!arr[i]) return;
  Object.assign(arr[i], cambios);
  D.setSeries(id, fecha, arr);
  if (repintar) {
    repintarTarjeta(art, id);
  } else {
    const fila = art.querySelector(`.serie[data-i="${i}"]`);
    if (fila) {
      const k = fila.querySelector('[data-campo="kg"] input'), rp = fila.querySelector('[data-campo="reps"] input');
      if (document.activeElement !== k) k.value = fmtKgIn(arr[i].kg);
      if (document.activeElement !== rp) rp.value = arr[i].reps;
    }
  }
  if ("kg" in cambios || "reps" in cambios) comprobarRecord(id, i);
}

function comprobarRecord(id, i) {
  clearTimeout(tPR);
  tPR = setTimeout(() => {
    const e = D.ej(id), s = D.series(id, fecha)[i];
    if (!s || !(s.reps > 0)) return;
    const r = D.records(id, { f: fecha, i });
    if (!r.n) return;
    let es = false;
    if (e.asistido) es = s.kg > 0 && r.minKg !== null && s.kg < r.minKg;
    else if (s.kg > 0) es = s.kg > r.maxKg || (s.kg === r.maxKg && s.reps > r.maxKgReps);
    else es = r.maxKg === 0 && s.reps > r.maxReps;
    if (es) { toast(`${frase("record")} ${txtSerie(s, e)}`, 3200, "record"); vibrar([30, 40, 30]); }
  }, 1300);
}

function paso(art, id, i, campo, d) {
  const arr = D.series(id, fecha);
  const s = arr[i];
  if (!s) return;
  const e = D.ej(id);
  let v;
  if (campo === "kg") { const st = s.kg < 10 ? 1 : 2.5; v = Math.max(0, Math.round((s.kg + d * st) * 100) / 100); }
  else v = Math.max(0, s.reps + d * (e.unidad === "s" ? 5 : 1));
  cambiarSerie(art, id, i, { [campo]: v });
}

function anadirSerie(art, id, usarSugerencia = false) {
  const e = D.ej(id);
  const arr = D.series(id, fecha).slice();
  let base = arr[arr.length - 1];
  if (!base) {
    const sg = fecha === hoy() ? sugerencia(id, fecha, objetivoDe(id)) : null;
    if (sg) base = { kg: sg.kg, reps: sg.reps };
    else { const u = D.ultimaAntes(id, fecha); base = u ? D.series(id, u)[0] : null; }
  }
  const nueva = base ? { kg: base.kg, reps: base.reps, rir: null } : { kg: 0, reps: e.unidad === "s" ? 30 : 10, rir: null };
  arr.push(nueva);
  D.setSeries(id, fecha, arr);
  repintarTarjeta(art, id);
  vibrar(15);
  A.activar();
  if (fecha === hoy()) A.entrenando();
  if (usarSugerencia) return;
  if (D.db.ajustes.autoDescanso && fecha === hoy()) {
    const r = listaDelDia(fecha);
    const obj = rangoSeries(objetivoDe(id));
    const sig = arr.length < obj ? `serie ${arr.length + 1} de ${obj}` : (() => { const i = r.ids.indexOf(id); const nx = r.ids.slice(i + 1).find((x) => !D.series(x, fecha).length); return nx ? D.ej(nx).nombre : ""; })();
    empezarDescanso(D.db.ajustes.descanso || 90, sig);
  }
}
const rangoSeries = (t) => { const m = String(t || "").match(/(\d+)\s*(?:[–-]\s*(\d+))?\s*(?:series|[x×])/i); return m ? +(m[2] || m[1]) : 3; };

// =============================================================== DESCANSO (js/descanso.js)
export const pararTimer = pararDescanso;

// =============================================================== CALCULADORA DE DISCOS
const BARRAS = [[20, "Barra olímpica (20 kg)"], [15, "Barra de 15 kg"], [10, "Barra corta (10 kg)"], [0, "Sin barra (prensa, máquina)"]];
export function hojaDiscos(kg0 = 60) {
  const est = { total: kg0 > 0 ? kg0 : 60, barra: D.db.ajustes.barra ?? 20, tengo: D.db.ajustes.discos || DISCOS.map((d) => d.kg) };
  const h = hoja({
    titulo: "Qué discos poner",
    clase: "hoja-discos",
    cuerpo: `<div class="gramos grande-kg">
        <button class="icono" type="button" data-mm="-2.5" aria-label="2,5 kilos menos">${icono("menos")}</button>
        <label><input id="d-total" inputmode="decimal" value="${fmtNum(est.total)}" aria-label="Peso total"><span>kg</span></label>
        <button class="icono" type="button" data-mm="2.5" aria-label="2,5 kilos más">${icono("mas")}</button></div>
      <label class="campo"><span>Barra</span><select id="d-barra">${BARRAS.map(([v, t]) => `<option value="${v}" ${v === est.barra ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <div id="d-res"></div>
      <div class="campo"><span class="etq">Discos que hay en tu gym</span><div class="chips envuelve" id="d-tengo">${DISCOS.map((d) => `<button type="button" class="chip ${est.tengo.includes(d.kg) ? "on" : ""}" data-kg="${d.kg}" aria-pressed="${est.tengo.includes(d.kg)}">${String(d.kg).replace(".", ",")}</button>`).join("")}</div></div>`,
  });
  const el = h.el;
  const pintar = () => {
    const r = calcularDiscos(est.total, est.barra, est.tengo);
    const res = $("#d-res", el);
    if (r.error) { res.innerHTML = `<p class="aviso">${r.error}.</p>`; return; }
    const lado = r.lado;
    const kgD = (k) => String(k).replace(".", ",");
    const txt = lado.length ? lado.map((d) => kgD(d.kg)).join(" + ") : "Nada: solo la barra";
    res.innerHTML = `<div class="barra-vis" aria-hidden="true">
        <i class="eje"></i>${lado.map((d) => `<i class="disco-v" style="--c:${d.c};--h:${30 + Math.min(70, d.kg * 2.6)}%;--w:${d.kg >= 10 ? 15 : d.kg >= 2.5 ? 10 : 7}px"></i>`).join("")}<i class="tope"></i></div>
      <p class="por-lado"><span class="etq">En cada lado</span><b class="num">${esc(txt)}</b></p>
      ${r.sobra ? `<p class="aviso">Con esos discos no llegas justo: te sobran ${fmtNum(r.sobra)} kg. Pon ${fmtNum(est.total - r.sobra)} kg o añade discos pequeños.</p>` : ""}`;
  };
  pintar();
  el.addEventListener("input", (e) => { if (e.target.id === "d-total") { est.total = parseNum(e.target.value); pintar(); } });
  el.addEventListener("change", (e) => { if (e.target.id === "d-barra") { est.barra = +e.target.value; D.db.ajustes.barra = est.barra; D.guardar(); pintar(); } });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.mm) { est.total = Math.max(0, est.total + +b.dataset.mm); $("#d-total", el).value = fmtNum(est.total); pintar(); }
    if (b.dataset.kg) {
      const k = +b.dataset.kg;
      est.tengo = est.tengo.includes(k) ? est.tengo.filter((x) => x !== k) : [...est.tengo, k];
      b.classList.toggle("on"); b.setAttribute("aria-pressed", String(est.tengo.includes(k)));
      D.db.ajustes.discos = est.tengo; D.guardar(); pintar();
    }
  });
}

// =============================================================== TÉCNICA
export function abrirTecnica(id) {
  const e = D.ej(id);
  let visor = null;
  const lista = (arr) => arr.map((m) => D.MUSCULOS[m] || m).join(", ");
  const h = hoja({
    titulo: esc(e.nombre), ancho: true,
    cuerpo: `
      <div class="visor" id="visor-t"></div>
      <div class="musc">
        ${e.musculos.p.length ? `<div class="fila p"><i></i><span><b>Trabaja sobre todo:</b> ${esc(lista(e.musculos.p))}</span></div>` : ""}
        ${e.musculos.s.length ? `<div class="fila s"><i></i><span><b>También:</b> ${esc(lista(e.musculos.s))}</span></div>` : ""}
        ${e.equipo ? `<div class="suave peq">Material: ${esc(e.equipo)}</div>` : ""}
        ${e.asistido ? `<div class="suave peq">Apuntas la ayuda de la máquina: mejorar es necesitar menos kilos.</div>` : ""}
      </div>
      ${e.pasos.length ? `<h3 class="st">Cómo se hace</h3><ol class="pasos">${e.pasos.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>` : ""}
      ${e.notas ? `<h3 class="st">Mis notas</h3><p class="texto">${esc(e.notas)}</p>` : ""}
      ${e.consejos.length ? `<h3 class="st">Consejos</h3><ul class="puntos">${e.consejos.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
      ${e.errores.length ? `<h3 class="st">Errores típicos</h3><ul class="puntos mal">${e.errores.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}
      ${e.ref ? `<div class="caja-ref">Referencia: <b>${esc(e.ref)}</b></div>` : ""}
      <div class="botonera">
        <a class="btn sec" href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.yt || e.nombre + " técnica")}" target="_blank" rel="noopener">${icono("video")} Ver vídeos</a>
        <button class="btn sec" type="button" data-prog>${icono("stats")} Mi progreso</button>
        ${e.propio ? `<button class="btn sec" type="button" data-editar>${icono("lapiz")} Editar</button><button class="btn peligro" type="button" data-borrar>${icono("papelera")} Borrar</button>` : ""}
      </div>`,
    alAbrir: (el) => { visor = montarVisor($("#visor-t", el), D.anim(id), e.musculos); },
    alCerrar: () => visor && visor.destruir(),
  });
  h.el.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-prog")) { h.cerrar(); nav.ir("stats/ej/" + id); }
    if (b.hasAttribute("data-editar")) { h.cerrar(); setTimeout(() => editorEjercicio(id), 200); }
    if (b.hasAttribute("data-borrar")) {
      const n = D.fechasDe(id).length;
      if (await confirmar(`Se borrará <b>${esc(e.nombre)}</b> de tus rutinas.${n ? ` Tus series apuntadas (${n} días) se quedan guardadas.` : ""}`, { ok: "Borrar", peligro: true })) {
        D.borrarPropio(id); h.cerrar(); toast("Ejercicio borrado"); nav.refrescar();
      }
    }
  });
}

// =============================================================== SELECTOR DE EJERCICIOS
function filtrar(lista, txt, grupo) {
  const q = norm(txt);
  return lista.filter((e) => {
    if (grupo === "mios" && !e.propio) return false;
    if (grupo !== "todos" && grupo !== "mios" && e.grupo !== grupo) return false;
    if (!q) return true;
    const pal = norm([e.nombre, e.equipo, ...(e.musculos.p || []).map((m) => D.MUSCULOS[m]), ...(e.musculos.s || []).map((m) => D.MUSCULOS[m])].join(" "));
    return q.split(/\s+/).every((w) => pal.includes(w));
  });
}
function chipsGrupo(sel) {
  return `<div class="chips" role="group" aria-label="Filtrar por grupo">
    ${[["todos", "Todos"], ...D.GRUPOS.map((g) => [g.id, g.nombre]), ...(D.idsPropios().length ? [["mios", "Míos"]] : [])]
      .map(([k, t]) => `<button type="button" class="chip ${k === sel ? "on" : ""}" data-g="${k}" aria-pressed="${k === sel}">${t}</button>`).join("")}
  </div>`;
}

function selector({ titulo, multiple = true, yaEstan = [], alElegir }) {
  let g = "todos", q = "";
  const elegidos = new Set();
  const h = hoja({
    titulo: esc(titulo),
    cuerpo: `<div class="buscador">${icono("buscar")}<input type="search" placeholder="Buscar por nombre o músculo" aria-label="Buscar ejercicio"></div>
      <div class="sel-chips"></div><div class="sel-lista" style="margin-top:10px"></div>
      <div class="acciones pie-hoja"><button class="btn" type="button" data-ok disabled>Añadir</button></div>`,
  });
  const el = h.el;
  const pintar = () => {
    $(".sel-chips", el).innerHTML = chipsGrupo(g);
    const lista = filtrar(D.todos(), q, g);
    $(".sel-lista", el).innerHTML = lista.length ? lista.map((e) => {
      const on = elegidos.has(e.id), ya = yaEstan.includes(e.id);
      return `<button type="button" class="item-ed sel-item" data-id="${esc(e.id)}" aria-pressed="${on}" data-on="${on}">
        ${D.fig(e.id, "fig-sel")}<span><span class="nom">${esc(e.nombre)}</span><br><span class="peq suave">${esc((e.musculos.p || []).map((m) => D.MUSCULOS[m]).join(", ") || "Sin músculos marcados")}${ya ? " (ya está)" : ""}</span></span>
        <span class="icono peq marca-sel" aria-hidden="true">${icono(on ? "ok" : "mas")}</span></button>`;
    }).join("") : `<div class="vacio"><b>No encuentro ese ejercicio</b>Puedes crearlo tú en la pestaña Ejercicios.</div>`;
    const ok = $("[data-ok]", el);
    ok.disabled = !elegidos.size;
    ok.textContent = elegidos.size > 1 ? `Añadir ${elegidos.size} ejercicios` : "Añadir";
  };
  pintar();
  $("input[type=search]", el).addEventListener("input", (ev) => { q = ev.target.value; pintar(); });
  el.addEventListener("click", (ev) => {
    const c = ev.target.closest("[data-g]");
    if (c) { g = c.dataset.g; return pintar(); }
    const it = ev.target.closest(".sel-item");
    if (it) {
      const id = it.dataset.id;
      if (!multiple) { h.cerrar(); return alElegir([id]); }
      elegidos.has(id) ? elegidos.delete(id) : elegidos.add(id);
      return pintar();
    }
    if (ev.target.closest("[data-ok]")) { h.cerrar(); alElegir([...elegidos]); }
  });
}

// =============================================================== RUTINAS
function pintarRutinas(cont) {
  const rs = D.db.rutinas;
  cont.innerHTML = `
    <p class="texto" style="margin-top:14px">Tus días de entreno. Cada día, en Entrenar, eliges cuál toca (la app te propone la siguiente).</p>
    ${rs.length ? rs.map((r, i) => `<button type="button" class="tarjeta rut" data-r="${esc(r.id)}">
        <span class="em num">${String(i + 1).padStart(2, "0")}</span>
        <span class="col"><h3>${esc(r.nombre)}</h3><span class="peq suave">${r.ejercicios.length} ejercicios</span>
          <span class="tira">${r.ejercicios.slice(0, 6).map((x) => D.fig(x.id)).join("")}</span></span>
        <span class="icono peq" aria-hidden="true">${icono("der")}</span></button>`).join("")
      : `<div class="vacio"><b>No tienes rutinas</b>Crea una con los ejercicios que haces.</div>`}
    <button class="btn ancho" type="button" data-nueva style="margin-top:12px">${icono("mas")} Nueva rutina</button>`;
  cont.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.r) editorRutina(D.rutina(b.dataset.r));
    if (b.hasAttribute("data-nueva")) editorRutina(null);
  };
}

function editorRutina(r) {
  const nueva = !r;
  const bor = r ? JSON.parse(JSON.stringify(r)) : { id: D.nuevaRutinaId(), nombre: "", emoji: "🔥", ejercicios: [] };
  const h = hoja({
    titulo: nueva ? "Nueva rutina" : "Editar rutina",
    cuerpo: `<label class="campo"><span>Nombre</span><input id="r-nombre" maxlength="24" value="${esc(bor.nombre)}" placeholder="Ej.: Pierna y glúteo"></label>
      <div class="campo"><span class="etq">Ejercicios (en el orden en que los haces)</span><div class="lista-ed"></div>
      <button class="btn sec ancho" type="button" data-add style="margin-top:10px">${icono("mas")} Añadir ejercicios</button></div>
      <div class="acciones">${nueva ? "" : `<button class="btn sec" type="button" data-borrar>Borrar</button>`}<button class="btn" type="button" data-guardar>Guardar</button></div>`,
  });
  const el = h.el;
  const pintarLista = () => {
    $(".lista-ed", el).innerHTML = bor.ejercicios.length ? bor.ejercicios.map((x, i) => {
      const e = D.ej(x.id);
      return `<div class="item-ed" data-i="${i}">${D.fig(x.id)}
        <div><div class="nom">${esc(e.nombre)}</div><input data-obj value="${esc(x.obj || "")}" placeholder="${esc(e.ref || "Series y reps, ej.: 3×10")}" aria-label="Objetivo de ${esc(e.nombre)}"></div>
        <div class="botones">
          <button class="icono peq" type="button" data-mv="-1" aria-label="Subir" ${i === 0 ? "disabled" : ""}>${icono("arriba")}</button>
          <button class="icono peq" type="button" data-mv="1" aria-label="Bajar" ${i === bor.ejercicios.length - 1 ? "disabled" : ""}>${icono("abajo")}</button>
          <button class="icono peq" type="button" data-qu aria-label="Quitar">${icono("x")}</button>
        </div></div>`;
    }).join("") : `<div class="vacio" style="padding:14px">Todavía no hay ejercicios.</div>`;
  };
  pintarLista();
  el.addEventListener("input", (ev) => {
    if (ev.target.id === "r-nombre") bor.nombre = ev.target.value;
    if (ev.target.hasAttribute("data-obj")) bor.ejercicios[+ev.target.closest(".item-ed").dataset.i].obj = ev.target.value;
  });
  el.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    const it = b.closest(".item-ed");
    if (it && b.dataset.mv) {
      const i = +it.dataset.i, j = i + +b.dataset.mv;
      [bor.ejercicios[i], bor.ejercicios[j]] = [bor.ejercicios[j], bor.ejercicios[i]];
      return pintarLista();
    }
    if (it && b.hasAttribute("data-qu")) { bor.ejercicios.splice(+it.dataset.i, 1); return pintarLista(); }
    if (b.hasAttribute("data-add")) {
      return selector({ titulo: "Añadir a la rutina", yaEstan: bor.ejercicios.map((x) => x.id), alElegir: (ids) => {
        for (const id of ids) if (!bor.ejercicios.some((x) => x.id === id)) bor.ejercicios.push({ id, obj: "" });
        pintarLista();
      } });
    }
    if (b.hasAttribute("data-guardar")) {
      bor.nombre = bor.nombre.trim();
      if (!bor.nombre) { toast("Ponle un nombre a la rutina"); $("#r-nombre", el).focus(); return; }
      D.guardarRutina(bor); h.cerrar(); toast(nueva ? "Rutina creada" : "Rutina guardada"); nav.refrescar();
    }
    if (b.hasAttribute("data-borrar")) {
      if (await confirmar(`Se borrará la rutina <b>${esc(bor.nombre || r.nombre)}</b>. Tus series apuntadas no se borran.`, { ok: "Borrar", peligro: true })) {
        D.borrarRutina(bor.id); h.cerrar(); toast("Rutina borrada"); nav.refrescar();
      }
    }
  });
}

// =============================================================== BIBLIOTECA
function pintarBiblioteca(cont) {
  cont.innerHTML = `<div style="margin-top:14px" class="buscador">${icono("buscar")}<input type="search" id="b-q" value="${esc(busqueda)}" placeholder="Buscar por nombre o músculo" aria-label="Buscar ejercicio"></div>
    <div id="b-chips"></div><div class="rejilla" id="b-rej"></div>`;
  const pintar = () => {
    $("#b-chips", cont).innerHTML = chipsGrupo(filtro);
    const lista = filtrar(D.todos(), busqueda, filtro);
    $("#b-rej", cont).innerHTML = `<button type="button" class="carta nueva" data-crear><span class="mas">${icono("mas")}</span><b>Crear ejercicio</b><span class="peq">El tuyo, con su muñeco y sus músculos</span></button>` +
      lista.map((e) => `<button type="button" class="carta" data-id="${esc(e.id)}">
        <span class="img">${D.fig(e.id)}</span>
        <h3>${esc(e.nombre)}</h3>${e.propio ? `<span class="etiqueta-mio">Creado por ti</span>` : ""}
        <p>${esc((e.musculos.p || []).map((m) => D.MUSCULOS[m]).join(", "))}</p></button>`).join("") +
      (lista.length ? "" : `<div class="vacio" style="grid-column:1/-1"><b>No hay resultados</b>Prueba con otra palabra o crea el ejercicio.</div>`);
  };
  pintar();
  $("#b-q", cont).addEventListener("input", (e) => { busqueda = e.target.value; pintar(); });
  cont.onclick = (e) => {
    const c = e.target.closest("[data-g]");
    if (c) { filtro = c.dataset.g; return pintar(); }
    const b = e.target.closest("button");
    if (!b) return;
    if (b.hasAttribute("data-crear")) return editorEjercicio(null);
    if (b.dataset.id) abrirTecnica(b.dataset.id);
  };
}

// =============================================================== CREAR / EDITAR EJERCICIO
function editorEjercicio(id) {
  const ant = id ? D.db.propios[id] : null;
  const d = ant ? { nombre: ant.nombre, grupo: ant.grupo, parecido: ant.parecido || "", p: [...ant.musculos.p], s: [...ant.musculos.s], equipo: ant.equipo || "", tipo: ant.asistido ? "asistido" : ant.unidad === "s" ? "s" : "normal", notas: ant.notas || "" }
    : { nombre: "", grupo: filtro !== "todos" && filtro !== "mios" ? filtro : "pierna", parecido: "", p: [], s: [], equipo: "", tipo: "normal", notas: "" };
  let visor = null;
  const opcionesParecido = D.GRUPOS.map((g) => `<optgroup label="${esc(g.nombre)}">${D.idsBiblio().filter((x) => D.ej(x).grupo === g.id).map((x) => `<option value="${x}" ${x === d.parecido ? "selected" : ""}>${esc(D.ej(x).nombre)}</option>`).join("")}</optgroup>`).join("");
  const chipsMus = (k) => Object.entries(D.MUSCULOS).map(([m, t]) => `<button type="button" class="chip ${d[k].includes(m) ? (k === "p" ? "on" : "on2") : ""}" data-m="${m}" data-k="${k}" aria-pressed="${d[k].includes(m)}">${t}</button>`).join("");
  const h = hoja({
    titulo: id ? "Editar ejercicio" : "Crear ejercicio", ancho: true,
    cuerpo: `<div class="visor" id="visor-c" style="max-height:34dvh;max-width:34dvh"></div>
      <label class="campo"><span>Nombre</span><input id="c-nombre" maxlength="40" value="${esc(d.nombre)}" placeholder="Ej.: Press militar con barra"></label>
      <div class="dos">
        <label class="campo"><span>Grupo</span><select id="c-grupo">${D.GRUPOS.map((g) => `<option value="${g.id}" ${g.id === d.grupo ? "selected" : ""}>${g.nombre}</option>`).join("")}</select></label>
        <label class="campo"><span>Movimiento del muñeco</span><select id="c-parecido"><option value="">Quieto</option>${opcionesParecido}</select></label>
      </div>
      <div class="campo"><span class="etq">Músculos que trabaja más (neón)</span><div class="chips envuelve" id="c-p">${chipsMus("p")}</div></div>
      <div class="campo"><span class="etq">Músculos que ayudan (neón suave)</span><div class="chips envuelve" id="c-s">${chipsMus("s")}</div></div>
      <label class="campo"><span>Material (opcional)</span><input id="c-equipo" maxlength="40" value="${esc(d.equipo)}" placeholder="Ej.: Barra, polea, máquina…"></label>
      <div class="campo"><span class="etq">Cómo lo apuntas</span>
        <div class="seg" id="c-tipo">${[["normal", "Kilos y reps"], ["asistido", "Asistido"], ["s", "Segundos"]].map(([k, t]) => `<button type="button" data-t="${k}" aria-pressed="${k === d.tipo}">${t}</button>`).join("")}</div>
        <p class="peq suave" id="c-tipo-ayuda" style="margin:6px 0 0"></p></div>
      <label class="campo"><span>Notas (opcional)</span><textarea id="c-notas" maxlength="400" placeholder="Ajustes de la máquina, agarre, lo que te sirva…">${esc(d.notas)}</textarea></label>
      <div class="acciones"><button class="btn" type="button" data-guardar>${id ? "Guardar cambios" : "Crear ejercicio"}</button></div>`,
    alAbrir: (el) => { visor = montarVisor($("#visor-c", el), d.parecido || "neutro", { p: d.p, s: d.s }); },
    alCerrar: () => visor && visor.destruir(),
  });
  const el = h.el;
  const ayuda = () => {
    $("#c-tipo-ayuda", el).textContent = { normal: "Lo normal: kilos y repeticiones.", asistido: "Para máquinas que te ayudan: apuntas la ayuda y mejorar es bajarla.", s: "Para aguantar tiempo, como la plancha." }[d.tipo];
  };
  ayuda();
  el.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t.id === "c-nombre") d.nombre = t.value;
    if (t.id === "c-equipo") d.equipo = t.value;
    if (t.id === "c-notas") d.notas = t.value;
  });
  el.addEventListener("change", (ev) => {
    const t = ev.target;
    if (t.id === "c-grupo") d.grupo = t.value;
    if (t.id === "c-parecido") {
      d.parecido = t.value;
      const ref = d.parecido ? D.ej(d.parecido) : null;
      if (ref && !d.p.length && !d.s.length) {
        d.p = [...ref.musculos.p]; d.s = [...ref.musculos.s];
        $("#c-p", el).innerHTML = chipsMus("p"); $("#c-s", el).innerHTML = chipsMus("s");
        if (!d.equipo) { d.equipo = ref.equipo || ""; $("#c-equipo", el).value = d.equipo; }
        if (ref.grupo) { d.grupo = ref.grupo; $("#c-grupo", el).value = ref.grupo; }
        if (ref.asistido && d.tipo === "normal") { d.tipo = "asistido"; }
      }
      visor && visor.cambiar(d.parecido || "neutro", { p: d.p, s: d.s });
      $$("#c-tipo button", el).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === d.tipo)));
      ayuda();
    }
  });
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.m) {
      const k = b.dataset.k, otro = k === "p" ? "s" : "p", m = b.dataset.m;
      if (d[k].includes(m)) d[k] = d[k].filter((x) => x !== m);
      else { d[k].push(m); d[otro] = d[otro].filter((x) => x !== m); }
      $("#c-p", el).innerHTML = chipsMus("p"); $("#c-s", el).innerHTML = chipsMus("s");
      visor && visor.marcar({ p: d.p, s: d.s });
      return;
    }
    if (b.dataset.t) { d.tipo = b.dataset.t; $$("#c-tipo button", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); ayuda(); return; }
    if (b.hasAttribute("data-guardar")) {
      if (!d.nombre.trim()) { toast("Ponle un nombre"); $("#c-nombre", el).focus(); return; }
      const nuevoId = D.guardarPropio({ ...d, asistido: d.tipo === "asistido", unidad: d.tipo === "s" ? "s" : undefined }, id);
      h.cerrar();
      toast(id ? "Ejercicio guardado" : "Ejercicio creado. Ya puedes añadirlo a tus rutinas");
      if (!id) { filtro = "mios"; busqueda = ""; }
      nav.refrescar();
      return nuevoId;
    }
  });
}
