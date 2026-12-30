import { ANTES, DESPUES } from "./anios.js";
import { ESCALA, REGLAS, nomina, pasos, recibo, escala } from "./fiscal.js";
import { AUTONOMICAS, conRebaja, combinada, declaracion, esCiudad } from "./renta.js";
import { crearTramos } from "./tramos.js";
import { pintarCalendario } from "./flujo.js";
import { pon } from "./animar.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const e2 = (v) => `${N2.format(v)}\u00a0€`;
const pc = (v) => `${N1.format(v)}\u00a0%`;
const N02 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
const tp = (v) => `${N02.format(v)}\u00a0%`;
const mas = (v, f) => `${v > 0.005 ? "+" : v < -0.005 ? "−" : ""}${f(Math.abs(v))}`;

const C = { neto: "#f47b20", irpf: "#2f6f9f", ss: "#17765a", empresa: "#7fae9c", iva: "#e0a93b" };
const LINEAS = {
  comunes: ["Contingencias comunes", "Paga las pensiones, las bajas por enfermedad y los permisos por nacimiento."],
  mei: ["MEI", "Mecanismo de Equidad Intergeneracional. Va a la hucha de las pensiones y sube cada año hasta 2029."],
  desempleo: ["Desempleo", "Paga el paro."],
  formacion: ["Formación profesional", "Paga los cursos para trabajadores y personas en paro."],
  fogasa: ["Fogasa", "Paga salarios e indemnizaciones si la empresa no puede hacerlo."],
  solidaridad: ["Cuota de solidaridad", "Se aplica solo a la parte del sueldo que pasa de la base máxima. No da más pensión."],
};
const IVA = { comida: 8, luz: 21, gas: 21, butano: 21, agua: 10, gasolina: 21, gasoleo: 21, coche: 16, transporte: 10, telefono: 21, seguros: 6, salud: 4, higiene: 21, hogar: 21, bares: 10, ropa: 21, ocio: 18, viajes: 10 };
const DESTINOS = [
  ["Pensiones de jubilación y mayores", (g) => g.mayores],
  ["Sanidad", (g) => g.sanidad],
  ["Educación", (g) => g.educacion],
  ["Economía, transporte y empleo", (g) => g.economia],
  ["Administración y otros servicios", (g) => g.administracion - g.deuda],
  ["Enfermedad y discapacidad", (g) => g.enfermedad],
  ["Intereses de la deuda", (g) => g.deuda],
  ["Viudedad y orfandad", (g) => g.viudedad],
  ["Policía, justicia y bomberos", (g) => g.seguridad],
  ["Paro", (g) => g.paro],
  ["Cultura y deporte", (g) => g.cultura],
  ["Medio ambiente y basuras", (g) => g.ambiente],
  ["Familias e hijos", (g) => g.familia],
  ["Defensa", (g) => g.defensa],
  ["Vivienda y otras ayudas", (g) => g.vivienda + g.social - g.mayores - g.viudedad - g.paro - g.enfermedad - g.familia],
];

export function paroAlMes(N, parte = 0.7) {
  const h = Math.min(N.perfil.hijos, 2);
  const base = Math.min(N.bruto / 12, REGLAS[N.perfil.anio].baseMaxima);
  return Math.max(h ? 749 : 560, Math.min([1225, 1400, 1575][h], base * parte));
}

