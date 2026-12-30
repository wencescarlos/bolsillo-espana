import { recibo } from "./fiscal.js";
import { devengo, finiquito, indemnizacion, MOTIVOS } from "./pagas.js";
import { pon, tocar } from "./animar.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const e2 = (v) => `${v < 0 ? "−" : ""}${N2.format(Math.abs(v))}\u00a0€`;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const REFORMA = Date.UTC(2012, 1, 12);
const largo = (t) => `${new Date(t).getUTCDate()} de ${MESES[new Date(t).getUTCMonth()]} de ${new Date(t).getUTCFullYear()}`;
const corto = (t) => `${MESES[new Date(t).getUTCMonth()].slice(0, 3)} ${new Date(t).getUTCFullYear()}`;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const tiempo = (m) => [m >= 12 && plural(Math.floor(m / 12), "año", "años"), (m % 12 || !m) && plural(m % 12, "mes", "meses")].filter(Boolean).join(" y ");
const dos = (n) => String(n).padStart(2, "0");

export function crearDespido({ $, numero, sueldo }) {
  const esteAnio = new Date().getFullYear();
  $("alta-dia").innerHTML = `<option value=""></option>` + Array.from({ length: 31 }, (_, i) => `<option>${i + 1}</option>`).join("");
  $("alta-mes").innerHTML = `<option value=""></option>` + MESES.map((m, i) => `<option value="${i + 1}">${m}</option>`).join("");
  $("alta-anio").innerHTML = `<option value=""></option>` + Array.from({ length: esteAnio - 1969 }, (_, i) => `<option>${esteAnio - i}</option>`).join("");
  $("motivo").innerHTML = Object.entries(MOTIVOS).map(([k, m]) => `<option value="${k}"${k === "improcedente" ? " selected" : ""}>${m.nombre}</option>`).join("");

  const copiar = () => {
    const [a, m, d] = $("entrada").value.split("-").map(Number);
    if (a) {
      $("alta-anio").value = a;
      $("alta-mes").value = m;
      $("alta-dia").value = d;
    }
    $("salida").value = $("fecha").value;
  };
  document.addEventListener(
    "input",
    ({ target: { id } }) => {
      if (id?.startsWith("alta-")) {
        const a = +$("alta-anio").value;
        const m = +$("alta-mes").value;
        const d = Math.min(+$("alta-dia").value, new Date(a, m, 0).getDate());
        if (!a || !m || !d) return;
        $("entrada").value = `${a}-${dos(m)}-${dos(d)}`;
        copiar();
      } else if (id === "salida") $("fecha").value = $("salida").value;
      else if (id === "entrada" || id === "fecha") copiar();
    },
    true,
  );
  const lee = (id) => {
    const [a, m, d] = $(id).value.split("-").map(Number);
    return a > 1949 && a < 2100 ? Date.UTC(a, m - 1, d) : null;
  };

  function grafica(anual, entrada, fecha, motivo) {
    const svg = $("crece");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const fin = new Date(fecha);
    const hasta = Date.UTC(fin.getUTCFullYear() + 5, fin.getUTCMonth(), fin.getUTCDate());
    const otro = motivo === "objetivo" ? "improcedente" : "objetivo";
    const alta = new Date(entrada);
    const T = Array.from({ length: Math.ceil((hasta - entrada) / 2629746e3) + 1 }, (_, i) => Math.min(hasta, Date.UTC(alta.getUTCFullYear(), alta.getUTCMonth() + i, alta.getUTCDate())));
    const val = (m, t) => indemnizacion(anual, entrada, t, m).importe;
    const max = Math.max(val(motivo, hasta), val(otro, hasta), 1) * 1.08;
    const X = (t) => 6 + ((t - entrada) / (hasta - entrada)) * (W - 12);
    const Y = (v) => H - 28 - (v / max) * (H - 84);
    const camino = (m, l) => l.map((t, i) => `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(val(m, t)).toFixed(1)}`).join("");
    const antes = [...T.filter((t) => t < fecha), fecha];
    const luego = [fecha, ...T.filter((t) => t > fecha)];
    const reforma = entrada < REFORMA && motivo === "improcedente" ? `<path d="M${X(REFORMA)} 50V${H - 28}" stroke="#50646b" stroke-dasharray="3 4"/><text x="${X(REFORMA) + (X(REFORMA) > W * 0.6 ? -6 : 6)}" y="62" text-anchor="${X(REFORMA) > W * 0.6 ? "end" : "start"}">Febrero de 2012</text>` : "";
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    pon(
      svg,
      `<path d="M6 ${Y(0)}H${W - 6}" stroke="#cfdad8" stroke-width="1.5"/><path d="${camino(motivo, antes)}L${X(fecha)} ${Y(0)}L${X(entrada)} ${Y(0)}z" fill="#f47b20" opacity=".16"/>${reforma}<path d="${camino(otro, T)}" fill="none" stroke="#2f6f9f" stroke-width="2.5"/><path d="${camino(motivo, antes)}" fill="none" stroke="#f47b20" stroke-width="4" stroke-linejoin="round"/><path d="${camino(motivo, luego)}" fill="none" stroke="#f47b20" stroke-width="3" stroke-dasharray="4 6"/><text x="6" y="${H - 7}">${corto(entrada)}</text><text x="${W - 6}" y="${H - 7}" text-anchor="end">${corto(hasta)}</text><g></g>`,
    );
    const g = svg.querySelector("g");
    const marca = (t) => {
      const x = X(t);
      const lado = x > W * 0.6 ? "end" : x < W * 0.4 ? "start" : "middle";
      g.innerHTML = `<path d="M${x} 44V${H - 28}" stroke="#13262d" stroke-width="1.5"/><circle cx="${x}" cy="${Y(val(motivo, t))}" r="6" fill="#f47b20" stroke="#fff" stroke-width="3"/><text class="dato" x="${x}" y="15" text-anchor="${lado}">${corto(t)}: ${e0(val(motivo, t))}</text><text x="${x}" y="34" text-anchor="${lado}">${MOTIVOS[otro].corto}: ${e0(val(otro, t))}</text>`;
    };
    marca(fecha);
    tocar(svg, (x) => marca(Math.max(entrada, Math.min(hasta, entrada + ((x - 6) / (W - 12)) * (hasta - entrada)))), () => marca(fecha));
    svg.setAttribute("aria-label", `La indemnización crece hasta ${e0(val(motivo, fecha))} el ${largo(fecha)}. Si sigues cinco años más, llegaría a ${e0(val(motivo, hasta))}.`);
    $("crece-leyenda").innerHTML = `<li><i style="background:#f47b20"></i>${MOTIVOS[motivo].corto}</li><li><i style="background:#2f6f9f"></i>${MOTIVOS[otro].corto}</li>`;
  }

  function pintar() {
    const N = sueldo();
    const P = N.perfil;
    const motivo = $("motivo").value;
    const M = MOTIVOS[motivo];
    const entrada = lee("entrada");
    const fecha = lee("fecha");
    const mal = !N.bruto || entrada == null || fecha == null || entrada > fecha;
    $("despido-datos").hidden = mal;
    $("aviso-falta").hidden = !M.preaviso;
    if (mal) {
      $("despido-titulo").textContent = "Lo que te corresponde si se acaba el contrato";
      $("despido-texto").textContent = !N.bruto ? "Pon tu sueldo en «Mis datos» para calcularlo." : "El último día tiene que ser posterior al día en que entraste.";
      return;
    }
    const mes = recibo(N.bruto, P);
    const doce = P.pagas === 12;
    const extra = doce ? 0 : P.fija || (P.unidas ? mes.salario : recibo(N.bruto, P, true).salario);
    const r = { bruto: mes.salario, anual: N.bruto, extra, tipo: N.tipo, ss: mes.ss };
    const D = devengo(fecha, entrada, { numero: 2, periodo: $("devengo").value });
    const cogidas = Math.max(0, Math.min(365, numero($("disfrutadas").value)));
    const sinDias = $("disfrutadas").value.trim() === "";
    const f = finiquito(r, D, { fecha, entrada, disfrutadas: sinDias ? null : cogidas, motivo, prorrateo: doce, sinAviso: Math.min(15, Math.max(0, numero($("sin-aviso").value))) });
    const I = f.detalle;

    $("despido-titulo").textContent = I.importe ? `Tu indemnización sería de ${e0(I.importe)}` : "En este caso no suele haber indemnización";
    $("despido-texto").textContent = `Entraste el ${largo(entrada)} y llevas ${tiempo(I.meses)}, con un sueldo de ${e0(N.bruto)} brutos al año${N.fuera ? ", contando la retribución flexible" : ""}. ${I.importe ? `Con el finiquito recibirías ${e0(f.total)} en total, unos ${e0(f.neto)} netos.` : `Aun así te corresponde el finiquito: ${e0(f.total)}, unos ${e0(f.neto)} netos.`}`;

    const tramos = I.tramos.filter((t) => t.dias > 0);
    $("calculo").innerHTML = I.importe
      ? [
          ["Tu sueldo de un día", `${e0(N.bruto)} entre 365, con las extras ${N.fuera ? "y la retribución flexible incluidas" : "incluidas"}`, e2(I.diario)],
          ...tramos.map((t) => [`${tiempo(t.meses)} a ${t.porAnio} días por año`, I.tramos.length > 1 ? t.cuando : "Los meses empezados cuentan enteros", `${N1.format(t.dias)} días`]),
          ...(I.topado ? [["Se aplica el tope", I.tope, `${N1.format(I.dias)} días`]] : []),
          ["Indemnización", `${N1.format(I.dias)} días por ${e2(I.diario)}`, e2(I.importe), 1],
        ].map(([t, s, v, x]) => `<li${x ? ' class="suma"' : ""}><span>${t}<small>${s}</small></span><b>${v}</b></li>`).join("")
      : `<li><span>${M.nombre}<small>${M.texto}</small></span><b>0 €</b></li>`;
    $("calculo-nota").textContent = I.importe ? M.texto : "";
    $("dos-tramos").hidden = I.tramos.length < 2;
    if (I.tramos.length > 1) {
      const suma = I.tramos.reduce((s, t) => s + t.dias, 0);
      pon($("partes"), I.tramos.map((t, i) => `<i style="flex:${(t.dias / suma) * 100} 1 0;background:${i ? "#f47b20" : "#13262d"};color:${i ? "#13262d" : "#fff"}">${t.dias / suma > 0.18 ? `${N0.format(t.dias)} días` : ""}</i>`).join(""));
      $("partes").setAttribute("aria-label", I.tramos.map((t) => `${t.cuando}: ${N1.format(t.dias)} días`).join(", "));
      $("partes-leyenda").innerHTML = I.tramos.map((t, i) => `<li><i style="background:${i ? "#f47b20" : "#13262d"}"></i>${t.cuando}, a ${t.porAnio} días por año<b>${tiempo(t.meses)}</b></li>`).join("");
      $("partes-texto").textContent = I.congelada
        ? "En febrero de 2012 ya tenías más de 720 días acumulados, así que se te respetan, pero el tiempo posterior no suma más."
        : "Como entraste antes del 12 de febrero de 2012, tu indemnización tiene dos partes: la antigua, de 45 días por año, y la actual, de 33. Entre las dos, el tope es de 720 días.";
    }

    const casos = Object.entries(MOTIVOS).map(([k, m]) => [k, m.corto, indemnizacion(N.bruto, entrada, fecha, k).importe]).filter((x, i, l) => x[2] > 0 || x[0] === motivo).sort((a, b) => b[2] - a[2]);
    const max = Math.max(casos[0][2], 1);
    pon($("motivos"), casos.map(([k, t, v]) => `<div class="mas${k === motivo ? " tuya" : ""}"><div>${t}</div><b>${e0(v)}</b><span><i style="width:${(v / max) * 100}%"></i></span></div>`).join(""));

    const trozos = [
      ["Indemnización", f.indemnizacion, "#f47b20", "#13262d"],
      ["Días trabajados este mes", f.salario, "#17765a", "#fff"],
      ["Pagas extra", f.extras, "#2f6f9f", "#fff"],
      ["Vacaciones", Math.max(0, f.vacaciones), "#e0a93b", "#13262d"],
      ["Aviso", f.aviso, "#4a636b", "#fff"],
    ].filter((t) => t[1] > 0.5);
    const total = trozos.reduce((s, t) => s + t[1], 0);
    pon($("cobro"), trozos.map(([, v, c, l]) => `<i style="flex:${(v / total) * 100} 1 0;background:${c};color:${l}">${v / total > 0.1 ? `${N0.format((v / total) * 100)} %` : ""}</i>`).join(""));
    $("cobro").setAttribute("aria-label", trozos.map(([t, v]) => `${t}: ${e0(v)}`).join(", "));
    $("cobro-titulo").textContent = `En total, ${e0(f.total)} brutos`;
    $("finiquito").innerHTML = [
      ["Días trabajados este mes", `${f.trabajados} días`, f.salario],
      sinDias ? ["Vacaciones sin disfrutar", "Escribe los días que ya has cogido para contarlas", 0] : [f.vacaciones < 0 ? "Vacaciones cogidas de más" : "Vacaciones sin disfrutar", `${N1.format(Math.abs(f.generadas - cogidas))} días`, f.vacaciones],
      ["Parte de las pagas extra", doce ? "ya cobradas cada mes" : "lo acumulado hasta ese día", f.extras],
      ...(M.preaviso ? [["Días de aviso que faltaron", "la empresa debe avisar 15 días antes", f.aviso]] : []),
      ["Indemnización", I.importe ? (motivo === "temporal" ? "paga IRPF" : f.sujeta ? `paga IRPF lo que pasa de ${e0(180000)}` : "libre de IRPF") : "no corresponde", f.indemnizacion],
      ["Total bruto", "", f.total, 1],
      ["Total neto estimado", "", f.neto, 1],
    ].map(([t, s, v, x]) => `<li${x ? ' class="suma"' : ""}><span>${t}${s ? `<small>${s}</small>` : ""}</span><b>${e2(v)}</b></li>`).join("");
    grafica(N.bruto, entrada, fecha, I.importe ? motivo : "improcedente");
  }

  const improcedente = () => indemnizacion(sueldo().bruto, lee("entrada"), lee("fecha"), "improcedente").importe;

  return { pintar, copiar, improcedente };
}
