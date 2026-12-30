import { ANTES, DESPUES } from "./anios.js";
import { alVer, contar, pon } from "./animar.js";
import { REGLAS, ULTIMAS_REGLAS, margenPara, nomina } from "./fiscal.js";
import { MESES, crearMeses } from "./meses.js";
import { retenidoEn } from "./declara.js";
import { declaracion } from "./renta.js";
import { curva, curvaDeEmpresa, encajar, sujetoPara } from "./tipos.js";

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

export function margenDeEmpresa(antes, plan, variables) {
  const previsto = plan.mes * 12 + plan.extra * 2 + antes.suelto + Object.values(variables).reduce((a, v) => a + v, 0);
  return Math.max(0, previsto - plan.total);
}

export function cuandoExtras(reales, mes, extra) {
  const cabe = (i) => reales[i] - mes >= extra * 0.95;
  return [[5, 6], [11, 10]].map(([suyo, otro]) => (extra > 0 && reales[suyo] > 0 && reales[otro] > 0 && !cabe(suyo) && cabe(otro) ? otro : suyo));
}

export function mesesReales({ total, mes, extra, puntuales, reales, tipos = [], pesos = null, extras = [5, 11] }) {
  const fijo = mes * 12 + extra * 2 + puntuales.flat().reduce((a, x) => a + x[1], 0);
  const resto = Math.max(0, total - fijo) / 12;
  const paga = (i) => (extras.includes(i) ? extra : 0);
  const modelo = puntuales.map((l, i) => mes + paga(i) + (pesos ? resto * 12 * pesos[i] : resto) + l.reduce((a, x) => a + x[1], 0));
  const puestos = reales.reduce((a, v) => a + v, 0);
  const faltan = modelo.reduce((a, v, i) => a + (reales[i] > 0 ? 0 : v), 0);
  const escala = puestos > 0 && faltan > 0 ? Math.max(0, total - puestos) / faltan : 1;
  return modelo.map((v, i) => {
    const bruto = reales[i] > 0 ? reales[i] : v * escala;
    let queda = bruto;
    const toma = (x) => {
      const y = Math.min(queda, x);
      queda -= y;
      return y;
    };
    return { bruto, tipo: tipos[i] ?? 0, base: toma(mes), extra: toma(paga(i)), bonos: puntuales[i].map(([n, x]) => [n, toma(x)]).filter((x) => x[1] > 0.5), media: queda };
  });
}

export function ajusteRenta(bruto, perfil, comunidad) {
  const dec = declaracion(bruto, perfil, comunidad);
  if (!dec) return null;
  const N = nomina(bruto, perfil);
  const sujeto = bruto - N.flexible;
  return { total: dec.total, devuelve: N.irpf - dec.total, justa: sujeto > 0 ? Math.max(0, ((dec.total - N.aCuenta) / sujeto) * 100) : 0 };
}

