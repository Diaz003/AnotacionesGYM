/* Pestaña Comida: lo que comes, con datos de verdad.
   - Tabla oficial (CIQUAL y USDA) con porciones de casa.
   - Código de barras -> etiqueta del producto (Open Food Facts).
   - A mano, copiando la etiqueta. Lo escaneado se guarda en "Mis productos" y funciona sin internet. */
import { $, $$, esc, hoy, sumarDias, nombreDia, fmtCorta, hace, cap, fmtInt, fmtNum, parseNum, toast, hoja, confirmar, icono, uid } from "./util.js";
import * as D from "./datos.js";
import { CATEGORIAS, FUENTES, buscar, deCategoria, deTabla, paraGramos, ponerUsos } from "./tabla.js";
import * as OFF from "./off.js";
import { escanearCodigo } from "./camara.js";

let fecha = hoy();
let nav = null;
const abrirCal = (e) => { if (e.target.matches('.navfecha input[type="date"]')) { try { e.target.showPicker(); } catch (err) {} } };
const cambio = () => window.dispatchEvent(new CustomEvent("gym:cambio"));
const r1 = (n) => Math.round(n * 10) / 10;
const PRINCIPALES = ["desayuno", "comida", "merienda", "cena"];

// alimento por id: mis productos o la tabla
const alimento = (id) => (id && (D.db.misAlimentos[id] || deTabla(id))) || null;

