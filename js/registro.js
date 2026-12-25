/* Hojas para apuntar sueño, cardio y peso corporal. */
import { $, $$, esc, hoy, fmtHoras, fmtNum, fmtRitmo, parseNum, toast, hoja, confirmar, icono, uid, nombreDia } from "./util.js";
import * as D from "./datos.js";

const cambio = () => window.dispatchEvent(new CustomEvent("gym:cambio"));

// --------------------------------------------------------------- sueño
export function hojaSueno(f = hoy()) {
  const prev = D.suenoDe(f);
  const ult = D.ultimoSueno();
  const s = prev ? { ...prev } : { acostarse: (ult && ult.acostarse) || "23:30", levantarse: (ult && ult.levantarse) || "07:30", calidad: 3, nota: "" };
  const h = hoja({
    titulo: "¿Cómo has dormido?",
    cuerpo: `<label class="campo"><span>Noche que acabó el día</span><input type="date" id="s-f" value="${f}" max="${hoy()}"></label>
      <div class="dos">
        <label class="campo"><span>Me acosté</span><input type="time" id="s-a" value="${esc(s.acostarse)}"></label>
        <label class="campo"><span>Me levanté</span><input type="time" id="s-l" value="${esc(s.levantarse)}"></label>
      </div>
      <div class="calculado num" id="s-h"></div>
      <div class="campo"><span class="etq">¿Qué tal?</span><div class="caras">${D.CALIDADES.map((c) => `<button type="button" data-c="${c.v}" aria-pressed="${c.v === s.calidad}"><span class="e num">${c.v}</span>${c.nombre}</button>`).join("")}</div></div>
      <label class="campo"><span>Nota (opcional)</span><input id="s-n" maxlength="120" value="${esc(s.nota || "")}" placeholder="Ej.: me desperté a las 4, cené tarde…"></label>
      <p class="peq suave">Si lo miras en el reloj, copia aquí la hora a la que te dormiste y a la que te despertaste.</p>
      <div class="acciones">${prev ? `<button class="btn sec" type="button" data-borrar>Borrar</button>` : ""}<button class="btn" type="button" data-ok>Guardar</button></div>`,
  });
  const el = h.el;
  const calc = () => {
    const horas = D.horasSueno($("#s-a", el).value, $("#s-l", el).value);
    const obj = D.db.objetivos.sueno;
    $("#s-h", el).innerHTML = horas ? `${fmtHoras(horas)}<span>${horas >= obj ? "objetivo cumplido" : `te faltan ${fmtHoras(obj - horas)} para tu objetivo`}</span>` : "";
    return horas;
  };
  calc();
  el.addEventListener("input", calc);
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.c) { s.calidad = +b.dataset.c; $$(".caras button", el).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }
    if (b.hasAttribute("data-ok")) {
      const fecha = $("#s-f", el).value || f;
      const horas = calc();
      if (!horas) { toast("Pon las dos horas"); return; }
      if (fecha !== f && prev) D.borrarSueno(f);
      D.guardarSueno(fecha, { acostarse: $("#s-a", el).value, levantarse: $("#s-l", el).value, horas: Math.round(horas * 100) / 100, calidad: s.calidad, nota: $("#s-n", el).value.trim() });
      h.cerrar(); toast(`Sueño guardado: ${fmtHoras(horas)}`); cambio();
    }
    if (b.hasAttribute("data-borrar") && (await confirmar("Se borrará el sueño de esa noche.", { ok: "Borrar", peligro: true }))) {
      D.borrarSueno(f); h.cerrar(); cambio();
    }
  });
}

