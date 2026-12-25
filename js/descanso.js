/* Temporizador de descanso entre series. Al acabar baja tu música y pita fuerte. */
import { $, icono, vibrar } from "./util.js";
import * as D from "./datos.js";
import * as A from "./audio.js";
import { frase } from "./coach.js";

const t = { fin: 0, total: 0, int: 0, el: null, alarma: null, avisado: false };

export const descansoActivo = () => !!t.el;

function programar() {
  if (t.alarma) t.alarma.cancelar();
  const quedan = (t.fin - Date.now()) / 1000;
  t.alarma = quedan > 0.2 ? A.programarAlarma(quedan) : null;
}

export function empezarDescanso(seg, siguiente = "") {
  pararDescanso(true);
  A.activar();
  t.total = seg;
  t.fin = Date.now() + seg * 1000;
  t.avisado = false;
  const el = document.createElement("div");
  el.className = "timer";
  el.setAttribute("role", "timer");
  el.innerHTML = `<svg class="aro" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><circle class="v" cx="32" cy="32" r="28" pathLength="100"/></svg>
    <div class="crece"><div class="t num" aria-live="off"></div><div class="lbl">${siguiente ? `Luego: ${siguiente}` : "Descansa. Respira."}</div></div>
    <button class="icono" type="button" data-t="-15" aria-label="Quitar 15 segundos">−15</button>
    <button class="icono" type="button" data-t="15" aria-label="Añadir 15 segundos">+15</button>
    <button class="icono" type="button" data-t="x" aria-label="Cerrar descanso">${icono("x")}</button>`;
  el.onclick = (e) => {
    const b = e.target.closest("[data-t]");
    if (!b) return;
    A.activar();
    if (b.dataset.t === "x") return pararDescanso();
    t.fin = Math.max(Date.now() + 1000, (t.avisado ? Date.now() : t.fin) + +b.dataset.t * 1000);
    if (t.avisado) { t.total = (t.fin - Date.now()) / 1000; }
    t.avisado = false;
    el.classList.remove("fin");
    $(".lbl", el).textContent = siguiente ? `Luego: ${siguiente}` : "Descansa. Respira.";
    programar();
    tick();
  };
  document.body.appendChild(el);
  document.body.classList.add("con-timer");
  t.el = el;
  programar();
  A.pantallaEncendida("descanso", true);
  const tick = () => {
    const quedan = Math.ceil((t.fin - Date.now()) / 1000);
    const s = Math.max(0, quedan);
    $(".t", el).textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    $(".aro .v", el).style.strokeDashoffset = String(100 - Math.max(0, Math.min(100, (s / t.total) * 100)));
    if (quedan <= 0 && !t.avisado) {
      t.avisado = true;
      el.classList.add("fin");
      $(".lbl", el).textContent = frase("descanso");
      if (D.db.ajustes.vibrar && Date.now() - t.fin < 2500) vibrar([220, 90, 220, 90, 320]);
    }
    if (quedan < -20) pararDescanso();
  };
  t.tick = tick;
  tick();
  t.int = setInterval(tick, 250);
}

export function pararDescanso(sinSonido = false) {
  clearInterval(t.int);
  if (t.alarma && (!t.avisado || sinSonido)) t.alarma.cancelar();
  t.alarma = null;
  if (t.el) t.el.remove();
  t.el = null;
  document.body.classList.remove("con-timer");
  A.pantallaEncendida("descanso", false);
}

document.addEventListener("visibilitychange", () => {
  if (!t.el || document.visibilityState !== "visible") return;
  // al volver, si el descanso ya acabó hace rato, no queremos un pitido tardío
  if (Date.now() - t.fin > 2500 && t.alarma) { t.alarma.cancelar(); t.alarma = null; }
  else if (Date.now() < t.fin) programar();
  t.tick && t.tick();
});
