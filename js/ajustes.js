/* Pestaña Ajustes: perfil, objetivos, estilo, música y alarma, entreno y datos. */
import { $, $$, esc, hoy, fmtInt, fmtNum, parseNum, toast, confirmar, descargar, icono } from "./util.js";
import * as D from "./datos.js";
import * as A from "./audio.js";
import { hojaMusica, configurarAudio } from "./musica-ui.js";
import { ponerNeon } from "./tema.js";

export function vistaAjustes(main, sub, nav) {
  const p = D.db.perfil, o = D.db.objetivos, a = D.db.ajustes;
  const peso = D.pesoActual();
  main.innerHTML = `
    <header class="cab" data-kanji="設"><div><h1>Ajustes</h1><div class="sub">Todo se guarda solo en este móvil</div></div></header>

    <section class="grupo-aj"><h2>Tú</h2><div class="tarjeta">
      <label class="campo"><span>Cómo te llamo (opcional)</span><input id="a-nombre" maxlength="20" value="${esc(p.nombre)}" placeholder="Tu nombre o apodo"></label>
      <div class="campo"><span class="etq">Para la fórmula de calorías</span><div class="seg" id="a-sexo">${[["h", "Hombre"], ["m", "Mujer"]].map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${p.sexo === k}">${t}</button>`).join("")}</div></div>
      <div class="tres">
        <label class="campo"><span>Edad</span><input id="a-edad" inputmode="numeric" value="${p.edad || ""}" placeholder="años"></label>
        <label class="campo"><span>Altura</span><input id="a-altura" inputmode="numeric" value="${p.altura || ""}" placeholder="cm"></label>
        <label class="campo"><span>Peso</span><input id="a-peso" inputmode="decimal" value="${peso ? String(peso).replace(".", ",") : ""}" placeholder="kg"></label>
      </div>
      <label class="campo"><span>Actividad</span><select id="a-act">${D.ACTIVIDADES.map((x) => `<option value="${x.v}" ${x.v === p.actividad ? "selected" : ""}>${x.nombre}</option>`).join("")}</select></label>
      <div class="campo"><span class="etq">Objetivo</span><div class="seg" id="a-obj">${D.OBJETIVOS.map((x) => `<button type="button" data-v="${x.id}" aria-pressed="${p.objetivo === x.id}">${x.nombre}</button>`).join("")}</div></div>
      <div class="objetivo-calc" id="a-calc"></div>
      <label class="campo"><span>Calorías a mano (si te las ha dado un nutricionista)</span><input id="a-kcal" inputmode="numeric" value="${p.kcalManual || ""}" placeholder="Automático"></label>
    </div></section>

    <section class="grupo-aj"><h2>Metas</h2><div class="tarjeta">
      <div class="tres">
        <label class="campo"><span>Sueño (h)</span><input id="o-sueno" inputmode="decimal" value="${String(o.sueno).replace(".", ",")}"></label>
        <label class="campo"><span>Km a la semana</span><input id="o-km" inputmode="decimal" value="${String(o.kmSemana).replace(".", ",")}"></label>
        <label class="campo"><span>Entrenos/semana</span><input id="o-ent" inputmode="numeric" value="${o.entrenosSemana}"></label>
      </div>
    </div></section>

    <section class="grupo-aj"><h2>Estilo</h2><div class="tarjeta">
      <div class="campo"><span class="etq">Color neón</span><div class="neones" id="a-neon">${D.NEONES.map((n) => `<button type="button" data-neon="${n.id}" aria-pressed="${(a.neon || "rosa") === n.id}" style="--c:${n.hex}"><i></i>${esc(n.nombre)}</button>`).join("")}</div></div>
      <label class="interruptor"><span>Frases en la pantalla de Hoy</span><input type="checkbox" id="a-frases" ${a.frases !== false ? "checked" : ""}></label>
      <label class="campo"><span>Tus frases (una por línea, salen mezcladas con las de la app)</span><textarea id="a-mias" rows="3" maxlength="1200" placeholder="Ej.: Hoy se viene a sudar">${esc((D.db.frasesMias || []).join("\n"))}</textarea></label>
    </div></section>

    <section class="grupo-aj"><h2>Música y alarma</h2><div class="tarjeta">
      <p class="texto">Pon tus canciones en la app y, cuando acabe el descanso, la música baja y pita fuerte.</p>
      <button class="btn ancho" type="button" data-musica>${icono("musica")} Abrir tu música</button>
      <label class="interruptor"><span>Pitido al acabar el descanso</span><input type="checkbox" id="e-son" ${a.sonido ? "checked" : ""}></label>
      <label class="interruptor"><span>Bajar la música mientras pita</span><input type="checkbox" id="e-bajar" ${a.bajarMusica !== false ? "checked" : ""}></label>
      <label class="interruptor"><span>Pantalla siempre encendida mientras entrenas</span><input type="checkbox" id="e-pant" ${A.pantallaActiva() ? "checked" : ""}></label>
      <button class="btn sec ancho" type="button" data-probar-alarma>${icono("campana")} Probar la alarma</button>
    </div></section>

    <section class="grupo-aj"><h2>Entreno</h2><div class="tarjeta">
      <label class="campo"><span>Descanso entre series</span><select id="e-desc">${[45, 60, 90, 120, 150, 180, 240].map((s) => `<option value="${s}" ${a.descanso === s ? "selected" : ""}>${s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} min`}</option>`).join("")}</select></label>
      <label class="interruptor"><span>Empezar el descanso al añadir una serie</span><input type="checkbox" id="e-auto" ${a.autoDescanso ? "checked" : ""}></label>
      <label class="interruptor"><span>Vibrar (en Android; el iPhone no deja desde la web)</span><input type="checkbox" id="e-vib" ${a.vibrar ? "checked" : ""}></label>
    </div></section>

    <section class="grupo-aj"><h2>Tus datos</h2><div class="tarjeta">
      <span class="etq">Exportar a Excel (CSV)</span>
      <div class="chips envuelve" style="margin-bottom:16px">${[["entrenos", "Entrenos"], ["comidas", "Comidas"], ["sueno", "Sueño"], ["cardio", "Cardio"], ["peso", "Peso"]].map(([k, t]) => `<button type="button" class="chip" data-csv="${k}">${t}</button>`).join("")}</div>
      <div class="lista-btn">
        <button class="btn sec" type="button" data-copia>Hacer copia de seguridad</button>
        <button class="btn sec" type="button" data-restaurar>Restaurar una copia</button>
        <input type="file" id="d-file" accept="application/json,.json" hidden>
      </div>
      <p class="peq suave">La copia guarda todo menos las canciones (esas ya las tienes en Archivos). Guárdala en Archivos o en tu nube.</p>
      <button class="btn-txt" type="button" data-borrar style="color:var(--rojo)">Borrar todos mis datos</button>
    </div></section>

    <section class="grupo-aj"><h2>Ponerla en el iPhone</h2><div class="tarjeta">
      <ol class="pasos-ios">
        <li>Abre esta página en <b>Safari</b>.</li>
        <li>Toca el botón de <b>Compartir</b> (el cuadrado con la flecha).</li>
        <li>Elige <b>Añadir a pantalla de inicio</b>.</li>
      </ol>
      <p class="peq suave" style="margin-bottom:0">Se abre como una app, a pantalla completa, y funciona sin internet (menos buscar productos nuevos con el código de barras).</p>
    </div></section>

    <p class="creditos">AnotacionesGYM v5, por Diaz003. Todos los derechos reservados.<br>
      Valores de los alimentos: tablas oficiales CIQUAL 2025 (ANSES, Francia; Licence Ouverte) y USDA SR28 (EE. UU.; dominio público). Productos con código de barras: Open Food Facts (ODbL).<br>
      Muñeco 3D: cuerpo de MakeHuman (CC0) y músculos de BodyParts3D, © The Database Center for Life Science, licencia <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noopener">CC BY 4.0</a>, adaptados. Se dibuja con three.js (MIT). Lector de códigos: ZXing (Apache 2.0). Letra Barlow (SIL OFL).<br>
      Las calorías, el 1RM y los rangos son estimaciones: no sustituyen a un profesional.</p>`;

  const calc = () => {
    const m = D.objetivoMacros(), auto = D.kcalCalculadas();
    $("#a-calc", main).innerHTML = m
      ? `<span class="peq suave">${D.db.perfil.kcalManual ? "Tu objetivo (puesto a mano)" : "Tu objetivo al día"}</span><br><b class="num">${fmtInt(m.kcal)} kcal</b>
        <div class="peq" style="color:var(--texto2)">${fmtInt(m.p)} g de proteína, ${fmtInt(m.c)} g de carbohidratos y ${fmtInt(m.g)} g de grasa</div>
        ${auto && D.db.perfil.kcalManual ? `<div class="peq suave">La fórmula diría ${fmtInt(auto)} kcal.</div>` : `<div class="peq suave">Calculado con la fórmula de Mifflin-St Jeor según tu actividad.</div>`}`
      : `<span class="peq" style="color:var(--texto2)">Pon edad, altura y peso y te calculo las calorías que te tocan.</span>`;
  };
  calc();

  const g = () => D.guardar();
  main.onchange = (e) => {
    const t = e.target, v = t.value;
    switch (t.id) {
      case "a-nombre": p.nombre = v.trim(); break;
      case "a-edad": p.edad = Math.round(parseNum(v)) || null; break;
      case "a-altura": p.altura = Math.round(parseNum(v)) || null; break;
      case "a-peso": { const kg = parseNum(v); if (kg > 25 && kg < 400) D.setPeso(hoy(), kg); else if (v) toast("Pon un peso válido"); break; }
      case "a-act": p.actividad = parseFloat(v); break;
      case "a-kcal": p.kcalManual = Math.round(parseNum(v)) || null; break;
      case "o-sueno": o.sueno = Math.min(14, Math.max(4, parseNum(v) || 8)); t.value = String(o.sueno).replace(".", ","); break;
      case "o-km": o.kmSemana = Math.max(0, parseNum(v)); break;
      case "o-ent": o.entrenosSemana = Math.min(7, Math.max(0, Math.round(parseNum(v)))); t.value = o.entrenosSemana; break;
      case "e-desc": a.descanso = +v; break;
      case "e-auto": a.autoDescanso = t.checked; break;
      case "e-son": a.sonido = t.checked; configurarAudio(); break;
      case "e-bajar": a.bajarMusica = t.checked; configurarAudio(); break;
      case "e-pant": A.setPantallaActiva(t.checked); return;
      case "a-frases": a.frases = t.checked; break;
      case "a-mias": D.db.frasesMias = v.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 40).map((x) => x.slice(0, 90)); break;
      case "e-vib": a.vibrar = t.checked; break;
      case "d-file": return restaurarDe(t);
      default: return;
    }
    g(); calc();
  };
  main.onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const segP = b.closest("#a-sexo, #a-obj");
    if (segP) {
      if (segP.id === "a-sexo") p.sexo = b.dataset.v; else p.objetivo = b.dataset.v;
      $$("button", segP).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      g(); calc(); return;
    }
    if (b.dataset.neon) { a.neon = b.dataset.neon; D.guardar(); ponerNeon(a.neon); $$("#a-neon button", main).forEach((x) => x.setAttribute("aria-pressed", String(x === b))); return; }
    if (b.hasAttribute("data-musica")) { A.activar(); return hojaMusica(); }
    if (b.hasAttribute("data-probar-alarma")) { A.probarPitido(); return; }
    if (b.dataset.csv) {
      const r = D.exportarCSV(b.dataset.csv);
      if (!r.filas) { toast("Todavía no hay nada que exportar ahí"); return; }
      descargar(r.nombre, r.texto, "text/csv;charset=utf-8"); toast(`Exportado: ${r.filas} filas`); return;
    }
    if (b.hasAttribute("data-copia")) { descargar(`anotacionesgym-copia-${hoy()}.json`, await D.copiaSeguridad(), "application/json"); toast("Copia descargada"); return; }
    if (b.hasAttribute("data-restaurar")) { $("#d-file", main).click(); return; }
    if (b.hasAttribute("data-borrar")) {
      if (await confirmar("Se borrará <b>todo</b>: entrenos, comidas, sueño, cardio, peso y rutinas. No se puede deshacer. ¿Has hecho una copia?", { ok: "Borrar todo", peligro: true, titulo: "Borrar todos los datos" })) {
        D.borrarTodo(); await D.fotos.vaciar(); toast("Datos borrados"); nav.refrescar();
      }
    }
  };

  async function restaurarDe(input) {
    const file = input.files && input.files[0];
    input.value = "";
    if (!file) return;
    if (!(await confirmar("Se cambiarán tus datos actuales por los de la copia.", { ok: "Restaurar" }))) return;
    try { await D.restaurar(await file.text()); toast("Copia restaurada"); nav.ir("hoy"); }
    catch (e) { toast("Ese archivo no es una copia de AnotacionesGYM"); }
  }

  return null;
}
