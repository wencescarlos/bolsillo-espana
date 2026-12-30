import { REGLAS, retencion } from "./fiscal.js";
import { pon, tocar } from "./animar.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const pc = (v, f = N1) => `${f.format(v)}\u00a0%`;

export const CUANTIAS = { anio: 2027, maxima: 3481, minima: 1019, minimaConyuge: 1434.9, noContributiva: 717.5, baseMinima: 1424.5 };
export const ANTICIPO = [
  [38.5, [3.26, 3.38, 3.52, 3.67, 3.83, 4, 4.19, 4.4, 4.63, 4.89, 5.18, 5.5, 5.87, 6.29, 6.77, 7.33, 8, 8.8, 9.78, 11, 12.57, 14.67, 17.6, 21]],
  [41.5, [3.11, 3.23, 3.36, 3.5, 3.65, 3.82, 4, 4.2, 4.42, 4.67, 4.94, 5.25, 5.6, 6, 6.46, 7, 7.64, 8.4, 9.33, 10.5, 12, 14, 16.5, 19]],
  [44.5, [2.96, 3.08, 3.2, 3.33, 3.48, 3.64, 3.81, 4, 4.21, 4.44, 4.71, 5, 5.33, 5.71, 6.15, 6.67, 7.27, 8, 8.89, 10, 11.43, 13.33, 15, 17]],
  [Infinity, [2.81, 2.92, 3.04, 3.16, 3.3, 3.45, 3.62, 3.8, 4, 4.22, 4.47, 4.75, 5.07, 5.43, 5.85, 6.33, 6.91, 7.6, 8.4, 9.2, 10, 11, 12, 13]],
];

export function porcentaje(cotizados) {
  const m = Math.floor((cotizados - 15) * 12 + 1e-6);
  if (m < 0) return 0;
  return Math.min(100, 50 + Math.min(248, m) * 0.19 + Math.max(0, Math.min(264, m) - 248) * 0.18);
}

export function edadOrdinaria(edad, cotizados, ritmo = 1) {
  const llega = edad + Math.max(0, 38.5 - cotizados) / ritmo;
  return Math.max(edad, Math.max(65, Math.min(67, llega)));
}

export function jubilacion({ edad, cotizados, antes, sueldoEn, cuando = 0, precios = 2, este = 2026, conyuge = false, ritmo = 1 }) {
  const crece = 1 + precios / 100;
  const ordinaria = edadOrdinaria(edad, cotizados, ritmo);
  const retiro = Math.max(edad, ordinaria + cuando / 12);
  const m = Math.round((retiro - edad) * 12);
  const adelanto = Math.max(0, Math.round((ordinaria - retiro) * 12));
  const demora = Math.max(0, Math.floor(retiro - ordinaria + 1e-6));
  const total = cotizados + Math.floor(m * ritmo + 1e-6) / 12;
  const anio = este + Math.round(m / 12);
  const hoy = crece ** (CUANTIAS.anio - este);
  const topeBase = (t) => REGLAS[Math.max(2026, este)].baseMaxima * 1.012 ** Math.min(Math.max(0, t / 12), 2050 - este);
  let huecos = 0;
  const bases = Array.from({ length: 348 }, (_, i) => {
    const k = i + 1;
    const t = m - k;
    let v;
    const trabaja = t >= 0 && Math.floor((t + 1) * ritmo + 1e-6) > Math.floor(t * ritmo + 1e-6);
    if (trabaja) v = Math.min(sueldoEn(Math.floor(t / 12)) / 12, topeBase(t));
    else if (t < 0 && -t <= cotizados * 12) v = Math.min(antes / 12, REGLAS[Math.max(2026, este)].baseMaxima);
    else v = CUANTIAS.baseMinima * (++huecos <= 48 ? 1 : 0.5);
    return v / crece ** (Math.min(k, 24) / 12);
  });
  const paso = Math.max(0, Math.min(11, anio - 2026));
  const mejores = 302 + paso * 2;
  const suma = (l) => l.reduce((a, b) => a + b, 0);
  const nueva = suma(bases.slice(0, 304 + paso * 4).sort((a, b) => b - a).slice(0, mejores)) / ((mejores * 7) / 6);
  const clasica = anio <= 2040 ? suma(bases.slice(0, 300)) / 350 : 0;
  const reguladora = Math.max(nueva, clasica);
  const pct = porcentaje(total);
  const maxima = (CUANTIAS.maxima / hoy) * 1.00115 ** Math.max(0, Math.min(anio, 2050) - CUANTIAS.anio);
  const minima = (conyuge ? CUANTIAS.minimaConyuge : CUANTIAS.minima) / hoy;
  const entera = (reguladora * pct) / 100;
  const recorte = adelanto ? ANTICIPO.find(([h]) => total < h)[1][Math.min(24, adelanto) - 1] : 0;
  const extra = demora * 4;
  const conTope = Math.min(entera, maxima);
  let mes = Math.min(conTope * (1 - recorte / 100) * (1 + extra / 100), Math.max(maxima, topeBase(m)));
  const derecho = total >= 15;
  const puede = !adelanto || (total >= 35 && mes >= minima);
  const completada = derecho && !adelanto && mes < minima;
  if (!derecho) mes = CUANTIAS.noContributiva / hoy;
  else if (completada) mes = minima;
  return { ordinaria, retiro, m, adelanto, demora, total, anio, mejores, reguladora, clasica: clasica >= nueva, pct, entera, topada: entera > maxima + 0.01, maxima, minima, recorte, extra, derecho, puede, completada, mes, anual: mes * 14 };
}

