/* Guarda la app en el móvil para que funcione sin internet en el gym. */
const CACHE = "anotacionesgym-v5.0.0";
const ARCHIVOS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "js/ajustes.js",
  "js/alimentos.js",
  "js/app.js",
  "js/audio.js",
  "js/biblioteca.js",
  "js/camara.js",
  "js/coach.js",
  "js/comida.js",
  "js/datos.js",
  "js/descanso.js",
  "js/escaner.js",
  "js/graficas.js",
  "js/gym.js",
  "js/hoy.js",
  "js/insignias.js",
  "js/musica-ui.js",
  "js/off.js",
  "js/rangos.js",
  "js/registro.js",
  "js/stats.js",
  "js/tabla.js",
  "js/tema.js",
  "js/util.js",
  "js/visor.js",
  "js/visor3d.js",
  "fonts/Barlow-Medium.woff2",
  "fonts/Barlow-Regular.woff2",
  "fonts/Barlow-SemiBold.woff2",
  "fonts/BarlowCondensed-Bold.woff2",
  "fonts/BarlowCondensed-BoldItalic.woff2",
  "fonts/BarlowCondensed-SemiBold.woff2",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/icon.svg",
  "img/ej/abduccion-m.webp",
  "img/ej/abduccion.webp",
  "img/ej/aduccion-m.webp",
  "img/ej/aduccion.webp",
  "img/ej/aperturas-m.webp",
  "img/ej/aperturas.webp",
  "img/ej/crunch-m.webp",
  "img/ej/crunch.webp",
  "img/ej/curl-biceps-m.webp",
  "img/ej/curl-biceps.webp",
  "img/ej/curl-femoral-m.webp",
  "img/ej/curl-femoral.webp",
  "img/ej/curl-martillo-m.webp",
  "img/ej/curl-martillo.webp",
  "img/ej/dominadas-asistidas-m.webp",
  "img/ej/dominadas-asistidas.webp",
  "img/ej/elevacion-piernas-m.webp",
  "img/ej/elevacion-piernas.webp",
  "img/ej/elevaciones-laterales-m.webp",
  "img/ej/elevaciones-laterales.webp",
  "img/ej/extension-cuadriceps-m.webp",
  "img/ej/extension-cuadriceps.webp",
  "img/ej/extension-espalda-m.webp",
  "img/ej/extension-espalda.webp",
  "img/ej/flexiones-m.webp",
  "img/ej/flexiones.webp",
  "img/ej/fondos-asistidos-m.webp",
  "img/ej/fondos-asistidos.webp",
  "img/ej/fondos-triceps-m.webp",
  "img/ej/fondos-triceps.webp",
  "img/ej/gemelos-m.webp",
  "img/ej/gemelos.webp",
  "img/ej/hip-thrust-m.webp",
  "img/ej/hip-thrust.webp",
  "img/ej/jalon-pecho-m.webp",
  "img/ej/jalon-pecho.webp",
  "img/ej/neutro-m.webp",
  "img/ej/neutro.webp",
  "img/ej/peso-muerto-m.webp",
  "img/ej/peso-muerto-rumano-m.webp",
  "img/ej/peso-muerto-rumano.webp",
  "img/ej/peso-muerto.webp",
  "img/ej/plancha-m.webp",
  "img/ej/plancha.webp",
  "img/ej/press-banca-m.webp",
  "img/ej/press-banca.webp",
  "img/ej/press-hombro-m.webp",
  "img/ej/press-hombro.webp",
  "img/ej/press-inclinado-m.webp",
  "img/ej/press-inclinado.webp",
  "img/ej/press-pecho-m.webp",
  "img/ej/press-pecho.webp",
  "img/ej/press-piernas-m.webp",
  "img/ej/press-piernas.webp",
  "img/ej/remo-barra-m.webp",
  "img/ej/remo-barra.webp",
  "img/ej/remo-sentado-m.webp",
  "img/ej/remo-sentado.webp",
  "img/ej/sentadilla-m.webp",
  "img/ej/sentadilla.webp",
  "img/ej/triceps-polea-m.webp",
  "img/ej/triceps-polea.webp",
  "img/ej/zancadas-m.webp",
  "img/ej/zancadas.webp",
  "img/heroes/curl-biceps-m.webp",
  "img/heroes/curl-biceps.webp",
  "img/heroes/dominadas-asistidas-m.webp",
  "img/heroes/dominadas-asistidas.webp",
  "img/heroes/peso-muerto-m.webp",
  "img/heroes/peso-muerto.webp",
  "img/heroes/press-banca-m.webp",
  "img/heroes/press-banca.webp",
  "img/heroes/press-hombro-m.webp",
  "img/heroes/press-hombro.webp",
  "img/heroes/remo-sentado-m.webp",
  "img/heroes/remo-sentado.webp",
  "img/heroes/sentadilla-m.webp",
  "img/heroes/sentadilla.webp",
  "img/heroes/zancadas-m.webp",
  "img/heroes/zancadas.webp",
  "modelos/cuerpo-5.bin",
  "modelos/cuerpo-5.json",
  "modelos/musculos-5.png",
  "modelos/relieve-5.webp",
  "modelos/sombra-5.webp",
];
// lo que no cambia entre versiones se sirve directamente de la caché
const FIJO = /\/(img|fonts|icons|modelos)\/|visor3d\.js$|escaner\.js$|alimentos\.js$/;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (FIJO.test(url.pathname)) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((resp) => {
      const copia = resp.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copia));
      return resp;
    })));
    return;
  }
  // el resto: primero la red (para tener lo último) y, sin conexión, lo guardado
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("index.html")))
  );
});
