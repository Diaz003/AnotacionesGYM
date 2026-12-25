/* Vectores 3D (arrays [x, y, z]) y cinemática inversa de dos huesos. */
export const v3 = (x = 0, y = 0, z = 0) => [x, y, z];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const esc = (v, k) => [v[0] * k, v[1] * k, v[2] * k];

// codo/rodilla: raíz, objetivo, largos de los dos huesos y "polo" (hacia dónde se dobla)
export function ik3(root, target, a, b, pole) {
  const d = sub(target, root);
  const dist = Math.min(Math.max(len(d), Math.abs(a - b) + 0.01), a + b - 0.01);
  const dir = norm(d);
  let p = sub(pole, [dir[0] * dot(pole, dir), dir[1] * dot(pole, dir), dir[2] * dot(pole, dir)]);
  if (len(p) < 1e-4) p = Math.abs(dir[1]) < 0.9 ? cross(dir, [0, 1, 0]) : cross(dir, [1, 0, 0]);
  p = norm(p);
  const cosA = (a * a + dist * dist - b * b) / (2 * a * dist);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const j = add(add(root, dir, a * cosA), p, a * sinA);
  return [j, add(j, norm(sub(target, j)), b)];
}
