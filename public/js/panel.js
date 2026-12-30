import { pon } from "./animar.js";
import { nomina } from "./fiscal.js";
import { lineas } from "./graficas.js";
import { capitalMaximo, cuota } from "./hipoteca.js";
import { crearMeses } from "./meses.js";
import { declaracion } from "./renta.js";
import { posicion } from "./sociedad.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const e2 = (v) => `${v < -0.005 ? "−" : ""}${N2.format(Math.abs(v))}\u00a0€`;
const pc = (v) => `${v < -0.05 ? "−" : ""}${N1.format(Math.abs(v))}\u00a0%`;
const mas = (v, f) => `${v > 0 ? "+" : ""}${f(v)}`;
const media4 = (l) => l.slice(3).map((p, i) => [p[0], l.slice(i, i + 4).reduce((a, b) => a + b[1], 0) / 4]);
const cambio = (l, n) => l.slice(n).map((p, i) => [p[0], (p[1] / l[i][1] - 1) * 100]);
const trimestre = (t) => `${t.slice(-1)}.º trim. ${t.slice(0, 4)}`;

export function brutoParaNeto(neto, bruto, perfil) {
  let a = 0;
  let b = Math.max(bruto * 3, neto * 3, 1000);
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2;
    if (nomina(m, perfil).neto < neto) a = m;
    else b = m;
  }
  return b;
}

export function probar({ bruto, escrito, perfil, otros, gastos, sueldo = 0, gasto = 0, precios = 0 }) {
  const n = nomina(Math.max(0, bruto + (escrito * sueldo) / 100), perfil);
  const llega = n.neto / 12;
  const gastas = gastos * (1 + gasto / 100) * (1 + precios / 100);
  const antes = nomina(bruto, perfil).neto / 12;
  return { llega, gastas, queda: llega + otros - gastas, compra: antes ? (llega / antes / (1 + precios / 100) - 1) * 100 : 0 };
}

export function sueldosYPrecios(sueldo, indice) {
  const precio = (t) => {
    const fin = +t.slice(-1) * 3;
    const v = [2, 1, 0].map((x) => indice.find(([m]) => m === `${t.slice(0, 4)}-${String(fin - x).padStart(2, "0")}`)?.[1]);
    return v.some((x) => x == null) ? null : (v[0] + v[1] + v[2]) / 3;
  };
  const L = sueldo.map(([t, v]) => [t, v, precio(t)]).filter((x) => x[2]);
  const S = media4(L.map(([t, v]) => [t, v]));
  const P = media4(L.map(([t, , p]) => [t, p]));
  const i = Math.max(0, S.findIndex(([t]) => t >= "2019-T4"));
  const base = (l) => l.slice(i).map(([t, v]) => [t, (v / l[i][1]) * 100]);
  return S.length > i + 1 ? { sueldos: base(S), precios: base(P) } : null;
}

const PARTES = [
  ["Para ti", "Lo que llega al banco", "#e8731c"],
  ["IRPF", "Adelanto de tu declaración", "#3a8cc8"],
  ["Seguridad Social", "Pensión, paro, bajas y sanidad", "#1a9a5c"],
  ["Otros descuentos", "Flexible, plan y sindicato", "#7d5cc4"],
];
const CASOS = {
  "Nada cambia": [0, 0, 0],
  "Me suben lo que los precios": ["ipc", 0, "ipc"],
  "Cambio de trabajo por un 10\u00a0% más": [10, 0, 0],
  "Suben los precios y mi sueldo no": [0, 0, "ipc"],
  "Gasto un 10\u00a0% menos": [0, -10, 0],
};

