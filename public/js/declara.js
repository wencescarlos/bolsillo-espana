import { ANTES, DESPUES } from "./anios.js";
import { pon } from "./animar.js";
import { pasos } from "./fiscal.js";
import { conjunta, declaracion } from "./renta.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const pt = (v) => `${N2.format(v)}\u00a0%`;
const suma = (l) => l.reduce((a, v) => a + v, 0);

export function desgloseRenta({ total, perfil, sujetos, tipos }, comunidad, pareja, conHijos = false, real = 0) {
  const P = { ...perfil, margen: 0 };
  const pide = (x) => declaracion(total, { ...P, ...x }, comunidad)?.total;
  const limpia = pide({ sindicato: 0, plan: 0 });
  if (limpia == null) return null;
  const conSindicato = pide({ plan: 0 });
  const sola = pide({});
  const juntos = pareja == null ? null : conjunta(total, P, comunidad, pareja, conHijos);
  const retenido = real > 0 ? real : suma(sujetos.map((s, i) => (s * tipos[i]) / 100));
  const ahorro = juntos ? sola + juntos.pareja - juntos.total : 0;
  const elegida = ahorro > 1 ? juntos : declaracion(total, P, comunidad);
  return { elegida, retenido, limpia, sindicato: limpia - conSindicato, plan: conSindicato - sola, sola, juntos: juntos?.total ?? null, ahorro, compensa: ahorro > 1, devuelve: retenido - sola + Math.max(0, ahorro) };
}

export function retenidoEn($, numero) {
  const dinero = Math.max(0, numero($("de-retenido").value));
  return dinero > 0 ? dinero + Math.max(0, numero($("de-acuenta").value)) : 0;
}

