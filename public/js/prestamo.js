import { cuota, pendiente, plan, tablaAnual, tae } from "./hipoteca.js";
import { adelantar, tiempo } from "./adelantar.js";
import { evolucion } from "./graficas.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const e2 = (v) => `${new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: "always" }).format(v)}\u00a0€`;
const pc = (v) => `${N2.format(v)}\u00a0%`;
const TOPE_TAE = 22;
const PLAZOS = [12, 24, 36, 48, 60, 72, 84, 96];

export function prestamo({ importe, interes, meses, apertura = 0, seguro = 0 }) {
  const c = cuota(importe, interes, meses);
  const comision = (importe * apertura) / 100;
  const intereses = Math.max(0, c * meses - importe);
  const seguros = seguro * meses;
  const coste = intereses + comision + seguros;
  return { cuota: c, alMes: c + seguro, comision, intereses, seguros, coste, total: importe + coste, tae: tae(importe - comision, Array(meses).fill(c + seguro)) };
}

export function adelantarPrestamo({ importe, interes, meses, extra, pagadas }) {
  const quedan = meses - pagadas;
  const debe = pendiente(importe, interes, meses, pagadas);
  const comision = quedan > 12 ? 1 : 0.5;
  return { debe, quedan, comision, ...adelantar({ debe, interes, meses: quedan, extra, comision }) };
}

