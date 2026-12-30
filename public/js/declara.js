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

export function desgloseRenta({ total, perfil, sujetos, tipos }, comunidad, pareja) {
  const P = { ...perfil, margen: 0 };
  const pide = (x) => declaracion(total, { ...P, ...x }, comunidad)?.total;
  const limpia = pide({ sindicato: 0, plan: 0 });
  if (limpia == null) return null;
  const conSindicato = pide({ plan: 0 });
  const sola = pide({});
  const juntos = pareja == null ? null : conjunta(total, P, comunidad, pareja);
  const retenido = suma(sujetos.map((s, i) => (s * tipos[i]) / 100));
  const ahorro = juntos ? sola + juntos.pareja - juntos.total : 0;
  return { retenido, limpia, sindicato: limpia - conSindicato, plan: conSindicato - sola, sola, juntos: juntos?.total ?? null, ahorro, compensa: ahorro > 1, devuelve: retenido - sola + Math.max(0, ahorro) };
}

export function crearDeclara({ $, numero, casos, comunidad }) {
  let anio = ANTES;
  $("declaracion").addEventListener("input", (e) => {
    if (e.target.name !== "de-anio") return;
    e.stopPropagation();
    anio = +e.target.value;
    pintar();
  }, true);

  function pintar() {
    const T = casos();
    const real = +$("situacion").value;
    const consta = $("de-145").value;
    $("de-hay").hidden = !T;
    for (const x of $("de-anio").querySelectorAll("input")) x.checked = +x.value === anio;
    if (!T) {
      $("de-titulo").textContent = "Lo que te devolvería Hacienda";
      $("de-texto").textContent = "Pon tu sueldo en «Mis datos» para calcularlo.";
      return;
    }
    const C = anio === ANTES ? T.antes : T.despues[T.varia ? T.nivel : "previsto"];
    const escrito = $("de-pareja").value.trim();
    const pareja = real === 1 ? null : escrito ? Math.max(0, numero(escrito)) : real === 2 ? 0 : null;
    $("de-pareja-caja").hidden = real === 1;
    const R = desgloseRenta(C, comunidad(), pareja);

    const con = (m145) => pasos(C.total, { ...C.perfil, margen: 0, m145 }).tipo;
    const enEmpresa = { mas: 3, menos: 2 }[consta] ?? real;
    const distinto = real !== 1 && enEmpresa !== real;
    const salto = distinto ? con(enEmpresa) - con(real) : 0;
    $("de-145-caja").hidden = real === 1;
    $("de-145-texto").textContent = !distinto
      ? ""
      : `En tu empresa consta que tu cónyuge gana ${enEmpresa === 3 ? "más" : "menos"} de 1.500 € al año, y aquí has puesto lo contrario. ${Math.abs(salto) < 0.01 ? `Con tu sueldo no cambia nada en la nómina: te retienen un ${pt(con(real))} de las dos formas, porque ese dato solo cuenta en sueldos de hasta 35.200 €.` : salto > 0 ? `Por eso te retienen un ${pt(con(enEmpresa))} en lugar de un ${pt(con(real))}. Lo de más lo recuperas en la declaración.` : `Por eso te retienen de menos, un ${pt(con(enEmpresa))} en lugar de un ${pt(con(real))}, y lo pagarás en la declaración.`} ${enEmpresa === 3 ? "Puedes corregirlo con un modelo 145 nuevo cuando quieras." : "Tienes que comunicarlo con un modelo 145 nuevo."}`;

    if (!R) {
      $("de-titulo").textContent = "Lo que te devolvería Hacienda";
      $("de-texto").textContent = "Tu comunidad tiene su propio impuesto y no está en este cálculo.";
      $("de-pasos").innerHTML = $("de-junta-texto").textContent = "";
      return;
    }
    const v = R.devuelve;
    const casi = Math.abs(v) < 20;
    $("de-titulo").textContent = casi ? `Tu declaración de ${anio} saldría casi a cero` : v > 0 ? `Por ${anio}, Hacienda te devolvería unos ${e0(v)}` : `Por ${anio}, la declaración saldría a pagar unos ${e0(-v)}`;
    $("de-texto").textContent = `Te ${anio === ANTES ? "habrían retenido" : "retendrían"} ${e0(R.retenido)} y te ${anio === ANTES ? "tocan" : "tocarían"} ${e0(R.retenido - v)}. Se hace entre abril y junio de ${anio + 1}.${anio === ANTES && !(C.enero > 0 && C.diciembre > 0) ? ` Saldrá mejor si pones en «Tu ${DESPUES}» el IRPF de enero y de diciembre.` : ""}`;

    const base = R.retenido - R.limpia;
    const filas = [
      [base >= 0 ? "Te retuvieron de más en la nómina" : "Te retuvieron de menos en la nómina", "Antes de contar lo de abajo", base],
      R.sindicato > 0.5 && ["Por la cuota del sindicato", `Pagas ${e0(C.perfil.sindicato)} al año y la nómina no lo tiene en cuenta`, R.sindicato],
      R.plan > 0.5 && ["Por tu plan de pensiones de empresa", `Aportas ${e0(C.perfil.plan)} al año, y se restan de tu sueldo`, R.plan],
      R.compensa && ["Por hacerla en conjunto con tu cónyuge", "Resta 3.400 € de la cantidad que paga impuesto y cuenta a los hijos enteros", R.ahorro],
    ].filter(Boolean);
    const max = Math.max(...filas.map((f) => Math.abs(f[2])), 1);
    pon($("de-pasos"), filas.map(([t, s, x]) => `<div class="mas"><div>${t}<small>${s}</small></div><b>${x > 0 ? "+" : ""}${e0(x)}</b><span><i style="width:${(Math.abs(x) / max) * 100}%"></i></span></div>`).join("") + `<div class="mas tuya"><div>${v >= 0 ? "Te devolverían" : "Pagarías"}</div><b>${e0(Math.abs(v))}</b><span><i style="width:0"></i></span></div>`);

    $("de-junta-texto").textContent = real === 1
      ? "Con hijos a tu cargo y sin pareja también puedes hacerla en conjunto con ellos. Resta 2.150 € y no está sumado aquí."
      : pareja == null
        ? "Si tienes cónyuge, pon lo que gana y te digo si os conviene hacerla juntos."
        : `Por separado: ${R.retenido - R.sola >= 0 ? `te devuelven ${e0(R.retenido - R.sola)}` : `pagas ${e0(R.sola - R.retenido)}`}. Juntos: ${R.retenido - R.juntos >= 0 ? `os devuelven ${e0(R.retenido - R.juntos)}` : `pagáis ${e0(R.juntos - R.retenido)}`}. ${R.compensa ? `Juntos os ahorráis ${e0(R.ahorro)}.` : "No os compensa hacerla juntos."} Solo se puede si estabais casados el 31 de diciembre.${real === 2 && pareja > 1500 ? " Has puesto que tu cónyuge gana más de 1.500 €: cámbialo también en «Tu familia»." : ""}`;
  }
  return { pintar };
}
