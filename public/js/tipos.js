import { ANTES, DESPUES } from "./anios.js";
import { tocar } from "./animar.js";
import { pasos } from "./fiscal.js";
import { MESES } from "./meses.js";
import { declaracion } from "./renta.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N1 = nf(1);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const pc = (v) => `${N1.format(v)}\u00a0%`;
const suma = (l) => l.reduce((a, v) => a + v, 0);
const TOPE = 47;

const enNomina = (sujeto, perfil) => pasos(Math.max(1, sujeto - (perfil.especie ?? 0) + (perfil.flexible ?? 0)), { ...perfil, margen: 0 });

export function sujetoPara(porcentaje, perfil) {
  let a = 1;
  let b = 2e6;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (enNomina(m, perfil).tipo < porcentaje) a = m;
    else b = m;
  }
  return b;
}

export function curva({ sujetos, fijos, perfil, enero = 0, colchon = 0, alDia = true, encima = false, porCobro = false, puntuales = [] }) {
  const inicio = enero > 0 ? sujetoPara(enero, perfil) : suma(fijos) + colchon;
  let cobrado = 0;
  let retenido = 0;
  return sujetos.map((s, i) => {
    const visto = cobrado + s + suma(fijos.slice(i + 1));
    const previsto = encima ? (i ? visto + Math.max(0, inicio - suma(fijos)) : inicio) : Math.max(inicio + (porCobro ? suma(puntuales.slice(0, i + 1)) : 0), visto);
    const { cuota: entera, tipo } = enNomina(previsto, perfil);
    const cuota = perfil.ceutaMelilla ? entera * 0.4 : entera;
    const queda = previsto - cobrado;
    const nuevo = i === 0 && enero > 0 ? enero : alDia && queda > 1 && i > 0 ? ((cuota || (previsto * tipo) / 100) - retenido) / queda * 100 : tipo;
    const t = Math.round(Math.min(TOPE, Math.max(0, nuevo)) * 100) / 100;
    cobrado += s;
    retenido += (s * t) / 100;
    return t;
  });
}

const MODOS = [
  { alDia: true, encima: false },
  { alDia: false, encima: false },
  { alDia: true, encima: true },
  { alDia: false, encima: true },
  { alDia: true, porCobro: true },
];

const mediaDe = (tipos, sujetos) => suma(tipos.map((t, i) => t * sujetos[i])) / suma(sujetos);

export function curvaDeEmpresa({ diciembre = 0, retenido = 0, ...x }) {
  const todas = MODOS.map((modo) => ({ modo, tipos: curva({ ...x, ...modo }) }));
  if (!(diciembre > 0)) return todas[0];
  const real = (retenido / suma(x.sujetos)) * 100;
  const lejos = (c) => Math.abs(c.tipos[11] - diciembre) + (retenido > 0 ? 3 * Math.abs(mediaDe(c.tipos, x.sujetos) - real) : 0);
  return todas.reduce((a, b) => (lejos(b) < lejos(a) - 0.05 ? b : a));
}

export function encajar(c, enero, diciembre, sujetos = [], retenido = 0) {
  const real = retenido > 0 ? (retenido / suma(sujetos)) * 100 : 0;
  if (!(diciembre > 0) || !(enero > 0)) {
    if (real > 0 && real < TOPE) return c.map((t) => (t * real) / (mediaDe(c, sujetos) || 1));
    return diciembre > 0 ? c.map(() => diciembre) : c;
  }
  const signo = diciembre >= enero ? 1 : -1;
  let tope = c[0];
  const sin = c.map((t) => (tope = signo > 0 ? Math.max(tope, t) : Math.min(tope, t)));
  const alto = sin[11] - sin[0];
  const salto = diciembre - enero;
  const util = alto * signo > 0.3 ? Math.min(1, (alto * 1.6) / salto) : 0;
  const forma = sin.map((t, i) => util * (alto ? (t - sin[0]) / alto : 0) + (1 - util) * (i / 11));
  const meta = (real - enero) / salto;
  if (!(real > 0) || !(meta > 0.03 && meta < 0.97)) return forma.map((x) => enero + salto * x);
  const suave = forma.map((x, i) => (x + i / 11) / 2);
  let a = 0.02;
  let b = 40;
  for (let k = 0; k < 60; k++) {
    const m = (a + b) / 2;
    if (mediaDe(suave.map((x) => x ** m), sujetos) > meta) a = m;
    else b = m;
  }
  return suave.map((x) => enero + salto * x ** b);
}