export function crearProximo({ $, D, numero, sueldo, comunidad, ponSueldo, repasar }) {
  const COPIAS = { "y-bruto": "cantidad", "y-mes": "mes-normal", "y-extra": "cada-extra" };
  const claves = Object.keys(CONCEPTOS);
  let mios = new Set();
  let abiertos = new Set();
  let nivel = "previsto";
  let pendiente = false;
  let vistas = {};
  let margenAntes = 0;
  let ver = `${DESPUES}`;
  let casos = null;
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

  $("y-reales").innerHTML = MESES.map((m, i) => `<label>${m}<input id="y-m-${i}" inputmode="decimal" value="" maxlength="10"></label>`).join("");
  $("y-ver").addEventListener("input", (e) => {
    e.stopPropagation();
    ver = e.target.value;
    pintar();
  });

  $("proximo").addEventListener("input", (e) => {
    if (e.target.name === "y-ver") return;
    if (!mios.has("tocado") && !guardado) document.querySelector(`input[name="anio"][value="${ANTES}"]`).checked = true;
    mios.add("tocado");
    mios.delete("estreno");
    if (e.target.id === "y-subida") mios.add("y-subida");
    const reales = MESES.map((_, i) => valor(`y-m-${i}`));
    const completo = e.target.id.startsWith("y-m-") && reales.every((v) => v > 0);
    if (completo) $("y-bruto").value = cifra(reales.reduce((a, v) => a + v, 0));
    if (completo || e.target.id in COPIAS) {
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
  const aplicar = () => {
    guardado = { ...guardado, margen: plan.margen };
    ponSueldo({ ...guardado, modo: "bruto", anio: `${DESPUES}`, cantidad: cifra(plan.total), "mes-normal": cifra(plan.mes), "cada-extra": cifra(plan.extra) });
  };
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

  function vista(meses) {
    const alto = meses.map((m) => m.base + m.media + m.extra + m.bono);
    const mayor = alto.indexOf(Math.max(...alto));
    return {
      meses,
      rotulo: alto[mayor] - Math.min(...alto) > 1 ? [mayor, `Tu mejor mes, ${MESES[mayor].toLowerCase()}`] : [0, "Cada mes"],
      frase: `De media te llegan ${e0(suma(alto) / 12)} al mes, y en ${MESES[mayor].toLowerCase()}, ${e0(alto[mayor])}.`,
      claves: Object.fromEntries(["base", "extra", "bono", "media"].map((k) => [k, meses.some((m) => m[k] > 0.5)])),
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
      casos = null;
      $("proximo-titulo").textContent = `Tu ${DESPUES}, a partir de tu ${ANTES}`;
      $("proximo-texto").textContent = `Pon lo que has cobrado en ${ANTES} para empezar.`;
      $("y-aviso").textContent = "";
      return;
    }
    const subida = Math.max(-50, Math.min(100, numero($("y-subida").value)));
    const fuera = N.fuera;
    const p26 = { ...N.perfil, anio: ANTES, margen: 0 };
    const p27 = { ...N.perfil, anio: DESPUES, margen: 0 };
    const modos = { fijo: Object.fromEntries(claves.map((k) => [k, 0])), previsto: cambios, todo: {} };
    const suyo = Math.min(47, numero($("y-irpf").value));
    const puntuales = (v) => MESES.map((_, i) => claves.filter((k) => v[k] > 0.5 && $(idMes(k)).value === `${i}`).map((k) => [CONCEPTOS[k][2], v[k]]));
    const reales = MESES.map((_, i) => valor(`y-m-${i}`));
    const puestos = reales.filter((v) => v > 0).length;
    const [enero, diciembre] = ["y-enero", "y-diciembre"].map((id) => Math.min(47, numero($(id).value)));
    const conTipos = enero > 0 || diciembre > 0;
    const exacto = puestos > 0 || conTipos;
    const flexible = nomina(antes.total + fuera, p26).flexible;
    const sujeto = (b) => Math.max(0, b - (flexible - fuera) / 12) + (N.perfil.especie ?? 0) / 12;
    const extras = cuandoExtras(reales, antes.mes, antes.extra);
    const fijosDe = (x) => MESES.map((_, i) => sujeto(x.mes + (extras.includes(i) ? x.extra : 0)));
    const media = (l, tipos) => suma(l.map((m, i) => sujeto(m.bruto) * tipos[i])) / suma(l.map((m) => sujeto(m.bruto)));
    const enLimpio = (l, T) => {
      const descuento = (T.ss + T.plan + T.sindicato + T.aCuenta + T.flexible - fuera) / 12;
      return vista(l.map((m) => {
        const t = 1 - m.tipo / 100;
        return { base: Math.max(0, m.base * t - descuento), extra: m.extra * t, media: m.media * t, bono: m.bonos.reduce((a, x) => a + x[1], 0) * t, nombre: `de ${m.bonos.map((x) => x[0]).join(" y ")}` };
      }));
    };
    const caso = (l, T, total, perfil, mas) => ({ brutos: l.map((m) => m.bruto), sujetos: l.map((m) => sujeto(m.bruto)), tipos: l.map((m) => m.tipo), descuento: (T.ss + T.plan + T.sindicato + T.flexible - fuera) / 12, total: total + fuera, fuera, perfil, ...mas });

    const lista = mesesReales({ total: antes.total, mes: antes.mes, extra: antes.extra, puntuales: puntuales(variables), reales, extras });
    const cobrado = suma(lista.map((m) => m.bruto));
    const fijos26 = fijosDe(antes);
    const sujetos26 = lista.map((m) => sujeto(m.bruto));
    const colchon = enero > 0 ? sujetoPara(enero, p26) - suma(fijos26) : Math.max(0, suma(sujetos26) - suma(fijos26));
    const retenido = retenidoEn($, numero);
    const sueltos = (l) => l.map((m) => suma(m.bonos.map((x) => x[1])));
    const { modo, tipos: calculados } = curvaDeEmpresa({ sujetos: sujetos26, fijos: fijos26, perfil: p26, enero, colchon, diciembre: enero > 0 ? diciembre : 0, retenido, puntuales: sueltos(lista) });
    const tipos26 = encajar(calculados, enero, diciembre, sujetos26, retenido);
    lista.forEach((m, i) => (m.tipo = tipos26[i]));
    const margen = conTipos || retenido > 0 ? margenPara(antes.total + fuera, p26, media(lista, tipos26)) : 0;
    const A = nomina(antes.total + fuera, { ...p26, margen });
    const reparto = suma(lista.map((m) => m.media));
    const pesos = puestos && reparto > 1 ? lista.map((m) => m.media / reparto) : null;
    const VA = enLimpio(lista, A);

    const haz = (q, conTodo = false) => {
      const x = proyectar(antes, conTodo ? { ...variables, otros: variables.otros + antes.suelto } : variables, { subida, cambios: modos[q] });
      const l = mesesReales({ total: x.total, mes: x.mes, extra: x.extra, puntuales: puntuales(x.variables), reales: MESES.map(() => 0), pesos, extras });
      const c = enero > 0 && !(suyo > 0) ? colchon : margenDeEmpresa(antes, x, variables) + suma(Object.values(x.variables));
      const s27 = l.map((m) => sujeto(m.bruto));
      const cuenta = curva({ sujetos: s27, fijos: fijosDe(x), perfil: p27, enero: suyo, colchon: c, ...(enero > 0 ? modo : {}), puntuales: sueltos(l) });
      const sube = enero > 0 && diciembre > enero && cuenta[11] - cuenta[0] > 0.5;
      const fin = Math.min(47, cuenta[11] + Math.max(0, diciembre - calculados[11]));
      const tipos = sube ? encajar(cuenta, cuenta[0], fin, s27, suma(s27.map((v, i) => (v * cuenta[i]) / 100))) : cuenta;
      l.forEach((m, i) => (m.tipo = tipos[i]));
      return { ...x, lista: l, margen: margenPara(x.total + fuera, p27, media(l, tipos)) };
    };
    const enNomina = (x) => nomina(x.total + fuera, { ...p27, margen: x.margen });
    const varia = suma(variables) > 1;
    if (!varia) nivel = "previsto";
    plan = haz(nivel);
    const B = enNomina(plan);
    const limpio = nomina(plan.total + fuera, p27);

    $("y-reglas").textContent = REGLAS[DESPUES].provisional ? `Las reglas de ${DESPUES} aún no se han publicado del todo. Mientras tanto uso las de ${ULTIMAS_REGLAS}.` : "";
    $("y-estreno").textContent = mios.has("estreno") ? `Empieza un año nuevo y tus datos han pasado a ${ANTES}. Revísalos con lo que has cobrado de verdad.` : "";
    $("y-aviso").textContent = antes.sobra
      ? `El mes normal, las extras y lo demás suman ${e0(antes.sobra)} más que tu bruto de ${ANTES}. Revisa las cifras; mientras tanto uso la suma.`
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
      contar(x.querySelector("strong"), enNomina(q).neto, e0);
      x.querySelector("small").textContent = `${e0(q.total)} brutos`;
    }

    const VB = enLimpio(plan.lista, B);
    const enCaso = (q, conTodo) => {
      const x = haz(q, conTodo);
      return caso(x.lista, enNomina(x), x.total, p27);
    };
    casos = { nivel, varia: varia || antes.suelto > 1, antes: caso(lista, A, antes.total, p26, { calculados, calculado: suma(sujetos26.map((s, i) => (s * calculados[i]) / 100)), retenido, enero, diciembre, puestos }), despues: { fijo: enCaso("fijo"), previsto: enCaso("previsto"), todo: enCaso("todo", true) } };
    if (varia || exacto) vistas = guardado ? { ...VB, total: plan.total } : { ...VA, total: puestos === 12 ? cobrado : antes.total, exacto: puestos === 12 };
    $("y-ver").hidden = !exacto;
    if (!exacto) ver = `${DESPUES}`;
    for (const x of $("y-ver").querySelectorAll("input")) x.checked = x.value === ver;
    const V = ver === `${ANTES}` ? VA : VB;
    dibujar(V.meses, V.rotulo);
    $("y-meses").setAttribute("aria-label", V.frase);
    for (const li of $("y-claves").children) li.hidden = !V.claves[li.dataset.k];
    $("y-claves").querySelector('[data-k="media"]').lastChild.data = puestos ? "Variables" : "Variables, de media";
    $("y-nota").textContent = ver === `${ANTES}` ? (puestos === 12 ? `Son tus meses de ${ANTES}, con los brutos que has puesto.${extras[1] === 10 ? " La paga extra de Navidad te entró en noviembre." : ""}${extras[0] === 6 ? " La de verano te entró en julio." : ""}` : puestos ? `Llevas ${puestos} de 12 meses puestos. El resto lo estimo.` : "Pon abajo el bruto de cada mes y la gráfica será exacta.") : V.claves.media ? (pesos ? `Lo que has dejado repartido en el año sigue el ritmo de tus meses de ${ANTES}.` : "Lo que has dejado repartido en el año sale por igual en los 12 meses.") : "";
    const RA = conTipos ? ajusteRenta(antes.total + fuera, { ...p26, margen }, comunidad()) : null;
    const difiere = puestos === 12 ? cobrado - valor("y-bruto") : puestos ? Math.max(0, cobrado - antes.total) : 0;
    $("y-afina-texto").textContent = [
      Math.abs(difiere) > 1 ? `Tus meses suman ${e0(cobrado)} y arriba pone ${e0(valor("y-bruto"))}. Revisa cuál es el bueno.` : "",
      conTipos ? `En ${ANTES} te habrían retenido unos ${e0(A.irpf)}, un ${N2.format(A.tipo)}\u00a0% de media.${RA ? (Math.abs(RA.devuelve) < 100 ? " La declaración saldría casi a cero." : RA.devuelve > 0 ? ` Hacienda te devolvería unos ${e0(RA.devuelve)}.` : ` La declaración saldría a pagar unos ${e0(-RA.devuelve)}.`) : ""}${enero > 0 && diciembre > 0 && enero !== diciembre ? " El camino de enero a diciembre lo reparto según lo que cobraste cada mes." : ""}` : "",
    ].filter(Boolean).join(" ");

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

    const queda = claves.filter((k) => plan.variables[k] > 1).map((k) => [CONCEPTOS[k][0], plan.variables[k], Math.max(0, limpio.neto - nomina(plan.total + fuera - plan.variables[k], p27).neto)]);
    $("y-queda-caja").hidden = !queda.length;
    pon($("y-queda"), queda.map(([n, v, q]) => `<div class="mas"><div>${n}<small>De ${e0(v)} brutos</small></div><b>${e0(q)}</b><span><i style="width:${Math.min(100, (q / v) * 100)}%"></i></span></div>`).join(""));

    const R = ajusteRenta(plan.total + fuera, { ...p27, margen: plan.margen }, comunidad());
    const tipo = `${N2.format(B.tipo)}\u00a0%`;
    $("y-irpf-titulo").textContent = `Te retendrían el ${tipo}${!R || Math.abs(R.devuelve) < 100 ? "" : R.devuelve > 0 ? ` y Hacienda te devolvería unos ${e0(R.devuelve)}` : ` y la declaración saldría a pagar unos ${e0(-R.devuelve)}`}`;
    $("y-irpf-texto").textContent = `${suyo > 0 || enero > 0 ? `Es la media del año. Empezarías en el ${N2.format(plan.lista[0].tipo)}\u00a0% y acabarías en el ${N2.format(plan.lista[11].tipo)}\u00a0%${suyo > 0 ? "" : `, si tu empresa calcula como en ${ANTES}`}.` : plan.margen > 1 ? `Es el porcentaje que tocaría a tu empresa: tiene que contar, como mínimo, las variables que cobraste en ${ANTES}, aunque no sepas si las repetirás.` : "Es el que sale con este sueldo."}${R && R.devuelve >= 100 ? ` Con lo que has puesto te retendrían de más, y lo recuperas en la declaración que se hace en ${DESPUES + 1}.` : R && R.devuelve <= -100 ? ` Para no pagar entonces, puedes pedir por escrito que te retengan el ${pc(Math.ceil(R.justa * 10) / 10)}.` : ""}${suyo > 0 ? "" : ` Cuando tengas la nómina de enero, pon arriba el porcentaje que sale en ella.`}`;
    const nuevo = N.escrito > 0 && Math.abs(N.escrito - antes.total) < 2 ? margen : 0;
    if (!guardado && Math.abs(nuevo - margenAntes) > 0.5) {
      margenAntes = nuevo;
      return repasar();
    }
    if (guardado && Math.abs((guardado.margen ?? 0) - plan.margen) > 0.5) pendiente = true;
    if (pendiente) {
      pendiente = false;
      if (guardado) aplicar();
    }
  }

  alVer($("y-meses"), () => $("y-meses").closest(".pieza").classList.add("sale"));
  return {
    pintar,
    margen: (anio, modo) => (guardado ? (guardado.margen ?? 0) : anio === ANTES && modo === "bruto" ? margenAntes : 0),
    casos: () => casos,
    meses: () => (vistas.meses && Math.abs(vistas.total - sueldo().escrito) < 2 ? vistas : null),
    fijo: (bruto, mes, extra, pagas) => {
      const variables = apuntadas();
      if (guardado || mes > 0 || !(suma(variables) > 1) || bruto <= suma(variables)) return null;
      return repartir({ bruto, mes, extra, pagas, variables });
    },
    estado: () => ({ base: ANTES, mios: [...mios], abiertos: [...abiertos], nivel, guardado, margenAntes }),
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
        s.margenAntes = 0;
        for (const id of [...MESES.map((_, i) => `y-m-${i}`), "y-diciembre", "de-retenido", "de-acuenta"]) campos[id] = "";
        campos["y-enero"] = campos["y-irpf"] ?? "";
        campos["y-irpf"] = "";
        s.mios = ["tocado", "estreno"];
        radios.anio = `${ANTES}`;
      }
      if (!s.guardado && radios.modo === "bruto") for (const [y, id] of Object.entries(COPIAS)) if (s.mios.includes(y) && numero(campos[y] ?? "") > 0) campos[id] = campos[y];
      mios = new Set(s.mios.filter((id) => !(id in COPIAS)));
      abiertos = new Set(s.abiertos);
      nivel = s.nivel in NIVELES ? s.nivel : "previsto";
      guardado = s.guardado ?? null;
      margenAntes = s.margenAntes ?? 0;
    },
  };
}
