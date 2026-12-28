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
  capas.ipc = await porProvincia(76141, ["Índice general", "Variación anual"], ultimo);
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
  const COMUNIDADES = ["Andalucía", "Aragón", "Asturias, Principado de", "Balears, Illes", "Canarias", "Cantabria", "Castilla y León", "Castilla - La Mancha", "Cataluña", "Comunitat Valenciana", "Extremadura", "Galicia", "Madrid, Comunidad de", "Murcia, Región de", "Navarra, Comunidad Foral de", "País Vasco", "Rioja, La", "Ceuta", "Melilla"];
  const comunidades = Object.fromEntries(COMUNIDADES.map((c) => [c, Object.fromEntries(Object.entries(partidas).filter(([, p]) => p[2].length).map(([k, p]) => {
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
for (const [nombre, fuente] of Object.entries({ ipc, vivienda, euribor, luz, carburantes, butano, provincias, pais, europa, gasto, hogares })) {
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
if (fallos === 11) process.exit(1);
