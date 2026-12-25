/* Color neón de la app (lo eliges en Ajustes). */
import { NEONES } from "./datos.js";

export function ponerNeon(id) {
  const n = NEONES.find((x) => x.id === id) || NEONES[0];
  const r = document.documentElement;
  r.style.setProperty("--neon", n.hex);
  r.dataset.neon = n.id;
  return n.hex;
}
