import { mkdir, readFile, writeFile } from "node:fs/promises";

const CARPETA = new URL("../public/datos/", import.meta.url);
const INE = "https://servicios.ine.es/wstempus/js/ES/";
const HOY = new Date();
const DIA = 864e5;

const leer = async (nombre, porDefecto) => {
  try {
    return JSON.parse(await readFile(new URL(nombre, CARPETA), "utf8"));
  } catch {
    return porDefecto;
  }
};
const guardar = (nombre, datos) => writeFile(new URL(nombre, CARPETA), JSON.stringify(datos) + "\n");

async function pedir(url, { texto = false, accept = "application/json" } = {}) {
  let fallo;
  for (let intento = 0; intento < 3; intento++) {
    try {
      const r = await fetch(url, {
        headers: { accept, "user-agent": "bolsillo-espana (github.com/wencescarlos/bolsillo-espana)" },
        signal: AbortSignal.timeout(90_000),
      });
      if (r.status === 404 && texto === "opcional") return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return texto === true ? await r.text() : await r.json();
    } catch (e) {
      fallo = e;
      await new Promise((ok) => setTimeout(ok, 4000 * (intento + 1)));
    }
  }
  throw new Error(`${url}: ${fallo.cause?.code ?? fallo.message}`);
}

function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}

const mes = (d) => `${d.Anyo}-${d.T3_Periodo.replace("M", "")}`;
const trimestre = (d) => `${d.Anyo}-T${d.T3_Periodo.replace(/\D/g, "")}`;
const puntos = (serie, clave = mes) =>
  serie.Data.filter((d) => d.Valor != null)
    .map((d) => [clave(d), d.Valor])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
const partes = (nombre) => nombre.split(". ").map((p) => p.replace(/\.\s*$/, "").trim()).filter(Boolean);

const llano = (t) => t.normalize("NFD").replace(/[^a-zA-Z0-9]+/g, " ").toLowerCase().trim();

const PARTIDAS = {
  general: "Índice general",
  alimentos: "Alimentos y bebidas no alcohólicas",
  vivienda: "Vivienda, agua, electricidad, gas y otros combustibles",
  transporte: "Transporte",
  ropa: "Vestido y calzado",
  hogar: "Muebles, artículos del hogar y artículos para el mantenimiento corriente del hogar",
  salud: "Sanidad",
  comunicaciones: "Información y comunicaciones",
  ocio: "Actividades recreativas, deporte y cultura",
  educacion: "Enseñanza",
  restaurantes: "Restaurantes y servicios de alojamiento",
  seguros: "Seguros y servicios financieros",
  personal: "Cuidado personal, protección social, y bienes y servicios diversos",
};
const DETALLE = {
  alquiler: "Alquiler de vivienda principal",
  agua: "Suministro de agua a través de sistemas de red",
  luz: "Electricidad",
  gas: "Gas natural",
  butano: "Hidrocarburos licuados",
  gasolina: "Gasolina",
  gasoleo: "Gasóleo",
  pan: "Pan y productos de panadería",
  carne: "Carne, fresca, refrigerada o congelada",
  pescado: "Pescado, fresco, refrigerado o congelado",
  leche: "Leche desnatada y semidesnatada",
  huevos: "Huevos",
  aceite: "Aceites vegetales",
  cafe: "Café y sucedáneos de café",
};

