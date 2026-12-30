import { ESCALA, REGLAS, escala, pasos, minimoPersonal } from "./fiscal.js";

const F = Infinity;
export const ESTATAL = ESCALA.map(([h, t]) => [h, t / 2]);

export const AUTONOMICAS = {
  "Andalucía": [[13000, 9.5], [21100, 12], [35200, 15], [60000, 18.5], [F, 22.5]],
  "Aragón": [[13072.5, 9.5], [21210, 12], [36960, 15], [52500, 18.5], [60000, 20.5], [80000, 23], [90000, 24], [130000, 25], [F, 25.5]],
  "Asturias, Principado de": [[12450, 9], [17707.2, 12], [33007.2, 14], [53407.2, 19.2], [70000, 21.5], [90000, 22.5], [175000, 25], [F, 26]],
  "Balears, Illes": [[10000, 9], [18000, 11.25], [30000, 14.25], [48000, 17.5], [70000, 19], [90000, 21.75], [120000, 22.75], [175000, 23.75], [F, 24.75]],
  "Canarias": [[13748, 9], [19422, 11.5], [35924, 14], [57566, 18.5], [93268, 23.5], [123745, 25], [F, 26]],
  "Cantabria": [[13000, 8.5], [21000, 11], [35200, 14.5], [60000, 18], [90000, 22.5], [F, 24.5]],
  "Castilla - La Mancha": [[12450, 9.5], [20200, 12], [35200, 15], [60000, 18.5], [F, 22.5]],
  "Castilla y León": [[12450, 9], [20200, 12], [35200, 14], [53407.2, 18.5], [F, 21.5]],
  "Cataluña": [[12500, 9.5], [22000, 12.5], [33000, 16], [53000, 19], [90000, 21.5], [120000, 23.5], [175000, 24.5], [F, 25.5]],
  "Comunitat Valenciana": [[12000, 8.8], [22000, 11.7], [32000, 14.6], [42000, 17], [52000, 19.4], [62000, 21.9], [72000, 24.4], [100000, 26.1], [150000, 27.35], [200000, 28.35], [F, 29.35]],
  "Extremadura": [[12450, 7.75], [20200, 9.75], [24200, 16], [35200, 17.5], [60000, 21], [80200, 23.5], [99200, 24], [120200, 24.5], [F, 25]],
  "Galicia": [[12985.35, 9], [21068.6, 11.65], [35200, 14.9], [60000, 18.4], [F, 22.5]],
  "Madrid, Comunidad de": [[13362.22, 8.5], [19004.63, 10.7], [35425.68, 12.8], [57320.4, 17.4], [F, 20.5]],
  "Murcia, Región de": [[12450, 9.5], [20200, 11.2], [34000, 13.3], [60000, 17.9], [F, 22.5]],
  "Rioja, La": [[12450, 8], [20200, 10.6], [35200, 13.6], [40000, 17.8], [50000, 18.3], [60000, 19], [120000, 24.5], [F, 27]],
  "Ceuta": null,
  "Melilla": null,
};
for (const k of Object.keys(AUTONOMICAS)) AUTONOMICAS[k] = AUTONOMICAS[k]?.map(([h, t]) => [h, t / 100]) ?? ESTATAL;

const TIPOS = {
  2026: {
    "Andalucía": [9.25, 11.75, 14.75, 18.25],
    "Galicia": [8.75, 11.4, 14.65, 18.15],
  },
  2027: {
    "Aragón": [9.25, 11.75, 14.75, 18.25],
    "Castilla y León": [8.75],
    "Comunitat Valenciana": [8.7, 11.6, 14.5, 16.9, 19.3, 21.8, 24.3, 26, 27.25, 28.25, 29.25],
    "Extremadura": [7.5, 9.5],
  },
};
const LIMITES = { "Canarias": [14064, 19869, 36750, 58890, 95413, 126591, F] };
const NUEVAS = { 2026: ["Andalucía", "Galicia", "Canarias"], 2027: ["Andalucía", "Galicia", "Canarias", "Aragón", "Castilla y León", "Extremadura"] };
export const conRebaja = (c, anio) => (NUEVAS[anio] ?? []).includes(c);

export function autonomica(c, anio = 2026) {
  if (!AUTONOMICAS[c]) return null;
  const nuevos = Object.assign({}, ...Object.keys(TIPOS).filter((a) => a <= anio).map((a) => TIPOS[a]))[c] ?? [];
  return AUTONOMICAS[c].map(([h, t], i) => [LIMITES[c]?.[i] ?? h, nuevos[i] != null ? nuevos[i] / 100 : t]);
}