export function tipoJusto({ total, perfil, sujetos, tipos }, comunidad) {
  const primero = tipos?.[0] ?? 0;
  const dec = declaracion(total, { ...perfil, margen: 0 }, comunidad);
  const nomina = pasos(total, { ...perfil, margen: 0 });
  const impuesto = dec ? dec.total : nomina.cuota;
  const s = suma(sujetos);
  const justo = s > 0 ? Math.min(TOPE, Math.max(0, (impuesto / s) * 100)) : 0;
  return { impuesto, propio: !!dec, justo, deEmpresa: nomina.tipo, fijo: Math.min(TOPE, Math.ceil(Math.max(justo, nomina.tipo, primero) * 10 - 1e-6) / 10) };
}

export function crearTipos({ $, casos, comunidad }) {
  const NOMBRES = { fijo: "Solo lo fijo", previsto: "Tu previsión", todo: `Como en ${ANTES}` };
  let anio = DESPUES;
  let nivel = "todo";
  let prueba = null;

  $("ti-nivel").innerHTML = Object.entries(NOMBRES).map(([k, t]) => `<option value="${k}"${k === nivel ? " selected" : ""}>${t}</option>`).join("");
  $("tipo-irpf").addEventListener("input", (e) => {
    e.stopPropagation();
    if (e.target.name === "ti-anio") {
      anio = +e.target.value;
      prueba = null;
    }
    if (e.target.id === "ti-nivel") {
      nivel = e.target.value;
      prueba = null;
    }
    if (e.target.id === "ti-prueba") prueba = +e.target.value;
    pintar();
  });

  const saldo = (v) => (Math.abs(v) < 60 ? "Casi a cero" : v > 0 ? `Te devuelven ${e0(v)}` : `Pagas ${e0(-v)}`);

  function dibujar(empresa, fijo, netos) {
    const svg = $("ti-grafica");
    const W = svg.clientWidth;
    const H = svg.clientHeight;
    if (!W) return;
    const todos = [...empresa, fijo];
    const arriba = Math.ceil((Math.max(...todos) + 1.5) / 2) * 2;
    const abajo = Math.max(0, Math.floor((Math.min(...todos) - 1.5) / 2) * 2);
    const paso = (W - 42) / 12;
    const X = (i) => 38 + i * paso;
    const Y = (v) => 40 + ((arriba - v) / (arriba - abajo)) * (H - 70);
    const salto = arriba - abajo > 12 ? 4 : 2;
    const guias = Array.from({ length: Math.floor((arriba - abajo) / salto) + 1 }, (_, i) => abajo + i * salto);
    const linea = empresa.map((t, i) => `${i ? `V${Y(t).toFixed(1)}` : `M${X(0).toFixed(1)} ${Y(t).toFixed(1)}`}H${X(i + 1).toFixed(1)}`).join("");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `${guias.map((v) => `<path d="M38 ${Y(v).toFixed(1)}H${W - 4}" stroke="#cfdad8"/><text x="0" y="${(Y(v) + 5).toFixed(1)}">${v} %</text>`).join("")}
${MESES.map((m, i) => `<text x="${(X(i) + paso / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${m[0]}</text>`).join("")}
<path d="M38 ${Y(fijo).toFixed(1)}H${X(12).toFixed(1)}" stroke="#17765a" stroke-width="3" stroke-dasharray="7 5" fill="none"/>
<path d="${linea}" stroke="#f47b20" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" fill="none"/><g></g>`;
    const g = svg.querySelector("g");
    const marca = (i) => {
      g.innerHTML = i == null ? "" : `<path d="M${(X(i) + paso / 2).toFixed(1)} 34V${H - 26}" stroke="#13262d" stroke-width="2"/><circle cx="${(X(i) + paso / 2).toFixed(1)}" cy="${Y(empresa[i]).toFixed(1)}" r="6" fill="#f47b20" stroke="#fff" stroke-width="3"/>`;
      $("ti-dato").textContent = i == null ? "Toca un mes para ver lo que te llegaría." : `${MESES[i]}: con el ${N2.format(empresa[i])}\u00a0% te llegan ${e0(netos.empresa[i])}, y con el ${N2.format(fijo)}\u00a0% fijo, ${e0(netos.fijo[i])}.`;
    };
    marca(null);
    tocar(svg, (x) => marca(Math.max(0, Math.min(11, Math.floor((x - 38) / paso)))), () => marca(null));
    svg.setAttribute("aria-label", `IRPF que te aplicaría la empresa: del ${N2.format(empresa[0])} % en enero al ${N2.format(empresa[11])} % en diciembre. Tipo fijo: ${N2.format(fijo)} %.`);
  }

  function pintar() {
    const T = casos();
    $("ti-hay").hidden = !T;
    if (!T) {
      $("ti-titulo").textContent = "IRPF fijo o que cambia cada mes";
      $("ti-texto").textContent = "Pon tu sueldo en «Mis datos» para calcularlo.";
      return;
    }
    const siguiente = anio === DESPUES;
    for (const x of $("ti-anio").querySelectorAll("input")) x.checked = +x.value === anio;
    $("ti-nivel-caja").hidden = !siguiente || !T.varia;
    const C = siguiente ? T.despues[T.varia ? nivel : "previsto"] : T.antes;
    const J = tipoJusto(C, comunidad());
    const empresa = C.tipos;
    const cambia = Math.max(...empresa) - Math.min(...empresa) > 0.25;
    const fijo = prueba ?? J.fijo;
    const retenido = (t) => suma(C.sujetos.map((v, i) => (v * (Array.isArray(t) ? t[i] : t)) / 100));
    const neto = (t) => C.brutos.map((b, i) => Math.max(0, b - C.descuento - (C.sujetos[i] * (Array.isArray(t) ? t[i] : t)) / 100));
    const netos = { empresa: neto(empresa), fijo: neto(fijo) };
    const rE = retenido(empresa);
    const rF = retenido(fijo);
    const rJ = retenido(J.fijo);

    $("ti-titulo").textContent = cambia ? `Un ${pc(J.fijo)} fijo ${siguiente ? "bastaría" : "habría bastado"} para todo ${anio}` : `En ${anio} tu IRPF ${siguiente ? "apenas cambiaría" : "apenas cambió"}`;
    $("ti-texto").textContent = `${siguiente && T.varia ? `Si ${anio} fuera ${{ fijo: "solo tu sueldo fijo", previsto: "como tu previsión", todo: `como ${ANTES}, con todo lo que cobraste` }[nivel]}, ganarías` : siguiente ? `En ${anio} ganarías` : `En ${anio} ganaste`} ${e0(C.total - C.fuera)} brutos y te ${siguiente ? "tocarían" : "tocan"} ${e0(J.impuesto)} de IRPF${J.propio ? "" : ", según la escala del resto de España, porque tu comunidad tiene su propio impuesto"}. ${cambia ? `Tu empresa ${siguiente ? "empezaría" : "empezó"} en el ${N2.format(empresa[0])}\u00a0% y ${siguiente ? "acabaría" : "acabó"} en el ${N2.format(empresa[11])}\u00a0%.` : `Tu empresa te ${siguiente ? "aplicaría" : "aplicó"} casi lo mismo todo el año, cerca del ${N2.format(empresa[0])}\u00a0%, ${T.antes.enero > 0 ? "así que pedir uno fijo no te aporta nada." : `si cuenta desde enero con todo lo que vas a ganar. Si el tuyo va subiendo, pon en «Afínalo con tus nóminas» el IRPF de enero de ${ANTES} y verás cómo sube.`}`}${cambia ? ` Con el ${pc(J.fijo)} desde enero no ${siguiente ? "tendría" : "habría tenido"} que subirte, y la declaración ${siguiente ? "saldría" : "habría salido"} ${Math.abs(rJ - J.impuesto) < 60 ? "casi a cero" : `a devolver, unos ${e0(rJ - J.impuesto)}`}.` : ""}`;
    $("ti-porque").textContent = cambia ? "Sube porque la empresa empieza contando poco más que tu sueldo fijo. Cada vez que cobras una variable, la suma a lo que calculaba para el año, te sale un porcentaje mayor y recupera en los meses que quedan lo que no te retuvo antes." : "";
    $("ti-porque").hidden = !cambia;
    dibujar(empresa, fijo, netos);
    $("ti-leyenda").innerHTML = `<li><i style="background:#f47b20"></i>El que calcula la empresa</li><li><i style="background:#17765a"></i>Fijo al ${pc(fijo)}</li>`;
    $("ti-tabla").innerHTML = `<table><thead><tr><th scope="col">En ${anio}</th><th scope="col">Variable</th><th scope="col">Fijo al ${pc(fijo)}</th></tr></thead><tbody>${[
      ["IRPF de enero", `${N2.format(empresa[0])}\u00a0%`, `${N2.format(fijo)}\u00a0%`],
      ["IRPF de diciembre", `${N2.format(empresa[11])}\u00a0%`, `${N2.format(fijo)}\u00a0%`],
      ["Te llega en enero", e0(netos.empresa[0]), e0(netos.fijo[0])],
      ["Te llega en diciembre", e0(netos.empresa[11]), e0(netos.fijo[11])],
      ["Te retienen en el año", e0(rE), e0(rF)],
      ["Declaración", saldo(rE - J.impuesto), saldo(rF - J.impuesto)],
    ].map(([t, a, b]) => `<tr><th scope="row">${t}</th><td>${a}</td><td>${b}</td></tr>`).join("")}</tbody></table>`;

    $("ti-prueba").value = fijo;
    $("ti-prueba-valor").textContent = pc(fijo);
    $("ti-prueba-texto").textContent = `${{ 1: `Hacienda te devolvería unos ${e0(rF - J.impuesto)}`, 0: "La declaración saldría casi a cero", "-1": `En la declaración pagarías unos ${e0(J.impuesto - rF)}` }[Math.abs(rF - J.impuesto) < 60 ? 0 : Math.sign(rF - J.impuesto)]}, y en un mes como enero te llegarían ${e0(netos.fijo[0])}.${fijo < empresa[0] - 0.05 ? ` La empresa no puede bajarte del ${N2.format(empresa[0])}\u00a0% que le sale a ella en enero.` : fijo < J.deEmpresa - 0.05 ? ` Pero a la empresa le sale un ${N2.format(J.deEmpresa)}\u00a0% de media con este sueldo, así que tendría que subírtelo antes de fin de año.` : ""}`;

    $("ti-segun-caja").hidden = !siguiente || !T.varia;
    if (siguiente && T.varia)
      $("ti-segun").innerHTML = `<table><thead><tr><th scope="col">Si tu ${DESPUES} es</th><th scope="col">Bruto</th><th scope="col">Fijo que basta</th></tr></thead><tbody>${Object.entries(NOMBRES).map(([k, t]) => {
        const q = T.despues[k];
        return `<tr${k === nivel ? ' class="tuya"' : ""}><th scope="row">${t}</th><td>${e0(q.total - q.fuera)}</td><td>${pc(tipoJusto(q, comunidad()).fijo)}</td></tr>`;
      }).join("")}</tbody></table>`;

    const compara = T.antes.enero > 0 && T.antes.diciembre > 0 && T.antes.puestos;
    $("ti-prueba-real").textContent = compara
      ? `Comprobación: partiendo del ${N2.format(T.antes.enero)}\u00a0% de enero de ${ANTES}, a mí me sale un ${N2.format(T.antes.calculados[11])}\u00a0% en diciembre y tu nómina pone un ${N2.format(T.antes.diciembre)}\u00a0%. ${T.antes.retenido > 0 ? `En todo el año me salen ${e0(T.antes.calculado)} retenidos y en tu nómina hay ${e0(T.antes.retenido)}. ` : ""}${Math.abs(T.antes.calculados[11] - T.antes.diciembre) < 1.5 ? "Se parece mucho a lo que hace tu empresa." : "La diferencia puede venir de cuándo rehace la cuenta tu empresa o de algún concepto que no está puesto."}`
      : `Para que se parezca a tu nómina, pon en «Afínalo con tus nóminas» el IRPF de enero y de diciembre de ${ANTES} y el bruto de cada mes.`;
  }
  return { pintar };
}
