import { mkdir, readFile, writeFile } from "node:fs/promises";

const INE = "https://servicios.ine.es/wstempus/js/ES/";
const CARPETA = new URL("../public/datos/renta/", import.meta.url);
const CAPITALES = {
  "Vitoria-Gasteiz": "01", "Albacete": "02", "Alicante/Alacant": "03", "Almería": "04", "Ávila": "05", "Badajoz": "06", "Palma": "07", "Barcelona": "08", "Burgos": "09", "Cáceres": "10",
  "Cádiz": "11", "Castelló de la Plana": "12", "Castellón de la Plana/Castelló de la Plana": "12", "Ciudad Real": "13", "Córdoba": "14", "Coruña, A": "15", "Cuenca": "16", "Girona": "17", "Granada": "18", "Guadalajara": "19",
  "Donostia/San Sebastián": "20", "Huelva": "21", "Huesca": "22", "Jaén": "23", "León": "24", "Lleida": "25", "Logroño": "26", "Lugo": "27", "Madrid": "28", "Málaga": "29", "Murcia": "30",
  "Pamplona/Iruña": "31", "Ourense": "32", "Oviedo": "33", "Palencia": "34", "Palmas de Gran Canaria, Las": "35", "Pontevedra": "36", "Salamanca": "37", "Santa Cruz de Tenerife": "38", "Santander": "39",
  "Segovia": "40", "Sevilla": "41", "Soria": "42", "Tarragona": "43", "Teruel": "44", "Toledo": "45", "València": "46", "Valencia": "46", "Valladolid": "47", "Bilbao": "48", "Zamora": "49", "Zaragoza": "50", "Ceuta": "51", "Melilla": "52",
};
const PROVINCIAS = new Set(Object.keys(CAPITALES).concat("Alicante/Alacant", "Palma", "València/Valencia"));
const capital = (n) => CAPITALES[n] ?? (/^(Alacant|Alicante)/.test(n) ? "03" : /^Castell(ó|ón) de la Plana/.test(n) ? "12" : /^(València|Valencia)(\/|$)/.test(n) ? "46" : undefined);
const bonito = (n) => n.replace(/^(.+), (.+)$/, (_, a, b) => `${b}${b.endsWith("'") ? "" : " "}${a}`);

async function pedir(ruta) {
  let fallo;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(INE + ruta, { signal: AbortSignal.timeout(200_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return JSON.parse(await r.text());
    } catch (e) {
      fallo = e;
      await new Promise((ok) => setTimeout(ok, 5000 * (i + 1)));
    }
  }
  throw new Error(`${ruta}: ${fallo.message}`);
}

const VERSION = 3;
const antes = await readFile(new URL("indice.json", CARPETA), "utf8").then(JSON.parse).catch(() => null);
if (antes?.version === VERSION && antes.provincias >= 52 && Date.now() - Date.parse(antes.leido) < 25 * 864e5) process.exit(0);
await mkdir(CARPETA, { recursive: true });

const tablas = (await pedir("TABLAS_OPERACION/ADRH")).filter((t) => /renta media y mediana/.test(t.Nombre)).map((t) => t.Id).sort((a, b) => a - b);
const simple = async (id, medida) => {
  const m = new Map();
  for (const s of await pedir(`DATOS_TABLA/${id}?nult=1&tip=A`)) {
    const p = s.Nombre.split(". ").map((x) => x.trim().replace(/\.$/, "")).filter(Boolean);
    if (!p.includes(medida) || s.Data?.[0]?.Valor == null) continue;
    const n = p.find((x) => x !== medida && x !== "Total" && x !== "Dato base");
    m.set(n, m.has(n) && !PROVINCIAS.has(n) ? null : s.Data[0].Valor);
  }
  return m;
};
const claves = (n) => n.split("/").map((x) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim());
const buscar = (mapa, n) => {
  if (mapa.has(n)) return mapa.get(n);
  const mias = claves(n === "Palma" ? "Palma de Mallorca" : n);
  const iguales = [...mapa].filter(([x]) => !x.startsWith("Resto ") && claves(x).some((k) => mias.includes(k)));
  return iguales.length === 1 ? iguales[0][1] : null;
};
const alquileres = await simple(59060, "Variación anual").catch(() => new Map());
const turisticas = await simple(39366, "Porcentaje de viviendas turísticas sobre el total de viviendas censadas").catch(() => new Map());

const indice = [];
const hechas = new Set();
let anio = null;
for (const id of tablas) {
  let datos;
  try {
    datos = await pedir(`DATOS_TABLA/${id}?nult=1&tip=A`);
  } catch (e) {
    console.warn(e.message);
    continue;
  }
  if (!Array.isArray(datos)) continue;
  const lugares = new Map();
  for (const s of datos) {
    const p = s.Nombre.split(". ").map((x) => x.trim().replace(/\.$/, "")).filter(Boolean);
    const medida = p.find((x) => /^(Renta neta media por|Mediana de la renta)/.test(x));
    const nombre = p.find((x) => x !== "Dato base" && !/^(Renta|Media de|Mediana de)/.test(x));
    const d = s.Data?.[0];
    if (!medida || !nombre || d?.Valor == null) continue;
    anio ??= d.Anyo;
    const l = lugares.get(nombre) ?? [null, null, null];
    l[medida.endsWith("persona") ? 0 : medida.endsWith("hogar") ? 1 : 2] = Math.round(d.Valor);
    lugares.set(nombre, l);
  }
  const nombres = [...lugares.keys()].filter((n) => !/ (distrito|sección) \d+$/.test(n));
  const cod = lugares.has("Total Nacional") ? null : nombres.map(capital).find((c) => c && !hechas.has(c));
  if (!cod) {
    console.warn(`Tabla ${id}: sin provincia (${nombres.slice(0, 3).join(", ")}; ${nombres.filter((n) => /plana|alacant|alicante/i.test(n)).join(", ")})`);
    continue;
  }
  hechas.add(cod);
  const zonas = {};
  const barrios = {};
  for (const [n, v] of lugares) {
    const m = /^(.+) (distrito|sección) (\d+)$/.exec(n);
    if (!m || v[0] == null) continue;
    if (m[2] === "distrito") (zonas[bonito(m[1])] ??= []).push([m[3], v[0], v[1]]);
    else (barrios[bonito(m[1])] ??= []).push(v[0]);
  }
  for (const k of Object.keys(zonas)) {
    if (zonas[k].length < 2) delete zonas[k];
    else zonas[k].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }
  const rangos = Object.fromEntries(Object.entries(barrios).filter(([, l]) => l.length > 2).map(([k, l]) => [k, [Math.min(...l), Math.max(...l), l.length]]));
  await writeFile(new URL(`${cod}.json`, CARPETA), JSON.stringify({ zonas, rangos }) + "\n");
  for (const n of nombres) {
    const v = lugares.get(n);
    if (v[0] == null) continue;
    indice.push([bonito(n), cod, v[0], v[1], v[2], buscar(alquileres, n), buscar(turisticas, n)]);
  }
}
if (hechas.size < 50 || indice.length < 5000) {
  console.error(`Renta municipal incompleta: ${hechas.size} provincias y ${indice.length} municipios`);
  process.exit(antes ? 0 : 1);
}
indice.sort((a, b) => a[0].localeCompare(b[0], "es"));
await writeFile(new URL("indice.json", CARPETA), JSON.stringify({ leido: new Date().toISOString().slice(0, 10), anio, version: VERSION, provincias: hechas.size, municipios: indice }) + "\n");
console.log(`${indice.length} municipios de ${hechas.size} provincias`);
