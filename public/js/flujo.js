import { alVer, pon, sinMovimiento } from "./animar.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function pintarFlujo(svg, { sueldo, otros, ss, irpf, aparte = 0, grupos }) {
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W) return;
  const neto = sueldo - ss - irpf - aparte + otros;
  const gasto = grupos.reduce((s, g) => s + g[1], 0);
  const queda = neto - gasto;
  const total = Math.max(sueldo + otros, ss + irpf + aparte + gasto, 1);
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const alto = 40;
  const filas = [0, (H - alto) / 2, H - alto];
  const reparte = (l) => {
    const hueco = 4;
    const util = W - hueco * (l.length - 1);
    let x = 0;
    return l.map((t) => {
      const w = (t.v / total) * util;
      const r = { ...t, x, w };
      x += w + hueco;
      return r;
    });
  };
  const arriba = reparte([{ t: "Sueldo bruto", v: sueldo, c: "#13262d", l: "#fff" }, { t: "Otros ingresos", v: otros, c: "#17765a", l: "#fff" }].filter((x) => x.v > 0.5));
  const medio = reparte([{ t: "Para ti", v: neto, c: "#f47b20", l: "#13262d" }, { t: "IRPF", v: irpf, c: "#4a636b", l: "#fff" }, { t: "Seg. Social", v: ss, c: "#9a6b3f", l: "#fff" }, { t: "Otros", v: aparte, c: "#6b5a94", l: "#fff" }].filter((x) => x.v > 0.5));
  const abajo = reparte([...grupos.map(([t, v, c, l]) => ({ t, v, c, l })), { t: "Te queda", v: queda, c: "#f47b20", l: "#13262d" }].filter((x) => x.v > 0.5));
  const cinta = (x1, w1, y1, x2, w2, y2, c) => {
    const m = (y1 + y2) / 2;
    return `<path d="M${x1} ${y1}C${x1} ${m} ${x2} ${m} ${x2} ${y2}H${x2 + w2}C${x2 + w2} ${m} ${x1 + w1} ${m} ${x1 + w1} ${y1}z" fill="${c}" opacity=".32"/><path class="hilo" d="M${x1 + w1 / 2} ${y1}C${x1 + w1 / 2} ${m} ${x2 + w2 / 2} ${m} ${x2 + w2 / 2} ${y2}" fill="none" stroke="${c}" stroke-width="${Math.max(2, Math.min(5, w2 / 6))}" stroke-dasharray="1 15" stroke-linecap="round"/>`;
  };
  let s = "";
  const baja = (origen, destino, y1, y2) => {
    const suma = origen.reduce((a, o) => a + o.v, 0);
    let i = 0;
    let libre = origen[0]?.v ?? 0;
    for (const d of destino) {
      let falta = Math.min(d.v, suma);
      let hecho = 0;
      while (falta > 0.01 && origen[i]) {
        const o = origen[i];
        const v = Math.min(falta, libre);
        const xo = o.x + ((o.v - libre) / o.v) * o.w;
        s += cinta(xo, (v / o.v) * o.w, y1, d.x + (hecho / d.v) * d.w, (v / d.v) * d.w, y2, d.c);
        hecho += v;
        falta -= v;
        libre -= v;
        if (libre < 0.01) libre = origen[++i]?.v ?? 0;
      }
    }
  };
  baja(arriba, medio, filas[0] + alto, filas[1]);
  baja(medio.slice(0, neto > 0.5 ? 1 : 0), abajo, filas[1] + alto, filas[2]);
  const bloque = (b, y) => {
    const largo = `${b.t}: ${e0(b.v)}`;
    const cabe = (t) => t.length * 8.4 + 12 < b.w;
    const texto = cabe(largo) ? largo : cabe(e0(b.v)) ? e0(b.v) : "";
    return `<rect x="${b.x}" y="${y}" width="${b.w}" height="${alto}" rx="5" fill="${b.c}"/><text x="${b.x + b.w / 2}" y="${y + 26}" text-anchor="middle" style="fill:${b.l}">${texto}</text>`;
  };
  pon(svg, `${s}${[[arriba, 0], [medio, 1], [abajo, 2]].map(([l, k]) => l.map((b) => bloque(b, filas[k])).join("")).join("")}`);
  svg.setAttribute("aria-label", `De ${e0(sueldo + otros)} al mes, ${e0(ss)} van a la Seguridad Social, ${e0(irpf)} a IRPF${aparte > 0.5 ? `, ${e0(aparte)} a otros descuentos de la nómina` : ""} y ${e0(neto)} te llegan. ${grupos.map(([t, v]) => `${t}: ${e0(v)}`).join(", ")}. ${queda >= 0 ? `Quedan ${e0(queda)}` : `Faltan ${e0(-queda)}`}.`);
}

