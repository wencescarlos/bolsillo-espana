import { DESPUES } from "./anios.js";
import { alVer, contar, pon } from "./animar.js";
import { MESES, crearMeses } from "./meses.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const PARTES = [
  ["para-ti", "Para ti", "#reparto"],
  ["irpf", "IRPF", "#irpf"],
  ["ss", "Seguridad Social", "#derechos"],
  ["otros", "Otros descuentos", "#nomina"],
];

const GASTAS = [
  ["casa", "Casa, luz y agua", ["casa", "hogar", "luz", "gas", "butano", "agua"], "#c4d4d7"],
  ["comida", "Comida", ["comida"], "#a6bcc2"],
  ["coche", "Coche y transporte", ["gasolina", "gasoleo", "coche", "transporte"], "#8aa5ad"],
  ["resto", "Todo lo demás", ["telefono", "seguros", "salud", "higiene", "estudios", "bares", "ropa", "ocio", "viajes"], "#728f97"],
];

export function loQueQueda(gastos, entra) {
  const partes = GASTAS.map(([k, t, l, c]) => [k, t, l.reduce((a, x) => a + (gastos[x] ?? 0), 0), c]);
  const gasta = partes.reduce((a, x) => a + x[2], 0);
  return { partes, gasta, queda: entra - gasta };
}

