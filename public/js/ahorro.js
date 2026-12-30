import { GASTOS } from "./gastos.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const pc = (v) => `${N1.format(v)}\u00a0%`;

export function plazo(meta, inicial, mes, interes) {
  if (inicial >= meta) return 0;
  if (mes <= 0) return Infinity;
  const i = Math.pow(1 + interes / 100, 1 / 12) - 1;
  let s = inicial;
  let n = 0;
  while (s < meta && n < 1200) {
    s = s * (1 + i) + mes;
    n++;
  }
  return n < 1200 ? n : Infinity;
}

export function proyeccion(inicial, mes, interes, inflacion, anios) {
  const i = Math.pow(1 + interes / 100, 1 / 12) - 1;
  const p = Math.pow(1 + inflacion / 100, 1 / 12) - 1;
  const l = [{ m: 0, saldo: inicial, puesto: inicial, real: inicial }];
  for (let m = 1; m <= anios * 12; m++) {
    const saldo = l[m - 1].saldo * (1 + i) + mes;
    l.push({ m, saldo, puesto: inicial + mes * m, real: saldo / Math.pow(1 + p, m) });
  }
  return l;
}

export const duracion = (n) => {
  if (n === 0) return "ya lo tienes";
  if (!Number.isFinite(n)) return "sin plazo por ahora";
  const a = Math.floor(n / 12);
  const m = n % 12;
  return [a && `${a} ${a === 1 ? "año" : "años"}`, m && `${m} ${m === 1 ? "mes" : "meses"}`].filter(Boolean).join(" y ");
};

