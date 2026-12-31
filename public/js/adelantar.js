import { cuota, pendiente } from "./hipoteca.js";
import { evolucion } from "./graficas.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const pc = (v) => `${N2.format(v)}\u00a0%`;
export const tiempo = (total) => {
  const m = Math.round(total);
  const a = Math.floor(m / 12);
  const r = m % 12;
  return [a && `${a} ${a === 1 ? "año" : "años"}`, r && `${r} ${r === 1 ? "mes" : "meses"}`].filter(Boolean).join(" y ") || "menos de un mes";
};

export function adelantar({ debe, interes, meses, extra, comision = 0 }) {
  const quita = Math.min(debe, extra);
  const i = interes / 1200;
  const c = cuota(debe, interes, meses);
  const antes = c * meses - debe;
  const queda = debe - quita;
  const nuevaCuota = cuota(queda, interes, meses);
  const plazo = queda <= 0 ? 0 : Math.abs(i) < 1e-9 ? queda / c : -Math.log(1 - (queda * i) / c) / Math.log(1 + i);
  const coste = (quita * comision) / 100;
  return {
    cuota: c,
    intereses: antes,
    quita,
    coste,
    porCuota: { cuota: nuevaCuota, meses, ahorra: antes - (nuevaCuota * meses - queda) - coste },
    porPlazo: { cuota: c, meses: plazo, ahorra: antes - (c * plazo - queda) - coste },
  };
}

export function crearAdelantar({ $, numero, hipoteca }) {
  const mios = new Set();
  const campos = ["ad-debe", "ad-anios", "ad-interes"];
  for (const id of campos) $(id).addEventListener("input", (e) => (e.target.value.trim() ? mios.add(id) : mios.delete(id)));
  const n = (id, max) => Math.max(0, Math.min(max, numero($(id).value)));

  function pintar() {
    const H = hipoteca();
    const propone = { "ad-debe": N0.format(Math.max(0, H.precio - H.entrada)), "ad-anios": String(H.anios), "ad-interes": H.tipo == null ? "" : N2.format(H.tipo) };
    for (const [id, v] of Object.entries(propone)) if (H.precio > 0 && !mios.has(id) && document.activeElement !== $(id)) $(id).value = v;
    const debe = n("ad-debe", 1e8);
    const meses = Math.round(Math.max(1, n("ad-anios", 40)) * 12);
    const interes = n("ad-interes", 20);
    const extra = n("ad-extra", 1e8);
    const comision = n("ad-comision", 2);
    const listo = debe > 0 && extra > 0 && n("ad-anios", 40) > 0 && $("ad-interes").value.trim() !== "";
    $("ad-datos").hidden = !listo;
    if (!listo) {
      $("adelantar-titulo").textContent = "Adelantar hipoteca";
      $("adelantar-texto").textContent = "Escribe cuánto debes, los años que te quedan, el interés y cuánto quieres adelantar.";
      return;
    }
    const R = adelantar({ debe, interes, meses, extra, comision });
    const todo = R.quita >= debe;
    $("adelantar-titulo").textContent = `Adelantar ${e0(R.quita)} te ahorra hasta ${e0(R.porPlazo.ahorra)}`;
    $("adelantar-texto").textContent = todo
      ? "Con ese dinero terminas de pagar la hipoteca."
      : `Bajando los años, acabas ${tiempo(meses - Math.ceil(R.porPlazo.meses))} antes y ahorras más. Bajando la cuota, pagas ${e0(R.cuota - R.porCuota.cuota)} menos cada mes y ahorras ${e0(R.porCuota.ahorra)}.`;
    const fila = (t, a, b, c, f = "") => `<tr${f}><th scope="row">${t}</th><td>${a}</td><td>${b}</td><td>${c}</td></tr>`;
    $("ad-tabla").innerHTML = `<table><thead><tr><th scope="col">Dato</th><th scope="col">Ahora</th><th scope="col">Menos años</th><th scope="col">Menos cuota</th></tr></thead><tbody>${fila("Cuota", e0(R.cuota), e0(todo ? 0 : R.cuota), e0(R.porCuota.cuota))}${fila("Te queda", tiempo(meses), todo ? "Nada" : tiempo(Math.ceil(R.porPlazo.meses)), todo ? "Nada" : tiempo(meses))}${fila("Intereses", e0(R.intereses), e0(R.intereses - R.porPlazo.ahorra - R.coste), e0(R.intereses - R.porCuota.ahorra - R.coste))}${R.coste ? fila("Comisión", e0(0), e0(R.coste), e0(R.coste)) : ""}${fila("Ahorras", "", e0(R.porPlazo.ahorra), e0(R.porCuota.ahorra), ' class="tuya"')}</tbody></table>`;
    const igual = interes / 0.81;
    $("ad-claves").innerHTML = [
      `<b>Es como ganar un ${pc(interes)} seguro y sin impuestos.</b> Para igualarlo, un ahorro o una inversión tendría que darte un ${pc(igual)} al año antes de impuestos.`,
      "<b>Bajar años ahorra más, bajar cuota da más aire.</b> Si te sobra poco cada mes, la cuota más baja te protege mejor.",
      "<b>Guarda antes un colchón.</b> Lo que adelantas no lo puedes recuperar si te hace falta.",
      "<b>Si compraste antes de 2013,</b> puede que adelantar te rebaje además el IRPF: el 15\u00a0% de lo que pagues en el año, contando como mucho 9.040\u00a0€.",
    ].map((t) => `<li>${t}</li>`).join("");
    const fin = Math.ceil(meses / 12);
    const resto = (capital, m) => Array.from({ length: fin + 1 }, (_, t) => (t * 12 >= m || capital <= 0 ? 0 : Math.max(0, pendiente(capital, interes, m, t * 12))));
    const series = [
      { color: "#7d979f", valores: resto(debe, meses) },
      { color: "#2f6f9f", valores: resto(debe - R.quita, meses) },
      { color: "#f47b20", valores: resto(debe - R.quita, R.porPlazo.meses) },
    ];
    const elegido = Math.min(fin, Math.max(1, Math.round(fin / 2)));
    evolucion($("ad-grafica"), { series, elegido, fin: `${fin} ${fin === 1 ? "año" : "años"}`, titulo: (t) => (t ? `Dentro de ${t} ${t === 1 ? "año" : "años"}` : "Hoy"), detalle: (t) => `Deberías ${e0(series[0].valores[t])} o ${e0(series[2].valores[t])}` });
    $("ad-grafica").setAttribute("aria-label", `Lo que debes cada año. Dentro de ${elegido} años, ${e0(series[0].valores[elegido])} sin adelantar y ${e0(series[2].valores[elegido])} bajando los años.`);
  }

  return { pintar, calculados: () => campos.filter((id) => !mios.has(id)), recuperar: (c) => campos.forEach((id) => c[id] && mios.add(id)) };
}
