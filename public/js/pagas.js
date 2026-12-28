import { recibo, retencion } from "./fiscal.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const e2 = (v) => `${v < 0 ? "−" : ""}${N2.format(Math.abs(v))}\u00a0€`;
const DIA = 864e5;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const utc = (a, m, d) => Date.UTC(a, m, d);
const dias = (a, b) => Math.max(0, Math.round((b - a) / DIA) + 1);
const dia = (t) => `${new Date(t).getUTCDate()} de ${MESES[new Date(t).getUTCMonth()]}`;

export const SISTEMAS = {
  base: ["Solo salario base", (c) => c.base],
  antiguedad: ["Salario base y antigüedad", (c) => c.base + c.antiguedad],
  convenio: ["Base, antigüedad y plus de convenio", (c) => c.base + c.antiguedad + c.convenio],
  todo: ["Todo el sueldo del mes", (c) => c.base + c.antiguedad + c.convenio + c.puesto + c.variable],
  fijo: ["Una cantidad fija", (c) => c.fijo],
};

export function calcular(c, { sistema, numero, prorrateo }, perfil) {
  const mes = SISTEMAS.todo[1](c);
  const extra = SISTEMAS[sistema][1](c);
  const anual = mes * 12 + extra * numero;
  const { tipo } = retencion(anual, perfil);
  const ss = anual ? recibo(anual, perfil).ss : 0;
  const t = tipo / 100;
  const prorrata = (extra * numero) / 12;
  const bruto = prorrateo ? mes + prorrata : mes;
  return { mes, extra, anual, tipo, ss, prorrata, bruto, neto: bruto * (1 - t) - ss, extraNeta: extra * (1 - t), netoAnual: anual * (1 - t) - ss * 12 };
}

export function devengo(fecha, entrada, { numero, periodo }) {
  const d = new Date(fecha);
  const a = d.getUTCFullYear();
  const primero = d.getUTCMonth() < 6;
  const anual = periodo === "anual";
  const verano = anual ? (primero ? [utc(a - 1, 6, 1), utc(a, 5, 30)] : [utc(a, 6, 1), utc(a + 1, 5, 30)]) : [utc(primero ? a : a + 1, 0, 1), utc(primero ? a : a + 1, 5, 30)];
  const navidad = anual ? [utc(a, 0, 1), utc(a, 11, 31)] : [utc(a, 6, 1), utc(a, 11, 31)];
  const lista = [["Paga de verano", ...verano], ["Paga de Navidad", ...navidad]];
  for (let i = 2; i < numero; i++) lista.push([i === 2 ? "Tercera paga" : "Cuarta paga", utc(a, 0, 1), utc(a, 11, 31)]);
  return lista.map(([nombre, ini, fin]) => {
    const total = dias(ini, fin);
    const desde = Math.max(ini, entrada);
    return { nombre, ini, fin, parte: Math.min(1, dias(desde, Math.min(fin, fecha)) / total), final: Math.min(1, dias(desde, fin) / total) };
  });
}

const MOTIVOS = { voluntaria: [0, 0], temporal: [12, Infinity], objetivo: [20, 12], improcedente: [33, 24] };

export function finiquito(r, pagas, { fecha, entrada, disfrutadas, motivo, prorrateo }) {
  const d = new Date(fecha);
  const a = d.getUTCFullYear();
  const ultimo = new Date(utc(a, d.getUTCMonth() + 1, 0)).getUTCDate();
  const inicioMes = utc(a, d.getUTCMonth(), 1);
  const completo = entrada <= inicioMes && d.getUTCDate() === ultimo;
  const trabajados = completo ? 30 : Math.min(30, dias(Math.max(inicioMes, entrada), fecha));
  const salario = (r.bruto / 30) * trabajados;
  const inicio = Math.max(utc(a, 0, 1), entrada);
  const generadas = (dias(inicio, fecha) / dias(utc(a, 0, 1), utc(a, 11, 31))) * 30;
  const vacaciones = (generadas - disfrutadas) * (r.bruto / 30);
  const extras = prorrateo ? 0 : pagas.reduce((s, p) => s + p.parte * r.extra, 0);
  const e = new Date(entrada);
  const hasta = new Date(fecha + DIA);
  let meses = (hasta.getUTCFullYear() - e.getUTCFullYear()) * 12 + hasta.getUTCMonth() - e.getUTCMonth();
  if (hasta.getUTCDate() > e.getUTCDate()) meses++;
  meses = Math.max(0, meses);
  const [porAnio, tope] = MOTIVOS[motivo];
  const diario = r.anual / 365;
  const indemnizacion = Math.min(diario * porAnio * (meses / 12), (r.anual / 12) * tope || 0);
  const t = r.tipo / 100;
  const ss = r.bruto ? r.ss / r.bruto : 0;
  const neto = (salario + vacaciones) * (1 - t - ss) + extras * (1 - t) + indemnizacion * (motivo === "temporal" ? 1 - t : 1);
  return { trabajados, salario, generadas, vacaciones, extras, meses, indemnizacion, total: salario + vacaciones + extras + indemnizacion, neto };
}

