import { MAPA } from "./mapa.js";
import { capitalMaximo, cuota } from "./hipoteca.js";

export const PROVINCIAS = {
  "01": "Araba/Álava", "02": "Albacete", "03": "Alicante", "04": "Almería", "05": "Ávila", "06": "Badajoz", "07": "Baleares", "08": "Barcelona", "09": "Burgos", 10: "Cáceres",
  11: "Cádiz", 12: "Castellón", 13: "Ciudad Real", 14: "Córdoba", 15: "A Coruña", 16: "Cuenca", 17: "Girona", 18: "Granada", 19: "Guadalajara", 20: "Gipuzkoa",
  21: "Huelva", 22: "Huesca", 23: "Jaén", 24: "León", 25: "Lleida", 26: "La Rioja", 27: "Lugo", 28: "Madrid", 29: "Málaga", 30: "Murcia", 31: "Navarra", 32: "Ourense",
  33: "Asturias", 34: "Palencia", 35: "Las Palmas", 36: "Pontevedra", 37: "Salamanca", 38: "Santa Cruz de Tenerife", 39: "Cantabria", 40: "Segovia", 41: "Sevilla", 42: "Soria",
  43: "Tarragona", 44: "Teruel", 45: "Toledo", 46: "Valencia", 47: "Valladolid", 48: "Bizkaia", 49: "Zamora", 50: "Zaragoza", 51: "Ceuta", 52: "Melilla",
};
export const COMUNIDAD = {
  "Andalucía": "04 11 14 18 21 23 29 41", "Aragón": "22 44 50", "Asturias, Principado de": "33", "Balears, Illes": "07", "Canarias": "35 38", "Cantabria": "39",
  "Castilla y León": "05 09 24 34 37 40 42 47 49", "Castilla - La Mancha": "02 13 16 19 45", "Cataluña": "08 17 25 43", "Comunitat Valenciana": "03 12 46", "Extremadura": "06 10",
  "Galicia": "15 27 32 36", "País Vasco": "01 20 48", "Navarra, Comunidad Foral de": "31", "Madrid, Comunidad de": "28", "Murcia, Región de": "30", "Rioja, La": "26", "Ceuta": "51", "Melilla": "52",
};
const NOMBRE_COMUNIDAD = { "Asturias, Principado de": "Asturias", "Balears, Illes": "Baleares", "Castilla - La Mancha": "Castilla-La Mancha", "Comunitat Valenciana": "la Comunidad Valenciana", "Madrid, Comunidad de": "Madrid", "Murcia, Región de": "Murcia", "Navarra, Comunidad Foral de": "Navarra", "País Vasco": "el País Vasco", "Rioja, La": "La Rioja" };
const DE_COMUNIDAD = Object.fromEntries(Object.entries(COMUNIDAD).flatMap(([k, v]) => v.split(" ").map((c) => [c, k])));
const CODIGOS = Object.keys(PROVINCIAS).sort((a, b) => PROVINCIAS[a].localeCompare(PROVINCIAS[b], "es"));
const COLORES = ["#46798a", "#5f9698", "#8fa87f", "#d29b45", "#f7a44f", "#ffdcae"];
const CASA = 80;
const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const pc = (v) => `${N1.format(v)}\u00a0%`;
const m2 = (v) => `${N0.format(v)}\u00a0m²`;

