/* Pestaña Stats: sueño, calorías, cardio, gym, peso y progreso de cada ejercicio. */
import { $, esc, hoy, sumarDias, fmtCorta, fmtLarga, fmtDiaSem, cap, fmtInt, fmtNum, fmtHoras, aDate, lunes, hace, icono } from "./util.js";
import * as D from "./datos.js";
import { grafica } from "./graficas.js";
import { hojaSueno, hojaCardio, hojaPeso } from "./registro.js";
import { RANGOS, SIMETRICO, GRUPOS_SIM, calcularRangos, racha, LOGROS } from "./rangos.js";
import { insignia, medalla } from "./insignias.js";
import { fotosMapa, neonActual } from "./visor.js";

// las gráficas usan el neón que hayas elegido; el resto, blanco y grises
const COL = { get gym() { return neonActual(); }, sueno: "#ffffff", comida: "#ffffff", cardio: "#ffffff", peso: "#ffffff" };
const PARTES = [["", "Progreso"], ["rangos", "Rangos"], ["logros", "Logros"]];
const segPartes = (actual) => `<div class="seg partes" role="group" aria-label="Partes de Stats">${PARTES.map(([k, t]) => `<button type="button" data-parte="${k}" aria-pressed="${k === actual}">${t}</button>`).join("")}</div>`;
let rango = 7;
let ejSel = null;

const media = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const hTxt = (h) => (h > 0 ? fmtHoras(h) : "–");