export function crearPortada({ $, sueldo, recibo, simulado }) {
  let vista = "mes";
  const pintarAnio = crearMeses($("anio-vivo"), $("anio-dato"), $("anio-detalle"));

  $("corte").innerHTML = PARTES.map(([k]) => `<i data-k="${k}"><b></b></i>`).join("");
  $("porciones").innerHTML = PARTES.map(([k, t, a]) => `<li data-k="${k}"><a href="${a}"><i></i><span><b>${t}</b><small></small></span><span class="cuanto"><strong></strong><small></small></span></a></li>`).join("");
  $("mil-monedas").innerHTML = "<i><b></b></i>".repeat(10);
  $("escalones").innerHTML = ["Cuestas a tu empresa", "Tu sueldo bruto", "Te llega limpio"].map((t) => `<li><span>${t}</span><strong></strong><i><b></b></i></li>`).join("");

  const mira = (k) => {
    for (const x of $("vivo").querySelectorAll("#corte>i,#porciones>li")) x.classList.toggle("aparta", !!k && x.dataset.k !== k);
  };
  for (const x of $("vivo").querySelectorAll("#corte>i,#porciones>li")) {
    x.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && mira(x.dataset.k));
    x.addEventListener("pointerleave", () => mira(null));
    x.addEventListener("focusin", (e) => e.target.matches(":focus-visible") && mira(x.dataset.k));
    x.addEventListener("focusout", () => mira(null));
  }
  addEventListener("hashchange", () => mira(null));
  $("vista-vivo").addEventListener("input", (e) => {
    e.stopPropagation();
    vista = e.target.value;
    pintar();
  });

  function pintar() {
    const N = sueldo();
    const P = N.perfil;
    const hay = N.bruto > 0;
    $("vivo").hidden = !hay;
    if (!hay) return;
    const m = recibo(N.bruto, P);
    const mes = vista === "mes";
    const aparte = mes ? m : N;
    const flexible = N.fuera ? 0 : aparte.flexible;
    const total = mes ? m.salario - (N.fuera ? m.flexible : 0) : N.escrito;
    const nombres = [["flexible", "flexible"], ["plan", "plan de empresa"], ["sindicato", "sindicato"]].filter(([k]) => (k === "flexible" ? flexible : aparte[k]) > 0).map((x) => x[1]).join(", ");
    const valores = {
      "para-ti": mes ? m.neto : N.neto,
      irpf: mes ? m.irpf + m.aCuenta : N.irpf,
      ss: aparte.ss,
      otros: flexible + aparte.plan + aparte.sindicato,
    };
    const detalle = {
      "para-ti": mes ? "Lo que llega al banco en un mes normal" : "Lo que llega al banco en todo el año",
      irpf: `Te retienen el ${N2.format(N.tipo)}\u00a0%`,
      ss: "Paro, pensión, bajas y sanidad",
      otros: nombres ? nombres[0].toUpperCase() + nombres.slice(1) : "",
    };
    for (const [k] of PARTES) {
      const v = Math.max(0, valores[k]);
      const p = (v / total) * 100;
      const trozo = $("corte").querySelector(`[data-k="${k}"]`);
      trozo.style.flexGrow = v / total;
      trozo.classList.toggle("nada", v < 0.005);
      trozo.firstElementChild.textContent = p >= 12 ? `${N0.format(p)}\u00a0%` : "";
      const fila = $("porciones").querySelector(`[data-k="${k}"]`);
      fila.hidden = v < 0.005;
      const [que, cuanto] = fila.querySelectorAll("small");
      que.textContent = detalle[k];
      cuanto.textContent = `${N1.format(p)}\u00a0%`;
      contar(fila.querySelector("strong"), v, e0);
    }
    $("vivo-titulo").textContent = mes ? `De ${e0(total)} brutos al mes` : `De ${e0(total)} brutos al año`;
    $("corte").setAttribute("aria-label", `De ${e0(total)}, ${PARTES.filter(([k]) => valores[k] > 0.005).map(([k, t]) => `${t}: ${e0(valores[k])}`).join(", ")}.`);

    const mil = Math.max(0, Math.min(1000, N.sube));
    contar($("mil"), mil, e0);
    [...$("mil-monedas").children].forEach((x, i) => {
      x.style.setProperty("--d", `${i * 60}ms`);
      x.firstElementChild.style.width = `${Math.max(0, Math.min(1, mil / 100 - i)) * 100}%`;
    });
    const coste = N.bruto + N.especie + N.empresa;
    [coste, N.escrito, N.neto].forEach((v, i) => {
      const x = $("escalones").children[i];
      contar(x.querySelector("strong"), v, e0);
      x.querySelector("i b").style.width = `${(v / coste) * 100}%`;
    });
  }

  function anio() {
    const N = sueldo();
    const P = N.perfil;
    if (!(N.bruto > 0)) return;
    const S = simulado();
    const m = recibo(N.bruto, P);
    const extra = N.fija || (P.unidas ? N.extra / 2 : N.extra);
    const media = N.fija ? N.variables / 12 : 0;
    const columnas = MESES.map((_, i) => ({ base: Math.max(0, m.neto), extra: i === 5 || i === 11 ? extra : 0, media }));
    if (S) pintarAnio(S.meses, S.rotulo);
    else pintarAnio(columnas, extra ? [5, "Junio y diciembre"] : [0, "Cada mes"]);
    const hay = S?.claves ?? { base: true, extra: extra > 0, bono: false, media: media > 0 };
    for (const li of $("anio-claves").children) li.hidden = !hay[li.dataset.k];
    $("anio-claves").hidden = !hay.media && !hay.bono;
    $("anio-vivo").setAttribute("aria-label", S ? S.frase : `Cada mes te llegan ${e0(m.neto)}${extra ? `, y en junio y diciembre ${e0(m.neto + extra)}` : ""}${media ? `. Además, unos ${e0(media)} al mes de variables, de media` : ""}.`);
    $("anio-nota").textContent = S ? (S.exacto ? "Son los brutos que has puesto en cada mes, ya con descuentos." : S.claves.media ? "Lo que no tiene un mes elegido sale repartido por igual en los 12." : "") : media ? `Tus variables, ${e0(N.variables)} netos al año, salen repartidas por igual porque no sabemos en qué meses las cobras. Apúntalas en «Simula tu ${DESPUES}» y saldrán en su mes.` : P.unidas ? "Tus extras y variables se ponen a medias en junio y diciembre, como ejemplo. Pon en «Mis datos» lo que cobras en cada paga extra y las separo." : "";
    $("anio-nota").hidden = !$("anio-nota").textContent;
  }

  function queda({ gastos, otros, mios, faltan }) {
    const N = sueldo();
    if (!(N.bruto > 0)) return;
    const entra = N.mes + otros;
    for (const id of ["queda", "queda-lista", "queda-nota"]) $(id).hidden = !mios;
    $("queda-boton").textContent = mios ? "Cambiar mis gastos" : "Poner mis gastos";
    if (!mios) {
      $("queda-titulo").textContent = "¿Y cuánto te queda después de gastos?";
      $("queda-texto").textContent = `Entran ${e0(entra)} netos al mes${N.perfil.pagas > 12 || N.variables > 0 ? ", repartiendo el año entre 12" : ""}. Pon lo que gastas y te digo lo que te queda. Solo cuenta lo que escribas tú.`;
      return;
    }
    const Q = loQueQueda(gastos, entra);
    const base = Math.max(entra, Q.gasta) || 1;
    const filas = [...(Q.queda > 0.5 ? [["queda", "Te queda", Q.queda, "var(--c1)"]] : []), ...Q.partes].filter((x) => x[2] > 0.5);
    $("queda-titulo").textContent = Q.queda >= 0 ? `Después de gastos te quedan ${e0(Q.queda)} al mes` : `Gastas ${e0(-Q.queda)} más de lo que entra al mes`;
    const irregular = N.perfil.pagas > 12 || N.variables > 0;
    const normal = N.paga + otros - Q.gasta;
    $("queda-texto").textContent = `Entran ${e0(entra)} netos${irregular ? " de media, repartiendo el año entre 12" : ""}, y gastas ${e0(Q.gasta)}.${irregular ? ` En un mes normal, sin ${N.variables > 0 ? "extras ni variables" : "paga extra"}, ${normal >= 0 ? "te quedan" : "te faltan"} ${e0(Math.abs(normal))}.` : ""}`;
    pon($("queda"), filas.map(([, , v, c]) => `<i style="flex-grow:${v / base};background:${c}"><b>${v / base >= 0.12 ? `${N0.format((v / base) * 100)}\u00a0%` : ""}</b></i>`).join(""));
    $("queda").setAttribute("aria-label", filas.map(([, t, v]) => `${t}: ${e0(v)}`).join(", "));
    pon($("queda-lista"), filas.map(([k, t, v, c]) => `<li${k === "queda" ? ' class="suma"' : ""}><i style="background:${c}"></i>${t}<b>${e0(v)}</b></li>`).join(""));
    $("queda-nota").textContent = faltan ? `Cuenta ${mios === 1 ? "el gasto que has puesto" : `los ${mios} gastos que has puesto`}. ${faltan === 1 ? "Falta 1" : `Faltan ${faltan}`}, así que en realidad te quedará menos.` : "";
    $("queda-nota").hidden = !$("queda-nota").textContent;
  }

  alVer($("corte"), () => $("vivo").classList.add("sale"));
  for (const x of document.querySelectorAll(".pieza")) alVer(x, () => x.classList.add("sale"));
  return { pintar, anio, queda };
}
