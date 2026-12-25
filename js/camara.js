/* Escáner de códigos de barras con la cámara.
   - Android/Chrome: BarcodeDetector (nativo).
   - iPhone: ZXing (js/escaner.js), que se carga solo cuando hace falta.
   escanearCodigo() devuelve el código leído o escrito, o null si lo cierras. */
import { $, icono, vibrar } from "./util.js";

let lectorZX = null;
const cargarZX = () => (lectorZX ||= import("./escaner.js").then((m) => m.leer));

async function detectorNativo() {
  try {
    if (!("BarcodeDetector" in window)) return null;
    const f = await window.BarcodeDetector.getSupportedFormats();
    const quiero = ["ean_13", "ean_8", "upc_a", "upc_e"].filter((x) => f.includes(x));
    return quiero.length ? new window.BarcodeDetector({ formats: quiero }) : null;
  } catch (e) { return null; }
}

const valido = (c) => {
  if (!/^\d{8}$|^\d{12,14}$/.test(c)) return false;
  if (c.length === 8 && c[0] === "0") return true; // UPC-E: el control va aparte
  const d = c.split("").map(Number), ctl = d.pop();
  const s = d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0);
  return (10 - (s % 10)) % 10 === ctl;
};

export function escanearCodigo() {
  return new Promise((resolver) => {
    // es un <dialog> para que quede por encima de la hoja abierta
    const el = document.createElement("dialog");
    el.className = "escaner";
    el.setAttribute("aria-label", "Escanear código de barras");
    el.innerHTML = `
      <video playsinline muted autoplay></video>
      <div class="esc-velo"><div class="esc-marco"><i></i></div></div>
      <header class="esc-cab"><b>Escanea el código</b><button class="icono" type="button" data-cerrar aria-label="Cerrar">${icono("x")}</button></header>
      <p class="esc-ayuda" aria-live="polite">Pon el código de barras dentro del recuadro</p>
      <form class="esc-pie" novalidate>
        <div class="esc-botones">
          <button class="btn sec" type="button" data-luz hidden>Linterna</button>
          <button class="btn sec" type="button" data-escribir>Escribir el número</button>
        </div>
        <label class="esc-manual" hidden><span>Número del código (debajo de las barras)</span>
          <span class="fila"><input inputmode="numeric" pattern="[0-9]*" maxlength="14" autocomplete="off" placeholder="8410000000000">
          <button class="btn" type="submit">Buscar</button></span></label>
      </form>`;
    document.body.appendChild(el);
    el.showModal();
    document.documentElement.classList.add("sin-scroll");
    const video = $("video", el), ayuda = $(".esc-ayuda", el);
    let stream = null, vivo = true, temp = 0, ultimo = "", veces = 0, luz = false;
    const lienzo = document.createElement("canvas");
    const ctx = lienzo.getContext("2d", { willReadFrequently: true });

    const terminar = (codigo) => {
      if (!vivo) return;
      vivo = false;
      clearTimeout(temp);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      document.removeEventListener("visibilitychange", alOcultar);
      document.documentElement.classList.remove("sin-scroll");
      el.classList.add("saliendo");
      setTimeout(() => { try { el.close(); } catch (e) {} el.remove(); }, 180);
      resolver(codigo);
    };
    const alOcultar = () => { if (document.visibilityState === "hidden") terminar(null); };
    document.addEventListener("visibilitychange", alOcultar);

    const manual = (txt) => {
      const l = $(".esc-manual", el);
      l.hidden = false;
      $("[data-escribir]", el).hidden = true;
      if (txt) ayuda.textContent = txt;
      setTimeout(() => $("input", l).focus(), 50);
    };

    el.addEventListener("click", async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-cerrar")) terminar(null);
      if (b.hasAttribute("data-escribir")) manual();
      if (b.hasAttribute("data-luz") && stream) {
        luz = !luz;
        try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: luz }] }); b.classList.toggle("on", luz); } catch (err) {}
      }
    });
    $("form", el).addEventListener("submit", (e) => {
      e.preventDefault();
      const c = $("input", el).value.replace(/\D/g, "");
      if (c.length < 8) { ayuda.textContent = "Ese número es muy corto: suelen ser 13 cifras"; return; }
      terminar(c);
    });
    el.addEventListener("cancel", (e) => { e.preventDefault(); terminar(null); });

    // lee un trozo del centro del vídeo y se lo pasa al lector
    const leerZX = async () => {
      const leer = await cargarZX();
      const tick = () => {
        if (!vivo) return;
        const vw = video.videoWidth, vh = video.videoHeight;
        if (vw && vh) {
          const w = Math.min(vw, 1280) * 0.86, h = Math.min(vh * 0.42, w * 0.5);
          const k = Math.min(1, 960 / w);
          lienzo.width = Math.round(w * k); lienzo.height = Math.round(h * k);
          ctx.drawImage(video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, lienzo.width, lienzo.height);
          const px = ctx.getImageData(0, 0, lienzo.width, lienzo.height).data;
          const lum = new Uint8ClampedArray(lienzo.width * lienzo.height);
          for (let i = 0, j = 0; j < lum.length; i += 4, j++) lum[j] = (px[i] + 2 * px[i + 1] + px[i + 2]) >> 2;
          const c = leer(lum, lienzo.width, lienzo.height);
          if (c && valido(c)) {
            // dos lecturas iguales seguidas: así no se cuela un número mal leído
            if (c === ultimo) veces++; else { ultimo = c; veces = 1; }
            if (veces >= 2) { vibrar(40); return terminar(c); }
          }
        }
        temp = setTimeout(tick, 90);
      };
      tick();
    };
    const leerNativo = (det) => {
      const tick = async () => {
        if (!vivo) return;
        try {
          const r = await det.detect(video);
          const c = r && r[0] && r[0].rawValue;
          if (c && valido(c)) { vibrar(40); return terminar(c); }
        } catch (e) {}
        temp = setTimeout(tick, 120);
      };
      tick();
    };

    (async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return manual("Este navegador no deja usar la cámara. Escribe el número del código.");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      } catch (err) {
        const t = err && err.name === "NotAllowedError"
          ? "No tengo permiso para la cámara. Puedes darlo en los ajustes del navegador o escribir el número."
          : "No he podido abrir la cámara. Escribe el número del código.";
        return manual(t);
      }
      if (!vivo) { stream.getTracks().forEach((t) => t.stop()); return; }
      video.srcObject = stream;
      try { await video.play(); } catch (e) {}
      const pista = stream.getVideoTracks()[0];
      try {
        const cap = pista.getCapabilities ? pista.getCapabilities() : {};
        if (cap.torch) $("[data-luz]", el).hidden = false;
        if (cap.focusMode && cap.focusMode.includes("continuous")) pista.applyConstraints({ advanced: [{ focusMode: "continuous" }] }).catch(() => {});
      } catch (e) {}
      const det = await detectorNativo();
      if (det) leerNativo(det); else leerZX().catch(() => manual("No he podido cargar el lector. Escribe el número del código."));
    })();
  });
}

export const codigoValido = valido;
