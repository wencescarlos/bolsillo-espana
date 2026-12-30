import { DESPUES } from "./anios.js";
import { pon } from "./animar.js";

const icono = (d) => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const TEMAS = {
  "tema-sueldo": ["Sueldo", "Nómina, IRPF y pagas extra", "M4 9h24v15H4zM16 13a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7M8 13v0M24 20v0", { nomina: "Nómina", extras: "Pagas extra", irpf: "IRPF", estado: "Impuestos", proximo: `Tu ${DESPUES}`, "tipo-irpf": "IRPF fijo", declaracion: "Declaración", seguro: "Seguro médico", aumento: "Si te lo suben", compara: "Compárate" }],
  "tema-trabajo": ["Trabajo", "Ofertas, despido y prestaciones", "M4 11h24v15H4zM12 11V6h8v5M4 18h24M16 16v4", { ofertas: "Compara trabajos", despido: "Despido", derechos: "Lo que te cubre" }],
  "tema-gastos": ["Gastos y ahorro", "A dónde va tu dinero", "M6 17c0-5 4.5-8 10-8s10 3 10 8c0 3-1.5 5-4 6.5V27h-4v-2h-4v2h-4v-3.5C7.5 22 6 20 6 17zM13 13.5q3-1.2 6 0M26 16h3", { reparto: "Cada euro", ahorro: "Ahorro", gastos: "Tu inflación" }],
  "tema-vivienda": ["Vivienda", "Alquiler, hipoteca y compra", "M4 15L16 5l12 10M7 13v14h18V13M13 27v-8h6v8", { "subida-alquiler": "Alquiler", hipoteca: "Hipoteca", "gastos-compra": "Gastos de compra", comprar: "Comprar o alquilar", adelantar: "Adelantar hipoteca" }],
  "tema-futuro": ["Futuro", "Pensión y simulador", "M4 25l8-8 5 4 11-13M20 8h8v8", { simulador: "Año a año", pension: "Pensión", "plan-pensiones": "Plan de pensiones" }],
  "tema-precios": ["Precios", "Luz, gasolina y compra", "M17 4L7 18h8l-1 10 11-15h-8z", { energia: "Luz y gasolina", precios: "Precios", poder: "Antes y ahora" }],
  "tema-espana": ["España", "Mapa, municipios y datos", "M16 28s9-8.5 9-15.5a9 9 0 0 0-18 0C7 19.5 16 28 16 28zM16 9.5a3 3 0 1 0 0 6a3 3 0 0 0 0-6", { territorio: "Mapa", municipio: "Tu municipio", vida: "Cómo se vive", poblacion: "Población", pais: "En cifras" }],
};
const SUELTAS = { panel: "Tu panel", temas: "Ver todo", "mis-datos": "Mis datos", informe: "Informe PDF", fuentes: "Fuentes", "aviso-legal": "Aviso legal" };
const TITULO = document.title;

const temaDe = (id) => Object.keys(TEMAS).find((t) => id in TEMAS[t][3]);
const enlace = (id, texto, aqui) => `<a href="#${id}"${aqui ? ' aria-current="page"' : ""}>${texto}</a>`;

