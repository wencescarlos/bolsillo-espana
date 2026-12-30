import { nomina, retencion } from "./fiscal.js";
import { cuota, pendiente } from "./hipoteca.js";
import { jubilacion } from "./pension.js";
import { alVer, pon, sinMovimiento, tocar } from "./animar.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const anios = (n) => `${n} ${n === 1 ? "año" : "años"}`;

export const ESCENARIOS = {
  prudente: { nombre: "Prudente", sueldo: 1.5, precios: 2.5, alquiler: 3, interes: 1 },
  medio: { nombre: "Medio", sueldo: 2, precios: 2, alquiler: 2, interes: 2 },
  favorable: { nombre: "Favorable", sueldo: 3, precios: 2, alquiler: 2, interes: 3.5 },
};
const FISCO = 0.19;

export function simular(base, s, planes = {}, hasta = 20) {
  const crece = (p, t) => (1 + p / 100) ** t;
  const interes = (s.interes / 100) * (1 - (s.interes > 0 ? FISCO : 0));
  const { ascenso, hijo, casa, coche, jornada, recorte } = planes;
  const activo = (p, t, dura = Infinity) => p && t >= p.en && t < p.en + dura;
  const sueldoEn = (t) => {
    let real = base.bruto * (crece(s.sueldo, t) / crece(s.precios, t));
    if (activo(ascenso, t)) real += ascenso.euros * (crece(s.sueldo, t - ascenso.en) / crece(s.precios, t - ascenso.en));
    if (activo(jornada, t, jornada?.dura)) real *= jornada.parte / 100;
    return real;
  };
  let retiro = null;
  if (base.jubila) {
    let J = jubilacion({ ...base.jubila, sueldoEn, precios: s.precios });
    if (!J.puede) J = jubilacion({ ...base.jubila, cuando: 0, sueldoEn, precios: s.precios });
    retiro = { ...J, t: Math.round(J.m / 12) };
  }
  let saldo = base.ahorro;
  let compra = null;
  const lista = [{ t: 0, saldo, casa: 0, total: saldo, hechos: [] }];
  for (let t = 0; t < hasta; t++) {
    const P = crece(s.precios, t);
    const hechos = [];
    const perfil = { ...base.perfil, edad: base.perfil.edad + t };
    if (activo(hijo, t, 25)) {
      perfil.hijos = Math.min(5, (perfil.hijos ?? 0) + 1);
      if (t < hijo.en + 3) perfil.hijosMenores3 = Math.min(2, (perfil.hijosMenores3 ?? 0) + 1);
    }
    const jubilado = retiro && t >= retiro.t;
    if (jubilado) perfil.pension = true;
    const real = jubilado ? retiro.anual : sueldoEn(t);
    const N = nomina(real, perfil);
    const irpf = s.congelados ? (retencion(real * P, perfil).tipo / 100) * (real - N.flexible + N.especie) : N.irpf;
    const entra = real - N.ss - irpf - N.plan - N.flexible - N.sindicato + base.otros * 12;
    if (retiro && t === retiro.t) hechos.push("Te jubilas");

    if (casa && !compra && t >= casa.en) {
      const precio = casa.precio * P;
      const paga = precio * 0.3;
      if (saldo >= paga) {
        const capital = precio * 0.8;
        compra = { t, precio, capital, cuota: cuota(capital, casa.interes, casa.plazo * 12) };
        saldo -= paga;
        hechos.push("Compras la casa");
      }
    }
    const pagada = compra ? (t - compra.t >= casa.plazo ? 0 : (compra.cuota * 12) / P) : 0;
    const vivienda = compra ? pagada + base.mantener * 12 : base.tipoCasa === "alquiler" ? (base.casa * 12 * crece(s.alquiler, t)) / P : base.tipoCasa === "hipoteca" ? (base.casa * 12) / P : base.casa * 12;
    const vive = Math.max(0, base.gastos - (recorte?.euros ?? 0)) * 12 + (activo(hijo, t, 25) ? hijo.euros * 12 : 0);
    const unico = coche && t === coche.en ? coche.euros : 0;
    if (ascenso?.en === t && !jubilado) hechos.push("Sube tu sueldo");
    if (hijo?.en === t) hechos.push("Llega el hijo");
    if (jornada?.en === t && !jubilado) hechos.push("Cambia tu jornada");
    if (unico) hechos.push("Cambias de coche");
    const queda = entra - vivienda - vive;
    saldo = saldo * (saldo > 0 ? 1 + interes : 1) + (queda * (1 + (queda > 0 ? interes / 2 : 0)) - unico) * P;
    const Q = crece(s.precios, t + 1);
    const debe = compra ? Math.max(0, t + 1 - compra.t >= casa.plazo ? 0 : pendiente(compra.capital, casa.interes, casa.plazo * 12, (t + 1 - compra.t) * 12)) : 0;
    const vale = compra ? casa.precio * Q - debe : 0;
    lista.at(-1).hechos = hechos;
    lista.push({ t: t + 1, bruto: real, entra: entra / 12, vivienda: vivienda / 12, vive: vive / 12, queda: queda / 12, saldo: saldo / Q, casa: vale / Q, total: (saldo + vale) / Q, hechos: [] });
  }
  return { lista, compra, retiro };
}