async function ipc() {
  const [grupos, subclases, comunidades] = await Promise.all([
    pedir(`${INE}DATOS_TABLA/76125?nult=1&tip=A`),
    pedir(`${INE}DATOS_TABLA/76128?nult=1&tip=A`),
    pedir(`${INE}DATOS_TABLA/76136?nult=1&tip=A`),
  ]);
  const buscar = (tabla, nombre, dato) => {
    const s = tabla.find((x) => {
      const p = partes(x.Nombre);
      return p[0] === "Nacional" && llano(p.slice(1, -1).join(" ")) === llano(nombre) && p.at(-1) === dato;
    });
    exigir(s, `No aparece la serie «${nombre}: ${dato}». Parecidas: ${tabla
      .filter((x) => llano(x.Nombre).includes(llano(nombre).split(" ")[0]))
      .slice(0, 6)
      .map((x) => x.Nombre)
      .join(" | ")}`);
    return s.COD;
  };
  const serie = async (cod, desde) => puntos(await pedir(`${INE}DATOS_SERIE/${cod}?date=${desde}:&tip=A`));
  const partidas = {};
  for (const [tabla, lista] of [[grupos, PARTIDAS], [subclases, DETALLE]])
    for (const [clave, nombre] of Object.entries(lista))
      partidas[clave] = {
        nombre,
        anual: await serie(buscar(tabla, nombre, "Variación anual"), "20210101"),
        indice: await serie(buscar(tabla, nombre, "Índice"), clave === "general" ? "20020101" : "20210101"),
      };
  const ultimo = partidas.general.anual.at(-1);
  exigir(ultimo && Math.abs(ultimo[1]) < 25, "IPC general fuera de rango");
  const anuales = (tabla) => tabla.filter((x) => partes(x.Nombre).at(-1) === "Variación anual" && x.Data[0]?.Valor != null);
  return {
    mes: ultimo[0],
    partidas,
    subclases: anuales(subclases)
      .map((x) => [partes(x.Nombre).slice(1, -1).join(". "), x.Data[0].Valor])
      .filter(([n]) => n !== "Índice general"),
    comunidades: Object.fromEntries(
      anuales(comunidades)
        .map((x) => [partes(x.Nombre), x.Data[0].Valor])
        .filter(([p]) => p[1] === "Índice general" && p[0] !== "Nacional")
        .map(([p, v]) => [p[0], v]),
    ),
  };
}

async function vivienda() {
  const tabla = await pedir(`${INE}DATOS_TABLA/80270?nult=40&tip=A`);
  const comunidades = {};
  let nacional = [];
  for (const s of tabla) {
    const p = partes(s.Nombre);
    if (!p.includes("Variación anual") || !p.some((x) => x === "General" || x === "Índice general")) continue;
    const datos = puntos(s, trimestre);
    if (!datos.length) continue;
    const lugar = p.find((x) => !["Variación anual", "General", "Índice general", "Base 2015", "Base 2025"].includes(x));
    if (lugar === "Nacional" || lugar === "Total Nacional") nacional = datos;
    else comunidades[lugar] = datos.at(-1)[1];
  }
  exigir(nacional.length, `No aparece el IPV nacional. Ejemplos: ${tabla.slice(0, 6).map((s) => s.Nombre).join(" | ")}`);
  return { trimestre: nacional.at(-1)[0], nacional, comunidades };
}

async function euribor() {
  const [s] = await pedir("https://app.bde.es/bierest/resources/srdatosapp/listaSeries?idioma=es&series=D_1NBAF472&rango=MAX");
  exigir(/eur[ií]bor/i.test(`${s.descripcion} ${s.descripcionCorta}`), `La serie no es el euríbor: ${s.descripcionCorta}`);
  const datos = s.fechas
    .map((f, i) => [f.slice(0, 7), s.valores[i]])
    .filter(([, v]) => typeof v === "number")
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
  exigir(datos.length && Math.abs(datos.at(-1)[1]) < 15, "Euríbor fuera de rango");
  return { descripcion: s.descripcionCorta, mensual: datos };
}

const fechaMadrid = (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(d);

async function luz() {
  const previo = await leer("luz.json", { dias: [] });
  const dias = new Map(previo.dias);
  let horas = previo.horas ?? [];
  for (let k = previo.dias.length ? 3 : 30; k >= 0; k--) {
    const dia = fechaMadrid(new Date(HOY - k * DIA));
    const r = await pedir(
      `https://apidatos.ree.es/es/datos/mercados/precios-mercados-tiempo-real?start_date=${dia}T00:00&end_date=${dia}T23:59&time_trunc=hour`,
    );
    const pvpc = r.included?.find((x) => /PVPC/i.test(x.type));
    if (!pvpc) continue;
    const valores = pvpc.attributes.values.map((v) => +(v.value / 1000).toFixed(5));
    exigir(valores.length >= 23 && valores.every((v) => v > -1 && v < 3), `Precio de la luz fuera de rango el ${dia}`);
    dias.set(dia, +(valores.reduce((a, b) => a + b, 0) / valores.length).toFixed(5));
    horas = valores;
  }
  exigir(dias.size, "Sin datos de la luz");
  const lista = [...dias].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-400);
  return { dia: lista.at(-1)[0], horas, dias: lista };
}