export const AHORRO = [[6000, 0.19], [50000, 0.21], [200000, 0.23], [300000, 0.27], [F, 0.3]];

const DIEZ = { base: 6105, m65: 1265, m75: 1540, hijos: [2640, 2970, 4400, 4950], bebe: 3080, d33: 3300, d65: 13200 };
const MINIMOS = {
  "Andalucía": { base: 5790, m65: 1200, m75: 1460, hijos: [2510, 2820, 4170, 4700], bebe: 2920, d33: 3130, d65: 12520 },
  "Asturias, Principado de": DIEZ,
  "Comunitat Valenciana": DIEZ,
  "Balears, Illes": { base: 5550, m65: 1265, m75: 1540, hijos: [2400, 2970, 4400, 4950], bebe: 2800, d33: 3300, d65: 13200 },
  "Canarias": { base: 5606, m65: 1162, m75: 1414, hijos: [2424, 2727, 4040, 4545], bebe: 2828, d33: 3030, d65: 12120 },
  "Galicia": { base: 5789, m65: 1199, m75: 1460, hijos: [2503, 2816, 4172, 4694], bebe: 2920, d33: 3129, d65: 12516 },
  "Madrid, Comunidad de": { base: 5956.65, m65: 1234.26, m75: 1502.58, hijos: [2575.85, 2897.83, 4400, 4950], bebe: 3005.16, d33: 3219.81, d65: 12879.25 },
};

export const esCiudad = (c) => c === "Ceuta" || c === "Melilla";

export function combinada(c, anio) {
  const a = autonomica(c, anio);
  if (!a) return null;
  const cortes = [...new Set([...ESTATAL, ...a].map((x) => x[0]))].sort((x, y) => x - y);
  const tipo = (t, h) => t.find((x) => h <= x[0])[1];
  return cortes.map((h) => [h, tipo(ESTATAL, h) + tipo(a, h)]);
}

export function cuotas(base, perfil, c) {
  const tabla = autonomica(c, perfil.anio);
  if (!tabla) return null;
  const general = minimoPersonal(perfil);
  const estatal = Math.max(0, escala(base, ESTATAL) - escala(general, ESTATAL));
  const minimo = minimoPersonal(perfil, MINIMOS[c]);
  const suya = Math.max(0, escala(base, tabla) - escala(minimo, tabla));
  const integra = estatal + suya;
  const porMinimo = escala(base, ESTATAL) + escala(base, tabla) - integra;
  const trasCiudad = esCiudad(c) ? integra * 0.4 : integra;
  return { base, minimo: general, minimoAutonomico: minimo, estatal, autonomica: suya, porMinimo, ciudad: integra - trasCiudad, total: trasCiudad };
}

export function declaracion(bruto, perfil, c, menos = 0) {
  const p = pasos(bruto, perfil);
  const plan = perfil.pension ? 0 : Math.min(perfil.plan ?? 0, 10000, 0.3 * Math.max(0, p.rnt - p.gastos));
  const sindicato = perfil.pension ? 0 : (perfil.sindicato ?? 0);
  const q = cuotas(Math.max(0, p.base + (p.base > 0 ? p.familia : 0) - menos - plan - sindicato), perfil, c);
  if (!q) return null;
  const d = REGLAS[perfil.anio].deduccionRenta;
  const deduccion = perfil.pension || p.bruto >= d.fin ? 0 : Math.min(q.total, p.bruto <= d.hasta ? d.importe : d.importe - d.pendiente * (p.bruto - d.hasta));
  return { ...q, plan, sindicato, deduccion, deduccionReal: Math.min(q.total, deduccion), total: q.total - deduccion };
}

export function conjunta(bruto, perfil, c, pareja = 0, conHijos = false) {
  const d = declaracion(bruto, perfil, c);
  if (!d) return null;
  const base = Math.max(0, d.base - (conHijos ? 2150 : 3400) + Math.max(0, pareja) * 0.9352);
  const q = cuotas(base, conHijos ? perfil : { ...perfil, compartidos: false }, c);
  const suya = pareja > 0 ? declaracion(pareja, { ...perfil, especie: 0, plan: 0, flexible: 0, sindicato: 0, margen: 0, discapacidad: 0 }, c) : null;
  const deduccionReal = Math.min(q.total, d.deduccion);
  return { ...q, deduccionReal, total: q.total - deduccionReal, pareja: Math.max(0, suya?.total ?? 0) };
}