export function pintarCalendario(svg, anio, partes) {
  const W = svg.clientWidth;
  if (!W) return null;
  const total = partes.reduce((s, p) => s + p[1], 0) || 1;
  const izq = 36;
  const paso = (W - izq) / 31;
  const alto = Math.min(26, Math.max(17, paso));
  const H = alto * 12;
  svg.style.height = `${H}px`;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const inicio = Date.UTC(anio, 0, 1);
  const dias = (Date.UTC(anio + 1, 0, 1) - inicio) / 864e5;
  const cortes = [];
  let a = 0;
  for (const [, v, c] of partes) {
    a += (v / total) * dias;
    cortes.push([a, c]);
  }
  let s = "";
  for (let i = 0; i < dias; i++) {
    const d = new Date(inicio + i * 864e5);
    const c = (cortes.find(([h]) => i + 0.5 < h) ?? cortes.at(-1))[1];
    s += `<rect x="${(izq + (d.getUTCDate() - 1) * paso).toFixed(2)}" y="${d.getUTCMonth() * alto}" width="${(paso - 1.5).toFixed(2)}" height="${alto - 2}" rx="2" fill="${c}"/>`;
  }
  pon(svg, `${MESES.map((m, i) => `<text x="0" y="${i * alto + alto * 0.68}">${m.slice(0, 3)}</text>`).join("")}${s}`);
  const primero = Math.round(cortes.at(-2)?.[0] ?? 0);
  const d = new Date(inicio + primero * 864e5);
  return { dias: dias - primero, total: dias, fecha: `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}` };
}

export function crearCarrera({ $, partidas, nombres }) {
  const claves = Object.keys(nombres);
  const serie = Object.fromEntries(claves.map((k) => {
    const l = partidas[k].indice.filter(([m]) => m >= "2021-01");
    return [k, l.map(([m, v]) => [m, (v / l[0][1] - 1) * 100])];
  }));
  const meses = serie[claves[0]].map((x) => x[0]);
  const caja = $("carrera");
  const mando = $("carrera-mes");
  const boton = $("carrera-boton");
  const alto = 38;
  caja.style.height = `${claves.length * alto}px`;
  caja.innerHTML = claves.map((k) => `<div class="puesto${k === "general" ? " general" : ""}"><span>${nombres[k]}</span><span class="pista"><i></i></span><b></b></div>`).join("");
  const filas = [...caja.children];
  mando.max = meses.length - 1;
  let i = meses.length - 1;
  let reloj = null;
  const pinta = () => {
    const v = claves.map((k) => serie[k][Math.min(i, serie[k].length - 1)][1]);
    const max = Math.max(20, ...v);
    const orden = v.map((x, k) => [x, k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    orden.forEach(([x, k], puesto) => {
      const f = filas[k];
      f.style.transform = `translateY(${puesto * alto}px)`;
      f.querySelector("i").style.width = `${(Math.max(0, x) / max) * 100}%`;
      f.lastElementChild.textContent = `${x > 0.05 ? "+" : x < -0.05 ? "−" : ""}${N1.format(Math.abs(x))} %`;
    });
    mando.value = i;
    const m = meses[i];
    const cuando = `${MESES[+m.slice(5) - 1]} de ${m.slice(0, 4)}`;
    $("carrera-fecha").textContent = cuando;
    mando.setAttribute("aria-valuetext", cuando);
    if (i === meses.length - 1) {
      const [g, k] = orden[0];
      $("carrera-texto").textContent = `Desde enero de 2021, lo que más ha subido de esta lista: ${nombres[claves[k]].toLowerCase()}, un ${N1.format(g)} %. El conjunto de los precios, un ${N1.format(v[claves.indexOf("general")])} %.`;
    }
  };
  const para = () => {
    clearInterval(reloj);
    reloj = null;
    boton.textContent = "Reproducir";
  };
  const corre = () => {
    if (i >= meses.length - 1) i = 0;
    pinta();
    boton.textContent = "Pausar";
    reloj = setInterval(() => {
      if (++i >= meses.length - 1) {
        i = meses.length - 1;
        para();
      }
      pinta();
    }, 170);
  };
  boton.addEventListener("click", () => (reloj ? para() : corre()));
  mando.addEventListener("input", (e) => {
    e.stopPropagation();
    para();
    i = +mando.value;
    pinta();
  });
  pinta();
  let vista = false;
  alVer(caja, () => {
    if (vista || sinMovimiento()) return;
    vista = true;
    corre();
  }, () => reloj && para());
}