export function crearPanel({ $, D, sueldo, gastos, otros, comunidad, nombres, tipoCasa, ahorrado, tiene, sinPoner, credito, renta, paro, simulado, recibo }) {
  let vista = "resumen";
  const dibujar = crearMeses($("pa-meses"), $("pa-mes"), $("pa-mes-detalle"));
  const mandos = Object.fromEntries([...$("pa-mandos").querySelectorAll("input")].map((x) => [x.dataset.mando, x]));
  const ipc = () => D.ipc?.partidas.general.anual.at(-1)[1] ?? 0;

  $("pa-casos").innerHTML = Object.keys(CASOS).map((t) => `<button type="button">${t}</button>`).join("");
  $("pa-casos").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const v = CASOS[b.textContent].map((x) => (x === "ipc" ? ipc() : x));
    ["sueldo", "gasto", "precios"].forEach((k, i) => (mandos[k].value = v[i]));
    pintarPrueba();
  });
  $("panel").addEventListener("input", (e) => {
    e.stopPropagation();
    if (e.target.name === "pa-vista") {
      vista = e.target.value;
      pintar();
    } else pintarPrueba();
  });
  $("panel").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ir]");
    if (!b) return;
    vista = b.dataset.ir;
    pintar();
    $("panel").scrollIntoView({ behavior: "instant" });
  });

  const total = () => Object.values(gastos()).reduce((a, b) => a + b, 0);

  function cuentas() {
    const N = sueldo();
    const g = gastos();
    const gasta = total();
    const entra = N.mes + otros();
    const S = D.salarios;
    const sexo = $("sexo").value || "todos";
    const lugar = (z) => {
      const q = S?.zonas[z]?.[sexo] ?? S?.zonas[z]?.todos;
      return q ? { cortes: q.cortes.map((v) => v * S.factor), puesto: Math.floor(posicion(N.bruto, q.cortes.map((v) => v * S.factor))) } : null;
    };
    return { N, g, gasta, entra, queda: entra - gasta, espana: lugar("Total Nacional"), aqui: tiene("lugar") ? lugar(comunidad()) : null, sabeGastos: tiene("gastos"), meses: gasta && ahorrado() != null ? ahorrado() / gasta : null, renta: tiene("lugar") && tiene("familia") ? renta() : null };
  }

  function decisiones(C) {
    const { N, g, gasta, entra, queda } = C;
    const P = N.perfil;
    const L = [];
    const suma = (q, dato, texto, a, enlace, estado = "") => L.push({ q, dato, texto, a, enlace, estado });
    const sube = brutoParaNeto(N.neto * (1 + ipc() / 100), N.bruto, P) - N.bruto;
    if (ipc() > 0) suma("¿Qué subida me mantiene al día?", `${e0(sube)} brutos`, `Es un ${pc((sube / N.escrito) * 100)}. Los precios suben un ${pc(ipc())} al año y, si ganas más, también pagas algo más de IRPF. De cada 1.000 € de subida te llegan ${e0(Math.max(0, N.sube))}.`, "aumento", "Prueba otras subidas");
    const cien = brutoParaNeto(N.neto + 1200, N.bruto, P) - N.bruto;
    suma("¿Desde qué sueldo me compensa cambiar?", `${e0(Math.round((N.escrito + cien) / 100) * 100)} brutos`, `Con ese sueldo te llegarían 100 € más al mes, repartiendo el año entre 12. Cuenta también el transporte, el horario y la antigüedad que dejas.`, "ofertas", "Compara dos trabajos");
    const r = C.renta;
    if (r && Math.abs(r.devuelve) >= 20) suma("¿Qué me espera en la declaración?", r.devuelve > 0 ? `Te devolverían ${e0(r.devuelve)}` : `Pagarías ${e0(-r.devuelve)}`, r.devuelve > 0 ? `Es la de ${r.anio}. ${r.compensa ? "Sale mejor en conjunto." : "Es dinero que ya has adelantado en la nómina."}` : `Es la de ${r.anio}. Puedes apartarlo ya, o pedir a tu empresa que te retenga algo más.`, "declaracion", "Mira la cuenta", r.devuelve > 0 ? "" : "mira");
    if (C.meses != null) {
      const falta = gasta * 3 - ahorrado();
      suma("¿Tengo colchón para un imprevisto?", `${N1.format(C.meses)} ${Math.abs(C.meses - 1) < 0.05 ? "mes" : "meses"} de gastos`, falta <= 0 ? "Pasas de los 3 meses que se suelen recomendar como mínimo." : `Para llegar a 3 meses te faltan ${e0(falta)}${queda > 1 ? `, unos ${N0.format(Math.ceil(falta / queda))} ${Math.ceil(falta / queda) === 1 ? "mes" : "meses"} guardando lo que te queda` : ""}.`, "ahorro", "Organiza tu ahorro", falta <= 0 ? "bien" : "mira");
    }
    if (["alquiler", "hipoteca"].includes(tipoCasa()) && entra > 0 && g.casa > 0) {
      const p = (g.casa / entra) * 100;
      suma("¿Pago mucho por mi casa?", `${pc(p)} de lo que entra`, p <= 35 ? "Está dentro del 30 al 35 % que se suele poner como tope." : `El tope habitual es el 35 %, que en tu caso son ${e0(entra * 0.35)} al mes.`, tipoCasa() === "alquiler" ? "subida-alquiler" : "hipoteca", tipoCasa() === "alquiler" ? "Cuánto puede subir" : "Mira tu hipoteca", p <= 35 ? "bien" : "mira");
    }
    const H = credito();
    if (H.tipo != null && N.mes > 0) suma("¿Qué hipoteca podría pagar?", `Hasta ${e0(Math.floor(capitalMaximo(N.mes * 0.35, H.tipo, H.anios) / 1000) * 1000)}`, `Serían ${e0(N.mes * 0.35)} al mes, el 35 % de tu neto, a ${H.anios} años y al ${N2.format(H.tipo)} %. Además hace falta la entrada y los gastos.`, "hipoteca", "Calcula una casa");
    const con = (plan) => declaracion(N.bruto, { ...P, plan }, comunidad())?.total;
    const ya = P.plan ?? 0;
    const baja = tiene("lugar") && tiene("familia") && ya < 9000 && con(ya) != null ? (con(ya) - con(ya + 1000)) / 10 : 0;
    if (baja > 1) suma("¿Cuánto bajaría mi IRPF con un plan de pensiones?", `${e0(baja)} por cada 100 €`, "Es lo que ahorras este año. Al cobrarlo pagarás IRPF, y el dinero queda guardado años. El límite es de 1.500 € al año si es tuyo, y más si es de empresa.", "plan-pensiones", "Mira si te encaja");
    if (N.bruto > 0 && tiene("familia")) suma("¿Cuánto cobraría de paro?", `${e0(paro(N))} al mes`, `Es bruto y para los primeros 6 meses.${gasta > 0 ? ` Tus gastos son de ${e0(gasta)} al mes.` : ""}`, "derechos", "Todo lo que te cubre");
    return L;
  }

  const tarjeta = (x) => `<li><p class="pa-pregunta">${x.q}${x.estado ? `<span class="pa-${x.estado}">${x.estado === "bien" ? "Bien" : "Para mirar"}</span>` : ""}</p><b>${x.dato}</b><p>${x.texto}</p><a href="#${x.a}">${x.enlace}</a></li>`;

  function pintarResumen(C, L) {
    const { N, queda, entra } = C;
    const quitan = N.irpf + N.ss;
    const r = C.renta;
    const F = [
      ["Un mes normal", e0(N.paga), N.perfil.pagas > 12 || N.variables ? `De media en 12 meses, ${e0(N.mes)}` : "Netos", "nomina"],
      !C.sabeGastos ? ["Te queda al mes", "Falta", "Pon tus gastos para saberlo", "lista-gastos"] : ["Te queda al mes", e0(queda), entra > 0 && queda >= 0 ? `El ${pc((queda / entra) * 100)}, tras gastar ${e0(C.gasta)}` : `Gastas ${e0(C.gasta)}`, "ahorro"],
      ["IRPF y Seguridad Social", pc((quitan / N.escrito) * 100), `${e0(quitan)} al año`, "estado"],
      C.espana && ["Tu sueldo en España", `${C.espana.puesto} de 100`, "Personas que ganan menos que tú", "compara"],
      C.meses == null ? ["Tus ahorros cubren", "Falta", `Pon ${C.sabeGastos ? "lo que tienes ahorrado" : "tus gastos y tus ahorros"}`, C.sabeGastos ? "paso-ahorro" : "lista-gastos"] : ["Tus ahorros cubren", `${N1.format(C.meses)} ${Math.abs(C.meses - 1) < 0.05 ? "mes" : "meses"}`, "De tus gastos de ahora", "ahorro"],
      r && Math.abs(r.devuelve) < 20 ? ["Tu declaración", "Casi a cero", `La de ${r.anio}`, "declaracion"] : r ? [r.devuelve >= 0 ? "Hacienda te devolvería" : "En la renta pagarías", e0(Math.abs(r.devuelve)), `Declaración de ${r.anio}`, "declaracion"] : ["De 1.000 € más te llegan", e0(N.sube), "Tras impuestos", "aumento"],
    ].filter(Boolean);
    pon($("pa-cifras"), F.map(([t, v, s, a]) => `<li><a href="#${a}"><span>${t}</span><b>${v}</b><small>${s}</small></a></li>`).join(""));
    const orden = { mira: 0, "": 1, bien: 2 };
    pon($("pa-claves"), [...L].sort((a, b) => orden[a.estado] - orden[b.estado]).slice(0, 3).map(tarjeta).join(""));
  }

  function pintarNomina(C) {
    const { N } = C;
    const m = recibo(N.bruto, N.perfil);
    const flexMes = N.fuera ? 0 : m.flexible;
    const flex = N.fuera ? 0 : N.flexible;
    const mes = [m.neto, m.irpf + m.aCuenta, m.ss, flexMes + m.plan + m.sindicato];
    const anio = [N.neto, N.irpf, N.ss, flex + N.plan + N.sindicato];
    const suma = anio.reduce((a, b) => a + b, 0) || 1;
    const filas = PARTES.map((p, i) => [...p, mes[i], anio[i], (anio[i] / suma) * 100]).filter((x) => x[4] > 0.5);
    pon($("pa-cien"), filas.map(([, , c, , , p]) => `<i style="flex-grow:${p};background:${c}"><b>${p >= 9 ? `${N0.format(p)}\u00a0€` : ""}</b></i>`).join(""));
    $("pa-cien").setAttribute("aria-label", filas.map(([t, , , , , p]) => `${t}: ${N1.format(p)} €`).join(", "));
    $("pa-tabla").innerHTML = `<table><thead><tr><th scope="col">Concepto</th><th scope="col">Un mes</th><th scope="col">El año</th></tr></thead><tbody>${filas.map(([t, s, c, a, b]) => `<tr><th scope="row"><i style="background:${c}"></i>${t}<small>${s}</small></th><td>${e0(a)}</td><td>${e0(b)}</td></tr>`).join("")}<tr class="pa-suma"><th scope="row">Tu sueldo bruto</th><td>${e0(mes.reduce((a, b) => a + b, 0))}</td><td>${e0(suma)}</td></tr><tr><th scope="row">Lo que paga aparte tu empresa<small>Su Seguridad Social</small></th><td>${e0(N.empresa / 12)}</td><td>${e0(N.empresa)}</td></tr></tbody></table>`;
    const S = simulado();
    const extra = N.fija || (N.perfil.unidas ? N.extra / 2 : N.extra);
    if (S) dibujar(S.meses, S.rotulo);
    else dibujar(Array.from({ length: 12 }, (_, i) => ({ base: Math.max(0, m.neto), extra: i === 5 || i === 11 ? extra : 0, media: N.fija ? N.variables / 12 : 0 })), extra ? [5, "Junio y diciembre"] : [0, "Cada mes"]);
    $("pa-meses").setAttribute("aria-label", S ? S.frase : `Cada mes te llegan ${e0(m.neto)}${extra ? `, y en junio y diciembre ${e0(m.neto + extra)}` : ""}.`);

    const puestos = [["Toda España", C.espana], [nombres[comunidad()], C.aqui]].filter((x) => x[1]);
    $("pa-puesto").hidden = !puestos.length;
    const max = Math.max(N.bruto, ...puestos.map((x) => x[1].cortes[4])) * 1.04;
    const x = (v) => (v / max) * 100;
    pon($("pa-puestos"), puestos.map(([t, q]) => `<div class="pa-puesto"><div>${t}<b>Ganas más que ${q.puesto} de cada 100</b></div><span role="img" aria-label="La mitad gana entre ${e0(q.cortes[1])} y ${e0(q.cortes[3])}. Tú, ${e0(N.bruto)}."><i style="left:${x(q.cortes[1])}%;width:${x(q.cortes[3]) - x(q.cortes[1])}%"></i><u style="left:${x(q.cortes[2])}%"></u><em style="left:${x(N.bruto)}%"></em></span><small>El sueldo del medio es ${e0(q.cortes[2])}. La mitad gana entre ${e0(q.cortes[1])} y ${e0(q.cortes[3])}.</small></div>`).join(""));
  }

  function pintarEspana(C) {
    const { N, gasta } = C;
    const E = D.europa;
    const H = credito();
    const pagado = D.pais ? cambio(media4(D.pais.sueldo), 4) : null;
    const hace = (l, n) => l.at(-1 - n)?.[1];
    const L = [];
    const fila = (t, serie, n, texto, a, ue, buena = 0) => {
      if (!serie || serie.length <= n) return;
      const v = serie.at(-1)[1];
      const d = v - hace(serie, n);
      L.push({ t, v, d, serie: serie.slice(-40), texto, a, ue: ue?.at(-1)[1], buena });
    };
    const gen = D.ipc?.partidas.general.anual;
    if (gen) fila("Subida de los precios", gen, 12, gasta > 0 ? `Comprar lo mismo que hace un año te cuesta unos ${e0(gasta - gasta / (1 + gen.at(-1)[1] / 100))} más al mes.` : "Pon tus gastos y te digo cuánto te cuesta a ti.", "gastos", E?.precios.ue, -1);
    if (pagado && gen) {
      const v = pagado.at(-1)[1];
      const g = v - gen.at(-1)[1];
      fila("Subida de los sueldos", pagado, 4, `Si el tuyo sube menos, te quedas por detrás de la media. ${Math.abs(g) < 0.1 ? "Van a la par que los precios." : g > 0 ? "Van por delante de los precios." : "Van por detrás de los precios."}`, "aumento", null, 1);
    }
    if (E) fila("Paro", E.paro.es, 12, tiene("lugar") && D.vida?.zonas[comunidad()] ? `En ${nombres[comunidad()]} es del ${pc(D.vida.zonas[comunidad()].paro.total ?? 0)}. Con menos paro es más fácil negociar o cambiar de empresa.` : "Con menos paro es más fácil negociar o cambiar de empresa.", "vida", E.paro.ue, -1);
    const eu = D.euribor?.mensual;
    if (eu) {
      const c = (i) => cuota(150000, i + 0.6, 300);
      const d = c(eu.at(-1)[1]) - c(hace(eu, 12));
      fila("Euríbor", eu, 12, `En una hipoteca variable de 150.000\u00a0€ a 25 años, la cuota sería de ${e0(c(eu.at(-1)[1]))}: ${e0(Math.abs(d))} ${d >= 0 ? "más" : "menos"} que hace un año.`, "hipoteca", null, -1);
    }
    if (D.vivienda) {
      const m = H.tipo != null ? capitalMaximo(N.mes * 0.35, H.tipo, H.anios) : 0;
      const aqui = tiene("lugar") ? D.vivienda.comunidades[comunidad()] : null;
      fila("Subida de la vivienda", D.vivienda.nacional, 4, `${aqui != null ? `En ${nombres[comunidad()]}, un ${pc(aqui)}. ` : ""}${m ? `Una casa de 200.000\u00a0€ costaría ${e0(2000 * D.vivienda.nacional.at(-1)[1])} más en un año si sigue así.` : ""}`, "comprar", E?.vivienda.ue, -1);
    }
    if (E) fila("Crecimiento de la economía", E.pib.es, 4, "Si crece, las empresas suelen contratar más.", "pais", E.pib.ue, 1);
    const flecha = (x) => (Math.abs(x.d) < 0.05 ? "Igual que hace un año" : `${x.d > 0 ? "▲" : "▼"} ${N1.format(Math.abs(x.d))} puntos en un año`);
    const mini = (l) => {
      const v = l.map((p) => p[1]);
      const a = Math.min(...v);
      const b = Math.max(...v);
      const y = (q) => (30 - ((q - a) / (b - a || 1)) * 26).toFixed(1);
      return `<svg viewBox="0 0 100 34" preserveAspectRatio="none" aria-hidden="true"><path d="${v.map((q, i) => `${i ? "L" : "M"}${((i / (v.length - 1)) * 98 + 1).toFixed(1)} ${y(q)}`).join("")}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
    };
    pon($("pa-indicadores"), L.map((x) => `<li><div class="pa-ind"><h3>${x.t}</h3>${mini(x.serie)}<b>${x.t === "Euríbor" ? `${N2.format(x.v)}\u00a0%` : pc(x.v)}</b></div><p class="pa-cambio">${flecha(x)}${x.ue != null ? `. Unión Europea: ${pc(x.ue)}` : ""}</p><p>${x.texto}</p><a href="#${x.a}">Ver más</a></li>`).join(""));

    const R = D.pais && D.ipc ? sueldosYPrecios(D.pais.sueldo, D.ipc.partidas.general.indice) : null;
    $("pa-carrera-caja").hidden = !R;
    if (!R) return;
    const s = R.sueldos.at(-1)[1] - 100;
    const p = R.precios.at(-1)[1] - 100;
    $("pa-carrera-titulo").textContent = `Desde ${R.sueldos[0][0].slice(0, 4)}, los sueldos han subido un ${pc(s)} y los precios, un ${pc(p)}`;
    $("pa-carrera").setAttribute("aria-label", $("pa-carrera-titulo").textContent);
    $("pa-carrera-texto").textContent = `Con el sueldo medio se puede comprar un ${pc(Math.abs(((100 + s) / (100 + p) - 1) * 100))} ${s >= p ? "más" : "menos"} que entonces.`;
    lineas($("pa-carrera"), { puntos: R.sueldos, otra: R.precios, nombreOtra: "Precios", formato: (v) => mas(v - 100, pc), color: "#c65a0c", etiqueta: (t) => trimestre(t) });
  }

  function pintarPrueba() {
    const N = sueldo();
    if (!(N.bruto > 0)) return;
    const v = Object.fromEntries(Object.entries(mandos).map(([k, x]) => [k, +x.value]));
    for (const [k, x] of Object.entries(mandos)) {
      x.previousElementSibling.querySelector("b").textContent = v[k] ? mas(v[k], pc) : "Igual";
      x.setAttribute("aria-valuetext", v[k] ? mas(v[k], pc) : "Igual");
    }
    for (const b of $("pa-casos").children) {
      b.hidden = (!D.ipc && CASOS[b.textContent].includes("ipc")) || (!(total() > 0) && CASOS[b.textContent][1] !== 0);
      const c = CASOS[b.textContent].map((x) => (x === "ipc" ? ipc() : x));
      b.setAttribute("aria-pressed", ["sueldo", "gasto", "precios"].every((k, i) => Math.abs(v[k] - c[i]) < 0.05));
    }
    const base = { bruto: N.bruto, escrito: N.escrito, perfil: N.perfil, otros: otros(), gastos: total() };
    const A = probar(base);
    const B = probar({ ...base, ...v });
    const fila = (t, a, b, f = e0) => `<li><span>${t}<small>Ahora, ${f(a)}</small></span><b>${f(b)}<small>${Math.abs(b - a) < 0.5 ? "Igual" : mas(b - a, f)}</small></b></li>`;
    const con = base.gastos > 0;
    mandos.gasto.closest("label").hidden = !con;
    pon($("pa-efecto"), fila("Te llega al mes, de media", A.llega, B.llega) + (con ? fila("Gastas al mes", A.gastas, B.gastas) + fila("Te queda al mes", A.queda, B.queda) : ""));
    const d = (B.queda - A.queda) * 12;
    $("pa-conclusion").textContent = Math.abs(d) < 6 && Math.abs(B.compra) < 0.05 ? "Mueve los mandos o toca un caso para ver qué cambia." : `Al año te ${con ? "quedarían" : "llegarían"} ${e0(Math.abs(d))} ${d >= 0 ? "más" : "menos"}. Con tu sueldo podrías comprar ${Math.abs(B.compra) < 0.05 ? "lo mismo que ahora" : `un ${pc(Math.abs(B.compra))} ${B.compra > 0 ? "más" : "menos"} que ahora`}.`;
  }

  function pintar() {
    for (const x of $("pa-vistas").querySelectorAll("input")) x.checked = x.value === vista;
    for (const x of $("panel").querySelectorAll("[data-panel]")) x.hidden = x.dataset.panel !== vista;
    const C = cuentas();
    const hay = C.N.bruto > 0;
    $("pa-todo").hidden = !hay;
    $("panel-titulo").textContent = !hay ? "Tu panel" : !C.sabeGastos ? `Te llegan ${e0(C.entra)} al mes` : C.queda >= 0 ? `Te llegan ${e0(C.entra)} al mes y te quedan ${e0(C.queda)}` : `Entran ${e0(C.entra)} al mes y gastas ${e0(C.gasta)}`;
    $("panel-texto").textContent = hay ? `Es la media de los 12 meses, con las pagas extra${otros() ? " y lo demás que entra en casa" : ""} dentro.` : "Pon tu sueldo en «Mis datos» para verlo.";
    const n = sinPoner().length;
    const faltan = [["lugar", "tu comunidad y tu edad", "paso-lugar"], ["familia", "tu familia", "paso-familia"]].filter(([k]) => !tiene(k)).map(([, t, a]) => `<a href="#${a}">${t}</a>`);
    if (!C.sabeGastos) faltan.push('<a href="#lista-gastos">tus gastos</a>');
    else if (n) faltan.push(`<a href="#lista-gastos">${n === 1 ? "1 gasto" : `${n} gastos`}</a>`);
    if (ahorrado() == null) faltan.push('<a href="#paso-ahorro">tus ahorros</a>');
    $("pa-aviso").hidden = !faltan.length || !hay;
    pon($("pa-aviso"), `Solo cuenta lo que has puesto tú. Falta: ${faltan.join(", ")}.`);
    if (!hay) return;
    const L = decisiones(C);
    if (vista === "resumen") pintarResumen(C, L);
    if (vista === "nomina") pintarNomina(C);
    if (vista === "espana") pintarEspana(C);
    if (vista === "decidir") {
      pintarPrueba();
      const abiertas = new Set([...$("pa-decisiones").querySelectorAll("details[open]")].map((x) => x.dataset.q));
      pon($("pa-decisiones"), L.map((x) => `<details data-q="${x.q}"${abiertas.has(x.q) ? " open" : ""}><summary><span>${x.q}</span><b>${x.dato}</b></summary><p>${x.texto}</p><a href="#${x.a}">${x.enlace}</a></details>`).join(""));
    }
  }
  return { pintar };
}
