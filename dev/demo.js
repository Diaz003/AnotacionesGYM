// Datos de ejemplo inventados para probar la app (sin nombre). Se ejecuta en la página.
() => {
  const pad = (n) => String(n).padStart(2, '0');
  const f = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); };
  const dow = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return (x.getDay() + 6) % 7; };
  const D = window.__gym.D;
  const d = JSON.parse(JSON.stringify(D.db));
  d.perfil = { nombre: '', sexo: 'h', edad: 21, altura: 178, peso: 74.5, actividad: 1.55, objetivo: 'ganar', kcalManual: null };
  d.objetivos = { sueno: 8, kmSemana: 12, entrenosSemana: 4 };
  d.log = {}; d.rutinaDia = {}; d.extraDia = {}; d.comidas = []; d.sueno = {}; d.cardio = []; d.pesos = {}; d.logros = {}; d.usos = {}; d.misAlimentos = {};
  const base = { 'press-piernas': 120, 'extension-cuadriceps': 45, 'curl-femoral': 35, 'abduccion': 55, 'aduccion': 50, 'press-pecho': 55, 'aperturas': 40, 'press-hombro': 35, 'fondos-asistidos': 30, 'fondos-triceps': 45, 'dominadas-asistidas': 30, 'jalon-pecho': 55, 'remo-sentado': 55, 'curl-biceps': 12, 'extension-espalda': 0 };
  const plan = { 0: 'piernas', 1: 'pecho', 3: 'espalda', 5: 'fullbody' };
  const rnd = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  for (let n = 60; n >= 1; n--) {
    const rid = plan[dow(n)];
    if (rid && rnd(n) > 0.08) {
      d.rutinaDia[f(n)] = rid;
      const r = d.rutinas.find((x) => x.id === rid);
      for (const e of r.ejercicios) {
        const b = base[e.id] ?? 20, asist = e.id.includes('asistid');
        const prog = asist ? -Math.floor((60 - n) / 12) * 2.5 : Math.floor((60 - n) / 10) * 2.5;
        const kg = Math.max(0, b + prog);
        (d.log[e.id] ||= {})[f(n)] = [0, 1, 2].map((k) => ({ kg, reps: Math.max(6, 12 - k - Math.round(rnd(n + k) * 2)), rir: k === 2 ? 1 : 2 }));
      }
    }
    if (rnd(n * 3) > 0.1) {
      const h = 6.4 + rnd(n * 7) * 2.1;
      const lev = 7 * 60 + 15 + Math.round(rnd(n * 5) * 4) * 15, ac = lev - Math.round(h * 60) + 1440;
      d.sueno[f(n)] = { acostarse: pad(Math.floor(ac / 60) % 24) + ':' + pad(ac % 60), levantarse: pad(Math.floor(lev / 60)) + ':' + pad(lev % 60), horas: Math.round((Math.round(h * 60) / 60) * 100) / 100, calidad: 2 + Math.round(rnd(n * 11) * 3), nota: '' };
    }
    if (rnd(n * 13) > 0.2) [['desayuno', 'Avena con plátano', 520, 18, 80, 12], ['comida', 'Arroz con pollo', 720, 52, 86, 14], ['merienda', 'Yogur griego 0% con nueces', 260, 18, 10, 16], ['cena', 'Salmón con patatas', 700, 40, 52, 34]]
      .forEach(([m, nom, k, p, c, g], i) => d.comidas.push({ id: 'c' + n + '-' + i, f: f(n), momento: m, nombre: nom, items: [{ nombre: nom, g: 0, kcal: Math.round(k * (0.9 + rnd(n + i) * 0.25)), p, c, gr: g }], foto: false, fuente: 'manual', ts: n * 10 + i }));
    if ([2, 4, 6].includes(dow(n)) && rnd(n * 17) > 0.2) { const km = Math.round((4 + rnd(n * 19) * 4) * 10) / 10; d.cardio.push({ id: 'k' + n, f: f(n), tipo: 'correr', km, min: Math.round(km * 5.6), kcal: Math.round(km * 70), nota: '', ts: n }); }
    if (n % 7 === 0) d.pesos[f(n)] = Math.round((73.4 + (60 - n) * 0.02) * 10) / 10;
  }
  d.rutinaDia[f(0)] = 'piernas';
  d.log['press-piernas'][f(0)] = [{ kg: 135, reps: 12, rir: 2 }, { kg: 135, reps: 11, rir: 1 }];
  d.sueno[f(0)] = { acostarse: '23:35', levantarse: '07:20', horas: 7.75, calidad: 4, nota: '' };
  const it = (nombre, g, b, ref) => ({ nombre, g, kcal: Math.round(b[0] * g / 100), p: Math.round(b[1] * g) / 100, c: Math.round(b[2] * g) / 100, gr: Math.round(b[3] * g) / 100, ref, b });
  d.comidas.push({ id: 'h1', f: f(0), momento: 'desayuno', nombre: 'Copos de avena, plátano y leche semidesnatada', items: [it('Copos de avena', 60, [379, 13.2, 57.6, 6.5], 'u08120'), it('Plátano', 110, [88, 1.1, 19.7, 0], 'c13005'), it('Leche semidesnatada', 250, [48, 3.5, 5, 1.6], 'c19041')], foto: false, fuente: 'tabla', ts: 1 });
  d.comidas.push({ id: 'h2', f: f(0), momento: 'comida', nombre: 'Arroz blanco (cocido), pechuga de pollo a la plancha y aceite de oliva', items: [it('Arroz blanco (cocido)', 200, [130, 2.7, 27.8, 0.3], 'u20045'), it('Pechuga de pollo a la plancha', 150, [141, 30.1, 0, 2], 'c36018'), it('Aceite de oliva', 10, [899, 0.3, 0, 99.9], 'c17270')], foto: false, fuente: 'tabla', ts: 2 });
  d.usos = { c36018: { n: 9, ts: Date.now() - 1000, g: 150 }, u20045: { n: 8, ts: Date.now() - 2000, g: 200 }, c13005: { n: 6, ts: Date.now() - 3000, g: 110 } };
  d.pesos[f(0)] = 74.5;
  D.reemplazarTodo(d);
}