export function crearAhorro({ $, D, numero, sueldo, gastos, medias, sinPoner, otros, entrada }) {
  const n = (id) => Math.max(0, Math.min(1e8, numero($(id).value)));

  function pintarFuturo(mes) {
    const interes = Math.min(15, n("interes-ahorro"));
    const inflacion = Math.min(15, n("inflacion-ahorro"));
    const anios = +$("anios-ahorro").value;
    const inicial = n("ahorrado");
    const aporta = Math.max(0, mes);
    const L = proyeccion(inicial, aporta, interes, inflacion, anios);
    const f = L.at(-1);
    $("anios-valor").textContent = `${anios} ${anios === 1 ? "año" : "años"}`;
    $("futuro-titulo").textContent = `En ${anios} ${anios === 1 ? "año" : "años"} tendrías ${e0(f.saldo)}`;
    $("futuro-texto").textContent = `Guardando ${e0(aporta)} al mes, ${$("ahorrado").value.trim() ? "y contando lo que ya tienes" : "empezando de cero"}, habrías puesto ${e0(f.puesto)}${f.saldo - f.puesto > 1 ? ` y ganado ${e0(f.saldo - f.puesto)} de intereses` : ""}. Con una inflación del ${pc(inflacion)}, podrías comprar lo que hoy compras con ${e0(f.real)}. Es una cuenta sencilla, sin impuestos y guardando siempre lo mismo. En Futuro, «Año a año», tienes otra más completa, y por eso no coinciden.`;
    const svg = $("futuro");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const max = Math.max(f.saldo, f.puesto, 1) * 1.05;
    const X = (m) => 4 + (m / f.m) * (W - 8);
    const Y = (v) => H - 28 - (v / max) * (H - 62);
    const camino = (k) => L.filter((_, i) => i % Math.max(1, Math.round(L.length / 120)) === 0 || i === L.length - 1).map((q, i) => `${i ? "L" : "M"}${X(q.m).toFixed(1)} ${Y(q[k]).toFixed(1)}`).join("");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `<path d="${camino("saldo")}L${X(f.m)} ${Y(0)}L${X(0)} ${Y(0)}z" fill="#f47b20"/><path d="${camino("puesto")}L${X(f.m)} ${Y(0)}L${X(0)} ${Y(0)}z" fill="#17765a"/><path d="${camino("real")}" fill="none" stroke="#13262d" stroke-width="3" stroke-dasharray="7 5"/><text x="4" y="${H - 7}">Hoy</text><text x="${W - 4}" y="${H - 7}" text-anchor="end">${anios} ${anios === 1 ? "año" : "años"}</text><text class="dato" x="${W - 4}" y="16" text-anchor="end">${e0(f.saldo)}</text>`;
    svg.setAttribute("aria-label", $("futuro-titulo").textContent);
  }

  return function pintar() {
    const N = sueldo();
    const g = gastos();
    const M = medias() ?? g;
    const extra = otros();
    const entra = N.mes + extra;
    const suma = (t) => GASTOS.filter((x) => x[4] === t).reduce((a, [k]) => a + g[k], 0);
    const necesidad = suma("necesidad");
    const gusto = suma("gusto");
    const total = necesidad + gusto;
    const mes = entra - total;
    const nacional = D.europa?.ahorro.es.at(-1)[1];
    const conExtras = N.perfil.pagas > 12;
    const normal = N.paga + extra - total;

    const faltan = sinPoner().length;
    const sabe = $("ahorrado").value.trim() !== "";
    $("ahorro-titulo").textContent = !N.bruto ? "Cuánto puedes ahorrar" : !total ? "Pon tus gastos y verás cuánto puedes ahorrar" : mes >= 0 ? `Podrías ahorrar ${e0(mes)} al mes` : `Te faltan ${e0(-mes)} para cuadrar el mes`;
    $("ahorro-texto").textContent = !N.bruto
      ? "Pon tu sueldo en «Mis datos»."
      : !total
      ? `Entran ${e0(entra)} netos al mes${conExtras ? ", con las extras repartidas" : ""}. Falta saber lo que gastas.`
      : `Entran ${e0(entra)} netos al mes${conExtras ? ", con las extras repartidas," : ""} y gastas ${e0(total)}. ${
          mes >= 0
            ? `Ahorras el ${pc((mes / entra) * 100)} de lo que entra${nacional ? `; la media de los hogares españoles es el ${pc(nacional)}` : ""}. Son ${e0(mes * 12)} al año.`
            : "Abajo tienes dónde es más fácil ajustar."
        }${conExtras ? ` En un mes normal ${normal >= 0 ? `te sobran ${e0(normal)}` : `te faltan ${e0(-normal)}`} y cada extra suma ${e0(N.extra)}.` : ""}${faltan ? ` ${faltan === 1 ? "Falta 1 gasto" : `Faltan ${faltan} gastos`} por poner, así que en realidad será menos.` : ""}`;

    const pct = (v) => (entra ? (v / entra) * 100 : 0);
    const fila = (t, v, regla, color) => `<div class="regla"><div>${t}</div><b>${e0(v)}</b><span><i style="width:${Math.max(0, Math.min(100, pct(v)))}%;background:${color}"></i><em style="left:${regla}%"></em></span><small>${pc(pct(v))}. La regla dice ${regla} %, unos ${e0((entra * regla) / 100)}</small></div>`;
    $("reglas").innerHTML = !total ? "<p class=\"nota\">Pon tus gastos para verla con tus números.</p>" : N.bruto ? fila("Lo necesario", necesidad, 50, "#2f6f9f") + fila("Lo que te gusta", gusto, 30, "#b84f4f") + fila("Ahorro", Math.max(0, mes), 20, "#17765a") : "";

    const guardado = n("ahorrado");
    const cubre = total ? guardado / total : 0;
    $("colchon-titulo").textContent = !total ? "Tu colchón" : !sabe ? "Escribe lo que tienes ahorrado y te digo cuánto cubre" : cubre >= 0.1 ? `Tus ahorros cubren ${N1.format(cubre)} ${Math.abs(cubre - 1) < 0.05 ? "mes" : "meses"} de gastos` : "Empieza por un colchón";
    const interes = Math.min(15, n("interes-ahorro"));
    const llegar = (v) => {
      if (guardado >= v) return "Ya lo tienes";
      const t = plazo(v, guardado, mes, interes);
      if (t <= 240) return `Te faltan ${duracion(t)}`;
      const i = Math.pow(1 + interes / 100, 1 / 12) - 1;
      const crece = Math.pow(1 + i, 120);
      const hace = i ? ((v - guardado * crece) * i) / (crece - 1) : (v - guardado) / 120;
      return hace > 0 ? `Con ${e0(hace)} al mes la tendrías en 10 años` : "Con los intereses llegas en menos de 10 años";
    };
    const metas = [
      ["Colchón de 3 meses", total * 3],
      ["Colchón de 6 meses", total * 6],
      ["Entrada y gastos de una casa", entrada()],
      ["Tu meta", n("meta")],
    ].filter(([, v]) => v > 0);
    for (const id of ["recorte-titulo", "futuro-titulo"]) $(id).closest("details").hidden = !total;
    $("metas").innerHTML = !sabe || !total ? "" : metas.map(([t, v]) => `<div class="mas"><div>${t}<small>${llegar(v)}</small></div><b>${e0(v)}</b><span><i style="width:${Math.min(100, (guardado / v) * 100)}%"></i></span></div>`).join("");

    const exceso = GASTOS.map(([k, t]) => [k === "casa" ? "Vivienda" : t, g[k] - (M[k] ?? g[k]), g[k]]).filter((x) => x[1] >= 10).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const flexibles = ["comida", "bares", "telefono", "seguros", "ropa", "ocio", "viajes", "luz", "gasolina", "gasoleo"].map((k) => [GASTOS.find((x) => x[0] === k)[1], g[k] * 0.15]).filter((x) => x[1] >= 1).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const posible = flexibles.reduce((a, x) => a + x[1], 0);
    const max = flexibles[0]?.[1] ?? 1;
    $("recorte-titulo").textContent = `Con un 15 % menos ahorrarías ${e0(posible)} más al mes`;
    $("recorte-texto").textContent = `Son ${e0(posible * 12)} al año, recortando solo en lo que ves aquí.${exceso.length ? ` Frente a un hogar como el tuyo, gastas más en: ${exceso.map(([t, v]) => `${t.toLowerCase()} (+${e0(v)})`).join(", ")}.` : ""}`;
    $("recortes").innerHTML = flexibles.map(([t, v]) => `<div class="mas menos"><div>${t}</div><b>+${e0(v)}</b><span><i style="width:${(v / max) * 100}%"></i></span></div>`).join("");
    pintarFuturo(mes);
  };
}
