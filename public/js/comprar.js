import { escala } from "./fiscal.js";
import { AHORRO } from "./renta.js";
import { cuota, pendiente } from "./hipoteca.js";
import { pon, tocar } from "./animar.js";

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

export function crearComprar({ $, numero, hipoteca }) {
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
    const R = comparar({ precio: H.precio, entrada: H.entrada, interes: H.tipo, plazo: H.anios, alquiler, mantener: n("co-mantener", 10), casaSube: n("co-casa", 15), alquilerSube: n("co-sube", 15), gana: n("co-gana", 15) });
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
      ["Inviertes lo que no gastas en comprar", "La entrada y un 10 % de gastos e impuestos", R.inicio],
      ["Más lo que ahorras cada mes y lo que gana", "Con su IRPF restado", q.alquila - R.inicio],
      ["Tendrías", "", q.alquila, 1],
    ]);
    grafica(R, t);
  }

  function grafica(R, elegido) {
    const svg = $("co-grafica");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const L = R.lista;
    const fin = L.length - 1;
    const todos = L.flatMap((x) => [x.compra, x.alquila]);
    const max = Math.max(...todos, 100) * 1.04;
    const min = Math.min(...todos, 0);
    const X = (t) => 5 + (t / fin) * (W - 10);
    const Y = (v) => H - 28 - ((v - min) / (max - min)) * (H - 86);
    const linea = (k) => L.map((x, i) => `${i ? "L" : "M"}${X(x.t).toFixed(1)} ${Y(x[k]).toFixed(1)}`).join("");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    pon(svg, `<path d="M5 ${Y(0)}H${W - 5}" stroke="#cfdad8" stroke-width="1.5"/><path d="${linea("alquila")}" fill="none" stroke="#2f6f9f" stroke-width="3.5" stroke-linejoin="round"/><path d="${linea("compra")}" fill="none" stroke="#f47b20" stroke-width="3.5" stroke-linejoin="round"/><text x="5" y="${H - 7}">Hoy</text><text x="${W - 5}" y="${H - 7}" text-anchor="end">${fin} años</text><g></g>`);
    const g = svg.querySelector("g");
    const marca = (t) => {
      const q = L[t];
      const x = X(t);
      const lado = x > W * 0.6 ? "end" : x < W * 0.4 ? "start" : "middle";
      g.innerHTML = `<path d="M${x} 44V${H - 28}" stroke="#13262d" stroke-width="1.5"/>${[["compra", "#f47b20"], ["alquila", "#2f6f9f"]].map(([k, c]) => `<circle cx="${x}" cy="${Y(q[k])}" r="6" fill="${c}" stroke="#fff" stroke-width="3"/>`).join("")}<text class="dato" x="${x}" y="15" text-anchor="${lado}">${t ? `A los ${anios(t)}` : "Hoy"}</text><text x="${x}" y="35" text-anchor="${lado}">Comprar ${e0(q.compra)}, alquilar ${e0(q.alquila)}</text>`;
    };
    marca(elegido);
    tocar(svg, (x) => marca(Math.max(0, Math.min(fin, Math.round(((x - 5) / (W - 10)) * fin)))), () => marca(elegido));
    svg.setAttribute("aria-label", `Lo que tendrías comprando o alquilando. A los ${anios(elegido)}, ${e0(L[elegido].compra)} comprando y ${e0(L[elegido].alquila)} alquilando.`);
  }

  return { pintar, recuperar: (c) => (mio = !!c["co-alquiler"]) };
}
