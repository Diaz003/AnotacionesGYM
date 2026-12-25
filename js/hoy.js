/* Pestaña Hoy: la frase del día, tu racha, lo que toca y consejos con tus datos. */
import { $, esc, hoy, fmtLarga, cap, fmtInt, fmtNum, fmtHoras, icono, fmtDiaSem, aDate, fmtCorta, hace } from "./util.js";
import * as D from "./datos.js";
import { hojaSueno, hojaCardio, hojaPeso, listaCardio } from "./registro.js";
import { abrirAnadir } from "./comida.js";
import { frase, consejos, consejoDelDia } from "./coach.js";
import { racha, calcularRangos } from "./rangos.js";
import { insignia } from "./insignias.js";

export const HEROES = ["press-banca", "sentadilla", "dominadas-asistidas", "curl-biceps", "peso-muerto", "zancadas", "remo-sentado", "press-hombro"];
export const heroeDelDia = (f = hoy()) => HEROES[(aDate(f).getDate() + aDate(f).getMonth() * 3) % HEROES.length];

export function vistaHoy(main, sub, nav) {
  const f = hoy();
  const tot = D.totalesDia(f);
  const obj = D.objetivoMacros();
  const sue = D.suenoDe(f);
  const nSeries = D.seriesDelDia(f);
  const ejs = D.ejerciciosDelDia(f);
  const r = D.rutina(D.rutinaDe(f));
  const cardio = listaCardio(f);
  const km = D.kmDe(f), minC = D.minCardioDe(f);
  const peso = D.pesoActual();
  const fsPeso = Object.keys(D.db.pesos).sort();
  const ultPeso = fsPeso[fsPeso.length - 1];
  const nombre = D.db.perfil.nombre;
  const [txt, kanji] = frase("hoy", true);
  const ra = racha(f);
  const rg = calcularRangos(f);
  const cs = consejos(f).slice(0, 3);
  const volumen = ejs.reduce((a, id) => a + D.series(id, f).reduce((b, s) => b + (s.kg || 0) * (s.reps || 0), 0), 0);
  const heroe = heroeDelDia(f);

  const pct = obj ? Math.min(1, tot.kcal / obj.kcal) : 0;
  const barra = (n, v, o, cls) => `<div class="macro ${cls}"><div class="fila entre"><span>${n}</span><span class="num"><b>${fmtInt(v)}</b>${o ? ` / ${fmtInt(o)} g` : " g"}</span></div>
    <div class="prog"><i style="width:${o ? Math.min(100, (v / o) * 100) : 0}%"></i></div></div>`;

  const sem = D.semanaDe(f);
  const dias = D.diasEntreno();
  const objS = D.db.objetivos;

  main.innerHTML = `
    <section class="heroe" aria-label="Frase del día">
      <div class="heroe-arte" aria-hidden="true">
        <i class="lineas"></i><i class="trama"></i>
        <span class="kanji">${esc(kanji)}</span>
        ${D.figura(`img/heroes/${heroe}.webp`, `img/heroes/${heroe}-m.webp`, "fig-heroe")}
      </div>
      <div class="heroe-txt">
        <p class="saludo">${nombre ? `${esc(nombre)}, ` : ""}${esc(fmtLarga(f))}</p>
        ${D.db.ajustes.frases !== false ? `<h1 class="frase">${esc(txt)}</h1>` : `<h1 class="frase">Hoy</h1>`}
        <button class="racha ${ra.semanas ? "" : "cero"}" type="button" data-ir="stats/logros" aria-label="Tu racha: ${ra.semanas} semanas">
          ${icono("llama")}<b class="num">${ra.semanas}</b><span>${ra.semanas ? `${ra.semanas === 1 ? "semana seguida" : "semanas seguidas"}` : "Empieza tu racha"}<small>${ra.estaSemana}/${ra.objetivo} entrenos esta semana${ra.enJuego && ra.semanas ? " · la racha está en juego" : ""}</small></span>
        </button>
      </div>
    </section>

    <section class="tarjeta toca">
      ${nSeries ? `<div class="fila entre"><div><span class="etq">Hoy has hecho</span><h2>${r ? esc(r.nombre) : "Entreno libre"}</h2></div>${icono("ok")}</div>
          <div class="cifras"><div><b class="num">${nSeries}</b><span>series</span></div><div><b class="num">${ejs.length}</b><span>${ejs.length === 1 ? "ejercicio" : "ejercicios"}</span></div><div><b class="num">${volumen >= 1000 ? fmtNum(volumen / 1000) + " t" : fmtInt(volumen) + " kg"}</b><span>movidos</span></div></div>
          <button class="btn sec ancho" type="button" data-ir="gym">Seguir entrenando</button>`
        : `<span class="etq">Hoy toca</span><h2>${r ? esc(r.nombre) : "Crea tu rutina"}</h2>
          ${r ? `<p class="peq suave">${r.ejercicios.length} ejercicios: ${esc(r.ejercicios.slice(0, 4).map((x) => D.ej(x.id).nombre).join(", "))}${r.ejercicios.length > 4 ? "…" : ""}</p>` : ""}
          <button class="btn ancho" type="button" data-ir="gym">${icono("gym")} Entrenar</button>`}
    </section>

    ${cs.length ? `<section class="coach" aria-label="Consejos">
      ${cs.map((c) => `<${c.ir ? `button type="button" data-ir="${c.ir}"` : "div"} class="consejo"><b>${esc(c.titulo)}</b><span>${esc(c.texto)}</span></${c.ir ? "button" : "div"}>`).join("")}
    </section>` : ""}
    <div class="consejo-dia">${icono("bombilla")}<p>${esc(consejoDelDia(f))}</p></div>

    <section class="tarjeta comida-hoy" aria-label="Comida de hoy">
      <div class="fila entre"><span class="etq">Comida</span><button class="btn-txt" type="button" data-ir="comida">Ver todo</button></div>
      <div class="kcal-hoy">
        <div class="kc"><b class="num">${fmtInt(tot.kcal)}</b><span>${obj ? `de ${fmtInt(obj.kcal)} kcal` : "kcal"}</span></div>
        <div class="prog grande"><i style="width:${pct * 100}%"></i></div>
      </div>
      <div class="macros">${barra("Proteína", tot.p, obj && obj.p, "m-p")}${barra("Hidratos", tot.c, obj && obj.c, "m-c")}${barra("Grasa", tot.g, obj && obj.g, "m-g")}</div>
      <div class="botones-comida"><button class="btn" type="button" data-comida>${icono("buscar")} Añadir comida</button><button class="btn sec" type="button" data-escanear>${icono("codigo")} Escanear</button></div>
    </section>

    <div class="mosaico">
      <button type="button" class="losa ${sue ? "" : "vacia"}" data-sueno>
        <span class="t">${icono("luna")}Sueño</span>
        ${sue ? `<span class="v num">${esc(fmtHoras(sue.horas).replace(" min", "").replace(" h ", "h "))}</span><span class="d">${esc((D.CALIDADES.find((c) => c.v === sue.calidad) || {}).nombre || "")}${sue.calidad ? ", " : ""}${esc(sue.acostarse)} a ${esc(sue.levantarse)}</span>`
          : `<span class="v">Apúntalo</span><span class="d">¿Cómo has dormido?</span>`}
      </button>
      <button type="button" class="losa ${km || minC ? "" : "vacia"}" data-cardio>
        <span class="t">${icono("correr")}Cardio</span>
        ${km || minC ? `<span class="v num">${km ? `${fmtNum(km)}<small>km</small>` : `${fmtInt(minC)}<small>min</small>`}</span><span class="d">${esc(cardio.map((x) => x.t.nombre).join(", "))}</span>`
          : `<span class="v">Nada aún</span><span class="d">Apunta tu carrera</span>`}
      </button>
      <button type="button" class="losa ${peso ? "" : "vacia"}" data-peso>
        <span class="t">${icono("peso")}Peso</span>
        ${peso ? `<span class="v num">${fmtNum(peso)}<small>kg</small></span><span class="d">${ultPeso ? `Apuntado ${esc(hace(ultPeso))}` : "De tu perfil"}</span>`
          : `<span class="v">Apúntalo</span><span class="d">Para tus calorías y rangos</span>`}
      </button>
      <button type="button" class="losa rango-losa ${rg.general ? "" : "vacia"}" data-ir="stats/rangos">
        <span class="t">${icono("escudo")}Rango</span>
        ${rg.general ? `${insignia(rg.general.nivel, { tam: 46 })}<span class="v">${esc(rg.general.rango.nombre)}</span><span class="d">${rg.simetrico ? "Simétrico" : "Tu nivel general"}</span>`
          : `<span class="v">Sin rango</span><span class="d">${rg.faltaPeso ? "Pon tu peso" : "Entrena y aparece"}</span>`}
      </button>
    </div>
    ${cardio.length ? `<div class="lista-cardio">${cardio.map((x) => `<button type="button" class="plato" data-editcardio="${esc(x.c.id)}"><span class="col"><span class="nom">${esc(x.t.nombre)}</span><span class="det">${esc(x.det)}</span></span><span class="k num">${x.c.kcal ? fmtInt(x.c.kcal) : ""}<small>${x.c.kcal ? "kcal" : ""}</small></span></button>`).join("")}</div>` : ""}

    <div class="seccion"><h2>Esta semana</h2><span class="extra">${esc(fmtCorta(sem[0]))} a ${esc(fmtCorta(sem[6]))}</span></div>
    <section class="tarjeta">
      <div class="semana">${sem.map((d) => {
        const s = D.suenoDe(d), g = dias.has(d), c = D.cardioDe(d).length, co = D.comidasDe(d).length;
        const etq = [`${cap(fmtLarga(d))}`, g ? "gym" : "", c ? "cardio" : "", co ? "comida apuntada" : "", s ? `durmió ${fmtHoras(s.horas)}` : ""].filter(Boolean).join(", ");
        return `<div class="dia-s ${d === f ? "hoy" : ""} ${g ? "gym" : ""}" aria-label="${esc(etq)}" role="img">
          <span>${esc(fmtDiaSem(d))}</span><span class="n num">${aDate(d).getDate()}</span>
          <span class="marcas">${c ? `<i class="m-cardio"></i>` : ""}${co ? `<i class="m-comida"></i>` : ""}${s ? `<i class="m-sueno"></i>` : ""}</span></div>`;
      }).join("")}</div>
      <div class="leyenda"><span><i class="m-gym"></i>Gym</span><span><i class="m-cardio"></i>Cardio</span><span><i class="m-comida"></i>Comida</span><span><i class="m-sueno"></i>Sueño</span></div>
      <div class="resumen-sem">
        <div><b class="num">${sem.filter((d) => dias.has(d)).length}/${objS.entrenosSemana}</b><span>entrenos</span></div>
        <div><b class="num">${fmtNum(sem.reduce((a, d) => a + D.kmDe(d), 0))}/${fmtNum(objS.kmSemana)}</b><span>km</span></div>
        <div><b class="num">${(() => { const hs = sem.map((d) => D.suenoDe(d)).filter(Boolean).map((s) => s.horas); return hs.length ? esc(fmtHoras(hs.reduce((a, b) => a + b, 0) / hs.length).replace(" min", "").replace(" h ", "h ")) : "–"; })()}</b><span>sueño medio</span></div>
      </div>
    </section>`;

  main.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.ir) return nav.ir(b.dataset.ir);
    if (b.hasAttribute("data-comida")) return abrirAnadir(f);
    if (b.hasAttribute("data-escanear")) return abrirAnadir(f, undefined, true);
    if (b.hasAttribute("data-sueno")) return hojaSueno(f);
    if (b.hasAttribute("data-cardio")) return hojaCardio(f);
    if (b.hasAttribute("data-peso")) return hojaPeso(f);
    if (b.dataset.editcardio) { const c = D.db.cardio.find((x) => x.id === b.dataset.editcardio); if (c) hojaCardio(c.f, c); }
  };
  return null;
}
