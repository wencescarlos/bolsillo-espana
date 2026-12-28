import { escala } from "./fiscal.js";
import { AHORRO } from "./renta.js";
import { cuota, pendiente } from "./hipoteca.js";
import { evolucion } from "./graficas.js";

const N0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const anios = (n) => `${n} ${n === 1 ? "año" : "años"}`;
export const TOPE = 40;

export function comparar({ precio, entrada, interes, plazo, alquiler, compra = 10, venta = 4, mantener = 1.5, casaSube, alquilerSube, gana, hasta = TOPE }) {
  const capital = Math.max(0, precio - entrada);
  const meses = plazo * 12;
  const pago = cuota(capital, interes, meses);
  const inicio = Math.min(entrada, precio) + (precio * compra) / 100;
  const r = (1 + gana / 100) ** (1 / 12) - 1;
  const quien = { compra: { bote: 0, puesto: 0 }, alquila: { bote: inicio, puesto: inicio } };
  const limpio = ({ bote, puesto }) => bote - escala(Math.max(0, bote - puesto), AHORRO);
  const lista = [];
  const foto = (t) => {
    const valor = precio * (1 + casaSube / 100) ** t;
    const debe = t * 12 >= meses || !capital ? 0 : pendiente(capital, interes, meses, t * 12);
    const gastoVenta = (valor * venta) / 100;
    const impuesto = escala(Math.max(0, valor - gastoVenta - precio * (1 + compra / 100)), AHORRO);
    lista.push({ t, valor, debe, gastoVenta, impuesto, ahorroCompra: limpio(quien.compra), compra: valor - debe - gastoVenta - impuesto + limpio(quien.compra), alquila: limpio(quien.alquila) });
  };
  foto(0);
  for (let m = 0; m < hasta * 12; m++) {
    const t = Math.floor(m / 12);
    const dueno = (m < meses ? pago : 0) + (precio * (1 + casaSube / 100) ** t * mantener) / 1200;
    const renta = alquiler * (1 + alquilerSube / 100) ** t;
    const d = dueno - renta;
    const q = d > 0 ? quien.alquila : quien.compra;
    q.bote += Math.abs(d);
    q.puesto += Math.abs(d);
    for (const x of Object.values(quien)) x.bote *= 1 + r;
    if (m % 12 === 11) foto(t + 1);
  }
  const cruce = lista.findIndex((x) => x.t > 0 && x.compra >= x.alquila);
  return { lista, pago, inicio, capital, dueno: pago + (precio * mantener) / 1200, cruce: cruce < 0 ? null : cruce };
}

export function crearComprar({ $, numero, hipoteca, gastos }) {
  let mio = false;
  $("co-alquiler").addEventListener("input", (e) => (mio = e.target.value.trim() !== ""));
  const n = (id, max) => Math.max(0, Math.min(max, numero($(id).value)));

  function pintar() {
    const H = hipoteca();
    const t = +$("co-anios").value;
    $("co-anios-valor").textContent = anios(t);
    const listo = H.precio > 0 && H.tipo != null;
    $("co-datos").hidden = !listo;
    if (!listo) {
      $("comprar-titulo").textContent = "¿Comprar o alquilar?";
      $("comprar-texto").textContent = H.precio > 0 ? "El euríbor no está disponible ahora. Prueba con una hipoteca fija." : "Escribe el precio de la casa en el apartado de la hipoteca.";
      return;
    }
    if (!mio && document.activeElement !== $("co-alquiler")) $("co-alquiler").value = N0.format(Math.round((H.precio * 0.05) / 120) * 10);
    const alquiler = n("co-alquiler", 1e5);
    const R = comparar({ precio: H.precio, entrada: H.entrada, interes: H.tipo, plazo: H.anios, alquiler, compra: gastos(), mantener: n("co-mantener", 10), casaSube: n("co-casa", 15), alquilerSube: n("co-sube", 15), gana: n("co-gana", 15) });
    const q = R.lista[t];
    const d = q.compra - q.alquila;
    $("comprar-titulo").textContent = Math.abs(d) < 500 ? `En ${anios(t)}, comprar o alquilar da casi igual` : d > 0 ? `En ${anios(t)}, comprar te dejaría ${e0(d)} más` : `En ${anios(t)}, alquilar te dejaría ${e0(-d)} más`;
    $("comprar-texto").textContent = `${R.cruce ? (R.cruce === 1 ? "Comprar sale mejor desde el primer año." : `Comprar empieza a salir mejor si te quedas ${anios(R.cruce)} o más.`) : `Con estos datos, comprar no llega a salir mejor en ${TOPE} años.`} El primer mes pagarías ${e0(R.dueno)} como dueño, entre cuota y gastos, y ${e0(alquiler)} de alquiler. Se supone que quien paga menos invierte la diferencia.`;
    const li = (l) => l.map(([a, b, c, f]) => `<li${f ? ' class="suma"' : ""}><span>${a}${b ? `<small>${b}</small>` : ""}</span><b>${e0(c)}</b></li>`).join("");
    $("co-compra").innerHTML = li([
      ["Vale la casa", "", q.valor],
      ["Debes al banco", "", -q.debe],
      ["Gastos de venderla", "Un 4 % del precio", -q.gastoVenta],
      ...(q.impuesto >= 0.5 ? [["IRPF de lo que ganas", "", -q.impuesto]] : []),
      ...(q.ahorroCompra >= 0.5 ? [["Lo invertido los meses que pagas menos", "Con su IRPF restado", q.ahorroCompra]] : []),
      ["Tendrías", "", q.compra, 1],
    ]);
    $("co-alquila").innerHTML = li([
      ["Inviertes lo que no gastas en comprar", "La entrada y los gastos de comprar", R.inicio],
      ["Más lo que ahorras cada mes y lo que gana", "Con su IRPF restado", q.alquila - R.inicio],
      ["Tendrías", "", q.alquila, 1],
    ]);
    const [compra, alquila] = ["compra", "alquila"].map((k) => R.lista.map((x) => x[k]));
    evolucion($("co-grafica"), { series: [{ color: "#2f6f9f", valores: alquila }, { color: "#f47b20", valores: compra }], elegido: t, fin: `${TOPE} años`, titulo: (x) => (x ? `A los ${anios(x)}` : "Hoy"), detalle: (x) => `Comprar ${e0(compra[x])}, alquilar ${e0(alquila[x])}` });
    $("co-grafica").setAttribute("aria-label", `Lo que tendrías comprando o alquilando. A los ${anios(t)}, ${e0(q.compra)} comprando y ${e0(q.alquila)} alquilando.`);
  }

  return { pintar, recuperar: (c) => (mio = !!c["co-alquiler"]) };
}