export function crearSimulador({ $, numero, sueldo, gastos, otros, tipoCasa, mantener, costeHijo, jubila }) {
  const PLANES = ["ascenso", "hijo", "casa", "coche", "jornada"];
  const n = (id, max = 1e7) => Math.max(0, Math.min(max, numero($(id).value)));
  const opciones = `<option value="">No lo incluyo</option><option value="0">Ya, este año</option>${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">Dentro de ${anios(i + 1)}</option>`).join("")}`;
  for (const k of PLANES) $(`plan-${k}`).innerHTML = opciones;
  const campos = { sueldo: "sim-sueldo", precios: "sim-precios", alquiler: "sim-alquiler", interes: "sim-interes" };
  let hijoMio = false;
  let quiere = 20;
  let sel = null;
  let ultimo = null;
  let reloj = null;

  const supuestos = () => ({ ...Object.fromEntries(Object.entries(campos).map(([k, id]) => [k, n(id, 15)])), congelados: $("sim-tramos").value === "si" });
  const plan = (k, datos) => ($(`plan-${k}`).value === "" ? undefined : { en: +$(`plan-${k}`).value, ...datos });

  $("escenarios").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const s = ESCENARIOS[b.dataset.v];
    for (const [k, id] of Object.entries(campos)) $(id).value = N1.format(s[k]);
    $("sim-sueldo").dispatchEvent(new Event("input", { bubbles: true }));
    $("escenarios").querySelector(`[data-v="${b.dataset.v}"]`).focus({ preventScroll: true });
  });
  $("simulador").addEventListener("input", (e) => {
    if (e.target.id === "sim-anios") quiere = +e.target.value;
  });
  $("sim-hijo-euros").addEventListener("input", () => (hijoMio = $("sim-hijo-euros").value.trim() !== ""));

  const para = () => {
    clearInterval(reloj);
    reloj = null;
    $("sim-boton").textContent = "Reproducir";
  };
  $("sim-anio").addEventListener("input", (e) => {
    e.stopPropagation();
    para();
    sel = +e.target.value;
    tarjeta();
  });
  $("sim-boton").addEventListener("click", () => {
    if (reloj) return para();
    if (!ultimo) return;
    if (sel >= ultimo.hasta) sel = 1;
    tarjeta();
    $("sim-boton").textContent = "Pausar";
    reloj = setInterval(() => {
      if (++sel >= ultimo.hasta) {
        sel = ultimo.hasta;
        para();
      }
      tarjeta();
    }, sinMovimiento() ? 1200 : 700);
  });
  alVer($("simulador"), () => {}, () => reloj && para());

  function tarjeta() {
    if (!ultimo) return;
    const { mio, hasta, edad, marca, este } = ultimo;
    sel = Math.max(1, Math.min(hasta, sel ?? hasta));
    const q = mio.lista[sel];
    $("sim-anio").max = hasta;
    $("sim-anio").value = sel;
    $("sim-anio").setAttribute("aria-valuetext", `${este + sel}`);
    $("sim-cuando").textContent = `${este + sel}, con ${edad + sel} años`;
    const antes = mio.lista[sel - 1].hechos;
    const filas = [["Entra al mes", q.entra], ["Vivienda", q.vivienda], ["Otros gastos", q.vive], [q.queda >= 0 ? "Ahorras al mes" : "Te falta al mes", Math.abs(q.queda)], ["Ahorros", q.saldo], ...(mio.compra ? [["Tu parte de la casa", q.casa]] : [])];
    const max = Math.max(q.entra, q.vivienda + q.vive, 1);
    pon($("sim-tarjeta"), filas.map(([t, v]) => `<div><dt>${t}</dt><dd>${e0(v)}</dd></div>`).join(""));
    pon($("sim-barra"), [[q.vivienda, "#2f6f9f", "#fff"], [q.vive, "#17765a", "#fff"], [Math.max(0, q.queda), "#f47b20", "#13262d"]].map(([v, c, l]) => `<i style="flex:${(v / max) * 100} 1 0;background:${c};color:${l}">${v / max > 0.12 ? `${N0.format((v / Math.max(q.entra, q.vivienda + q.vive)) * 100)} %` : ""}</i>`).join(""));
    $("sim-barra").setAttribute("aria-label", filas.map(([t, v]) => `${t}: ${e0(v)}`).join(", "));
    $("sim-hechos").textContent = antes.length ? `En ${este + sel - 1}: ${antes.join(", ").toLowerCase()}.` : "";
    marca(sel);
  }

  function pintar() {
    const N = sueldo();
    const g = gastos();
    const edad = N.perfil.edad;
    const tope = Math.max(5, Math.min(75, 95 - edad));
    const hasta = Math.max(1, Math.min(tope, quiere));
    $("sim-anios").max = tope;
    $("sim-anios").value = hasta;
    $("sim-anios-valor").textContent = anios(hasta);
    const s = supuestos();
    $("escenarios").innerHTML = Object.entries(ESCENARIOS).map(([k, x]) => `<button type="button" data-v="${k}" aria-pressed="${Object.keys(campos).every((c) => Math.abs(x[c] - s[c]) < 0.001)}">${x.nombre}</button>`).join("");
    for (const k of PLANES) $(`plan-${k}-datos`).hidden = $(`plan-${k}`).value === "";
    if (!hijoMio && document.activeElement !== $("sim-hijo-euros")) $("sim-hijo-euros").value = N0.format(costeHijo());
    $("sim-datos").hidden = !N.bruto;
    if (!N.bruto) {
      para();
      $("simulador-titulo").textContent = "Tu futuro, año a año";
      $("simulador-texto").textContent = "Pon tu sueldo en «Mis datos» para verlo.";
      return;
    }
    const total = Object.values(g).reduce((a, b) => a + b, 0);
    const base = { bruto: N.bruto, perfil: N.perfil, otros: otros(), gastos: total - g.casa, casa: g.casa, tipoCasa: tipoCasa(), mantener: mantener(), ahorro: n("ahorrado", 1e8), jubila: jubila() };
    const planes = {
      ascenso: plan("ascenso", { euros: n("sim-ascenso-euros") }),
      hijo: plan("hijo", { euros: n("sim-hijo-euros", 1e5) }),
      casa: plan("casa", { precio: n("sim-casa-precio"), interes: n("sim-casa-interes", 15), plazo: Math.max(5, Math.min(40, n("sim-casa-plazo") || 30)) }),
      coche: plan("coche", { euros: n("sim-coche-euros") }),
      jornada: plan("jornada", { parte: Math.max(0, Math.min(100, n("sim-jornada-parte"))), dura: Math.max(1, n("sim-jornada-dura", 40)) }),
      recorte: { euros: n("sim-recorte", 1e5) },
    };
    if (!(planes.casa?.precio > 0)) delete planes.casa;
    if ($("sim-jornada-parte").value.trim() === "") delete planes.jornada;
    const conPlanes = PLANES.some((k) => planes[k]) || planes.recorte.euros > 0;
    const mio = simular(base, s, planes, hasta);
    const igual = simular(base, s, {}, hasta);
    const bandas = ["prudente", "favorable"].map((k) => simular(base, { ...ESCENARIOS[k], congelados: s.congelados }, planes, hasta).lista);
    const este = new Date().getFullYear();
    const f = mio.lista.at(-1);
    const dif = f.total - igual.lista.at(-1).total;
    const primero = mio.lista.find((q) => q.saldo < -1);

    $("simulador-titulo").textContent = f.total >= 0 ? `En ${este + hasta} tendrías ${e0(f.total)}` : "Este plan necesita un ajuste";
    $("simulador-texto").textContent = `Es dentro de ${anios(hasta)}, con ${edad + hasta} años de edad. Está en euros de hoy, para que lo compares con los precios de ahora. ${mio.compra ? `De ellos, ${e0(f.saldo)} son ahorros y ${e0(f.casa)} es la parte de la casa ya pagada. ` : ""}${conPlanes ? `Con tus planes tendrías ${e0(Math.abs(dif))} ${dif >= 0 ? "más" : "menos"} que si todo sigue igual.` : "Añade tus planes abajo y mira cómo cambia."}`;
    const avisos = [];
    if (mio.retiro && mio.retiro.t < hasta) avisos.push(`Te jubilarías en ${este + mio.retiro.t} con una pensión de ${e0(mio.retiro.mes)} al mes, en 14 pagas. Puedes ajustarla en el apartado de pensión.`);
    if (planes.casa && !mio.compra) {
      const q = mio.lista[Math.min(hasta, planes.casa.en)];
      avisos.push(`Para comprar esa casa hacen falta unos ${e0(planes.casa.precio * 0.3)} ahorrados, entre entrada y gastos. En la fecha elegida tendrías ${e0(Math.max(0, q.saldo))}. En estos ${anios(hasta)} no llegas: prueba con un precio más bajo o con más ahorro al mes.`);
    } else if (mio.compra && mio.compra.t > planes.casa.en) avisos.push(`La comprarías en ${este + mio.compra.t}, que es cuando tendrías la entrada y los gastos.`);
    if (mio.compra) {
      const parte = (mio.compra.cuota / (mio.lista[mio.compra.t + 1].entra * (1 + s.precios / 100) ** mio.compra.t)) * 100;
      avisos.push(`La cuota sería de ${e0(mio.compra.cuota)} al mes, el ${N0.format(parte)} % de lo que entra en casa.${parte > 35 ? " Los bancos no suelen pasar del 35 %." : ""}`);
    }
    if (primero) avisos.push(`En ${este + primero.t} gastarías más de lo que tienes. Para que cuadre, prueba a gastar menos al mes o a mover algún plan.`);
    $("sim-avisos").innerHTML = avisos.map((a) => `<li>${a}</li>`).join("");

    const svg = $("sim-grafica");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    let marca = () => {};
    if (W) {
      const todo = [...mio.lista, ...igual.lista, ...bandas.flat()].map((q) => q.total);
      const max = Math.max(...todo, 1000) * 1.06;
      const min = Math.min(0, ...todo) * 1.06;
      const X = (t) => 5 + (t / hasta) * (W - 10);
      const Y = (v) => H - 28 - ((v - min) / (max - min)) * (H - 78);
      const linea = (l, k = "total") => l.map((q, i) => `${i ? "L" : "M"}${X(q.t).toFixed(1)} ${Y(q[k]).toFixed(1)}`).join("");
      const [a, b] = bandas;
      const puntos = mio.lista.filter((q) => q.hechos.length).map((q) => `<circle cx="${X(q.t)}" cy="${Y(q.total)}" r="5.5" fill="#fff" stroke="#f47b20" stroke-width="3"/>`).join("");
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      pon(svg, `<path d="${linea(b)}L${[...a].reverse().map((q) => `${X(q.t).toFixed(1)} ${Y(q.total).toFixed(1)}`).join("L")}z" fill="#8fdcc0" opacity=".22"/><path d="M5 ${Y(0)}H${W - 5}" stroke="#3d606b" stroke-width="1.5"/>${mio.compra ? `<path d="${linea(mio.lista, "saldo")}" fill="none" stroke="#6fb1da" stroke-width="2.5"/>` : ""}<path d="${linea(igual.lista)}" fill="none" stroke="#c3d3d6" stroke-width="2" stroke-dasharray="6 5"/><path d="${linea(mio.lista)}" fill="none" stroke="#f47b20" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>${puntos}<text x="5" y="${H - 8}">Hoy</text><text x="${W - 5}" y="${H - 8}" text-anchor="end">${este + hasta}</text><g></g>`);
      const grupo = svg.querySelector("g");
      marca = (t) => {
        const q = mio.lista[t];
        const x = X(t);
        const lado = x > W * 0.6 ? "end" : x < W * 0.4 ? "start" : "middle";
        grupo.innerHTML = `<path d="M${x} 42V${H - 28}" stroke="#fff" stroke-width="1.5"/><circle cx="${x}" cy="${Y(q.total)}" r="6.5" fill="#f47b20" stroke="#fff" stroke-width="3"/><text class="dato" x="${x}" y="15" text-anchor="${lado}">${este + t}: ${e0(q.total)}</text><text x="${x}" y="34" text-anchor="${lado}">Entre ${e0(Math.min(a[t].total, b[t].total))} y ${e0(Math.max(a[t].total, b[t].total))}</text>`;
      };
      tocar(svg, (x) => {
        para();
        sel = Math.max(1, Math.min(hasta, Math.round(((x - 5) / (W - 10)) * hasta)));
        tarjeta();
      }, null);
      svg.setAttribute("aria-label", `Lo que tendrías cada año, en euros de hoy. En ${este + hasta}, ${e0(f.total)}. Si todo sigue igual, ${e0(igual.lista.at(-1).total)}.`);
    }
    $("sim-leyenda").innerHTML = [["#f47b20", conPlanes ? "Con tus planes" : "Lo que tendrías"], ...(conPlanes ? [["#c3d3d6", "Si todo sigue igual"]] : []), ...(mio.compra ? [["#6fb1da", "Solo ahorros"]] : []), ["#4a7d7c", "Entre prudente y favorable"]].map(([c, t]) => `<li><i style="background:${c}"></i>${t}</li>`).join("");
    if (ultimo && ultimo.hasta !== hasta) sel = null;
    ultimo = { mio, hasta, edad, marca, este };
    tarjeta();
    const paso = hasta > 24 ? 5 : hasta > 12 ? 2 : 1;
    const filas = mio.lista.slice(1).filter((q) => q.t % paso === 0 || q.t === hasta || mio.lista[q.t - 1].hechos.length);
    $("sim-tabla").innerHTML = `<table><thead><tr><th scope="col">Año</th><th scope="col">Entra al mes</th><th scope="col">Ahorras al mes</th><th scope="col">Tendrías</th></tr></thead><tbody>${filas.map((q) => `<tr><th scope="row">${este + q.t}${mio.lista[q.t - 1].hechos.length ? `<small>${mio.lista[q.t - 1].hechos.join(", ")} en ${este + q.t - 1}</small>` : ""}</th><td>${e0(q.entra)}</td><td>${e0(q.queda)}</td><td>${e0(q.total)}</td></tr>`).join("")}</tbody></table>`;
  }

  return {
    pintar,
    supuestos,
    recuperar: (c) => {
      hijoMio = !!c["plan-hijo"];
      quiere = +c["sim-anios"] || 20;
    },
  };
}
