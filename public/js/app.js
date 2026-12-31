import { ACTUAL, ponAnios } from "./anios.js";
import { duda, vigilarCifras } from "./cifras.js";
import { copiaPendiente, crearCopia } from "./copia.js";
import { crearDatos } from "./datos.js";
import { crearPortada } from "./portada.js";
import { crearVistas, nombreDe } from "./vistas.js";
import { REGLAS, ULTIMAS_REGLAS, nomina, recibo, brutoDesdePaga, conMesNormal } from "./fiscal.js";
import { declaracion, esCiudad } from "./renta.js";
import { crearNomina, paroAlMes } from "./nomina.js";
import { crearPagas } from "./pagas.js";
import { crearProximo } from "./proximo.js";
import { crearDeclara } from "./declara.js";
import { crearFalta } from "./falta.js";
import { sinEjemplos } from "./migrar.js";
import { crearPanel } from "./panel.js";
import { crearBuscar } from "./buscar.js";
import { crearSeguro } from "./seguro.js";
import { crearTipos } from "./tipos.js";
import { crearSimulador } from "./simulador.js";
import { crearPension } from "./pension.js";
import { crearPrivado } from "./privado.js";
import { crearOfertas } from "./ofertas.js";
import { crearComprar } from "./comprar.js";
import { crearCompra } from "./compra.js";
import { crearAdelantar } from "./adelantar.js";
import { crearInforme } from "./informe.js";
import { crearDespido } from "./despido.js";
import { crearCarrera, pintarFlujo } from "./flujo.js";
import { animarEntradas, contar, pon } from "./animar.js";
import { GASTOS, GRUPOS, orientativos } from "./gastos.js";
import { crearAhorro } from "./ahorro.js";
import { crearSociedad } from "./sociedad.js";
import { resumen, capitalMaximo, cuota, pendiente, plan, tablaAnual } from "./hipoteca.js";
import { crearPrestamo } from "./prestamo.js";
import { crearOfertasHipoteca } from "./ofertas-hipoteca.js";
import { crearNecesitas } from "./necesitas.js";
import { evolucion, lineas, horas } from "./graficas.js";
import { COMUNIDAD, PROVINCIAS, crearTerritorio } from "./territorio.js";
import { crearPais } from "./pais.js";

