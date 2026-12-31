import { DESPUES } from "./anios.js";
import { ALTO, ANCHO, crearPdf } from "./pdf.js";

const M = 40;
const UTIL = ANCHO - M * 2;
const TINTA = "#13262d";
const GRIS = "#50646b";
const LINEA = "#cfdad8";
const NARANJA = "#f47b20";
const PETROLEO = "#12313a";

const limpio = (t) => (t ?? "").replace(/[ \t\r\n]+/g, " ").trim();
const visible = (el) => el && !el.closest("[hidden],[data-falta]");

const CAPITULOS = {
  nomina: ["Nómina y derechos", (q) => [q.cabeza("nomina"), q.recibo(), q.svg("meses"), q.nota("meses-texto"), q.nota("base-texto"), q.sub("Lo que te cubre"), q.fichas("cubre")]],
  irpf: ["IRPF y declaración", (q) => [q.cabeza("irpf"), q.svg("escalera"), q.nota("escalera-nota"), q.tabla("tabla-tramos"), q.sub("De tu bruto al impuesto"), q.lista("cuentas"), q.cabeza("margen", 1), q.svg("margen"), q.leyenda("margen"), q.sub("Qué puede bajar tu IRPF"), q.barras("rebajas"), q.cabeza("renta", 1), q.cabeza("comparar", 1), q.barras("comparar", 2)]],
  impuestos: ["Impuestos y cotizaciones", (q) => [q.cabeza("estado"), q.barra("cuna"), q.nota("iva-texto"), q.cabeza("calendario", 1), q.svg("calendario"), q.leyenda("calendario"), q.sub("En qué se gasta"), q.nota("destino-texto"), q.barras("destinos", 2)]],
  ahorro: ["Gastos y ahorro", (q) => [q.cabeza("ahorro"), q.sub("Los gastos de tu casa al mes"), q.gastos(), q.sub("La regla 50/30/20"), q.reglas(), q.cabeza("colchon", 1), q.barras("metas"), q.cabeza("recorte", 1), q.barras("recortes", 2), q.cabeza("futuro", 1), q.svg("futuro")]],
  futuro: ["Tu futuro", (q) => [q.cabeza("simulador"), q.svg("sim-grafica"), q.leyenda("sim"), q.tabla("sim-tabla"), q.nota("sim-supuestos")]],
  pension: ["Tu pensión", (q) => [q.cabeza("pension"), visible(document.getElementById("pension-aviso")) && q.nota("pension-aviso"), q.lista("pension-pasos"), q.sub("Antes o después"), q.barras("pension-cuandos"), q.cabeza("hueco", 1), q.sub("Lo que cuenta cada año cotizado"), q.svg("pension-curva"), q.nota("pension-nota")], "pension"],
  privado: ["Plan de pensiones", (q) => [q.cabeza("pp"), q.svg("pp-grafica"), q.leyenda("pp"), q.cabeza("pp-maximo", 1), q.lista("pp-ahora"), q.sub("Del plan a tu bolsillo"), q.lista("pp-pasos"), q.sub("IRPF según cómo lo cobres"), q.barras("pp-formas", 2), q.cabeza("pp-rentable", 1), q.barras("pp-barras"), q.tabla("pp-tabla"), q.nota("pp-nota")], "plan-pensiones"],
  precios: ["Tu inflación", (q) => [q.cabeza("gastos"), q.barras("mas", 2)]],
  compara: ["Compárate", (q) => [q.cabeza("compara"), q.tabla("tabla-compara"), q.nota("compara-nota")]],
  municipio: ["Tu municipio", (q) => [visible(document.getElementById("tabla-lugar")?.firstElementChild) && q.cabeza("lugar"), q.tabla("tabla-lugar")]],
  alquiler: ["Alquiler", (q) => [q.cabeza("tope")]],
  proximo: [`Tu ${DESPUES}`, (q) => [q.cabeza("proximo"), q.tabla("y-tabla"), visible(document.getElementById("y-queda-caja")) && q.sub("Lo que te queda de cada cosa"), q.barras("y-queda"), q.cabeza("y-irpf", 1)], "proximo"],
  tipos: ["IRPF fijo o cambiante", (q) => [q.cabeza("ti"), q.svg("ti-grafica"), q.leyenda("ti"), q.tabla("ti-tabla")], "proximo"],
  declara: ["Tu declaración", (q) => [q.cabeza("de"), q.barras("de-pasos"), q.sub("La cuenta, paso a paso"), q.lista("de-cuenta"), q.nota("de-145-texto"), q.nota("de-junta-texto")], "proximo"],
  seguro: ["Tu seguro médico", (q) => [q.cabeza("se"), q.barras("se-barras"), q.lista("se-ganas")], "seguro"],
  extras: ["Pagas extra", (q) => [q.cabeza("extras"), q.barras("sistemas"), q.tabla("tabla-pagas"), q.cabeza("devengo", 1), q.barras("devengos"), q.cabeza("hora", 1), q.lista("extra-hora")], "extras"],
  despido: ["Despido y finiquito", (q) => [q.cabeza("despido"), q.svg("crece"), q.leyenda("crece"), q.sub("El cálculo, paso a paso"), q.lista("calculo"), q.nota("calculo-nota"), q.cabeza("cobro", 1), q.lista("finiquito"), q.sub("Según el motivo"), q.barras("motivos")], "despido"],
  necesitas: ["Cuánto necesitas para comprar", (q) => [q.cabeza("ca"), q.lista("ca-partes"), q.sub("Lo que cuesta la casa"), q.lista("ca-total"), q.sub("Según lo que te preste el banco"), q.tabla("ca-tabla"), q.cabeza("ca-tope", 1), q.lista("ca-tope")], "necesitas"],
  hipoteca: ["Hipoteca", (q) => [q.cabeza("hipoteca"), q.datos("hipoteca-datos"), q.svg("hi-grafica"), q.nota("revision")], "hipoteca"],
  ofertasHipoteca: ["Hipoteca fija o variable", (q) => [q.cabeza("oh"), q.nota("oh-corte"), q.tabla("oh-tabla"), q.svg("oh-grafica"), q.leyenda("oh"), q.tabla("oh-casos"), q.nota("oh-nota")], "fija-variable"],
  prestamo: ["Préstamo personal", (q) => [q.cabeza("pr"), q.lista("pr-partes"), q.svg("pr-grafica"), q.sub("Más o menos meses"), q.tabla("pr-plazos"), q.nota("pr-nota")], "prestamo"],
  comprar: ["Comprar o alquilar", (q) => [q.cabeza("comprar"), q.svg("co-grafica"), q.leyenda("co"), q.sub("Si compras"), q.lista("co-compra"), q.sub("Si alquilas"), q.lista("co-alquila"), q.nota("co-nota")], "comprar"],
  compra: ["Gastos de compra", (q) => [q.cabeza("compra"), q.lista("gc-partes"), q.sub("Los impuestos en cada comunidad"), q.barras("gc-ranking", 2), q.nota("gc-nota")], "gastos-compra"],
  adelantar: ["Adelantar hipoteca", (q) => [q.cabeza("adelantar"), q.tabla("ad-tabla"), q.svg("ad-grafica"), q.leyenda("ad"), q.nota("ad-nota")], "adelantar"],
  ofertas: ["Comparar trabajos", (q) => [q.cabeza("ofertas"), q.tabla("of-tabla"), q.nota("of-igual")], "ofertas"],
};