const CAPAS = {
  metrosCompra: ["Casa que podrías comprar", "Con tu sueldo", m2, "Metros cuadrados que podrías comprar con una hipoteca que se lleve el 35 % de tu sueldo neto, poniendo tú el 20 % del precio."],
  metrosAlquiler: ["Piso que podrías alquilar", "Con tu sueldo", m2, "Metros cuadrados que podrías alquilar gastando el 30 % de tu sueldo neto."],
  renta: ["IRPF que pagarías en el año", "Con tu sueldo", e0, "Impuesto que te correspondería en la declaración según la escala de cada comunidad, sin deducciones por alquiler, hijos u otras. Navarra y el País Vasco tienen su propio impuesto."],
  vivienda: ["Precio de compra", "Vivienda", (v) => `${e0(v)}/m²`, "Valor medio de tasación de la vivienda libre."],
  alquiler: ["Precio del alquiler", "Vivienda", (v) => `${N2.format(v)}\u00a0€/m²`, "Alquiler al mes por metro cuadrado, de todos los contratos en vigor. Los anuncios nuevos suelen ser más caros. Es una estimación: el último dato por provincia del Ministerio, actualizado con el índice del INE."],
  anios: ["Años de sueldo para comprar", "Vivienda", (v) => `${N1.format(v)} años`, `Años de sueldo bruto medio de la comunidad que cuesta una casa de ${CASA} m².`],
  viviendaSube: ["Subida de la vivienda en un año", "Vivienda", pc, "Cuánto ha subido la tasación en un año."],
  alquilerSube: ["Subida del alquiler en un año", "Vivienda", pc, "Todos los contratos en vigor."],
  alquilerNuevo: ["Subida de los alquileres nuevos", "Vivienda", pc, "Solo los contratos firmados ese año."],
  turisticas: ["Viviendas turísticas", "Vivienda", (v) => `${N2.format(v)}\u00a0%`, "Pisos turísticos por cada 100 viviendas."],
  embargos: ["Ejecuciones hipotecarias", "Vivienda", (v) => `${N1.format(v)} por 10.000 hab.`, "Viviendas con un embargo iniciado e inscrito en un año por no pagar la hipoteca."],
  propiedad: ["Vive en casa propia", "Vivienda", pc, "Hogares con casa en propiedad, con o sin hipoteca."],
  enAlquiler: ["Vive de alquiler", "Vivienda", pc, "Hogares que alquilan a precio de mercado."],
  ventas: ["Casas vendidas", "Vivienda", (v) => `${N1.format(v)} por 1.000 hab.`, "Compraventas de vivienda en los últimos 12 meses por cada 1.000 habitantes."],
  hipoteca: ["Hipoteca media", "Vivienda", e0, "Importe medio de las hipotecas sobre vivienda firmadas en los últimos 12 meses."],
  sueldo: ["Sueldo medio", "Trabajo", e0, "Sueldo bruto medio al año, con pagas extra, contando también las jornadas parciales. Sale de la encuesta a empresas del INE, distinta de la de «Compárate», y por eso no coincide. El INE lo da por comunidad, así que las provincias de una misma comunidad tienen el mismo."],
  paro: ["Paro", "Trabajo", pc, "Personas sin empleo de cada 100 que trabajan o buscan trabajo."],
  paroJoven: ["Paro de menores de 25", "Trabajo", pc, "Jóvenes sin empleo de cada 100 que trabajan o buscan trabajo."],
  paroLargo: ["Lleva más de un año en paro", "Trabajo", pc, "De cada 100 personas en paro."],
  temporal: ["Contratos temporales", "Trabajo", pc, "De cada 100 asalariados."],
  parcial: ["Jornada parcial", "Trabajo", pc, "De cada 100 personas ocupadas."],
  actividad: ["Gente que trabaja o busca trabajo", "Trabajo", pc, "Porcentaje de la población de 16 años o más."],
  pib: ["PIB por habitante", "Economía", e0, "Lo que produce la provincia en un año, dividido entre sus habitantes."],
  industria: ["Empleo en la industria", "Economía", pc, "De cada 100 personas ocupadas."],
  campo: ["Empleo en el campo y la pesca", "Economía", pc, "De cada 100 personas ocupadas."],
  empresas: ["Empresas creadas", "Economía", (v) => `${N2.format(v)} por 1.000 hab.`, "Sociedades mercantiles nuevas en un año."],
  cierres: ["Empresas cerradas", "Economía", (v) => `${N2.format(v)} por 1.000 hab.`, "Sociedades mercantiles disueltas en un año."],
  crece: ["Crecimiento del PIB, con la inflación", "Economía", pc, "Aumento del PIB en un año, sin descontar la subida de los precios. Por eso es mayor que el crecimiento de «El pulso de España», que sí la descuenta."],
  ipc: ["Subida de los precios", "Economía", pc, "Cuánto han subido los precios en un año."],
  turismo: ["Noches de hotel", "Economía", (v) => `${N1.format(v)} por hab.`, "Noches de hotel en los últimos 12 meses por cada habitante."],
  poblacion: ["Habitantes", "Población", (v) => N0.format(v), "Población media del año."],
  edadMedia: ["Edad media", "Población", (v) => `${N1.format(v)} años`, "Edad media de los habitantes."],
  esperanza: ["Esperanza de vida", "Población", (v) => `${N1.format(v)} años`, "Años que viviría de media quien nace hoy si nada cambiara."],
  mayores: ["Mayores por cada 100 adultos", "Población", (v) => N1.format(v), "Personas de más de 64 años por cada 100 de 16 a 64."],
  natalidad: ["Nacimientos", "Población", (v) => `${N1.format(v)} por 1.000 hab.`, "Nacimientos en un año."],
  migracion: ["Saldo con el extranjero", "Población", (v) => `${N1.format(v)} por 1.000 hab.`, "Personas que llegan de otros países menos las que se van, en un año."],
  finDeMes: ["Llega con dificultad a fin de mes", "Cómo se vive", pc, "Personas en hogares con dificultad o mucha dificultad."],
  pobreza: ["Riesgo de pobreza o exclusión", "Cómo se vive", pc, "Ingresos muy bajos, carencias graves o muy poco empleo en casa."],
  imprevistos: ["No puede pagar un imprevisto", "Cómo se vive", pc, "Personas en hogares sin margen para un gasto inesperado."],
  vacaciones: ["No puede irse de vacaciones", "Cómo se vive", pc, "Ni una semana al año."],
  temperatura: ["No mantiene la casa a buena temperatura", "Cómo se vive", pc, "Personas en hogares que no pueden permitírselo."],
  rentaHogar: ["Ingresos de los hogares", "Cómo se vive", e0, "Renta neta media por hogar al año."],
  poblacionCrece: ["Crecimiento de la población", "Población", pc, "Cambio de la población en un año."],
};
const DE_VIDA = {
  propiedad: [(z) => (z.tenencia[0] == null ? null : z.tenencia[0] + (z.tenencia[1] ?? 0)), "condiciones"],
  enAlquiler: [(z) => z.tenencia[2], "condiciones"],
  paroJoven: [(z) => z.paro.jovenes, "empleo"],
  paroLargo: [(z) => z.largo, "empleo"],
  temporal: [(z) => z.temporal, "empleo"],
  parcial: [(z) => z.parcial, "empleo"],
  finDeMes: [(z) => (z.finMes[1] == null ? null : (z.finMes[0] ?? 0) + z.finMes[1]), "condiciones"],
  pobreza: [(z) => z.pobreza, "condiciones"],
  imprevistos: [(z) => z.imprevistos, "condiciones"],
  vacaciones: [(z) => z.vacaciones, "condiciones"],
  temperatura: [(z) => z.temperatura, "condiciones"],
  rentaHogar: [(z) => z.renta, "condiciones"],
};
const GRUPOS = ["Con tu sueldo", "Vivienda", "Trabajo", "Economía", "Cómo se vive", "Población"];

