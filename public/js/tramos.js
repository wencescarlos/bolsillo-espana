import { ESCALA, escala, nomina, pasos } from "./fiscal.js";
import { AHORRO, AUTONOMICAS, ESTATAL, autonomica, combinada, declaracion, esCiudad } from "./renta.js";
import { pon, tocar } from "./animar.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const pc = (v) => `${new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v)}\u00a0%`;
const tp = (v) => `${N2.format(v)}\u00a0%`;
const FUEGO = ["#ffe0c4", "#ffc48f", "#ffa55c", "#f47b20", "#e56d1e", "#b84a14", "#8f3a12"];
const tinta = (i) => (i > 4 ? "#fff" : "#13262d");
const NIVELES = [10000, 20000, 30000, 50000, 100000];

const enTramos = (base, tabla) => {
  let desde = 0;
  return tabla.map(([h, t]) => {
    const parte = Math.max(0, Math.min(base, h) - desde);
    const r = { desde, h, t, parte, cuota: parte * t };
    desde = h;
    return r;
  });
};

export function rebajas(bruto, perfil, c) {
  const hoy = declaracion(bruto, perfil, c);
  if (!hoy) return [];
  const cambia = (p, menos = 0) => hoy.total - declaracion(bruto, { ...perfil, ...p }, c, menos).total;
  const rnt = pasos(bruto, perfil).rnt;
  const plan = Math.min(1500, rnt * 0.3);
  const l = [
    [`Aportar ${e0(plan)} a un plan de pensiones`, cambia({}, plan), "Es el máximo de un plan individual. Al rescatarlo, ese dinero paga IRPF."],
    ["Donar 250 € a una ONG", Math.min(200, hoy.total), "Se descuenta el 80 % de los primeros 250 €."],
    ["Pagar 180 € al año de cuota sindical", cambia({}, 180), "También cuentan las cuotas de colegio profesional obligatorio, hasta 500 €."],
  ];
  if (perfil.hijos < 5) l.push([perfil.hijos ? "Tener un hijo más" : "Tener un hijo", cambia({ hijos: perfil.hijos + 1 }), perfil.compartidos ? "Con el mínimo repartido a medias con el otro progenitor." : "Con el mínimo entero para ti."]);
  if (perfil.situacion === 2) l.push(["Declarar en conjunto con tu cónyuge", cambia({}, 3400), "Resta 3.400 € de la base. Compensa si uno de los dos gana poco o nada."]);
  if (perfil.situacion === 1) l.push(["Declarar en conjunto con tus hijos", cambia({}, 2150), "Las familias monoparentales restan 2.150 € de la base."]);
  if (perfil.edad < 65) l.push(["Cumplir 65 años", cambia({ edad: 65 }), "Sube tu mínimo personal."]);
  if (perfil.discapacidad < 33) l.push(["Tener reconocida una discapacidad del 33 %", cambia({ discapacidad: 33 }), "Sube el mínimo y los gastos deducibles."]);
  return l.map(([t, v, x]) => [t, Math.max(0, v), x]).sort((a, b) => b[1] - a[1]);
}

