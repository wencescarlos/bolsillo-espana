import { DESPUES } from "./anios.js";
import { pon } from "./animar.js";

const llano = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const PREGUNTAS = [
  ["¿Cuánto me llega limpio al mes?", "nomina", "neto sueldo recibo cobro paga"],
  ["¿Por qué me quitan tanto IRPF?", "irpf", "tramos retencion impuesto porcentaje hacienda"],
  ["¿Cuánto cobro en las pagas extra?", "extras", "junio diciembre prorrateo hora"],
  ["¿Me compensa una subida de sueldo?", "aumento", "aumento ascenso salto tramo"],
  ["¿Me interesa cambiar de trabajo?", "ofertas", "oferta empresa comparar sueldo"],
  ["¿Gano más o menos que los demás?", "compara", "media sueldo medio oficio sector edad"],
  ["¿Me devolverá Hacienda?", "declaracion", "renta conjunta individual devolver pagar 145 sindicato"],
  [`¿Cuánto cobraré en ${DESPUES}?`, "proximo", "proximo anio simular variables bonus guardias"],
  ["¿Me conviene un IRPF fijo?", "tipo-irpf", "retencion voluntaria porcentaje subir"],
  ["¿Paga impuestos mi seguro médico?", "seguro", "especie flexible salud"],
  ["¿Cuánto me corresponde si me despiden?", "despido", "despedir despiden echar indemnizacion finiquito improcedente"],
  ["¿Cuánto cobraría de paro o de baja?", "derechos", "desempleo enfermedad nacimiento permiso prestacion"],
  ["¿A dónde van mis impuestos?", "estado", "cotizaciones iva gasto publico"],
  ["¿En qué se me va el dinero?", "reparto", "gastos casa comida"],
  ["¿Cuánto puedo ahorrar?", "ahorro", "colchon meta guardar recortar"],
  ["¿Cuánto me han subido los gastos?", "gastos", "inflacion ipc cesta"],
  ["¿Cuánto me pueden subir el alquiler?", "subida-alquiler", "casero tope contrato irav"],
  ["¿Cuánto necesito ahorrar para comprar una casa?", "necesitas", "entrada piso vivienda dinero guardado cuesta precio"],
  ["¿Qué hipoteca puedo pagar?", "hipoteca", "cuota euribor banco variable fija"],
  ["¿Hipoteca fija, variable o mixta?", "fija-variable", "euribor tipo interes oferta banco comparar"],
  ["¿Cuánto me costaría un préstamo?", "prestamo", "personal credito coche reforma tae tin financiar interes cuota"],
  ["¿Qué gastos tiene comprar una casa?", "gastos-compra", "itp iva notaria impuestos vivienda"],
  ["¿Compro o alquilo?", "comprar", "vivienda piso casa"],
  ["¿Adelanto dinero de la hipoteca?", "adelantar", "amortizar plazo cuota"],
  ["¿Cómo estaré dentro de unos años?", "simulador", "futuro planes hijos coche"],
  ["¿Qué pensión me quedará?", "pension", "jubilacion jubilarme edad"],
  ["¿Me interesa un plan de pensiones?", "plan-pensiones", "privado fondo ahorro jubilacion"],
  ["¿Cuánto cuestan hoy la luz y la gasolina?", "energia", "butano gasoleo horas kwh"],
  ["¿Qué precios han subido más?", "precios", "ipc inflacion comida aceite huevos cafe"],
  ["¿Mi sueldo vale menos que antes?", "poder", "poder compra anio inflacion"],
  ["¿Dónde vivir me saldría mejor?", "territorio", "mapa provincia vivienda alquiler"],
  ["¿Qué renta tiene mi pueblo o ciudad?", "municipio", "municipio ayuntamiento barrio"],
  ["¿Cómo se vive en mi comunidad?", "vida", "pobreza empleo paro vacantes"],
  ["¿Cómo va la economía de España?", "pais", "pib deuda paro europa turistas"],
  ["¿Cuánta gente habrá en España?", "poblacion", "poblacion demografia mayores"],
  ["Ver mi panel", "panel", "resumen dashboard decidir"],
  ["Cambiar mis datos", "mis-datos", "sueldo hijos familia copia guardar borrar"],
  ["Crear un informe en PDF", "informe", "imprimir descargar compartir"],
  ["De dónde salen los datos", "fuentes", "ine boe fuentes"],
];
const FRECUENTES = ["nomina", "aumento", "ofertas", "declaracion", "ahorro", "hipoteca"];

export function encontrar(texto) {
  const b = llano(texto).replace(/[^a-z0-9ñ ]/g, " ").split(/\s+/).filter((x) => x.length > 1);
  if (!b.length) return PREGUNTAS.filter((x) => FRECUENTES.includes(x[1]));
  const vacias = new Set(["de", "la", "el", "los", "las", "mi", "me", "en", "un", "una", "que", "cuanto", "como", "por", "si", "y", "al", "del", "es", "mis", "para", "van", "voy", "se", "puedo", "tengo", "quiero", "con", "ya", "lo", "le"]);
  const utiles = b.filter((x) => !vacias.has(x));
  const busca = utiles.length ? utiles : b;
  return PREGUNTAS.map((x) => {
    const titulo = ` ${llano(x[0]).replace(/[¿?]/g, "")}`;
    const claves = ` ${x[2]} ${x[1].replace(/-/g, " ")}`;
    const raiz = (p) => (p.length > 5 ? p.slice(0, -1) : p);
    return [x, busca.reduce((a, p) => a + (titulo.includes(` ${raiz(p)}`) ? 2 : claves.includes(` ${raiz(p)}`) ? 1.5 : 0), 0)];
  })
    .filter((x) => x[1] > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map((x) => x[0]);
}

export function crearBuscar({ $ }) {
  const caja = $("buscar");
  const pinta = () => {
    const t = $("m-buscar").value;
    const L = encontrar(t);
    $("buscar-rotulo").textContent = t.trim().length < 2 ? "Lo más útil" : L.length ? "Quizá buscas" : "No lo encuentro. Prueba con otra palabra, como «renta» o «alquiler».";
    pon($("buscar-lista"), L.map(([q, a]) => `<li><a href="#${a}"><b>${q}</b></a></li>`).join(""));
  };
  $("abrir-buscar").addEventListener("click", () => {
    $("m-buscar").value = "";
    pinta();
    caja.showModal();
    $("m-buscar").focus();
  });
  $("m-buscar").addEventListener("input", (e) => {
    e.stopPropagation();
    pinta();
  });
  $("m-buscar").addEventListener("keydown", (e) => e.key === "Enter" && $("buscar-lista").querySelector("a")?.click());
  caja.addEventListener("click", (e) => (e.target === caja || e.target.closest("a,#buscar-cerrar")) && caja.close());
}