// =============================================================== VISTA
export function vistaComida(main, sub, n) {
  nav = n;
  if (D.esFuturo(fecha)) fecha = hoy();
  const tot = D.totalesDia(fecha);
  const obj = D.objetivoMacros();
  const lista = D.comidasDe(fecha);
  const esHoy = fecha === hoy();
  const resto = obj ? obj.kcal - tot.kcal : 0;
  const macro = (nom, v, o, cls) => `<div class="macro-c ${cls}"><span>${nom}</span><b class="num">${fmtInt(v)}<small>${o ? ` / ${fmtInt(o)} g` : " g"}</small></b>
    <div class="prog"><i style="width:${o ? Math.min(100, (v / o) * 100) : 0}%"></i></div></div>`;

  const momentos = D.MOMENTOS.filter((m) => PRINCIPALES.includes(m.id) || lista.some((c) => c.momento === m.id));
  main.innerHTML = `
    <header class="cab" data-kanji="食"><div><h1>Comida</h1><div class="sub">Números de tablas oficiales y de la etiqueta. Nada inventado.</div></div></header>
    <div class="navfecha">
      <button class="icono" type="button" data-dia="-1" aria-label="Día anterior">${icono("izq")}</button>
      <div class="centro"><b>${esc(nombreDia(fecha))}</b><span>${esc(esHoy ? cap(fmtCorta(fecha)) : hace(fecha))}</span>
        <input type="date" id="c-fecha" value="${fecha}" max="${hoy()}" aria-label="Elegir otro día"></div>
      <button class="icono" type="button" data-dia="1" aria-label="Día siguiente" ${esHoy ? "disabled" : ""}>${icono("der")}</button>
    </div>
    <section class="tarjeta resumen-comida">
      <div class="kcal-dia"><b class="num">${fmtInt(tot.kcal)}</b><span>${obj ? `de ${fmtInt(obj.kcal)} kcal` : "kcal"}</span></div>
      ${obj ? `<div class="prog grande"><i style="width:${Math.min(100, (tot.kcal / obj.kcal) * 100)}%"></i></div>
        <p class="resto">${resto >= 0 ? `Te quedan <b>${fmtInt(resto)} kcal</b>` : `Te has pasado <b>${fmtInt(-resto)} kcal</b>`}</p>` : `<p class="resto peq">Pon tu edad, altura y peso en Ajustes y te calculo cuánto te toca.</p>`}
      <div class="macros-c">${macro("Proteína", tot.p, obj && obj.p, "m-p")}${macro("Hidratos", tot.c, obj && obj.c, "m-c")}${macro("Grasa", tot.g, obj && obj.g, "m-g")}</div>
      <div class="botones-comida">
        <button class="btn" type="button" data-anadir>${icono("buscar")} Buscar alimento</button>
        <button class="btn sec" type="button" data-escanear>${icono("codigo")} Escanear</button>
      </div>
    </section>
    ${momentos.map((m) => {
      const cs = lista.filter((c) => c.momento === m.id);
      const k = cs.reduce((a, c) => a + D.totalItems(c.items).kcal, 0);
      return `<section class="momento">
        <div class="cabm"><h3>${esc(m.nombre)}</h3>${cs.length ? `<span class="num">${fmtInt(k)} kcal</span>` : ""}
          <button class="icono peq" type="button" data-mas="${m.id}" aria-label="Añadir a ${esc(m.nombre)}">${icono("mas")}</button></div>
        ${cs.length ? cs.map((c) => {
          const t = D.totalItems(c.items);
          const det = c.items.length > 1 ? c.items.map((i) => i.nombre).join(", ") : (t.gramos ? `${fmtInt(t.gramos)} g` : "");
          return `<button type="button" class="plato" data-c="${esc(c.id)}">${c.foto ? `<span class="ft" data-ft="${esc(c.id)}"></span>` : ""}
            <span class="col"><span class="nom corta">${esc(c.nombre)}</span>${det ? `<span class="det corta">${esc(det)}</span>` : ""}</span>
            <span class="k num">${fmtInt(t.kcal)}<small>kcal</small></span></button>`;
        }).join("") : `<button type="button" class="plato vacio-m" data-mas="${m.id}"><span class="det">Nada apuntado</span></button>`}
      </section>`;
    }).join("")}
    <p class="creditos-comida peq suave">Valores por 100 g de las tablas oficiales <b>CIQUAL</b> (ANSES, Francia) y <b>USDA</b> (EE. UU.). Los productos escaneados vienen de <b>Open Food Facts</b>, con los datos de su etiqueta.</p>`;

  // fotos de comidas antiguas (versión 3)
  $$("[data-ft]", main).forEach(async (el) => { const src = await D.fotos.leer(el.dataset.ft); if (src) el.innerHTML = `<img src="${src}" alt="">`; });

  main.onclick = (e) => {
    abrirCal(e);
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.dia) { fecha = sumarDias(fecha, +b.dataset.dia); if (D.esFuturo(fecha)) fecha = hoy(); return nav.refrescar(); }
    if (b.hasAttribute("data-anadir")) return hojaComida({ f: fecha });
    if (b.hasAttribute("data-escanear")) return hojaComida({ f: fecha, conEscaner: true });
    if (b.dataset.mas) return hojaComida({ f: fecha, momento: b.dataset.mas });
    if (b.dataset.c) { const c = D.db.comidas.find((x) => x.id === b.dataset.c); if (c) hojaComida({ comida: c }); }
  };
  main.onchange = (e) => { if (e.target.id === "c-fecha" && e.target.value) { fecha = e.target.value > hoy() ? hoy() : e.target.value; nav.refrescar(); } };
  return null;
}

// abrir desde otras pestañas (Hoy)
export const abrirAnadir = (f = hoy(), momento, conEscaner = false) => hojaComida({ f, momento, conEscaner });

