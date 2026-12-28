import { cuota } from "./hipoteca.js";
import { COMUNIDAD } from "./territorio.js";

export const GASTOS = [
  ["casa", "Alquiler", 640, "alquiler", "necesidad"],
  ["comida", "Comida y supermercado", 250, "alimentos", "necesidad"],
  ["luz", "Luz", 50, "luz", "necesidad"],
  ["gas", "Gas natural", 40, "gas", "necesidad"],
  ["butano", "Butano", 0, "butano", "necesidad"],
  ["agua", "Agua y basuras", 20, "agua", "necesidad"],
  ["gasolina", "Gasolina", 75, "gasolina", "necesidad"],
  ["gasoleo", "Gasóleo del coche", 0, "gasoleo", "necesidad"],
  ["coche", "Seguro, taller e ITV", 95, "transporte", "necesidad"],
  ["transporte", "Transporte público y taxi", 5, "transporte", "necesidad"],
  ["telefono", "Móvil, internet y equipos", 50, "comunicaciones", "necesidad"],
  ["seguros", "Seguros de casa, salud y otros", 25, "seguros", "necesidad"],
  ["salud", "Farmacia, dentista y gafas", 55, "salud", "necesidad"],
  ["higiene", "Higiene y peluquería", 35, "personal", "necesidad"],
  ["hogar", "Limpieza, muebles y arreglos", 40, "hogar", "necesidad"],
  ["estudios", "Estudios", 5, "educacion", "necesidad"],
  ["bares", "Bares y restaurantes", 75, "restaurantes", "gusto"],
  ["ropa", "Ropa y calzado", 50, "ropa", "gusto"],
  ["ocio", "Ocio, cultura y mascotas", 45, "ocio", "gusto"],
  ["viajes", "Viajes", 35, "ocio", "gusto"],
];
export const GRUPOS = [
  ["Casa", ["casa", "hogar"], "#2f6f9f", "#fff"],
  ["Comida", ["comida"], "#17765a", "#fff"],
  ["Luz, gas y agua", ["luz", "gas", "butano", "agua"], "#e0a93b", "#13262d"],
  ["Transporte", ["gasolina", "gasoleo", "coche", "transporte"], "#8c5a8a", "#fff"],
  ["Teléfono, seguros y salud", ["telefono", "seguros", "salud", "higiene", "estudios"], "#6b8790", "#13262d"],
  ["Bares, ropa, ocio y viajes", ["bares", "ropa", "ocio", "viajes"], "#b84f4f", "#fff"],
];
const METROS = [55, 70, 80, 90, 100];
const SOLO_QUIEN_TIENE = new Set(["gas", "butano", "combustible", "coche"]);

function media(D, capa, comunidad) {
  const P = D.provincias;
  if (!P) return null;
  let suma = 0;
  let gente = 0;
  for (const c of COMUNIDAD[comunidad]?.split(" ") ?? []) {
    const v = P[capa].valores[c];
    if (v == null) continue;
    suma += v * P.poblacion.valores[c];
    gente += P.poblacion.valores[c];
  }
  return gente ? suma / gente : (P[capa].nacional ?? null);
}

export function nivel(H, ingresos, grupo) {
  const T = H.ingresos;
  const x = Math.max(T[0][0], Math.min(T.at(-1)[0], ingresos || 1750));
  const i = Math.max(0, Math.min(T.length - 2, T.findIndex(([c]) => c > x) - 1));
  const [a, b] = [T[i], T[i + 1]];
  const r = x >= b[0] ? 1 : (x - a[0]) / (b[0] - a[0]);
  return a[1][grupo] + (b[1][grupo] - a[1][grupo]) * r;
}

export function orientativos(D, { personas, ingresos, comunidad, casa, auto, calor }) {
  const H = D.hogares;
  if (!H) return null;
  const ipc = (serie) => {
    const I = D.ipc?.partidas[serie]?.indice;
    const base = I?.filter(([m]) => m.startsWith(H.anio)).map((x) => x[1]);
    return base?.length ? I.at(-1)[1] / (base.reduce((a, b) => a + b, 0) / base.length) : 1;
  };
  const v = (k, serie) => {
    const { mes, grupo } = H.partidas[k];
    const f = H.miembros[personas - 1][grupo] * nivel(H, ingresos, grupo);
    const zona = Math.sqrt(Math.max(0.6, Math.min(1.7, H.comunidades[comunidad]?.[k] ?? 1)));
    return mes * (SOLO_QUIEN_TIENE.has(k) ? Math.sqrt(f) : f) * zona * ipc(serie);
  };
  const alquiler = media(D, "alquiler", comunidad);
  const prestamo = media(D, "hipoteca", comunidad);
  const vivienda = {
    alquiler: alquiler ? alquiler * METROS[personas - 1] * ipc("alquiler") : H.partidas.alquiler.mes * Math.sqrt(H.miembros[personas - 1].vivienda) * ipc("alquiler"),
    hipoteca: prestamo ? cuota(prestamo, 3, 300) : 700,
    pagada: H.partidas.comunidad.mes * ipc("vivienda"),
    familia: 0,
  };
  const r = {
    casa: vivienda[casa],
    comida: v("comida", "alimentos"),
    luz: v("luz", "luz") * (calor === "luz" ? 1.35 : 1),
    gas: calor === "gas" ? v("gas", "gas") : 0,
    butano: calor === "butano" ? v("butano", "butano") : 0,
    agua: v("agua", "agua"),
    gasolina: auto === "gasolina" ? v("combustible", "gasolina") : 0,
    gasoleo: auto === "gasoleo" ? v("combustible", "gasoleo") : 0,
    coche: auto === "no" ? 0 : v("coche", "transporte"),
    transporte: auto === "no" ? Math.max(20 * personas, v("transporte", "transporte") * 3) : v("transporte", "transporte"),
    telefono: v("telefono", "comunicaciones"),
    seguros: v("seguros", "seguros"),
    salud: v("salud", "salud"),
    higiene: v("higiene", "personal"),
    hogar: v("hogar", "hogar"),
    estudios: v("estudios", "educacion"),
    bares: v("bares", "restaurantes"),
    ropa: v("ropa", "ropa"),
    ocio: v("ocio", "ocio"),
    viajes: v("viajes", "ocio"),
  };
  for (const k of Object.keys(r)) r[k] = r[k] >= 60 ? Math.round(r[k] / 5) * 5 : Math.round(r[k]);
  return r;
}