export function vistaStats(main, sub, nav) {
  const parte = sub === "rangos" || sub === "logros" ? sub : "";
  main.addEventListener("click", (ev) => { const b = ev.target.closest("[data-parte]"); if (b) nav.ir("stats" + (b.dataset.parte ? "/" + b.dataset.parte : "")); });
  if (parte === "rangos") return vistaRangos(main, nav);
  if (parte === "logros") return vistaLogros(main, nav);
  if (sub && sub.startsWith("ej/")) ejSel = sub.slice(3);
  const fin = hoy();
  const dias = D.rango(fin, rango);
  const semanal = rango > 30;
  const entreno = D.diasEntreno();

  // ---- datos por día
  const porDia = dias.map((f) => {
    const s = D.suenoDe(f), t = D.totalesDia(f);
    return { f, sueno: s ? s.horas : null, kcal: t.n ? t.kcal : null, km: D.kmDe(f), min: D.minCardioDe(f), series: D.seriesDelDia(f), gym: entreno.has(f), peso: D.db.pesos[f] ?? null };
  });
  // ---- agrupado por semanas (para 3 meses)
  let puntos = porDia.map((d) => ({ ...d, etq: rango === 7 ? fmtDiaSem(d.f) : String(aDate(d.f).getDate()), etqLarga: cap(fmtLarga(d.f)) }));
  if (semanal) {
    const sem = new Map();
    for (const d of porDia) {
      const l = lunes(d.f);
      if (!sem.has(l)) sem.set(l, []);
      sem.get(l).push(d);
    }
    puntos = [...sem.entries()].map(([l, ds]) => {
      const sv = ds.map((d) => d.sueno).filter((v) => v !== null), kv = ds.map((d) => d.kcal).filter((v) => v !== null);
      const pv = ds.map((d) => d.peso).filter((v) => v !== null);
      return {
        f: l, etq: fmtCorta(l), etqLarga: `Semana del ${fmtCorta(l)}`,
        sueno: sv.length ? media(sv) : null, kcal: kv.length ? media(kv) : null,
        km: ds.reduce((a, d) => a + d.km, 0), min: ds.reduce((a, d) => a + d.min, 0),
        series: ds.reduce((a, d) => a + d.series, 0), gym: ds.filter((d) => d.gym).length, peso: pv.length ? pv[pv.length - 1] : null,
      };
    });
  }

  // ---- KPIs del periodo
  const sv = porDia.map((d) => d.sueno).filter((v) => v !== null);
  const kv = porDia.map((d) => d.kcal).filter((v) => v !== null);
  const kmT = porDia.reduce((a, d) => a + d.km, 0), minT = porDia.reduce((a, d) => a + d.min, 0);
  const entT = porDia.filter((d) => d.gym).length;
  const obj = D.db.objetivos, objK = D.objetivoKcal();
  const conDatosEj = D.todos().filter((e) => D.fechasDe(e.id).length).sort((a, b) => D.fechasDe(b.id).slice(-1)[0].localeCompare(D.fechasDe(a.id).slice(-1)[0]));
  if (!ejSel || !conDatosEj.some((e) => e.id === ejSel)) ejSel = ejSel && D.fechasDe(ejSel).length ? ejSel : conDatosEj[0] ? conDatosEj[0].id : null;
  const hayPeso = Object.keys(D.db.pesos).length > 0;
  const usarKm = puntos.some((p) => p.km > 0);

  main.innerHTML = `
    <header class="cab" data-kanji="力"><div><h1>Stats</h1><div class="sub">Cómo vas, sin mentiras</div></div></header>
    ${segPartes("")}
    <div class="seg periodo" role="group" aria-label="Periodo">${[[7, "7 días"], [30, "30 días"], [91, "3 meses"]].map(([v, t]) => `<button type="button" data-r="${v}" aria-pressed="${v === rango}">${t}</button>`).join("")}</div>
    <div class="kpis" style="margin-top:12px">
      <div class="kpi" style="--c:${COL.sueno}"><span class="t"><i></i>Sueño medio</span><b class="num">${sv.length ? esc(fmtHoras(media(sv)).replace(" min", "").replace(" h ", "h ")) : "–"}</b><span>${sv.length} ${sv.length === 1 ? "noche apuntada" : "noches apuntadas"}</span></div>
      <div class="kpi" style="--c:${COL.comida}"><span class="t"><i></i>Calorías al día</span><b class="num">${kv.length ? fmtInt(media(kv)) : "–"}</b><span>${objK ? `objetivo ${fmtInt(objK)}` : `${kv.length} días apuntados`}</span></div>
      <div class="kpi" style="--c:${COL.cardio}"><span class="t"><i></i>Cardio</span><b class="num">${kmT ? `${fmtNum(kmT)} km` : minT ? `${fmtInt(minT)} min` : "–"}</b><span>${kmT && minT ? `${fmtInt(minT)} minutos en total` : "en este periodo"}</span></div>
      <div class="kpi" style="--c:${COL.gym}"><span class="t"><i></i>Entrenos</span><b class="num">${entT}</b><span>días de gym</span></div>
    </div>

    <section class="tarjeta tg"><div class="cabg"><h3 style="--c:${COL.sueno}"><i></i>Sueño</h3><button class="btn-txt" type="button" data-sueno>${icono("mas")} Apuntar</button></div>
      ${sv.length ? `<div id="g-sueno"></div>` : `<div class="vacio"><b>Sin noches apuntadas</b>Apunta a qué hora te acuestas y te levantas.</div>`}</section>

    <section class="tarjeta tg"><div class="cabg"><h3 style="--c:${COL.comida}"><i></i>Calorías${semanal ? " (media al día)" : ""}</h3><button class="btn-txt" type="button" data-ir="comida">Ver comida</button></div>
      ${kv.length ? `<div id="g-kcal"></div>` : `<div class="vacio"><b>Sin comidas apuntadas</b>Apunta lo que comes desde la pestaña Comida.</div>`}</section>

    <section class="tarjeta tg"><div class="cabg"><h3 style="--c:${COL.cardio}"><i></i>Cardio${usarKm ? " (km)" : " (minutos)"}</h3><button class="btn-txt" type="button" data-cardio>${icono("mas")} Apuntar</button></div>
      ${kmT || minT ? `<div id="g-cardio"></div>` : `<div class="vacio"><b>Sin cardio en este periodo</b>Apunta tus carreras con la distancia y el tiempo.</div>`}</section>

    <section class="tarjeta tg"><div class="cabg"><h3 style="--c:${COL.gym}"><i></i>Gym${semanal ? " (días por semana)" : " (series por día)"}</h3><button class="btn-txt" type="button" data-ir="gym">Entrenar</button></div>
      ${entT ? `<div id="g-gym"></div>` : `<div class="vacio"><b>Sin entrenos en este periodo</b>Las series que apuntes en Gym salen aquí.</div>`}</section>

    <section class="tarjeta tg"><div class="cabg"><h3 style="--c:${COL.peso}"><i></i>Peso corporal</h3><button class="btn-txt" type="button" data-peso>${icono("mas")} Apuntar</button></div>
      ${porDia.some((d) => d.peso !== null) ? `<div id="g-peso"></div>` : `<div class="vacio">${hayPeso ? "No hay pesos en este periodo." : "Apunta tu peso de vez en cuando para ver cómo cambia."}</div>`}</section>

    <div class="seccion" id="prog-ej"><h2>Progreso por ejercicio</h2></div>
    ${conDatosEj.length ? `<section class="tarjeta">
      <label class="campo"><span class="sr">Ejercicio</span><select id="s-ej">${conDatosEj.map((e) => `<option value="${esc(e.id)}" ${e.id === ejSel ? "selected" : ""}>${esc(e.nombre)}</option>`).join("")}</select></label>
      <div id="ej-det"></div></section>` : `<div class="tarjeta vacio"><b>Aún no hay series</b>Cuando apuntes tus entrenos verás aquí cómo subes de peso.</div>`}`;

  const graficas = [];
  const pinta = (id, o) => { const c = $("#" + id, main); if (c) graficas.push(grafica(c, o)); };
  pinta("g-sueno", { tipo: "barras", nombre: "Horas de sueño", color: COL.sueno, objetivo: { v: obj.sueno, txt: `Objetivo ${fmtNum(obj.sueno)} h` }, fmtEje: (v) => `${fmtNum(v)} h`,
    datos: puntos.map((p) => ({ etq: p.etq, etqLarga: p.etqLarga, v: p.sueno, txt: hTxt(p.sueno) })) });
  pinta("g-kcal", { tipo: "barras", nombre: "Calorías", color: COL.comida, objetivo: objK ? { v: objK, txt: `Objetivo ${fmtInt(objK)}` } : null, fmtEje: (v) => fmtInt(v),
    datos: puntos.map((p) => ({ etq: p.etq, etqLarga: p.etqLarga, v: p.kcal, txt: p.kcal === null ? "Sin apuntar" : `${fmtInt(p.kcal)} kcal` })) });
  pinta("g-cardio", { tipo: "barras", nombre: usarKm ? "Kilómetros" : "Minutos", color: COL.cardio,
    objetivo: semanal && usarKm && obj.kmSemana ? { v: obj.kmSemana, txt: `Objetivo ${fmtNum(obj.kmSemana)} km` } : null,
    fmtEje: (v) => fmtNum(v),
    datos: puntos.map((p) => ({ etq: p.etq, etqLarga: p.etqLarga, v: usarKm ? p.km : p.min, txt: usarKm ? `${fmtNum(p.km)} km${p.min ? `, ${fmtInt(p.min)} min` : ""}` : `${fmtInt(p.min)} min` })) });
  pinta("g-gym", semanal
    ? { tipo: "barras", nombre: "Días de gym", color: COL.gym, objetivo: obj.entrenosSemana ? { v: obj.entrenosSemana, txt: `Objetivo ${obj.entrenosSemana}` } : null, fmtEje: (v) => fmtInt(v),
        datos: puntos.map((p) => ({ etq: p.etq, etqLarga: p.etqLarga, v: p.gym, txt: `${p.gym} ${p.gym === 1 ? "día" : "días"}, ${p.series} series` })) }
    : { tipo: "barras", nombre: "Series", color: COL.gym, fmtEje: (v) => fmtInt(v),
        datos: puntos.map((p) => ({ etq: p.etq, etqLarga: p.etqLarga, v: p.series, txt: p.series ? `${p.series} series` : "Descanso" })) });
  pinta("g-peso", { tipo: "linea", nombre: "Peso", color: COL.peso, fmtEje: (v) => fmtNum(v),
    datos: puntos.map((p) => ({ etq: p.etq, etqLarga: p.etqLarga, v: p.peso, txt: p.peso === null ? "" : `${fmtNum(p.peso)} kg` })) });

  // ---- progreso de un ejercicio
  let gEj = null;
  const pintarEj = () => {
    if (gEj) { gEj.destruir(); gEj = null; }
    const cont = $("#ej-det", main);
    if (!cont || !ejSel) return;
    const e = D.ej(ejSel);
    const fs = D.fechasDe(ejSel);
    const r = D.records(ejSel);
    const seg = e.unidad === "s";
    const sinPeso = !e.asistido && !(r.maxKg > 0);
    const datos = fs.slice(-30).map((f) => {
      const arr = D.series(ejSel, f);
      let v, txt;
      if (e.asistido) { const m = D.mejorSerie(arr, true); v = m ? m.kg : null; txt = m ? `Ayuda ${fmtNum(m.kg)} kg × ${m.reps}` : ""; }
      else if (sinPeso) { v = Math.max(...arr.map((s) => s.reps)); txt = `${v} ${seg ? "s" : "reps"}`; }
      else { const m = D.mejorSerie(arr, false); v = Math.round(Math.max(...arr.map((s) => D.e1rm(s.kg, s.reps))) * 10) / 10; txt = `${fmtNum(v)} kg (mejor serie ${fmtNum(m.kg)}×${m.reps})`; }
      return { etq: fmtCorta(f), etqLarga: cap(fmtLarga(f)), v, txt };
    });
    const qué = e.asistido ? "Ayuda que necesitas (menos es mejor)" : sinPeso ? (seg ? "Segundos de tu mejor serie" : "Repeticiones de tu mejor serie") : "Fuerza estimada (1RM)";
    cont.innerHTML = `
      <div class="recs">
        ${e.asistido ? `<div class="rec"><span>Menos ayuda</span><b class="num">${r.minKg !== null ? `${fmtNum(r.minKg)} kg` : "–"}</b></div>`
          : r.maxKg > 0 ? `<div class="rec"><span>Más peso</span><b class="num">${fmtNum(r.maxKg)} kg × ${r.maxKgReps}</b></div><div class="rec"><span>1RM estimado</span><b class="num">${fmtNum(r.maxE1)} kg</b></div>` : ""}
        <div class="rec"><span>Más ${seg ? "segundos" : "repeticiones"} en una serie</span><b class="num">${r.maxReps}</b></div>
        <div class="rec"><span>Días entrenado</span><b class="num">${fs.length}</b></div>
      </div>
      <p class="peq suave" style="margin:14px 0 4px">${esc(qué)}</p>
      <div id="g-ej"></div>
      ${!e.asistido && !sinPeso ? `<p class="peq suave">El 1RM estimado es el peso que, en teoría, podrías levantar una sola vez. Sirve para comparar días con distintas repeticiones.</p>` : ""}
      <div class="seccion" style="margin-top:18px"><h2 style="font-size:19px">Historial</h2></div>
      <div class="hist">${fs.slice(-12).reverse().map((f) => `<div class="h"><span>${esc(cap(fmtCorta(f)))} <span class="suave">(${esc(hace(f))})</span></span><b>${esc(D.series(ejSel, f).map((s) => (s.kg > 0 ? `${fmtNum(s.kg)}×${s.reps}` : `${s.reps}${seg ? " s" : ""}`)).join(", "))}</b></div>`).join("")}</div>`;
    const g = $("#g-ej", cont);
    if (datos.length) gEj = grafica(g, { tipo: "linea", nombre: qué, colFecha: "Día", color: COL.gym, fmtEje: (v) => fmtNum(v), datos });
  };
  pintarEj();

  main.onclick = (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.r) { rango = +b.dataset.r; return nav.refrescar(); }
    if (b.dataset.ir) return nav.ir(b.dataset.ir);
    if (b.hasAttribute("data-sueno")) return hojaSueno();
    if (b.hasAttribute("data-cardio")) return hojaCardio();
    if (b.hasAttribute("data-peso")) return hojaPeso();
  };
  main.onchange = (ev) => { if (ev.target.id === "s-ej") { ejSel = ev.target.value; pintarEj(); } };
  if (sub && sub.startsWith("ej/")) setTimeout(() => { const s = $("#prog-ej", main); s && s.scrollIntoView({ block: "start" }); }, 50);
  return () => { graficas.forEach((g) => g.destruir()); gEj && gEj.destruir(); };
}

