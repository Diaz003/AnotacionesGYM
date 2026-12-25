"""Pruebas de la lógica dentro del navegador (tabla, Open Food Facts, coach, discos, rangos, música y alarma).
Uso: python3 dev/pruebas.py   (con el servidor en el puerto 8794)"""
import asyncio, os, json
from playwright.async_api import async_playwright
ARGS = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"]
DEMO = open(os.path.join(os.path.dirname(__file__), "demo.js")).read()
PRUEBAS = r"""async () => {
  const fallos = [], ok = [];
  const igual = (n, a, b) => { const s = JSON.stringify(a) === JSON.stringify(b); (s ? ok : fallos).push(s ? n : `${n}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
  const cierto = (n, c, extra = "") => (c ? ok : fallos).push(c ? n : `${n} ${extra}`);
  const T = await import("/js/tabla.js"), OFF = await import("/js/off.js"), C = await import("/js/coach.js");
  const R = await import("/js/rangos.js"), A = await import("/js/audio.js"), D = window.__gym.D;
  // ---- buscador de la tabla
  const primero = (q) => (T.buscar(q)[0] || {}).nombre;
  igual("buscar pollo", primero("pollo"), "Pechuga de pollo a la plancha");
  igual("buscar arroz", primero("arroz"), "Arroz blanco (cocido)");
  igual("buscar huevos", primero("huevos"), "Huevo");
  igual("buscar yogur griego", primero("yogur griego"), "Yogur griego");
  igual("buscar atun", primero("atun"), "Atún en lata al natural (escurrido)");
  igual("buscar platano", primero("platano"), "Plátano");
  igual("buscar leche semi", primero("leche semi"), "Leche semidesnatada");
  igual("buscar nocilla", primero("nocilla"), "Crema de cacao y avellanas");
  igual("buscar colacao", primero("colacao"), "Cacao soluble azucarado");
  igual("buscar pan bimbo", primero("pan bimbo"), "Pan de molde");
  igual("buscar macarrones", primero("macarrones"), "Pasta (cocida)");
  igual("buscar skyr", primero("skyr"), "Yogur griego 0% / skyr");
  igual("buscar lentejas", primero("lentejas"), "Lentejas (cocidas)");
  igual("buscar whey", primero("whey"), "Proteína whey (polvo)");
  igual("buscar cerveza sin", primero("cerveza sin"), "Cerveza sin alcohol");
  cierto("buscar nada raro", T.buscar("zzzz").length === 0);
  const pech = T.deTabla("c36018");
  igual("gramos pechuga 150", T.paraGramos(pech, 150), { kcal: 212, p: 45.2, c: 0, gr: 3 });
  cierto("tabla grande", T.TABLA.length >= 250, T.TABLA.length);
  cierto("tabla sin huecos", T.TABLA.every((a) => a.kcal >= 0 && a.p >= 0 && a.c >= 0 && a.g >= 0 && a.nombre));
  // ---- Open Food Facts (formato de su API, sin red)
  igual("gramos 6x125", OFF.gramosDe("6 x 125 g"), 750);
  igual("gramos 1 kg", OFF.gramosDe("1 kg"), 1000);
  igual("gramos 33 cl", OFF.gramosDe("33 cl"), 330);
  const p = OFF.normalizar({ code: "8480000123459", product_name_es: "Yogur proteico fresa", brands: "hacendado", serving_quantity: 120, serving_size: "120 g", quantity: "4 x 120 g",
    nutriments: { "energy-kcal_100g": 60, proteins_100g: 10, carbohydrates_100g: 4.2, fat_100g: 0.2, fiber_100g: 0 } }, "8480000123459");
  igual("off nombre", [p.nombre, p.marca, p.kcal, p.p, p.c, p.g, p.completo], ["Yogur proteico fresa", "Hacendado", 60, 10, 4.2, 0.2, true]);
  igual("off porciones", p.porciones, [["1 ración (120 g)", 120], ["Envase entero", 480]]);
  const q = OFF.normalizar({ code: "1", product_name: "Galletas", nutriments: { "energy-kj_100g": 2000, proteins_100g: 6, carbohydrates_100g: 70, fat_100g: 20 } }, "1");
  igual("off kJ a kcal", q.kcal, 478);
  igual("off sin datos", OFF.normalizar({ code: "2", product_name: "X", nutriments: {} }, "2").completo, false);
  // ---- coach
  igual("rango ref", C.rangoReps("3–4 series de 8–12 repeticiones"), { series: 3, lo: 8, hi: 12 });
  igual("rango 3x10", C.rangoReps("3×10"), { series: 3, lo: 10, hi: 12 });
  igual("rango 4x6-8", C.rangoReps("4x6-8"), { series: 4, lo: 6, hi: 8 });
  igual("rango segundos", C.rangoReps("3 series de 30–60 segundos"), { series: 3, lo: 30, hi: 60 });
  const lado = (r) => r.lado.map((d) => d.kg);
  igual("discos 102,5", lado(C.calcularDiscos(102.5, 20)), [25, 15, 1.25]);
  igual("discos 60", lado(C.calcularDiscos(60, 20)), [20]);
  igual("discos sin barra 140", lado(C.calcularDiscos(140, 0)), [25, 25, 20]);
  igual("discos sobra", C.calcularDiscos(20.5, 20).sobra, 0.5);
  igual("discos sin 25", lado(C.calcularDiscos(70, 20, [20, 10, 5, 2.5])), [20, 5]);
  // progresión con un historial inventado
  const f = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
  const hoy = (await import("/js/util.js")).hoy();
  const guarda = JSON.stringify(D.db.log["press-pecho"] || {});
  D.db.log["press-pecho"] = { [f(7)]: [{ kg: 50, reps: 12 }, { kg: 50, reps: 12 }, { kg: 50, reps: 12 }] };
  igual("sube peso", (({ kg, reps }) => ({ kg, reps }))(C.sugerencia("press-pecho", hoy)), { kg: 52.5, reps: 8 });
  D.db.log["press-pecho"] = { [f(7)]: [{ kg: 50, reps: 10 }, { kg: 50, reps: 9 }] };
  igual("una rep más", (({ kg, reps }) => ({ kg, reps }))(C.sugerencia("press-pecho", hoy)), { kg: 50, reps: 10 });
  D.db.log["press-pecho"] = { [f(14)]: [{ kg: 60, reps: 5 }], [f(7)]: [{ kg: 60, reps: 5 }, { kg: 60, reps: 4 }] };
  igual("baja si no llega", (({ kg, reps }) => ({ kg, reps }))(C.sugerencia("press-pecho", hoy)), { kg: 54, reps: 9 });
  D.db.log["dominadas-asistidas"] = { [f(5)]: [{ kg: 30, reps: 10 }, { kg: 30, reps: 10 }] };
  igual("asistido quita ayuda", C.sugerencia("dominadas-asistidas", hoy).kg, 27.5);
  D.db.log["press-pecho"] = JSON.parse(guarda);
  cierto("frase hoy", Array.isArray(C.frase("hoy", true)) && C.frase("hoy", true)[0].length > 5);
  cierto("consejo del día", C.consejoDelDia().length > 20);
  cierto("consejos con datos", Array.isArray(C.consejos()));
  // ---- rangos, rachas y logros
  const rg = R.calcularRangos();
  cierto("rangos con datos", Object.keys(rg.musculos).length >= 10, Object.keys(rg.musculos).length);
  cierto("rango general", rg.general && rg.general.rango.nombre);
  const ra = R.racha();
  cierto("racha", ra.semanas >= 1 && ra.mejor >= ra.semanas, JSON.stringify(ra));
  cierto("logros", Array.isArray(R.comprobarLogros()));
  // ---- música y alarma
  const wav = (() => { // 2 segundos de un tono, en WAV
    const sr = 22050, n = sr * 2, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / sr * 2 * Math.PI * 440) * 8000, true);
    return new File([b], "Mi_cancion_de_prueba.wav", { type: "audio/wav" });
  })();
  const r = await A.importar([wav]);
  igual("importar canción", r, { ok: 1, mal: 0 });
  igual("nombre canción", A.canciones().slice(-1)[0].nombre, "Mi cancion de prueba");
  const sono = await A.reproducir();
  await new Promise((s) => setTimeout(s, 600));
  cierto("suena", sono && A.estado().sonando, JSON.stringify(A.estado()));
  const al = A.programarAlarma(4);
  cierto("alarma programada", typeof al.cancelar === "function");
  al.cancelar();
  A.pausar();
  await new Promise((s) => setTimeout(s, 200));
  cierto("pausa", !A.estado().sonando);
  cierto("mini reproductor", !document.querySelector("#mini").hidden);
  await A.borrar(A.canciones().slice(-1)[0].id);
  return { ok: ok.length, fallos };
}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=ARGS)
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES")
        pg = await ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://127.0.0.1:8794/index.html#hoy"); await pg.wait_for_timeout(800)
        await pg.evaluate(DEMO); await pg.reload(); await pg.wait_for_timeout(1000)
        r = await pg.evaluate(PRUEBAS)
        print(f"{r['ok']} bien, {len(r['fallos'])} mal")
        for x in r["fallos"]: print("  FALLO", x)
        for e in errs: print("  ERROR", e)
        await b.close()
asyncio.run(main())
