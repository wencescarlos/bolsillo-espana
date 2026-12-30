import { alVer, contar, pon } from "./animar.js";
import { nomina } from "./fiscal.js";
import { MESES, crearMeses } from "./meses.js";
import { declaracion } from "./renta.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const pc = (v) => `${N1.format(v)}\u00a0%`;
const cifra = (v) => N2.format(v).replace(/,00$/, "");

export const CONCEPTOS = {
  horas: ["Horas extra", true, "horas extra"],
  formacion: ["Horas de formación", true, "formación"],
  beca: ["Beca de formación", false, "beca", 8],
  pluses: ["Noches, festivos, turnos o guardias", true, "pluses"],
  comisiones: ["Comisiones u objetivos", false, "comisiones"],
  beneficios: ["Paga de beneficios o bonus", false, "beneficios", 2],
  otros: ["Otros cobros", false, "otros cobros"],
};
const idMes = (k) => (k === "beneficios" ? "y-cuando" : `y-${k}-cuando`);
const CAMBIOS = [["1", "Igual"], ["0", "Nada"], ["0.5", "La mitad"], ["0.75", "Un 25 % menos"], ["1.25", "Un 25 % más"], ["1.5", "La mitad más"], ["2", "El doble"]];
const NIVELES = { tranquilo: ["Tranquilo", 0.7, "un 30 % menos de variables"], normal: ["Normal", 1, "las variables que has puesto"], fuerte: ["Fuerte", 1.3, "un 30 % más de variables"] };

export function repartir({ bruto, mes, extra, pagas, variables }) {
  const suyo = Object.values(variables).reduce((a, v) => a + v, 0);
  const dos = pagas > 12;
  if (!(mes > 0)) {
    const fijo = Math.max(0, bruto - suyo);
    const cada = dos ? (extra > 0 ? Math.min(extra, fijo / 2) : fijo / 14) : 0;
    return { mes: (fijo - cada * 2) / 12, extra: cada, suelto: 0, sobra: Math.max(0, suyo - bruto), total: Math.max(bruto, suyo) };
  }
  const libre = bruto - mes * 12 - suyo;
  const cada = !dos ? 0 : extra > 0 ? extra : Math.max(0, Math.min(mes, libre / 2));
  const resto = libre - cada * 2;
  return { mes, extra: cada, suelto: resto > 1 ? resto : 0, sobra: resto < -1 ? -resto : 0, total: bruto - Math.min(0, resto) };
}

export function proyectar(antes, variables, { subida, cambios, nivel }) {
  const s = 1 + subida / 100;
  const v = Object.fromEntries(Object.entries(variables).map(([k, x]) => [k, x * (cambios[k] ?? 1) * nivel * (CONCEPTOS[k][1] ? s : 1)]));
  v.otros = (v.otros ?? 0) + antes.suelto * (cambios.otros ?? 1) * nivel;
  const mes = antes.mes * s;
  const extra = antes.extra * s;
  return { mes, extra, variables: v, total: mes * 12 + extra * 2 + Object.values(v).reduce((a, x) => a + x, 0) };
}

export function retencionJusta(bruto, fijo, perfil, comunidad) {
  const dec = declaracion(bruto, perfil, comunidad);
  if (!dec) return null;
  const N = nomina(bruto, perfil);
  const sujeto = bruto - N.flexible;
  const corta = Math.min(N.tipo, nomina(fijo, perfil).tipo);
  return { total: dec.total, tipo: N.tipo, corta, justa: sujeto > 0 ? Math.max(0, ((dec.total - N.aCuenta) / sujeto) * 100) : 0, falta: dec.total - N.aCuenta - (sujeto * corta) / 100 };
}

