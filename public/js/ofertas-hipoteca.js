import { plan, tae } from "./hipoteca.js";
import { evolucion } from "./graficas.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const pc = (v) => `${N2.format(v).replace("-", "−")}\u00a0%`;
const COLOR = { fija: "#2f6f9f", variable: "#f47b20", mixta: "#17765a" };
const NOMBRE = { fija: "fija", variable: "variable", mixta: "mixta" };
const mayus = (t) => t[0].toUpperCase() + t.slice(1);

export function calcularOferta({ capital, anios, clase, interes, diferencial, fijos = 0, seguros = 0, hoy, luego }) {
  const variable = (t) => (t === 0 ? hoy : luego) + diferencial;
  const tipo = clase === "fija" ? () => interes : clase === "variable" ? variable : (t) => (t < fijos ? interes : luego + diferencial);
  const P = plan({ capital, meses: anios * 12, tipo });
  const alMes = seguros / 12;
  const cada = P.cuotas.filter((_, i) => i % 12 === 0);
  return { clase, cada, primera: cada[0], mayor: Math.max(...cada), intereses: Math.max(0, P.total - capital), seguros: seguros * anios, total: P.total + seguros * anios, tae: tae(capital, P.cuotas.map((c) => c + alMes)) };
}

export function empate(fija, variable) {
  const gana = (e) => calcularOferta({ ...variable, luego: e }).total < calcularOferta(fija).total;
  let a = -2;
  let b = 20;
  if (!gana(a) || gana(b)) return null;
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2;
    if (gana(m)) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

export function crearOfertasHipoteca({ $, numero, hipoteca, euribor, medias, neto, mes }) {
  let movido = false;
  const n = (id, max) => Math.max(0, Math.min(max, numero($(id).value)));
  const puesto = (...ids) => ids.every((id) => $(id).value.trim() !== "");
  $("m-oh-euribor").addEventListener("input", (e) => {
    e.stopPropagation();
    movido = true;
    pintar();
  });

  function pintar() {
    const H = hipoteca();
    const hoy = euribor();
    const capital = H.precio - H.entrada;
    const mando = $("m-oh-euribor");
    if (!movido && hoy != null) mando.value = Math.round(hoy * 4) / 4;
    const luego = movido ? +mando.value : hoy ?? 0;
    $("oh-euribor-valor").textContent = pc(luego);
    const M = medias();
    $("oh-medias").textContent = M ? `De media, las hipotecas nuevas de ${mes(M.mes)} empezaron al ${pc(M.fija)} las fijas y al ${pc(M.variable)} las variables, según el INE.${hoy != null ? ` El euríbor está en el ${pc(hoy)}.` : ""}` : "";
    const comun = { capital, anios: H.anios, hoy, luego };
    const ofertas = {};
    if (puesto("oh-f")) ofertas.fija = { ...comun, clase: "fija", interes: n("oh-f", 25), seguros: n("oh-f-seguros", 1e5) };
    if (hoy != null && puesto("oh-v")) ofertas.variable = { ...comun, clase: "variable", diferencial: n("oh-v", 25), seguros: n("oh-v-seguros", 1e5) };
    if (hoy != null && puesto("oh-m", "oh-m-anios", "oh-m-dif")) ofertas.mixta = { ...comun, clase: "mixta", interes: n("oh-m", 25), fijos: Math.round(n("oh-m-anios", 40)), diferencial: n("oh-m-dif", 25), seguros: n("oh-m-seguros", 1e5) };
    const claves = Object.keys(ofertas);
    const listo = H.precio > 0 && capital > 0 && claves.length > 0;
    $("oh-datos").hidden = !listo;
    if (!listo) {
      $("oh-titulo").textContent = "¿Fija, variable o mixta?";
      $("oh-texto").textContent = !(H.precio > 0) ? "Escribe el precio de la casa y las ofertas que tengas. Con dos o más, las compara." : capital <= 0 ? "Con esa entrada no necesitas hipoteca." : hoy == null && (puesto("oh-v") || puesto("oh-m")) ? "El euríbor no está disponible ahora. Prueba con una oferta fija." : "Escribe el interés de las ofertas que tengas. Con dos o más, las compara.";
      return;
    }
    const R = claves.map((k) => calcularOferta(ofertas[k])).sort((a, b) => a.total - b.total);
    const [mejor, segunda] = R;
    const cambia = claves.some((k) => k !== "fija");
    const con = cambia ? ` Es con el euríbor en el ${pc(luego)} desde el segundo año.` : "";
    if (segunda) {
      const d = segunda.total - mejor.total;
      $("oh-titulo").textContent = d < 1 ? "Te cuestan lo mismo" : `Sale mejor la ${NOMBRE[mejor.clase]}`;
      $("oh-texto").textContent = `${d < 1 ? "" : `Pagarías ${e0(d)} menos en total que con la ${NOMBRE[segunda.clase]}.`}${con}`;
    } else {
      $("oh-titulo").textContent = `Con la ${NOMBRE[mejor.clase]} pagarías ${e0(mejor.primera)} al mes`;
      $("oh-texto").textContent = `${e0(mejor.intereses)} de intereses en ${H.anios} años.${con} Añade otra oferta y las compara.`;
    }
    const corte = ofertas.fija && ofertas.variable ? empate(ofertas.fija, ofertas.variable) : null;
    $("oh-corte").textContent = !(ofertas.fija && ofertas.variable) ? "" : corte == null ? "" : `La variable gana a la fija si el euríbor se queda, de media, por debajo del ${pc(corte)}.`;
    const ordenadas = claves.map((k) => R.find((x) => x.clase === k));
    const fila = (t, f) => `<tr><th scope="row">${t}</th>${ordenadas.map((x) => `<td>${f(x)}</td>`).join("")}</tr>`;
    $("oh-tabla").innerHTML = `<table><thead><tr><th scope="col">Dato</th>${claves.map((k) => `<th scope="col">${mayus(NOMBRE[k])}</th>`).join("")}</tr></thead><tbody>${fila("Primera cuota", (x) => e0(x.primera))}${fila("Cuota más alta", (x) => e0(x.mayor))}${fila("Intereses", (x) => e0(x.intereses))}${ordenadas.some((x) => x.seguros) ? fila("Seguros", (x) => e0(x.seguros)) : ""}${fila("Pagas en total", (x) => e0(x.total)).replace("<tr>", '<tr class="tuya">')}${fila("TAE", (x) => pc(x.tae))}</tbody></table>`;
    const fin = H.anios;
    const serie = (x) => (fin === 1 ? [x.cada[0], x.cada[0]] : x.cada);
    const elegido = Math.min(serie(ordenadas[0]).length - 1, 1);
    evolucion($("oh-grafica"), { series: ordenadas.map((x) => ({ color: COLOR[x.clase], valores: serie(x) })), elegido, inicio: "Año 1", fin: `Año ${fin}`, titulo: (t) => `Año ${Math.min(fin, t + 1)}`, detalle: (t) => ordenadas.map((x) => `${mayus(NOMBRE[x.clase])} ${e0(serie(x)[t])}`).join(", ") });
    $("oh-grafica").setAttribute("aria-label", `Cuota de cada año. En el segundo, ${ordenadas.map((x) => `${NOMBRE[x.clase]} ${e0(serie(x)[elegido])}`).join(", ")}.`);
    $("oh-leyenda").innerHTML = claves.map((k) => `<li><i style="background:${COLOR[k]}"></i>${mayus(NOMBRE[k])}</li>`).join("");
    const mueven = claves.filter((k) => k !== "fija" && !(k === "mixta" && ofertas.mixta.fijos >= fin));
    $("oh-prueba").hidden = !mueven.length || fin < 2;
    if ($("oh-prueba").hidden) return;
    const sueldo = neto();
    const casos = [...new Set([0, 1, 2, 3, 4, 5, 6])].map((e) => [e, mueven.map((k) => calcularOferta({ ...ofertas[k], luego: e }))]);
    const despues = (x) => x.cada[x.clase === "mixta" ? Math.max(1, ofertas.mixta.fijos) : 1];
    $("oh-casos").innerHTML = `<table><thead><tr><th scope="col">Euríbor</th>${mueven.map((k) => `<th scope="col">${mayus(NOMBRE[k])}</th>`).join("")}${sueldo > 0 ? `<th scope="col">De tu sueldo</th>` : ""}</tr></thead><tbody>${casos.map(([e, l]) => `<tr><th scope="row">${pc(e)}</th>${l.map((x) => `<td>${e0(despues(x))}</td>`).join("")}${sueldo > 0 ? `<td>${pc(Math.round((Math.max(...l.map(despues)) / sueldo) * 100))}</td>` : ""}</tr>`).join("")}</tbody></table>`;
  }

  return { pintar };
}