// --------------------------------------------------------------- cardio
export function hojaCardio(f = hoy(), existente = null) {
  const c = existente ? { ...existente } : { id: uid(), f, tipo: "correr", km: "", min: "", nota: "", ts: Date.now() };
  const h = hoja({
    titulo: existente ? "Editar cardio" : "Apuntar cardio",
    cuerpo: `<div class="campo"><span class="etq">¿Qué has hecho?</span><div class="chips envuelve" id="k-tipo">${D.TIPOS_CARDIO.map((t) => `<button type="button" class="chip ${t.id === c.tipo ? "on" : ""}" data-t="${t.id}" aria-pressed="${t.id === c.tipo}">${t.nombre}</button>`).join("")}</div></div>
      <label class="campo"><span>Día</span><input type="date" id="k-f" value="${c.f}" max="${hoy()}"></label>
      <div class="dos">
        <label class="campo"><span>Distancia (km)</span><input id="k-km" inputmode="decimal" value="${c.km ? String(c.km).replace(".", ",") : ""}" placeholder="Ej.: 5,2"></label>
        <label class="campo"><span>Tiempo (minutos)</span><input id="k-min" inputmode="decimal" value="${c.min ? String(c.min).replace(".", ",") : ""}" placeholder="Ej.: 28"></label>
      </div>
      <div class="calculado num" id="k-calc"></div>
      <label class="campo"><span>Nota (opcional)</span><input id="k-n" maxlength="120" value="${esc(c.nota || "")}" placeholder="Ej.: series, cuestas, con amigos…"></label>
      <div class="acciones">${existente ? `<button class="btn sec" type="button" data-borrar>Borrar</button>` : ""}<button class="btn" type="button" data-ok>Guardar</button></div>`,
  });
  const el = h.el;
  const calc = () => {
    const km = parseNum($("#k-km", el).value), min = parseNum($("#k-min", el).value);
    const kcal = D.kcalCardio(c.tipo, km, min);
    const partes = [];
    if (km > 0 && min > 0 && ["correr", "caminar"].includes(c.tipo)) partes.push(`Ritmo ${fmtRitmo(min / km)}`);
    else if (km > 0 && min > 0) partes.push(`${fmtNum(km / (min / 60))} km/h`);
    if (kcal) partes.push(`unas ${kcal} kcal`);
    $("#k-calc", el).innerHTML = partes.length ? `${esc(partes[0])}${partes[1] ? `<span>${esc(partes[1])}</span>` : ""}` : "";
    return { km, min, kcal };
  };
  calc();
  el.addEventListener("input", calc);
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.t) { c.tipo = b.dataset.t; $$("#k-tipo .chip", el).forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); }); calc(); }
    if (b.hasAttribute("data-ok")) {
      const { km, min, kcal } = calc();
      if (!(min > 0) && !(km > 0)) { toast("Pon la distancia o el tiempo"); return; }
      D.guardarCardio({ ...c, f: $("#k-f", el).value || c.f, km: Math.round(km * 100) / 100, min: Math.round(min * 10) / 10, kcal, nota: $("#k-n", el).value.trim() });
      h.cerrar(); toast("Cardio guardado"); cambio();
    }
    if (b.hasAttribute("data-borrar") && (await confirmar("Se borrará esta actividad.", { ok: "Borrar", peligro: true }))) {
      D.borrarCardio(c.id); h.cerrar(); cambio();
    }
  });
}

// --------------------------------------------------------------- peso corporal
export function hojaPeso(f = hoy()) {
  const actual = D.db.pesos[f] || D.pesoActual() || "";
  const h = hoja({
    titulo: "Peso corporal", clase: "mini",
    cuerpo: `<label class="campo"><span>Día</span><input type="date" id="p-f" value="${f}" max="${hoy()}"></label>
      <label class="campo"><span>Kilos</span><input id="p-kg" inputmode="decimal" value="${actual ? String(actual).replace(".", ",") : ""}" placeholder="Ej.: 72,5"></label>
      <p class="peq suave">Mejor siempre a la misma hora, por ejemplo al levantarte.</p>
      <div class="acciones"><button class="btn" type="button" data-ok>Guardar</button></div>`,
  });
  $("[data-ok]", h.el).onclick = () => {
    const kg = parseNum($("#p-kg", h.el).value);
    if (!(kg > 25 && kg < 400)) { toast("Pon un peso válido"); return; }
    D.setPeso($("#p-f", h.el).value || f, kg);
    h.cerrar(); toast("Peso guardado"); cambio();
  };
}

export function listaCardio(f) {
  return D.cardioDe(f).map((c) => {
    const t = D.TIPOS_CARDIO.find((x) => x.id === c.tipo) || D.TIPOS_CARDIO[5];
    const det = [c.km ? `${fmtNum(c.km)} km` : "", c.min ? `${fmtNum(c.min)} min` : "", c.km && c.min && ["correr", "caminar"].includes(c.tipo) ? fmtRitmo(c.min / c.km) : ""].filter(Boolean).join(", ");
    return { c, t, det, txt: t.nombre };
  });
}
export { nombreDia };