export function crearDeclara({ $, numero, casos, comunidad }) {
  let anio = ANTES;
  let resultado = null;
  $("declaracion").addEventListener("input", (e) => {
    if (e.target.name !== "de-anio") return;
    e.stopPropagation();
    anio = +e.target.value;
    pintar();
  }, true);

  function pintar() {
    const T = casos();
    const real = +$("situacion").value;
    const estado = $("pareja").value || (real === 2 ? "casado" : real === 1 ? "solo" : "");
    const hijos = +$("hijos").value;
    const matrimonio = estado === "casado" || !estado;
    const consta = $("de-145").value;
    resultado = null;
    $("de-hay").hidden = !T;
    for (const x of $("de-anio").querySelectorAll("input")) x.checked = +x.value === anio;
    if (!T) {
      $("de-titulo").textContent = "Lo que te devolvería Hacienda";
      $("de-texto").textContent = "Pon tu sueldo en «Mis datos» para calcularlo.";
      return;
    }
    const C = anio === ANTES ? T.antes : T.despues[T.varia ? T.nivel : "previsto"];
    const escrito = $("de-pareja").value.trim();
    const mios = $("compartidos").value === "no";
    const conHijos = hijos > 0 && ((estado === "solo" && real === 1) || (estado === "hecho" && mios));
    const pareja = conHijos ? 0 : !matrimonio ? null : escrito ? Math.max(0, numero(escrito)) : real === 2 ? 0 : null;
    $("de-pareja-caja").hidden = estado !== "casado";
    const R = desgloseRenta(C, comunidad(), pareja, conHijos, anio === ANTES ? retenidoEn($, numero) : 0);
    const deVerdad = anio === ANTES && retenidoEn($, numero) > 0;
    const especie = C.perfil.especie > 0;
    const aparte = numero($("de-acuenta").value) > 0;
    $("de-acuenta-caja").hidden = !especie && !aparte;
    $("de-suma").textContent = !deVerdad ? "" : aparte ? `En total, ${N2.format(retenidoEn($, numero))}\u00a0€.` : especie ? "Te falta la segunda casilla: lo que cobras en especie también lleva IRPF." : "";
    $("de-retenido-caja").hidden = anio !== ANTES;

    const con = (m145) => pasos(C.total, { ...C.perfil, margen: 0, m145 }).tipo;
    const enEmpresa = { mas: 3, menos: 2 }[consta] ?? real;
    const distinto = matrimonio && enEmpresa !== real;
    const salto = distinto ? con(enEmpresa) - con(real) : 0;
    $("de-145-caja").hidden = estado !== "casado";
    $("de-145-texto").textContent = !distinto
      ? ""
      : `En tu empresa consta que tu cónyuge gana ${enEmpresa === 3 ? "más" : "menos"} de 1.500 € al año, y aquí has puesto lo contrario. ${Math.abs(salto) < 0.01 ? `Con tu sueldo no cambia nada en la nómina: te retienen un ${pt(con(real))} de las dos formas, porque ese dato solo cuenta en sueldos de hasta 35.200 €.` : salto > 0 ? `Por eso te retienen un ${pt(con(enEmpresa))} en lugar de un ${pt(con(real))}. Lo de más lo recuperas en la declaración.` : `Por eso te retienen de menos, un ${pt(con(enEmpresa))} en lugar de un ${pt(con(real))}, y lo pagarás en la declaración.`} ${enEmpresa === 3 ? "Puedes corregirlo con un modelo 145 nuevo cuando quieras." : "Tienes que comunicarlo con un modelo 145 nuevo."}`;

    if (!R) {
      $("de-titulo").textContent = "Lo que te devolvería Hacienda";
      $("de-texto").textContent = "Tu comunidad tiene su propio impuesto y no está en este cálculo.";
      $("de-pasos").innerHTML = $("de-junta-texto").textContent = $("de-estado").textContent = "";
      return;
    }
    const v = R.devuelve;
    resultado = { anio, devuelve: v, compensa: R.compensa };
    const casi = Math.abs(v) < 20;
    $("de-titulo").textContent = casi ? `Tu declaración de ${anio} saldría casi a cero` : v > 0 ? `Por ${anio}, Hacienda te devolvería unos ${e0(v)}` : `Por ${anio}, la declaración saldría a pagar unos ${e0(-v)}`;
    $("de-texto").textContent = `Te ${deVerdad ? "han retenido" : anio === ANTES ? "habrían retenido" : "retendrían"} ${e0(R.retenido)} y te ${anio === ANTES ? "tocan" : "tocarían"} ${e0(R.retenido - v)}. Se hace entre abril y junio de ${anio + 1}.${deVerdad ? "" : anio === ANTES && !(C.enero > 0 && C.diciembre > 0) ? ` Saldrá mejor si pones en «Tu ${DESPUES}» el IRPF de enero y de diciembre.` : ""}`;

    const base = R.retenido - R.limpia;
    const filas = [
      [base >= 0 ? "Te retuvieron de más en la nómina" : "Te retuvieron de menos en la nómina", "Antes de contar lo de abajo", base],
      R.sindicato > 0.5 && ["Por la cuota del sindicato", `Pagas ${e0(C.perfil.sindicato)} al año y la nómina no lo tiene en cuenta`, R.sindicato],
      R.plan > 0.5 && ["Por tu plan de pensiones de empresa", `Aportas ${e0(C.perfil.plan)} al año, y se restan de tu sueldo`, R.plan],
      R.compensa && (conHijos ? ["Por hacerla en conjunto con tus hijos", "Resta 2.150 € de la cantidad que paga impuesto. Tienen que ser menores de 18 años", R.ahorro] : ["Por hacerla en conjunto con tu cónyuge", `Resta 3.400 € de la cantidad que paga impuesto${hijos ? " y cuenta a los hijos enteros" : ""}`, R.ahorro]),
    ].filter(Boolean);
    const max = Math.max(...filas.map((f) => Math.abs(f[2])), 1);
    pon($("de-pasos"), filas.map(([t, s, x]) => `<div class="mas"><div>${t}<small>${s}</small></div><b>${x > 0 ? "+" : ""}${e0(x)}</b><span><i style="width:${(Math.abs(x) / max) * 100}%"></i></span></div>`).join("") + `<div class="mas tuya"><div>${v >= 0 ? "Te devolverían" : "Pagarías"}</div><b>${e0(Math.abs(v))}</b><span><i style="width:0"></i></span></div>`);

    const q = pasos(C.total, { ...C.perfil, margen: 0 });
    const menos = (x) => -x;
    const pareNeto = R.compensa && pareja > 0 ? pareja * 0.9352 : 0;
    const quitas = [
      ["Tu sueldo bruto, con lo que cobras en especie", q.bruto],
      pareNeto > 0.5 && ["Lo que gana tu cónyuge, sin Seguridad Social", pareNeto],
      ["Tu Seguridad Social", menos(q.ss)],
      ["Gastos que Hacienda te resta siempre", menos(q.gastos)],
      q.reduccion > 0.5 && ["Reducción por sueldo bajo", menos(q.reduccion)],
      C.perfil.sindicato > 0.5 && ["Cuota del sindicato", menos(C.perfil.sindicato)],
      C.perfil.plan > 0.5 && ["Tu plan de pensiones de empresa", menos(C.perfil.plan)],
      R.compensa && ["Por hacerla en conjunto", conHijos ? -2150 : -3400],
    ].filter(Boolean);
    const E = R.elegida;
    const final = R.retenido - v;
    const filasCuenta = [
      ...quitas,
      ["Cantidad que paga impuesto", E.base, 1],
      ["Impuesto por tramos, Estado y comunidad", E.total + E.deduccionReal + E.porMinimo + E.ciudad],
      ["Lo que no paga por ti y por tus hijos", menos(E.porMinimo)],
      E.ciudad > 0.5 && ["Rebaja de Ceuta y Melilla", menos(E.ciudad)],
      E.deduccionReal > 0.5 && ["Deducción por sueldo bajo", menos(E.deduccionReal)],
      ["Lo que te toca pagar", final, 1],
      [deVerdad ? "Lo que te han retenido" : "Lo que te habrían retenido", R.retenido],
      [v >= 0 ? "Te devuelven la diferencia" : "Pagas la diferencia", Math.abs(v), 1],
    ].filter(Boolean);
    $("de-cuenta").innerHTML = filasCuenta.map(([t, x, f]) => `<li${f ? ' class="suma"' : ""}><span>${t}</span><b>${e0(x)}</b></li>`).join("");
    $("de-cuenta-nota").textContent = deVerdad ? "" : `Lo que te han retenido es una estimación${anio === ANTES ? ": pon arriba el total de tu última nómina y el resultado será mucho más exacto" : ""}.`;

    const dos = (a, b) => `${a}: ${R.retenido - R.sola >= 0 ? `te devuelven ${e0(R.retenido - R.sola)}` : `pagas ${e0(R.sola - R.retenido)}`}. ${b}: ${R.retenido - R.juntos >= 0 ? `${conHijos ? "te" : "os"} devuelven ${e0(R.retenido - R.juntos)}` : `${conHijos ? "pagas" : "pagáis"} ${e0(R.juntos - R.retenido)}`}. ${R.compensa ? `En conjunto ${conHijos ? "te ahorras" : "os ahorráis"} ${e0(R.ahorro)}.` : "En conjunto no compensa."}`;
    $("de-estado").textContent = {
      casado: "En matrimonio podéis elegir cada año: cada uno la suya o una en conjunto. En la conjunta se suma lo que ganáis los dos.",
      hecho: `Como pareja de hecho, cada uno hace la suya. No podéis hacerla juntos, aunque estéis en el registro.${conHijos ? " Como los hijos son solo tuyos, tú sí puedes hacerla en conjunto con ellos." : hijos ? " Uno de los dos puede hacerla con los hijos, pero viviendo juntos no resta los 2.150 €, así que no suele compensar. Cada uno cuenta la mitad de los hijos." : ""}`,
      solo: !hijos ? "Sin pareja ni hijos, la haces individual." : conHijos ? "Como tus hijos viven solo contigo, puedes hacerla en conjunto con ellos, y los cuentas enteros." : "Con custodia compartida, cada uno cuenta la mitad de los hijos. Solo uno de los dos puede hacerla en conjunto con ellos cada año, y tenéis que acordarlo antes.",
      "": "Di en «Tu familia», dentro de «Mis datos», si tienes pareja y cómo. De eso depende que puedas hacerla en conjunto.",
    }[estado];
    $("de-junta-texto").textContent = estado === "casado" && pareja == null
      ? "Pon lo que gana tu cónyuge y te digo si os conviene hacerla juntos."
      : estado === "casado"
        ? `${dos("Por separado", "Juntos")} Se mira si estabais casados el 31 de diciembre.${real === 2 && pareja > 1500 ? " Has puesto que tu cónyuge gana más de 1.500 €: cámbialo también en «Tu familia»." : ""}`
        : conHijos ? dos("Individual", "Con tus hijos") : "";
  }
  return { pintar, resultado: () => resultado };
}
