/* Open Food Facts: la base de datos abierta de productos con código de barras.
   Los valores salen de la etiqueta de cada producto (los sube la gente y se revisan).
   Licencia de los datos: ODbL — https://world.openfoodfacts.org */

const PRODUCTO = "https://world.openfoodfacts.org/api/v2/product/";
const BUSCAR = "https://search.openfoodfacts.org/search";
const BUSCAR_VIEJO = "https://world.openfoodfacts.org/cgi/search.pl";
const CAMPOS = "code,product_name,product_name_es,generic_name_es,brands,nutriments,serving_quantity,serving_size,quantity,product_quantity";

// la API pide no pasar de 15 lecturas y 10 búsquedas por minuto
const marcas = { p: [], b: [] };
function turno(tipo, max) {
  const ahora = Date.now();
  marcas[tipo] = marcas[tipo].filter((t) => ahora - t < 60000);
  if (marcas[tipo].length >= max) {
    const e = new Error("Vas muy rápido. Espera un minuto y vuelve a probar.");
    e.tipo = "limite";
    throw e;
  }
  marcas[tipo].push(ahora);
}

async function pedir(url, ms = 12000) {
  if (!navigator.onLine) { const e = new Error("No tienes conexión. Lo que ya escaneaste antes sí funciona sin internet."); e.tipo = "red"; throw e; }
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  let r;
  try { r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/json" } }); }
  catch (err) { const e = new Error(err.name === "AbortError" ? "Open Food Facts tarda demasiado. Prueba otra vez." : "No he podido conectar con Open Food Facts."); e.tipo = "red"; throw e; }
  finally { clearTimeout(t); }
  if (r.status === 404) return null;
  if (r.status === 429 || r.status === 503) { const e = new Error("Open Food Facts está saturado ahora mismo. Prueba en un rato."); e.tipo = "limite"; throw e; }
  if (!r.ok) { const e = new Error(`Open Food Facts ha fallado (${r.status}).`); e.tipo = "red"; throw e; }
  return r.json();
}

const num = (v) => { const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v; return Number.isFinite(n) ? n : null; };
const r1 = (n) => Math.round(n * 10) / 10;

// "500 g", "1 kg", "330 ml", "6 x 125 g" -> gramos (o ml)
export function gramosDe(texto) {
  const t = String(texto || "").toLowerCase().replace(",", ".");
  let m = t.match(/(\d+)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(kg|g|gr|l|cl|ml)\b/);
  if (m) return Math.round(+m[1] * conv(+m[2], m[3]));
  m = t.match(/(\d+(?:\.\d+)?)\s*(kg|g|gr|l|cl|ml)\b/);
  return m ? Math.round(conv(+m[1], m[2])) : null;
}
function conv(v, u) { return u === "kg" || u === "l" ? v * 1000 : u === "cl" ? v * 10 : v; }

const texto = (v) => (Array.isArray(v) ? v.join(", ") : typeof v === "string" ? v : "");
const marcaBonita = (m) => texto(m).split(",").map((x) => x.trim()).filter(Boolean).slice(0, 2).map((x) => x.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())).join(", ");

// pasa un producto de OFF a nuestro formato (valores por 100 g)
export function normalizar(p, codigo) {
  if (!p) return null;
  const n = p.nutriments || {};
  let kcal = num(n["energy-kcal_100g"]);
  if (kcal === null) { const kj = num(n["energy-kj_100g"] ?? n.energy_100g); if (kj !== null) kcal = kj / 4.184; }
  const prot = num(n.proteins_100g), carb = num(n.carbohydrates_100g), gras = num(n.fat_100g);
  const nombre = (p.product_name_es || p.product_name || p.generic_name_es || "").trim();
  const porciones = [];
  const rac = num(p.serving_quantity);
  if (rac > 0 && rac < 2000) porciones.push([`1 ración${p.serving_size ? ` (${String(p.serving_size).slice(0, 24)})` : ""}`, r1(rac)]);
  const env = num(p.product_quantity) || gramosDe(p.quantity);
  if (env > 0 && env < 5000 && env !== rac) porciones.push(["Envase entero", r1(env)]);
  return {
    id: "off:" + (p.code || codigo),
    codigo: String(p.code || codigo || ""),
    nombre: nombre || "Producto sin nombre",
    marca: marcaBonita(p.brands),
    kcal: kcal === null ? null : Math.round(kcal),
    p: prot === null ? null : r1(prot),
    c: carb === null ? null : r1(carb),
    g: gras === null ? null : r1(gras),
    fibra: num(n.fiber_100g) === null ? 0 : r1(num(n.fiber_100g)),
    porciones,
    fuente: "off",
    completo: kcal !== null && prot !== null && carb !== null && gras !== null,
  };
}

// producto por código de barras. null = no está en Open Food Facts
export async function producto(codigo) {
  const c = String(codigo || "").replace(/\D/g, "");
  if (c.length < 6) { const e = new Error("Ese código es demasiado corto."); e.tipo = "codigo"; throw e; }
  turno("p", 14);
  const j = await pedir(`${PRODUCTO}${c}.json?fields=${CAMPOS}`);
  if (!j || j.status === 0 || !j.product) return null;
  return normalizar(j.product, c);
}

// búsqueda por texto (no se usa mientras escribes: la API no lo permite)
export async function buscar(q) {
  const t = String(q || "").trim();
  if (t.length < 2) return [];
  turno("b", 9);
  let hits = null;
  try {
    const j = await pedir(`${BUSCAR}?q=${encodeURIComponent(t)}&langs=es,en&page_size=24&fields=${CAMPOS}`);
    hits = j && Array.isArray(j.hits) ? j.hits : null;
  } catch (e) {
    if (e.tipo === "limite") throw e;
  }
  if (!hits) {
    const j = await pedir(`${BUSCAR_VIEJO}?search_terms=${encodeURIComponent(t)}&search_simple=1&action=process&json=1&page_size=24&lc=es&fields=${CAMPOS}`);
    hits = (j && j.products) || [];
  }
  return hits.map((h) => normalizar(h, h.code)).filter((x) => x && x.completo && x.nombre !== "Producto sin nombre");
}
