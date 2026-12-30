import { deAnio } from "./anios.js";
import { cotizacion, soloSueldo } from "./fiscal.js";
import { autonomica, cuotas, declaracion, esCiudad } from "./renta.js";
import { pon } from "./animar.js";

const F = Infinity;
export const TRAMOS = [[670, 653.59], [900, 718.95], [1166.7, 849.67], [1300, 950.98], [1500, 960.78], [1700, 960.78], [1850, 1143.79], [2030, 1209.15], [2330, 1274.51], [2760, 1356.21], [3190, 1437.91], [3620, 1519.61], [4050, 1601.31], [6000, 1732.03], [F, 1928.1]];
export const REGLAS_AUTONOMO = {
  2026: { tipo: 31.5, plana: 88.64, parte: 0.1, tope: 3000 },
  2027: { tipo: 31.6, plana: 89.61, parte: 0.05, tope: 2000 },
};
const GENERAL = "Castilla - La Mancha";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const e2 = (v) => `${v < 0 ? "−" : ""}${N2.format(Math.abs(v))}\u00a0€`;

export function tramo(rendimientoMes) {
  return TRAMOS.findIndex(([h]) => rendimientoMes <= h);
}

export function autonomo({ ingresos, gastos, empieza = false }, perfil, comunidad) {
  const r = deAnio(REGLAS_AUTONOMO, perfil.anio);
  const margen = ingresos - gastos;
  const i = tramo((margen * 0.93) / 12);
  const cuotaMes = empieza ? r.plana : Math.round(TRAMOS[i][1] * r.tipo) / 100;
  const cuota = cuotaMes * 12;
  const previo = margen - cuota;
  const dificil = Math.min(r.tope, Math.max(0, previo) * r.parte);
  const neto = Math.max(0, previo - dificil);
  const inicio = empieza ? Math.min(neto, 100000) * 0.2 : 0;
  const baja = neto - inicio;
  const reduccion = Math.min(baja, baja >= 12000 ? 0 : baja <= 8000 ? 1620 : 1620 - 0.405 * (baja - 8000));
  const base = Math.max(0, baja - reduccion);
  const irpf = cuotas(base, perfil, comunidad).total;
  return { ingresos, gastos, tramo: i, cuotaMes, cuota, dificil, inicio, reduccion, base, irpf, limpio: previo - irpf };
}

export function sueldoIgual(limpio, perfil, comunidad) {
  const queda = (b) => b - cotizacion(b, perfil).trabajador - Math.max(0, declaracion(b, perfil, comunidad).total);
  let a = 0;
  let b = 2e6;
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2;
    if (queda(m) < limpio) a = m;
    else b = m;
  }
  return b;
}

export function facturarPara(limpio, datos, perfil, comunidad) {
  for (let v = 0, paso = 1200; v < 3e6; v += paso) {
    if (autonomo({ ...datos, ingresos: v }, perfil, comunidad).limpio >= limpio) {
      for (let w = Math.max(0, v - paso); w <= v; w += 12) if (autonomo({ ...datos, ingresos: w }, perfil, comunidad).limpio >= limpio) return w;
    }
  }
  return null;
}

