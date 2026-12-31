import { pon } from "./animar.js";

const F = Infinity;
export const ITP = {
  "Andalucía": 7,
  "Aragón": [[400000, 8], [450000, 8.5], [500000, 9], [750000, 9.5], [F, 10]],
  "Asturias, Principado de": { unico: [[300000, 8], [500000, 9], [F, 10]] },
  "Balears, Illes": [[400000, 8], [600000, 9], [1000000, 10], [2000000, 12], [F, 13]],
  "Canarias": 6.5,
  "Cantabria": 9,
  "Castilla - La Mancha": 9,
  "Castilla y León": [[250000, 8], [F, 10]],
  "Cataluña": [[600000, 10], [900000, 11], [1500000, 12], [F, 13]],
  "Comunitat Valenciana": { unico: [[1000000, 9], [F, 11]] },
  "Extremadura": [[360000, 8], [600000, 10], [F, 11]],
  "Galicia": 8,
  "Madrid, Comunidad de": 6,
  "Murcia, Región de": 7.75,
  "Navarra, Comunidad Foral de": 6,
  "País Vasco": 4,
  "Rioja, La": 7,
  "Ceuta": 3,
  "Melilla": 3,
};
const AJD = {
  "Andalucía": 1.2, "Aragón": 1.5, "Asturias, Principado de": 1.2, "Balears, Illes": { unico: [[1000000, 1.5], [F, 2]] }, "Canarias": 1, "Cantabria": 1.5, "Castilla - La Mancha": 1.5,
  "Castilla y León": 1.5, "Cataluña": 1.5, "Comunitat Valenciana": 1.4, "Extremadura": 1.5, "Galicia": 1.5, "Madrid, Comunidad de": { unico: [[120000, 0.4], [180000, 0.5], [F, 0.75]] },
  "Murcia, Región de": 1.5, "Navarra, Comunidad Foral de": 0.5, "País Vasco": 0, "Rioja, La": 1,
};

const N0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
const N2 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const pc = (v) => `${N2.format(v)}\u00a0%`;

export function impuesto(regla, precio) {
  if (typeof regla === "number") return (precio * regla) / 100;
  if (regla.unico) return (precio * regla.unico.find(([h]) => precio <= h)[1]) / 100;
  let suma = 0;
  let desde = 0;
  for (const [h, t] of regla) {
    if (precio <= desde) break;
    suma += ((Math.min(precio, h) - desde) * t) / 100;
    desde = h;
  }
  return suma;
}

export function gastosCompra({ precio, comunidad, nueva = false, tipo = null, prestamo = true }) {
  const seNueva = nueva && AJD[comunidad] != null;
  const partes = [];
  if (seNueva) {
    const isla = comunidad === "Canarias";
    partes.push([isla ? "IGIC" : "IVA", (precio * (isla ? 7 : 10)) / 100]);
    const ajd = tipo != null ? (precio * tipo) / 100 : impuesto(AJD[comunidad], precio);
    if (ajd > 0) partes.push(["Actos jurídicos documentados", ajd]);
  } else partes.push(["Impuesto de transmisiones", tipo != null ? (precio * tipo) / 100 : impuesto(ITP[comunidad], precio)]);
  const tributos = partes.reduce((a, x) => a + x[1], 0);
  partes.push(["Notaría", 500 + precio * 0.0018], ["Registro", 250 + precio * 0.0011], ["Gestoría", 400]);
  if (prestamo) partes.push(["Tasación", 400]);
  const total = partes.reduce((a, x) => a + x[1], 0);
  return { partes, tributos, total, parte: precio > 0 ? (total / precio) * 100 : 0, nueva: seNueva };
}

export function crearCompra({ $, numero, hipoteca, comunidad, comunidades }) {
  let mia = false;
  let tipoMio = false;
  const general = () => {
    tipoMio = false;
    $("gc-tipo").blur();
  };
  $("gc-comunidad").innerHTML = Object.entries(comunidades).map(([k, t]) => `<option value="${k}">${t}</option>`).join("");
  $("gc-comunidad").addEventListener("input", () => {
    mia = true;
    general();
  });
  $("gc-clase").addEventListener("input", general);
  $("gc-tipo").addEventListener("input", (e) => (tipoMio = e.target.value.trim() !== ""));

  function datos() {
    const H = hipoteca();
    if (!mia) $("gc-comunidad").value = comunidad();
    const c = $("gc-comunidad").value;
    const nueva = $("gc-clase").value === "nueva";
    const tipo = tipoMio ? Math.max(0, Math.min(25, numero($("gc-tipo").value))) : null;
    const prestamo = H.precio > H.entrada;
    return { H, c, nueva, tipo, prestamo, G: gastosCompra({ precio: H.precio, comunidad: c, nueva, tipo, prestamo }) };
  }

  function pintar() {
    const { H, c, nueva, tipo, prestamo, G } = datos();
    const listo = H.precio > 0;
    $("gc-datos").hidden = !listo;
    if (!listo) {
      $("compra-titulo").textContent = "Lo que cuesta comprar";
      $("compra-texto").textContent = "Escribe el precio de la casa.";
      return;
    }
    $("gc-tipo-rotulo").textContent = G.nueva ? "Actos jurídicos documentados" : "Impuesto de transmisiones";
    if (tipo == null && document.activeElement !== $("gc-tipo")) $("gc-tipo").value = N2.format((impuesto(G.nueva ? AJD[c] : ITP[c], H.precio) / H.precio) * 100);
    $("compra-titulo").textContent = `Comprar te costaría ${e0(G.total)} más`;
    const hace = H.precio * 0.2 + G.total;
    $("compra-texto").textContent = `Es un ${pc(Math.round(G.parte * 10) / 10)} del precio, en impuestos y gastos. Si el banco te presta el 80 %, necesitas ${e0(hace)} ahorrados: ${e0(H.precio * 0.2)} de entrada y ${e0(G.total)} de gastos.`;
    $("gc-aviso").hidden = !(nueva && !G.nueva);
    $("gc-partes").innerHTML = [["Precio de la casa", H.precio], ...G.partes].map(([t, v]) => `<li><span>${t}</span><b>${e0(v)}</b></li>`).join("") + `<li class="suma"><span>En total</span><b>${e0(H.precio + G.total)}</b></li>`;
    const lista = Object.keys(comunidades).filter((k) => !G.nueva || AJD[k] != null).map((k) => [k, gastosCompra({ precio: H.precio, comunidad: k, nueva: G.nueva, prestamo }).tributos]).sort((a, b) => a[1] - b[1]);
    const max = lista.at(-1)[1];
    $("gc-ranking-titulo").textContent = `Los impuestos de esta casa, en cada comunidad`;
    pon($("gc-ranking"), lista.map(([k, v]) => `<div class="mas${k === c ? " tuya" : ""}"><div>${comunidades[k]}</div><b>${e0(v)}</b><span><i style="width:${(v / max) * 100}%"></i></span></div>`).join(""));
  }

  return {
    pintar,
    parte: () => datos().G.parte,
    para: (precio, prestamo) => {
      const { c, nueva, tipo } = datos();
      return gastosCompra({ precio, comunidad: c, nueva, tipo, prestamo });
    },
    calculados: () => [...(mia ? [] : ["gc-comunidad"]), ...(tipoMio ? [] : ["gc-tipo"])],
    recuperar: (s) => {
      mia = !!s["gc-comunidad"];
      tipoMio = false;
    },
  };
}