export function crearProximo({ $, D, numero, sueldo, comunidad, ponSueldo }) {
  const claves = Object.keys(CONCEPTOS);
  const COPIAS = ["y-bruto", "y-mes", "y-extra"];
  let mios = new Set();
  let abiertos = new Set();
  let nivel = "normal";
  let guardado = null;
  let plan = null;
  const valor = (id) => Math.max(0, Math.min(5e6, numero($(id).value)));
  const dibujar = crearMeses($("y-meses"), $("y-dato"), $("y-detalle"));

  $("y-conceptos").innerHTML = claves.map((k) => `<button type="button" data-k="${k}" aria-pressed="false">${CONCEPTOS[k][0]}</button>`).join("");
  $("y-filas").innerHTML = claves
    .map(
      (k) => `<div class="y-fila" data-k="${k}" hidden><b>${CONCEPTOS[k][0]}</b>
<label>En 2026, bruto<span class="euro"><input id="y-${k}" inputmode="decimal" value="0" maxlength="10"><i>€</i></span></label>
<label>En 2027<select id="y-${k}-cambio">${CAMBIOS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></label>
<label>Cuándo lo cobro<select id="${idMes(k)}"><option value="">Repartido en el año</option>${MESES.map((m, i) => `<option value="${i}"${i === CONCEPTOS[k][3] ? " selected" : ""}>En ${m.toLowerCase()}</option>`).join("")}</select></label></div>`,
    )
    .join("");
  $("y-niveles").innerHTML = Object.entries(NIVELES).map(([k, [t]]) => `<label><input type="radio" name="y-nivel" value="${k}"${k === nivel ? " checked" : ""}><span><b>${t}</b><strong></strong><small></small></span></label>`).join("");

  $("proximo").addEventListener("input", (e) => {
    if ([...COPIAS, "y-subida"].includes(e.target.id)) mios.add(e.target.id);
    if (e.target.name === "y-nivel") nivel = e.target.value;
  }, true);
  $("y-conceptos").addEventListener("click", (e) => {
    const k = e.target.closest("button")?.dataset.k;
    if (!k) return;
    if (abiertos.has(k)) {
      abiertos.delete(k);
      $(`y-${k}`).value = "0";
    } else abiertos.add(k);
    $(`y-${k}`).dispatchEvent(new Event("input", { bubbles: true }));
  });
  $("y-usar").addEventListener("click", () => {
    if (guardado) {
      const { mios: copiados, ...antes } = guardado;
      guardado = null;
      mios = new Set(copiados);
      ponSueldo(antes);
      $("y-usado").textContent = "Hecho. Vuelves a tener tu sueldo de antes.";
    } else {
      const ahora = ponSueldo();
      guardado = { ...ahora, mios: [...mios] };
      COPIAS.forEach((id) => mios.add(id));
      ponSueldo({ ...ahora, modo: "bruto", anio: "2027", cantidad: cifra(plan.total), "mes-normal": cifra(plan.mes), "cada-extra": cifra(plan.extra) });
      $("y-usado").textContent = "Hecho. Toda la página usa ya tu previsión de 2027.";
    }
  });

  function rellenar(N) {
    const copia = { "y-bruto": N.escrito, "y-mes": N.perfil.unidas ? numero($("mes-normal").value) : 0, "y-extra": N.perfil.pagas > 12 ? numero($("cada-extra").value) : 0 };
    for (const id of COPIAS) if (!mios.has(id)) $(id).value = cifra(copia[id]);
    const ipc = D.ipc?.partidas.general.anual.at(-1)[1];
    if (!mios.has("y-subida") && ipc != null) $("y-subida").value = N1.format(Math.max(0, ipc)).replace(/,0$/, "");
  }

  function pintar() {
    const N = sueldo();
    if (!guardado) rellenar(N);
    const pagas = N.perfil.pagas;
    $("y-extra").closest("label").hidden = pagas === 12;
    for (const k of claves) {
      const abierto = abiertos.has(k) || valor(`y-${k}`) > 0;
      $("y-filas").querySelector(`[data-k="${k}"]`).hidden = !abierto;
      $("y-conceptos").querySelector(`[data-k="${k}"]`).setAttribute("aria-pressed", abierto);
    }
    const variables = Object.fromEntries(claves.map((k) => [k, valor(`y-${k}`)]));
    const cambios = Object.fromEntries(claves.map((k) => [k, +$(`y-${k}-cambio`).value]));
    const antes = repartir({ bruto: valor("y-bruto"), mes: valor("y-mes"), extra: valor("y-extra"), pagas, variables });
    const hay = antes.total > 0;
    $("y-resultado").hidden = !hay;
    $("y-usar").textContent = guardado ? "Volver a mi sueldo de antes" : "Usar este 2027 en toda la página";
    if (!hay) {
      $("proximo-titulo").textContent = "Tu 2027, a partir de tu 2026";
      $("proximo-texto").textContent = "Pon lo que has cobrado en 2026 para empezar.";
      $("y-aviso").textContent = "";
      return;
    }
    const subida = Math.max(-50, Math.min(100, numero($("y-subida").value)));
    const fuera = N.fuera;
    const p26 = { ...N.perfil, anio: 2026 };
    const p27 = { ...N.perfil, anio: 2027 };
    const haz = (q) => proyectar(antes, variables, { subida, cambios, nivel: NIVELES[q][1] });
    const varia = Object.values(haz("normal").variables).reduce((a, v) => a + v, 0) > 1;
    if (!varia) nivel = "normal";
    plan = haz(nivel);
    const A = nomina(antes.total + fuera, p26);
    const B = nomina(plan.total + fuera, p27);
    const suma = Object.values(plan.variables).reduce((a, v) => a + v, 0);
    const t = 1 - B.tipo / 100;
    const deSuelto = antes.suelto * cambios.otros * NIVELES[nivel][1];
    const mesNeto = (B.neto - (plan.extra * 2 + suma) * t) / 12;

    $("y-aviso").textContent = antes.sobra
      ? `Lo que has puesto suma ${e0(antes.sobra)} más que tu bruto de 2026. Revisa las cifras; mientras tanto uso la suma.`
      : antes.suelto
        ? `Te quedan ${e0(antes.suelto)} de 2026 sin explicar. Los cuento como otros cobros, repartidos en el año. Marca arriba de dónde salen y el cálculo será mejor.`
        : "";
    const d = B.neto - A.neto;
    $("proximo-titulo").textContent = `En 2027 te llegarían unos ${e0(Math.round(B.neto / 10) * 10)}`;
    $("proximo-texto").textContent = `Son ${e0(plan.total)} brutos. ${Math.abs(d) < 1 ? "Lo mismo que en 2026" : `${e0(Math.abs(d))} netos ${d > 0 ? "más" : "menos"} que en 2026`}, con una subida del ${pc(subida)} en tu sueldo fijo${varia ? ` y ${NIVELES[nivel][2]}` : ""}.`;

    $("y-niveles").hidden = !varia;
    for (const x of $("y-niveles").children) {
      const k = x.querySelector("input").value;
      const q = haz(k);
      x.querySelector("input").checked = k === nivel;
      contar(x.querySelector("strong"), nomina(q.total + fuera, p27).neto, e0);
      x.querySelector("small").textContent = `${e0(q.total)} brutos`;
    }

    const sueltos = MESES.map((_, i) => claves.filter((k) => plan.variables[k] > 0.5 && $(idMes(k)).value === `${i}`).map((k) => [CONCEPTOS[k][2], k === "otros" ? plan.variables.otros - deSuelto : plan.variables[k]]).filter((x) => x[1] > 0.5));
    const bonos = sueltos.map((l) => l.reduce((a, x) => a + x[1], 0) * t);
    const media = (suma * t - bonos.reduce((a, v) => a + v, 0)) / 12;
    const meses = MESES.map((_, i) => ({ base: Math.max(0, mesNeto), media, extra: i === 5 || i === 11 ? plan.extra * t : 0, bono: bonos[i], nombre: `de ${sueltos[i].map((x) => x[0]).join(" y ")}` }));
    const alto = meses.map((m) => m.base + m.media + m.extra + m.bono);
    const mayor = alto.indexOf(Math.max(...alto));
    dibujar(meses, alto[mayor] - Math.min(...alto) > 1 ? [mayor, `Tu mejor mes, ${MESES[mayor].toLowerCase()}`] : [0, "Cada mes"]);
    $("y-meses").setAttribute("aria-label", `En un mes normal te llegarían ${e0(mesNeto + media)}, y en ${MESES[mayor].toLowerCase()}, ${e0(alto[mayor])}.`);
    const claro = { base: true, extra: plan.extra > 0.5, bono: bonos.some((v) => v > 0.5), media: media > 0.5 };
    for (const li of $("y-claves").children) li.hidden = !claro[li.dataset.k];
    $("y-nota").textContent = media > 0.5 ? "Lo que has dejado repartido en el año sale por igual en los 12 meses." : "";

    const de26 = { ...variables, otros: variables.otros + antes.suelto };
    const filas = [
      ["Sueldo de los 12 meses", antes.mes * 12, plan.mes * 12],
      ["Pagas extra", antes.extra * 2, plan.extra * 2],
      ...claves.map((k) => [CONCEPTOS[k][0], de26[k], plan.variables[k]]),
      ["Total bruto", antes.total, plan.total, 1],
      ["IRPF", -A.irpf, -B.irpf],
      ["Seguridad Social", -A.ss, -B.ss],
      ["Otros descuentos", -(A.plan + A.flexible + A.sindicato - fuera), -(B.plan + B.flexible + B.sindicato - fuera)],
      ["Te llega", A.neto, B.neto, 1],
    ].filter(([, a, b]) => Math.abs(a) > 0.5 || Math.abs(b) > 0.5);
    $("y-tabla").innerHTML = `<table><thead><tr><th scope="col">Al año</th><th scope="col">2026</th><th scope="col">2027</th><th scope="col">Cambio</th></tr></thead><tbody>${filas.map(([n, a, b, f]) => `<tr${f ? ' class="tuya"' : ""}><th scope="row">${n}</th><td>${e0(a)}</td><td>${e0(b)}</td><td>${Math.abs(b - a) < 0.5 ? "Igual" : `${b > a ? "+" : ""}${e0(b - a)}`}</td></tr>`).join("")}</tbody></table>`;

    const queda = claves.filter((k) => plan.variables[k] > 1).map((k) => [CONCEPTOS[k][0], plan.variables[k], Math.max(0, B.neto - nomina(plan.total + fuera - plan.variables[k], p27).neto)]);
    $("y-queda-caja").hidden = !queda.length;
    pon($("y-queda"), queda.map(([n, v, q]) => `<div class="mas"><div>${n}<small>De ${e0(v)} brutos</small></div><b>${e0(q)}</b><span><i style="width:${Math.min(100, (q / v) * 100)}%"></i></span></div>`).join(""));

    const R = retencionJusta(plan.total + fuera, plan.mes * 12 + plan.extra * 2 + fuera, p27, comunidad());
    $("y-irpf-caja").hidden = !R;
    if (R) {
      const pide = Math.ceil(R.justa * 10) / 10;
      const mira = R.tipo - R.corta > 0.3 && R.falta > 50;
      $("y-irpf-titulo").textContent = pide - R.tipo > 0.1 ? `Para no pagar en la declaración, pide un ${pc(pide)} de IRPF` : `Con un ${N2.format(R.tipo)}\u00a0% de IRPF vas bien`;
      $("y-irpf-texto").textContent = `${pide - R.tipo > 0.1 ? `Con este sueldo te retendrían el ${N2.format(R.tipo)}\u00a0%, un poco menos de lo que te tocaría en tu comunidad.` : "Es lo que te tocaría con este sueldo, y llega para cubrir la declaración."}${mira ? ` Mira tu nómina de enero: si la empresa solo cuenta tu sueldo fijo, te retendrá cerca del ${N2.format(R.corta)}\u00a0% y la declaración te saldría a pagar unos ${e0(R.falta)}.` : ""} Puedes pedir por escrito que te retengan más, nunca menos.`;
    }
  }

  alVer($("y-meses"), () => $("y-meses").closest(".pieza").classList.add("sale"));
  return {
    pintar,
    estado: () => ({ mios: [...mios], abiertos: [...abiertos], nivel, guardado }),
    recuperar: (s) => {
      if (!s) return;
      mios = new Set(s.mios);
      abiertos = new Set(s.abiertos);
      nivel = s.nivel in NIVELES ? s.nivel : "normal";
      guardado = s.guardado ?? null;
    },
  };
}