// =============================================================== RANGOS
const ORDEN_MUS = [
  ["Pierna", ["cuadriceps", "isquios", "gluteos", "gluteoMedio", "aductores", "gemelos"]],
  ["Torso", ["pecho", "dorsales", "espaldaMedia", "trapecio", "lumbares"]],
  ["Brazos y hombro", ["hombros", "biceps", "triceps", "antebrazos"]],
  ["Core", ["abdomen"]],
];
// ejercicio de la biblioteca para medir un músculo que aún no tiene datos
const PARA_MEDIR = { cuadriceps: "press-piernas", isquios: "curl-femoral", gluteos: "hip-thrust", gluteoMedio: "abduccion", aductores: "aduccion", gemelos: "gemelos", pecho: "press-pecho", dorsales: "jalon-pecho", espaldaMedia: "remo-sentado", trapecio: "press-hombro", lumbares: "extension-espalda", hombros: "press-hombro", biceps: "curl-biceps", triceps: "triceps-polea", antebrazos: "curl-martillo", abdomen: "plancha" };
let fotosCache = { clave: "", fotos: null };

function vistaRangos(main, nav) {
  const rg = calcularRangos();
  const colores = Object.fromEntries(Object.entries(rg.musculos).map(([m, v]) => [m, v.rango.c]));
  const g = rg.general;
  main.innerHTML = `
    <header class="cab" data-kanji="位"><div><h1>Rangos</h1><div class="sub">Tu fuerza por músculo, comparada con tu peso</div></div></header>
    ${segPartes("rangos")}
    ${rg.faltaPeso ? `<div class="tarjeta vacio"><b>Necesito tu peso</b>Los rangos comparan lo que levantas con lo que pesas.<button class="btn" type="button" data-peso style="margin-top:12px">Apuntar mi peso</button></div>` : `
    <section class="rango-general">
      ${g ? insignia(rg.simetrico ? 0 : g.nivel, { tam: 104, simetrico: rg.simetrico }) : insignia(0, { tam: 104, apagado: true })}
      <div class="col">
        <span class="etq">Tu rango general</span>
        <h2 style="--c:${g ? g.rango.c : "#777"}">${g ? esc(g.rango.nombre) : "Sin rango"}</h2>
        ${rg.simetrico ? `<p class="simetrico-si">Título <b>Simétrico</b>: todo el cuerpo compensado.</p>` : g ? `<p class="peq suave">Para el título <b>Simétrico</b>: Plata o más en pierna, pecho, espalda, hombro, brazos y core, sin más de un rango de diferencia.</p>` : `<p class="peq suave">Entrena y apunta tus series: aquí aparece tu nivel.</p>`}
      </div>
    </section>
    <section class="mapa-rangos" aria-label="Mapa del cuerpo por rangos">
      <div class="mapa" id="r-mapa"><div class="cargando"><span class="girando" aria-hidden="true"></span>Pintando tu cuerpo…</div></div>
      <div class="leyenda-rangos">${RANGOS.map((r, i) => `<span>${insignia(i, { tam: 26 })}<small>${esc(r.nombre)}</small></span>`).join("")}</div>
    </section>
    ${ORDEN_MUS.map(([titulo, ms]) => `<div class="seccion"><h2>${esc(titulo)}</h2></div>
      <section class="lista-rangos">${ms.map((m) => {
        const v = rg.musculos[m];
        if (!v) return `<div class="fila-rango vacia">${insignia(0, { tam: 40, apagado: true })}<div class="col"><b>${esc(D.MUSCULOS[m])}</b><span class="peq suave">Sin datos. Para medirlo: ${esc(D.ej(PARA_MEDIR[m]).nombre)}.</span></div></div>`;
        const sig = v.siguiente;
        const ini = v.rango.s, fin = sig ? sig.rango.s : ini + 0.25;
        const pct = Math.max(4, Math.min(100, ((v.s - ini) / (fin - ini)) * 100));
        return `<div class="fila-rango">${insignia(v.nivel, { tam: 40 })}
          <div class="col"><div class="fila entre"><b>${esc(D.MUSCULOS[m])}</b><span class="nombre-rango" style="--c:${v.rango.c}">${esc(v.rango.nombre)}</span></div>
            <div class="prog fino" style="--c:${v.rango.c}"><i style="width:${pct}%"></i></div>
            <span class="peq suave">${sig ? `Para ${esc(sig.rango.nombre)}: ${esc(sig.txt)}` : "Rango máximo. Bestia."}${v.sec ? " (medido con un ejercicio donde hace de apoyo)" : ""}</span></div></div>`;
      }).join("")}</section>`).join("")}
    <p class="peq suave nota-rangos">Se usa tu mejor serie de los últimos 4 meses (1RM estimado) dividida entre tu peso. Las referencias son orientativas y redondas: cada máquina pesa distinto, así que tómalo como un juego para picarte contigo mismo.</p>`}`;

  main.addEventListener("click", (ev) => { if (ev.target.closest("[data-peso]")) hojaPeso(); });
  // mapa: fotos del muñeco con cada músculo de su color (se guardan mientras no cambie nada)
  const cont = $("#r-mapa", main);
  if (cont) {
    const clave = JSON.stringify(colores) + neonActual();
    const poner = (f) => { cont.innerHTML = `<figure><img src="${f.delante}" alt="Músculos de delante coloreados por rango"><figcaption>Delante</figcaption></figure><figure><img src="${f.detras}" alt="Músculos de detrás coloreados por rango"><figcaption>Detrás</figcaption></figure>`; };
    if (fotosCache.clave === clave && fotosCache.fotos) poner(fotosCache.fotos);
    else fotosMapa(colores).then((f) => { fotosCache = { clave, fotos: f }; if (cont.isConnected) poner(f); })
      .catch(() => { cont.innerHTML = `<p class="peq suave">Este navegador no puede dibujar el muñeco 3D. Abajo tienes cada músculo con su rango.</p>`; });
  }
  return null;
}