function lector($) {
  const color = (el, p = "backgroundColor") => getComputedStyle(el)[p];
  const filas = (id, sel) => (visible($(id)) ? [...$(id).querySelectorAll(sel)] : []);
  const etiqueta = (el) => limpio([...el.childNodes].filter((x) => x.nodeType === 3).map((x) => x.data).join(" "));
  const leyenda = (ul) => (ul ? [...ul.children].map((li) => [color(li.querySelector("i")), etiqueta(li), limpio(li.querySelector("b")?.textContent)]) : []);

  function dibujo(svg) {
    const caja = svg.viewBox.baseVal;
    const formas = [];
    const recorre = (el) => {
      for (const x of el.children) {
        const a = (k) => x.getAttribute(k);
        const v = (k) => +a(k) || 0;
        if (x.tagName === "g") recorre(x);
        const relleno = a("fill")?.startsWith("url") ? "#ffd2ab" : a("fill");
        const f = { t: x.tagName, relleno: relleno === "none" ? null : relleno, borde: a("stroke"), grosor: +(a("stroke-width") ?? 1), puntos: a("stroke-dasharray")?.split(/[ ,]+/).map(Number), redondo: a("stroke-linecap") === "round", opacidad: +(a("opacity") ?? 1) };
        if (x.tagName === "rect") formas.push({ ...f, x: v("x"), y: v("y"), w: v("width"), h: v("height"), r: v("rx") });
        else if (x.tagName === "circle") formas.push({ ...f, x: v("cx"), y: v("cy"), r: v("r") });
        else if (x.tagName === "path") formas.push({ ...f, d: a("d") });
        else if (x.tagName === "text" && x.textContent) formas.push({ t: "text", x: v("x"), y: v("y"), lado: a("text-anchor") ?? "start", tam: parseFloat(getComputedStyle(x).fontSize), fuerte: +getComputedStyle(x).fontWeight > 550, c: color(x, "fill"), texto: x.textContent });
      }
    };
    recorre(svg);
    return { tipo: "svg", w: caja.width, h: caja.height, oscuro: !!svg.closest(".oscura"), formas };
  }

  return {
    cabeza: (id, menor) => visible($(`${id}-titulo`)) && limpio($(`${id}-titulo`).textContent) && { tipo: menor ? "sub" : "titulo", t: limpio($(`${id}-titulo`).textContent), x: visible($(`${id}-texto`)) ? limpio($(`${id}-texto`).textContent).replace(/ ?Toca [^.]*\./g, "") : "" },
    sub: (t) => ({ tipo: "sub", t, x: "" }),
    nota: (id) => visible($(id)) && limpio($(id).textContent) && { tipo: "nota", t: limpio($(id).textContent) },
    svg: (id) => visible($(id)) && $(id).childElementCount > 0 && dibujo($(id)),
    leyenda: (id) => {
      const ul = $(`${id}-leyenda`) ?? $(id)?.parentElement.querySelector(".leyenda");
      return visible(ul) && { tipo: "leyenda", l: leyenda(ul) };
    },
    barra: (id) => visible($(id)) && { tipo: "barra", l: [...$(id).children].map((i) => [parseFloat(i.style.flexGrow) || 0, color(i), color(i, "color"), limpio(i.textContent)]), ley: leyenda($(`${id}-leyenda`)) },
    tabla: (id) => {
      const l = filas(id, "tr").map((r) => ({ tuya: r.classList.contains("tuya"), c: [...r.children].map((c) => [...c.childNodes].map((x) => limpio(x.textContent)).join(". ")) }));
      return l.length && { tipo: "tabla", l };
    },
    lista: (id) => {
      const l = filas(id, "li").map((li) => ({ t: etiqueta(li.querySelector("span") ?? li), x: limpio(li.querySelector("small")?.textContent), v: limpio(li.querySelector("b")?.textContent), suma: li.classList.contains("suma") }));
      return l.length && { tipo: "lista", l };
    },
    barras: (id, columnas = 1) => {
      const l = filas(id, ".mas").map((m) => ({ t: etiqueta(m.firstElementChild), x: limpio(m.querySelector("small")?.textContent), v: limpio(m.querySelector("b").textContent), p: parseFloat(m.querySelector("i").style.width) || 0, tuya: m.classList.contains("tuya") }));
      return l.length && { tipo: "barras", l, columnas };
    },
    reglas: () => {
      const l = filas("reglas", ".regla").map((m) => ({ t: limpio(m.firstElementChild.textContent), x: limpio(m.querySelector("small").textContent), v: limpio(m.querySelector("b").textContent), p: Math.min(100, parseFloat(m.querySelector("i").style.width) || 0) }));
      return l.length && { tipo: "barras", l, columnas: 1 };
    },
    gastos: () => ({ tipo: "lista", columnas: 2, l: filas("lista-gastos", ".gasto").filter((g) => visible(g) && g.querySelector("input").value).map((g) => ({ t: limpio(g.querySelector("select")?.selectedOptions[0].textContent ?? g.querySelector("label").textContent), v: `${g.querySelector("input").value || 0} €` })) }),
    fichas: (id) => ({ tipo: "lista", l: filas(id, ".precio").map((c) => ({ t: limpio(c.querySelector("h3").textContent), x: limpio(c.querySelector("p").textContent), v: limpio(c.querySelector("b").textContent) })) }),
    datos: (id) => ({ tipo: "lista", l: filas(id, "div").map((d) => ({ t: limpio(d.querySelector("dt").textContent), v: limpio(d.querySelector("dd").textContent) })) }),
    recibo: () => ({
      tipo: "lista",
      l: filas("recibo", "h3,summary,.total").map((e) =>
        e.tagName === "H3" ? { t: limpio(e.textContent), grupo: true } : { t: etiqueta(e.querySelector("span")), x: limpio(e.querySelector("small")?.textContent), v: limpio(e.querySelector("b").textContent), suma: e.classList.contains("total") },
      ),
    }),
  };
}