export function crearVistas({ $, alCambiar }) {
  const raiz = document.documentElement;
  const alturas = new Map();
  let vista = null;
  let dentro = null;
  let pulsado = false;

  const DESTACADOS = [["panel", "Tu panel", "Tu nómina, la economía y qué te conviene, en un vistazo", "M5 26V15M12.5 26V6M20 26V12M27 26V9"], ["temas", "Ver todo", "Sueldo, trabajo, vivienda, precios y mucho más", "M5 5h9v9H5zM18 5h9v9h-9zM5 18h9v9H5zM18 18h9v9h-9z"]];
  $("seguir").innerHTML = DESTACADOS.map(([id, t, x, d], i) => `<li class="${i ? "destaca clara" : "destaca"}"><a href="#${id}">${icono(d)}<span><b>${t}</b><small>${x}</small></span></a></li>`).join("");
  $("temas-lista").innerHTML =
    Object.entries(TEMAS).map(([id, [t, x, d]]) => `<li id="${id}"><a href="#${id}">${icono(d)}<span><b>${t}</b><small>${x}</small></span></a></li>`).join("") +
    `<li><a href="#informe">${icono("M8 4h11l6 6v18H8zM19 4v6h6M12 17h9M12 22h6")}<span><b>Informe PDF</b><small>Tus resultados para guardar</small></span></a></li>`;

  function busca() {
    const id = location.hash.slice(1);
    if (id in TEMAS) return ["tema", id];
    if (id.startsWith("paso-")) return ["mis-datos", null];
    const el = id ? document.getElementById(id) : null;
    const seccion = el?.closest("main>section");
    if (!seccion || seccion.id === "inicio" || seccion.id === "tema") return ["inicio", null];
    return [seccion.id, el === seccion ? null : el];
  }

  function pintarTema() {
    if (vista !== "tema") return;
    const [t, x, , partes] = TEMAS[dentro];
    $("tema-titulo").textContent = t;
    $("tema-texto").textContent = x;
    pon(
      $("tema-lista"),
      Object.entries(partes)
        .filter(([id]) => !$(id).hidden)
        .map(([id, nombre]) => `<li><a href="#${id}"><span><b>${nombre}</b><small>${$(id).querySelector("h2").textContent}</small></span></a></li>`)
        .join(""),
    );
  }

  function pintarMenu() {
    const donde = ["inicio", "panel", "temas", "mis-datos"].includes(vista) ? vista : vista === "tema" || temaDe(vista) ? "temas" : null;
    for (const a of $("fija").querySelectorAll("a")) a.toggleAttribute("aria-current", a.hash === `#${donde}`);
  }

  function pintarBarra() {
    pintarMenu();
    const tema = vista === "tema" ? null : temaDe(vista);
    const lista = tema ? Object.entries(TEMAS[tema][3]).filter(([id]) => !$(id).hidden) : vista in SUELTAS ? [] : Object.entries(TEMAS).map(([id, [t]]) => [id, t]);
    const actual = vista === "tema" ? dentro : vista;
    pon($("atras"), tema ? enlace(tema, TEMAS[tema][0]) : enlace("temas", "Ver todo"));
    pon($("hermanas"), lista.map(([id, t]) => enlace(id, t, id === actual)).join(""));
    const i = lista.findIndex(([id]) => id === actual);
    const sigue = tema && lista[i + 1];
    pon($("sigue"), (sigue ? enlace(sigue[0], `<small>Siguiente</small>${sigue[1]}`) : "") + enlace("temas", "<small>Volver a</small>Ver todo"));
    const a = $("hermanas").querySelector("[aria-current]");
    if (a) $("hermanas").scrollLeft = a.offsetLeft - $("hermanas").offsetLeft;
  }

  function cambiar(inicial) {
    const [nueva, detalle] = busca();
    if (vista) alturas.set(`${vista} ${vista === "tema" ? dentro : ""}`, altura);
    vista = nueva;
    dentro = nueva === "tema" ? detalle : null;
    raiz.dataset.vista = vista;
    for (const s of document.querySelectorAll("main>section")) s.classList.toggle("vista", s.id === vista);
    pintarTema();
    pintarBarra();
    const titulo = vista === "inicio" ? null : vista === "tema" ? TEMAS[dentro][0] : (TEMAS[temaDe(vista)]?.[3][vista] ?? SUELTAS[vista]);
    document.title = titulo ? `${titulo} · Bolsillo España` : TITULO;
    alCambiar();
    if (vista !== "tema" && detalle) detalle.closest("details")?.setAttribute("open", "");
    if (vista !== "tema" && detalle) detalle.scrollIntoView({ behavior: "instant" });
    else if (!inicial || vista !== "inicio") scrollTo({ top: pulsado ? 0 : (alturas.get(`${vista} ${dentro ?? ""}`) ?? 0), behavior: "instant" });
    if (!inicial && pulsado) {
      const h = vista === "inicio" ? $("portada") : [...$(vista).querySelectorAll("h2")].find((x) => x.getClientRects().length);
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
    altura = scrollY;
    pulsado = false;
  }

  let altura = 0;
  addEventListener("scroll", () => (altura = scrollY), { passive: true });
  history.scrollRestoration = "manual";
  function abre(hash) {
    pulsado = true;
    if (hash === location.hash) return cambiar();
    const antes = location.href;
    history.pushState(null, "", hash);
    dispatchEvent(new HashChangeEvent("hashchange", { oldURL: antes, newURL: location.href }));
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    abre(a.hash);
  });
  addEventListener("hashchange", () => cambiar());
  return {
    empezar: () => cambiar(true),
    ir: (id) => abre(`#${id}`),
    pintar: () => {
      pintarTema();
      pintarBarra();
    },
    revisar: () => {
      if ($(vista).hidden) location.replace(`#${temaDe(vista) ?? "inicio"}`);
    },
  };
}