// =============================================================== LOGROS
function vistaLogros(main, nav) {
  const ra = racha();
  const ya = D.db.logros;
  const hechos = LOGROS.filter((l) => ya[l.id]).length;
  main.innerHTML = `
    <header class="cab" data-kanji="誉"><div><h1>Logros</h1><div class="sub">${hechos} de ${LOGROS.length} conseguidos</div></div></header>
    ${segPartes("logros")}
    <section class="racha-grande ${ra.semanas ? "" : "cero"}">
      ${icono("llama")}
      <div><b class="num">${ra.semanas}</b><span>${ra.semanas === 1 ? "semana seguida" : "semanas seguidas"} cumpliendo tu objetivo de ${ra.objetivo} ${ra.objetivo === 1 ? "entreno" : "entrenos"}</span></div>
      <div class="racha-datos"><span>Esta semana <b class="num">${ra.estaSemana}/${ra.objetivo}</b></span><span>Tu mejor racha <b class="num">${ra.mejor}</b></span></div>
    </section>
    <div class="logros">${LOGROS.map((l) => `<div class="logro ${ya[l.id] ? "si" : "no"}">${medalla(l, !!ya[l.id])}
      <div class="col"><b>${esc(l.nombre)}</b><span class="peq">${esc(l.txt)}</span>${ya[l.id] ? `<span class="peq fecha">${ya[l.id] === "antes" ? "Ya lo tenías" : esc(cap(fmtCorta(ya[l.id])))}</span>` : ""}</div></div>`).join("")}</div>`;
  return null;
}