// =============================================================== AÑADIR / EDITAR
// item = { nombre, g, kcal, p, c, gr, ref, b:[kcal,p,c,g por 100 g] }
function itemDe(a, g) {
  const v = paraGramos(a, g);
  return { nombre: a.nombre + (a.marca ? ` (${a.marca})` : ""), g: r1(+g || 0), ...v, ref: a.id || null, b: [a.kcal || 0, a.p || 0, a.c || 0, a.g || 0] };
}
function recalcular(it) {
  if (!it.b) return;
  const k = (+it.g || 0) / 100;
  it.kcal = Math.round(it.b[0] * k); it.p = r1(it.b[1] * k); it.c = r1(it.b[2] * k); it.gr = r1(it.b[3] * k);
}
// los ítems antiguos (v3) no traían valores por 100 g: si tienen gramos, se sacan
function prepararItems(items) {
  return (items || []).map((i) => {
    const it = { ...i };
    delete it.base;
    if (!it.b && it.g > 0 && it.kcal > 0) it.b = [it.kcal / it.g * 100, (it.p || 0) / it.g * 100, (it.c || 0) / it.g * 100, (it.gr || 0) / it.g * 100];
    return it;
  });
}
const nombrePlato = (items) => {
  const n = items.map((i) => i.nombre.replace(/\s*\(.*?\)\s*/g, " ").trim());
  if (n.length <= 1) return n[0] || "Comida";
  if (n.length === 2) return `${n[0]} y ${n[1].toLowerCase()}`;
  return `${n[0]}, ${n[1].toLowerCase()} y ${n.length - 2 === 1 ? n[2].toLowerCase() : `${n.length - 2} más`}`;
};

function recientesAlimentos(max = 18) {
  const out = [], vistos = new Set();
  for (const [id, u] of Object.entries(D.db.usos || {}).sort((a, b) => b[1].ts - a[1].ts)) {
    const a = alimento(id);
    if (a && !vistos.has(id)) { vistos.add(id); out.push({ a, g: u.g }); }
    if (out.length >= max) return out;
  }
  // lo apuntado a mano en versiones anteriores
  for (const it of D.recientes(30)) {
    if (out.length >= max) break;
    if (it.ref || !(it.kcal > 0)) continue;
    const k = "v:" + it.nombre.toLowerCase();
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push({ a: it.g > 0 ? { id: null, nombre: it.nombre, kcal: it.kcal / it.g * 100, p: (it.p || 0) / it.g * 100, c: (it.c || 0) / it.g * 100, g: (it.gr || 0) / it.g * 100, porciones: [["Como la otra vez", it.g]], fuente: "mio" } : { id: null, nombre: it.nombre, fijo: { ...it }, fuente: "mio" }, g: it.g });
  }
  return out;
}