const $ = (id) => document.getElementById(id);
const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const n0 = nf(0);
const n1 = nf(1);
const n2 = nf(2);
const eur = (n) => `${n0.format(n)}\u00a0€`;
const eur2 = (n) => `${n2.format(n)}\u00a0€`;
const pct = (n) => `${n1.format(n)}\u00a0%`;
const signo = (n, f) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${f(Math.abs(n))}`;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const mesLargo = (m) => `${MESES[+m.slice(5, 7) - 1]} de ${m.slice(0, 4)}`;
const diaLargo = (d) => `${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]}`;
const llano = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const limpio = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function numero(texto) {
  let t = String(texto).replace(/[^\d.,-]/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
}

const COMUNIDADES = {
  "Andalucía": "Andalucía", "Aragón": "Aragón", "Asturias, Principado de": "Asturias", "Balears, Illes": "Baleares", "Canarias": "Canarias",
  "Cantabria": "Cantabria", "Castilla y León": "Castilla y León", "Castilla - La Mancha": "Castilla-La Mancha", "Cataluña": "Cataluña",
  "Comunitat Valenciana": "Comunidad Valenciana", "Extremadura": "Extremadura", "Galicia": "Galicia", "Madrid, Comunidad de": "Madrid",
  "Murcia, Región de": "Murcia", "Navarra, Comunidad Foral de": "Navarra", "País Vasco": "País Vasco", "Rioja, La": "La Rioja", "Ceuta": "Ceuta", "Melilla": "Melilla",
};
const AVISOS = {
  "Navarra, Comunidad Foral de": "Navarra tiene su propio IRPF. Aquí ves el cálculo del resto de España, así que tu nómina será distinta.",
  "País Vasco": "El País Vasco tiene su propio IRPF. Aquí ves el cálculo del resto de España, así que tu nómina será distinta.",
  "Ceuta": "Incluye la rebaja del 60 % en la retención, que se aplica si vives y trabajas en Ceuta.",
  "Melilla": "Incluye la rebaja del 60 % en la retención, que se aplica si vives y trabajas en Melilla.",
};
const FICHAS = [
  ["general", "Todo"], ["alimentos", "Comida"], ["alquiler", "Alquiler"], ["luz", "Luz"], ["butano", "Butano"], ["gas", "Gas natural"], ["gasolina", "Gasolina"], ["gasoleo", "Gasóleo"],
  ["restaurantes", "Restaurantes"], ["pan", "Pan"], ["carne", "Carne"], ["pescado", "Pescado"], ["leche", "Leche"], ["huevos", "Huevos"], ["aceite", "Aceite"], ["cafe", "Café"], ["seguros", "Seguros"], ["agua", "Agua"],
];

const CARRERA = {
  general: "Todos los precios", alimentos: "Comida", alquiler: "Alquiler", luz: "Luz", gas: "Gas natural", butano: "Butano", gasolina: "Gasolina",
  restaurantes: "Restaurantes", huevos: "Huevos", aceite: "Aceite", cafe: "Café", leche: "Leche", carne: "Carne", seguros: "Seguros",
};
const NOMBRES = {
  "Hidrocarburos licuados": "Butano y propano",
  "Combustibles líquidos": "Gasóleo de calefacción",
  "Bayas frescas": "Fresas, arándanos y otras bayas",
  "Electricidad": "Luz",
  "Café y sucedáneos de café": "Café",
  "Transporte de pasajeros por tren": "Billetes de tren",
  "Aceites vegetales": "Aceite de oliva y otros aceites",
  "Hortalizas cultivadas por su fruto, frescas o refrigeradas": "Tomates, pimientos y similares",
  "Ordenadores de videojuegos, consolas, aplicaciones y programas informáticos de videojuegos": "Consolas y videojuegos",
  "Accesorios para vehículos personales": "Accesorios para coche y moto",
  "Pequeños electrodomésticos para cocinar y procesar alimentos": "Pequeños aparatos de cocina",
  "Pequeños electrodomésticos para preparar bebidas": "Cafeteras y similares",
  "Chocolate, cacao y productos alimenticios a base de cacao": "Chocolate y cacao",
  "Equipos de telefonía móvil": "Teléfonos móviles",
  "Servicios de comunicación móvil": "Tarifas de móvil",
  "Legumbres verdes, frescas o refrigeradas": "Judías verdes y guisantes",
};

vigilarCifras();

const D = {};
const CLAVE = "bolsillo";
let ficha = "general";
let casa = "alquiler";
let mios = new Set();
let medias = null;
let cargado = false;
let proporcion = 1;
let antesMio = false;
let personasMias = false;

const entre = (id, max) => Math.max(0, Math.min(max, numero($(id).value)));
const radio = (n) => document.querySelector(`input[name="${n}"]:checked`).value;
const perfil = () => ({
  anio: +radio("anio"),
  pagas: +radio("pagas"),
  proporcion,
  edad: Math.max(16, Math.min(99, +$("edad").value || 35)),
  situacion: +$("situacion").value,
  m145: $("situacion").value === "1" || ["hecho", "solo"].includes($("pareja").value) ? undefined : { mas: 3, menos: 2 }[$("de-145").value],
  hijos: +$("hijos").value,
  hijosMenores3: +$("menores").value,
  compartidos: $("compartidos").value === "si",
  discapacidad: +$("discapacidad").value,
  temporal: $("contrato").value === "temporal",
  ceutaMelilla: esCiudad($("comunidad").value),
  especie: Math.max(0, Math.min(1e5, numero($("especie").value))),
  plan: Math.max(0, Math.min(1e4, numero($("plan-empresa").value))),
  flexible: Math.max(0, Math.min(5e4, numero($("flexible").value) * 12)),
  sindicato: Math.max(0, Math.min(5e3, numero($("sindicato").value) * 12)),
  margen: proximo.margen(+radio("anio"), radio("modo")),
});

let N = null;
let cambio = null;

ponAnios();
const portada = crearPortada({ $, sueldo: () => N, recibo, simulado: () => proximo.meses() });

function calcularSueldo() {
  let p = perfil();
  if (p.situacion === 1 && !p.hijos) p.situacion = 3;
  const c = Math.min(numero($("cantidad").value), 5e6);
  const neto = radio("modo") === "neto";
  const fuera = $("flexible-base").value === "no" ? p.flexible : 0;
  const cada = p.pagas > 12 ? numero($("cada-extra").value) : 0;
  const bruto = neto ? brutoDesdePaga(c, p, cada) : c > 0 ? c + fuera : 0;
  const fijo = neto ? null : proximo.fijo(c, numero($("mes-normal").value), cada, p.pagas);
  const normal = neto ? 0 : (fijo?.mes ?? numero($("mes-normal").value));
  const sinTocar = p;
  p = conMesNormal(bruto, p, normal > 0 ? normal + fuera / 12 : 0, fijo?.extra ?? cada);
  if (fuera && c > 0 && p === sinTocar && p.pagas > 12) {
    const mes = c / (12 + 2 * p.proporcion);
    p.proporcion *= mes / (mes + fuera / 12);
  }
  N = { ...nomina(bruto, p), perfil: p, fuera, escrito: Math.max(0, bruto - fuera) };
  if (p.unidas && p.fija) N.variables = N.extra - (N.fija = recibo(bruto, p, "fija").neto) * 2;
  const sube = nomina(bruto + 1000, p).neto - N.neto;
  N.sube = bruto > 0 ? sube : 0;
  $("rotulo").textContent = neto ? "Lo que te llega en un mes normal" : "Sueldo bruto al año";
  contar($("paga"), neto ? bruto : N.paga, neto ? eur : eur2);
  $("paga-texto").textContent = neto ? `brutos al año, unos ${eur(recibo(bruto, p).salario)} al mes en ${p.pagas} pagas` : p.pagas > 12 ? (N.fija ? `netos en un mes normal, ${eur2(N.fija)} en cada paga extra y ${eur(N.variables)} más al año en variables` : p.unidas ? `netos en un mes normal, y ${eur(N.extra)} más al año entre extras y variables` : `netos al mes, y ${eur2(N.extra)} en cada una de las dos pagas extra`) : fijo ? "netos al mes, de media con tus variables" : "netos al mes";
  $("paga").style.setProperty("--n", (neto ? eur(bruto) : eur2(N.paga)).length);
  $("duda").textContent = duda(c, neto) || (cada > 0 && c > 0 && !neto && cada * 2 + normal * 12 > c + 1 ? `Tus dos pagas extra${normal > 0 ? " y doce meses normales" : ""} suman más que tu sueldo bruto al año. Revisa las cifras en «Mis datos».` : "") || (normal > 0 && p.pagas > 12 && !p.unidas ? "Tu mes normal, por 12, pasa de tu sueldo bruto al año. Revisa las dos cifras en «Mis datos»." : "") || (!neto && c > 0 && p.flexible && !$("flexible-base").value ? "Falta un dato: ¿tu sueldo bruto ya viene sin la retribución flexible? Contéstalo en «Mis datos», en «Tu sueldo»." : "");
  $("paga-aviso").textContent = !(bruto > 0) ? "" : `${neto ? eur(bruto) : eur2(N.paga)} ${$("paga-texto").textContent}`;
  const datos = [
    ["Neto al año", eur(N.neto)],
    ["Retención de IRPF", `${n2.format(N.tipo)} %`],
    ["IRPF al año", eur(N.irpf - N.aCuenta)],
    ["Seguridad Social al año", eur(N.ss)],
    ...(N.aCuenta ? [["IRPF de lo que cobras en especie", eur(N.aCuenta)]] : []),
    ...(N.plan ? [["Tu plan de pensiones de empresa", eur(N.plan)]] : []),
    ...(N.flexible ? [[N.fuera ? "Retribución flexible, aparte" : "Retribución flexible", eur(N.flexible)]] : []),
    ...(N.sindicato ? [["Cuota del sindicato", eur(N.sindicato)]] : []),
    ["De 1.000 € de subida te llegan", eur(Math.max(0, sube))],
    ["Lo que cuestas a la empresa", eur(N.bruto + N.especie + N.empresa)],
  ];
  $("desglose").innerHTML = datos.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join("");
  $("resultado").hidden = !(bruto > 0);
  portada.pintar();
  const s = [COMUNIDADES[$("comunidad").value], `${p.edad} años`, p.hijos ? `${p.hijos} ${p.hijos === 1 ? "hijo" : "hijos"}` : "sin hijos"];
  $("situacion-texto").textContent = [...s, `${p.pagas} pagas`, `reglas de ${p.anio}`].join(", ");
  $("breve").innerHTML = bruto > 0 ? `Con ${eur(N.escrito)} brutos al año: <b>${eur2(N.paga)}</b> netos al mes` : "Pon tu sueldo para ver tus cuentas.";
  const a = AVISOS[$("comunidad").value];
  const smi = REGLAS[p.anio].smi;
  const avisos = [a, REGLAS[p.anio].provisional ? `Las reglas de ${p.anio} aún no se han publicado del todo. Mientras tanto se usan las de ${ULTIMAS_REGLAS}.` : "", bruto > 0 && bruto < smi - 1 ? `Está por debajo del salario mínimo a jornada completa de ${p.anio}, ${eur(smi)} al año.` : ""].filter(Boolean);
  $("foral").hidden = !avisos.length;
  $("foral").textContent = avisos.join(" ");
}

const otros = () => Math.max(0, Math.min(1e6, numero($("otros").value)));

function ajustarGastos() {
  const r = orientativos(D, { personas: +$("personas").value, ingresos: N.mes + otros(), comunidad: $("comunidad").value, casa, auto: $("auto").value, calor: $("calor").value });
  if (!r) return;
  medias = r;
  for (const [k] of GASTOS) {
    const apagado = (k === "gas" && $("calor").value !== "gas") || (k === "butano" && $("calor").value !== "butano") || (k === "gasolina" && $("auto").value !== "gasolina") || (k === "gasoleo" && $("auto").value !== "gasoleo") || (k === "coche" && $("auto").value === "no") || (k === "casa" && casa === "familia");
    const campo = $(`g-${k}`);
    if (k === "casa") campo.disabled = apagado;
    else campo.closest(".gasto").hidden = apagado;
    if (apagado) mios.delete(k);
    if (apagado || (!mios.has(k) && document.activeElement !== campo)) campo.value = "";
    campo.placeholder = apagado ? "0" : `media ${n0.format(r[k])}`;
    campo.closest(".gasto").classList.toggle("mio", mios.has(k));
  }
  const faltan = sinPoner().length;
  $("ejemplo").textContent = `${mios.size ? (faltan ? `Has puesto ${mios.size} y faltan ${faltan}. Los que faltan no cuentan.` : "Están todos puestos.") : "Escribe los tuyos. Los que dejes vacíos no cuentan."} En gris ves la media de un hogar como el tuyo, según el INE, para que te orientes.`;
  $("usar-media").hidden = !faltan;
  $("restaurar").hidden = !mios.size;
}

const gastos = () => Object.fromEntries(GASTOS.map(([k]) => [k, mios.has(k) ? Math.max(0, numero($(`g-${k}`).value)) : 0]));
const sinPoner = () => GASTOS.map((x) => x[0]).filter((k) => !mios.has(k) && !$(`g-${k}`).disabled && !$(`g-${k}`).closest(".gasto").hidden);

function pintarReparto() {
  const g = gastos();
  const total = Object.values(g).reduce((a, b) => a + b, 0);
  const mes = N.escrito / 12;
  const aparte = (N.plan + N.flexible - N.fuera + N.sindicato) / 12;
  const queda = N.mes + otros() - total;
  const trozos = [
    ["Seguridad Social", N.ss / 12, "#9a6b3f", "#fff"],
    ["IRPF", N.irpf / 12, "#4a636b", "#fff"],
    ["Otros descuentos de tu nómina", aparte, "#6b5a94", "#fff"],
    ...GRUPOS.map(([t, ks, c, l]) => [t, ks.reduce((a, k) => a + g[k], 0), c, l]),
    ["Te queda", Math.max(0, queda), "#f47b20", "#13262d"],
  ].filter((t) => t[1] > 0.5);
  const color = Object.fromEntries(GRUPOS.map(([t, , c]) => [t, c]));
  pintarFlujo($("flujo"), { sueldo: mes, otros: otros(), ss: N.ss / 12, irpf: N.irpf / 12, aparte, grupos: trozos.filter(([t]) => t in color) });
  $("leyenda").innerHTML = trozos.map(([t, v, c]) => `<li><i style="background:${c}"></i>${t}<b>${eur(v)}</b></li>`).join("");
  $("reparto-texto").textContent = !N.bruto
    ? "Pon tu sueldo en «Mis datos» para ver el reparto."
    : queda >= 0
      ? `De los ${eur(mes)} brutos que ganas al mes, repartiendo el año entre 12${otros() ? `, y ${eur(otros())} netos más que entran en casa` : ""}, te quedan ${eur(queda)} después de impuestos y de los gastos que has puesto.${sinPoner().length ? ` Te faltan ${sinPoner().length} por poner.` : ""}`
      : `Con estos gastos te faltan ${eur(-queda)} cada mes. Entran ${eur(N.mes + otros())} netos, repartiendo el año entre 12, y gastas ${eur(total)}.`;
}

function pintarInflacion() {
  if (!D.ipc) return;
  const g = gastos();
  const filas = GASTOS.map(([k, t, , serie]) => {
    const sinSubida = k === "casa" && casa !== "alquiler";
    const v = sinSubida ? 0 : D.ipc.partidas[serie].anual.at(-1)[1];
    return { t: k === "casa" ? { alquiler: "Alquiler", hipoteca: "Hipoteca", pagada: "Comunidad", familia: "Casa" }[casa] : t, gasto: g[k], v, mas: g[k] - g[k] / (1 + v / 100) };
  }).filter((f) => f.gasto > 0);
  const total = filas.reduce((a, f) => a + f.gasto, 0);
  const mas = filas.reduce((a, f) => a + f.mas, 0);
  const general = D.ipc.partidas.general.anual.at(-1)[1];
  if (!total) {
    $("gastos-titulo").textContent = "Tu inflación";
    $("gastos-texto").textContent = "Escribe tus gastos y te digo cuánto te han subido.";
    $("mas").innerHTML = "";
    return;
  }
  const tuya = (total / (total - mas) - 1) * 100;
  $("gastos-titulo").textContent = `Tu inflación es del ${pct(tuya)}`;
  $("gastos-texto").textContent = `La de España es del ${pct(general)} en ${mesLargo(D.ipc.mes)}. Comprar lo mismo te cuesta ${eur(Math.abs(mas))} ${mas >= 0 ? "más" : "menos"} al mes que hace un año, unos ${eur(Math.abs(mas) * 12)} al año.`;
  const max = Math.max(...filas.map((f) => Math.abs(f.mas)), 0.01);
  pon($("mas"), filas
    .sort((a, b) => b.mas - a.mas)
    .map((f) => `<div class="mas${f.mas < 0 ? " menos" : ""}"><div>${f.t} <small>(${signo(f.v, pct)})</small></div><b>${signo(f.mas, eur2)}</b><span><i style="width:${(Math.abs(f.mas) / max) * 100}%"></i></span></div>`)
    .join(""));
}

function pintarPrecios() {
  if (!D.ipc) return;
  const P = D.ipc.partidas;
  $("precios-titulo").textContent = `Los precios suben un ${pct(P.general.anual.at(-1)[1])}`;
  $("precios-texto").textContent = `Es lo que han subido en un año, según el INE. Último dato: ${mesLargo(D.ipc.mes)}. Toca uno para ver su historia.`;
  $("fichas").innerHTML = FICHAS.map(([k, t]) => `<button type="button" data-k="${k}" aria-pressed="${k === ficha}">${t}<b>${signo(P[k].anual.at(-1)[1], pct)}</b></button>`).join("");
  const s = P[ficha];
  const desde = s.indice.find(([m]) => m === "2021-01");
  const acumulado = (s.indice.at(-1)[1] / desde[1] - 1) * 100;
  $("evolucion-titulo").textContent = `${FICHAS.find(([k]) => k === ficha)[1]}: cambio en un año. Desde enero de 2021 ${acumulado >= 0 ? "ha subido" : "ha bajado"} un ${pct(Math.abs(acumulado))}.`;
  $("evolucion").setAttribute("aria-label", $("evolucion-titulo").textContent);
  lineas($("evolucion"), { puntos: s.anual, formato: (v) => signo(v, pct), color: "#ff9a4d", cero: true, claro: true });
  const orden = D.ipc.subclases.map(([t, v]) => [NOMBRES[t] ?? t, v]).sort((a, b) => b[1] - a[1]);
  const li = ([t, v]) => `<li${v < 0 ? ' class="baja"' : ""}>${limpio(t)}<b>${signo(v, pct)}</b></li>`;
  const busca = llano($("busca-precio").value.trim());
  const originales = D.ipc.subclases.map(([t, v]) => [NOMBRES[t] ?? t, v, llano(`${t} ${NOMBRES[t] ?? ""}`)]);
  const hallados = busca.length > 1 ? originales.filter((x) => busca.split(/\s+/).every((b) => ` ${x[2]}`.includes(` ${b}`))).sort((a, b) => a[0].localeCompare(b[0], "es")) : [];
  $("precios-hallados").innerHTML = hallados.slice(0, 12).map(li).join("");
  $("busca-nota").textContent = busca.length < 2 ? "Por ejemplo: ordenadores, móviles, leche o tren." : hallados.length ? (hallados.length > 12 ? `Hay ${hallados.length}. Escribe algo más para afinar.` : "") : "No aparece. Prueba con otra palabra o en singular.";
  $("suben").innerHTML = orden.slice(0, 8).map(li).join("");
  $("bajan").innerHTML = orden.slice(-8).reverse().filter((x) => x[1] < 0).map(li).join("");
}

function pintarEnergia() {
  const kwh = (v) => `${nf(3).format(v)} €/kWh`;
  if (D.luz) {
    const hoy = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
    const h = +new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "numeric", hourCycle: "h23" }).format(new Date());
    const v = D.luz.horas;
    const barata = v.indexOf(Math.min(...v));
    const cara = v.indexOf(Math.max(...v));
    const media = D.luz.dias.at(-1)[1];
    const treinta = D.luz.dias.slice(-30);
    const m30 = treinta.reduce((a, d) => a + d[1], 0) / treinta.length;
    $("luz-titulo").textContent = `Luz por horas, ${diaLargo(D.luz.dia)}`;
    $("luz").setAttribute("aria-label", `Precio de la luz por horas. La más barata, a las ${barata}; la más cara, a las ${cara}.`);
    horas($("luz"), v, D.luz.dia === hoy ? h : -1, kwh);
    $("luz-texto").textContent = `La hora más barata es de ${barata} a ${barata + 1} y la más cara, de ${cara} a ${cara + 1}. La media del día es ${kwh(media)}; la de los últimos ${treinta.length} días, ${kwh(m30)}. Es la tarifa regulada PVPC, sin potencia ni impuestos: si estás en el mercado libre, pagas lo que diga tu contrato.`;
  } else $("luz-titulo").textContent = !cargado ? "Precio de la luz" : "El precio de la luz no está disponible ahora";
  let h = "";
  if (D.butano) {
    const [a, b] = D.butano.precios.slice(-2);
    const u = b ?? a;
    const bot = (x) => Math.min((x.kilo * 12.5 + 0.1875) * 1.21, x.publicado < "2027-07-01" ? 19.55 : Infinity);
    h += `<div class="precio"><h3>Bombona de butano de 12,5 kg</h3><b>${eur2(bot(u))}</b><p>Precio máximo con impuestos en la Península y Baleares. Publicado en el BOE el ${diaLargo(u.publicado)}.${b ? ` En la revisión anterior, ${eur2(bot(a))}.` : ""}</p></div>`;
  }
  if (D.carburantes) {
    const e = D.carburantes.lugares["España"];
    h += `<div class="precio"><h3>Gasolina 95</h3><b>${nf(3).format(e.gasolina)} €/l</b><p>Media de las gasolineras de España, ${diaLargo(D.carburantes.dia)}. Llenar 50 litros cuesta ${eur2(e.gasolina * 50)}.</p></div><div class="precio"><h3>Gasóleo A</h3><b>${nf(3).format(e.gasoleo)} €/l</b><p>Llenar 50 litros cuesta ${eur2(e.gasoleo * 50)}.</p></div>`;
  } else if (D.ipc) {
    h += ["gasolina", "gasoleo"].map((k) => `<div class="precio"><h3>${k === "gasolina" ? "Gasolina" : "Gasóleo"}</h3><b>${signo(D.ipc.partidas[k].anual.at(-1)[1], pct)}</b><p>Cambio en un año, ${mesLargo(D.ipc.mes)}.</p></div>`).join("");
  }
  $("combustibles").innerHTML = h;
}

function pintarPoder() {
  if (!D.ipc) return;
  const I = D.ipc.partidas.general.indice;
  const a = $("anio-antes").value;
  const deAnio = I.filter(([m]) => m.startsWith(a));
  const antes = deAnio.reduce((s, x) => s + x[1], 0) / deAnio.length;
  const pagaIgual = Math.round((N.escrito * antes) / I.at(-1)[1] / 100) * 100;
  if (!antesMio && document.activeElement !== $("sueldo-antes")) $("sueldo-antes").value = n0.format(pagaIgual);
  const s = numero($("sueldo-antes").value);
  const hoy = (s * I.at(-1)[1]) / antes;
  const dif = N.escrito - hoy;
  const p = hoy ? (dif / hoy) * 100 : 0;
  $("poder-titulo").textContent = !antesMio && N.bruto ? `Tus ${eur(N.escrito)} de hoy eran como ${eur(pagaIgual)} en ${a}` : !s || !N.bruto ? "¿Ganas más o menos que antes?" : Math.abs(p) < 0.5 ? `Ganas lo mismo que en ${a}` : dif > 0 ? `Has ganado un ${pct(p)} desde ${a}` : `Has perdido un ${pct(-p)} desde ${a}`;
  $("poder-texto").textContent = !antesMio && N.bruto ? `Los dos sueldos compran lo mismo. Escribe lo que ganabas en ${a} y te digo si has mejorado.` : s ? `Para comprar lo mismo que con ${eur(s)} en ${a} harían falta ${eur(hoy)} hoy. ${!N.bruto ? "Pon tu sueldo en «Mis datos» para comparar." : `Tu sueldo bruto es de ${eur(N.escrito)}: ${dif >= 0 ? `${eur(dif)} por encima` : `${eur(-dif)} por debajo`}.`}` : "";
  const puntos = I.filter(([m]) => m >= `${a}-01`).map(([m, v]) => [m, (s * v) / antes]);
  $("poder-grafica").setAttribute("aria-label", "Sueldo bruto que haría falta cada mes para comprar lo mismo");
  if (s) lineas($("poder-grafica"), { puntos, formato: eur, color: "#a84600" });
  else $("poder-grafica").innerHTML = "";
}

function pintarHipoteca() {
  const variable = $("clase").value === "variable";
  const E = D.euribor?.mensual;
  const eu = E?.at(-1)[1] ?? 0;
  const sinInteres = !$("interes").value.trim();
  const falta = variable && !E;
  $("hipoteca-datos").hidden = falta;
  for (const x of document.querySelectorAll("[data-rotulo]")) x.textContent = variable ? "Diferencial sobre el euríbor" : "Interés";
  const propio = entre("interes", 25);
  const tipo = variable ? eu + propio : propio;
  const precio = entre("precio", 2e7);
  const entrada = entre("aporte", 2e7);
  const capital = Math.max(0, precio - entrada);
  const anios = Math.max(1, Math.min(40, Math.round(+$("plazo").value) || 30));
  const r = resumen(capital, tipo, anios);
  const parte = N.mes ? (r.cuota / N.mes) * 100 : 0;
  $("hipoteca-titulo").textContent = r.cuota ? `Pagarías ${eur(r.cuota)} al mes` : "La hipoteca";
  $("hipoteca-texto").textContent = !capital
    ? "Con esos ahorros no necesitas hipoteca."
    : !N.mes
      ? "Pon tu sueldo en «Mis datos» para saber si puedes pagarla."
      : parte <= 30
        ? `Es el ${pct(parte)} de tu sueldo neto. Queda por debajo del tope del 30 al 35 % que suelen poner los bancos.`
        : parte <= 35
          ? `Es el ${pct(parte)} de tu sueldo neto. Está en el límite del 30 al 35 % que suelen pedir los bancos.`
          : `Es el ${pct(parte)} de tu sueldo neto. Pasa del 35 % que suelen poner como tope los bancos.`;
  const datos = [
    ["Te prestan", eur(capital)],
    [variable ? `Interés: ${n2.format(eu)} + ${n2.format(propio)}` : "Interés", `${n2.format(tipo)} %`],
    ["Intereses en total", eur(r.intereses)],
    ["Con tu sueldo, préstamo al 35 %", eur(capitalMaximo(N.mes * 0.35, tipo, anios))],
    ["Entrada del 20 % y gastos", eur(precio * (0.2 + compra.parte() / 100))],
  ];
  $("hi-datos").hidden = !(precio && capital) || falta || sinInteres;
  if (!$("hi-datos").hidden) {
    const P = plan({ capital, meses: anios * 12, tipo: () => tipo });
    const medio = Math.max(1, Math.round(anios / 2));
    evolucion($("hi-grafica"), { series: [{ color: "#f47b20", valores: P.debe }], elegido: medio, fin: `${anios} ${anios === 1 ? "año" : "años"}`, titulo: (t) => (t ? `Dentro de ${t} ${t === 1 ? "año" : "años"}` : "Hoy"), detalle: (t) => `Deberías ${eur(P.debe[t])}` });
    $("hi-grafica").setAttribute("aria-label", `Lo que debes cada año. Dentro de ${medio} años, ${eur(P.debe[medio])}.`);
    $("hi-anual").innerHTML = tablaAnual(P, eur);
  }
  if (precio && capital && sinInteres) {
    $("hipoteca-datos").hidden = true;
    $("hipoteca-titulo").textContent = "La hipoteca";
    $("hipoteca-texto").textContent = variable ? "Escribe el diferencial: lo que el banco suma al euríbor." : "Escribe el interés que te ofrece el banco.";
  }
  if (!precio) {
    $("hipoteca-datos").hidden = true;
    $("hipoteca-titulo").textContent = "La hipoteca";
    $("hipoteca-texto").textContent = "Escribe el precio de la casa y lo que pondrías de entrada.";
  }
  $("hipoteca-datos").innerHTML = datos.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join("");
  if (falta && precio && capital) {
    $("hipoteca-titulo").textContent = "La hipoteca";
    $("hipoteca-texto").textContent = cargado ? "El euríbor no está disponible ahora. Prueba con un interés fijo." : "Buscando el último euríbor…";
  }
  if (!E) return;
  $("euribor").setAttribute("aria-label", `Euríbor a un año: ${n2.format(eu)} % en ${mesLargo(E.at(-1)[0])}`);
  lineas($("euribor"), { puntos: E.filter(([m]) => m >= "2008-01"), formato: (v) => `${n2.format(v)} %`, color: "#2f6f9f", cero: true });
  const [m0, antes] = E.at(-13) ?? [];
  if (variable && capital && !sinInteres && m0 && anios > 1) {
    const c0 = cuota(capital, antes + propio, anios * 12);
    const c1 = cuota(pendiente(capital, antes + propio, anios * 12, 12), eu + propio, anios * 12 - 12);
    const d = c1 - c0;
    $("revision").textContent = `Si hubieras firmado esta hipoteca variable con el euríbor de ${mesLargo(m0)} (${n2.format(antes)} %) y te la revisaran ahora (${n2.format(eu)} %), la cuota pasaría de ${eur(c0)} a ${eur(c1)}: ${eur(Math.abs(d))} ${d >= 0 ? "más" : "menos"} al mes.`;
  } else $("revision").textContent = "";
}

function pintarFuentes() {
  const F = [
    ["ipc", "Precios (IPC)", "INE", "https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736176802&menu=ultiDatos&idp=1254735976607", D.ipc && mesLargo(D.ipc.mes)],
    ["vivienda", "Precio de la vivienda (IPV)", "INE", "https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736152838&menu=ultiDatos&idp=1254735976607", D.vivienda && `${D.vivienda.trimestre.replace("-T", ", trimestre ")}`],
    ["provincias", "Paro, PIB, población, sueldos, hipotecas y turismo", "INE", "https://www.ine.es/dyngs/INEbase/listaoperaciones.htm", D.provincias && `paro, ${D.provincias.paro.cuando.replace(" T", ", trimestre ")}`],
    ["provincias", "Precio de la vivienda y del alquiler por provincia", "Ministerio de Vivienda y Agenda Urbana", "https://www.mivau.gob.es/el-ministerio/observatorios-y-estadisticas", D.provincias && `${D.provincias.vivienda.cuando.replace("-T", ", trimestre ")} y alquiler de ${D.provincias.alquiler.cuando}`],
    ["europa", "Comparación con la Unión Europea", "Eurostat", "https://ec.europa.eu/eurostat/data/database", D.europa && mesLargo(D.europa.precios.es.at(-1)[0])],
    ["hogares", "Gasto de los hogares", "INE", "https://www.ine.es/dyngs/Prensa/EPF2025.htm", D.hogares && `año ${D.hogares.anio}`],
    ["salarios", "Sueldos por edad, oficio, estudios y sector", "INE", "https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736177025&menu=ultiDatos&idp=1254735976596", D.salarios && `año ${D.salarios.anio}`],
    ["vida", "Condiciones de vida y empleo por comunidad", "INE", "https://www.ine.es/dyngs/INEbase/listaoperaciones.htm", D.vida && `${D.vida.condiciones} y empleo, ${D.vida.empleo.replace(" T", ", trimestre ")}`],
    ["alquiler", "Índice para actualizar alquileres", "INE", "https://www.ine.es/dyngs/INEbase/listaoperaciones.htm", D.alquiler && mesLargo(D.alquiler.irav.at(-1)[0])],
    ["futuro", "Proyección de la población", "INE", "https://www.ine.es/dyngs/INEbase/listaoperaciones.htm", D.futuro && `de ${D.futuro.serie[0][0]} a ${D.futuro.serie.at(-1)[0]}`],
    ["gasto", "Gasto público por funciones", "Eurostat", "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table", D.gasto && `año ${D.gasto.anio}`],
    ["euribor", "Euríbor a un año", "Banco de España", "https://www.bde.es/webbe/es/estadisticas/", D.euribor && mesLargo(D.euribor.mensual.at(-1)[0])],
    ["hipotecas", "Interés de las hipotecas nuevas", "INE", "https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736170236&menu=ultiDatos&idp=1254735576757", D.hipotecas && mesLargo(D.hipotecas.mes)],
    ["luz", "Precio de la luz (PVPC)", "Red Eléctrica", "https://www.ree.es/es/datos/apidatos", D.luz && diaLargo(D.luz.dia)],
    ["butano", "Bombona de butano", "BOE", D.butano ? `https://www.boe.es/buscar/doc.php?id=${D.butano.precios.at(-1).boe}` : "https://www.boe.es", D.butano && diaLargo(D.butano.precios.at(-1).publicado)],
    ["carburantes", "Precio de las gasolineras", "Ministerio para la Transición Ecológica", "https://geoportalgasolineras.es/", D.carburantes && diaLargo(D.carburantes.dia)],
  ];
  $("lista-fuentes").innerHTML = F.map(([k, t, q, u, f]) => {
    const e = D.estado?.[k];
    return `<li><div>${t}, de <a href="${u}">${q}</a></div><span>${f ? `Dato: ${f}${e?.error ? ". La última consulta falló" : ""}` : cargado ? "Sin datos por ahora" : "Cargando…"}</span></li>`;
  }).join("");
}

