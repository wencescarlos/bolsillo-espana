import { lineas, mesCorto } from "./graficas.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const pc = (v) => `${v < 0 ? "−" : ""}${N1.format(Math.abs(v))}\u00a0%`;
const eur = (v) => `${N0.format(v)}\u00a0€`;
const mill = (v) => `${N1.format(v / 1e6)} mill.`;
const fecha = (t) => {
  const s = String(t).replace("Q", "T");
  if (/T/.test(s)) return `${s.slice(-1)}.º trim. ${s.slice(0, 4)}`;
  return s.length === 4 ? s : mesCorto(s);
};
const suma12 = (l) => l.slice(11).map((p, i) => [p[0], l.slice(i, i + 12).reduce((a, b) => a + b[1], 0)]);
const media4 = (l) => l.slice(3).map((p, i) => [p[0], l.slice(i, i + 4).reduce((a, b) => a + b[1], 0) / 4]);
const cambio = (l, n) => l.slice(n).map((p, i) => [p[0], (p[1] / l[i][1] - 1) * 100]);

export function crearPais({ $, D }) {
  let abierta = "pib";

  const fichas = () => {
    const P = D.pais;
    const E = D.europa;
    const L = [];
    const pon = (k, t, serie, formato, texto, ue) => serie?.length > 1 && L.push({ k, t, serie, formato, texto, ue });
    if (E) {
      pon("pib", "Crecimiento de la economía", E.pib.es, pc, "Cuánto ha crecido el PIB en un año, descontando la subida de los precios.", E.pib.ue);
      pon("paro", "Paro", E.paro.es, pc, "Personas sin empleo de cada 100 que trabajan o buscan trabajo. Es el dato de Eurostat, que puede variar unas décimas del que da el INE.", E.paro.ue);
      pon("jovenes", "Paro de menores de 25", E.jovenes.es, pc, "De cada 100 jóvenes que trabajan o buscan trabajo, cuántos no lo encuentran.", E.jovenes.ue);
      pon("precios", "Subida de los precios", E.precios.es, pc, "IPC armonizado: la medida que permite comparar países. Por eso puede variar un poco del IPC español.", E.precios.ue);
      pon("vivienda", "Subida de la vivienda", E.vivienda.es, pc, "Cuánto ha subido en un año el precio de compra, según Eurostat. El Ministerio de Vivienda usa tasaciones y le sale algo distinto.", E.vivienda.ue);
    }
    if (P) {
      const anual = media4(P.sueldo).map(([t, v]) => [t, v * 12]);
      pon("sueldo", "Sueldo medio bruto al año", anual, eur, "Media de los últimos cuatro trimestres, con pagas extra y contando las jornadas parciales. Sale de la encuesta a empresas del INE, distinta de la que usa «Compárate», y por eso no coincide.");
      const I = D.ipc?.partidas.general.indice;
      if (I) {
        const indice = (t) => {
          const m = +t.slice(-1) * 3;
          const v = [m - 2, m - 1, m].map((x) => I.find(([y]) => y === `${t.slice(0, 4)}-${String(x).padStart(2, "0")}`)?.[1]).filter(Boolean);
          return v.reduce((a, b) => a + b, 0) / v.length;
        };
        const real = P.sueldo.map(([t, v]) => [t, v / indice(t)]).filter(([, v]) => Number.isFinite(v));
        pon("real", "Poder de compra de los sueldos", cambio(media4(real), 4), pc, "Cambio en un año del sueldo medio, descontando la inflación. Si es positivo, los sueldos suben más que los precios.");
      }
    }
    if (E) {
      pon("deuda", "Deuda pública", E.deuda.es, pc, "Lo que deben las administraciones, comparado con lo que produce el país en un año.", E.deuda.ue);
      pon("deficit", "Saldo de las cuentas públicas", E.deficit.es, pc, "Diferencia entre lo que ingresan y gastan las administraciones, en porcentaje del PIB. En negativo, gastan más de lo que ingresan.", E.deficit.ue);
      pon("ahorro", "Ahorro de los hogares", E.ahorro.es, pc, "Parte de los ingresos que las familias no gastan.", E.ahorro.ue);
    }
    if (P) {
      pon("consumo", "Gasto de los hogares", P.consumo, pc, "Cuánto ha crecido en un año, descontando la subida de los precios.");
      pon("inversion", "Inversión", P.inversion, pc, "Gasto en maquinaria, edificios o tecnología. Cambio en un año, descontando la subida de los precios.");
      pon("turistas", "Turistas en 12 meses", suma12(P.turistas), mill, "Turistas extranjeros que han llegado en los últimos 12 meses.");
      pon("ventas", "Casas vendidas en 12 meses", suma12(P.ventas), (v) => N0.format(v), "Compraventas de vivienda inscritas en los registros en los últimos 12 meses.");
      const n = suma12(P.hipotecas);
      const i = suma12(P.importe);
      pon("hipoteca", "Hipoteca media", n.map(([t, v], j) => [t, (i[j][1] / v) * 1000]), eur, "Importe medio de las hipotecas sobre vivienda, en los últimos 12 meses.");
    }
    if (D.euribor) pon("euribor", "Euríbor a un año", D.euribor.mensual.slice(-120), (v) => `${N2.format(v)}\u00a0%`, "El interés que marca la cuota de las hipotecas variables.");
    return L;
  };

  function mini(s) {
    const v = s.serie.slice(-40).map((p) => p[1]);
    const a = Math.min(...v);
    const b = Math.max(...v);
    const d = v.map((y, i) => `${i ? "L" : "M"}${((i / (v.length - 1)) * 96 + 2).toFixed(1)} ${(28 - ((y - a) / (b - a || 1)) * 24).toFixed(1)}`).join("");
    return `<svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
  }

  function resumen() {
    const E = D.europa;
    if (!E) return "Los grandes números del país, con su historia.";
    const u = (s) => s.at(-1)[1];
    const par = (k) => {
      const ue = E[k].ue.at(-1);
      return [E[k].es.find(([t]) => t === ue[0])?.[1] ?? u(E[k].es), ue[1]];
    };
    const [a, b] = par("pib");
    const [c, d] = par("paro");
    const [e, f] = par("precios");
    const [g, h] = par("deuda");
    const cmp = (x, y, mas, menos, igual) => (Math.abs(x - y) < 0.05 ? igual : x > y ? mas : menos);
    return `España ${cmp(a, b, "crece más", "crece menos", "crece igual")} que la media de la Unión Europea (${pc(a)} frente a ${pc(b)}). Tiene ${cmp(c, d, "más", "menos", "el mismo")} paro (${pc(c)} y ${pc(d)}), los precios suben ${cmp(e, f, "más", "menos", "igual")} (${pc(e)} y ${pc(f)}) y la deuda pública es ${cmp(g, h, "mayor", "menor", "igual")} (${pc(g)} y ${pc(h)} del PIB).`;
  }

  function pintar() {
    if (!D.pais && !D.europa) return;
    const L = fichas();
    const s = L.find((x) => x.k === abierta) ?? L[0];
    $("pais-texto").textContent = resumen();
    $("indicadores").innerHTML = L.map((x) => {
      const [t, v] = x.serie.at(-1);
      const ue = x.ue?.at(-1);
      return `<button type="button" data-k="${x.k}" aria-pressed="${x.k === s.k}"><span>${x.t}</span><b>${x.formato(v)}</b>${mini(x)}<small>${fecha(t)}${ue ? `. UE: ${x.formato(ue[1])}` : ""}</small></button>`;
    }).join("");
    $("indicador-titulo").textContent = s.t;
    $("indicador-texto").textContent = s.texto;
    $("indicador-ue").hidden = !s.ue;
    $("indicador").setAttribute("aria-label", `${s.t}: ${s.formato(s.serie.at(-1)[1])} en ${fecha(s.serie.at(-1)[0])}`);
    lineas($("indicador"), { puntos: s.serie, otra: s.ue, formato: s.formato, color: "#a84600", etiqueta: fecha, cero: Math.min(...s.serie.map((p) => p[1])) < 0 });
  }
  $("indicadores").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    abierta = b.dataset.k;
    pintar();
    $("indicadores").querySelector(`[data-k="${abierta}"]`).focus({ preventScroll: true });
  });
  return pintar;
}
