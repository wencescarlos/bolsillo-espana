import { lineas, mesCorto } from "./graficas.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const pc = (v) => `${N1.format(v)}\u00a0%`;
const limpio = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const llano = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function posicion(sueldo, cortes) {
  const P = [10, 25, 50, 75, 90];
  if (!(sueldo > 0)) return 0;
  if (sueldo <= cortes[0]) return Math.max(1, 10 * (sueldo / cortes[0]) ** 2);
  if (sueldo >= cortes[4]) {
    const a = Math.log(2.5) / Math.log(cortes[4] / cortes[3]);
    return Math.min(99, 100 - 10 * (cortes[4] / sueldo) ** a);
  }
  const i = cortes.findIndex((c) => sueldo < c) - 1;
  return P[i] + ((P[i + 1] - P[i]) * Math.log(sueldo / cortes[i])) / Math.log(cortes[i + 1] / cortes[i]);
}

export function topeAlquiler({ antigua, pacto, supera, irav, ipc, hoy }) {
  const indice = antigua ? ipc : irav;
  const extraordinario = hoy <= "2027-12-31";
  if (!extraordinario) return { tope: Math.max(0, indice), indice, motivo: "indice" };
  if (supera) return { tope: 0, indice, motivo: "referencia" };
  if (pacto) return { tope: Math.max(0, indice), indice, motivo: "pacto" };
  return { tope: Math.max(0, Math.min(2, indice)), indice, motivo: indice < 2 ? "indice" : "tope" };
}

const EDADES = [[20, "Menos de 20 años"], [25, "De 20 a 24 años"], [30, "De 25 a 29 años"], [35, "De 30 a 34 años"], [40, "De 35 a 39 años"], [45, "De 40 a 44 años"], [50, "De 45 a 49 años"], [55, "De 50 a 54 años"], [60, "De 55 a 59 años"], [65, "De 60 a 64 años"], [200, "65 y más años"]];
const FIN = [["Con mucha dificultad", "#a33b2e", "#fff"], ["Con dificultad", "#dd7b55", "#13262d"], ["Con cierta dificultad", "#e8b27a", "#13262d"], ["Con cierta facilidad", "#a9c9b8", "#13262d"], ["Con facilidad", "#4f9a7c", "#13262d"], ["Con mucha facilidad", "#17765a", "#fff"]];
const CASA = [["Propia y pagada", "#17765a", "#fff"], ["Propia con hipoteca", "#2f6f9f", "#fff"], ["Alquiler de mercado", "#f47b20", "#13262d"], ["Alquiler más barato", "#ffcf9e", "#13262d"], ["Cedida", "#7d979f", "#13262d"]];
const SECTORES = [["Campo y pesca", "#8c9a3c", "#13262d"], ["Industria", "#2f6f9f", "#fff"], ["Construcción", "#e0a93b", "#13262d"], ["Servicios", "#17765a", "#fff"]];
const VIDA = [
  ["pobreza", "En riesgo de pobreza o exclusión social", "Ingresos muy bajos, carencias graves o muy poco empleo en casa."],
  ["imprevistos", "No puede pagar un imprevisto", "Un gasto que no esperaban, como un arreglo."],
  ["vacaciones", "No puede irse una semana de vacaciones", "Ni una semana al año."],
  ["temperatura", "No puede mantener la casa a buena temperatura", "Fría en invierno o demasiado calurosa."],
  ["ocio", "No puede permitirse ocio con regularidad", "Personas de 16 años o más."],
];
const TRABAJO = [
  ["total", "Paro", "De cada 100 personas que trabajan o buscan trabajo."],
  ["jovenes", "Paro de menores de 25", ""],
  ["mayores", "Paro de 55 años o más", ""],
  ["largo", "Lleva más de un año en paro", "De cada 100 personas en paro."],
  ["temporal", "Contrato temporal", "De cada 100 asalariados."],
  ["parcial", "Jornada parcial", "De cada 100 personas ocupadas."],
];