const pintarTerritorio = crearTerritorio({
  $,
  D,
  sueldo: () => N?.mes ?? 0,
  impuesto: (c) => (N?.bruto ? declaracion(N.bruto, N.perfil, c)?.total : null),
  credito: () => {
    const v = $("clase").value === "variable";
    const eu = D.euribor?.mensual.at(-1)[1];
    return { tipo: $("interes").value.trim() ? entre("interes", 25) + (v ? (eu ?? 2.5) : 0) : D.hipotecas?.total ?? 3, anios: Math.max(5, Math.min(40, +$("plazo").value || 30)) };
  },
});
const pintarPais = crearPais({ $, D });
const pintarNomina = crearNomina({ $, D, sueldo: () => N, gastos, comunidad: () => $("comunidad").value, nombres: COMUNIDADES, numero });
const despido = crearDespido({ $, numero, sueldo: () => N });

const pagasExtra = crearPagas({
  sueldo: () => N,
  $,
  numero,
  perfil,
  aplicar: (x) => {
    document.querySelector('input[name="modo"][value="bruto"]').checked = true;
    document.querySelector(`input[name="pagas"][value="${x.prorrateo ? 12 : 14}"]`).checked = true;
    proporcion = x.prorrateo ? 1 : x.proporcion;
    $("cantidad").value = n0.format(x.anual);
    $("mes-normal").value = $("cada-extra").value = "0";
    todo();
    guardar();
  },
});