export function crearNomina({ $, D, sueldo, gastos, comunidad, nombres, numero }) {
  const pintarMasTramos = crearTramos({ $, nombres, numero });
  let prueba = null;
  let ultimo = 0;
  let vista = "mes";
  let tramos = "nomina";
  const abiertas = new Set();
  const pulsa = (id, cambia) =>
    $(id).addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      cambia(b.dataset.v);
      pintar();
      $(id).querySelector(`[data-v="${b.dataset.v}"]`)?.focus({ preventScroll: true });
    });
  pulsa("vista", (v) => (vista = v));
  pulsa("vista-tramos", (v) => (tramos = v));
  $("recibo").addEventListener(
    "toggle",
    (e) => {
      const k = e.target.dataset?.k;
      if (k) abiertas[e.target.open ? "add" : "delete"](k);
    },
    true,
  );

  const botones = (id, lista, activo) => ($(id).innerHTML = lista.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v === activo}">${t}</button>`).join(""));
  const barra = (id, trozos) => {
    const t = trozos.filter((x) => x[1] > 0.004);
    const s = t.reduce((a, x) => a + x[1], 0) || 1;
    pon($(id), t.map(([, v, c, l = "#fff"]) => `<i style="flex:${(v / s) * 100} 1 0;background:${c};color:${l}">${v / s > 0.1 ? `${N0.format((v / s) * 100)} %` : ""}</i>`).join(""));
    $(id).setAttribute("aria-label", t.map(([n, v]) => `${n}: ${e0(v)}`).join(", "));
    $(`${id}-leyenda`).innerHTML = t.map(([n, v, c]) => `<li><i style="background:${c}"></i>${n}<b>${e0(v)}</b></li>`).join("");
  };

  function pintarRecibo(N) {
    const P = N.perfil;
    const conExtra = P.pagas > 12;
    if ((vista === "extra" && !conExtra) || (vista === "variables" && !P.fija)) vista = "mes";
    botones("vista", [["mes", "Un mes"], ...(conExtra ? [["extra", P.unidas && !P.fija ? "Extras y variables" : "Paga extra"]] : []), ...(P.fija ? [["variables", "Variables"]] : []), ["anio", "Todo el año"]], vista);
    const m = recibo(N.bruto, P);
    const junta = P.unidas && !P.fija;
    const suelta = vista === "extra" || vista === "variables";
    const x = conExtra ? recibo(N.bruto, P, vista === "variables" ? "variables" : P.fija ? "fija" : true) : null;
    const anio = vista === "anio";
    const r = suelta ? x : m;
    const por = (v, w = 0) => (anio ? v * 12 + w * 2 : v);
    const flexible = anio ? N.flexible : r.flexible;
    const fuera = N.fuera ? flexible : 0;
    const bruto = (anio ? N.bruto : r.salario) - fuera;
    const irpf = anio ? N.irpf - N.aCuenta : r.irpf;
    const aparte = [
      ["flexible", "Retribución flexible", "seguro, comida, transporte, guardería…", flexible - fuera, "Es sueldo que recibes en servicios y no en dinero. No paga IRPF dentro de unos límites, pero sí cotiza a la Seguridad Social."],
      ["especie", "IRPF de lo que cobras en especie", `${N2.format(N.tipo)}\u00a0% de ${e2(anio ? N.especie : N.especie / 12)}`, anio ? N.aCuenta : r.aCuenta, "Lo que cobras en especie no llega al banco, pero también paga IRPF. Se descuenta del sueldo."],
      ["plan", "Tu parte del plan de pensiones", "de la empresa", anio ? N.plan : r.plan, "Lo que pones tú en el plan de tu empresa. No es un impuesto: es tuyo y lo cobrarás al jubilarte. En la declaración te baja el IRPF."],
      ["sindicato", "Cuota del sindicato", "la que pagas en nómina", anio ? N.sindicato : r.sindicato, "No cambia la retención de cada mes, pero en la declaración se resta de lo que ganas y te baja el IRPF."],
    ].filter((q) => q[3] > 0);
    const ss = por(r.ss);
    const linea = (k, titulo, detalle, importe, texto) =>
      `<details data-k="${k}"${abiertas.has(k) ? " open" : ""}><summary><span>${titulo}<small>${detalle}</small></span><b>${importe}</b></summary><p>${texto}</p></details>`;
    const cot = (l, lado) =>
      l.map((q) => {
        const base = q.k === "solidaridad" ? por(m.exceso) : por(m.base);
        return linea(lado + q.k, LINEAS[q.k][0], q.tipo ? `${tp(q.tipo)} de ${e2(base)}` : `sobre ${e2(base)}`, `${lado === "t" && por(q.importe) > 0.005 ? "−" : ""}${e2(por(q.importe))}`, LINEAS[q.k][1]);
      }).join("");
    const neto = anio ? N.neto : r.neto;
    $("recibo").innerHTML = `<h3>Lo que ganas</h3>
${linea("bruto", "Sueldo bruto", anio ? (P.unidas ? "mes normal, extras y variables" : `${P.pagas} pagas`) : suelta ? (vista === "variables" ? "todo lo variable del año" : junta ? "todo lo que cobras aparte en el año" : "cada paga extra") : `${e0(N.escrito)} al año en ${P.pagas} pagas`, e2(bruto), "En tu nómina puede venir repartido en salario base, complementos, plus de transporte o antigüedad. La suma es lo que cuenta.")}
<h3>Lo que te descuentan</h3>
${cot(r.trabajador, "t")}${linea("irpf", "IRPF", `${N2.format(N.tipo)}\u00a0% de ${e2(bruto - flexible + fuera)}`, `${irpf > 0.005 ? "−" : ""}${e2(irpf)}`, "Es un adelanto del impuesto sobre la renta. La empresa lo ingresa en Hacienda por ti y se ajusta en la declaración.")}${aparte.map(([k, t, d, v, x]) => linea(k, t, d, `−${e2(v)}`, x)).join("")}
<div class="total"><span>${anio ? "Te llega en el año" : "Te llega al banco"}</span><b>${e2(neto)}</b></div>
${r.empresa.length ? `<h3>Lo que paga la empresa por ti</h3><p>No sale de tu sueldo, pero es parte de lo que cuestas.</p>${cot(r.empresa, "e")}<div class="total menor"><span>Seguridad Social de la empresa</span><b>${e2(por(r.cuotaEmpresa))}</b></div>` : ""}`;
    $("nomina-titulo").textContent = vista === "variables" ? `De tus variables del año te llegan ${e0(neto)}` : vista === "extra" ? (junta ? `Entre extras y variables te llegan ${e0(neto)}` : `En la paga extra te llegan ${e0(neto)}`) : anio ? `De ${e0(bruto)} te llegan ${e0(neto)}` : `De ${e0(bruto)} te llegan ${e0(neto)}`;
    const pctTotal = bruto ? ((irpf + ss) / bruto) * 100 : 0;
    $("nomina-texto").textContent =
      vista === "variables"
        ? "Son tus horas extra, pluses, beneficios y bonus del año, juntos. Aquí solo ves el IRPF, porque la Seguridad Social ya está repartida en los 12 meses."
        : vista === "extra"
        ? "Las pagas extra solo llevan IRPF. La Seguridad Social ya se descuenta repartida en los 12 meses, por eso se descuenta menos que en un mes normal."
        : `Te descuentan ${e0(irpf + ss)}${anio ? " al año" : " al mes"}, el ${pc(pctTotal)} del bruto: ${e0(irpf)} de IRPF y ${e0(ss)} de Seguridad Social.${aparte.length ? ` Aparte van ${e0(aparte.reduce((a, q) => a + q[3], 0))} de otros descuentos que has puesto tú.` : ""}${fuera > 0 ? ` Además recibes ${e0(fuera)} en retribución flexible, que no está en este bruto.` : ""} Toca cada línea para ver para qué sirve.`;
    $("base-texto").textContent = `Tu base de cotización es de ${e2(m.base)} al mes${conExtra ? ", porque incluye la parte proporcional de las extras" : ""}. ${m.exceso > 0 ? `Tu sueldo pasa de la base máxima de ${P.anio}, ${e2(REGLAS[P.anio].baseMaxima)}: por lo que sobra solo se paga la cuota de solidaridad.` : `La máxima de ${P.anio} es ${e2(REGLAS[P.anio].baseMaxima)}.`} Falta la cotización por accidentes de trabajo, que paga la empresa y depende del oficio.`;
  }

  function pintarMeses(N) {
    const svg = $("meses");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W || !N.bruto) return (svg.innerHTML = "");
    const m = recibo(N.bruto, N.perfil);
    const x = N.perfil.pagas > 12 ? recibo(N.bruto, N.perfil, true) : null;
    const parte = N.perfil.unidas ? 2 : 1;
    const f = N.perfil.fija ? recibo(N.bruto, N.perfil, "fija") : null;
    const v = f ? recibo(N.bruto, N.perfil, "variables") : null;
    const suma = (k, e) => (f ? v[k] / 12 + (e ? f[k] : 0) : e ? x[k] / parte : 0);
    const lista = [..."EFMAMJJASOND"].map((l, i) => {
      const e = x && (i === 5 || i === 11);
      return { l, neto: m.neto + suma("neto", e), irpf: m.irpf + m.aCuenta + suma("irpf", e), ss: m.ss };
    });
    const max = Math.max(...lista.map((q) => q.neto + q.irpf + q.ss));
    const paso = W / 12;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    pon(svg, lista
      .map((q, i) => {
        let y = H - 24;
        return (
          [["neto", q.neto], ["irpf", q.irpf], ["ss", q.ss]]
            .map(([k, v]) => {
              const h = (v / max) * (H - 50);
              y -= h;
              return `<rect x="${i * paso + 2}" y="${y}" width="${paso - 4}" height="${Math.max(0, h - 1)}" rx="2" fill="${C[k]}"/>`;
            })
            .join("") + `<text x="${(i + 0.5) * paso}" y="${H - 6}" text-anchor="middle">${q.l}</text>`
        );
      })
      .join(""));
    svg.setAttribute("aria-label", `Cada mes: ${e0(m.neto)} netos, ${e0(m.irpf)} de IRPF y ${e0(m.ss)} de Seguridad Social.${x ? ` En junio y diciembre se suman ${e0(f ? f.neto : x.neto / parte)} netos.` : ""}`);
    $("meses-texto").textContent = f ? `En un mes normal cobras ${e0(m.neto)}, y en cada paga extra ${e0(f.neto)} más. Tus variables, ${e0(v.neto)} al año, salen repartidas por igual en los 12 meses, porque no sabemos cuándo las cobras.` : x && parte === 2 ? `En un mes normal cobras ${e0(m.neto)}. Los otros ${e0(x.neto)} del año, entre extras y variables, salen repartidos en junio y diciembre como ejemplo.` : x ? `En un mes normal cobras ${e0(m.neto)}. En junio y diciembre, con la extra, ${e0(m.neto + x.neto)}. Las fechas pueden cambiar según tu convenio.` : `Cobras ${e0(m.neto)} todos los meses, con las extras ya repartidas.`;
  }

  const ivaDe = () => {
    const g = gastos();
    const c = comunidad();
    if (c === "Canarias" || esCiudad(c)) return null;
    return Object.entries(IVA).reduce((a, [k, t]) => a + g[k] - g[k] / (1 + t / 100), 0) * 12;
  };

  function pintarEstado(N) {
    const iva = ivaDe();
    const total = N.irpf + N.ss + N.empresa + (iva ?? 0);
    const aparte = N.especie + N.plan + N.flexible + N.sindicato;
    const coste = N.bruto + N.especie + N.empresa;
    const queda = N.neto - (iva ?? 0);
    $("estado-titulo").textContent = N.bruto ? `Al Estado van ${e0(total)} al año` : "Lo que va al Estado";
    $("estado-texto").textContent = N.bruto
      ? `De cada 100 € que cuesta tu trabajo, ${e0((total / coste) * 100)} van a impuestos y cotizaciones, y ${e0(((queda + aparte) / coste) * 100)} quedan para ti. Son unos ${e0(total / 12)} al mes.`
      : "";
    barra("cuna", [["Para ti", queda, C.neto, "#13262d"], ["IRPF", N.irpf, C.irpf], ["Tu Seguridad Social", N.ss, C.ss], ["Seguridad Social de la empresa", N.empresa, C.empresa, "#13262d"], ["IVA de tus gastos", iva ?? 0, C.iva, "#13262d"], ["En especie, plan y otros", aparte, "#6b5a94"]].filter((q) => q[1] || q[0] !== "En especie, plan y otros"));
    $("calendario-caja").hidden = !N.bruto;
    const cal = N.bruto && pintarCalendario($("calendario"), N.perfil.anio, [["Seguridad Social", N.ss + N.empresa, C.ss], ["IRPF", N.irpf, C.irpf], ["IVA", iva ?? 0, C.iva], ["Para ti", queda + aparte, C.neto]]);
    if (cal) {
      $("calendario-titulo").textContent = `De los ${cal.total} días del año, ${cal.dias} son para ti`;
      $("calendario-texto").textContent = `Si primero pagaras todos los impuestos y cotizaciones, desde el ${cal.fecha} todo lo que ganas sería tuyo.`;
      $("calendario").setAttribute("aria-label", `${cal.dias} días del año para ti, desde el ${cal.fecha}.`);
    }
    $("iva-texto").textContent = iva == null
      ? "No incluye los impuestos al consumo de tu territorio, que son distintos del IVA."
      : !iva ? "El IVA no está contado, porque no has puesto tus gastos en el apartado de ahorro." : "El IVA es una estimación a partir de los gastos de tu casa, en el apartado de ahorro, con los tipos habituales. No incluye los impuestos especiales de la gasolina, la luz, el alcohol o el tabaco.";
    const G = D.gasto;
    $("destino").hidden = !G || !N.bruto;
    if (!G || !N.bruto) return;
    const filas = DESTINOS.map(([t, f]) => [t, (f(G.millones) / G.millones.total) * total]).sort((a, b) => b[1] - a[1]);
    $("destino-texto").textContent = `Así se repartirían tus ${e0(total)} si se gastaran como el conjunto de las administraciones en ${G.anio}, según Eurostat. En realidad, las cotizaciones van sobre todo a las pensiones y al paro.`;
    pon($("destinos"), filas.map(([t, v]) => `<div class="mas"><div>${t}</div><b>${e0(v)}</b><span><i style="width:${(v / filas[0][1]) * 100}%"></i></span></div>`).join(""));
  }

  function pintarTramos(N) {
    const P = N.perfil;
    const c = comunidad();
    const p = pasos(N.bruto, P);
    const mixta = combinada(c, P.anio);
    if (!mixta) tramos = "nomina";
    botones("vista-tramos", [["nomina", "En tu nómina"], ...(mixta ? [["renta", `En la declaración: ${nombres[c]}`]] : [])], tramos);
    const tabla = tramos === "renta" ? mixta : ESCALA;
    const dec = declaracion(N.bruto, P, c);
    const base = tramos === "renta" ? dec.base : p.base;
    const i = Math.max(0, tabla.findIndex(([h]) => base <= h));
    const tipo = tabla[i][1] * 100;
    $("irpf-titulo").textContent = !N.bruto ? "Los tramos del IRPF" : p.exento && tramos === "nomina" ? "Con este sueldo no te retienen IRPF" : base > 0 ? `Tu tramo más alto es el ${tp(tipo)}, pero pagas el ${N1.format(tramos === "renta" ? (dec.total / N.escrito) * 100 : N.tipo)}\u00a0%` : "No llegas a pagar IRPF";
    const sig = tabla[i][0];
    $("irpf-texto").textContent = !N.bruto
      ? "Pon tu sueldo en «Mis datos» para ver tus tramos."
      : `Cada tramo solo se aplica a la parte del sueldo que cae dentro. Por eso, pasar al siguiente nunca hace que pagues más por lo anterior.${base > 0 && sig < Infinity ? ` Te faltan ${e0(sig - base)} de base para llegar al tramo del ${tp(tabla[i + 1][1] * 100)}.` : ""}`;

    const svg = $("escalera");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const tope = Math.max(65000, Math.min(base * 1.12, 340000));
    if (W) {
      const maxT = Math.max(...tabla.filter((t, k) => !k || tabla[k - 1][0] < tope).map((t) => t[1]));
      const X = (v) => 2 + (v / tope) * (W - 4);
      const alto = (t) => (t / maxT) * (H - 62);
      let desde = 0;
      let s = "";
      for (const [h, t] of tabla) {
        if (desde >= tope) break;
        const a = X(desde);
        const b = X(Math.min(h, tope));
        const y = H - 30 - alto(t);
        s += `<rect x="${a}" y="${y}" width="${b - a}" height="${alto(t)}" fill="#1c4450" stroke="#12313a"/>`;
        if (base > desde) {
          const z = X(Math.min(base, h));
          s += `<rect x="${a}" y="${y}" width="${z - a}" height="${alto(t)}" fill="${C.neto}" stroke="#12313a"/>`;
        }
        const lleno = base > desde && X(Math.min(base, h)) - a > 24;
        if (b - a > 44) s += `<text x="${X(base) > a && X(base) < a + 52 ? X(base) + 7 : a + 6}" y="${y - 7}"${base > desde ? ' class="dato"' : ""}>${tp(t * 100)}</text>`;
        else if (lleno && b - a > 34) s += `<text x="${a + 3}" y="${y - 7}" class="dato">${N0.format(t * 100)}</text>`;
        desde = h;
      }
      const mn = Math.min(p.minimo, base);
      if (mn > 0) {
        desde = 0;
        for (const [h, t] of tabla) {
          if (desde >= mn) break;
          const a = X(desde);
          s += `<rect x="${a}" y="${H - 30 - alto(t)}" width="${X(Math.min(mn, h)) - a}" height="${alto(t)}" fill="url(#libre)"/>`;
          desde = h;
        }
      }
      const bx = X(base);
      const der = bx > W * 0.7;
      const izq = bx < W * 0.24;
      if (base > 0) s += `<path d="M${bx} 20V${H - 28}" stroke="#fff" stroke-width="2.5"/><text class="dato" x="${bx + (izq ? 7 : der ? -7 : 0)}" y="14" text-anchor="${der ? "end" : izq ? "start" : "middle"}">Tu base: ${e0(base)}</text>`;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      pon(svg, `<defs><pattern id="libre" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#12313a"/><path d="M0 0V7" stroke="${C.neto}" stroke-width="4"/></pattern></defs>${s}<text x="2" y="${H - 9}">0 €</text><text x="${W - 2}" y="${H - 9}" text-anchor="end">${e0(tope)}</text>`);
      svg.setAttribute("aria-label", `Tramos del IRPF. Tu base es de ${e0(base)} y llega al tramo del ${tp(tipo)}.`);
    }
    $("escalera-nota").textContent = "La zona naranja es lo que tributas. La rayada es tu mínimo personal y familiar: por esa parte no pagas.";

    let desde = 0;
    const filas = [];
    for (const [h, t] of tabla) {
      const parte = Math.max(0, Math.min(base, h) - desde);
      filas.push(`<tr${parte > 0 && base <= h ? ' class="tuya"' : ""}><th scope="row">${h === Infinity ? `Más de ${e0(desde)}` : `Hasta ${e0(h)}`}</th><td>${tp(t * 100)}</td><td>${parte ? e0(parte) : "–"}</td><td>${parte ? e0(parte * t) : "–"}</td></tr>`);
      desde = h;
    }
    $("tabla-tramos").innerHTML = `<table><thead><tr><th scope="col">Tramo de base</th><th scope="col">Tipo</th><th scope="col">Tu parte</th><th scope="col">Pagas</th></tr></thead><tbody>${filas.join("")}</tbody></table>`;

    const L = [["Sueldo bruto", N.escrito], ["Retribución flexible, que no paga IRPF", N.fuera - p.flexible], ["Lo que cobras en especie", p.especie], ["Seguridad Social", -p.ss], ["Gastos deducibles", -p.gastos], ["Reducción por sueldo bajo", -p.reduccion]];
    if (tramos === "renta") L.push(["Tu plan de pensiones de empresa", -dec.plan], ["Cuota del sindicato", -dec.sindicato]);
    if (tramos === "nomina") L.push(["Por tener más de dos hijos", -p.familia]);
    L.push(["Base sobre la que pagas", base, 1]);
    if (tramos === "nomina") {
      L.push(["Suma de los tramos", p.integra], ["Mínimo personal y familiar", -p.porMinimo], ["Deducción por sueldo bajo", -p.deduccion], ["Tope para sueldos bajos", -p.recorte]);
      if (p.exento) L.push(["Por debajo del límite no se retiene", -(p.integra - p.porMinimo - p.deduccion - p.recorte)]);
      L.push(["IRPF del año", N.irpf, 1]);
    } else {
      L.push(["Parte del Estado", dec.estatal], [esCiudad(c) ? "Parte complementaria" : `Parte de ${nombres[c]}`, dec.autonomica], [`Deducción por vivir en ${nombres[c]}`, -dec.ciudad], ["Deducción por sueldo bajo", -dec.deduccion], ["IRPF del año", dec.total, 1]);
    }
    $("cuentas").innerHTML = N.bruto ? L.filter((q) => q[2] || Math.abs(q[1]) > 0.5).map(([t, v, f]) => `<li${f ? ' class="suma"' : ""}>${t}<b>${v < 0 ? "−" : ""}${e0(Math.abs(v))}</b></li>`).join("") : "";
    $("cuentas-nota").textContent = !N.bruto ? "" : P.margen > 1 && tramos === "nomina" ? `Este es el impuesto que te toca. Tu empresa te retendría el ${N2.format(N.tipo)}\u00a0%, porque cuenta también las variables del año anterior, y la diferencia se arregla en la declaración.` : tramos === "renta" ? "Los mínimos ya están descontados en las dos partes." : esCiudad(c) ? "En Ceuta y Melilla la retención se reduce un 60 %." : P.temporal ? "Con contrato de menos de un año, la retención mínima es del 2 %." : "La retención se calcula igual en todas las comunidades, salvo País Vasco y Navarra.";
  }

  function pintarRenta(N) {
    const c = comunidad();
    const dec = declaracion(N.bruto, N.perfil, c);
    const caja = $("renta");
    if (!N.bruto || !dec) {
      $("renta-titulo").textContent = "La declaración de la renta";
      $("renta-texto").textContent = N.bruto ? `${c === "País Vasco" ? "El País Vasco" : nombres[c]} tiene su propio IRPF y no está en este cálculo. Lo que ves arriba son los tramos del resto de España.` : "Pon tu sueldo en «Mis datos» para estimarla.";
    } else {
      const d = N.irpf - dec.total;
      $("renta-titulo").textContent = Math.abs(d) < 5 ? "La declaración saldría casi a cero" : d > 0 ? `Hacienda te devolvería ${e0(d)}` : N.bruto <= 22000 ? "Normalmente no tendrías que hacerla" : `Tendrías que pagar ${e0(-d)}`;
      $("renta-texto").textContent = `En ${nombres[c]} te corresponden ${e0(dec.total)} de IRPF por ${N.perfil.anio} y te habrían retenido ${e0(N.irpf)}. ${d < -5 && N.bruto <= 22000 ? "Con un solo pagador y menos de 22.000 €, normalmente no estás obligado a presentarla, así que no tendrías que pagarlo. " : ""}Es una estimación, no un borrador de Hacienda. No cuenta otras rentas ni deducciones por alquiler, hijos, donativos o un plan de pensiones privado, que pueden bajar el impuesto.${N.perfil.situacion < 3 ? " Hacerla en conjunto con tu familia también puede bajarlo." : ""}${conRebaja(c, N.perfil.anio) ? ` Ya cuenta con la rebaja que aprobó ${nombres[c]} en diciembre de 2026, pendiente de salir en su boletín oficial.` : N.perfil.anio === 2027 && c.startsWith("Madrid") ? " No incluye la rebaja de medio punto anunciada para 2027, porque aún no es ley." : ""}`;
    }
    caja.hidden = !N.bruto;
    if (!N.bruto) return;
    const l = Object.keys(AUTONOMICAS)
      .map((k) => [k, declaracion(N.bruto, N.perfil, k).total])
      .sort((a, b) => a[1] - b[1]);
    const comunes = l.filter(([k]) => !esCiudad(k));
    const max = l.at(-1)[1] || 1;
    $("comparar-titulo").textContent = comunes.at(-1)[1] - comunes[0][1] < 1 ? "En todas las comunidades pagarías lo mismo" : `Entre comunidades hay hasta ${e0(comunes.at(-1)[1] - comunes[0][1])} al año de diferencia`;
    $("comparar-texto").textContent = `IRPF que pagarías con tu sueldo y tu situación. La que menos, ${nombres[comunes[0][0]]}; la que más, ${nombres[comunes.at(-1)[0]]}. Ceuta y Melilla tienen una deducción especial del 60 %. País Vasco y Navarra no están, porque tienen su propio impuesto.`;
    pon($("comparar"), l.map(([k, v]) => `<div class="mas${k === c ? " tuya" : ""}"><div>${nombres[k]}</div><b>${e0(v)}</b><span><i style="width:${Math.max(0, (v / max) * 100)}%"></i></span></div>`).join(""));
  }

  function pintarSubida(N) {
    const s = +$("subida").value;
    const P = N.perfil;
    const M = nomina(N.bruto + s, P);
    const dn = M.neto - N.neto;
    $("subida-valor").textContent = e0(s);
    $("subida-titulo").textContent = `Si te suben ${e0(s)}, te llegan ${e0(dn)}`;
    const extra = N.bruto && P.pagas > 12;
    $("subida-texto").textContent = N.bruto
      ? `Ganarías ${e0(N.escrito + s)} brutos y cobrarías ${e2(M.paga)} al mes, ${e0(M.paga - N.paga)} más${extra ? `, y ${e0(M.extra)} ${P.unidas ? "al año entre extras y variables" : "en cada extra"}` : ""}. De la subida, ${e0(M.irpf - N.irpf)} van a IRPF y ${e0(M.ss - N.ss)} a Seguridad Social. A la empresa le costaría ${e0(s + M.empresa - N.empresa)}.`
      : "Pon tu sueldo en «Mis datos».";
    barra("reparto-subida", [["Para ti", Math.max(0, dn), C.neto, "#13262d"], ["IRPF", Math.max(0, M.irpf - N.irpf), C.irpf], ["Seguridad Social", M.ss - N.ss, C.ss]]);
  }

  function pintarCurva(N) {
    const svg = $("curva");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const tope = Math.max(100000, Math.min(N.escrito * 1.2, 5e6));
    const desde = 10000;
    const n = 90;
    const L = Array.from({ length: n + 1 }, (_, i) => {
      const b = desde + ((tope - desde) * i) / n;
      const q = nomina(b + N.fuera, { ...N.perfil, margen: 0 });
      return [b, (q.irpf / b) * 100, (q.ss / b) * 100];
    });
    const max = Math.max(45, ...L.map((q) => q[1] + q[2])) * 1.05;
    const X = (b) => 4 + ((b - desde) / (tope - desde)) * (W - 8);
    const Y = (v) => H - 28 - (v / max) * (H - 66);
    const area = (a, b) => `M${L.map((q) => `${X(q[0]).toFixed(1)} ${Y(a(q)).toFixed(1)}`).join("L")}L${[...L].reverse().map((q) => `${X(q[0]).toFixed(1)} ${Y(b(q)).toFixed(1)}`).join("L")}z`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `${[10, 20, 30, 40].map((v) => `<path d="M4 ${Y(v)}H${W - 4}" stroke="#cfdad8"/><text x="4" y="${Y(v) - 5}">${v} %</text>`).join("")}
<path d="${area((q) => q[2], () => 0)}" fill="${C.ss}"/><path d="${area((q) => q[1] + q[2], (q) => q[2])}" fill="${C.irpf}"/>
<text x="4" y="${H - 7}">${e0(desde)}</text><text x="${W - 4}" y="${H - 7}" text-anchor="end">${e0(tope)}</text><g></g>`;
    const g = svg.querySelector("g");
    const marca = (b) => {
      const q = nomina(b + N.fuera, { ...N.perfil, margen: 0 });
      const x = X(b);
      const t = ((q.irpf + q.ss) / b) * 100;
      const lado = x > W * 0.66 ? "end" : x < W * 0.34 ? "start" : "middle";
      g.innerHTML = `<path d="M${x} 42V${H - 28}" stroke="#13262d" stroke-width="2"/><circle cx="${x}" cy="${Y(t)}" r="6" fill="${C.neto}" stroke="#fff" stroke-width="3"/><text class="dato" x="${x}" y="15" text-anchor="${lado}">${e0(b)}: te descuentan el ${pc(t)}</text><text x="${x}" y="33" text-anchor="${lado}">Te llegan ${e0(q.neto)} al año</text>`;
    };
    const mio = Math.min(tope, Math.max(desde, N.escrito || 26000));
    marca(mio);
    const mueve = (e) => {
      const x = e.clientX - svg.getBoundingClientRect().left;
      const b = desde + ((x - 4) / (W - 8)) * (tope - desde);
      marca(Math.round(Math.min(tope, Math.max(desde, b)) / 500) * 500);
    };
    svg.onpointermove = mueve;
    svg.onpointerdown = mueve;
    svg.onpointerleave = () => marca(mio);
    svg.setAttribute("aria-label", "Parte del sueldo bruto que se va en IRPF y Seguridad Social según lo que ganes.");
  }

  function pintarAnios(N) {
    const a = nomina(N.bruto, { ...N.perfil, anio: ANTES, margen: 0 });
    const b = nomina(N.bruto, { ...N.perfil, anio: DESPUES, margen: 0 });
    const d = b.paga - a.paga;
    $("anios-titulo").textContent = !N.bruto ? `De ${ANTES} a ${DESPUES}` : Math.abs(d) < 0.5 ? `En ${DESPUES} cobras casi lo mismo` : `En ${DESPUES} cobras ${e2(Math.abs(d))} ${d > 0 ? "más" : "menos"} al mes`;
    const [r, q] = [REGLAS[ANTES], REGLAS[DESPUES]];
    const cambia = [q.tipos.mei > r.tipos.mei && "la cotización para pensiones, el MEI", N.bruto / 12 > r.baseMaxima && q.baseMaxima > r.baseMaxima && "la base máxima", N.bruto / 12 > r.baseMaxima && "la cuota de solidaridad"].filter(Boolean);
    $("anios-texto").textContent = !N.bruto ? "" : `Con el mismo bruto. ${q.deduccion && !r.deduccion && N.bruto < q.deduccion.fin && b.irpf < a.irpf - 1 ? "Baja la retención, porque la ayuda a los sueldos bajos pasa a descontarse cada mes y no en la declaración. " : ""}${cambia.length ? `Sube ${cambia.length > 1 ? `${cambia.slice(0, -1).join(", ")} y ${cambia.at(-1)}` : cambia[0]}. ` : ""}${q.provisional ? `Las demás reglas de ${DESPUES} aún no están publicadas, así que uso las últimas que hay.` : ""}`;
    const F = [
      ["Neto en un mes normal", a.paga, b.paga, e2],
      ["Retención de IRPF", a.tipo, b.tipo, (v) => `${N2.format(v)}\u00a0%`],
      ["IRPF al año", a.irpf, b.irpf, e0],
      ["Seguridad Social al año", a.ss, b.ss, e0],
      ["Lo que paga la empresa", a.empresa, b.empresa, e0],
      ["Neto al año", a.neto, b.neto, e0],
    ];
    $("tabla-anios").innerHTML = `<table><thead><tr><th scope="col">Dato</th><th scope="col">${ANTES}</th><th scope="col">${DESPUES}</th><th scope="col">Cambio</th></tr></thead><tbody>${F.map(([t, x, y, f]) => `<tr><th scope="row">${t}</th><td>${f(x)}</td><td>${f(y)}</td><td>${Math.abs(y - x) < 0.005 ? "Igual" : mas(y - x, f)}</td></tr>`).join("")}</tbody></table>`;
  }

  function pintarCubre(N) {
    const base = Math.min(N.bruto / 12, REGLAS[N.perfil.anio].baseMaxima);
    const h = Math.min(N.perfil.hijos, 2);
    const max = [1225, 1400, 1575][h];
    const paro = (p) => paroAlMes(N, p);
    const dia = base / 30;
    const baja = dia * (17 * 0.6 + 10 * 0.75);
    $("cubre").innerHTML = N.bruto
      ? [
          ["Paro, los primeros 6 meses", `${e0(paro(0.7))} al mes`, `Después, ${e0(paro(0.6))}. El máximo es ${e0(max)}${h ? " con tus hijos" : " sin hijos"}. Con un año cotizado dura 4 meses; con seis años o más, 24 meses.`],
          ["Baja de 30 días por enfermedad", e0(baja), "Nada los tres primeros días, el 60 % de tu base hasta el día 20 y el 75 % desde el 21. Muchos convenios pagan más."],
          ["Baja por accidente de trabajo", `${e0(dia * 0.75 * 30)} al mes`, "El 75 % de tu base desde el día siguiente."],
          ["Permiso por nacimiento", `${e0(base)} al mes`, "El 100 % de tu base, y no paga IRPF."],
          ["Despido improcedente", `${e0((N.bruto / 365) * 33)} por año`, "33 días de sueldo por cada año trabajado, y 45 por los años anteriores a febrero de 2012. Calcula la tuya en el apartado de despido."],
          ["Despido objetivo", `${e0((N.bruto / 365) * 20)} por año`, "20 días de sueldo por cada año trabajado, con un máximo de 12 meses."],
        ]
          .map(([t, v, x]) => `<div class="precio"><h3>${t}</h3><b>${v}</b><p>${x}</p></div>`)
          .join("")
      : "<p>Pon tu sueldo en «Mis datos».</p>";
  }

  function pintarIrpf(N) {
    if (N.bruto !== ultimo) prueba = null;
    ultimo = N.bruto;
    const T = prueba == null ? N : { ...nomina(prueba + N.fuera, { ...N.perfil, margen: 0 }), perfil: N.perfil, fuera: N.fuera, escrito: prueba };
    if (prueba == null) $("prueba").value = N.escrito;
    $("prueba-valor").textContent = e0(T.escrito);
    $("prueba-volver").hidden = prueba == null;
    pintarTramos(T);
    pintarRenta(T);
    pintarMasTramos(T, comunidad(), tramos === "renta");
  }

  $("prueba").addEventListener("input", (e) => {
    e.stopPropagation();
    prueba = +e.target.value;
    pintarIrpf(sueldo());
  });
  $("prueba-volver").addEventListener("click", () => {
    prueba = null;
    pintarIrpf(sueldo());
    $("prueba").focus({ preventScroll: true });
  });
  $("subida").addEventListener("input", () => pintarSubida(sueldo()));

  function pintar() {
    const N = sueldo();
    pintarRecibo(N);
    pintarMeses(N);
    pintarEstado(N);
    pintarIrpf(N);
    pintarSubida(N);
    pintarCurva(N);
    pintarAnios(N);
    pintarCubre(N);
  }
  return pintar;
}