export function crearTramos({ $, nombres, numero }) {
  const barra = (id, trozos) => {
    const t = trozos.filter((x) => x[1] > 0.5);
    const s = t.reduce((a, x) => a + x[1], 0) || 1;
    $(id).hidden = !t.length;
    pon($(id), t.map(([, v, c, l]) => `<i style="flex:${(v / s) * 100} 1 0;background:${c};color:${l}">${v / s > 0.1 ? `${N0.format((v / s) * 100)} %` : ""}</i>`).join(""));
    $(id).setAttribute("aria-label", t.map(([n, v]) => `${n}: ${e0(v)}`).join(", "));
    pon($(`${id}-leyenda`), t.map(([n, v, c]) => `<li><i style="background:${c}"></i>${n}<b>${e0(v)}</b></li>`).join(""));
  };

  function pintarAporta(base, tabla, minimo) {
    const l = enTramos(base, tabla).filter((x) => x.parte > 0);
    const suma = l.reduce((s, x) => s + x.cuota, 0);
    $("aporta-titulo").textContent = l.length > 1 ? `Tu dinero pasa por ${l.length} tramos` : "Todo tu dinero está en el primer tramo";
    const mayor = [...l].sort((a, b) => b.cuota - a.cuota)[0];
    $("aporta-texto").textContent = mayor
      ? `Sumados dan ${e0(suma)}. El que más pesa es el del ${tp(mayor.t * 100)}, con ${e0(mayor.cuota)}. Después se resta el mínimo personal y familiar, que te ahorra ${e0(Math.min(suma, minimo))}.`
      : "Con esta base no pagas nada.";
    barra("aporta", l.map((x, i) => [`${tp(x.t * 100)} de ${e0(x.parte)}`, x.cuota, FUEGO[Math.min(i, 6)], tinta(Math.min(i, 6))]));
  }

  function pintarMitades(base, c, anio) {
    const a = autonomica(c, anio);
    $("mitades-caja").hidden = !a;
    if (!a) return;
    const tabla = combinada(c, anio);
    const yo = esCiudad(c) ? "Parte complementaria" : nombres[c];
    const svg = $("mitades");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const tope = Math.max(80000, Math.min(base * 1.25, 350000));
    const de = (t, b) => t.find((x) => b <= x[0])[1] * 100;
    const enE = enTramos(base, ESTATAL).reduce((s, x) => s + x.cuota, 0);
    const enA = enTramos(base, a).reduce((s, x) => s + x.cuota, 0);
    $("mitades-titulo").textContent = `La mitad la decide el Estado y la otra, ${esCiudad(c) ? "la escala complementaria" : nombres[c]}`;
    $("mitades-texto").textContent = `En tu base de ${e0(base)}, la escala del Estado suma ${e0(enE)} y la otra ${e0(enA)}, antes de restar los mínimos. Toca la gráfica para ver el tipo de cada base.`;
    $("mitades-leyenda").innerHTML = `<li><i style="background:#6fb1da"></i>Estado</li><li><i style="background:#8fdcc0"></i>${yo}</li>`;
    if (!W) return;
    const max = de(tabla, tope) * 1.05;
    const X = (v) => 2 + (v / tope) * (W - 4);
    const alto = (t) => (t / max) * (H - 78);
    let desde = 0;
    let s = "";
    for (const [h] of tabla) {
      if (desde >= tope) break;
      const x = X(desde);
      const w = X(Math.min(h, tope)) - x;
      const u = alto(de(ESTATAL, h));
      const v = alto(de(a, h));
      s += `<rect x="${x}" y="${H - 28 - u}" width="${w}" height="${u}" fill="#6fb1da" stroke="#12313a"/><rect x="${x}" y="${H - 28 - u - v}" width="${w}" height="${v}" fill="#8fdcc0" stroke="#12313a"/>`;
      desde = h;
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    pon(svg, `${s}<text x="2" y="${H - 8}">0 €</text><text x="${W - 2}" y="${H - 8}" text-anchor="end">${e0(tope)}</text><g></g>`);
    const g = svg.querySelector("g");
    const marca = (b) => {
      const x = X(b);
      const lado = x > W * 0.6 ? "end" : x < W * 0.4 ? "start" : "middle";
      const u = de(ESTATAL, b);
      const v = de(a, b);
      g.innerHTML = `<path d="M${x} 42V${H - 28}" stroke="#fff" stroke-width="2"/><text class="dato" x="${x}" y="15" text-anchor="${lado}">Base de ${e0(b)}: ${tp(u + v)}</text><text x="${x}" y="34" text-anchor="${lado}">Estado ${tp(u)}, ${esCiudad(c) ? "complementaria" : nombres[c]} ${tp(v)}</text>`;
    };
    marca(Math.min(base, tope));
    tocar(svg, (x) => marca(Math.round(Math.max(0, Math.min(tope, ((x - 2) / (W - 4)) * tope)) / 500) * 500), () => marca(Math.min(base, tope)));
    svg.setAttribute("aria-label", `Tipo del Estado y de ${nombres[c]} en cada tramo de base.`);
  }

  function pintarMargen(N, c) {
    const P = N.perfil;
    const total = (b) => declaracion(b, P, c)?.total ?? nomina(b, P).irpf;
    const svg = $("margen");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const desde = 14000;
    const tope = Math.max(80000, Math.min(N.bruto * 1.25, 400000));
    const medio = (b) => (total(b) / b) * 100;
    const margen = (b) => total(b + 100) - total(b);
    const m = margen(N.bruto);
    $("margen-titulo").textContent = `De tus próximos 100 €, ${e0(Math.max(0, m))} serían de IRPF`;
    $("margen-texto").textContent = medio(N.bruto) < 0.05 ? "Con tu sueldo la declaración sale a cero. Si ganas algo más, empezarás a pagar poco a poco, y siempre te quedará más dinero." : `En la declaración pagas de media el ${pc(medio(N.bruto))}${Math.abs(medio(N.bruto) - N.tipo) > 0.2 ? `, que no es igual que el ${pc(N.tipo)} de la nómina,` : ","} pero cada euro nuevo cae en tu tramo más alto. ${N.bruto > 15000 && N.bruto < 24500 && m > 30 ? "En los sueldos bajos la línea verde sube mucho porque las ayudas se van retirando poco a poco. " : ""}Aun así, ganar más siempre te deja más dinero.`;
    if (!W) return;
    const n = 160;
    const L = Array.from({ length: n + 1 }, (_, i) => desde + ((tope - desde) * i) / n);
    const V = L.map((b) => [b, medio(b), margen(b)]);
    const max = Math.max(...V.map((v) => v[2]), 40) * 1.05;
    const X = (b) => 4 + ((b - desde) / (tope - desde)) * (W - 8);
    const Y = (v) => H - 28 - (Math.max(0, v) / max) * (H - 80);
    const linea = (k) => V.map((v, i) => `${i ? "L" : "M"}${X(v[0]).toFixed(1)} ${Y(v[k]).toFixed(1)}`).join("");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    pon(svg, `${[20, 40].map((v) => `<path d="M4 ${Y(v)}H${W - 4}" stroke="#3d606b"/><text x="4" y="${Y(v) - 5}">${v} %</text>`).join("")}<path d="${linea(1)}L${X(tope)} ${Y(0)}L${X(desde)} ${Y(0)}z" fill="#f47b20" opacity=".25"/><path d="${linea(1)}" fill="none" stroke="#f47b20" stroke-width="3.5"/><path d="${linea(2)}" fill="none" stroke="#8fdcc0" stroke-width="2.5" stroke-linejoin="round"/><text x="4" y="${H - 8}">${e0(desde)}</text><text x="${W - 4}" y="${H - 8}" text-anchor="end">${e0(tope)}</text><g></g>`);
    const g = svg.querySelector("g");
    const marca = (b) => {
      const x = X(b);
      const lado = x > W * 0.6 ? "end" : x < W * 0.4 ? "start" : "middle";
      g.innerHTML = `<path d="M${x} 42V${H - 28}" stroke="#fff" stroke-width="1.5"/><circle cx="${x}" cy="${Y(medio(b))}" r="6" fill="#f47b20" stroke="#fff" stroke-width="2.5"/><circle cx="${x}" cy="${Y(margen(b))}" r="6" fill="#8fdcc0" stroke="#12313a" stroke-width="2.5"/><text class="dato" x="${x}" y="15" text-anchor="${lado}">${e0(b)} brutos: ${pc(medio(b))} de media</text><text x="${x}" y="34" text-anchor="${lado}">De 100 € más, ${e0(Math.max(0, margen(b)))} de IRPF</text>`;
    };
    const mio = Math.max(desde, Math.min(tope, N.bruto));
    marca(mio);
    tocar(svg, (x) => marca(Math.round(Math.max(desde, Math.min(tope, desde + ((x - 4) / (W - 8)) * (tope - desde))) / 500) * 500), () => marca(mio));
    svg.setAttribute("aria-label", `IRPF medio del ${pc(medio(N.bruto))} y de los siguientes euros del ${pc(m)}.`);
  }

  function pintarRebajas(N, c) {
    const l = rebajas(N.bruto, N.perfil, c);
    $("rebajas-caja").hidden = !l.length;
    if (!l.length) return;
    $("rebajas-nota").textContent = l[0][1] < 0.5 ? "Con este sueldo la declaración ya sale a cero, así que nada puede bajarla más." : "Lo que cambiaría tu impuesto del año con cada situación, una a una.";
    if (l[0][1] < 0.5) return pon($("rebajas"), "");
    const max = Math.max(l[0][1], 1);
    pon($("rebajas"), l.map(([t, v, x]) => `<div class="mas"><div>${t}<small>${x}</small></div><b>${v > 0.5 ? `−${e0(v)}` : "0 €"}</b><span><i style="width:${(v / max) * 100}%"></i></span></div>`).join(""));
  }

  function pintarCalor(c, anio) {
    const filas = Object.keys(AUTONOMICAS).filter((k) => !esCiudad(k)).map((k) => [k, NIVELES.map((b) => combinada(k, anio).find((x) => b <= x[0])[1] * 100)]);
    const color = (v) => Math.max(0, Math.min(6, Math.floor((v - 17) / 5.4)));
    $("calor-tramos").innerHTML = `<table><thead><tr><th scope="col">Base</th>${NIVELES.map((b) => `<th scope="col">${N0.format(b / 1000)} mil</th>`).join("")}</tr></thead><tbody>${filas.map(([k, v]) => `<tr${k === c ? ' class="tuya"' : ""}><th scope="row">${nombres[k]}</th>${v.map((x) => `<td style="background:${FUEGO[color(x)]};color:${tinta(color(x))}">${N2.format(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }

  function pintarInversion() {
    const v = Math.max(0, Math.min(1e8, numero($("rendimiento").value)));
    const l = enTramos(v, AHORRO).filter((x) => x.parte > 0);
    const total = escala(v, AHORRO);
    $("inversion-titulo").textContent = v ? `De ${e0(v)} de ganancias, ${e0(v - total)} son para ti` : "Lo que ganas con tus ahorros";
    $("inversion-texto").textContent = `${v ? `Pagarías ${e0(total)}, el ${pc((total / v) * 100)}. ` : ""}Los intereses, los dividendos y lo que ganas al vender fondos, acciones, criptomonedas o una casa van en una escala aparte, igual en todas las comunidades salvo País Vasco y Navarra.`;
    barra("inversion", [["Para ti", v - total, "#8fdcc0", "#13262d"], ...l.map((x, i) => [`${tp(x.t * 100)} de ${e0(x.parte)}`, x.cuota, FUEGO[i + 1], tinta(i + 1)])]);
    let desde = 0;
    $("tabla-inversion").innerHTML = `<table><thead><tr><th scope="col">Ganancias</th><th scope="col">Tipo</th></tr></thead><tbody>${AHORRO.map(([h, t]) => {
      const r = `<tr${v > desde && v <= h ? ' class="tuya"' : ""}><th scope="row">${h === Infinity ? `Más de ${e0(desde)}` : `Hasta ${e0(h)}`}</th><td>${tp(t * 100)}</td></tr>`;
      desde = h;
      return r;
    }).join("")}</tbody></table>`;
  }

  return function pintar(N, c, deRenta) {
    pintarInversion();
    const P = N.perfil;
    pintarCalor(c, P.anio);
    $("irpf-mas").hidden = !N.bruto;
    if (!N.bruto) return;
    const p = pasos(N.bruto, P);
    const dec = declaracion(N.bruto, P, c);
    const renta = deRenta && dec;
    pintarAporta(renta ? dec.base : p.base, renta ? combinada(c, P.anio) : ESCALA, renta ? dec.porMinimo : p.porMinimo);
    pintarMitades(dec?.base ?? 0, c, P.anio);
    pintarMargen(N, c);
    pintarRebajas(N, c);
  };
}