function maquetar(pdf, pie) {
  let y = M;
  const nueva = () => {
    pdf.pagina();
    y = M + 6;
  };
  const cabe = (h) => {
    if (y + h > ALTO - 54) nueva();
  };
  const parrafo = (t, { tam = 10.5, c = TINTA, fuerte = false, x = M, max = UTIL, alto = tam * 1.42 } = {}) => {
    for (const l of pdf.partir(t, max, tam, fuerte)) {
      cabe(alto);
      pdf.texto(l, x, y + tam, { tam, c, fuerte });
      y += alto;
    }
  };

  const pinta = {
    titulo({ t, x }) {
      y += 4;
      parrafo(t, { tam: 21, fuerte: true, alto: 25 });
      y += 3;
      if (x) parrafo(x, { c: GRIS });
      y += 8;
    },
    sub({ t, x }) {
      cabe(74);
      y += 12;
      parrafo(t, { tam: 13.5, fuerte: true, alto: 17 });
      if (x) parrafo(x, { c: GRIS });
      y += 4;
    },
    nota({ t }) {
      parrafo(t, { tam: 9, c: GRIS });
      y += 4;
    },
    svg({ w, h, formas, oscuro }) {
      const k = Math.min(UTIL / w, 1);
      const alto = h * k;
      const borde = oscuro ? 10 : 0;
      cabe(alto + borde * 2 + 10);
      const s = (UTIL - borde * 2) / w;
      const f = Math.min(k, s);
      const ox = M + borde;
      const oy = y + borde;
      if (oscuro) pdf.caja(M, y, UTIL, h * f + borde * 2, PETROLEO, 8);
      const X = (v) => ox + v * f;
      const Y = (v) => oy + v * f;
      for (const q of formas) {
        const o = { relleno: q.relleno, borde: q.borde, grosor: q.grosor * f, puntos: q.puntos?.map((v) => v * f), redondo: q.redondo, opacidad: q.opacidad };
        if (q.t === "rect") pdf.caja(X(q.x), Y(q.y), q.w * f, q.h * f, q.relleno, q.r * f, o);
        else if (q.t === "circle") pdf.caja(X(q.x - q.r), Y(q.y - q.r), q.r * 2 * f, q.r * 2 * f, q.relleno, q.r * f, o);
        else if (q.t === "text") pdf.texto(q.texto, X(q.x), Y(q.y), { tam: q.tam * f, fuerte: q.fuerte, c: q.c, lado: q.lado });
        else {
          const ordenes = [];
          let px = 0;
          let py = 0;
          for (const [, letra, resto] of q.d.matchAll(/([MLHVCz])([^MLHVCz]*)/g)) {
            const v = (resto.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
            if (letra === "z") ordenes.push(["h"]);
            else if (letra === "H" || letra === "V") {
              [px, py] = letra === "H" ? [v[0], py] : [px, v[0]];
              ordenes.push(["l", X(px), Y(py)]);
            } else {
              const paso = letra === "C" ? 6 : 2;
              for (let i = 0; i < v.length; i += paso) {
                const t = v.slice(i, i + paso);
                [px, py] = t.slice(-2);
                ordenes.push([letra === "C" ? "c" : letra === "M" && !i ? "m" : "l", ...t.map((z, j) => (j % 2 ? Y(z) : X(z)))]);
              }
            }
          }
          pdf.trazo(ordenes, o);
        }
      }
      y += h * f + borde * 2 + 8;
    },
    leyenda({ l }) {
      const columnas = l.some((x) => x[2]) ? 3 : 0;
      let x = M;
      if (!columnas) {
        cabe(16);
        for (const [c, t] of l) {
          pdf.caja(x, y + 2, 8, 8, c, 2);
          pdf.texto(t, x + 12, y + 9.5, { tam: 9 });
          x += pdf.ancho(t, 9) + 28;
        }
        y += 18;
        return;
      }
      const w = (UTIL - 28) / columnas;
      for (let i = 0; i < l.length; i += columnas) {
        cabe(17);
        l.slice(i, i + columnas).forEach(([c, t, v], j) => {
          const a = M + j * (w + 14);
          pdf.caja(a, y + 3, 8, 8, c, 2);
          pdf.texto(pdf.partir(t, w - 18 - pdf.ancho(v, 9, true), 9)[0], a + 12, y + 10.5, { tam: 9 });
          pdf.texto(v, a + w, y + 10.5, { tam: 9, fuerte: true, lado: "end" });
        });
        y += 16;
      }
      y += 4;
    },
    barra({ l, ley }) {
      cabe(52);
      const suma = l.reduce((s, x) => s + x[0], 0) || 1;
      let x = M;
      for (const [v, c, tinta, t] of l) {
        const w = (v / suma) * UTIL;
        pdf.caja(x, y, w - 1, 28, c);
        if (t && pdf.ancho(t, 9.5, true) < w - 4) pdf.texto(t, x + w / 2, y + 17.5, { tam: 9.5, fuerte: true, c: tinta, lado: "middle" });
        x += w;
      }
      y += 36;
      if (ley.length) pinta.leyenda({ l: ley });
    },
    tabla({ l }) {
      const n = l[0].c.length;
      const tam = 9.5;
      const w = Array.from({ length: n }, (_, i) => (i ? Math.max(...l.map((r) => pdf.ancho(r.c[i] ?? "", tam, true))) + 16 : 0));
      const libre = UTIL - w.reduce((a, b) => a + b, 0);
      l.forEach((r, k) => {
        const t = pdf.partir(r.c[0], libre - 10, tam, !k || r.tuya);
        const h = t.length * 12 + 7;
        cabe(h + (k ? 0 : 40));
        if (r.tuya) pdf.caja(M, y, UTIL, h, "#ffe8d6");
        t.forEach((q, j) => pdf.texto(q, M + 4, y + 13 + j * 12, { tam, fuerte: !k || r.tuya }));
        let x = M + libre;
        for (let i = 1; i < n; i++) {
          x += w[i];
          pdf.texto(r.c[i] ?? "", x - 4, y + 13, { tam, fuerte: !k || r.tuya, lado: "end" });
        }
        y += h;
        pdf.raya(M, y, M + UTIL, y, k ? LINEA : GRIS);
      });
      y += 8;
    },
    lista({ l, columnas = 1 }) {
      if (l.length <= 8) cabe((l.length / columnas) * 27);
      const w = (UTIL - (columnas - 1) * 26) / columnas;
      for (let i = 0; i < l.length; i += columnas) {
        const fila = l.slice(i, i + columnas).map((r) => {
          const max = w - pdf.ancho(r.v ?? "", 10, true) - 14;
          return { ...r, a: pdf.partir(r.t, max, 10, r.suma || r.grupo), b: r.x ? pdf.partir(r.x, max, 8.5) : [] };
        });
        const h = Math.max(...fila.map((r) => r.a.length * 12.5 + r.b.length * 11 + (r.grupo ? 14 : 7)));
        cabe(h + (fila[0].grupo ? 30 : 0));
        fila.forEach((r, j) => {
          const x = M + j * (w + 26);
          let z = y + (r.grupo ? 19 : 12);
          if (r.suma) pdf.caja(x, y, w, h, "#ffe8d6");
          const s = r.suma ? 4 : 0;
          for (const t of r.a) {
            pdf.texto(t, x + s, z, { tam: r.grupo ? 11 : 10, fuerte: r.suma || r.grupo });
            z += 12.5;
          }
          for (const t of r.b) {
            pdf.texto(t, x + s, z - 1, { tam: 8.5, c: GRIS });
            z += 11;
          }
          if (r.v) pdf.texto(r.v, x + w - s, y + 12, { tam: 10, fuerte: true, lado: "end" });
          pdf.raya(x, y + h, x + w, y + h, r.grupo ? GRIS : LINEA);
        });
        y += h;
      }
      y += 8;
    },
    barras({ l, columnas }) {
      if (l.length <= 8) cabe((l.length / columnas) * 32);
      const w = (UTIL - (columnas - 1) * 26) / columnas;
      for (let i = 0; i < l.length; i += columnas) {
        const fila = l.slice(i, i + columnas).map((r) => {
          const max = w - pdf.ancho(r.v, 10, true) - 12;
          return { ...r, a: pdf.partir(r.t, max, 10, r.tuya), b: r.x ? pdf.partir(r.x, max, 8.5) : [] };
        });
        const h = Math.max(...fila.map((r) => r.a.length * 12.5 + r.b.length * 11)) + 14;
        cabe(h);
        fila.forEach((r, j) => {
          const x = M + j * (w + 26);
          let z = y + 11;
          for (const t of r.a) {
            pdf.texto(t, x, z, { tam: 10, fuerte: r.tuya });
            z += 12.5;
          }
          for (const t of r.b) {
            pdf.texto(t, x, z - 1, { tam: 8.5, c: GRIS });
            z += 11;
          }
          pdf.texto(r.v, x + w, y + 11, { tam: 10, fuerte: true, lado: "end" });
          pdf.caja(x, y + h - 9, w, 4, "#e1e9e7", 2);
          pdf.caja(x, y + h - 9, (Math.min(100, r.p) / 100) * w, 4, r.tuya ? PETROLEO : NARANJA, 2);
        });
        y += h;
      }
      y += 8;
    },
  };

  const largo = (b) => (b?.tipo === "svg" ? (b.h * UTIL) / b.w + 28 : b?.l && b.l.length <= 8 ? Math.ceil(b.l.length / (b.columnas ?? 1)) * (b.tipo === "barras" ? 36 : 28) : 60);
  const bloques = (l) =>
    l.filter(Boolean).forEach((b, i, todos) => {
      if (b.tipo === "sub") cabe(40 + pdf.partir(b.x, UTIL, 10.5).length * 15 + largo(todos[i + 1]));
      pinta[b.tipo](b);
    });

  return {
    nueva,
    bloques,
    capitulo(nombre, l) {
      const b = l.filter(Boolean);
      if (!b.length) return;
      if (y > ALTO - 300) nueva();
      else y += 22;
      pdf.caja(M, y, UTIL, 20, PETROLEO, 4);
      pdf.texto(nombre, M + 9, y + 13.8, { tam: 10.5, fuerte: true, c: "#ffffff" });
      y += 30;
      bloques(b);
    },
    bajar: (v) => (y = v),
    pies() {
      const n = pdf.cuantas();
      for (let i = 0; i < n; i++) {
        pdf.ir(i);
        pdf.raya(M, ALTO - 38, M + UTIL, ALTO - 38, LINEA);
        pdf.texto(pie, M, ALTO - 24, { tam: 8, c: GRIS });
        pdf.texto(`${i + 1} de ${n}`, M + UTIL, ALTO - 24, { tam: 8, c: GRIS, lado: "end" });
      }
    },
  };
}

export async function hacerInforme({ $, medir, completo, elegidos }) {
  const datos = medir(() => {
    const q = lector($);
    const frase = (id) => visible($(`${id}-titulo`)) && limpio($(`${id}-titulo`).textContent);
    return {
      perfil: limpio($("situacion-texto").textContent),
      paga: limpio($("paga-aviso").textContent),
      claves: [...$("desglose").children].map((d) => [limpio(d.firstElementChild.textContent), limpio(d.lastElementChild.textContent)]),
      flujo: q.svg("flujo"),
      leyenda: q.leyenda("flujo") && { tipo: "leyenda", l: q.leyenda("reparto")?.l ?? [] },
      reparto: visible($("reparto-texto")) ? limpio($("reparto-texto").textContent) : "",
      importante: [["Ahorro", "ahorro"], ["Tu sueldo y los demás", "compara"], ["IRPF", "irpf"], ["Declaración", "renta"], ["Impuestos", "estado"], ["Tu año", "calendario"], ["Precios", "gastos"], ["Alquiler", "tope"]].map(([t, id]) => [t, frase(id)]).filter((x) => x[1]),
      aviso: visible($("foral")) && q.nota("foral"),
      capitulos: completo ? elegidos.filter((k) => CAPITULOS[k]).map((k) => [CAPITULOS[k][0], CAPITULOS[k][1](q)]).filter(([, l]) => l.some((x) => x && x.tipo !== "sub" && (!x.l || x.l.length))) : [],
      fuentes: [...$("lista-fuentes").children].map((li) => ({ t: limpio(li.firstElementChild.textContent), v: limpio(li.lastElementChild.textContent).replace(/^Dato: /, "") })).filter((f) => !f.v.startsWith("Sin datos")),
    };
  });

  const pdf = await crearPdf();
  const hoy = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const hoja = maquetar(pdf, `Bolsillo España, ${hoy}. Cálculo orientativo, sin valor oficial. bolsillo-espana.wencescarlos.workers.dev`);
  hoja.nueva();
  const claro = "#c3d3d6";
  pdf.caja(0, 0, ANCHO, 236, PETROLEO);
  pdf.texto("Bolsillo España", M, 42, { tam: 13, fuerte: true, c: NARANJA });
  pdf.texto(hoy, M + UTIL, 42, { tam: 9.5, c: claro, lado: "end" });
  pdf.texto(completo ? "Informe completo de tu bolsillo" : "Resumen de tu bolsillo", M, 72, { tam: 22, fuerte: true, c: "#ffffff" });
  pdf.texto(`${datos.perfil}.`, M, 90, { tam: 10, c: claro });
  const [cifra, resto] = datos.paga.split(/(?<=€) (.*)/);
  pdf.texto(cifra, M, 136, { tam: 38, fuerte: true, c: NARANJA });
  pdf.partir(resto ?? "", UTIL - pdf.ancho(cifra, 38, true) - 16, 10.5).forEach((t, i) => pdf.texto(t, M + pdf.ancho(cifra, 38, true) + 14, 122 + i * 14, { tam: 10.5, c: "#ffffff" }));
  datos.claves.forEach(([t, v], i) => {
    const x = M + (i % 3) * (UTIL / 3);
    const y = 164 + Math.floor(i / 3) * 34;
    pdf.texto(t, x, y, { tam: 8.8, c: claro });
    pdf.texto(v, x, y + 16, { tam: 14, fuerte: true, c: "#ffffff" });
  });
  hoja.bajar(244);
  hoja.bloques([datos.flujo && { tipo: "sub", t: "A dónde va cada euro", x: datos.reparto }, datos.flujo, datos.leyenda, { tipo: "sub", t: "Lo más importante", x: "" }, { tipo: "tabla", l: [["Apartado", "En tu caso"], ...datos.importante].map((c) => ({ c })) }, datos.aviso]);
  for (const [t, l] of datos.capitulos) hoja.capitulo(t, l);
  if (completo) hoja.capitulo("Fuentes y límites", [{ tipo: "lista", l: datos.fuentes }, { tipo: "nota", t: "Este informe se ha creado en tu dispositivo con los datos que has escrito y no se ha enviado a ningún sitio. Los cálculos son una estimación sin valor oficial y pueden contener errores: tu convenio, tu contrato y tus deducciones pueden cambiarlos. No es asesoramiento legal, laboral, fiscal ni financiero, y no sustituye a la nómina, a la declaración ni al consejo de un profesional. Hasta donde permita la ley, el autor no responde de las decisiones tomadas con este documento. El aviso legal completo está en la página web." }]);
  hoja.pies();
  return { archivo: pdf.terminar(`${completo ? "Informe" : "Resumen"} de Bolsillo España, ${hoy}`, `${completo ? "informe" : "resumen"}-bolsillo-espana.pdf`), paginas: pdf.cuantas() };
}

function sePuedeCompartir(f) {
  try {
    return !!navigator.canShare?.({ files: [f] });
  } catch {
    return false;
  }
}

export function crearInforme({ $, medir }) {
  const lista = $("informe-partes");
  lista.innerHTML = Object.entries(CAPITULOS).map(([k, [t, , ejemplo]]) => `<label><input type="checkbox" value="${k}"${ejemplo ? "" : " checked"}>${t}</label>`).join("");
  for (const [k, [, , id]] of Object.entries(CAPITULOS))
    if (id) $(id).addEventListener("input", () => (lista.querySelector(`[value="${k}"]`).checked = true));
  let direccion = null;
  let fichero = null;
  const olvida = () => {
    $("informe-listo").hidden = true;
    $("informe-estado").textContent = "";
  };
  const esCompleto = () => document.querySelector('input[name="informe"]:checked').value === "completo";
  document.addEventListener("input", (e) => {
    if (e.target.name === "informe") $("informe-elige").hidden = !esCompleto();
    olvida();
  });
  $("informe-crear").addEventListener("click", async () => {
    olvida();
    const boton = $("informe-crear");
    boton.disabled = true;
    $("informe-estado").textContent = "Creando el PDF…";
    try {
      const completo = esCompleto();
      const { archivo, paginas } = await hacerInforme({ $, medir, completo, elegidos: [...lista.querySelectorAll(":checked")].map((x) => x.value) });
      if (direccion) URL.revokeObjectURL(direccion);
      fichero = archivo;
      direccion = URL.createObjectURL(fichero);
      $("informe-guardar").href = direccion;
      $("informe-guardar").download = fichero.name;
      $("informe-compartir").hidden = !sePuedeCompartir(fichero);
      $("informe-listo").hidden = false;
      $("informe-estado").textContent = `Tu informe está listo: ${paginas === 1 ? "1 página" : `${paginas} páginas`}.`;
    } catch (e) {
      $("informe-estado").textContent = `No se ha podido crear el PDF. Recarga la página y prueba otra vez. Detalle del fallo: ${e?.name ?? "error"}, ${e?.message ?? e}`;
    }
    boton.disabled = false;
  });
  $("informe-compartir").addEventListener("click", () => navigator.share({ files: [fichero] }).catch(() => {}));
}