export function crearTerritorio({ $, D, sueldo, credito, impuesto }) {
  let capa = "metrosCompra";
  let elegida = "28";
  let otra = "";
  const abiertos = new Set(["Con tu sueldo", "Vivienda"]);
  let ejeX = "sueldo";
  let ejeY = "vivienda";

  const datos = (k) => {
    const P = D.provincias;
    const mapa = (f) => Object.fromEntries(CODIGOS.map((c) => [c, f(c)]).filter(([, v]) => Number.isFinite(v)));
    if (k === "metrosCompra") {
      const { tipo, anios } = credito();
      const tope = capitalMaximo(sueldo() * 0.35, tipo, anios) / 0.8;
      return { valores: mapa((c) => tope / P.vivienda.valores[c]), nacional: tope / P.vivienda.nacional, cuando: P.vivienda.cuando };
    }
    if (k === "metrosAlquiler") return { valores: mapa((c) => (sueldo() * 0.3) / P.alquiler.valores[c]), nacional: null, cuando: P.alquiler.cuando };
    if (k === "renta") return { valores: mapa((c) => impuesto(DE_COMUNIDAD[c])), nacional: null, cuando: "" };
    if (DE_VIDA[k]) {
      const V = D.vida;
      const [f, cuando] = DE_VIDA[k];
      return V ? { valores: mapa((c) => f(V.zonas[DE_COMUNIDAD[c]]) ?? NaN), nacional: f(V.zonas["Total Nacional"]), cuando: V[cuando] } : { valores: {}, nacional: null, cuando: "" };
    }
    if (k === "anios") return { valores: mapa((c) => (P.vivienda.valores[c] * CASA) / P.sueldo.valores[c]), nacional: (P.vivienda.nacional * CASA) / P.sueldo.nacional, cuando: P.vivienda.cuando };
    return P[k] ?? { valores: {}, nacional: null, cuando: "" };
  };
  const fecha = (t) => {
    const m = String(t).match(/^(\d{4})[ -]?([TM])?(\d+)?$/);
    if (!m) return t;
    if (m[2] === "T") return `${["primer", "segundo", "tercer", "cuarto"][m[3] - 1]} trimestre de ${m[1]}`;
    if (m[2] === "M") return `${new Intl.DateTimeFormat("es-ES", { month: "long" }).format(new Date(2000, m[3] - 1, 1))} de ${m[1]}`;
    return `año ${m[1]}`;
  };
  const orden = (v) => Object.entries(v).sort((a, b) => b[1] - a[1]);

  function clases(valores) {
    const l = Object.values(valores).sort((a, b) => a - b);
    const n = COLORES.length;
    const cortes = Array.from({ length: n - 1 }, (_, i) => l[Math.floor(((i + 1) * l.length) / n)]);
    return { cortes, color: (v) => (v == null ? "url(#vacio)" : COLORES[cortes.filter((c) => v >= c).length]), min: l[0], max: l.at(-1) };
  }

  function montar() {
    const { ancho, alto, vecinos, provincias } = MAPA;
    $("mapa").setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
    $("mapa").innerHTML = `<defs><linearGradient id="borde" x1="0" y1="0" x2="0" y2="1"><stop offset=".72" stop-color="#fff"/><stop offset=".82" stop-color="#000"/></linearGradient><mask id="funde"><rect width="${ancho}" height="${alto}" fill="url(#borde)"/></mask><pattern id="vacio" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#1b3f4a"/><path d="M0 0V8" stroke="#3a6470" stroke-width="3"/></pattern></defs>
<path d="${vecinos}" fill="#17394340" stroke="#1f4652" mask="url(#funde)"/>
<path d="M30 640H400L425 790M440 790V664H730V790" fill="none" stroke="#2f5662" stroke-width="2"/>
<g class="sombra" transform="translate(0 9)">${Object.values(provincias).map((d) => `<path d="${d}"/>`).join("")}</g>
<g id="provincias">${CODIGOS.map((c) => `<path data-c="${c}" d="${provincias[c]}"/>`).join("")}</g>
<path id="marca" fill="none"/><path id="marca2" fill="none"/>
<text x="40" y="662">Canarias</text><text x="508" y="786" text-anchor="middle">Ceuta</text><text x="658" y="786" text-anchor="middle">Melilla</text>`;
    $("capa").innerHTML = GRUPOS.map((g) => `<optgroup label="${g}">${Object.entries(CAPAS).filter(([, c]) => c[1] === g).map(([k, c]) => `<option value="${k}">${c[0]}</option>`).join("")}</optgroup>`).join("");
    const ops = CODIGOS.map((c) => `<option value="${c}">${PROVINCIAS[c]}</option>`).join("");
    $("provincia").innerHTML = ops;
    $("provincia2").innerHTML = `<option value="">Comparar con…</option>${ops}`;
    for (const id of ["eje-x", "eje-y"]) $(id).innerHTML = Object.entries(CAPAS).filter(([, c]) => c[1] !== "Con tu sueldo").map(([k, c]) => `<option value="${k}">${c[0]}</option>`).join("");
    const toca = (e) => {
      const c = e.target.closest("[data-c]")?.dataset.c;
      if (!c) return;
      elegida = c;
      pintar();
    };
    for (const id of ["mapa", "altas", "bajas", "nube"]) $(id).addEventListener("click", toca);
    $("provincia-tabla").addEventListener("toggle", (e) => {
      const g = e.target.dataset?.g;
      if (g) abiertos[e.target.open ? "add" : "delete"](g);
    }, true);
    $("mapa").addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const c = e.target.closest("[data-c]")?.dataset.c;
      const v = c && datos(capa).valores[c];
      $("pista").textContent = c ? `${PROVINCIAS[c]}: ${v == null ? "sin dato" : CAPAS[capa][2](v)}` : "";
    });
    $("mapa").addEventListener("pointerleave", () => ($("pista").textContent = ""));
    $("capa").addEventListener("input", (e) => {
      capa = e.target.value;
      pintar();
    });
    const pasa = (d) => () => {
      const k = [...$("capa").options].map((o) => o.value);
      capa = k[(k.indexOf(capa) + d + k.length) % k.length];
      pintar();
    };
    $("capa-antes").addEventListener("click", pasa(-1));
    $("capa-despues").addEventListener("click", pasa(1));
    $("provincia").addEventListener("input", (e) => {
      elegida = e.target.value;
      pintar();
    });
    $("provincia2").addEventListener("input", (e) => {
      otra = e.target.value;
      pintar();
    });
    $("eje-x").addEventListener("input", (e) => {
      ejeX = e.target.value;
      pintarNube();
    });
    $("eje-y").addEventListener("input", (e) => {
      ejeY = e.target.value;
      pintarNube();
    });
  }

  function pintarFicha() {
    const lados = [elegida, otra].filter((c, i, l) => c && l.indexOf(c) === i);
    const { tipo, anios } = credito();
    const P = D.provincias;
    const suma = lados.map((c) => {
      const precio = P.vivienda.valores[c] * CASA;
      const alq = P.alquiler.valores[c] * CASA;
      const s = sueldo();
      const q = cuota(precio * 0.8, tipo, anios * 12);
      return { precio, q, alq, pq: s ? (q / s) * 100 : null, pa: s ? (alq / s) * 100 : null };
    });
    const frase = (c, x) =>
      `En ${PROVINCIAS[c]}, una casa de ${CASA} m² se tasa de media en ${e0(x.precio)}. La hipoteca saldría por ${e0(x.q)} al mes${x.pq ? `, el ${pc(x.pq)} de tu sueldo neto` : ""}. ${Number.isFinite(x.alq) ? `Alquilarla costaría unos ${e0(x.alq)}${x.pa ? `, el ${pc(x.pa)}` : ""}.` : "No hay dato de alquiler: Navarra y el País Vasco no entran en la estadística del Ministerio."}`;
    $("provincia-texto").innerHTML = lados.map((c, i) => `<p>${frase(c, suma[i])}</p>`).join("");
    const fila = ([k, c]) => {
      const d = datos(k);
      const l = orden(d.valores).map((x) => x[0]);
      const celda = (p) => {
        const v = d.valores[p];
        return `<td>${v == null ? "Sin dato" : c[2](v)}${lados.length === 1 && v != null && k !== "sueldo" && k !== "renta" && !DE_VIDA[k] && k !== "poblacion" ? `<small>${l.indexOf(p) + 1}.º de ${l.length}</small>` : ""}</td>`;
      };
      return `<tr${k === capa ? ' class="tuya"' : ""}><th scope="row">${c[0]}</th>${lados.map(celda).join("")}<td>${d.nacional == null ? "–" : c[2](d.nacional)}</td></tr>`;
    };
    $("provincia-tabla").innerHTML = GRUPOS.map((g) => {
      const filas = Object.entries(CAPAS).filter(([, c]) => c[1] === g).map(fila);
      return `<details data-g="${g}"${abiertos.has(g) ? " open" : ""}><summary>${g}</summary><table><thead><tr><th scope="col">Dato</th>${lados.map((c) => `<th scope="col">${PROVINCIAS[c]}</th>`).join("")}<th scope="col">España</th></tr></thead><tbody>${filas.join("")}</tbody></table></details>`;
    }).join("") + (lados.length === 1 ? "<p>El puesto va de mayor a menor. Los datos de «Cómo se vive», y algunos de trabajo y vivienda, son de toda la comunidad.</p>" : "");
  }

  function pintarNube() {
    const X = datos(ejeX);
    const Y = datos(ejeY);
    const p = CODIGOS.filter((c) => X.valores[c] != null && Y.valores[c] != null).map((c) => [c, X.valores[c], Y.valores[c]]);
    const svg = $("nube");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    $("eje-x").value = ejeX;
    $("eje-y").value = ejeY;
    if (!W || p.length < 5) return;
    const log = (k) => k === "poblacion";
    const esc = (l, k, a, b) => {
      const f = log(k) ? Math.log : (v) => v;
      const lo = f(Math.min(...l));
      const hi = f(Math.max(...l));
      const r = (hi - lo || 1) * 0.06;
      return (v) => a + ((f(v) - lo + r) / (hi - lo + 2 * r)) * (b - a);
    };
    const sx = esc(p.map((x) => x[1]), ejeX, 8, W - 8);
    const sy = esc(p.map((x) => x[2]), ejeY, H - 46, 26);
    const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    const mx = media(p.map((x) => x[1]));
    const my = media(p.map((x) => x[2]));
    const cov = p.reduce((a, x) => a + (x[1] - mx) * (x[2] - my), 0);
    const r = cov / Math.sqrt(p.reduce((a, x) => a + (x[1] - mx) ** 2, 0) * p.reduce((a, x) => a + (x[2] - my) ** 2, 0));
    const fx = CAPAS[ejeX][2];
    const fy = CAPAS[ejeY][2];
    const ext = [...new Set([orden(Y.valores)[0][0], orden(X.valores)[0][0], orden(Y.valores).at(-1)[0], elegida, otra].filter((c) => p.some((x) => x[0] === c)))];
    const puestos = [];
    const letras = ext
      .reverse()
      .map((c) => {
        const x = p.find((q) => q[0] === c);
        const px = sx(x[1]);
        const py = sy(x[2]);
        const fin = px > W * 0.6;
        const t = { x: fin ? px - 11 : px + 11, y: py + 5 };
        if (puestos.some((q) => Math.abs(q.y - t.y) < 17 && Math.abs(q.x - t.x) < 130)) return "";
        puestos.push(t);
        return `<text class="${c === elegida ? "dato" : ""}" x="${t.x}" y="${t.y}" text-anchor="${fin ? "end" : "start"}">${PROVINCIAS[c]}</text>`;
      })
      .join("");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `<path d="M8 ${H - 34}H${W - 8}" stroke="#3d606b" stroke-width="1.5"/>${p
      .map(([c, a, b]) => `<circle data-c="${c}" cx="${sx(a).toFixed(1)}" cy="${sy(b).toFixed(1)}" r="${c === elegida || c === otra ? 9 : 6}" fill="${c === elegida ? "#fff" : c === otra ? "#8fdcc0" : "#f47b20"}" stroke="#0c252c" stroke-width="1.5"><title>${PROVINCIAS[c]}: ${fx(a)}, ${fy(b)}</title></circle>`)
      .join("")}${letras}<text x="8" y="14">↑ ${CAPAS[ejeY][0]}</text><text x="${W - 8}" y="${H - 12}" text-anchor="end">${CAPAS[ejeX][0]} →</text>`;
    const fuerza = Math.abs(r) < 0.25 ? "" : Math.abs(r) < 0.5 ? "un poco" : Math.abs(r) < 0.75 ? "bastante" : "mucho";
    $("nube-texto").textContent = ejeX === ejeY ? "Elige dos datos distintos." : fuerza ? `Cuando sube uno, el otro ${r > 0 ? "también tiende a subir" : "tiende a bajar"} ${fuerza}. Que vayan juntos no significa que uno cause el otro.` : "Entre estos dos datos no se ve una relación clara.";
    svg.setAttribute("aria-label", `${CAPAS[ejeY][0]} y ${CAPAS[ejeX][0]} de cada provincia. ${$("nube-texto").textContent}`);
  }

  function pintar() {
    if (!D.provincias) return;
    if (!$("provincias")) montar();
    const c = CAPAS[capa];
    const d = datos(capa);
    const personal = c[1] === "Con tu sueldo";
    const vacio = personal && !sueldo();
    const valores = vacio ? {} : d.valores;
    const k = clases(valores);
    for (const p of $("provincias").children) {
      const v = valores[p.dataset.c];
      p.setAttribute("fill", k.color(v));
    }
    $("marca").setAttribute("d", MAPA.provincias[elegida]);
    $("marca2").setAttribute("d", otra ? MAPA.provincias[otra] : "");
    $("capa").value = capa;
    $("provincia").value = elegida;
    $("provincia2").value = otra;
    const l = orden(valores);
    $("mapa-titulo").textContent = vacio
      ? "Pon tu sueldo en «Mis datos»"
      : capa === "metrosCompra"
        ? `Con tu sueldo comprarías ${m2(l.at(-1)[1])} en ${PROVINCIAS[l.at(-1)[0]]} y ${m2(l[0][1])} en ${PROVINCIAS[l[0][0]]}`
        : capa === "metrosAlquiler"
          ? `Con tu sueldo alquilarías ${m2(l.at(-1)[1])} en ${PROVINCIAS[l.at(-1)[0]]} y ${m2(l[0][1])} en ${PROVINCIAS[l[0][0]]}`
          : `${c[0]}: ${c[2](l[0][1])} en ${PROVINCIAS[l[0][0]]} y ${c[2](l.at(-1)[1])} en ${PROVINCIAS[l.at(-1)[0]]}`;
    if (DE_VIDA[capa] && !vacio) {
      const de = (x) => NOMBRE_COMUNIDAD[DE_COMUNIDAD[x]] ?? DE_COMUNIDAD[x];
      $("mapa-titulo").textContent = `${c[0]}: ${c[2](l[0][1])} en ${de(l[0][0])} y ${c[2](l.at(-1)[1])} en ${de(l.at(-1)[0])}`;
    }
    if (capa === "sueldo") $("mapa-titulo").textContent = `Sueldo medio: de ${e0(l.at(-1)[1])} a ${e0(l[0][1])} al año`;
    if (capa === "renta" && !vacio) $("mapa-titulo").textContent = `Con tu sueldo pagarías de ${e0(l.at(-1)[1])} a ${e0(l[0][1])} de IRPF`;
    $("mapa-texto").textContent = `${c[3]} ${d.nacional != null && !vacio ? `En España: ${c[2](d.nacional)}. ` : ""}${d.cuando ? `Dato: ${fecha(d.cuando)}. ` : ""}Toca una provincia para verla a fondo.`;
    $("mapa").setAttribute("aria-label", $("mapa-titulo").textContent);
    const corto = (v) => (v >= 1e4 && capa === "poblacion" ? `${N0.format(v / 1000)} mil` : c[2](v).replace(/ por .*$/, ""));
    $("escala").innerHTML = vacio ? "" : `<div>${COLORES.map((x) => `<i style="background:${x}"></i>`).join("")}</div><span>${corto(k.min)}</span><span>${corto(k.max)}</span>`;
    const li = ([p, v]) => `<li><button type="button" data-c="${p}">${PROVINCIAS[p]}<b>${c[2](v)}</b></button></li>`;
    $("altas").innerHTML = l.slice(0, 6).map(li).join("");
    $("bajas").innerHTML = l.slice(-6).reverse().map(li).join("");
    pintarFicha();
    pintarNube();
  }
  return pintar;
}
