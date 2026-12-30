const TIPO = "bolsillo-espana";
const PASE = "bolsillo-copia";

export function limpiar(x, hondo = 0) {
  if (typeof x === "string") return x.replace(/[<>&"'`\\]/g, "").slice(0, 60);
  if (typeof x === "number") return Number.isFinite(x) ? x : 0;
  if (typeof x === "boolean" || x === null) return x;
  if (hondo > 5) return null;
  if (Array.isArray(x)) return x.slice(0, 200).map((v) => limpiar(v, hondo + 1));
  if (typeof x === "object") return Object.fromEntries(Object.entries(x).slice(0, 600).filter(([k]) => /^[\w-]{1,40}$/.test(k) && k !== "__proto__").map(([k, v]) => [k, limpiar(v, hondo + 1)]));
  return null;
}

export function leerCopia(texto) {
  let c;
  try {
    c = JSON.parse(texto);
  } catch {
    return null;
  }
  const d = c?.datos;
  if (c?.tipo !== TIPO || typeof d?.campos !== "object" || !d.campos || typeof d.radios !== "object" || !d.radios) return null;
  const datos = limpiar(d);
  if (!["alquiler", "hipoteca", "pagada", "familia"].includes(datos.casa)) delete datos.casa;
  if (datos.proximo && !Array.isArray(datos.proximo.mios)) datos.proximo = undefined;
  if (datos.datos && !Array.isArray(datos.datos.hechos)) datos.datos = undefined;
  return { fecha: /^\d{4}-\d{2}-\d{2}$/.test(c.fecha) ? c.fecha : "", recordar: c.recordar === true, datos };
}

export function copiaPendiente() {
  try {
    const x = sessionStorage.getItem(PASE);
    sessionStorage.removeItem(PASE);
    return x ? JSON.parse(x) : null;
  } catch {
    return null;
  }
}

const largo = (f) => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${f}T12:00`));

export function crearCopia({ $, foto, cargada }) {
  let lista = null;
  const di = (t) => ($("copia-texto").textContent = t);

  $("copia-guardar").addEventListener("click", async () => {
    const ahora = new Date();
    const fecha = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;
    const nombre = `bolsillo-espana-copia-${fecha}.json`;
    const fichero = new File([JSON.stringify({ tipo: TIPO, version: 1, fecha, recordar: $("recordar").checked, datos: foto() })], nombre, { type: "application/json" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [fichero] })) {
      try {
        await navigator.share({ files: [fichero] });
        return di("Copia lista. Está donde hayas elegido guardarla.");
      } catch (e) {
        if (e.name === "AbortError") return di("No se ha guardado ninguna copia.");
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(fichero);
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    di("Copia lista. Búscala en tus descargas.");
  });

  $("copia-fichero").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    lista = f.size < 300000 ? leerCopia(await f.text().catch(() => "")) : null;
    $("copia-confirma").hidden = !lista;
    if (!lista) return di("Ese archivo no es una copia de Bolsillo España. Busca uno que empiece por «bolsillo-espana-copia».");
    di(`Esta copia es ${lista.fecha ? `del ${largo(lista.fecha)}` : "de otro día"}. Si la cargas, sustituye los datos que hay ahora.`);
    $("copia-si").focus();
  });
  $("copia-no").addEventListener("click", () => {
    lista = null;
    $("copia-confirma").hidden = true;
    di("No se ha cambiado nada.");
  });
  $("copia-si").addEventListener("click", () => {
    try {
      sessionStorage.setItem(PASE, JSON.stringify(lista));
    } catch {
      return di("Tu navegador no deja cargar la copia. Prueba fuera del modo privado.");
    }
    location.hash = "mis-datos";
    location.reload();
  });
  if (cargada) di(`Copia cargada. ${$("recordar").checked ? "Tus datos quedan recordados en este dispositivo." : "Marca «Recordar mis datos» si quieres encontrarlos la próxima vez."}`);
}