const proximo = crearProximo({
  $,
  D,
  numero,
  sueldo: () => N,
  comunidad: () => $("comunidad").value,
  repasar: () => {
    todo();
    guardar();
  },
  ponSueldo: (x) => {
    const ids = ["cantidad", "mes-normal", "cada-extra"];
    if (!x) return { modo: radio("modo"), anio: radio("anio"), proporcion, ...Object.fromEntries(ids.map((id) => [id, $(id).value])) };
    for (const n of ["modo", "anio"]) document.querySelector(`input[name="${n}"][value="${x[n]}"]`).checked = true;
    for (const id of ids) $(id).value = x[id];
    proporcion = x.proporcion;
    todo();
    guardar();
  },
});

const declara = crearDeclara({ $, numero, casos: () => proximo.casos(), comunidad: () => $("comunidad").value });
const seguro = crearSeguro({
  $,
  numero,
  casos: () => proximo.casos(),
  comunidad: () => $("comunidad").value,
  ponNomina: (x) => {
    $("especie").value = x.especie;
    $("flexible").value = x.flexible;
    todo();
    guardar();
    vistas.ir("paso-sueldo");
  },
});
const tipos = crearTipos({ $, casos: () => proximo.casos(), comunidad: () => $("comunidad").value });

const pintarAhorro = crearAhorro({
  $,
  D,
  numero,
  sueldo: () => N,
  gastos,
  medias: () => medias,
  sinPoner,
  otros,
  entrada: () => {
    const P = D.provincias?.vivienda.valores;
    const l = (COMUNIDAD[$("comunidad").value] ?? "").split(" ").map((c) => [P?.[c], D.provincias?.poblacion.valores[c]]).filter((x) => x[0]);
    const gente = l.reduce((a, x) => a + x[1], 0);
    return gente ? (l.reduce((a, x) => a + x[0] * x[1], 0) / gente) * 80 * 0.3 : 0;
  },
});