export function crearSociedad({ $, D, sueldo, otros, comunidad, nombres, alquilerActual, sabeLugar }) {
  let zona = null;
  let lugares = [];
  let indice = null;
  let cargando = null;
  const provincias = {};
  const n = (id) => $(id).value;

  const barra = (id, piezas, valores) => {
    const l = piezas.map((p, i) => [...p, valores[i] ?? 0]).filter((x) => x[3] > 0);
    const s = l.reduce((a, x) => a + x[3], 0) || 1;
    $(id).innerHTML = l.map(([, c, t, v]) => `<i style="flex:${(v / s) * 100} 1 0;background:${c};color:${t}">${v / s > 0.09 ? `${N0.format(v)} %` : ""}</i>`).join("");
    $(id).setAttribute("aria-label", l.map(([t, , , v]) => `${t}: ${pc(v)}`).join(", "));
    $(`${id}-leyenda`).innerHTML = l.map(([t, c, , v]) => `<li><i style="background:${c}"></i>${t}<b>${pc(v)}</b></li>`).join("");
  };

  function pintarCompara() {
    const S = D.salarios;
    const N = sueldo();
    $("compara").hidden = !S;
    if (!S) return;
    if (!$("oficio").options.length) {
      $("oficio").innerHTML = `<option value="">Elige tu oficio</option>${S.oficios.map(([t]) => `<option>${limpio(t)}</option>`).join("")}`;
      $("estudios-nivel").innerHTML = `<option value="">Elige tus estudios</option>${S.estudios.map(([t]) => `<option>${limpio(t)}</option>`).join("")}`;
      $("sector").innerHTML = `<option value="">Elige tu sector</option>${S.sectores.map(([t]) => `<option>${limpio(t)}</option>`).join("")}`;
      const g = $("oficio").dataset;
      for (const id of ["oficio", "estudios-nivel", "sector"]) if (guardados[id]) $(id).value = guardados[id];
      g.listo = "1";
    }
    const sexo = n("sexo");
    const c = comunidad();
    const f = S.factor;
    const f2 = S.factor * S.factorDetalle;
    const b = N.bruto;
    const filas = [];
    const con = (t, x, k) => {
      const q = x?.[sexo] ?? x?.todos;
      if (q) filas.push([t, q.media * k, posicion(b, q.cortes.map((v) => v * k)), q.cortes[2] * k]);
    };
    const sin = (t, x, k) => {
      const v = x?.[sexo] ?? x?.todos;
      if (v) filas.push([t, v * k, null]);
    };
    con("Toda España", S.zonas["Total Nacional"], f);
    if (S.zonas[c]) con(nombres[c], S.zonas[c], f);
    const edad = EDADES.find(([h]) => N.perfil.edad < h)[1];
    sin(edad, S.edades.find(([t]) => t === edad)?.[1], f);
    const oficio = n("oficio");
    if (oficio) sin(oficio, S.oficios.find(([t]) => t === oficio)?.[1], f);
    const est = n("estudios-nivel");
    if (est) con(est, S.estudios.find(([t]) => t === est)?.[1], f2);
    const sec = n("sector");
    if (sec) con(sec, S.sectores.find(([t]) => t === sec)?.[1], f2);
    sin("Jornada completa", S.jornada["Jornada a tiempo completo"], f);
    const p = Math.floor(filas[0][2]);
    const quien = { todos: "personas con sueldo", mujeres: "mujeres con sueldo", hombres: "hombres con sueldo" }[sexo];
    $("compara-titulo").textContent = b ? `Ganas más que ${p} de cada 100 ${quien}` : "¿Cobras más o menos que los demás?";
    $("compara-texto").textContent = b
      ? `Con ${e0(b)} brutos al año. La mitad gana menos de ${e0(filas[0][3])} y la otra mitad, más. La media es mayor, ${e0(filas[0][1])}, porque la suben los sueldos altos.`
      : "Pon tu sueldo en «Mis datos» para saberlo.";
    $("gente").innerHTML = Array.from({ length: 100 }, (_, i) => {
      const x = (i % 20) * 20 + 10;
      const y = Math.floor(i / 20) * 34 + 6;
      const mio = b && i === Math.min(99, p);
      return `<g fill="${mio ? "#f47b20" : b && i < p ? "#8fdcc0" : "#5b7c85"}"><circle cx="${x}" cy="${y + 4}" r="4.6"/><path d="M${x - 6} ${y + 24}v-9q0-5 6-5t6 5v9z"/></g>`;
    }).join("");
    $("gente").setAttribute("aria-label", $("compara-titulo").textContent);
    $("tabla-compara").innerHTML = `<table><thead><tr><th scope="col">Comparado con</th><th scope="col">Sueldo medio</th><th scope="col">Tú</th><th scope="col">Ganas más que</th></tr></thead><tbody>${filas
      .map(([t, m, q]) => `<tr><th scope="row">${limpio(t)}</th><td>${e0(m)}</td><td>${b ? `${b >= m ? "+" : "−"}${N0.format(Math.abs(b / m - 1) * 100)}\u00a0%` : "–"}</td><td>${b && q != null ? `el ${N0.format(Math.floor(q))}\u00a0%` : "–"}</td></tr>`)
      .join("")}</tbody></table>`;
    $("compara-nota").textContent = `Datos del INE de ${S.anio}, y de ${S.anioDetalle} para estudios y sectores, actualizados con lo que han subido los sueldos desde entonces. Incluyen las jornadas parciales. El puesto es una estimación.`;
  }

  const cargar = () =>
    (cargando ??= fetch("datos/renta/indice.json")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        indice = d;
        indice.municipios.forEach((m) => (m.clave = llano(m[0])));
        indice.orden = indice.municipios.map((m) => m[2]).sort((a, b) => a - b);
      })
      .catch(() => {
        cargando = null;
        $("lugar-texto").textContent = "Ahora no se pueden cargar los municipios. Prueba en un rato.";
      }));
  const cargarProvincia = (c) =>
    (provincias[c] ??= fetch(`datos/renta/${c}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null));

  function sugerir() {
    const q = llano(n("lugar"));
    const caja = $("lugares");
    if (!indice || q.length < 2) return (caja.innerHTML = "");
    const l = indice.municipios.filter((m) => m.clave.includes(q)).sort((a, b) => b.clave.startsWith(q) - a.clave.startsWith(q) || a.clave.length - b.clave.length).slice(0, 7);
    caja.innerHTML = l.length ? l.map((m) => `<button type="button" data-i="${indice.municipios.indexOf(m)}">${limpio(m[0])}<small>${nombres.provincia(m[1])}</small></button>`).join("") : "<p>No aparece ese municipio.</p>";
  }

  async function elegir(i) {
    const m = indice.municipios[i];
    if (!m) return;
    lugares = [m, ...lugares.filter((x) => x !== m)].slice(0, 3);
    $("lugar").value = "";
    $("lugares").innerHTML = "";
    await cargarProvincia(m[1]);
    pintarLugar();
  }

  async function pintarLugar() {
    if (!lugares.length) return;
    const N = sueldo();
    const casa = N.neto + otros() * 12;
    const puesto = (v) => (indice.orden.findIndex((x) => x >= v) / indice.orden.length) * 100;
    const datos = await Promise.all(lugares.map((m) => cargarProvincia(m[1])));
    const [m] = lugares;
    $("lugar-titulo").textContent = `${m[0]}: ${e0(m[2])} por persona al año`;
    $("lugar-texto").textContent = `Es la renta neta media de ${indice.anio}. Es más alta que en el ${N0.format(puesto(m[2]))} % de los municipios de España. Cada hogar ingresa ${e0(m[3])} de media${N.bruto ? `; en el tuyo entran ${e0(casa)}` : ""}.`;
    const F = [
      ["Renta por persona", (x) => e0(x[2])],
      ["Renta por hogar", (x) => (x[3] ? e0(x[3]) : "Sin dato")],
      ["Más renta que", (x) => `el ${N0.format(puesto(x[2]))}\u00a0% de municipios`],
      ["Zona con menos renta", (x, d) => (d?.rangos[x[0]] ? e0(d.rangos[x[0]][0]) : "–")],
      ["Zona con más renta", (x, d) => (d?.rangos[x[0]] ? e0(d.rangos[x[0]][1]) : "–")],
      ["Subida del alquiler en 2024", (x) => (x[5] == null ? "Sin dato" : pc(x[5]))],
      ["Viviendas turísticas", (x) => (x[6] == null ? "Sin dato" : `${N2.format(x[6])}\u00a0%`)],
    ];
    $("tabla-lugar").innerHTML = `<table><thead><tr><th scope="col">Dato</th>${lugares.map((x) => `<th scope="col">${limpio(x[0])}</th>`).join("")}</tr></thead><tbody>${F.map(([t, f]) => `<tr><th scope="row">${t}</th>${lugares.map((x, i) => `<td>${f(x, datos[i])}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    const Z = datos[0]?.zonas[m[0]];
    const max = Z ? Math.max(...Z.map((z) => z[1])) : 0;
    $("distritos-titulo").textContent = Z ? `Distritos de ${m[0]}` : `Municipios de ${nombres.provincia(m[1])}`;
    if (Z) $("distritos").innerHTML = [...Z].sort((a, b) => b[1] - a[1]).map(([d, v]) => `<div class="mas"><div>Distrito ${+d}</div><b>${e0(v)}</b><span><i style="width:${(v / max) * 100}%"></i></span></div>`).join("");
    else {
      const l = indice.municipios.filter((x) => x[1] === m[1]).sort((a, b) => b[2] - a[2]);
      const muestra = [...l.slice(0, 5), ...l.slice(-5)];
      const lista = muestra.includes(m) ? muestra : [...l.slice(0, 5), m, ...l.slice(-5)];
      $("distritos").innerHTML = [...new Set(lista)].map((x) => `<div class="mas${x === m ? " tuya" : ""}"><div>${limpio(x[0])}</div><b>${e0(x[2])}</b><span><i style="width:${(x[2] / l[0][2]) * 100}%"></i></span></div>`).join("");
    }
    $("lugar-ficha").hidden = false;
  }

  function pintarAlquiler() {
    const I = D.alquiler?.irav;
    const P = D.ipc?.partidas.general.anual;
    $("subida-alquiler").hidden = !I || !P;
    if (!I || !P) return;
    const renta = Math.max(0, alquilerActual());
    const hoy = new Date().toISOString().slice(0, 10);
    const r = topeAlquiler({ antigua: n("firma") === "antes", pacto: n("pacto") === "si", supera: n("referencia") === "si", irav: I.at(-1)[1], ipc: P.at(-1)[1], hoy });
    const nuevo = renta * (1 + r.tope / 100);
    $("tope-titulo").textContent = !renta ? "Cuánto te pueden subir el alquiler" : r.motivo === "pacto" ? `Con el índice pasaría de ${e0(renta)} a ${e0(nuevo)}` : r.tope ? `Como mucho, de ${e0(renta)} a ${e0(nuevo)}` : "Ahora no te pueden subir el alquiler";
    const nombre = n("firma") === "antes" ? "el IPC" : "el índice de alquileres del INE";
    $("tope-texto").textContent = {
      tope: `La subida máxima es del 2 %, salvo que firmes un nuevo acuerdo con el propietario. El límite dura hasta el 31 de diciembre de 2027. Sin él, se aplicaría ${nombre}, que está en el ${N2.format(r.indice)} %.`,
      indice: `La subida máxima es del ${N2.format(r.tope)} %, lo que marca ${nombre}.`,
      pacto: `Si firmas un nuevo acuerdo, manda lo que pactéis. Como referencia, ${nombre} está en el ${N2.format(r.indice)} %. Sin acuerdo, el máximo es el 2 %.`,
      referencia: "Si tu alquiler ya supera el máximo del índice de precios de referencia del Ministerio, no puede subir hasta el 31 de diciembre de 2027.",
    }[r.motivo] + (renta && r.tope ? ` Serían ${N2.format(nuevo - renta)} € más al mes y ${e0((nuevo - renta) * 12)} al año.` : "");
    $("irav").setAttribute("aria-label", `Índice de alquileres del INE: ${N2.format(I.at(-1)[1])} % en ${mesCorto(I.at(-1)[0])}`);
    lineas($("irav"), { puntos: I, otra: P, nombreOtra: "IPC", formato: (v) => `${N2.format(v)} %`, color: "#a84600", cero: true });
  }

  function pintarVida() {
    const V = D.vida;
    $("vida").hidden = !V;
    if (!V) return;
    const c = zona ?? (sabeLugar() ? comunidad() : "Total Nacional");
    const Z = V.zonas[c];
    const E = V.zonas["Total Nacional"];
    if (!$("zona").options.length) $("zona").innerHTML = `<option value="Total Nacional">Toda España</option>${Object.keys(V.zonas).filter((k) => k !== "Total Nacional").map((k) => `<option value="${k}">${nombres[k]}</option>`).join("")}`;
    $("zona").value = c;
    const t = { "Total Nacional": "España", "País Vasco": "el País Vasco", "Comunitat Valenciana": "la Comunidad Valenciana" }[c] ?? nombres[c];
    const mal = Z.finMes[0] + Z.finMes[1];
    const malE = E.finMes[0] + E.finMes[1];
    $("vida-titulo").textContent = `En ${t}, ${N0.format(mal)} de cada 100 llegan con dificultad a fin de mes`;
    $("vida-texto").textContent = `${c === "Total Nacional" ? "" : `En España son ${N0.format(malE)} de cada 100. `}Cada hogar ingresa ${e0(Z.renta)} netos al año de media${c === "Total Nacional" ? "" : `, ${Z.renta >= E.renta ? "más" : "menos"} que la media española (${e0(E.renta)})`}. Datos de ${V.condiciones}, con ingresos del año anterior.`;
    barra("fin-mes", FIN, Z.finMes);
    barra("tenencia", CASA, Z.tenencia);
    barra("sectores", SECTORES, Z.sectores);
    const fila = ([t, x, v, e]) => (v == null ? "" : `<div class="regla"><div>${t}</div><b>${pc(v)}</b><span><i style="width:${Math.min(100, (v / Math.max(40, v, e)) * 100)}%;background:${v > e + 0.05 ? "#dd7b55" : "#17765a"}"></i><em style="left:${(e / Math.max(40, v, e)) * 100}%"></em></span><small>${x ? `${x} ` : ""}España: ${pc(e)}</small></div>`);
    $("vida-datos").innerHTML = VIDA.map(([k, t, x]) => fila([t, x, Z[k], E[k]])).join("");
    const dato = (q, k) => q.paro[k] ?? q[k];
    $("trabajo-datos").innerHTML = TRABAJO.map(([k, t, x]) => fila([t, x, dato(Z, k), dato(E, k)])).join("");
    const parados = (q) => (q.ocupados * q.paro.total) / (100 - q.paro.total);
    const cola = Z.vacantes ? (parados(Z) * 1000) / Z.vacantes : null;
    const fichas = [
      ["Empleos sin cubrir", Z.vacantes ? N0.format(Z.vacantes) : "Sin dato", cola ? `Hay ${N0.format(cola)} personas en paro por cada puesto libre.` : "El INE no lo publica aquí."],
      ["Horas trabajadas al mes", Z.horas ? N1.format(Z.horas) : "Sin dato", `Horas de trabajo efectivo por trabajador, ya sin vacaciones, festivos ni bajas.${Z.horas ? ` España: ${N1.format(E.horas)}.` : ""}`],
      ["Horas extra al mes", Z.horasExtra ? N1.format(Z.horasExtra) : "Sin dato", "Media de todos los trabajadores."],
    ];
    $("trabajo-fichas").innerHTML = fichas.map(([t, v, x]) => `<div class="precio"><h3>${t}</h3><b>${v}</b><p>${x}</p></div>`).join("");
  }

  function pintarFuturo() {
    const S = D.futuro?.serie;
    $("poblacion").hidden = !S;
    if (!S) return;
    const edad = sueldo().perfil.edad;
    const ahora = S[0];
    const anio = Math.min(S.at(-1)[0], ahora[0] + Math.max(0, 67 - edad));
    const luego = S.find((x) => x[0] === anio);
    const ratio = (x) => x[2] / x[3];
    const mill = (v) => `${N1.format(v / 1e6)} millones`;
    $("poblacion-titulo").textContent = edad < 67 ? `Cuando cumplas 67, en ${anio}, habrá ${N1.format(ratio(luego))} personas en edad de trabajar por cada mayor` : `Hoy hay ${N1.format(ratio(ahora))} personas en edad de trabajar por cada mayor de 67`;
    const fin = S.at(-1);
    $("poblacion-texto").textContent = `${edad < 67 ? `Hoy son ${N1.format(ratio(ahora))}. ` : ""}Las pensiones de cada momento se pagan sobre todo con las cotizaciones de quienes trabajan, así que esta relación importa mucho. España pasaría de ${mill(ahora[1] + ahora[2] + ahora[3])} de habitantes en ${ahora[0]} a ${mill(fin[1] + fin[2] + fin[3])} en ${fin[0]}. Es una proyección del INE: supone que siguen las tendencias actuales, no es una predicción segura.`;
    const svg = $("piramide");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const max = Math.max(...S.map((x) => x[1] + x[2] + x[3]));
    const X = (i) => 4 + (i / (S.length - 1)) * (W - 8);
    const Y = (v) => H - 28 - (v / max) * (H - 66);
    const area = (a, b) => `M${S.map((x, i) => `${X(i).toFixed(1)} ${Y(a(x)).toFixed(1)}`).join("L")}L${S.map((x, i) => [X(i), Y(b(x))]).reverse().map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L")}z`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `<path d="${area((x) => x[2], () => 0)}" fill="#17765a"/><path d="${area((x) => x[2] + x[3], (x) => x[2])}" fill="#f47b20"/><path d="${area((x) => x[1] + x[2] + x[3], (x) => x[2] + x[3])}" fill="#2f6f9f"/><text x="4" y="${H - 7}">${ahora[0]}</text><text x="${W - 4}" y="${H - 7}" text-anchor="end">${fin[0]}</text><g></g>`;
    const g = svg.querySelector("g");
    const marca = (i) => {
      const x = X(i);
      const lado = x > W * 0.6 ? "end" : x < W * 0.4 ? "start" : "middle";
      const q = S[i];
      g.innerHTML = `<path d="M${x} 38V${H - 28}" stroke="#13262d" stroke-width="2"/><text class="dato" x="${x}" y="15" text-anchor="${lado}">${q[0]}: ${N1.format(ratio(q))} por cada mayor</text><text x="${x}" y="32" text-anchor="${lado}">${mill(q[3])} con 67 o más</text>`;
    };
    const mio = S.indexOf(edad < 67 ? luego : ahora);
    marca(mio);
    const mueve = (e) => marca(Math.max(0, Math.min(S.length - 1, Math.round(((e.clientX - svg.getBoundingClientRect().left - 4) / (W - 8)) * (S.length - 1)))));
    svg.onpointermove = mueve;
    svg.onpointerdown = mueve;
    svg.onpointerleave = () => marca(mio);
    svg.setAttribute("aria-label", $("poblacion-titulo").textContent);
  }

  const guardados = {};
  $("lugar").addEventListener("focus", () => cargar().then(sugerir));
  $("lugar").addEventListener("input", (e) => {
    e.stopPropagation();
    cargar().then(sugerir);
  });
  $("lugares").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) elegir(+b.dataset.i);
  });
  $("lugar").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("lugares").querySelector("button")?.click();
  });
  $("zona").addEventListener("input", (e) => (zona = e.target.value));
  $("comunidad").addEventListener("input", () => (zona = null));

  function pintar() {
    pintarCompara();
    if (indice && lugares.length) pintarLugar();
    pintarAlquiler();
    pintarVida();
    pintarFuturo();
  }
  return { pintar, recuperar: (c) => Object.assign(guardados, c) };
}
