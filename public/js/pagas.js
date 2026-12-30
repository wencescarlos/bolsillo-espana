import { recibo, retencion } from "./fiscal.js";
import { pon } from "./animar.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const e2 = (v) => `${v < -0.005 ? "−" : ""}${N2.format(Math.abs(v))}\u00a0€`;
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

export function calcular(c, { sistema, numero, prorrateo }, perfil, real = null) {
  const mes = SISTEMAS.todo[1](c);
  const extra = SISTEMAS[sistema][1](c);
  const anual = mes * 12 + extra * numero;
  const { tipo, aCuenta } = real ?? retencion(anual, perfil);
  const ss = !anual ? 0 : real ? real.ss / 12 : recibo(anual, perfil).ss;
  const flexible = real ? real.flexible - real.fuera : (perfil.flexible ?? 0);
  const t = tipo / 100;
  const aparte = anual ? (flexible * (1 - t) + aCuenta + (perfil.plan ?? 0) + (perfil.sindicato ?? 0)) / 12 : 0;
  const prorrata = (extra * numero) / 12;
  const bruto = prorrateo ? mes + prorrata : mes;
  return { mes, extra, anual, tipo, ss, prorrata, bruto, neto: bruto * (1 - t) - ss - aparte, extraNeta: extra * (1 - t), netoAnual: (real?.escrito ?? anual) * (1 - t) - (ss + aparte) * 12 };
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

export const MOTIVOS = {
  improcedente: { nombre: "Despido improcedente", corto: "Improcedente", texto: "La empresa no tenía motivo legal o no siguió los pasos. Son 33 días por año, con un máximo de 24 meses de sueldo. Lo que se trabajó antes del 12 de febrero de 2012 cuenta a 45 días." },
  objetivo: { nombre: "Despido objetivo o ERE", corto: "Objetivo o ERE", dias: 20, tope: 12, preaviso: true, texto: "Por causas económicas, técnicas u organizativas. Son 20 días por año, con un máximo de 12 meses de sueldo. En un ERE se puede pactar más." },
  cambio: { nombre: "Me voy por un cambio grave de condiciones", corto: "Cambio de condiciones", dias: 20, tope: 9, texto: "Si te cambian el horario, el turno o el sueldo y sales perjudicado, puedes irte con 20 días por año y un máximo de 9 meses." },
  temporal: { nombre: "Acaba el contrato temporal", corto: "Fin de contrato temporal", dias: 12, tope: Infinity, preaviso: true, texto: "Son 12 días por año trabajado. No se cobra en contratos de sustitución ni de formación. El aviso solo es obligatorio si el contrato dura más de un año." },
  procedente: { nombre: "Despido disciplinario procedente", corto: "Disciplinario procedente", dias: 0, tope: 0, texto: "Si el despido por falta grave es correcto, no hay indemnización." },
  voluntaria: { nombre: "Me voy yo", corto: "Baja voluntaria", dias: 0, tope: 0, texto: "Si te vas por decisión propia no hay indemnización, pero el finiquito te lo deben siempre." },
};
const REFORMA = utc(2012, 1, 12);

export function mesesDeServicio(desde, hasta) {
  const a = new Date(desde);
  const b = new Date(hasta + DIA);
  const m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() + (b.getUTCDate() > a.getUTCDate() ? 1 : 0);
  return Math.max(0, m);
}

export function indemnizacion(anual, entrada, fecha, motivo) {
  const { dias: porAnio, tope } = MOTIVOS[motivo];
  const diario = anual / 365;
  const meses = mesesDeServicio(entrada, fecha);
  if (motivo !== "improcedente") {
    const dias = (porAnio * meses) / 12;
    const importe = Math.min(diario * dias, tope ? (anual / 12) * tope : 0);
    const topado = importe < diario * dias - 0.005;
    return { diario, meses, dias: diario ? importe / diario : 0, importe, topado, tope: `${tope} meses de sueldo`, tramos: [{ meses, dias, porAnio, cuando: "Todo el contrato" }] };
  }
  if (entrada >= REFORMA) {
    const dias = (33 * meses) / 12;
    const importe = Math.min(diario * dias, anual * 2);
    return { diario, meses, dias: diario ? importe / diario : 0, importe, topado: importe < diario * dias - 0.005, tope: "24 meses de sueldo", tramos: [{ meses, dias, porAnio: 33, cuando: "Todo el contrato" }] };
  }
  const corte = Math.min(fecha, REFORMA - DIA);
  const m1 = mesesDeServicio(entrada, corte);
  const m2 = fecha >= REFORMA ? mesesDeServicio(REFORMA, fecha) : 0;
  const d1 = (45 * m1) / 12;
  const d2 = (33 * m2) / 12;
  const congelada = d1 > 720;
  const limite = congelada ? Math.min(d1, 42 * (365 / 12)) : 720;
  const dias = Math.min(d1 + d2, limite);
  return {
    diario, meses, dias, importe: diario * dias, congelada, topado: dias < d1 + d2 - 0.005,
    tope: congelada ? (d1 > limite ? "42 meses de sueldo" : "lo que ya tenías en febrero de 2012") : "720 días de sueldo",
    tramos: [{ meses: m1, dias: d1, porAnio: 45, cuando: "Antes del 12 de febrero de 2012" }, { meses: m2, dias: d2, porAnio: 33, cuando: "Desde el 12 de febrero de 2012" }],
  };
}

export function finiquito(r, pagas, { fecha, entrada, disfrutadas, motivo, prorrateo, sinAviso = 0 }) {
  const d = new Date(fecha);
  const a = d.getUTCFullYear();
  const ultimo = new Date(utc(a, d.getUTCMonth() + 1, 0)).getUTCDate();
  const inicioMes = utc(a, d.getUTCMonth(), 1);
  const completo = entrada <= inicioMes && d.getUTCDate() === ultimo;
  const trabajados = completo ? 30 : Math.min(30, dias(Math.max(inicioMes, entrada), fecha));
  const salario = (r.bruto / 30) * trabajados;
  const inicio = Math.max(utc(a, 0, 1), entrada);
  const generadas = (dias(inicio, fecha) / dias(utc(a, 0, 1), utc(a, 11, 31))) * 30;
  const vacaciones = (disfrutadas == null ? 0 : generadas - disfrutadas) * (r.bruto / 30);
  const extras = prorrateo ? 0 : pagas.reduce((s, p) => s + p.parte * r.extra, 0);
  const detalle = indemnizacion(r.anual, entrada, fecha, motivo);
  const aviso = MOTIVOS[motivo].preaviso ? sinAviso * detalle.diario : 0;
  const sujeta = motivo === "temporal" ? detalle.importe : Math.max(0, detalle.importe - 180000) * (detalle.meses > 24 ? 0.7 : 1);
  const t = r.tipo / 100;
  const ss = r.bruto ? r.ss / r.bruto : 0;
  const neto = (salario + vacaciones) * (1 - t - ss) + (extras + aviso) * (1 - t) + detalle.importe - sujeta * t;
  return { trabajados, salario, generadas, vacaciones, extras, aviso, meses: detalle.meses, indemnizacion: detalle.importe, sujeta, detalle, total: salario + vacaciones + extras + aviso + detalle.importe, neto };
}

export function hora(r, { semana, recargo, horas }) {
  const anuales = (1826 * semana) / 40;
  const bruta = anuales ? r.anual / anuales : 0;
  const extra = bruta * (1 + recargo / 100);
  return { anuales, bruta, neta: anuales ? r.netoAnual / anuales : 0, extra, extraNeta: extra * (1 - 0.0635 - r.tipo / 100) * horas, extraBruta: extra * horas };
}

export function crearPagas({ $, numero, perfil, sueldo, aplicar }) {
  const PARTES = ["c-base", "c-antiguedad", "c-convenio", "c-puesto", "c-variable"];
  let ultimo = null;
  let mia = false;
  const n = (id) => Math.max(0, Math.min(1e6, numero($(id).value)));
  const lee = (id, falta) => {
    const [a, m, d] = $(id).value.split("-").map(Number);
    return a > 1949 && a < 2100 ? utc(a, m - 1, d) : falta;
  };
  const barras = (l, max) => l.map(([t, v, x, mia]) => `<div class="mas${mia ? " tuya" : ""}"><div>${t}</div><b>${v}</b><span><i style="width:${max ? Math.min(100, (x / max) * 100) : 0}%"></i></span></div>`).join("");
  const filas = (l) => l.map(([t, s, v, f]) => `<li${f ? ' class="suma"' : ""}><span>${t}${s ? `<small>${s}</small>` : ""}</span><b>${v}</b></li>`).join("");

  $("sistema").innerHTML = Object.entries(SISTEMAS).map(([k, [t]]) => `<option value="${k}"${k === "antiguedad" ? " selected" : ""}>${t}</option>`).join("");
  $("extras").addEventListener("input", (e) => {
    if ([...PARTES, "c-fijo", "sistema", "cuantas", "prorrateo"].includes(e.target.id)) mia = true;
  }, true);
  $("c-volver").addEventListener("click", () => {
    mia = false;
    $("cuantas").value = "2";
    $("usar-texto").textContent = "";
    $("c-volver").dispatchEvent(new Event("input", { bubbles: true }));
  });
  const rellenar = () => {
    const N = sueldo();
    const cada = numero($("cada-extra").value);
    const { pagas, proporcion = 1 } = N.perfil;
    PARTES.forEach((k) => ($(k).value = "0"));
    $("c-base").value = N2.format(N.bruto / (12 + 2 * (pagas > 12 ? proporcion : 1)) - (N.fuera ?? 0) / 12).replace(/,00$/, "");
    $("sistema").value = cada > 0 ? "fijo" : "todo";
    if (cada > 0) $("c-fijo").value = N2.format(cada).replace(/,00$/, "");
    $("prorrateo").value = pagas > 12 ? "no" : "si";
  };
  $("usar").addEventListener("click", () => {
    if (ultimo) aplicar(ultimo);
    $("usar-texto").textContent = "Hecho. Toda la página usa ya este sueldo y estas extras.";
  });

  function pintar() {
    if (!mia) rellenar();
    $("c-volver").hidden = !mia;
    $("c-nota").textContent = mia ? "Son los importes brutos que has escrito tú." : "Es tu sueldo de «Mis datos». Si tu nómina lo separa en salario base y pluses, cópialos aquí: la extra puede ser distinta.";
    const c = { base: n("c-base"), antiguedad: n("c-antiguedad"), convenio: n("c-convenio"), puesto: n("c-puesto"), variable: n("c-variable"), fijo: n("c-fijo") };
    const o = { sistema: $("sistema").value, numero: +$("cuantas").value, periodo: $("devengo").value, prorrateo: $("prorrateo").value === "si" };
    const p = perfil();
    const N = sueldo();
    const real = mia || !N.bruto ? null : N;
    const r = calcular(c, o, p, real);
    const resto = !mia && N.perfil.unidas ? N.escrito - r.anual : 0;
    ultimo = { anual: r.anual, prorrateo: o.prorrateo, proporcion: r.mes ? r.extra / r.mes : 1 };
    $("c-fijo-fila").hidden = o.sistema !== "fijo";
    $("usar").hidden = !mia || !r.mes || (o.numero !== 2 && !o.prorrateo);

    $("extras-titulo").textContent = !r.mes ? "Tus pagas extra" : o.prorrateo ? `Cada mes cobras ${e0(r.prorrata)} de pagas extra` : `Cada extra son ${e0(r.extra)} brutos y ${e0(r.extraNeta)} netos`;
    $("extras-texto").textContent = !r.mes
      ? "Escribe lo que pone tu nómina."
      : `Un mes normal suma ${e0(r.mes)} brutos. ${Math.abs(r.extra - r.mes) < 0.5 ? "Tu extra es igual que un mes completo" : r.extra < r.mes ? `Tu extra es el ${N0.format((r.extra / r.mes) * 100)} % de un mes, porque no entran todos los pluses` : "Tu extra es mayor que un mes normal"}. ${resto > 0 ? `${N.perfil.fija ? "" : "Suponemos dos extras de un mes completo. "}Los otros ${e0(resto)} brutos hasta tu sueldo del año ${N.perfil.fija ? "son" : "serían"} bonus y variables.` : `Al año son ${e0(r.anual)} brutos y ${e0(r.netoAnual)} netos.`}`;

    const L = Object.entries(SISTEMAS).filter(([k]) => k !== "fijo" || o.sistema === "fijo").map(([k, [t, f]]) => [t, f(c), k]);
    const max = Math.max(...L.map((x) => x[1]));
    const min = Math.min(...L.map((x) => x[1]));
    pon($("sistemas"), barras(L.map(([t, v, k]) => [t, e0(v), v, k === o.sistema]), max));
    $("sistemas-texto").textContent = r.mes && max - min < 0.5 ? "Separa tu sueldo en salario base y pluses para ver cuánto cambia la extra según el convenio." : r.mes ? `Con la misma nómina mensual, según el convenio puedes cobrar hasta ${e0((max - min) * o.numero)} brutos más o menos al año.` : "";

    const doce = calcular(c, { ...o, prorrateo: true }, p, real);
    const sueltas = calcular(c, { ...o, prorrateo: false }, p, real);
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

    const h = hora(resto > 0 ? { ...r, anual: N.bruto, netoAnual: N.neto, tipo: N.tipo } : r, { semana: Math.min(60, n("semana")), recargo: +$("recargo").value, horas: n("horas") });
    const conHoras = n("semana") > 0;
    $("hora-titulo").textContent = !conHoras ? "Escribe tus horas por semana y te digo lo que vale tu hora" : h.bruta ? `Tu hora vale ${e2(h.bruta)} brutos y ${e2(h.neta)} netos` : "Lo que vale tu hora";
    $("hora-texto").textContent = conHoras && h.bruta ? `Repartiendo todo lo que ganas al año, extras incluidas, entre unas ${N0.format(h.anuales)} horas de trabajo.` : "";
    $("extra-hora").innerHTML = !conHoras ? "" : filas([
      ["Precio de cada hora extra", "bruto", e2(h.extra)],
      ...(n("horas") > 0 ? [[`${N0.format(n("horas"))} horas extra al mes`, "bruto", e2(h.extraBruta)], ["Te llegan", "tras cotización e IRPF", e2(h.extraNeta), 1]] : []),
    ]);
  }

  return {
    pintar,
    mia: () => mia,
    recuperar: (v, c) => {
      const ejemplo = { "c-base": "1.500", "c-antiguedad": "60", "c-convenio": "120", "c-puesto": "100", "c-variable": "0" };
      mia = v ?? PARTES.some((k) => c[k] != null && c[k] !== ejemplo[k]);
    },
  };
}