const cesta = (cambios) => orientativos(D, { personas: +$("personas").value, ingresos: N.mes + otros(), comunidad: $("comunidad").value, casa: "pagada", auto: $("auto").value, calor: $("calor").value, ...cambios });
const simulador = crearSimulador({
  jubila: () => pension.datos(),
  $,
  numero,
  sueldo: () => N,
  gastos,
  otros,
  tipoCasa: () => casa,
  mantener: () => cesta({})?.casa ?? 60,
  costeHijo: () => {
    const suma = (r) => Object.entries(r).reduce((a, [k, v]) => (k === "casa" ? a : a + v), 0);
    const personas = Math.min(4, +$("personas").value);
    return D.hogares ? Math.round((suma(cesta({ personas: personas + 1 })) - suma(cesta({ personas }))) / 10) * 10 : 250;
  },
});

const pension = crearPension({ $, numero, sueldo: () => N, gastos, supuestos: () => simulador.supuestos() });
const privado = crearPrivado({ $, numero, sueldo: () => N, comunidad: () => $("comunidad").value, supuestos: () => simulador.supuestos(), pension: () => pension.previsto() });
const total = (r) => (r ? Object.values(r).reduce((a, b) => a + b, 0) : 0);
const ofertas = crearOfertas({
  $,
  numero,
  sueldo: () => N,
  comunidad: () => $("comunidad").value,
  comunidades: COMUNIDADES,
  gastos: (c) => {
    const mia = $("comunidad").value;
    return total(gastos()) + (c === mia ? 0 : total(cesta({ comunidad: c, casa: "alquiler" })) - total(cesta({ comunidad: mia, casa })));
  },
});
const hipoteca = () => {
  const E = D.euribor?.mensual;
  const propio = $("interes").value.trim() ? entre("interes", 25) : null;
  const variable = $("clase").value === "variable";
  return { precio: entre("precio", 2e7), entrada: entre("aporte", 2e7), anios: Math.max(1, Math.min(40, Math.round(+$("plazo").value) || 30)), sinInteres: propio == null, tipo: propio == null ? null : !variable ? propio : E ? E.at(-1)[1] + propio : null };
};
const compra = crearCompra({ $, numero, hipoteca, comunidad: () => $("comunidad").value, comunidades: COMUNIDADES });
const comprar = crearComprar({ $, numero, hipoteca, gastos: compra.parte });
const adelanto = crearAdelantar({ $, numero, hipoteca });
const ahorradoYa = () => ($("ahorrado").value.trim() ? Math.max(0, numero($("ahorrado").value)) : null);
const necesitas = crearNecesitas({
  $,
  numero,
  hipoteca,
  compra,
  ahorrado: ahorradoYa,
  sueldo: () => N?.mes ?? 0,
  sobra: () => (N?.mes > 0 && mios.size ? N.mes + otros() - total(gastos()) : 0),
});
const ofertasHipoteca = crearOfertasHipoteca({ $, numero, hipoteca, euribor: () => D.euribor?.mensual.at(-1)[1] ?? null, medias: () => D.hipotecas, neto: () => N?.mes ?? 0, mes: mesLargo });
const prestamo = crearPrestamo({ $, numero, neto: () => N?.mes ?? 0 });
const copias = [...document.querySelectorAll("[data-copia]")];
for (const x of copias) {
  const real = $(x.dataset.copia);
  if (x.tagName === "SELECT") x.innerHTML = real.innerHTML;
  x.addEventListener("input", (e) => {
    e.stopPropagation();
    real.value = x.value;
    real.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const copiar = () => {
  for (const x of copias) if (x !== document.activeElement || x.tagName === "SELECT") x.value = $(x.dataset.copia).value;
};

const sociedad = crearSociedad({
  sabeLugar: () => datos.hecho("lugar"),
  $,
  D,
  sueldo: () => N,
  otros,
  comunidad: () => $("comunidad").value,
  nombres: Object.assign(Object.create({ provincia: (c) => PROVINCIAS[c] ?? PROVINCIAS[+c] }), COMUNIDADES),
  alquilerActual: () => numero($("renta-actual").value) || (casa === "alquiler" ? gastos().casa : 0),
});

const tiene = (k) =>
  ({
    sueldo: () => N?.bruto > 0,
    entrada: () => !!$("entrada").value,
    cotizados: () => $("cotizados").value.trim() !== "",
    ahorro: () => $("ahorrado").value.trim() !== "",
    gastos: () => mios.size > 0,
  })[k]?.() ?? datos.hecho(k);
const mirarFalta = crearFalta({ $, tiene, nombreDe });

const panel = crearPanel({
  $,
  D,
  sueldo: () => N,
  gastos,
  otros,
  comunidad: () => $("comunidad").value,
  nombres: COMUNIDADES,
  tipoCasa: () => casa,
  ahorrado: ahorradoYa,
  tiene,
  sinPoner,
  credito: hipoteca,
  renta: () => declara.resultado(),
  paro: paroAlMes,
  simulado: () => proximo.meses(),
  recibo,
});
crearBuscar({ $ });

function foto() {
  const campos = Object.fromEntries([...document.querySelectorAll("input[id]:not([type=checkbox]):not([type=file]):not([id^=m-]),select[id]:not([id^=m-])")].map((x) => [x.id, x.value]));
  for (const id of [...adelanto.calculados(), ...compra.calculados()]) delete campos[id];
  return { version: 3, campos, radios: Object.fromEntries(["modo", "pagas", "anio"].map((n) => [n, radio(n)])), casa, proporcion, antesMio, personasMias, mios: [...mios], nominaMia: pagasExtra.mia(), visto: ACTUAL, proximo: proximo.estado(), datos: datos.estado() };
}

function guardar() {
  try {
    if (!$("recordar").checked) return localStorage.removeItem(CLAVE);
    localStorage.setItem(CLAVE, JSON.stringify(foto()));
  } catch {}
}

const copia = copiaPendiente();

function recuperar() {
  try {
    const s = sinEjemplos(copia?.datos ?? JSON.parse(localStorage.getItem(CLAVE)));
    if (!s) return;
    casa = s.casa ?? casa;
    sociedad.recuperar(s.campos);
    simulador.recuperar(s.campos);
    pension.recuperar(s.campos);
    pagasExtra.recuperar(s.nominaMia, s.campos);
    if ((s.visto ?? 2026) < ACTUAL && !s.proximo?.guardado && !s.proximo?.mios?.length) s.radios.anio = `${ACTUAL}`;
    proximo.recuperar(s.proximo, s.campos, s.radios);
    ofertas.recuperar(s.campos);
    compra.recuperar(s.campos);
    adelanto.recuperar(s.campos);
    proporcion = s.proporcion ?? 1;
    antesMio = s.antesMio ?? false;
    personasMias = s.personasMias ?? true;
    for (const [k, v] of Object.entries(s.campos)) if ($(k)) $(k).value = v;
    for (const [n, v] of Object.entries(s.radios)) {
      const x = document.querySelector(`input[name="${n}"][value="${v}"]`);
      if (x) x.checked = true;
    }
    mios = new Set(s.mios);
    $("recordar").checked = copia ? copia.recordar || !!localStorage.getItem(CLAVE) : true;
    return s;
  } catch {}
}

const vistas = crearVistas({ $, alCambiar: () => {
  datos.mostrar();
  todo();
} });

function todo() {
  calcularSueldo();
  mirarFalta();
  ajustarGastos();
  pintarReparto();
  pintarAhorro();
  pension.pintar();
  privado.pintar();
  simulador.pintar();
  pintarNomina();
  pagasExtra.pintar();
  proximo.pintar();
  tipos.pintar();
  declara.pintar();
  seguro.pintar();
  portada.anio();
  portada.queda({ gastos: gastos(), otros: otros(), mios: mios.size, faltan: sinPoner().length });
  despido.pintar();
  pintarInflacion();
  pintarPrecios();
  pintarEnergia();
  pintarPoder();
  pintarHipoteca();
  compra.pintar();
  comprar.pintar();
  adelanto.pintar();
  necesitas.pintar();
  ofertasHipoteca.pintar();
  prestamo.pintar();
  copiar();
  ofertas.pintar();
  sociedad.pintar();
  pintarTerritorio();
  pintarPais();
  pintarFuentes();
  datos.pintar();
  panel.pintar();
  vistas.pintar();
}

document.querySelector(`input[name="anio"][value="${ACTUAL}"]`).checked = true;
$("comunidad").innerHTML = Object.entries(COMUNIDADES).map(([k, t]) => `<option value="${k}"${t === "Madrid" ? " selected" : ""}>${t}</option>`).join("");
$("lista-gastos").innerHTML = GASTOS.map(([k, t]) =>
  k === "casa"
    ? `<div class="gasto"><select id="casa" aria-label="Tu casa"><option value="alquiler">Alquiler</option><option value="hipoteca">Hipoteca</option><option value="pagada">Casa pagada: comunidad</option><option value="familia">Vivo sin pagar casa</option></select><span class="euro"><input id="g-casa" inputmode="decimal" value="" aria-label="Gasto de la casa al mes"><i>€</i></span></div>`
    : `<div class="gasto"><label for="g-${k}">${t}</label><span class="euro"><input id="g-${k}" inputmode="decimal" value=""><i>€</i></span></div>`,
).join("");
const ultimoAnio = new Date().getFullYear() - 1;
$("anio-antes").innerHTML = Array.from({ length: ultimoAnio - 2001 }, (_, i) => ultimoAnio - i).map((a) => `<option${a === 2021 ? " selected" : ""}>${a}</option>`).join("");
const guardado = recuperar();
if (guardado && numero($("cantidad").value) > 0) $("cantidad").value = n2.format(numero($("cantidad").value)).replace(/,00$/, "");
const ahora = new Date();
$("fecha").value = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
$("casa").value = casa;
despido.copiar();
const datos = crearDatos({ $, numero, sueldo: () => N, perfil, comunidades: COMUNIDADES, formato: { eur, n0, n2 }, ir: vistas.ir, guardar, improcedente: () => despido.improcedente() });
if (guardado) datos.recuperar(guardado.datos);
crearCopia({ $, foto, cargada: !!(copia && guardado) });
if (copia && guardado) guardar();
crearInforme({
  $,
  medir: (lee) => {
    if (!$("prueba-volver").hidden) $("prueba-volver").click();
    document.documentElement.classList.add("informe");
    const plegados = [...document.querySelectorAll("details:not([open])")];
    plegados.forEach((x) => (x.open = true));
    todo();
    try {
      return lee();
    } finally {
      document.documentElement.classList.remove("informe");
      plegados.forEach((x) => (x.open = false));
      todo();
    }
  },
});

document.addEventListener("input", (e) => {
  if (e.target.id === "casa") {
    casa = e.target.value;
    mios.delete("casa");
  }
  if (e.target.id?.startsWith("g-")) mios[e.target.value.trim() ? "add" : "delete"](e.target.id.slice(2));
  if (e.target.id === "clase") $("interes").value = "";
  if (e.target.id === "sueldo-antes") antesMio = e.target.value.trim() !== "";
  if (e.target.id === "personas") personasMias = true;
  if (["hijos", "situacion", "pareja"].includes(e.target.id) && !personasMias) $("personas").value = Math.min(5, 1 + +$("hijos").value + ($("situacion").value === "2" || ["casado", "hecho"].includes($("pareja").value) ? 1 : 0));
  if (e.target.name === "pagas") proporcion = 1;
  if (e.target.closest?.("#extras")) $("usar-texto").textContent = "";
  if (e.target.name === "modo" && N) {
    const antes = $("cantidad").value;
    const vuelve = cambio?.modo === e.target.value && cambio.puesto === antes;
    $("cantidad").value = vuelve ? cambio.antes : n2.format(e.target.value === "neto" ? N.paga : N.escrito).replace(/,00$/, "");
    cambio = { modo: e.target.value === "neto" ? "bruto" : "neto", antes, puesto: $("cantidad").value };
  }
  todo();
  guardar();
});
document.addEventListener("submit", (e) => e.preventDefault());
$("usar-media").addEventListener("click", () => {
  for (const k of medias ? sinPoner() : []) {
    $(`g-${k}`).value = n0.format(medias[k]);
    mios.add(k);
  }
  todo();
  guardar();
});
$("restaurar").addEventListener("click", () => {
  mios.clear();
  todo();
  guardar();
});
$("fichas").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  ficha = b.dataset.k;
  pintarPrecios();
  $("fichas").querySelector(`[data-k="${ficha}"]`).focus({ preventScroll: true });
});
document.addEventListener("toggle", (e) => e.target.matches(".bloque[open]") && todo(), true);
let espera;
let ancho = innerWidth;
addEventListener("resize", () => {
  if (innerWidth === ancho) return;
  ancho = innerWidth;
  clearTimeout(espera);
  espera = setTimeout(todo, 150);
});

vistas.empezar();
document.documentElement.dataset.listo = "si";
await Promise.all(
  ["ipc", "vivienda", "euribor", "luz", "butano", "carburantes", "provincias", "pais", "europa", "gasto", "hogares", "salarios", "vida", "alquiler", "futuro", "hipotecas", "estado"].map(async (k) => {
    try {
      const r = await fetch(`datos/${k}.json`);
      if (r.ok) D[k] = await r.json();
    } catch {}
  }),
);
cargado = true;
todo();
vistas.revisar();
if (D.ipc) crearCarrera({ $, partidas: D.ipc.partidas, nombres: CARRERA });
animarEntradas();
document.fonts?.ready.then(todo);
