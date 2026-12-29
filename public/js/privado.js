import { escala, pasos } from "./fiscal.js";
import { AHORRO, autonomica, declaracion } from "./renta.js";
import { pon, tocar } from "./animar.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const pc = (v, f = N1) => `${v < 0 && f.format(Math.abs(v)) !== "0" ? "−" : ""}${f.format(Math.abs(v))}\u00a0%`;
const anios = (n) => `${n} ${n === 1 ? "año" : "años"}`;

export const TOPES = { individual: 1500, empresa: 8500, parte: 0.3, sueldoAlto: 60000 };
export const COMISION_MAXIMA = 1.7;
const GENERAL = "Castilla - La Mancha";
const COBROS = [1, 5, 10, 15, 20, 25];

export function maximo(bruto, perfil, empresa = 0) {
  const p = pasos(bruto, perfil);
  const pone = Math.min(TOPES.empresa, empresa);
  const treinta = TOPES.parte * (Math.max(0, p.rnt - p.gastos) + pone);
  const junto = bruto > TOPES.sueldoAlto || pone > 1500 ? pone : pone <= 500 ? pone * 2.5 : 1250 + (pone - 500) * 0.25;
  const legal = TOPES.individual + Math.min(junto, TOPES.empresa - pone);
  const total = Math.floor(Math.max(0, Math.min(legal, treinta - pone)));
  return { total, legal, porSueldo: total < Math.floor(legal) };
}

function tir(flujos) {
  const valor = (r) => flujos.reduce((a, v, t) => a + v / (1 + r) ** t, 0);
  let a = -0.5;
  let b = 1;
  if (!(valor(a) > 0 && valor(b) < 0)) return null;
  for (let i = 0; i < 70; i++) {
    const m = (a + b) / 2;
    if (valor(m) > 0) a = m;
    else b = m;
  }
  return a * 100;
}

const sumar = (l) => l.reduce((a, b) => a + b, 0);

export function simularPlan({ faltan, cobro, aporta, empresa = 0, saldo = 0, rentabilidad, comision, comisionFondo, precios, trabajando, jubilado, congelados = false }) {
  const P = (t) => (1 + precios / 100) ** t;
  const crece = (c) => (1 + rentabilidad / 100) * (1 - c / 100) - 1;
  const r = crece(comision);
  let plan = 0;
  let viejo = saldo;
  let puesto = 0;
  const bolsillo = [];
  const lista = [{ t: 0, valor: saldo, puesto: saldo }];
  for (let t = 0; t < faltan; t++) {
    const ahorra = (trabajando(t, 0) - trabajando(t, aporta / P(t))) * P(t);
    bolsillo.push(aporta - ahorra);
    plan = (plan + aporta + empresa) * (1 + r);
    viejo *= 1 + r;
    puesto += aporta;
    lista.push({ t: t + 1, valor: plan + viejo, puesto: saldo + puesto + empresa * (t + 1) });
  }
  const paga = (capital, tasa) => {
    const real = (1 + tasa) / (1 + precios / 100);
    return capital / P(faltan) / sumar(Array.from({ length: cobro }, (_, k) => real ** -k));
  };
  const nueva = paga(plan, r);
  const vieja = paga(viejo, r);
  const nada = Array.from({ length: cobro }, (_, k) => jubilado(k, 0));
  const irpfViejo = nada.map((v, k) => jubilado(k, vieja) - v);
  const irpfTodo = nada.map((v, k) => jubilado(k, vieja + nueva) - v);
  const netoPlan = irpfTodo.map((v, k) => nueva - (v - irpfViejo[k]));

  const fondoCon = (c) => {
    const f = crece(c);
    let vale = 0;
    for (const v of bolsillo) vale = (vale + v) * (1 + f);
    const final = vale;
    let coste = sumar(bolsillo);
    const cobra = paga(vale, f);
    let impuesto = 0;
    const neto = Array.from({ length: cobro }, (_, k) => {
      const saca = Math.min(vale, cobra * P(faltan + k));
      const parte = vale > 0 ? saca / vale : 0;
      const gana = Math.max(0, saca - coste * parte);
      coste -= coste * parte;
      vale = (vale - saca) * (1 + f);
      const q = P(faltan + k);
      const i = congelados ? escala(gana, AHORRO) / q : escala(gana / q, AHORRO);
      impuesto += i;
      return saca / q - i;
    });
    return { final, neto, total: sumar(neto), impuesto };
  };
  const fondo = fondoCon(comisionFondo);
  const total = sumar(netoPlan);
  const quieto = sumar(Array.from({ length: cobro }, (_, k) => sumar(bolsillo) / cobro / P(faltan + k)));
  let empate = null;
  if (aporta > 0 && fondoCon(0).total > total) {
    let a = 0;
    let b = 20;
    for (let i = 0; i < 40; i++) {
      const m = (a + b) / 2;
      if (fondoCon(m).total > total) a = m;
      else b = m;
    }
    empate = a;
  }
  const flujos = (neto) => [...bolsillo.map((v, t) => -v / P(t)), ...neto];
  const bruto = (nueva + vieja) * cobro;
  const irpf = sumar(irpfTodo);
  return {
    lista,
    final: plan + viejo,
    hoy: (plan + viejo) / P(faltan),
    puesto,
    empresa: empresa * faltan,
    saldo,
    bolsillo,
    devuelve: sumar(bolsillo.map((v) => aporta - v)),
    primero: aporta - (bolsillo[0] ?? 0),
    bruto,
    irpf,
    neto: bruto - irpf,
    nuevo: total,
    parteIrpf: nueva > 0 ? (1 - total / (nueva * cobro)) * 100 : 0,
    fondo,
    quieto,
    empate,
    rinde: tir(flujos(netoPlan)),
    rindeFondo: tir(flujos(fondo.neto)),
  };
}

