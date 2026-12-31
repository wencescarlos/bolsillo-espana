import { mkdir, readFile, writeFile } from "node:fs/promises";
import { filas } from "./xls.mjs";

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
      if (texto === "binario") return Buffer.from(await r.arrayBuffer());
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

const llano = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-zA-Z0-9]+/g, " ").toLowerCase().trim();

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

const sinAvance = (s) => ({ ...s, Data: (s.Data ?? []).filter((d) => d.T3_TipoDato !== "Avance") });
const tablaIPC = async (tabla) => (await tablaINE(`${INE}DATOS_TABLA/${tabla}?nult=2&tip=A`)).map(sinAvance);

async function ipc() {
  const [grupos, subclases, comunidades] = await Promise.all([
    tablaIPC(76125),
    tablaIPC(76128),
    tablaIPC(76136),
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
  const serie = async (cod, desde) => puntos(sinAvance(await pedir(`${INE}DATOS_SERIE/${cod}?date=${desde}:&tip=A`)));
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
  const anuales = (tabla) => tabla.filter((x) => partes(x.Nombre).at(-1) === "Variación anual" && x.Data.at(-1)?.Valor != null);
  const zonas = anuales(comunidades);
  exigir(anuales(subclases).length > 100 && zonas.length > 100, "IPC: faltan productos o comunidades");
  return {
    mes: ultimo[0],
    partidas,
    subclases: anuales(subclases)
      .map((x) => [partes(x.Nombre).slice(1, -1).join(". "), x.Data.at(-1).Valor])
      .filter(([n]) => n !== "Índice general"),
    comunidades: Object.fromEntries(
      zonas
        .map((x) => [partes(x.Nombre), x.Data.at(-1).Valor])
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

const CODIGOS = {"araba alava": "01", "albacete": "02", "alicante": "03", "almeria": "04", "avila": "05", "badajoz": "06", "baleares": "07", "barcelona": "08", "burgos": "09", "caceres": "10", "cadiz": "11", "castellon": "12", "ciudad real": "13", "cordoba": "14", "a coruna": "15", "cuenca": "16", "girona": "17", "granada": "18", "guadalajara": "19", "gipuzkoa": "20", "huelva": "21", "huesca": "22", "jaen": "23", "leon": "24", "lleida": "25", "la rioja": "26", "lugo": "27", "madrid": "28", "malaga": "29", "murcia": "30", "navarra": "31", "ourense": "32", "asturias": "33", "palencia": "34", "las palmas": "35", "pontevedra": "36", "salamanca": "37", "santa cruz de tenerife": "38", "cantabria": "39", "segovia": "40", "sevilla": "41", "soria": "42", "tarragona": "43", "teruel": "44", "toledo": "45", "valencia": "46", "valladolid": "47", "bizkaia": "48", "zamora": "49", "zaragoza": "50", "ceuta": "51", "melilla": "52", "alava": "01", "alicante alacant": "03", "balears": "07", "balears illes": "07", "illes balears": "07", "castellon castello": "12", "coruna a": "15", "coruna": "15", "palmas las": "35", "palmas": "35", "asturias principado de": "33", "valencia valencia": "46", "rioja la": "26", "rioja": "26", "murcia region de": "30", "madrid comunidad de": "28", "navarra comunidad foral de": "31", "tenerife": "38", "guipuzcoa": "20", "vizcaya": "48"};
const codigo = (nombre) => CODIGOS[llano(nombre)];
const CCAA = {
  "Andalucía": "04 11 14 18 21 23 29 41", "Aragón": "22 44 50", "Asturias, Principado de": "33", "Balears, Illes": "07", "Canarias": "35 38",
  "Cantabria": "39", "Castilla y León": "05 09 24 34 37 40 42 47 49", "Castilla - La Mancha": "02 13 16 19 45", "Cataluña": "08 17 25 43",
  "Comunitat Valenciana": "03 12 46", "Extremadura": "06 10", "Galicia": "15 27 32 36", "Madrid, Comunidad de": "28", "Murcia, Región de": "30",
  "Navarra, Comunidad Foral de": "31", "País Vasco": "01 20 48", "Rioja, La": "26", "Ceuta": "51", "Melilla": "52",
};
const redondo = (n, d = 1) => +n.toFixed(d);
const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const valores = (serie, n) => serie.Data.filter((d) => d.Valor != null).slice(-n).map((d) => d.Valor);

async function tablaINE(url) {
  const tabla = await pedir(url);
  for (const s of tabla) s.Data?.sort((a, b) => (a.Fecha < b.Fecha ? -1 : 1));
  return tabla;
}

async function porProvincia(tabla, condiciones, resumir, { nult = 1, minimo = 50 } = {}) {
  const datos = Array.isArray(tabla) ? tabla : await tablaINE(`${INE}DATOS_TABLA/${tabla}?nult=${nult}&tip=A`);
  const salida = {};
  let nacional = null;
  let cuando = "";
  const sinCodigo = [];
  for (const s of datos) {
    const p = partes(s.Nombre);
    if (!condiciones.every((c) => p.includes(c))) continue;
    const ok = s.Data?.filter((d) => d.Valor != null) ?? [];
    if (!ok.length) continue;
    const v = resumir(s);
    if (v == null || !Number.isFinite(v)) continue;
    if (p.includes("Total Nacional") || p.includes("Nacional")) {
      nacional = v;
      cuando = `${ok.at(-1).Anyo}${ok.at(-1).T3_Periodo === "A" ? "" : ` ${ok.at(-1).T3_Periodo}`}`;
    } else {
      const c = p.map(codigo).find(Boolean);
      if (c) salida[c] = v;
      else sinCodigo.push(s.Nombre);
    }
  }
  exigir(Object.keys(salida).length >= minimo, `Tabla ${Array.isArray(tabla) ? condiciones[0] : tabla}: solo ${Object.keys(salida).length} provincias. Sin reconocer: ${sinCodigo.slice(0, 14).join(" | ")}`);
  return { cuando, nacional, valores: salida };
}

async function provincias() {
  const semilla = JSON.parse(await readFile(new URL("semilla.json", import.meta.url), "utf8"));
  const ultimo = (s) => valores(s, 1)[0];
  const capas = {};
  const epa = await tablaINE(`${INE}DATOS_TABLA/65349?nult=1&tip=A`);
  capas.paro = await porProvincia(epa, ["Tasa de paro de la población", "Ambos sexos"], ultimo);
  capas.actividad = await porProvincia(epa, ["Tasa de actividad", "Ambos sexos"], ultimo);
  capas.ipc = await porProvincia(await tablaIPC(76141), ["Índice general", "Variación anual"], ultimo);
  const pc = await tablaINE(`${INE}DATOS_TABLA/82285?nult=1&tip=A`);
  capas.pib = await porProvincia(pc, ["Dato base"], ultimo);
  const pib = await tablaINE(`${INE}DATOS_TABLA/82284?nult=1&tip=A`);
  capas.crece = await porProvincia(pib, ["Tasa de Variación Interanual"], ultimo);
  const gente = await tablaINE(`${INE}DATOS_TABLA/80113?nult=1&tip=A`);
  capas.poblacion = await porProvincia(gente, ["Dato base"], (s) => Math.round(ultimo(s) * 1000));
  capas.poblacionCrece = await porProvincia(gente, ["Tasa de Variación Interanual"], ultimo);
  const suma12 = (s) => valores(s, 12).reduce((a, b) => a + b, 0);
  const ventas = await porProvincia(6150, ["General", "Compraventa", "Número"], suma12, { nult: 12 });
  const porMil = (v, c) => redondo((v / (c ? capas.poblacion.valores[c] : capas.poblacion.nacional)) * 1000);
  capas.ventas = { cuando: ventas.cuando, nacional: porMil(ventas.nacional), valores: Object.fromEntries(Object.entries(ventas.valores).map(([c, v]) => [c, porMil(v, c)])) };
  const hpt = await tablaINE(`${INE}DATOS_TABLA/76317?nult=12&tip=A`);
  const numero = await porProvincia(hpt, ["Viviendas", "Número de hipotecas"], suma12);
  const importe = await porProvincia(hpt, ["Viviendas", "Importe de hipotecas"], suma12);
  capas.hipoteca = {
    cuando: numero.cuando,
    nacional: Math.round((importe.nacional / numero.nacional) * 1000),
    valores: Object.fromEntries(Object.entries(numero.valores).map(([c, n]) => [c, Math.round((importe.valores[c] / n) * 1000)])),
  };
  const noches = await porProvincia(2074, ["Pernoctaciones", "Total"], suma12, { nult: 12, minimo: 45 }).catch((e) => console.warn(e.message));
  if (noches) capas.turismo = { cuando: noches.cuando, nacional: null, valores: Object.fromEntries(Object.entries(noches.valores).map(([c, v]) => [c, redondo(v / capas.poblacion.valores[c])])) };

  const sueldos = await tablaINE(`${INE}DATOS_TABLA/6061?nult=4&tip=A`);
  capas.sueldo = { cuando: "", nacional: null, valores: {} };
  for (const s of sueldos) {
    const p = partes(s.Nombre);
    if (!p.includes("Coste salarial total") || !p.some((x) => x.startsWith("Industria, construcción y servicios"))) continue;
    const v = Math.round(media(valores(s, 4)) * 12);
    if (p[0] === "Total Nacional") {
      capas.sueldo.nacional = v;
      capas.sueldo.cuando = `${s.Data.at(-1).Anyo} ${s.Data.at(-1).T3_Periodo}`;
    } else {
      const c = Object.entries(CCAA).find(([n]) => llano(n) === llano(p[0]))?.[1];
      if (c) for (const k of c.split(" ")) capas.sueldo.valores[k] = v;
    }
  }
  exigir(Object.keys(capas.sueldo.valores).length >= 50, "Faltan sueldos por comunidad");

  const ipva = await tablaINE(`${INE}DATOS_TABLA/59058?nult=8&tip=A`);
  const sube = (s) => {
    const base = s.Data.find((d) => d.Anyo === semilla.alquiler.anio)?.Valor;
    return base ? s.Data.at(-1).Valor / base : null;
  };
  const indice = await porProvincia(ipva, ["Vivienda colectiva", "Índice"], sube, { minimo: 45 });
  capas.alquiler = {
    cuando: indice.cuando,
    nacional: null,
    valores: Object.fromEntries(Object.entries(semilla.alquiler.provincias).filter(([c]) => indice.valores[c]).map(([c, v]) => [c, redondo(v * indice.valores[c], 2)])),
  };
  const V = semilla.vivienda;
  capas.vivienda = { cuando: V.trimestre, nacional: V.espana[0], valores: Object.fromEntries(Object.entries(V.provincias).map(([c, v]) => [c, v[0]])) };
  const extra = async (nombre, hacer) => {
    try {
      capas[nombre] = await hacer();
    } catch (e) {
      const antes = (await leer("provincias.json", {}))[nombre];
      if (antes) capas[nombre] = antes;
      console.warn(`Capa ${nombre}: ${e.message}`);
    }
  };
  const habitantes = (x, por, d = 2) => ({
    cuando: x.cuando,
    nacional: redondo((x.nacional / capas.poblacion.nacional) * por, d),
    valores: Object.fromEntries(Object.entries(x.valores).map(([c, v]) => [c, redondo((v / capas.poblacion.valores[c]) * por, d)])),
  });
  await extra("alquilerSube", () => porProvincia(59058, ["Total", "Variación anual"], ultimo, { minimo: 45 }));
  await extra("alquilerNuevo", () => porProvincia(59005, ["Variación anual", "Nuevo contrato"], ultimo, { minimo: 45 }));
  await extra("turisticas", () => porProvincia(39365, ["Porcentaje de viviendas turísticas sobre el total de viviendas censadas"], ultimo));
  await extra("esperanza", async () => {
    const x = await porProvincia(1485, ["Mortalidad", "Ambos sexos"], ultimo);
    const n = await pedir(`${INE}DATOS_TABLA/48882?nult=1&tip=A`);
    return { ...x, cuando: x.cuando || String(n[0].Data[0].Anyo), nacional: valores(n.find((q) => /Ambos sexos/.test(q.Nombre)), 1)[0] };
  });
  await extra("edadMedia", () => porProvincia(3199, ["Edad media de la población", "Ambos sexos"], ultimo));
  await extra("mayores", () => porProvincia(1492, ["Indicadores de crecimiento y estructura de la población"], ultimo));
  await extra("natalidad", () => porProvincia(1470, ["Fecundidad"], ultimo));
  await extra("migracion", () => porProvincia(61572, ["Tasa de Migración Neta con el extranjero"], ultimo));
  const sectores = await tablaINE(`${INE}DATOS_TABLA/65355?nult=1&tip=A`).catch(() => []);
  await extra("industria", () => porProvincia(sectores, ["Ocupados", "Industria", "Porcentaje"], ultimo, { minimo: 48 }));
  await extra("campo", () => porProvincia(sectores, ["Ocupados", "Agricultura", "Porcentaje"], ultimo, { minimo: 45 }));
  await extra("empresas", async () => habitantes(await porProvincia(6451, ["Sociedades Constituídas", "Número de Sociedades"], ultimo), 1000));
  await extra("cierres", async () => habitantes(await porProvincia(6451, ["Disueltas", "Número de Sociedades"], ultimo), 1000));
  await extra("embargos", async () => habitantes(await porProvincia(10743, ["Fincas urbanas: viviendas", "Número"], ultimo, { minimo: 45 }), 10000));
  capas.viviendaSube = { cuando: V.trimestre, nacional: V.espana[1], valores: Object.fromEntries(Object.entries(V.provincias).map(([c, v]) => [c, v[1]])) };
  return capas;
}

async function pais() {
  const historia = async (cod, clave, n) => puntos(await pedir(`${INE}DATOS_SERIE/${cod}?nult=${n}&tip=A`), clave);
  const buscar = (tabla, ...todo) => {
    const s = tabla.find((x) => todo.every((c) => partes(x.Nombre).includes(c)));
    exigir(s, `No aparece ${todo.join(", ")}`);
    return s.COD;
  };
  const [epa, turistas, sueldos] = await Promise.all([65349, 13864, 6061].map((t) => tablaINE(`${INE}DATOS_TABLA/${t}?nult=1&tip=A`)));
  const T = "Total Nacional";
  const datos = {
    pib: await historia("CNTR6723", trimestre, 48),
    consumo: await historia("CNTR7004", trimestre, 48),
    inversion: await historia("CNTR7054", trimestre, 48),
    paro: await historia(buscar(epa, T, "Tasa de paro de la población", "Ambos sexos"), trimestre, 60),
    turistas: await historia(buscar(turistas, "Turista", "Total", T, "Dato base"), mes, 84),
    ventas: await historia("ETDP1826", mes, 120),
    hipotecas: await historia("HPT34618", mes, 120),
    importe: await historia("HPT34565", mes, 120),
  };
  const s = sueldos.find((x) => {
    const p = partes(x.Nombre);
    return p[0] === T && p.includes("Coste salarial total") && p.some((y) => y.startsWith("Industria, construcción y servicios"));
  });
  datos.sueldo = await historia(s.COD, trimestre, 60);
  exigir(Math.abs(datos.pib.at(-1)[1]) < 30 && datos.paro.at(-1)[1] < 40, "Datos nacionales fuera de rango");
  return datos;
}

async function europa() {
  const base = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/";
  const consultas = {
    paro: ["une_rt_m?s_adj=SA&age=TOTAL&unit=PC_ACT&sex=T", 72],
    jovenes: ["une_rt_m?s_adj=SA&age=Y_LT25&unit=PC_ACT&sex=T", 72],
    precios: ["prc_hicp_minr?coicop18=TOTAL&unit=RCH_A", 72],
    pib: ["namq_10_gdp?unit=CLV_PCH_SM&s_adj=SCA&na_item=B1GQ", 32],
    deuda: ["gov_10q_ggdebt?unit=PC_GDP&sector=S13&na_item=GD", 32],
    deficit: ["gov_10dd_edpt1?unit=PC_GDP&sector=S13&na_item=B9", 12],
    vivienda: ["prc_hpi_q?purchase=TOTAL&unit=RCH_A", 32],
    ahorro: ["nasq_10_ki?na_item=SRG_S14_S15&sector=S14_S15&s_adj=SCA", 32],
  };
  const salida = {};
  for (const [clave, [consulta, n]] of Object.entries(consultas)) {
    const d = await pedir(`${base}${consulta}&geo=ES&geo=EU27_2020&lastTimePeriod=${n}&format=JSON`);
    const tiempos = Object.keys(d.dimension.time.category.index);
    const lugares = d.dimension.geo.category.index;
    exigir(d.size.slice(0, -2).every((x, i) => x === 1 || d.id[i] === "geo"), `Eurostat ${clave}: varias series en ${d.id.filter((x, i) => d.size[i] > 1).join(", ")}: ${JSON.stringify(d.dimension.direct?.category.label ?? "")}`);
    const serie = (g) => tiempos.map((t, i) => [t, d.value[lugares[g] * tiempos.length + i]]).filter(([, v]) => v != null);
    salida[clave] = { es: serie("ES"), ue: serie("EU27_2020") };
    exigir(salida[clave].es.length, `Eurostat ${clave}: sin datos de España`);
  }
  return salida;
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

async function hipotecas() {
  const salida = {};
  for (const [clave, cod, nombre] of [["total", "HPT64408", "Total"], ["fija", "HPT64407", "Fijo"], ["variable", "HPT64406", "Variable"]]) {
    const s = await pedir(`${INE}DATOS_SERIE/${cod}?nult=3&tip=A`);
    exigir(partes(s.Nombre)[0] === "Viviendas" && partes(s.Nombre).includes(nombre), `Hipotecas: la serie ${cod} es ${s.Nombre}`);
    const [cuando, valor] = puntos(s).at(-1) ?? [];
    exigir(valor > 0 && valor < 15, `Hipotecas: ${clave} fuera de rango`);
    salida.mes = cuando;
    salida[clave] = valor;
  }
  return salida;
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
  const direccion = "https://geoportalgasolineras.es/resources/files/preciosEESS_es.xls";
  const hoja = filas(await pedir(direccion, { texto: "binario", accept: "*/*" }));
  const [, d, m, a] = hoja[0]?.[1]?.match(/(\d{2})\/(\d{2})\/(\d{4})/) ?? [];
  exigir(a, "El fichero de gasolineras no tiene fecha");
  const cabecera = hoja.findIndex((f) => f?.[0] === "Provincia");
  exigir(cabecera > 0, "El fichero de gasolineras ha cambiado");
  const columna = (nombre) => {
    const i = hoja[cabecera].findIndex((t) => t?.trim() === nombre);
    exigir(i >= 0, `Falta la columna ${nombre}`);
    return i;
  };
  const venta = columna("Tipo venta");
  const productos = [["gasolina", columna("Precio gasolina 95 E5")], ["gasoleo", columna("Precio gasóleo A")]];
  const suma = {};
  for (const f of hoja.slice(cabecera + 1)) {
    if (f?.[venta] !== "P") continue;
    for (const [clave, i] of productos) {
      const v = f[i] ? +f[i].replace(",", ".") : NaN;
      if (!(v > 0.5 && v < 4)) continue;
      for (const lugar of ["España", f[0]]) {
        const s = ((suma[lugar] ??= {})[clave] ??= [0, 0]);
        s[0] += v;
        s[1]++;
      }
    }
  }
  exigir(suma["España"]?.gasolina?.[1] > 3000 && suma["España"].gasoleo?.[1] > 3000, "Faltan gasolineras");
  const lugares = Object.fromEntries(
    Object.entries(suma).map(([l, c]) => [l, Object.fromEntries(Object.entries(c).map(([k, [t, n]]) => [k, +(t / n).toFixed(3)]))]),
  );
  const previo = await leer("carburantes.json", { dias: [] });
  const dia = `${a}-${m}-${d}`;
  const dias = previo.dias.filter(([x]) => x !== dia);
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

const COMUNIDADES = Object.keys(CCAA);

async function lector(id, nult = 1) {
  const l = (await tablaINE(`${INE}DATOS_TABLA/${id}?nult=${nult}&tip=A`)).map((x) => [partes(x.Nombre).map(llano), x]);
  const buscar = (...p) => l.find(([n]) => p.every((q) => n.includes(llano(q))))?.[1];
  const ok = (x) => (x?.Data ?? []).filter((d) => d.Valor != null);
  return {
    filas: l,
    de: (...p) => ok(buscar(...p)).at(-1)?.Valor ?? null,
    serie: (...p) => ok(buscar(...p)),
    cuando: () => {
      const d = ok(l.find(([, x]) => ok(x).length)?.[1]).at(-1);
      return d ? `${d.Anyo}${/^[MT]/.test(d.T3_Periodo ?? "") ? ` ${d.T3_Periodo}` : ""}` : "";
    },
  };
}

async function salarios() {
  const SEXOS = { todos: "Ambos sexos", mujeres: "Mujeres", hombres: "Hombres" };
  const CORTES = ["Percentil 10", "Cuartil inferior", "Mediana", "Cuartil superior", "Percentil 90"];
  const v = (x) => (x == null ? null : Math.round(Math.abs(x)));
  const fila = (t, ...p) => {
    const l = CORTES.map((c) => v(t.de(...p, c)));
    return l.every((x) => x > 0) ? { media: v(t.de(...p, "Media")), cortes: l } : null;
  };
  const zona = await lector(28191);
  const edad = await lector(28189);
  const oficio = await lector(28186);
  const jornada = await lector(28187);
  const oficioCortes = await lector(36846);
  const estudios = await lector(36847);
  const sector = await lector(36829);
  const nombres = (t, i, fuera) => [...new Set(t.filas.map(([, x]) => partes(x.Nombre)[i]))].filter((n) => n && !fuera.test(n));
  const porSexo = (f) => Object.fromEntries(Object.entries(SEXOS).map(([k, n]) => [k, f(n)]));
  const anual = await tablaINE(`${INE}DATOS_TABLA/6061?nult=16&tip=A`);
  const nac = anual.find((x) => partes(x.Nombre)[0] === "Total Nacional" && /Coste salarial total/.test(x.Nombre) && /Industria, construcción y servicios/.test(x.Nombre));
  const mediaDe = (a) => {
    const l = nac.Data.filter((d) => d.Anyo === a && d.Valor != null);
    return l.length === 4 ? media(l.map((d) => d.Valor)) : null;
  };
  const hoy = media(valores(nac, 4));
  const factor = (a) => redondo(hoy / mediaDe(a), 4);
  const secciones = nombres(sector, 3, /^\d/).filter((n) => /^(Industria manufacturera|Construcción|Comercio al por mayor y al por menor|Transporte y almacenamiento|Hostelería|Información y comunicaciones|Actividades financieras y de seguros|Actividades inmobiliarias|Actividades profesionales, científicas y técnicas|Actividades administrativas y servicios auxiliares|Administración Pública|Educación|Actividades sanitarias|Actividades artísticas|Otros servicios|Suministro de)/.test(n) && !/^(Construcción de edificios|Actividades sanitarias|Otros servicios personales)$/.test(n));
  exigir(secciones.length > 12, "Sectores sin leer");
  const salida = {
    anio: +zona.cuando().slice(0, 4),
    anioDetalle: 2022,
    factor: factor(+zona.cuando().slice(0, 4)),
    zonas: Object.fromEntries(["Total Nacional", ...COMUNIDADES].map((c) => [c, porSexo((s) => fila(zona, s, c))]).filter(([, x]) => x.todos)),
    edades: nombres(edad, 1, /Todas/).map((n) => [n, porSexo((s) => v(edad.de(s, n)))]),
    oficios: nombres(oficio, 0, /Todas|militares/).map((n) => [n, porSexo((s) => v(oficio.de(n, s)))]),
    jornada: Object.fromEntries(["Jornada a tiempo completo", "Jornada a tiempo parcial"].map((n) => [n, porSexo((s) => v(jornada.de(s, n)))])),
    grupos: nombres(oficioCortes, 3, /Todas|militares/).map((n) => [n, porSexo((s) => fila(oficioCortes, "Total Nacional", s, n))]).filter(([, x]) => x.todos),
    estudios: nombres(estudios, 3, /^Total$/).map((n) => [n, porSexo((s) => fila(estudios, "Total Nacional", s, n))]).filter(([, x]) => x.todos),
    sectores: secciones.map((n) => {
      const g = (s) => {
        const l = ["10", "25", "50", "75", "90"].map((c) => v(sector.de("Total Nacional", s, n, c)));
        return l.every((x) => x > 0) ? { media: v(sector.de("Total Nacional", s, n, "Media")), cortes: l } : null;
      };
      return [n, { todos: g("Total"), mujeres: g("Mujeres"), hombres: g("Hombres") }];
    }).filter(([, x]) => x.todos),
  };
  salida.factorDetalle = redondo(salida.factor * (salida.zonas["Total Nacional"].todos.media / v(oficioCortes.de("Total Nacional", "Ambos sexos", "Todas las ocupaciones", "Media"))), 4);
  exigir(salida.factor > 0.95 && salida.factor < 1.5, `Factor de salarios raro: ${salida.factor}`);
  return salida;
}

async function vida() {
  const [finMes, tenencia, pobreza, carencias, ocio, renta, vacantes, horas, paroEdad, tiempoParo, jornada, contrato, sectores] = await Promise.all([9990, 9997, 60264, 9972, 60162, 49146, 6064, 6063, 65334, 65340, 65319, 65328, 65326].map((x) => lector(x)));
  const TODOS = "Industria, construcción y servicios (excepto actividades de los hogares como empleadores y de organizaciones y organismos extraterritoriales)";
  const uno = (c) => {
    const tasa = (e) => paroEdad.de("Tasa de paro de la población", "Ambos sexos", c, e);
    const temporal = contrato.filas.find(([n]) => n.includes("ambos sexos") && n.includes(llano(c)) && n.includes("porcentaje") && n.some((x) => /temporal/.test(x)) && !n.some((x) => /indefinid/.test(x)))?.[1];
    return {
      finMes: ["Con mucha dificultad", "Con dificultad", "Con cierta dificultad", "Con cierta facilidad", "Con facilidad", "Con mucha facilidad"].map((n) => finMes.de(c, n)),
      tenencia: ["Propiedad sin hipoteca", "Propiedad con hipoteca", "Alquiler a precio de mercado", "Alquiler inferior al precio de mercado", "Cesión"].map((n) => tenencia.de(c, n)),
      pobreza: pobreza.de(c, "Tasa de riesgo de pobreza o exclusión social (indicador AROPE)"),
      imprevistos: carencias.de(c, "No tiene capacidad para afrontar gastos imprevistos"),
      vacaciones: carencias.de(c, "No puede permitirse ir de vacaciones al menos una semana al año"),
      temperatura: carencias.de(c, "No puede permitirse mantener la vivienda con una temperatura adecuada"),
      ocio: ocio.de(c, "No puede permitirse participar regularmente en actividades de ocio"),
      renta: renta.de(c, "Renta neta media por hogar"),
      vacantes: vacantes.de(c, "Puestos de trabajo vacantes en un CCC"),
      horas: horas.de(c, TODOS, "Horas efectivas", "Ambas jornadas"),
      horasExtra: horas.de(c, TODOS, "Horas extras por trabajador", "Ambas jornadas"),
      paro: { total: tasa("Total"), jovenes: tasa("Menores de 25 años"), centro: tasa("De 25 a 54 años"), mayores: tasa("De 55 y más años") },
      largo: [tiempoParo.de(c, "Ambos sexos", "De 1 año a menos de 2 años"), tiempoParo.de(c, "Ambos sexos", "2 años o más")].reduce((a, b) => a + (b ?? 0), 0) || null,
      parcial: jornada.de(c, "Ambos sexos", "Jornada a tiempo parcial", "Porcentaje"),
      ocupados: jornada.de(c, "Ambos sexos", "Total", "Valor absoluto"),
      temporal: temporal?.Data?.at(-1)?.Valor ?? null,
      sectores: ["Agricultura", "Industria", "Construcción", "Servicios"].map((n) => sectores.de(c, "Ambos sexos", n)),
    };
  };
  const zonas = Object.fromEntries(["Total Nacional", ...COMUNIDADES].map((c) => [c, uno(c)]));
  const E = zonas["Total Nacional"];
  exigir(E.finMes.every((x) => x > 0) && E.paro.total > 1 && E.temporal > 1, `Vida incompleta: ${JSON.stringify(E)}`);
  return { condiciones: finMes.cuando(), empleo: paroEdad.cuando(), trabajo: vacantes.cuando(), zonas };
}

async function alquiler() {
  const l = await tablaINE(`${INE}DATOS_TABLA/72975?nult=36&tip=A`);
  const irav = puntos(l[0]);
  exigir(irav.length > 10 && irav.at(-1)[1] < 10, "Índice de alquileres sin leer");
  return { irav };
}

async function futuro() {
  const l = await tablaINE(`${INE}DATOS_TABLA/36643?nult=52&tip=A`);
  const anios = {};
  for (const s of l) {
    const p = partes(s.Nombre);
    if (p[0] !== "Total") continue;
    const e = p.at(-1);
    const n = /^(\d+)/.exec(e)?.[1];
    if (n == null) continue;
    for (const d of s.Data) {
      const a = (anios[d.Anyo] ??= [0, 0, 0]);
      a[+n < 16 ? 0 : +n < 67 ? 1 : 2] += d.Valor;
    }
  }
  const serie = Object.entries(anios).map(([a, v]) => [+a, ...v.map((x) => Math.round(x))]).sort((a, b) => a[0] - b[0]);
  exigir(serie.length > 40 && serie.every((x) => x[1] + x[2] + x[3] > 4e7), "Proyección de población incompleta");
  return { serie };
}

async function hogares() {
  const tabla = async (id) => {
    const m = new Map();
    let anio;
    for (const x of await pedir(`${INE}DATOS_TABLA/${id}?nult=1&tip=A`)) {
      const d = x.Data?.[0];
      if (d?.Valor == null) continue;
      m.set(llano(x.Nombre), d.Valor);
      anio = d.Anyo;
    }
    exigir(m.size, `Tabla ${id} vacía`);
    return { anio, de: (...p) => {
      const k = llano(p.join(" "));
      exigir(m.has(k), `Tabla ${id}: falta «${p.join(". ")}»`);
      return m.get(k);
    }, quiza: (...p) => m.get(llano(p.join(" "))) };
  };
  const subgrupos = await tabla(73779);
  const codigos = await tabla(73781);
  const conGasto = await tabla(75412);
  const tamanos = await tabla(73806);
  const ingresos = await tabla(73809);
  const zonas = await tabla(73992);
  const sub = (n) => subgrupos.de(n, "Dato base. Gasto monetario. Gasto medio por hogar. Precios corrientes");
  const cod = (n) => codigos.de(n, "Gasto monetario. Gasto medio por hogar. Precios corrientes. Dato base");
  const con = (n) => conGasto.de("Gasto medio por hogar", n, "Dato base");
  const pct = (n) => conGasto.de("Porcentaje de hogares con gasto", n, "Dato base") / 100;
  const total = (f, l) => l.reduce((a, n) => a + f(n), 0);
  const COCHE = "Utilización de vehículos personales";
  const ENERGIA = "Electricidad, gas y otros combustibles";
  const VIAJE = ["Paquetes turísticos", "Servicios de alojamiento"];
  const MESA = ["Productos alimenticios", "Bebidas no alcohólicas", "Bebidas alcohólicas"];
  const ROPA = ["Artículos de vestir", "Calzado"];
  const RED = ["Servicios de información y comunicaciones", "Equipos de información y de comunicaciones y software"];
  const SALUD = ["Medicamentos y productos sanitarios", "Servicios médicos y paramédicos y otros servicios de salud"];
  const OCIO = ["Equipos para el ocio, la cultura y el deporte", "Juegos, juguetes y pasatiempos", "Jardinería y mascotas", "Servicios recreativos y deportivos y juegos de azar", "Servicios culturales", "Libros, prensa y papelería"];
  const HOGAR = ["Artículos textiles para el hogar", "Bienes y servicios para el mantenimiento corriente del hogar", "Muebles, artículos de amueblamiento, alfombras y otros revestimientos para suelos", "Electrodomésticos", "Cristalería, vajilla, cubertería y otros utensilios del hogar", "Herramientas para casa y jardín"];
  const ESTUDIOS = ["Enseñanza Infantil y Primaria", "Enseñanza Secundaria y Postsecundaria no superior", "Enseñanza Superior", "Enseñanzas no relacionadas con el sistema educativo"];
  const combustible = cod("Gasolina") + cod("Gasóleo");
  const conCoche = pct("Seguros ligados al transporte");
  const PASAJE = ["Tren de largo recorrido (distancias superiores a 50 km) y transporte por ferrocarril no desglosable", "Tren de cercanías (distancias no superiores a 50 km)", "Metro y tranvía", "Autobús urbano y escolar", "Autobús y autocar interurbano no escolar", "Taxi y coche de alquiler con conductor"];
  const partidas = {
    comida: [total(sub, MESA), "alimentos", MESA],
    luz: [cod("Electricidad"), "vivienda", [ENERGIA]],
    gas: [con("Gas ciudad y natural"), "vivienda", [ENERGIA]],
    butano: [con("Gas licuado"), "vivienda", [ENERGIA]],
    agua: [total(cod, ["Suministro de agua", "Servicio de recogida de basura", "Servicio de saneamiento"]), "vivienda", []],
    comunidad: [con("Gastos comunitarios y otros servicios relativos a la vivienda"), "vivienda", []],
    alquiler: [con("Alquileres reales (vivienda principal)"), "vivienda", []],
    combustible: [combustible / conCoche, "transporte", [COCHE]],
    coche: [(sub(COCHE) - combustible) / conCoche + con("Seguros ligados al transporte"), "transporte", [COCHE]],
    transporte: [total(cod, PASAJE), "transporte", ["Servicios de transporte de pasajeros y de mercancías"]],
    telefono: [total(sub, RED), "comunicaciones", RED],
    seguros: [sub("Servicios de seguros") - cod("Seguros ligados al transporte"), "seguros", ["Servicios de seguros"]],
    bares: [sub("Restauración"), "restaurantes", ["Restauración"]],
    salud: [total(sub, SALUD), "salud", SALUD],
    higiene: [sub("Cuidados personales"), "personal", ["Cuidados personales"]],
    hogar: [total(sub, HOGAR) - cod("Servicio doméstico"), "hogar", HOGAR],
    ropa: [total(sub, ROPA), "ropa", ROPA],
    ocio: [total(sub, OCIO), "ocio", OCIO],
    viajes: [total(sub, VIAJE) + cod("Vuelos nacionales") + cod("Vuelos internacionales"), "ocio", VIAJE],
    estudios: [total(sub, ESTUDIOS), "educacion", ESTUDIOS],
  };
  const GRUPO = { ...PARTIDAS, educacion: "Servicios de educación" };
  delete GRUPO.general;
  const porGrupo = (f) => Object.fromEntries(Object.entries(GRUPO).map(([k, n]) => [k, f(n)]));
  const media = porGrupo((n) => tamanos.de("Total. Gasto medio por hogar", n, "Dato base"));
  const nombresTamano = ["1 miembro", "2 miembros", "3 miembros", "4 miembros", "5 o más miembros"];
  const porTamano = nombresTamano.map((t) => porGrupo((n) => tamanos.de(t, "Gasto medio por hogar", n, "Dato base")));
  const TRAMOS = [[750, "De 500 a 999 euros"], [1250, "De 1.000 a 1.499 euros"], [1750, "De 1.500 a 1.999 euros"], [2250, "De 2.000 a 2.499 euros"], [2750, "De 2.500 a 2.999 euros"], [3900, "De 3.000 a 4.999 euros"], [6200, "5.000 euros o más"]];
  const redondo = (v) => Math.round(v * 1000) / 1000;
  const nivel = TRAMOS.map(([centro, t]) => {
    const gente = ingresos.de(t, "Gasto medio por hogar. Índice general. Dato base") / ingresos.de(t, "Gasto medio por persona. Índice general. Dato base");
    const i = Math.min(3, Math.max(0, Math.floor(gente) - 1));
    const r = gente - 1 - i;
    return [centro, porGrupo((n) => {
      const k = Object.keys(GRUPO).find((x) => GRUPO[x] === n);
      const esperado = porTamano[i][k] + r * (porTamano[i + 1][k] - porTamano[i][k]);
      return redondo(ingresos.de(t, "Gasto medio por hogar", n, "Dato base") / esperado);
    })];
  });
  const uc = "Dato base. Gasto medio por unidad de consumo";
  const ZONAS = ["Andalucía", "Aragón", "Asturias, Principado de", "Balears, Illes", "Canarias", "Cantabria", "Castilla y León", "Castilla - La Mancha", "Cataluña", "Comunitat Valenciana", "Extremadura", "Galicia", "Madrid, Comunidad de", "Murcia, Región de", "Navarra, Comunidad Foral de", "País Vasco", "Rioja, La", "Ceuta", "Melilla"];
  const comunidades = Object.fromEntries(ZONAS.map((c) => [c, Object.fromEntries(Object.entries(partidas).filter(([, p]) => p[2].length).map(([k, p]) => {
    const suma = (z) => p[2].reduce((a, n) => a + (zonas.quiza(z, n, uc) ?? 0), 0);
    return [k, redondo(suma(c) / suma("Total Nacional"))];
  }))]));
  const salida = Object.fromEntries(Object.entries(partidas).map(([k, [v, grupo]]) => [k, { mes: redondo(v / 12), grupo }]));
  exigir(Object.values(salida).every((x) => x.mes > 1 && x.mes < 1500), "Gasto de los hogares fuera de rango");
  return { anio: String(subgrupos.anio), partidas: salida, miembros: porTamano.map((t) => Object.fromEntries(Object.keys(t).map((k) => [k, redondo(t[k] / media[k])]))), ingresos: nivel, comunidades };
}

async function gasto() {
  const claves = { total: "TOTAL", administracion: "GF01", deuda: "GF0107", defensa: "GF02", seguridad: "GF03", economia: "GF04", ambiente: "GF05", vivienda: "GF06", sanidad: "GF07", cultura: "GF08", educacion: "GF09", social: "GF10", mayores: "GF1002", viudedad: "GF1003", paro: "GF1005", enfermedad: "GF1001", familia: "GF1004" };
  const salida = {};
  let anio;
  for (const [k, c] of Object.entries(claves)) {
    const d = await pedir(`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/gov_10a_exp?unit=MIO_EUR&sector=S13&na_item=TE&cofog99=${c}&geo=ES&lastTimePeriod=4&format=JSON`);
    exigir(d.size.slice(0, -1).every((x) => x === 1), `Gasto ${k}: varias series`);
    const serie = Object.keys(d.dimension.time.category.index).map((t, i) => [t, d.value[i]]).filter(([, v]) => v != null);
    exigir(serie.length, `Gasto ${k}: sin datos`);
    anio ??= serie.at(-1)[0];
    const v = serie.find(([t]) => t === anio);
    exigir(v, `Gasto ${k}: falta ${anio}`);
    salida[k] = v[1];
  }
  const suma = ["administracion", "defensa", "seguridad", "economia", "ambiente", "vivienda", "sanidad", "cultura", "educacion", "social"].reduce((a, k) => a + salida[k], 0);
  exigir(Math.abs(suma / salida.total - 1) < 0.01, `Gasto: las partes suman ${suma} y el total es ${salida.total}`);
  return { anio, millones: salida };
}

await mkdir(CARPETA, { recursive: true });
const estado = await leer("estado.json", {});
let fallos = 0;
for (const [nombre, fuente] of Object.entries({ ipc, vivienda, euribor, luz, carburantes, butano, provincias, pais, europa, gasto, hogares, salarios, vida, alquiler, futuro, hipotecas })) {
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
if (fallos === 16) process.exit(1);
