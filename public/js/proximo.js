import { ANTES, DESPUES } from "./anios.js";
import { alVer, contar, pon } from "./animar.js";
import { REGLAS, ULTIMAS_REGLAS, nomina } from "./fiscal.js";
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
const idCambio = (k) => (k === "horas" ? "y-horas-prevision" : `y-${k}-cambio`);
const CAMBIOS = [["1", "Igual"], ["0", "No contar"], ["0.5", "La mitad"], ["0.75", "Un 25 % menos"], ["1.25", "Un 25 % más"], ["1.5", "La mitad más"], ["2", "El doble"]];
const NIVELES = { fijo: ["Solo lo fijo", " y sin variables"], previsto: ["Tu previsión", " y lo que has previsto de lo demás"], todo: [`Como en ${ANTES}`, ` y las mismas variables que en ${ANTES}`] };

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

export function proyectar(antes, variables, { subida, cambios }) {
  const s = 1 + subida / 100;
  const v = Object.fromEntries(Object.entries(variables).map(([k, x]) => [k, x * (cambios[k] ?? 1) * (CONCEPTOS[k][1] ? s : 1)]));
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
  const COPIAS = { "y-bruto": "cantidad", "y-mes": "mes-normal", "y-extra": "cada-extra" };
  const claves = Object.keys(CONCEPTOS);
  let mios = new Set();
  let abiertos = new Set();
  let nivel = "previsto";
  let pendiente = false;
  let vistas = {};
  let guardado = null;
  let plan = null;
  const valor = (id) => Math.max(0, Math.min(5e6, numero($(id).value)));
  const dibujar = crearMeses($("y-meses"), $("y-dato"), $("y-detalle"));

  $("y-conceptos").innerHTML = claves.map((k) => `<button type="button" data-k="${k}" aria-pressed="false">${CONCEPTOS[k][0]}</button>`).join("");
  $("y-filas").innerHTML = claves
    .map(
      (k) => `<div class="y-fila" data-k="${k}" hidden><b>${CONCEPTOS[k][0]}</b>
<label>En ${ANTES}, bruto<span class="euro"><input id="y-${k}" inputmode="decimal" value="0" maxlength="10"><i>€</i></span></label>
<label>En ${DESPUES}<select id="${idCambio(k)}">${CAMBIOS.map(([v, t]) => `<option value="${v}"${k === "horas" && v === "0" ? " selected" : ""}>${t}</option>`).join("")}</select></label>
<label>Cuándo lo cobro<select id="${idMes(k)}"><option value="">Repartido en el año</option>${MESES.map((m, i) => `<option value="${i}"${i === CONCEPTOS[k][3] ? " selected" : ""}>En ${m.toLowerCase()}</option>`).join("")}</select></label></div>`,
    )
    .join("");
  $("y-niveles").innerHTML = Object.entries(NIVELES).map(([k, [t]]) => `<label><input type="radio" name="y-nivel" value="${k}"${k === nivel ? " checked" : ""}><span><b>${t}</b><strong></strong><small></small></span></label>`).join("");

  $("proximo").addEventListener("input", (e) => {
    if (!mios.has("tocado") && !guardado) document.querySelector(`input[name="anio"][value="${ANTES}"]`).checked = true;
    mios.add("tocado");
    mios.delete("estreno");
    if (e.target.id === "y-subida") mios.add("y-subida");
    if (e.target.id in COPIAS) {
      const puesto = Object.fromEntries(Object.entries(COPIAS).map(([y, id]) => [id, $(y).value]));
      if (guardado) guardado = { ...guardado, ...puesto, modo: "bruto" };
      else {
        document.querySelector('input[name="modo"][value="bruto"]').checked = true;
        for (const [id, v] of Object.entries(puesto)) $(id).value = v;
      }
    }
    pendiente = !!guardado;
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
  const aplicar = () => ponSueldo({ ...guardado, modo: "bruto", anio: `${DESPUES}`, cantidad: cifra(plan.total), "mes-normal": cifra(plan.mes), "cada-extra": cifra(plan.extra) });
  function cambiarAnio(siguiente) {
    if (siguiente === !!guardado || !plan) return;
    if (siguiente) {
      guardado = ponSueldo();
      aplicar();
      $("y-usado").textContent = `Hecho. La portada y el resto de la página usan ya tu previsión de ${DESPUES}.`;
    } else {
      const antes = guardado;
      guardado = null;
      ponSueldo(antes);
      $("y-usado").textContent = `Hecho. Vuelves a tener tu sueldo de ${ANTES}.`;
    }
  }
  $("y-usar").addEventListener("click", () => cambiarAnio(!guardado));
  $("ver-anio").addEventListener("input", (e) => {
    e.stopPropagation();
    cambiarAnio(e.target.value === `${DESPUES}`);
  });

  function rellenar(N) {
    const copia = { "y-bruto": N.escrito, "y-mes": numero($("mes-normal").value), "y-extra": numero($("cada-extra").value) };
    for (const id of Object.keys(COPIAS)) if (document.activeElement !== $(id)) $(id).value = cifra(copia[id]);
  }

  const apuntadas = () => Object.fromEntries(claves.map((k) => [k, valor(`y-${k}`)]));
  const suma = (v) => Object.values(v).reduce((a, x) => a + x, 0);

  function porMeses(T, extra, v, resto = 0) {
    const t = 1 - T.tipo / 100;
    const sueltos = MESES.map((_, i) => claves.filter((k) => v[k] > 0.5 && $(idMes(k)).value === `${i}`));
    const bonos = sueltos.map((l) => l.reduce((a, k) => a + v[k], 0) * t);
    const base = Math.max(0, (T.neto - (extra * 2 + suma(v) + resto) * t) / 12);
    const media = Math.max(0, ((suma(v) + resto) * t - bonos.reduce((a, x) => a + x, 0)) / 12);
    const meses = MESES.map((_, i) => ({ base, media, extra: i === 5 || i === 11 ? extra * t : 0, bono: bonos[i], nombre: `de ${sueltos[i].map((k) => CONCEPTOS[k][2]).join(" y ")}` }));
    const alto = meses.map((m) => m.base + m.media + m.extra + m.bono);
    const mayor = alto.indexOf(Math.max(...alto));
    return {
      meses,
      rotulo: alto[mayor] - Math.min(...alto) > 1 ? [mayor, `Tu mejor mes, ${MESES[mayor].toLowerCase()}`] : [0, "Cada mes"],
      frase: `En un mes normal te llegan ${e0(base + media)}, y en ${MESES[mayor].toLowerCase()}, ${e0(alto[mayor])}.`,
      claves: { base: true, extra: extra > 0.5, bono: bonos.some((x) => x > 0.5), media: media > 0.5 },
    };
  }

  function pintar() {
    const N = sueldo();
    if (!guardado) rellenar(N);
    const ipc = D.ipc?.partidas.general.anual.at(-1)[1];
    if (!mios.has("y-subida") && ipc != null) $("y-subida").value = N1.format(Math.max(0, ipc)).replace(/,0$/, "");
    vistas = {};
    const pagas = N.perfil.pagas;
    $("y-extra").closest("label").hidden = pagas === 12;
    for (const k of claves) {
      const abierto = abiertos.has(k) || valor(`y-${k}`) > 0;
      $("y-filas").querySelector(`[data-k="${k}"]`).hidden = !abierto;
      $("y-conceptos").querySelector(`[data-k="${k}"]`).setAttribute("aria-pressed", abierto);
    }
    const variables = apuntadas();
    const cambios = Object.fromEntries(claves.map((k) => [k, +$(idCambio(k)).value]));
    const antes = repartir({ bruto: valor("y-bruto"), mes: valor("y-mes"), extra: valor("y-extra"), pagas, variables });
    const hay = antes.total > 0;
    const activo = hay && (!!guardado || mios.size > 0 || suma(variables) > 0);
    $("y-resultado").hidden = !hay;
    $("ver-anio").hidden = !activo;
    for (const x of $("ver-anio").querySelectorAll("input")) x.checked = (x.value === `${DESPUES}`) === !!guardado;
    $("ir-2027").textContent = guardado ? "Cambiar tu simulación" : `Simula tu ${DESPUES}`;
    $("y-usar").textContent = guardado ? `Volver a mi sueldo de ${ANTES}` : `Ver la portada y toda la página con este ${DESPUES}`;
    if (!hay) {
      $("proximo-titulo").textContent = `Tu ${DESPUES}, a partir de tu ${ANTES}`;
      $("proximo-texto").textContent = `Pon lo que has cobrado en ${ANTES} para empezar.`;
      $("y-aviso").textContent = "";
      return;
    }
    const subida = Math.max(-50, Math.min(100, numero($("y-subida").value)));
    const fuera = N.fuera;
    const p26 = { ...N.perfil, anio: ANTES };
    const p27 = { ...N.perfil, anio: DESPUES };
    const modos = { fijo: Object.fromEntries(claves.map((k) => [k, 0])), previsto: cambios, todo: {} };
    const haz = (q) => proyectar(antes, variables, { subida, cambios: modos[q] });
    const varia = suma(variables) > 1;
    if (!varia) nivel = "previsto";
    plan = haz(nivel);
    const A = nomina(antes.total + fuera, p26);
    const B = nomina(plan.total + fuera, p27);

    $("y-reglas").textContent = REGLAS[DESPUES].provisional ? `Las reglas de ${DESPUES} aún no se han publicado del todo. Mientras tanto uso las de ${ULTIMAS_REGLAS}.` : "";
    $("y-estreno").textContent = mios.has("estreno") ? `Empieza un año nuevo y tus datos han pasado a ${ANTES}. Revísalos con lo que has cobrado de verdad.` : "";
    $("y-aviso").textContent = antes.sobra
      ? `Lo que has puesto suma ${e0(antes.sobra)} más que tu bruto de ${ANTES}. Revisa las cifras; mientras tanto uso la suma.`
      : antes.suelto
        ? `Te quedan ${e0(antes.suelto)} de ${ANTES} sin explicar. No los cuento en ${DESPUES}, porque no sé si los volverás a cobrar. Si esperas repetirlos, marca arriba qué son.`
        : "";
    const d = B.neto - A.neto;
    $("proximo-titulo").textContent = `En ${DESPUES} te llegarían unos ${e0(Math.round(B.neto / 10) * 10)}`;
    const sinContar = antes.suelto + claves.reduce((a, k) => a + (plan.variables[k] ? 0 : variables[k]), 0);
    const con = `con una subida del ${pc(subida)} en tu sueldo fijo`;
    $("proximo-texto").textContent = sinContar > 1 ? `Son ${e0(plan.total)} brutos, ${con}${varia ? NIVELES[nivel][1] : ""}. No cuenta ${e0(sinContar)} brutos de ${ANTES} que no sabemos si se repetirán.` : `Son ${e0(plan.total)} brutos. ${Math.abs(d) < 1 ? `Lo mismo que en ${ANTES}` : `${e0(Math.abs(d))} netos ${d > 0 ? "más" : "menos"} que en ${ANTES}`}, ${con}${varia ? NIVELES[nivel][1] : ""}.`;

    $("y-niveles").hidden = !varia;
    for (const x of $("y-niveles").children) {
      const k = x.querySelector("input").value;
      const q = haz(k);
      x.querySelector("input").checked = k === nivel;
      contar(x.querySelector("strong"), nomina(q.total + fuera, p27).neto, e0);
      x.querySelector("small").textContent = `${e0(q.total)} brutos`;
    }

    const V = porMeses(B, plan.extra, plan.variables);
    if (varia) vistas = guardado ? { ...V, total: plan.total } : { ...porMeses(A, antes.extra, variables, antes.suelto), total: antes.total };
    dibujar(V.meses, V.rotulo);
    $("y-meses").setAttribute("aria-label", V.frase);
    for (const li of $("y-claves").children) li.hidden = !V.claves[li.dataset.k];
    $("y-nota").textContent = V.claves.media ? "Lo que has dejado repartido en el año sale por igual en los 12 meses." : "";

    const filas = [
      ["Sueldo de los 12 meses", antes.mes * 12, plan.mes * 12],
      ["Pagas extra", antes.extra * 2, plan.extra * 2],
      ...claves.map((k) => [CONCEPTOS[k][0], variables[k], plan.variables[k]]),
      ["Sin explicar", antes.suelto, 0],
      ["Total bruto", antes.total, plan.total, 1],
      ["IRPF", -A.irpf, -B.irpf],
      ["Seguridad Social", -A.ss, -B.ss],
      ["Otros descuentos", -(A.plan + A.flexible + A.sindicato - fuera), -(B.plan + B.flexible + B.sindicato - fuera)],
      ["Te llega", A.neto, B.neto, 1],
    ].filter(([, a, b]) => Math.abs(a) > 0.5 || Math.abs(b) > 0.5);
    $("y-tabla").innerHTML = `<table><thead><tr><th scope="col">Al año</th><th scope="col">${ANTES}</th><th scope="col">${DESPUES}</th><th scope="col">Cambio</th></tr></thead><tbody>${filas.map(([n, a, b, f]) => `<tr${f ? ' class="tuya"' : ""}><th scope="row">${n}</th><td>${e0(a)}</td><td>${e0(b)}</td><td>${Math.abs(b - a) < 0.5 ? "Igual" : `${b > a ? "+" : ""}${e0(b - a)}`}</td></tr>`).join("")}</tbody></table>`;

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
    if (pendiente) {
      pendiente = false;
      if (guardado) aplicar();
    }
  }

  alVer($("y-meses"), () => $("y-meses").closest(".pieza").classList.add("sale"));
  return {
    pintar,
    meses: () => (vistas.meses && Math.abs(vistas.total - sueldo().escrito) < 2 ? vistas : null),
    fijo: (bruto, mes, extra, pagas) => {
      const variables = apuntadas();
      if (guardado || mes > 0 || !(suma(variables) > 1) || bruto <= suma(variables)) return null;
      return repartir({ bruto, mes, extra, pagas, variables });
    },
    estado: () => ({ base: ANTES, mios: [...mios], abiertos: [...abiertos], nivel, guardado }),
    recuperar: (s, campos, radios) => {
      if (!s) return;
      const usada = s.guardado || s.mios.length || claves.some((k) => numero(campos[`y-${k}`] ?? "") > 0);
      if ((s.base ?? 2026) < ANTES && usada) {
        const sube = 1 + numero(campos["y-subida"] ?? "0") / 100;
        for (const k of s.guardado ? claves : []) {
          const parte = s.nivel === "fijo" ? 0 : s.nivel === "todo" ? 1 : +(campos[idCambio(k)] ?? 1);
          campos[`y-${k}`] = cifra(numero(campos[`y-${k}`] ?? "0") * parte * (CONCEPTOS[k][1] ? sube : 1));
        }
        s.guardado = null;
        s.mios = ["tocado", "estreno"];
        radios.anio = `${ANTES}`;
      }
      if (!s.guardado && radios.modo === "bruto") for (const [y, id] of Object.entries(COPIAS)) if (s.mios.includes(y) && numero(campos[y] ?? "") > 0) campos[id] = campos[y];
      mios = new Set(s.mios.filter((id) => !(id in COPIAS)));
      abiertos = new Set(s.abiertos);
      nivel = s.nivel in NIVELES ? s.nivel : "previsto";
      guardado = s.guardado ?? null;
    },
  };
}
