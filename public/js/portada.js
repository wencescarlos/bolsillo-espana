import { alVer, contar, pon } from "./animar.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const lista = (l) => {
  const x = l.filter(Boolean);
  return x.length > 1 ? `${x.slice(0, -1).join(", ")} y ${x.at(-1)}` : x[0];
};
const PARTES = [
  ["para-ti", "Para ti", "#reparto"],
  ["irpf", "IRPF", "#irpf"],
  ["ss", "Seguridad Social", "#derechos"],
  ["otros", "Otros descuentos", "#nomina"],
];

export function crearPortada({ $, sueldo, recibo }) {
  let vista = "mes";
  let elegido = null;
  let columnas = [];

  $("corte").innerHTML = PARTES.map(([k]) => `<i data-k="${k}"><b></b></i>`).join("");
  $("partes").innerHTML = PARTES.map(([k, t, a]) => `<li data-k="${k}"><a href="${a}"><i></i><span><b>${t}</b><small></small></span><span class="cuanto"><strong></strong><small></small></span></a></li>`).join("");
  $("mil-monedas").innerHTML = "<i><b></b></i>".repeat(10);
  $("escalones").innerHTML = ["Cuestas a tu empresa", "Tu sueldo bruto", "Te llega limpio"].map((t) => `<li><span>${t}</span><strong></strong><i><b></b></i></li>`).join("");

  const mira = (k) => {
    for (const x of $("vivo").querySelectorAll("#corte>i,#partes>li")) x.classList.toggle("aparta", !!k && x.dataset.k !== k);
  };
  for (const x of $("vivo").querySelectorAll("#corte>i,#partes>li")) {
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

  const lugar = (e) => {
    const c = $("anio-vivo").getBoundingClientRect();
    return Math.max(0, Math.min(11, Math.floor(((e.clientX - c.left) / c.width) * 12)));
  };
  const elige = (i) => {
    elegido = i;
    pintarAnio();
  };
  $("anio-vivo").addEventListener("pointermove", (e) => elige(lugar(e)));
  $("anio-vivo").addEventListener("pointerdown", (e) => elige(lugar(e)));
  $("anio-vivo").addEventListener("pointerleave", () => elige(null));

  function pintarAnio() {
    const max = Math.max(...columnas.map((c) => c.base + c.extra + c.media), 1);
    const i = elegido ?? (columnas.some((c) => c.extra) ? 5 : 0);
    pon(
      $("anio-vivo"),
      columnas
        .map((c, k) => `<span class="${k === elegido ? "elegida" : ""}" style="--d:${k * 45}ms"><i style="height:${(c.extra / max) * 100}%"${c.extra ? "" : " hidden"}></i><i class="media" style="height:${(c.media / max) * 100}%"${c.media ? "" : " hidden"}></i><i class="base" style="height:${(c.base / max) * 100}%"></i><small>${MESES[k][0]}</small></span>`)
        .join(""),
    );
    const c = columnas[i];
    $("anio-vivo").classList.toggle("mirando", elegido !== null);
    const cuando = elegido !== null ? MESES[i] : c.extra ? "Junio y diciembre" : "Cada mes";
    $("anio-dato").textContent = `${cuando}: ${e0(c.base + c.extra + c.media)}`;
    $("anio-detalle").textContent = c.extra || c.media ? `(${lista([`${e0(c.base)} del mes`, c.extra && `${e0(c.extra)} de extra`, c.media && `${e0(c.media)} de variables`])})` : "";
  }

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
      const fila = $("partes").querySelector(`[data-k="${k}"]`);
      fila.hidden = v < 0.005;
      const [que, cuanto] = fila.querySelectorAll("small");
      que.textContent = detalle[k];
      cuanto.textContent = `${N1.format(p)}\u00a0%`;
      contar(fila.querySelector("strong"), v, e0);
    }
    $("vivo-titulo").textContent = mes ? `De ${e0(total)} brutos al mes` : `De ${e0(total)} brutos al año`;
    $("corte").setAttribute("aria-label", `De ${e0(total)}, ${PARTES.filter(([k]) => valores[k] > 0.005).map(([k, t]) => `${t}: ${e0(valores[k])}`).join(", ")}.`);

    const extra = N.fija || (P.unidas ? N.extra / 2 : N.extra);
    const media = N.fija ? N.variables / 12 : 0;
    columnas = MESES.map((_, i) => ({ base: Math.max(0, m.neto), extra: i === 5 || i === 11 ? extra : 0, media }));
    pintarAnio();
    $("anio-vivo").setAttribute("aria-label", `Cada mes te llegan ${e0(m.neto)}${extra ? `, y en junio y diciembre ${e0(m.neto + extra)}` : ""}${media ? `. Además, unos ${e0(media)} al mes de variables, de media` : ""}.`);
    $("anio-nota").textContent = media ? `Tus variables, ${e0(N.variables)} netos al año, salen repartidas por igual porque no sabemos en qué meses las cobras.` : P.unidas ? "Tus extras y variables se ponen a medias en junio y diciembre, como ejemplo. Pon en «Mis datos» lo que cobras en cada paga extra y las separo." : "";
    $("anio-claves").hidden = !media;
    $("anio-nota").hidden = !P.unidas;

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

  alVer($("corte"), () => $("vivo").classList.add("sale"));
  for (const x of $("vivo").querySelectorAll(".pieza")) alVer(x, () => x.classList.add("sale"));
  return { pintar };
}