export function crearPrivado({ $, numero, sueldo, comunidad, supuestos, pension }) {
  let mio = false;
  const n = (id, max) => Math.max(0, Math.min(max, numero($(id).value)));
  $("pp-cobro").innerHTML = COBROS.map((v) => `<option value="${v}"${v === 15 ? " selected" : ""}>${v === 1 ? "Todo de golpe" : `Poco a poco, en ${v} años`}</option>`).join("");
  $("pp-aporta").addEventListener("input", () => (mio = $("pp-aporta").value.trim() !== ""));

  function pintar() {
    const N = sueldo();
    const listo = N.bruto > 0;
    const E = listo ? pension() : null;
    const faltan = E ? Math.round(E.J.m / 12) : 0;
    $("pp-datos").hidden = !listo || faltan < 1;
    $("pp-campos").hidden = !listo || faltan < 1;
    if (!listo || faltan < 1) {
      $("pp-titulo").textContent = "Un plan de pensiones privado";
      $("pp-texto").textContent = listo ? "Con tus datos ya estás en edad de jubilarte, así que no queda tiempo para simularlo." : "Pon tu sueldo en «Mis datos» para calcularlo.";
      return;
    }
    const s = supuestos();
    const c = comunidad();
    const foral = !autonomica(c);
    const zona = foral ? GENERAL : c;
    const empresa = n("pp-empresa", TOPES.empresa);
    const M = maximo(N.bruto, N.perfil, empresa);
    if (!mio && document.activeElement !== $("pp-aporta")) $("pp-aporta").value = N0.format(M.total);
    const quiere = n("pp-aporta", 1e6);
    const aporta = Math.min(quiere, M.total);
    const cobro = +$("pp-cobro").value;
    const este = new Date().getFullYear();
    const cuota = (real, perfil, menos, t, congelados) => {
      const q = congelados ? (1 + s.precios / 100) ** t : 1;
      return Math.max(0, declaracion(real * q, perfil, zona, menos * q).total) / q;
    };
    const cuenta = (cambios = {}) => {
      const congelados = cambios.congelados ?? s.congelados;
      return simularPlan({
        faltan,
        cobro,
        aporta,
        empresa,
        saldo: n("pp-saldo", 1e7),
        rentabilidad: n("pp-rentabilidad", 15),
        comision: n("pp-comision", 5),
        comisionFondo: n("pp-comision-fondo", 5),
        precios: s.precios,
        trabajando: (t, menos) => cuota(E.sueldoEn(t), { ...N.perfil, edad: N.perfil.edad + t }, menos, t, congelados),
        jubilado: (k, extra) => cuota((E.J.derecho ? E.J.anual : 0) + extra, { ...N.perfil, edad: Math.floor(E.J.retiro) + k, pension: true }, 0, faltan + k, congelados),
        ...cambios,
        congelados,
      });
    };
    const R = cuenta();
    const hay = R.final > 0.5;
    const anioFin = este + faltan;

    $("pp-titulo").textContent = hay ? `Con un plan de pensiones tendrías ${e0(R.final)}` : "Un plan de pensiones privado";
    $("pp-texto").textContent = hay
      ? `Sería en ${anioFin}, al jubilarte, ${aporta ? `metiendo ${e0(aporta)} al año durante ${anios(faltan)}` : "solo con lo que ya tienes"}. Con los precios de hoy equivale a ${e0(R.hoy)}. Después del IRPF te quedarían ${e0(R.neto)}${cobro > 1 ? `, unos ${e0(R.neto / cobro / 12)} al mes durante ${anios(cobro)}` : ""}.`
      : "Escribe cuánto meterías al año para ver el cálculo.";
    for (const id of ["pp-grafica", "pp-leyenda", "pp-recibes", "pp-cobrando"]) $(id).toggleAttribute("hidden", !hay);
    const avisos = [];
    if (quiere > M.total) avisos.push(`Has puesto más de lo que permite la ley con beneficio fiscal. El cálculo usa ${e0(M.total)} al año.`);
    if (foral) avisos.push("Navarra y el País Vasco tienen sus propias reglas y límites. Aquí ves el cálculo del resto de España.");
    if (aporta && R.primero < 1) avisos.push("Con tu sueldo casi no pagas IRPF, así que meter dinero no te ahorra impuestos ahora, pero al cobrarlo sí contaría como ingreso.");
    $("pp-avisos").innerHTML = avisos.map((a) => `<li>${a}</li>`).join("");

    $("pp-maximo-titulo").textContent = `Puedes meter hasta ${e0(M.total)} al año`;
    $("pp-maximo-texto").textContent = `${M.porSueldo ? "Es el 30 % de lo que ganas, que en tu caso es menos que el máximo general." : empresa ? `Son ${e0(TOPES.individual)} de tu plan individual y ${e0(M.legal - TOPES.individual)} en el de tu empresa, según lo que ella pone.` : `Es el máximo de un plan individual, siempre que no pase del 30 % de lo que ganas.`} Cuenta lo que ingreses hasta el 31 de diciembre de cada año.`;
    const filas = (l) => l.map(([t, x, v, f]) => `<li${f ? ' class="suma"' : ""}><span>${t}${x ? `<small>${x}</small>` : ""}</span><b>${v}</b></li>`).join("");
    $("pp-ahora").innerHTML = filas([
      ["Metes este año", "", e0(aporta)],
      ["Pagas menos de IRPF", aporta ? `El ${pc((R.primero / aporta) * 100, N0)} de lo que metes` : "", e0(R.primero)],
      ["Te cuesta de verdad", "", e0(aporta - R.primero), 1],
    ]);

    const gana = R.final - R.puesto - R.empresa - R.saldo;
    const luego = R.bruto - R.hoy;
    $("pp-pasos").innerHTML = filas([
      ...(R.saldo ? [["Ya tenías", "", e0(R.saldo)]] : []),
      [`Metes en ${anios(faltan)}`, "", e0(R.puesto)],
      ...(R.empresa ? [["Pone tu empresa", "", e0(R.empresa)]] : []),
      [gana < 0 ? "Pierde" : "Gana", "Con las comisiones ya restadas", e0(gana)],
      [`Tendrías en ${anioFin}`, "", e0(R.final), 1],
      ["Con los precios de hoy", `Suponiendo que suben un ${pc(s.precios)} al año`, e0(R.hoy)],
      ...(Math.abs(luego) >= 1 ? [[luego > 0 ? "Sigue ganando mientras lo cobras" : "Pierde valor mientras lo cobras", `En ${anios(cobro)}`, e0(luego)]] : []),
      ["IRPF al cobrarlo", R.bruto ? `El ${pc((R.irpf / R.bruto) * 100)}, sumado a tu pensión` : "", e0(-R.irpf)],
      ["Te queda limpio", "En euros de hoy", e0(R.neto), 1],
    ]);

    const formas = COBROS.map((v) => [v, cuenta({ cobro: v })]).map(([v, q]) => [v, q.bruto ? (q.irpf / q.bruto) * 100 : 0, q.irpf]);
    const peor = Math.max(...formas.map((x) => x[1]), 1);
    pon($("pp-formas"), formas.map(([v, p, i]) => `<div class="mas${v === cobro ? " tuya" : ""}"><div>${v === 1 ? "Todo de golpe" : `En ${v} años`}<small>${e0(i)} de IRPF</small></div><b>${pc(p)}</b><span><i style="width:${(p / peor) * 100}%"></i></span></div>`).join(""));

    $("pp-veredicto").hidden = !aporta;
    if (aporta) {
      const F = R.fondo.total;
      const dif = R.nuevo - F;
      const igual = Math.abs(dif) < Math.max(1, F * 0.02);
      const real = R.rinde ?? 0;
      $("pp-rentable-titulo").textContent = igual ? "Quedaría casi igual que un fondo de inversión" : dif > 0 ? `El plan te dejaría ${e0(dif)} más que un fondo de inversión` : `Un fondo de inversión te dejaría ${e0(-dif)} más`;
      $("pp-rentable-texto").textContent = `Los dos salen con el mismo dinero de tu bolsillo, que es lo que metes menos lo que te ahorras de IRPF. ${R.rinde == null ? "" : real > 0.05 ? `Con el plan, tu dinero crecería un ${pc(real)} al año por encima de los precios, ya pagados los impuestos y las comisiones.` : real < -0.05 ? `Con el plan, tu dinero perdería un ${pc(-real)} de valor al año, porque lo que gana no llega a cubrir la subida de los precios, los impuestos y las comisiones.` : "Con el plan, tu dinero solo mantendría su valor."}${empresa ? " Buena parte de la ventaja viene del dinero que pone tu empresa." : ""}`;
      const barras = [["Plan de pensiones", R.nuevo, R.rinde, 1], ["Fondo de inversión", F, R.rindeFondo], ["Sin invertir", R.quieto, null]];
      const max = Math.max(...barras.map((x) => x[1]), 1);
      pon($("pp-barras"), barras.map(([t, v, i, f]) => `<div class="mas${f ? " tuya" : ""}"><div>${t}<small>${i == null ? (t === "Sin invertir" ? "Los precios le quitan valor" : "") : `${pc(i)} al año, descontados los precios`}</small></div><b>${e0(v)}</b><span><i style="width:${Math.max(0, (v / max) * 100)}%"></i></span></div>`).join(""));
      const tipoFin = R.parteIrpf;
      const tipoHoy = (R.devuelve / R.puesto) * 100;
      const claves = [
        `<b>Ahorras el ${pc(tipoHoy, N0)} y pagarías el ${pc(tipoFin, N0)}.</b> ${tipoFin < tipoHoy - 1 ? "El plan te viene mejor cuando el IRPF que ahorras al meterlo es mayor que el que pagas al cobrarlo, como aquí." : tipoFin > tipoHoy + 1 ? `Pagarías más IRPF al cobrarlo del que te ahorras ahora, y eso le resta atractivo.${tipoFin > 33 && E.J.anual < 20000 ? " Con una pensión baja, este dinero además te quita parte de la rebaja que tienen los ingresos bajos." : ""}` : "Son casi iguales, así que la ventaja del plan está en que lo que gana el plan tributa menos."}`,
        `<b>${R.empate == null ? "Ganaría incluso a un fondo sin comisiones." : `Las comisiones deciden.`}</b> ${R.empate == null ? "Es lo que sale con estos supuestos." : `Un fondo que cobre menos del ${pc(R.empate, N2)} al año dejaría más dinero que este plan.`}`,
        "<b>El dinero queda bloqueado.</b> Un fondo se puede vender cuando quieras. El plan, solo en los casos de abajo.",
      ];
      $("pp-claves").innerHTML = claves.map((t) => `<li>${t}</li>`).join("");
      const casos = [
        ["Con tus datos", {}],
        ["Comisión del plan: 0,5\u00a0%", { comision: 0.5 }],
        ["Comisión del plan: 1,7\u00a0%, la máxima", { comision: COMISION_MAXIMA }],
        ["La inversión gana un 2\u00a0%", { rentabilidad: 2 }],
        ["La inversión gana un 7\u00a0%", { rentabilidad: 7 }],
        s.congelados ? ["Tramos del IRPF que suben con los precios", { congelados: false }] : ["Tramos del IRPF sin subir", { congelados: true }],
      ];
      $("pp-tabla").innerHTML = `<table><thead><tr><th scope="col">Qué pasaría</th><th scope="col">Plan</th><th scope="col">Fondo</th><th scope="col">Diferencia</th></tr></thead><tbody>${casos.map(([t, x], i) => { const q = i ? cuenta(x) : R; const d = q.nuevo - q.fondo.total; return `<tr${i ? "" : ' class="tuya"'}><th scope="row">${t}</th><td>${e0(q.nuevo)}</td><td>${e0(q.fondo.total)}</td><td>${d > 0.5 ? "+" : ""}${e0(d)}</td></tr>`; }).join("")}</tbody></table>`;
    }
    grafica(R, este, s.precios);
  }

  function grafica(R, este, precios) {
    const svg = $("pp-grafica");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const L = R.lista;
    const fin = L.length - 1;
    const max = Math.max(...L.map((q) => Math.max(q.valor, q.puesto)), 100) * 1.04;
    const X = (t) => 5 + (t / fin) * (W - 10);
    const Y = (v) => H - 28 - (v / max) * (H - 78);
    const linea = (k) => L.map((q, i) => `${i ? "L" : "M"}${X(q.t).toFixed(1)} ${Y(q[k]).toFixed(1)}`).join("");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    pon(svg, `<path d="${linea("valor")}L${X(fin)} ${Y(0)}L${X(0)} ${Y(0)}z" fill="#f47b20" opacity=".2"/><path d="${linea("puesto")}L${X(fin)} ${Y(0)}L${X(0)} ${Y(0)}z" fill="#17765a" opacity=".3"/><path d="${linea("puesto")}" fill="none" stroke="#17765a" stroke-width="2.5"/><path d="${linea("valor")}" fill="none" stroke="#f47b20" stroke-width="3.5" stroke-linejoin="round"/><path d="M5 ${Y(0)}H${W - 5}" stroke="#cfdad8" stroke-width="1.5"/><text x="5" y="${H - 7}">${este}</text><text x="${W - 5}" y="${H - 7}" text-anchor="end">${este + fin}</text><g></g>`);
    const g = svg.querySelector("g");
    const marca = (t) => {
      const q = L[t];
      const x = X(t);
      const lado = x > W * 0.6 ? "end" : x < W * 0.4 ? "start" : "middle";
      g.innerHTML = `<path d="M${x} 42V${H - 28}" stroke="#13262d" stroke-width="1.5"/><circle cx="${x}" cy="${Y(q.valor)}" r="6" fill="#f47b20" stroke="#fff" stroke-width="3"/><text class="dato" x="${x}" y="15" text-anchor="${lado}">${este + t}: ${e0(q.valor)}</text><text x="${x}" y="34" text-anchor="${lado}">Con los precios de hoy, ${e0(q.valor / (1 + precios / 100) ** t)}</text>`;
    };
    marca(fin);
    tocar(svg, (x) => marca(Math.max(0, Math.min(fin, Math.round(((x - 5) / (W - 10)) * fin)))), () => marca(fin));
    svg.setAttribute("aria-label", `Lo que habría en el plan cada año. En ${este + fin}, ${e0(R.final)}.`);
  }

  return { pintar, recuperar: (c) => (mio = !!c["pp-aporta"] && c["pp-aporta"] !== "") };
}
