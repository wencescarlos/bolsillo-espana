import { nomina } from "./fiscal.js";
import { duda } from "./cifras.js";
import { pon } from "./animar.js";

const PASOS = ["sueldo", "lugar", "familia", "trabajo", "casa", "ahorro", "recordar"];
const NOMBRES = { sueldo: "Tu sueldo", lugar: "Dónde vives", familia: "Tu familia", trabajo: "Tu empresa", casa: "Tu casa", ahorro: "Tus ahorros" };
const CASAS = { alquiler: "Alquiler", hipoteca: "Hipoteca", pagada: "Casa pagada", familia: "Sin pagar casa" };

export function brutoDesdeNeto(neto, perfil) {
  let a = 0;
  let b = neto * 2.5 + 1000;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (nomina(m, perfil).neto < neto) a = m;
    else b = m;
  }
  return Math.round(b);
}

const enLista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l.at(-1)}` : l[0]);

export function crearDatos({ $, numero, sueldo, perfil, comunidades, formato, ir, guardar, improcedente }) {
  const { eur, n0, n2 } = formato;
  const caja = $("preguntas");
  const hechos = new Set();
  let guiado = false;
  let vuelve = null;
  let paso = null;
  let tecleado = false;
  const marcado = (n) => caja.querySelector(`input[name="${n}"]:checked`)?.value;
  const avisa = (el) => el.dispatchEvent(new Event("input", { bubbles: true }));

  for (const c of caja.querySelectorAll("[data-botones]")) {
    const id = c.dataset.botones;
    c.innerHTML = c.dataset.valores
      .split("|")
      .map((x) => x.split("="))
      .map(([v, t]) => `<label><input type="radio" name="b-${id}" value="${v}"><span>${t ?? v}</span></label>`)
      .join("");
    c.addEventListener("input", (e) => {
      e.stopPropagation();
      $(id).value = e.target.value;
      if (["pareja", "conyuge", "custodia", "hijos"].includes(id)) familia(id);
      avisa($(id));
    });
  }
  function familia(cambiado) {
    const pareja = $("pareja").value;
    if (!pareja) return;
    const solo = pareja === "solo" && +$("hijos").value > 0;
    $("situacion").value = pareja === "casado" && $("conyuge").value === "menos" ? "2" : solo && $("custodia").value === "mia" ? "1" : "3";
    if (solo) $("compartidos").value = $("custodia").value === "mia" ? "no" : "si";
    else if (cambiado === "pareja") $("compartidos").value = "si";
  }
  function heredar() {
    if ($("pareja").value) return;
    const s = $("situacion").value;
    if (s === "2") [$("pareja").value, $("conyuge").value] = ["casado", "menos"];
    if (s === "1") [$("pareja").value, $("custodia").value] = ["solo", "mia"];
  }
  const espejos = [...caja.querySelectorAll("[data-espejo]")];
  for (const x of espejos) {
    const real = $(x.dataset.espejo);
    if (x.tagName === "SELECT") x.innerHTML = (x.dataset.vacio == null ? "" : `<option value="">${x.dataset.vacio}</option>`) + real.innerHTML.replace(/ selected=""/g, "").replace(/<option value=""><\/option>/, "");
    x.addEventListener("input", (e) => {
      e.stopPropagation();
      if (!x.value.trim() || (x.id === "m-edad" && !edadBuena())) return;
      real.value = x.value;
      avisa(real);
    });
  }

  const edadBuena = () => +$("m-edad").value >= 16 && +$("m-edad").value <= 99;

  const modo = () => document.querySelector('input[name="modo"]:checked').value;
  const marca = (n, v) => (caja.querySelector(`input[name="${n}"][value="${v}"]`).checked = true);

  const cada = () => (perfil().pagas > 12 ? numero($("cada-extra").value) : 0);

  function aplicar() {
    const v = numero($("m-cantidad").value);
    if (!tecleado || v <= 0) return;
    const neto = marcado("m-tipo") === "neto";
    const mes = marcado("m-cada") === "mes";
    const p = { ...perfil(), proporcion: 1 };
    const directo = neto && mes;
    document.querySelector(`input[name="modo"][value="${directo ? "neto" : "bruto"}"]`).checked = true;
    const total = directo ? v : neto ? brutoDesdeNeto(v, p) : mes ? (cada() ? v * 12 + cada() * 2 : v * p.pagas) : v;
    if (neto && !mes && p.flexible && !$("flexible-base").value) $("flexible-base").value = "si";
    const fuera = neto && !mes && $("flexible-base").value === "no" ? p.flexible : 0;
    $("cantidad").value = n2.format(Math.max(0, total - fuera)).replace(/,00$/, "");
    avisa($("cantidad"));
  }
  $("m-cantidad").addEventListener("input", (e) => {
    e.stopPropagation();
    tecleado = true;
    aplicar();
    explicar();
  });
  for (const n of ["m-tipo", "m-cada", "pagas"])
    for (const x of caja.querySelectorAll(`input[name="${n}"]`))
      x.addEventListener("input", () => {
        if (tecleado) aplicar();
        else if (n !== "pagas" && $("m-cantidad").value) $("m-cantidad").value = enSuFormato();
        explicar();
      });

  const abreExtras = () => ($("m-aparte").open = true);
  const EXTRAS = ["mes-normal", "cada-extra", "especie", "plan-empresa", "flexible", "sindicato"];
  for (const id of [...EXTRAS, "flexible-base"]) $(id).addEventListener("input", aplicar);

  function enSuFormato() {
    const N = sueldo();
    if (marcado("m-tipo") === "neto") return marcado("m-cada") === "mes" ? (modo() === "neto" ? $("cantidad").value : n2.format(N.paga).replace(/,00$/, "")) : n0.format(N.neto);
    return marcado("m-cada") === "mes" ? n2.format(cada() ? Math.max(0, N.escrito - cada() * 2) / 12 : N.escrito / N.perfil.pagas).replace(/,00$/, "") : n2.format(N.escrito).replace(/,00$/, "");
  }

  function explicar() {
    const N = sueldo();
    const v = numero($("m-cantidad").value);
    const mes = marcado("m-cada") === "mes";
    $("m-duda").textContent = duda(v, mes);
    $("m-equivale").textContent = v > 0 ? `Son ${eur(N.escrito)} brutos al año${N.fuera ? ` y ${eur(N.fuera)} de retribución flexible` : ""}. Te llegan unos ${eur(N.paga)} ${N.perfil.unidas ? "en un mes normal" : "al mes"}${N.fija ? `, ${eur(N.fija)} en cada paga extra y ${eur(N.variables)} más al año en variables` : N.perfil.unidas ? ` y ${eur(N.extra)} más al año` : N.perfil.pagas > 12 ? " y dos pagas extra" : ""}.` : "";
  }

  function textos() {
    const N = sueldo();
    const p = N.perfil;
    const sit = $("situacion").value;
    const casa = $("casa").value;
    const personas = +$("personas").value;
    return {
      sueldo: `${eur(N.escrito)} brutos al año, en ${p.pagas} pagas${numero($("mes-normal").value) > 0 && p.unidas ? `. Un mes normal, ${eur(numero($("mes-normal").value))}` : ""}${cada() ? `. Cada extra, ${eur(cada())}` : ""}${[["En especie", p.especie], ["Al plan de tu empresa", p.plan], ["Retribución flexible", p.flexible], ["Sindicato", p.sindicato]].filter((x) => x[1]).map(([t, v]) => `. ${t}, ${eur(v)}`).join("")}`,
      lugar: `${comunidades[$("comunidad").value]}, ${p.edad} años`,
      familia: [p.hijos ? `${p.hijos} ${p.hijos === 1 ? "hijo" : "hijos"}` : "Sin hijos", { casado: sit === "2" ? "en matrimonio, tu cónyuge casi no tiene ingresos" : "en matrimonio", hecho: "pareja de hecho", solo: "sin pareja" }[$("pareja").value], p.discapacidad && "discapacidad reconocida"].filter(Boolean).join(", "),
      casa: `${CASAS[casa]}${casa === "familia" ? "" : $("g-casa").value ? `, ${$("g-casa").value} € al mes` : ", sin importe"}. ${personas === 1 ? "Vives sin nadie más" : `Sois ${personas === 5 ? "5 o más" : personas}`}`,
      trabajo: `Desde el ${$("alta-dia").value} de ${$("alta-mes").selectedOptions[0].textContent} de ${$("alta-anio").value}, ${$("contrato").value === "temporal" ? "contrato temporal" : "contrato indefinido"}, ${$("cotizados").value ? `${$("cotizados").value} años cotizados en total` : "sin años cotizados"}`,
      ahorro: eur(numero($("ahorrado").value)),
    };
  }

  const estan = (l) => l.every((k) => hechos.has(k));
  const completo = () => estan(["sueldo", "lugar", "familia"]);

  function pintar() {
    heredar();
    const solo = hechos.has("sueldo");
    $("tuyo").dataset.estado = completo() ? "listo" : hechos.size ? "medias" : "ejemplo";
    $("tuyo-texto").textContent = completo() ? "Tus datos:" : `Falta ${enLista([!solo && "tu sueldo", !hechos.has("lugar") && "tu comunidad", !hechos.has("lugar") && "tu edad", !hechos.has("familia") && "tu familia"].filter(Boolean))}.`;
    $("tuyo-boton").textContent = completo() ? "Cambiar" : hechos.size ? "Completar" : "Poner mis datos";
    $("tuyo-boton").href = completo() ? "#mis-datos" : `#paso-${PASOS.find((k) => !hechos.has(k))}`;
    $("breve-boton").textContent = hechos.size ? "Mis datos" : "Poner mis datos";
    $("breve-boton").href = hechos.size ? "#mis-datos" : "#paso-sueldo";
    if (!completo()) $("situacion-texto").textContent = solo ? "Mientras tanto, el neto es el de alguien menor de 65 años, sin hijos y sin discapacidad." : "Con eso ya salen tus cuentas.";
    const t = textos();
    pon($("mis-respuestas"), Object.entries(NOMBRES).map(([k, n]) => `<li><a href="#paso-${k}"><span><b>${n}</b><small>${hechos.has(k) ? t[k] : "Sin contestar"}</small></span>${hechos.has(k) ? "" : "<em>Falta</em>"}</a></li>`).join(""));
    $("datos-empezar").hidden = hechos.size > 0;
    $("datos-borrar").hidden = !hechos.size && !$("recordar").checked;

    for (const x of espejos) {
      if (document.activeElement === x) continue;
      const real = $(x.dataset.espejo);
      const vacio = x.dataset.vacio != null && !hechos.has(x.closest(".paso").dataset.paso) && !x.value;
      if (vacio) x.placeholder = x.tagName === "INPUT" && x.dataset.vacio ? `${x.dataset.vacio} ${real.value || real.placeholder.replace("media ", "")}` : "";
      else x.value = real.value;
    }
    for (const c of caja.querySelectorAll("[data-botones]")) {
      const vacio = c.dataset.vacio != null && !hechos.has(c.closest(".paso").dataset.paso) && !c.querySelector(":checked");
      if (!vacio) for (const x of c.querySelectorAll("input")) x.checked = x.value === $(c.dataset.botones).value;
    }
    const hijos = +$("hijos").value;
    const pareja = $("pareja").value;
    const ve = { hijos: hijos > 0, casado: pareja === "casado", "solo-hijos": pareja === "solo" && hijos > 0, "pareja-hijos": (pareja === "casado" || pareja === "hecho") && hijos > 0 };
    for (const x of caja.querySelectorAll("[data-si]")) x.hidden = !ve[x.dataset.si];
    $("m-flexible").hidden = !(numero($("flexible").value) > 0) || modo() === "neto" || (tecleado && marcado("m-tipo") === "neto");
    $("m-extra").hidden = +document.querySelector('input[name="pagas"]:checked').value === 12;
    $("m-normal").hidden = modo() === "neto" || +document.querySelector('input[name="pagas"]:checked').value === 12;
    const casa = marcado("b-casa");
    $("m-casa-caja").hidden = !casa || casa === "familia";
    $("m-casa-rotulo").textContent = { alquiler: "¿Cuánto pagas de alquiler al mes?", hipoteca: "¿Cuánto pagas de hipoteca al mes?", pagada: "¿Cuánto pagas de comunidad al mes?" }[casa] ?? "";
    const conFecha = hechos.has("trabajo") || ["m-dia", "m-mes", "m-anio"].every((k) => $(k).value);
    $("m-antiguedad").textContent = conFecha && !$("despido-datos").hidden ? `${$("despido-texto").textContent.split(",")[0]}. Si fuera un despido improcedente, tu indemnización sería de ${eur(improcedente())}.` : "";
    $("m-otros-caja").hidden = +$("personas").value < 2;
    explicar();
  }

  function mostrar() {
    document.documentElement.toggleAttribute("data-pregunta", location.hash.startsWith("#paso-"));
    const id = location.hash.slice(1);
    const nuevo = id.startsWith("paso-") ? id.slice(5) : null;
    if (nuevo && nuevo !== paso && !guiado && !hechos.size) guiado = true;
    if (!nuevo) guiado = false;
    if (nuevo === "sueldo" && paso !== "sueldo") {
      tecleado = false;
      if (hechos.has("sueldo")) {
        if (modo() === "neto") [["m-tipo", "neto"], ["m-cada", "mes"]].forEach(([n, v]) => marca(n, v));
        else if (marcado("m-tipo") === "neto") [["m-tipo", "bruto"], ["m-cada", "anio"]].forEach(([n, v]) => marca(n, v));
      }
      $("m-cantidad").value = hechos.has("sueldo") ? enSuFormato() : "";
    }
    if (nuevo === "sueldo" && paso !== "sueldo") $("m-aparte").open = EXTRAS.some((k) => numero($(k).value) > 0);
    paso = PASOS.includes(nuevo) ? nuevo : null;
    $("datos-resumen").hidden = !!paso;
    caja.hidden = !paso;
    $("m-fallo").textContent = "";
    if (!paso) return;
    const i = PASOS.indexOf(paso);
    for (const x of caja.querySelectorAll(".paso")) x.hidden = x.dataset.paso !== paso;
    $("m-cuenta").textContent = guiado ? `Pregunta ${i + 1} de ${PASOS.length}` : "Mis datos";
    $("m-avance").hidden = !guiado;
    $("m-avance").firstElementChild.style.width = `${((i + 1) / PASOS.length) * 100}%`;
    $("m-siguiente").textContent = guiado ? "Siguiente" : "Guardar";
    $("m-saltar").textContent = guiado ? "Saltar" : "Volver sin cambiar más";
    $("m-botones").hidden = paso === "recordar";
  }

  function fallo() {
    if (paso === "sueldo" && numero($("m-cantidad").value) <= 0) return ["m-cantidad", "Escribe lo que cobras o pulsa Saltar."];
    if (paso === "sueldo" && !$("m-flexible").hidden && !$("flexible-base").value) return ["m-flexible", "Di de dónde has sacado el sueldo bruto. Está debajo de «Retribución flexible»."];
    if (paso === "lugar" && !$("m-comunidad").value) return ["m-comunidad", "Elige tu comunidad o pulsa Saltar."];
    if (paso === "lugar" && !edadBuena()) return ["m-edad", "Escribe tu edad, entre 16 y 99 años."];
    if (paso === "casa" && !marcado("b-casa")) return ["preguntas", "Elige cómo es tu casa o pulsa Saltar."];
    const vacio = ["m-dia", "m-mes", "m-anio"].find((k) => !$(k).value);
    if (paso === "trabajo" && vacio) return [vacio, "Elige el día, el mes y el año en que entraste. Si no recuerdas el día, pon el 1."];
    if (paso === "ahorro" && !$("m-ahorrado").value.trim()) return ["m-ahorrado", "Escribe tus ahorros, aunque sea un 0, o pulsa Saltar."];
    return null;
  }
  const seguir = () => ir(guiado ? `paso-${PASOS[PASOS.indexOf(paso) + 1]}` : (vuelve ?? "mis-datos"));

  caja.addEventListener("input", () => ($("m-fallo").textContent = ""), true);
  caja.addEventListener("submit", () => {
    const f = fallo();
    $("m-fallo").textContent = f ? f[1] : "";
    if (f?.[0] === "m-flexible") abreExtras();
    if (f) return ({ preguntas: caja.querySelector('input[name="b-casa"]'), "m-flexible": $("m-flexible").querySelector("input") }[f[0]] ?? $(f[0])).focus();
    hechos.add(paso);
    pintar();
    guardar();
    seguir();
  });
  $("m-saltar").addEventListener("click", seguir);
  const acabar = (si) => {
    $("recordar").checked = si;
    pintar();
    guardar();
    ir("inicio");
  };
  $("recordar-si").addEventListener("click", () => acabar(true));
  $("recordar-no").addEventListener("click", () => acabar(false));
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#paso-"]');
    if (!a) return;
    const suelta = a.closest(".falta");
    guiado = !suelta && !a.closest("#mis-respuestas");
    vuelve = suelta ? location.hash.slice(1) : null;
  }, true);
  document.addEventListener("input", (e) => {
    if (e.target.id === "y-bruto") hechos.add("sueldo");
    if (e.target.id === "cantidad") hechos[numero(e.target.value) > 0 ? "add" : "delete"]("sueldo");
    if (e.target.id === "ahorrado") hechos[e.target.value.trim() ? "add" : "delete"]("ahorro");
    if (e.target.id === "entrada" && e.target.value) hechos.add("trabajo");
  }, true);
  $("datos-borrar").addEventListener("click", () => {
    if (!confirm("¿Borrar todos tus datos?")) return;
    for (const x of document.querySelectorAll("input,select")) {
      if (x.type === "checkbox" || x.type === "radio") x.checked = x.defaultChecked;
      else if (x.tagName === "SELECT") x.selectedIndex = Math.max(0, [...x.options].findIndex((o) => o.defaultSelected));
      else x.value = x.defaultValue;
    }
    $("recordar").checked = false;
    try {
      localStorage.removeItem("bolsillo-antes");
    } catch {}
    guardar();
    history.replaceState(null, "", location.pathname);
    location.reload();
  });

  return {
    pintar,
    mostrar,
    hecho: (k) => hechos.has(k),
    estado: () => ({ hechos: [...hechos], tipo: marcado("m-tipo"), cada: marcado("m-cada") }),
    recuperar: (s) => {
      if (!s) return PASOS.slice(0, -1).forEach((k) => hechos.add(k));
      s.hechos.forEach((k) => hechos.add(k));
      for (const [n, v] of [["m-tipo", s.tipo], ["m-cada", s.cada]]) if (v) caja.querySelector(`input[name="${n}"][value="${v}"]`).checked = true;
    },
  };
}