export function hora(r, { semana, recargo, horas }) {
  const anuales = (1826 * semana) / 40;
  const bruta = anuales ? r.anual / anuales : 0;
  const extra = bruta * (1 + recargo / 100);
  return { anuales, bruta, neta: anuales ? r.netoAnual / anuales : 0, extra, extraNeta: extra * (1 - 0.0635 - r.tipo / 100) * horas, extraBruta: extra * horas };
}

export function crearPagas({ $, numero, perfil, aplicar }) {
  let ultimo = null;
  const n = (id) => Math.max(0, Math.min(1e6, numero($(id).value)));
  const lee = (id, falta) => {
    const [a, m, d] = $(id).value.split("-").map(Number);
    return a > 1949 && a < 2100 ? utc(a, m - 1, d) : falta;
  };
  const barras = (l, max) => l.map(([t, v, x, mia]) => `<div class="mas${mia ? " tuya" : ""}"><div>${t}</div><b>${v}</b><span><i style="width:${max ? Math.min(100, (x / max) * 100) : 0}%"></i></span></div>`).join("");
  const filas = (l) => l.map(([t, s, v, f]) => `<li${f ? ' class="suma"' : ""}><span>${t}${s ? `<small>${s}</small>` : ""}</span><b>${v}</b></li>`).join("");

  $("sistema").innerHTML = Object.entries(SISTEMAS).map(([k, [t]]) => `<option value="${k}"${k === "antiguedad" ? " selected" : ""}>${t}</option>`).join("");
  $("usar").addEventListener("click", () => {
    if (ultimo) aplicar(ultimo);
    $("usar-texto").textContent = "Hecho. Toda la página usa ya este sueldo y estas extras.";
  });

  return function pintar() {
    const c = { base: n("c-base"), antiguedad: n("c-antiguedad"), convenio: n("c-convenio"), puesto: n("c-puesto"), variable: n("c-variable"), fijo: n("c-fijo") };
    const o = { sistema: $("sistema").value, numero: +$("cuantas").value, periodo: $("devengo").value, prorrateo: $("prorrateo").value === "si" };
    const p = perfil();
    const r = calcular(c, o, p);
    ultimo = { anual: r.anual, prorrateo: o.prorrateo, proporcion: r.mes ? r.extra / r.mes : 1 };
    $("c-fijo-fila").hidden = o.sistema !== "fijo";
    $("usar").hidden = !r.mes || (o.numero !== 2 && !o.prorrateo);

    $("extras-titulo").textContent = !r.mes ? "Tus pagas extra" : o.prorrateo ? `Cada mes cobras ${e0(r.prorrata)} de pagas extra` : `Cada extra son ${e0(r.extra)} brutos y ${e0(r.extraNeta)} netos`;
    $("extras-texto").textContent = !r.mes
      ? "Escribe lo que pone tu nómina."
      : `Un mes normal suma ${e0(r.mes)} brutos. ${Math.abs(r.extra - r.mes) < 0.5 ? "Tu extra es igual que un mes completo" : r.extra < r.mes ? `Tu extra es el ${N0.format((r.extra / r.mes) * 100)} % de un mes, porque no entran todos los pluses` : "Tu extra es mayor que un mes normal"}. Al año son ${e0(r.anual)} brutos y ${e0(r.netoAnual)} netos.`;

    const L = Object.entries(SISTEMAS).filter(([k]) => k !== "fijo" || c.fijo > 0).map(([k, [t, f]]) => [t, f(c), k]);
    const max = Math.max(...L.map((x) => x[1]));
    const min = Math.min(...L.map((x) => x[1]));
    $("sistemas").innerHTML = barras(L.map(([t, v, k]) => [t, e0(v), v, k === o.sistema]), max);
    $("sistemas-texto").textContent = r.mes ? `Con la misma nómina mensual, según el convenio puedes cobrar hasta ${e0((max - min) * o.numero)} brutos más o menos al año.` : "";

    const doce = calcular(c, { ...o, prorrateo: true }, p);
    const sueltas = calcular(c, { ...o, prorrateo: false }, p);
    $("tabla-pagas").innerHTML = `<table><thead><tr><th scope="col">Neto</th><th scope="col">Extras aparte</th><th scope="col">Prorrateadas</th></tr></thead><tbody>${[
      ["Un mes normal", sueltas.neto, doce.neto],
      ["Un mes con extra", sueltas.neto + sueltas.extraNeta, doce.neto],
      ["Todo el año", sueltas.netoAnual, doce.netoAnual],
    ].map(([t, a, b]) => `<tr><th scope="row">${t}</th><td>${e0(a)}</td><td>${e0(b)}</td></tr>`).join("")}</tbody></table>`;

    const ahora = new Date();
    const hoy = utc(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const fecha = lee("fecha", hoy);
    const entrada = Math.min(lee("entrada", fecha - 1200 * DIA), fecha);
    const D = devengo(fecha, entrada, o);
    const suma = D.reduce((s, x) => s + x.parte * r.extra, 0);
    $("devengo-titulo").textContent = o.prorrateo ? "Con prorrateo no se acumula nada" : `El ${dia(fecha)} llevas ganados ${e0(suma)} de extras`;
    $("devengo-texto").textContent = o.prorrateo
      ? "Ya cobras la parte de las extras en cada nómina, así que no queda nada pendiente."
      : "Cada día trabajado suma un trozo de la siguiente extra. Si entras o te vas a mitad del periodo, cobras solo esa parte. Son importes brutos.";
    $("devengos").innerHTML = o.prorrateo ? "" : barras(D.map((x) => [`${x.nombre}<small>Del ${dia(x.ini)} al ${dia(x.fin)}. ${x.final < 0.999 ? `La cobrarás por ${e0(x.final * r.extra)}, porque entraste a mitad del periodo` : `Completa: ${e0(r.extra)}`}</small>`, e0(x.parte * r.extra), x.parte]), 1);

    const f = finiquito(r, D, { fecha, entrada, disfrutadas: n("disfrutadas"), motivo: $("motivo").value, prorrateo: o.prorrateo });
    $("finiquito-titulo").textContent = r.mes ? `Si te vas el ${dia(fecha)}, te deben ${e0(f.total)}` : "Si te vas de la empresa";
    $("finiquito-texto").textContent = r.mes ? `Son importes brutos. Netos serían unos ${e0(f.neto)}.${$("motivo").value === "voluntaria" ? " Si te vas por decisión propia no hay indemnización, pero el resto te lo deben siempre." : ""}` : "";
    $("finiquito").innerHTML = filas([
      ["Días trabajados este mes", `${f.trabajados} días`, e2(f.salario)],
      [f.vacaciones < 0 ? "Vacaciones cogidas de más" : "Vacaciones sin disfrutar", `${N1.format(Math.abs(f.generadas - n("disfrutadas")))} días`, e2(f.vacaciones)],
      ["Parte de las pagas extra", o.prorrateo ? "ya cobradas" : "lo acumulado hasta ese día", e2(f.extras)],
      ["Indemnización", $("motivo").value === "voluntaria" ? "no corresponde" : `${MOTIVOS[$("motivo").value][0]} días por año, ${Math.floor(f.meses / 12)} años y ${f.meses % 12} meses`, e2(f.indemnizacion)],
      ["Total bruto", "", e2(f.total), 1],
    ]);

    const h = hora(r, { semana: Math.min(60, n("semana")), recargo: +$("recargo").value, horas: n("horas") });
    $("hora-titulo").textContent = h.bruta ? `Tu hora vale ${e2(h.bruta)} brutos y ${e2(h.neta)} netos` : "Lo que vale tu hora";
    $("hora-texto").textContent = h.bruta ? `Repartiendo todo lo que ganas al año, extras incluidas, entre unas ${N0.format(h.anuales)} horas de trabajo.` : "";
    $("extra-hora").innerHTML = filas([
      ["Precio de cada hora extra", "bruto", e2(h.extra)],
      [`${N0.format(n("horas"))} horas extra al mes`, "bruto", e2(h.extraBruta)],
      ["Te llegan", "tras cotización e IRPF", e2(h.extraNeta), 1],
    ]);
  };
}