async function carburantes() {
  const ruta = "/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/";
  const r = await pedir(`https://energia.serviciosmin.gob.es${ruta}`).catch(() => pedir(`https://sedeaplicaciones.minetur.gob.es${ruta}`));
  const numero = (t) => (t ? +t.replace(",", ".") : NaN);
  const suma = {};
  for (const e of r.ListaEESSPrecio)
    for (const [clave, campo] of [["gasolina", "Precio Gasolina 95 E5"], ["gasoleo", "Precio Gasoleo A"]]) {
      const v = numero(e[campo]);
      if (!(v > 0.5 && v < 4)) continue;
      for (const lugar of ["España", e.Provincia]) {
        const s = ((suma[lugar] ??= {})[clave] ??= [0, 0]);
        s[0] += v;
        s[1]++;
      }
    }
  exigir(suma["España"]?.gasolina?.[1] > 3000, "Faltan gasolineras");
  const lugares = Object.fromEntries(
    Object.entries(suma).map(([l, c]) => [l, Object.fromEntries(Object.entries(c).map(([k, [t, n]]) => [k, +(t / n).toFixed(3)]))]),
  );
  const previo = await leer("carburantes.json", { dias: [] });
  const dia = fechaMadrid(HOY);
  const dias = previo.dias.filter(([d]) => d !== dia);
  dias.push([dia, lugares["España"].gasolina, lugares["España"].gasoleo]);
  return { dia, lugares, dias: dias.slice(-400) };
}

async function butano() {
  const previo = await leer("butano.json", null);
  const precios = previo?.precios ?? [];
  let boletines = 0;
  let revisado = previo?.revisado ?? "2025-12-31";
  const hoy = fechaMadrid(HOY);
  for (let d = new Date(+new Date(revisado + "T12:00Z") + DIA); fechaMadrid(d) <= hoy; d = new Date(+d + DIA)) {
    const dia = fechaMadrid(d);
    const sumario = await pedir(`https://www.boe.es/datosabiertos/api/boe/sumario/${dia.replaceAll("-", "")}`, { texto: "opcional" });
    revisado = dia;
    if (!sumario) continue;
    boletines++;
    const entradas = [];
    JSON.stringify(sumario, (k, v) => {
      if (v && typeof v === "object" && v.identificador && /gases licuados del petr/i.test(v.titulo ?? "") && /precio/i.test(v.titulo)) entradas.push(v);
      return v;
    });
    for (const x of entradas) {
      const xml = await pedir(`https://www.boe.es/diario_boe/xml.php?id=${x.identificador}`, { texto: true, accept: "application/xml" });
      const plano = xml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const m = plano.match(/(\d{2,3},\d{2,6})\s*(?:c[eé]ntimos?|cents?\.?|cts?\.?)/i) ?? plano.match(/envase[^.]{0,400}?(\d{2,3},\d{3,6})/i);
      if (!m) {
        console.warn(`Butano sin leer en ${x.identificador}`);
        continue;
      }
      const kilo = +m[1].replace(",", ".") / 100;
      exigir(kilo > 0.4 && kilo < 4, `Butano fuera de rango en ${x.identificador}: ${kilo}`);
      precios.push({ boe: x.identificador, publicado: dia, kilo });
    }
  }
  exigir(precios.length, `Sin resoluciones de butano en ${boletines} boletines`);
  return { revisado, precios };
}

await mkdir(CARPETA, { recursive: true });
const estado = await leer("estado.json", {});
let fallos = 0;
for (const [nombre, fuente] of Object.entries({ ipc, vivienda, euribor, luz, carburantes, butano })) {
  try {
    await guardar(`${nombre}.json`, await fuente());
    estado[nombre] = { leido: fechaMadrid(HOY) };
    console.log(`${nombre}: bien`);
  } catch (e) {
    fallos++;
    estado[nombre] = { ...estado[nombre], error: String(e.message).slice(0, 700), fallo: fechaMadrid(HOY) };
    console.error(`${nombre}: ${e.message}`);
  }
}
await guardar("estado.json", estado);
if (fallos === 6) process.exit(1);
