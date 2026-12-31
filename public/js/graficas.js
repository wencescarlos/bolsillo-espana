import { pon, tocar } from "./animar.js";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export const mesCorto = (m) => `${MESES[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;

export function lineas(svg, { puntos, otra, nombreOtra = "UE", formato, color, cero = false, etiqueta = mesCorto, claro = false }) {
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W || puntos.length < 2) return;
  const m = { a: 34, b: 28, i: 6, d: 6 };
  const mapa = new Map(otra ?? []);
  const v = [...puntos.map((p) => p[1]), ...puntos.map((p) => mapa.get(p[0])).filter((x) => x != null)];
  let min = Math.min(...v, cero ? 0 : Infinity);
  let max = Math.max(...v, cero ? 0 : -Infinity);
  const aire = (max - min || 1) * 0.08;
  min -= cero && min === 0 ? 0 : aire;
  max += aire;
  const X = (i) => m.i + (i / (puntos.length - 1)) * (W - m.i - m.d);
  const Y = (n) => H - m.b - ((n - min) / (max - min)) * (H - m.a - m.b);
  const reja = claro ? "#3d606b" : "#cfdad8";
  const d = puntos.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join("");
  const d2 = otra ? puntos.map((p, i) => [i, mapa.get(p[0])]).filter((p) => p[1] != null).map(([i, y], k) => `${k ? "L" : "M"}${X(i).toFixed(1)} ${Y(y).toFixed(1)}`).join("") : "";
  const base = Y(Math.max(min, 0));
  const pinta = (k) => {
    const x = X(k);
    const y = Y(puntos[k][1]);
    const lado = x > W * 0.72 ? "end" : x < W * 0.28 ? "start" : "middle";
    return `<path d="M${x} ${m.a - 8}V${H - m.b}" stroke="${reja}" stroke-width="1.5"/><circle cx="${x}" cy="${y}" r="6" fill="${color}" stroke="${claro ? "#12313a" : "#f4f6f4"}" stroke-width="3"/><text class="dato" x="${x}" y="16" text-anchor="${lado}">${etiqueta(puntos[k][0])}: ${formato(puntos[k][1])}${mapa.has(puntos[k][0]) ? `. ${nombreOtra}: ${formato(mapa.get(puntos[k][0]))}` : ""}</text>`;
  };
  const n = puntos.length - 1;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = `${cero ? `<path d="M${m.i} ${base}H${W - m.d}" stroke="${reja}" stroke-width="1.5"/>` : ""}
<path d="${d}L${X(n)} ${base}L${X(0)} ${base}z" fill="${color}" opacity=".13"/><path d="${d}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${d2 ? `<path d="${d2}" fill="none" stroke="#50646b" stroke-width="2.5" stroke-dasharray="6 5"/>` : ""}
<text x="${m.i}" y="${H - 7}">${etiqueta(puntos[0][0])}</text><text x="${W - m.d}" y="${H - 7}" text-anchor="end">${etiqueta(puntos[n][0])}</text><g>${pinta(n)}</g>`;
  const g = svg.querySelector("g");
  const mueve = (e) => {
    const x = e.clientX - svg.getBoundingClientRect().left;
    g.innerHTML = pinta(Math.max(0, Math.min(n, Math.round(((x - m.i) / (W - m.i - m.d)) * n))));
  };
  svg.onpointermove = mueve;
  svg.onpointerdown = mueve;
  svg.onpointerleave = () => (g.innerHTML = pinta(n));
}

export function horas(svg, valores, ahora, formato) {
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W) return;
  const max = Math.max(...valores);
  const min = Math.min(...valores);
  const paso = W / valores.length;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML =
    valores
      .map((v, i) => {
        const h = Math.max(3, (v / max) * (H - 56));
        const u = max === min ? 0 : (v - min) / (max - min);
        const color = u < 0.34 ? "#17765a" : u < 0.67 ? "#e0a93b" : "#f47b20";
        return `<rect x="${i * paso + 1}" y="${H - 26 - h}" width="${paso - 2}" height="${h}" rx="3" fill="${color}"${ahora >= 0 && i !== ahora ? ' opacity=".5"' : ""}><title>${i}:00, ${formato(v)}</title></rect>`;
      })
      .join("") +
    [0, 6, 12, 18].map((i) => `<text x="${i * paso + 2}" y="${H - 7}">${i} h</text>`).join("") +
    (ahora >= 0
      ? `<text class="dato" x="${Math.min(W - 4, Math.max(4, (ahora + 0.5) * paso))}" y="16" text-anchor="${ahora > 16 ? "end" : ahora < 6 ? "start" : "middle"}">Ahora: ${formato(valores[ahora])}</text>`
      : "");
}

export function evolucion(svg, { series, elegido, titulo, detalle, inicio = "Hoy", fin: rotulo }) {
  const W = svg.clientWidth;
  const H = svg.clientHeight;
  if (!W) return;
  const fin = series[0].valores.length - 1;
  const todos = series.flatMap((s) => s.valores);
  const max = Math.max(...todos, 100) * 1.04;
  const min = Math.min(...todos, 0);
  const X = (t) => 5 + (t / fin) * (W - 10);
  const Y = (v) => H - 28 - ((v - min) / (max - min)) * (H - 86);
  const linea = (l) => l.map((v, t) => `${t ? "L" : "M"}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  pon(svg, `<path d="M5 ${Y(0)}H${W - 5}" stroke="#cfdad8" stroke-width="1.5"/>${series.map((s) => `<path d="${linea(s.valores)}" fill="none" stroke="${s.color}" stroke-width="3.5" stroke-linejoin="round"/>`).join("")}<text x="5" y="${H - 7}">${inicio}</text><text x="${W - 5}" y="${H - 7}" text-anchor="end">${rotulo}</text><g></g>`);
  const g = svg.querySelector("g");
  const marca = (t) => {
    const x = X(t);
    const lado = x > W * 0.6 ? "end" : x < W * 0.4 ? "start" : "middle";
    g.innerHTML = `<path d="M${x} 44V${H - 28}" stroke="#13262d" stroke-width="1.5"/>${series.map((s) => `<circle cx="${x}" cy="${Y(s.valores[t])}" r="6" fill="${s.color}" stroke="#fff" stroke-width="3"/>`).join("")}<text class="dato" x="${x}" y="15" text-anchor="${lado}">${titulo(t)}</text><text x="${x}" y="35" text-anchor="${lado}">${detalle(t)}</text>`;
  };
  marca(elegido);
  tocar(svg, (x) => marca(Math.max(0, Math.min(fin, Math.round(((x - 5) / (W - 10)) * fin)))), () => marca(elegido));
}