export function crearAutonomos({ $, numero, sueldo, comunidad }) {
  const n = (id, max) => Math.max(0, Math.min(max, numero($(id).value)));

  function pintar() {
    const N = sueldo();
    const P = { ...soloSueldo(N.perfil), temporal: false };
    const c = comunidad();
    const foral = !autonomica(c);
    const zona = foral ? GENERAL : c;
    const datos = { ingresos: n("au-ingresos", 1e5) * 12, gastos: n("au-gastos", 1e5) * 12, empieza: $("au-empieza").value === "si" };
    const listo = datos.ingresos > 0;
    $("au-datos").hidden = !listo;
    if (!listo) {
      $("autonomos-titulo").textContent = "Si eres autónomo";
      $("autonomos-texto").textContent = "Escribe lo que ingresas al mes para calcularlo.";
      return;
    }
    const r = deAnio(REGLAS_AUTONOMO, P.anio);
    const A = autonomo(datos, P, zona);
    const mes = A.limpio / 12;
    $("autonomos-titulo").textContent = mes >= 0 ? `De autónomo te quedarían ${e0(mes)} al mes` : `Perderías ${e0(-mes)} al mes`;
    const igual = A.limpio > 0 ? sueldoIgual(A.limpio, P, zona) : 0;
    const meta = N.bruto ? N.bruto - N.ss - Math.max(0, declaracion(N.bruto, P, zona).total) : 0;
    const factura = meta ? facturarPara(meta, datos, P, zona) : null;
    $("autonomos-texto").textContent = `Es lo que queda después de gastos, cuota e IRPF, repartido en 12 meses.${igual ? ` Equivale a un sueldo de ${e0(igual)} brutos al año.` : ""}${factura ? ` Para quedarte con lo mismo que con tu sueldo actual, tendrías que ingresar ${e0(factura / 12)} al mes.` : ""}`;
    $("au-foral").hidden = !foral;

    const partes = [["Gastos", A.gastos, "#7d979f", "#13262d"], ["Cuota", A.cuota, "#17765a", "#fff"], ["IRPF", A.irpf, "#2f6f9f", "#fff"], ["Para ti", Math.max(0, A.limpio), "#f47b20", "#13262d"]].filter((x) => x[1] > 0);
    const suma = partes.reduce((a, x) => a + x[1], 0);
    pon($("au-barra"), partes.map(([, v, f, t]) => `<i style="flex-grow:${v};background:${f};color:${t}">${v / suma > 0.1 ? `${N0.format((v / suma) * 100)}\u00a0%` : ""}</i>`).join(""));
    $("au-barra").setAttribute("aria-label", partes.map(([t, v]) => `${t}: ${e0(v / 12)} al mes`).join(", "));
    $("au-barra-leyenda").innerHTML = partes.map(([t, v, f]) => `<li><i style="background:${f}"></i>${t}<b>${e0(v / 12)}</b></li>`).join("");

    const li = (l) => l.map(([a, x, v, f]) => `<li${f ? ' class="suma"' : ""}><span>${a}${x ? `<small>${x}</small>` : ""}</span><b>${v}</b></li>`).join("");
    $("au-pasos").innerHTML = li([
      ["Ingresas al año", "Sin el IVA", e0(A.ingresos)],
      ["Gastos del trabajo", "", e0(-A.gastos)],
      ["Cuota de autónomos", datos.empieza ? `Tarifa plana: ${e2(A.cuotaMes)} al mes` : `${e2(A.cuotaMes)} al mes, tramo ${A.tramo + 1} de 15`, e0(-A.cuota)],
      ["IRPF", A.irpf ? `Sobre una base de ${e0(A.base)}` : "Con estos ingresos no pagarías", e0(-A.irpf)],
      ["Te queda", "", e0(A.limpio), 1],
    ]);
    $("au-rebajas").innerHTML = li([
      ["Gastos sin factura", `El ${N0.format(r.parte * 100)}\u00a0% en ${P.anio}, hasta ${e0(r.tope)}`, e0(A.dificil)],
      ...(A.inicio ? [["Por empezar", "El 20\u00a0% los dos primeros años con beneficio", e0(A.inicio)]] : []),
      ...(A.reduccion ? [["Por ingresos bajos", "Si ganas menos de 12.000\u00a0€ en total", e0(A.reduccion)]] : []),
    ]);

    const isla = c === "Canarias";
    $("au-factura-caja").hidden = esCiudad(c);
    const iva = isla ? 7 : 21;
    const ret = datos.empieza ? 7 : 15;
    $("au-factura").innerHTML = li([
      ["Tu trabajo", "", e0(1000)],
      [`${isla ? "IGIC" : "IVA"} del ${iva}\u00a0%`, "No es tuyo: se lo das a Hacienda", e0(iva * 10)],
      [`Retención del ${ret}\u00a0%`, "Te la adelantan a Hacienda. Solo si facturas a empresas y eres profesional", e0(-ret * 10)],
      ["Te ingresan", "", e0(1000 + iva * 10 - ret * 10), 1],
    ]);

    $("au-niveles-caja").hidden = A.gastos >= A.ingresos;
    const niveles = [1000, 1500, 2000, 3000, 4000, 6000].map((v) => [v, autonomo({ ...datos, ingresos: v * 12, gastos: (A.gastos / A.ingresos) * v * 12 }, P, zona).limpio / 12]);
    const max = Math.max(...niveles.map((x) => x[1]), 1);
    pon($("au-niveles"), niveles.map(([v, l]) => `<div class="mas"><div>Ingresando ${e0(v)}<small>Te queda el ${N0.format((l / v) * 100)}\u00a0%</small></div><b>${e0(l)}</b><span><i style="width:${Math.max(0, (l / max) * 100)}%"></i></span></div>`).join(""));

    $("au-tabla").innerHTML = `<table><thead><tr><th scope="col">Ganas al mes</th><th scope="col">Cuota mínima</th></tr></thead><tbody>${TRAMOS.map(([h, b], i) => `<tr${i === A.tramo && !datos.empieza ? ' class="tuya"' : ""}><th scope="row">${h === F ? "Más de 6.000\u00a0€" : `Hasta ${h % 1 ? e2(h) : e0(h)}`}</th><td>${e2(Math.round(b * r.tipo) / 100)}</td></tr>`).join("")}</tbody></table>`;
    $("au-tabla-nota").textContent = `Cuotas de ${P.anio}, el ${N1.format(r.tipo)} % de la base más baja de cada tramo. «Lo que ganas» es ingresos menos gastos, y a eso se le quita un 7 %. Si pagas más de lo mínimo, suben tu baja y tu pensión.`;
  }

  return { pintar };
}