function hojaComida({ f = hoy(), momento, comida = null, conEscaner = false } = {}) {
  const editando = !!comida;
  const est = {
    f: editando ? comida.f : f,
    momento: editando ? comida.momento : momento || (f === hoy() ? D.momentoAhora() : "comida"),
    items: editando ? prepararItems(comida.items) : [],
    nombre: editando ? comida.nombre : "",
    nombreTocado: editando,
    cat: "recientes",
    q: "",
    abierto: null, // id del resultado desplegado
    lista: [], // resultados que se ven ahora
    off: null, // resultados de Open Food Facts
  };
  const h = hoja({
    titulo: editando ? "Editar comida" : "Añadir comida",
    clase: "hoja-comida",
    cuerpo: `
      <div class="seg momentos-seg" role="radiogroup" aria-label="Momento">${D.MOMENTOS.map((m) => `<button type="button" role="radio" data-mom="${m.id}" aria-checked="${m.id === est.momento}">${esc(m.nombre)}</button>`).join("")}</div>
      <label class="campo fecha-c"><span>Día</span><input type="date" id="h-f" value="${est.f}" max="${hoy()}"></label>
      <div id="h-plato"></div>
      <div class="buscador grande">
        <span class="lupa">${icono("buscar")}</span>
        <input type="search" id="h-q" placeholder="Busca: pollo, arroz, yogur…" autocomplete="off" enterkeyhint="search" aria-label="Buscar alimento">
        <button class="icono" type="button" data-escanear aria-label="Escanear código de barras">${icono("codigo")}</button>
      </div>
      <div class="chips cats" id="h-cats"></div>
      <div id="h-res" class="resultados"></div>
      <div class="pie-hoja">
        ${editando ? `<button class="btn sec" type="button" data-borrar aria-label="Borrar comida">${icono("papelera")}</button>
          ${comida.f !== hoy() ? `<button class="btn sec" type="button" data-repetir>Repetir hoy</button>` : ""}` : ""}
        <button class="btn crece" type="button" data-guardar></button>
      </div>`,
  });
  const el = h.el;
  const res = $("#h-res", el), plato = $("#h-plato", el), q = $("#h-q", el);

  // ------------------------------------------------ el plato (lo que llevas)
  const pintarPlato = () => {
    const t = D.totalItems(est.items);
    if (!est.nombreTocado) est.nombre = nombrePlato(est.items);
    plato.innerHTML = est.items.length ? `
      <div class="plato-act">
        <label class="campo"><span>Nombre</span><input id="h-n" maxlength="80" value="${esc(est.nombre)}"></label>
        ${est.items.map((it, i) => `<div class="item" data-i="${i}">
          <span class="nom">${esc(it.nombre)}</span>
          ${it.b ? `<label class="gr"><input data-g inputmode="decimal" value="${fmtNum(it.g)}" aria-label="Gramos de ${esc(it.nombre)}"><span>g</span></label>`
                 : `<label class="gr"><input data-k inputmode="decimal" value="${it.kcal || ""}" aria-label="Calorías de ${esc(it.nombre)}"><span>kcal</span></label>`}
          <span class="kc num">${it.b ? `${fmtInt(it.kcal)} kcal` : ""}</span>
          <button class="icono peq" type="button" data-quitar aria-label="Quitar ${esc(it.nombre)}">${icono("x")}</button>
        </div>`).join("")}
        <p class="total-plato num"><b>${fmtInt(t.kcal)} kcal</b> · ${fmtNum(t.p)} g proteína · ${fmtNum(t.c)} g hidratos · ${fmtNum(t.g)} g grasa</p>
      </div>` : "";
    const btn = $("[data-guardar]", el);
    btn.disabled = !est.items.length;
    btn.textContent = est.items.length ? `Guardar · ${fmtInt(t.kcal)} kcal` : "Añade algo al plato";
  };
  plato.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "h-n") { est.nombre = t.value; est.nombreTocado = true; return; }
    const row = t.closest(".item");
    if (!row) return;
    const it = est.items[+row.dataset.i];
    if (t.hasAttribute("data-g")) { it.g = parseNum(t.value); recalcular(it); row.querySelector(".kc").textContent = `${fmtInt(it.kcal)} kcal`; }
    if (t.hasAttribute("data-k")) it.kcal = Math.round(parseNum(t.value));
    const tt = D.totalItems(est.items);
    $(".total-plato", plato).innerHTML = `<b>${fmtInt(tt.kcal)} kcal</b> · ${fmtNum(tt.p)} g proteína · ${fmtNum(tt.c)} g hidratos · ${fmtNum(tt.g)} g grasa`;
    $("[data-guardar]", el).textContent = `Guardar · ${fmtInt(tt.kcal)} kcal`;
  });
  plato.addEventListener("click", (e) => {
    const b = e.target.closest("[data-quitar]");
    if (!b) return;
    est.items.splice(+b.closest(".item").dataset.i, 1);
    pintarPlato();
  });
  const anadir = (it, a) => {
    est.items.push(it);
    if (a && a.id) D.anotarUso(a.id, it.g);
    pintarPlato();
    est.abierto = null;
    q.value = ""; est.q = ""; est.off = null;
    pintarRes();
    toast(`Añadido: ${it.nombre}`, 1400);
    plato.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  // ------------------------------------------------ categorías
  const cats = [["recientes", "Recientes"], ["mios", "Mis productos"], ...Object.entries(CATEGORIAS)];
  $("#h-cats", el).innerHTML = cats.map(([id, n]) => `<button type="button" class="chip" data-cat="${id}">${esc(n)}</button>`).join("");
  const marcarCat = () => $$("#h-cats .chip", el).forEach((c) => c.classList.toggle("on", !est.q && c.dataset.cat === est.cat));

  // ------------------------------------------------ resultados
  const fila = (a, i, gPrevio) => {
    const f = FUENTES[a.fuente] || FUENTES.mio;
    const meta = a.fijo ? `${fmtInt(a.fijo.kcal)} kcal la ración` : `${fmtInt(a.kcal)} kcal · ${fmtNum(a.p)} g prot. <small>/100 g</small>`;
    const abierto = est.abierto === i;
    return `<div class="ali ${abierto ? "abierto" : ""}" data-i="${i}">
      <button type="button" class="ali-cab" data-abrir="${i}" aria-expanded="${abierto}">
        <span class="col"><span class="nom">${esc(a.nombre)}</span><span class="meta">${a.marca ? `${esc(a.marca)} · ` : ""}<span class="fuente f-${a.fuente || "mio"}">${f.corto}</span></span></span>
        <span class="kc num">${meta}</span>
      </button>
      ${abierto ? detalle(a, gPrevio) : ""}
    </div>`;
  };
  const detalle = (a, gPrevio) => {
    if (a.fijo) return `<div class="ali-det"><p class="peq suave">Lo apuntaste a mano sin gramos: se añade tal cual (${fmtInt(a.fijo.kcal)} kcal).</p>
      <button class="btn ancho" type="button" data-poner>Añadir al plato</button></div>`;
    const por = [["100 g", 100], ...(a.porciones || [])];
    const g0 = gPrevio || (a.porciones && a.porciones[0] ? a.porciones[0][1] : 100);
    const v = paraGramos(a, g0);
    const f = FUENTES[a.fuente] || FUENTES.mio;
    return `<div class="ali-det">
      <div class="chips porciones">${por.map(([t, g]) => `<button type="button" class="chip ${g === g0 ? "on" : ""}" data-por="${g}">${esc(t)}${t === "100 g" ? "" : ` <small>${fmtNum(g)} g</small>`}</button>`).join("")}</div>
      <div class="gramos">
        <button class="icono" type="button" data-mm="-10" aria-label="10 gramos menos">${icono("menos")}</button>
        <label><input id="h-g" inputmode="decimal" value="${fmtNum(g0)}" aria-label="Gramos"><span>g</span></label>
        <button class="icono" type="button" data-mm="10" aria-label="10 gramos más">${icono("mas")}</button>
      </div>
      <p class="vals num" id="h-v">${valsTxt(v)}</p>
      <button class="btn ancho" type="button" data-poner>Añadir al plato</button>
      <p class="peq suave origen">${esc(f.largo)}${a.codigo ? ` · código ${esc(a.codigo)}` : ""}. Por 100 g: ${fmtInt(a.kcal)} kcal, ${fmtNum(a.p)} g proteína, ${fmtNum(a.c)} g hidratos, ${fmtNum(a.g)} g grasa${a.fibra ? `, ${fmtNum(a.fibra)} g fibra` : ""}.</p>
    </div>`;
  };
  const valsTxt = (v) => `<b>${fmtInt(v.kcal)} kcal</b> · ${fmtNum(v.p)} g prot. · ${fmtNum(v.c)} g hidr. · ${fmtNum(v.gr)} g grasa`;

  const pintarRes = () => {
    marcarCat();
    let html = "", lista = [];
    const mios = Object.values(D.db.misAlimentos).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (est.q.trim().length >= 1) {
      ponerUsos(D.db.usos);
      lista = buscar(est.q, mios).map((a) => ({ a }));
      html = lista.length ? "" : `<p class="vacio-res">En la tabla no hay nada con «${esc(est.q)}».</p>`;
    } else if (est.cat === "recientes") {
      lista = recientesAlimentos();
      if (!lista.length) html = `<p class="vacio-res">Aquí saldrá lo que vayas apuntando. Busca arriba o escanea un envase.</p>`;
    } else if (est.cat === "mios") {
      lista = mios.map((a) => ({ a }));
      if (!lista.length) html = `<p class="vacio-res">Cuando escanees un producto o apuntes uno con su etiqueta, se queda aquí y funciona sin internet.</p>`;
    } else {
      lista = deCategoria(est.cat).map((a) => ({ a }));
    }
    est.lista = lista;
    html += lista.map((x, i) => fila(x.a, i, x.g)).join("");
    // productos con código
    if (est.q.trim().length >= 2) {
      if (!est.off) html += `<button class="btn-txt off-btn" type="button" data-off>${icono("buscar")} Buscar «${esc(est.q.trim())}» en productos del súper</button>`;
      else if (est.off === "cargando") html += `<p class="cargando-res"><span class="girando" aria-hidden="true"></span> Buscando en Open Food Facts…</p>`;
      else if (est.off.error) html += `<p class="vacio-res error">${esc(est.off.error)}</p>`;
      else {
        html += `<h4 class="sub-res">Productos del súper <small>(etiqueta, Open Food Facts)</small></h4>`;
        html += est.off.length ? est.off.map((a, j) => fila(a, lista.length + j)).join("") : `<p class="vacio-res">Tampoco hay productos con ese nombre.</p>`;
      }
    }
    html += `<button class="btn-txt manual-btn" type="button" data-manual>${icono("lapiz")} ¿No lo encuentras? Apúntalo a mano</button>`;
    res.innerHTML = html;
  };
  const elegido = (i) => (i < est.lista.length ? est.lista[i] : { a: est.off[i - est.lista.length] });

  q.addEventListener("input", () => { est.q = q.value; est.abierto = null; est.off = null; pintarRes(); });
  q.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); q.blur(); } });

  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b || !el.contains(b)) return;
    if (b.dataset.mom) { est.momento = b.dataset.mom; $$("[data-mom]", el).forEach((x) => x.setAttribute("aria-checked", x === b)); return; }
    if (b.dataset.cat) { est.cat = b.dataset.cat; est.q = ""; q.value = ""; est.abierto = null; est.off = null; return pintarRes(); }
    if (b.dataset.abrir !== undefined) {
      const i = +b.dataset.abrir;
      est.abierto = est.abierto === i ? null : i;
      pintarRes();
      const d = $(`.ali[data-i="${i}"]`, res);
      if (d && est.abierto === i) d.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    if (b.dataset.por) {
      const inp = $("#h-g", el);
      inp.value = fmtNum(+b.dataset.por);
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (b.dataset.mm) {
      const inp = $("#h-g", el);
      inp.value = fmtNum(Math.max(0, parseNum(inp.value) + +b.dataset.mm));
      inp.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    if (b.hasAttribute("data-poner")) {
      const { a } = elegido(est.abierto);
      if (a.fijo) { const { base, ...fi } = a.fijo; return anadir({ ...fi, ref: null, b: null }, null); }
      const g = parseNum($("#h-g", el).value);
      if (!(g > 0)) { toast("Pon los gramos"); return; }
      if (a.fuente === "off" && a.id && !D.db.misAlimentos[a.id]) D.guardarMiAlimento({ ...a, ts: Date.now() });
      return anadir(itemDe(a, g), a);
    }
    if (b.hasAttribute("data-off")) {
      est.off = "cargando"; pintarRes();
      try { est.off = await OFF.buscar(est.q); } catch (err) { est.off = { error: err.message }; }
      if (el.isConnected) pintarRes();
      return;
    }
    if (b.hasAttribute("data-escanear")) return escanear();
    if (b.hasAttribute("data-manual")) return formManual({ nombre: est.q.trim() });
    if (b.hasAttribute("data-manual-cod")) return formManual({ codigo: est.codigo || "", aviso: "Copia la tabla de la etiqueta (por 100 g). Lo guardo con su código y la próxima vez que lo escanees saldrá solo, aunque no haya internet." });
    if (b.hasAttribute("data-guardar")) return guardar();
    if (b.hasAttribute("data-borrar")) {
      if (await confirmar(`Se borrará <b>${esc(comida.nombre)}</b>.`, { ok: "Borrar", peligro: true })) { D.borrarComida(comida.id); h.cerrar(); cambio(); }
      return;
    }
    if (b.hasAttribute("data-repetir")) {
      D.guardarComida({ ...comida, id: uid(), f: hoy(), items: est.items.map(({ base, ...i }) => i), ts: Date.now() });
      h.cerrar(); toast("Apuntado también hoy"); cambio();
    }
  });
  el.addEventListener("input", (e) => {
    if (e.target.id !== "h-g") return;
    const { a } = elegido(est.abierto);
    const g = parseNum(e.target.value);
    $("#h-v", el).innerHTML = valsTxt(paraGramos(a, g));
    $$(".porciones .chip", el).forEach((c) => c.classList.toggle("on", +c.dataset.por === g));
  });

  // ------------------------------------------------ escanear
  const escanear = async () => {
    const codigo = await escanearCodigo();
    if (!codigo || !el.isConnected) return;
    const mio = Object.values(D.db.misAlimentos).find((a) => a.codigo === codigo);
    if (mio) { est.q = ""; q.value = ""; est.off = [mio]; est.lista = []; est.abierto = 0; return pintarSolo(mio); }
    est.codigo = codigo;
    res.innerHTML = `<p class="cargando-res"><span class="girando" aria-hidden="true"></span> Buscando el código ${esc(codigo)}…</p>`;
    try {
      const p = await OFF.producto(codigo);
      if (!el.isConnected) return;
      if (p && p.completo) return pintarSolo(p);
      formManual({ codigo, nombre: p ? (p.nombre !== "Producto sin nombre" ? p.nombre : "") : "", marca: p ? p.marca : "",
        aviso: p ? "Este producto está en Open Food Facts pero sin la tabla nutricional completa. Cópiala de la etiqueta (por 100 g) y la guardo para la próxima vez." : "Este código no está en Open Food Facts. Copia la tabla de la etiqueta (por 100 g) y lo guardo para la próxima vez." });
    } catch (err) {
      if (!el.isConnected) return;
      res.innerHTML = `<p class="vacio-res error">${esc(err.message)}</p><button class="btn sec ancho" type="button" data-escanear>Probar otra vez</button>
        <button class="btn-txt manual-btn" type="button" data-manual-cod>${icono("lapiz")} Apuntarlo a mano con la etiqueta</button>`;
    }
  };
  // un solo producto (lo escaneado), ya desplegado
  const pintarSolo = (a) => {
    est.lista = []; est.off = [a]; est.abierto = 0;
    res.innerHTML = `<h4 class="sub-res">Código ${esc(a.codigo || "")}</h4>` + fila(a, 0);
    marcarCat();
  };

  // ------------------------------------------------ a mano
  const formManual = ({ nombre = "", marca = "", codigo = "", aviso = "" } = {}) => {
    est.abierto = null;
    res.innerHTML = `<div class="manual">
      ${aviso ? `<p class="aviso">${esc(aviso)}</p>` : ""}
      <div class="seg" role="radiogroup" aria-label="Cómo lo apuntas">
        <button type="button" role="radio" data-modo="100" aria-checked="true">Etiqueta (por 100 g)</button>
        <button type="button" role="radio" data-modo="total" aria-checked="false">Sé el total</button>
      </div>
      <label class="campo"><span>Qué es</span><input id="m-n" maxlength="60" value="${esc(nombre)}" placeholder="Ej.: Yogur proteico de fresa"></label>
      ${codigo || marca ? `<label class="campo"><span>Marca (opcional)</span><input id="m-marca" maxlength="40" value="${esc(marca)}"></label>` : ""}
      <p class="peq suave" id="m-expl">Copia la columna «por 100 g» de la tabla de la etiqueta.</p>
      <div class="cuatro">
        <label class="campo"><span>kcal</span><input id="m-k" inputmode="decimal"></label>
        <label class="campo"><span>Proteína</span><input id="m-p" inputmode="decimal" placeholder="g"></label>
        <label class="campo"><span>Hidratos</span><input id="m-c" inputmode="decimal" placeholder="g"></label>
        <label class="campo"><span>Grasa</span><input id="m-gr" inputmode="decimal" placeholder="g"></label>
      </div>
      <label class="campo" id="m-gw"><span>¿Cuántos gramos te has comido?</span><input id="m-g" inputmode="decimal" placeholder="Ej.: 125"></label>
      <label class="interruptor" id="m-gu"><input type="checkbox" id="m-save" checked><span>Guardar en Mis productos para la próxima vez</span></label>
      <button class="btn ancho" type="button" data-manual-ok>Añadir al plato</button>
    </div>`;
    let modo = "100";
    const m = $(".manual", res);
    m.addEventListener("click", (e) => {
      const b = e.target.closest("[data-modo]");
      if (b) {
        modo = b.dataset.modo;
        $$("[data-modo]", m).forEach((x) => x.setAttribute("aria-checked", x === b));
        $("#m-expl", m).textContent = modo === "100" ? "Copia la columna «por 100 g» de la tabla de la etiqueta." : "Pon lo que suma lo que te has comido (por ejemplo, lo que dice la carta del restaurante).";
        $("#m-gw", m).hidden = modo !== "100"; $("#m-gu", m).hidden = modo !== "100";
        return;
      }
      if (!e.target.closest("[data-manual-ok]")) return;
      const n = $("#m-n", m).value.trim();
      const k = parseNum($("#m-k", m).value), p = parseNum($("#m-p", m).value), c = parseNum($("#m-c", m).value), gr = parseNum($("#m-gr", m).value);
      if (!n) { toast("Escribe qué es"); $("#m-n", m).focus(); return; }
      if (!(k > 0)) { toast("Pon las calorías"); $("#m-k", m).focus(); return; }
      if (modo === "total") return anadir({ nombre: n, g: 0, kcal: Math.round(k), p: r1(p), c: r1(c), gr: r1(gr), ref: null, b: null }, null);
      const g = parseNum($("#m-g", m).value);
      if (!(g > 0)) { toast("Pon los gramos que te has comido"); $("#m-g", m).focus(); return; }
      const a = { id: codigo ? "off:" + codigo : "mio:" + uid(), codigo, nombre: n, marca: ($("#m-marca", m) || { value: "" }).value.trim(), kcal: Math.round(k), p: r1(p), c: r1(c), g: r1(gr), fibra: 0, porciones: [], fuente: codigo ? "off" : "mio", ts: Date.now() };
      if ($("#m-save", m).checked || codigo) D.guardarMiAlimento(a);
      anadir(itemDe(a, g), D.db.misAlimentos[a.id] ? a : null);
    });
    $("#m-n", res).focus();
  };

  // ------------------------------------------------ guardar
  const guardar = () => {
    if (!est.items.length) return;
    const items = est.items.map(({ base, ...i }) => ({ ...i, nombre: (i.nombre || "").trim() || "Alimento" }));
    const nombre = (est.nombre || "").trim() || nombrePlato(items);
    const fch = $("#h-f", el).value || est.f;
    if (editando) D.guardarComida({ ...comida, nombre, momento: est.momento, f: fch, items });
    else D.guardarComida({ id: uid(), f: fch, momento: est.momento, nombre, items, fuente: "tabla", ts: Date.now() });
    h.cerrar();
    toast(`Guardado: ${fmtInt(D.totalItems(items).kcal)} kcal`);
    cambio();
  };

  pintarPlato();
  pintarRes();
  if (conEscaner) setTimeout(() => escanear(), 120);
}