export function crearPrestamo({ $, numero, neto }) {
  const n = (id, max) => Math.max(0, Math.min(max, numero($(id).value)));
  const puesto = (id) => $(id).value.trim() !== "";
  const li = (l) => l.map(([t, v, f]) => `<li${f ? ' class="suma"' : ""}><span>${t}</span><b>${v}</b></li>`).join("");

  function pintar() {
    const importe = n("pr-importe", 1e6);
    const meses = Math.round(n("pr-meses", 180));
    const interes = n("pr-interes", 100);
    const falta = [importe > 0 || "cuánto pides", meses > 0 || "en cuántos meses lo devuelves", puesto("pr-interes") || "el interés"].filter((x) => x !== true);
    $("pr-datos").hidden = falta.length > 0;
    if (falta.length) {
      $("pr-titulo").textContent = "Préstamo personal";
      $("pr-texto").textContent = `Escribe ${falta.join(", ").replace(/, ([^,]*)$/, " y $1")}.`;
      return;
    }
    const base = { importe, interes, meses, apertura: n("pr-apertura", 20), seguro: n("pr-seguro", 5000) };
    const R = prestamo(base);
    const sueldo = neto();
    $("pr-titulo").textContent = `Pagarías ${e2(R.alMes)} al mes`;
    $("pr-texto").textContent = `Durante ${tiempo(meses)}. Devuelves ${e0(R.total)}: ${e0(R.coste)} más de lo que te prestan. Su TAE es del ${pc(R.tae)}.${sueldo > 0 ? ` La cuota es el ${pc(Math.round((R.alMes / sueldo) * 1000) / 10)} de tu sueldo neto.` : ""}`;
    $("pr-aviso").hidden = R.tae <= TOPE_TAE;
    $("pr-partes").innerHTML = li([
      ["Te prestan", e0(importe)],
      ["Intereses", e0(R.intereses)],
      ...(R.comision ? [["Comisión de apertura", e0(R.comision)]] : []),
      ...(R.seguros ? [["Seguro", e0(R.seguros)]] : []),
      ["Pagas en total", e0(R.total), 1],
    ]);
    const P = plan({ capital: importe, meses, tipo: () => interes });
    const saldo = Array.from({ length: meses + 1 }, (_, m) => (m === meses ? 0 : Math.max(0, pendiente(importe, interes, meses, m))));
    const medio = Math.max(1, Math.round(meses / 2));
    evolucion($("pr-grafica"), { series: [{ color: "#f47b20", valores: saldo }], elegido: medio, fin: tiempo(meses), titulo: (t) => (t ? `Tras ${t} ${t === 1 ? "cuota" : "cuotas"}` : "Hoy"), detalle: (t) => `Te quedan ${e0(saldo[t])}` });
    $("pr-grafica").setAttribute("aria-label", `Lo que te queda por devolver. Tras ${medio} cuotas, ${e0(saldo[medio])}.`);
    const plazos = [...new Set([...PLAZOS, meses])].sort((a, b) => a - b);
    $("pr-plazos").innerHTML = `<table><thead><tr><th scope="col">Plazo</th><th scope="col">Al mes</th><th scope="col">Coste total</th></tr></thead><tbody>${plazos.map((m) => [m, prestamo({ ...base, meses: m })]).map(([m, x]) => `<tr${m === meses ? ' class="tuya"' : ""}><th scope="row">${tiempo(m)}</th><td>${e0(x.alMes)}</td><td>${e0(x.coste)}</td></tr>`).join("")}</tbody></table>`;
    $("pr-anual").innerHTML = tablaAnual(P, e0);
    otra(base, R);
    adelanta(base);
  }

  function otra(base, A) {
    const hay = puesto("pr-b-interes");
    $("pr-comparar").hidden = !hay;
    if (!hay) return ($("pr-b-texto").textContent = "Escribe el interés de la otra oferta, con el mismo importe y los mismos meses.");
    const B = prestamo({ ...base, interes: n("pr-b-interes", 100), apertura: n("pr-b-apertura", 20), seguro: n("pr-b-seguro", 5000) });
    const d = B.coste - A.coste;
    $("pr-b-texto").textContent = Math.abs(d) < 1 ? "Las dos cuestan lo mismo." : `${d > 0 ? "La primera" : "La segunda"} te cuesta ${e0(Math.abs(d))} menos en total.`;
    const fila = (t, a, b) => `<tr><th scope="row">${t}</th><td>${a}</td><td>${b}</td></tr>`;
    $("pr-comparar").innerHTML = `<table><thead><tr><th scope="col">Dato</th><th scope="col">Primera</th><th scope="col">Segunda</th></tr></thead><tbody>${fila("Al mes", e2(A.alMes), e2(B.alMes))}${fila("TAE", pc(A.tae), pc(B.tae))}${fila("Coste total", e0(A.coste), e0(B.coste))}</tbody></table>`;
  }

  function adelanta(base) {
    const extra = n("pr-extra", 1e6);
    const pagadas = Math.round(n("pr-cuando", 180));
    const listo = extra > 0 && puesto("pr-cuando") && pagadas < base.meses;
    $("pr-adelanta").hidden = !listo;
    if (!listo) return ($("pr-extra-texto").textContent = extra > 0 && pagadas >= base.meses ? "Para entonces ya habrías terminado de pagarlo." : "Escribe cuánto adelantarías y cuántas cuotas llevarías pagadas.");
    const R = adelantarPrestamo({ ...base, extra, pagadas });
    const todo = R.quita >= R.debe;
    const mejor = R.porPlazo.ahorra;
    $("pr-extra-texto").textContent = todo
      ? `Te quedarían ${e0(R.debe)}, así que terminas de pagarlo${mejor > 0 ? ` y te ahorras ${e0(mejor)}` : ""}.`
      : mejor > 0
        ? `Bajando los meses te ahorras ${e0(mejor)} y acabas ${tiempo(R.quedan - Math.ceil(R.porPlazo.meses))} antes.`
        : "Con esa comisión, adelantarlo no te ahorra dinero.";
    $("pr-adelanta").innerHTML = li([
      ["Te quedaría por pagar", e0(R.debe)],
      [`Comisión máxima, ${pc(R.comision)}`, e0(R.coste)],
      ["Ahorro si bajas los meses", e0(Math.max(0, mejor))],
      ...(todo ? [] : [["Ahorro si bajas la cuota", e0(Math.max(0, R.porCuota.ahorra))], ["Cuota nueva, sin seguro", e2(R.porCuota.cuota)]]),
    ]);
  }

  return { pintar };
}
