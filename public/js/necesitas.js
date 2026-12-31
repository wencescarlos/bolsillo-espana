import { capitalMaximo, cuota, resumen } from "./hipoteca.js";
import { tiempo } from "./adelantar.js";

const N0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
const N1 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const PARTE = 0.35;

export function loNecesario({ precio, presta, muebles = 0, colchon = 0, gasto }) {
  const G = gasto(precio, presta > 0);
  const entrada = precio * (1 - presta / 100);
  return { entrada, G, muebles, colchon, total: entrada + G.total + muebles + colchon, prestamo: (precio * presta) / 100 };
}

export function precioPorAhorro({ ahorros, ...resto }) {
  if (loNecesario({ ...resto, precio: 1 }).total > ahorros) return 0;
  let a = 0;
  let b = 1e8;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (loNecesario({ ...resto, precio: m }).total <= ahorros) a = m;
    else b = m;
  }
  return a;
}

export const precioPorSueldo = ({ neto, cuotas = 0, interes, anios, presta }) => capitalMaximo(Math.max(0, neto * PARTE - cuotas), interes, anios) / (presta / 100);

export function crearNecesitas({ $, numero, hipoteca, compra, ahorrado, sueldo, sobra }) {
  const n = (id, max = 1e7) => Math.max(0, Math.min(max, numero($(id).value)));
  const li = (l) => l.map(([t, v, x, f]) => `<li${f ? ' class="suma"' : ""}><span>${t}${x ? `<small>${x}</small>` : ""}</span><b>${e0(v)}</b></li>`).join("");
  $("ca-usar").addEventListener("click", () => {
    const H = hipoteca();
    $("aporte").value = N0.format(H.precio * (1 - +$("ca-presta").value / 100));
    $("aporte").dispatchEvent(new Event("input", { bubbles: true }));
    $("ca-usado").textContent = "Hecho: ya está puesta como entrada en Hipoteca.";
  });

  function pintar() {
    const H = hipoteca();
    const presta = +$("ca-presta").value;
    $("ca-presta-valor").textContent = `${presta}\u00a0%`;
    const base = { presta, muebles: n("ca-muebles"), colchon: n("ca-colchon"), gasto: compra.para };
    const tengo = ahorrado();
    limite(H, base, tengo);
    $("ca-datos").hidden = !(H.precio > 0);
    if (!(H.precio > 0)) {
      $("ca-titulo").textContent = "¿Cuánto necesito para comprar una casa?";
      $("ca-texto").textContent = "Escribe el precio de la casa que te gustaría.";
      return;
    }
    const R = loNecesario({ ...base, precio: H.precio });
    const falta = tengo == null ? null : Math.max(0, R.total - tengo);
    const alMes = $("ca-mes").value.trim() ? n("ca-mes") : sobra();
    const calculado = !$("ca-mes").value.trim();
    $("ca-titulo").textContent = `Necesitas ${e0(R.total)} ahorrados`;
    $("ca-texto").textContent =
      falta == null
        ? "Escribe lo que tienes ahorrado para ver cuánto te falta."
        : falta < 1
          ? `Ya los tienes, y te sobran ${e0(tengo - R.total)}.`
          : `Tienes ${e0(tengo)} y te faltan ${e0(falta)}.${alMes > 0 ? ` Guardando ${e0(alMes)} al mes${calculado ? ", lo que te queda ahora," : ""} los juntas en ${tiempo(Math.ceil(falta / alMes))}.` : " Escribe cuánto puedes guardar al mes y verás cuándo llegas."}`;
    $("ca-barra").hidden = falta == null;
    if (falta != null) {
      const p = Math.min(100, (tengo / R.total) * 100);
      $("ca-barra").innerHTML = `<div class="mas"><div>Ya tienes</div><b>${N0.format(Math.floor(p))}\u00a0%</b><span><i style="width:${p}%"></i></span></div>`;
    }
    $("ca-partes").innerHTML = li([
      ["Entrada", R.entrada, `El ${100 - presta}\u00a0% que no presta el banco`],
      ...R.G.partes,
      ...(R.muebles ? [["Muebles y reforma", R.muebles]] : []),
      ...(R.colchon ? [["Lo que quieres conservar", R.colchon]] : []),
      ["Necesitas", R.total, "", 1],
    ]);
    const interes = H.tipo;
    const intereses = interes == null ? null : resumen(R.prestamo, interes, H.anios).intereses;
    $("ca-total").innerHTML = li([
      ["Precio", H.precio],
      ["Impuestos y gastos", R.G.total],
      ...(R.muebles ? [["Muebles y reforma", R.muebles]] : []),
      ...(intereses == null ? [] : [["Intereses de la hipoteca", intereses, `A ${H.anios} ${H.anios === 1 ? "año" : "años"}`]]),
      [intereses == null ? "Sin contar los intereses" : "Te costaría en total", H.precio + R.G.total + R.muebles + (intereses ?? 0), "", 1],
    ]);
    const filas = [...new Set([70, 80, 90, 100, presta])].sort((a, b) => a - b).map((p) => [p, loNecesario({ ...base, presta: p, precio: H.precio })]);
    $("ca-tabla").innerHTML = `<table><thead><tr><th scope="col">Te prestan</th><th scope="col">Necesitas</th>${interes == null ? "" : '<th scope="col">Cuota</th>'}</tr></thead><tbody>${filas.map(([p, x]) => `<tr${p === presta ? ' class="tuya"' : ""}><th scope="row">${p}\u00a0%</th><td>${e0(x.total)}</td>${interes == null ? "" : `<td>${e0(cuota(x.prestamo, interes, H.anios * 12))}</td>`}</tr>`).join("")}</tbody></table>`;
  }

  function limite(H, base, tengo) {
    const neto = sueldo() + n("ca-otro");
    const faltan = [tengo != null || "lo que tienes ahorrado", sueldo() > 0 || "tu sueldo", H.tipo != null || "el interés de la hipoteca"].filter((x) => x !== true);
    $("ca-tope").hidden = faltan.length > 0;
    if (faltan.length) {
      $("ca-tope-titulo").textContent = "¿Qué casa puedo pagar?";
      $("ca-tope-texto").textContent = `Falta ${faltan.join(", ").replace(/, ([^,]*)$/, " y $1")}.`;
      return;
    }
    const porAhorro = precioPorAhorro({ ...base, ahorros: tengo });
    const porSueldo = precioPorSueldo({ neto, cuotas: n("ca-cuotas"), interes: H.tipo, anios: H.anios, presta: base.presta });
    const mil = (v) => Math.floor(v / 1000) * 1000;
    const tope = mil(Math.min(porAhorro, porSueldo));
    $("ca-tope-titulo").textContent = tope > 0 ? `Podrías comprar una casa de hasta ${e0(tope)}` : "¿Qué casa puedo pagar?";
    $("ca-tope-texto").textContent = porAhorro < porSueldo ? "Ahora te limita lo ahorrado: con más ahorros llegarías a una casa más cara." : "Ahora te limita la cuota: más años, más ingresos o más entrada subirían el tope.";
    $("ca-tope").innerHTML = li([
      ["Con tus ahorros, hasta", mil(porAhorro), "Contando la entrada y los gastos"],
      ["Con tus ingresos, hasta", mil(porSueldo), `Con una cuota del ${N1.format(PARTE * 100)}\u00a0% de ${e0(neto)} al mes`],
    ]);
  }

  return { pintar };
}