export const netoPension = (anual, perfil) => anual - retencion(anual, { ...perfil, pension: true }).importe;

const edadTexto = (v) => {
  const a = Math.floor(v + 1e-6);
  const m = Math.round((v - a) * 12);
  return `${a} años${m ? ` y ${m} ${m === 1 ? "mes" : "meses"}` : ""}`;
};
const CUANDO = [[-24, "2 años antes"], [-12, "1 año antes"], [0, "A la edad normal"], [12, "1 año después"], [24, "2 años después"], [36, "3 años después"]];

export function crearPension({ $, numero, sueldo, gastos, supuestos }) {
  $("pension-limites").innerHTML = `<b>Hay un máximo y un mínimo.</b> En ${CUANTIAS.anio} son ${e0(CUANTIAS.maxima)} y ${e0(CUANTIAS.minima)} al mes, o ${N2.format(CUANTIAS.minimaConyuge)}\u00a0€ de mínimo con cónyuge a cargo.`;
  let mios = false;
  let antesMio = false;
  $("pension-cuando").innerHTML = CUANDO.map(([v, t]) => `<option value="${v}"${v ? "" : " selected"}>${t}</option>`).join("");
  const deEntrada = (edad) => {
    const desde = new Date($("entrada").value);
    const lleva = Number.isNaN(+desde) ? 0 : Math.floor((Date.now() - desde) / 31557600000);
    return Math.max(0, edad - 24, Math.min(lleva, edad - 16));
  };
  $("cotizados").addEventListener("input", () => (mios = $("cotizados").value.trim() !== ""));
  $("antes-ganabas").addEventListener("input", () => (antesMio = $("antes-ganabas").value.trim() !== ""));

  function datos() {
    const N = sueldo();
    const edad = N.perfil.edad;
    if (!mios && document.activeElement !== $("cotizados")) $("cotizados").value = deEntrada(edad);
    if (!antesMio && document.activeElement !== $("antes-ganabas")) $("antes-ganabas").value = N0.format(N.bruto);
    return {
      edad,
      cotizados: Math.max(0, Math.min(edad - 14, numero($("cotizados").value))),
      antes: Math.max(0, Math.min(1e7, numero($("antes-ganabas").value))),
      cuando: +$("pension-cuando").value,
      ritmo: +$("pension-ritmo").value / 100,
      conyuge: N.perfil.situacion === 2,
      este: new Date().getFullYear(),
    };
  }

  function pintar() {
    const N = sueldo();
    $("pension-datos").hidden = !N.bruto;
    if (!N.bruto) {
      datos();
      $("pension-titulo").textContent = "Tu pensión";
      $("pension-texto").textContent = "Pon tu sueldo en «Mis datos» para calcularla.";
      return;
    }
    const d = datos();
    const s = supuestos();
    const real = (1 + s.sueldo / 100) / (1 + s.precios / 100);
    const sueldoEn = (t) => N.bruto * real ** t;
    const caso = (c) => jubilacion({ ...d, cuando: c, sueldoEn, precios: s.precios });
    const J = caso(d.cuando);
    const perfil = { ...N.perfil, edad: Math.floor(J.retiro) };
    const neto = netoPension(J.anual, perfil) / 12;
    const g = Object.values(gastos()).reduce((a, b) => a + b, 0);

    $("pension-titulo").textContent = J.derecho ? `Tu pensión sería de ${e0(J.mes)} al mes` : "Todavía faltan años cotizados";
    $("pension-texto").textContent = J.derecho
      ? `En 14 pagas y en euros de hoy. Te jubilarías en ${d.este + Math.round(J.m / 12)}, con ${edadTexto(J.retiro)} y ${edadTexto(J.total)} cotizados. Netos serían unos ${e0(neto)} al mes, repartidos en 12${N.mes > 1 ? `, el ${N0.format((neto / N.mes) * 100)} % de lo que cobras hoy` : ""}.${N.mes > 1 && neto / N.mes > 0.92 ? " Sale tan alta porque supone toda la vida cotizada y porque la pensión no paga Seguridad Social." : ""}`
      : `Hacen falta 15 años cotizados y llegarías con ${edadTexto(J.total)}. Mientras tanto existe la pensión no contributiva, de ${e0(CUANTIAS.noContributiva)} al mes en ${CUANTIAS.anio}, para quien tiene pocos ingresos.`;
    $("pension-aviso").textContent = J.puede ? (J.completada && J.derecho ? "Tu cálculo queda por debajo de la pensión mínima, así que se completa hasta ella si no tienes otros ingresos altos." : "") : J.total < 35 ? "Para jubilarte antes por decisión propia necesitas 35 años cotizados. Con estos datos no podrías." : "No se puede adelantar si la pensión queda por debajo de la mínima. Con estos datos no podrías.";
    $("pension-aviso").hidden = !$("pension-aviso").textContent;

    $("pension-pasos").innerHTML = [
      ["Base reguladora", J.clasica ? "La media de tus últimos 25 años" : `La media de tus ${J.mejores} mejores meses`, `${e0(J.reguladora)}`],
      [`Por ${edadTexto(J.total)} cotizados`, "El 100 % se alcanza con 37 años", pc(J.pct, N2)],
      ...(J.topada ? [["Se aplica el máximo", "La pensión más alta que se puede cobrar", e0(J.maxima)]] : []),
      ...(J.recorte ? [[`Por adelantarla ${J.adelanto} meses`, "El recorte es para siempre", `−${pc(J.recorte, N2)}`]] : []),
      ...(J.extra ? [["Por esperar", "Un 4 % más por cada año completo", `+${pc(J.extra)}`]] : []),
      ...(J.completada ? [["Complemento hasta la mínima", "", e0(J.minima)]] : []),
      ["Pensión al mes", "14 pagas, antes de impuestos", e0(J.mes), 1],
    ].map(([t, x, v, f]) => `<li${f ? ' class="suma"' : ""}><span>${t}${x ? `<small>${x}</small>` : ""}</span><b>${v}</b></li>`).join("");

    const L = CUANDO.map(([c, t]) => [c, t, caso(c)]).filter(([c, , q], i, l) => i === l.findIndex((x) => Math.abs(x[2].retiro - q.retiro) < 0.01));
    const max = Math.max(...L.map((x) => x[2].mes), 1);
    pon($("pension-cuandos"), L.map(([c, t, q]) => `<div class="mas${c === d.cuando ? " tuya" : ""}"><div>${t}<small>${edadTexto(q.retiro)}${q.puede && q.derecho ? "" : ". Con tus datos no se puede"}</small></div><b>${q.puede && q.derecho ? e0(q.mes) : "–"}</b><span><i style="width:${q.puede && q.derecho ? (q.mes / max) * 100 : 0}%"></i></span></div>`).join(""));

    const falta = g - neto;
    const meses = J.m;
    const i = (1 + (s.interes / 100) * 0.81) / (1 + s.precios / 100);
    const im = i ** (1 / 12) - 1;
    const bolsa = Math.max(0, falta) * 240;
    const ahorra = meses > 0 ? (Math.abs(im) < 1e-9 ? bolsa / meses : (bolsa * im) / ((1 + im) ** meses - 1)) : 0;
    $("hueco-titulo").textContent = falta > 1 ? `Para vivir como ahora te faltarían ${e0(falta)} al mes` : "Tu pensión cubriría tus gastos de hoy";
    $("hueco-texto").textContent = falta > 1
      ? `Hoy gastas ${e0(g)} al mes y la pensión neta sería de ${e0(neto)}. ${meses > 11 ? `Guardando ${e0(ahorra)} al mes hasta entonces cubrirías la diferencia durante 20 años. ` : ""}Si para entonces tienes la casa pagada, necesitarás menos.`
      : `Hoy gastas ${e0(g)} al mes y la pensión neta sería de ${e0(neto)}: te sobrarían ${e0(-falta)}.`;
    pon($("hueco"), [[Math.min(neto, g), "#17765a", "#fff"], [Math.max(0, falta), "#e0a93b", "#13262d"], [Math.max(0, -falta), "#f47b20", "#13262d"]].filter((x) => x[0] > 0.5).map(([v, c, l]) => `<i style="flex:${(v / Math.max(neto, g)) * 100} 1 0;background:${c};color:${l}">${v / Math.max(neto, g) > 0.12 ? e0(v) : ""}</i>`).join(""));
    $("hueco").setAttribute("aria-label", `${$("hueco-titulo").textContent}.`);
    $("hueco-leyenda").innerHTML = [["#17765a", "Lo cubre la pensión"], falta > 1 ? ["#e0a93b", "Lo que falta"] : ["#f47b20", "Lo que sobra"]].map(([c, t]) => `<li><i style="background:${c}"></i>${t}</li>`).join("");
    curva(J);
  }

  function curva(J) {
    const svg = $("pension-curva");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const X = (a) => 5 + ((a - 10) / 32) * (W - 10);
    const Y = (v) => H - 28 - (v / 100) * (H - 78);
    const puntos = [];
    for (let a = 15; a <= 42; a += 0.25) puntos.push(`${X(a).toFixed(1)} ${Y(porcentaje(a)).toFixed(1)}`);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    pon(svg, `${[50, 100].map((v) => `<path d="M5 ${Y(v)}H${W - 5}" stroke="#cfdad8"/><text x="5" y="${Y(v) - 5}">${v} %</text>`).join("")}<path d="M${X(15)} ${Y(0)}L${puntos.join("L")}L${X(42)} ${Y(0)}z" fill="#17765a" opacity=".16"/><path d="M${puntos.join("L")}" fill="none" stroke="#17765a" stroke-width="3.5" stroke-linejoin="round"/><path d="M5 ${Y(0)}H${W - 5}" stroke="#cfdad8" stroke-width="1.5"/><text x="5" y="${H - 7}">10 años cotizados</text><text x="${W - 5}" y="${H - 7}" text-anchor="end">42 años</text><g></g>`);
    const grupo = svg.querySelector("g");
    const marca = (a) => {
      const x = X(a);
      const v = porcentaje(a);
      const lado = x > W * 0.6 ? "end" : x < W * 0.4 ? "start" : "middle";
      grupo.innerHTML = `<path d="M${x} 42V${H - 28}" stroke="#13262d" stroke-width="1.5"/><circle cx="${x}" cy="${Y(v)}" r="6" fill="#f47b20" stroke="#fff" stroke-width="3"/><text class="dato" x="${x}" y="15" text-anchor="${lado}">Con ${edadTexto(a)}: ${pc(v)}</text><text x="${x}" y="34" text-anchor="${lado}">${v ? `Serían ${e0(Math.min(J.maxima, (J.reguladora * v) / 100))} al mes` : "Aún no hay derecho a pensión"}</text>`;
    };
    const yo = Math.max(10, Math.min(42, J.total));
    marca(yo);
    tocar(svg, (x) => marca(Math.round(Math.max(10, Math.min(42, 10 + ((x - 5) / (W - 10)) * 32)) * 2) / 2), () => marca(yo));
    svg.setAttribute("aria-label", `Parte de la pensión que te corresponde según los años cotizados. Con ${edadTexto(J.total)}, el ${pc(J.pct)}.`);
  }

  function previsto() {
    const N = sueldo();
    const d = datos();
    const s = supuestos();
    const real = (1 + s.sueldo / 100) / (1 + s.precios / 100);
    const sueldoEn = (t) => N.bruto * real ** t;
    const caso = (c) => jubilacion({ ...d, cuando: c, sueldoEn, precios: s.precios });
    const J = caso(d.cuando);
    return { J: J.puede ? J : caso(0), sueldoEn };
  }

  return {
    pintar,
    datos,
    previsto,
    recuperar: (c) => {
      mios = !!c.cotizados && ![Math.max(0, c.edad - 24), deEntrada(+c.edad)].includes(+c.cotizados);
      antesMio = !!c["antes-ganabas"] && c["antes-ganabas"] !== c.cantidad;
    },
  };
}
