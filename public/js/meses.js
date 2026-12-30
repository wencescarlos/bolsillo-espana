import { pon } from "./animar.js";

const N0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
const e0 = (v) => `${N0.format(v)}\u00a0€`;
export const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const TROZOS = [["bono", "de una vez"], ["extra", "de extra"], ["media", "de variables"], ["base", "del mes"]];
const enLista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l.at(-1)}` : l[0]);

export function crearMeses(caja, dato, detalle) {
  let meses = [];
  let destaca = [0, "Cada mes"];
  let elegido = null;
  const suma = (c) => TROZOS.reduce((a, [k]) => a + (c[k] ?? 0), 0);

  function dibujar() {
    const max = Math.max(...meses.map(suma), 1);
    pon(
      caja,
      meses
        .map((c, i) => `<span class="${i === elegido ? "elegida" : ""}" style="--d:${i * 45}ms">${TROZOS.map(([k]) => `<i class="${k}" style="height:${((c[k] ?? 0) / max) * 100}%"${c[k] > 0 ? "" : " hidden"}></i>`).join("")}<small>${MESES[i][0]}</small></span>`)
        .join(""),
    );
    caja.classList.toggle("mirando", elegido !== null);
    const c = meses[elegido ?? destaca[0]];
    const partes = TROZOS.filter(([k]) => c[k] > 0.5).reverse();
    dato.textContent = `${elegido === null ? destaca[1] : MESES[elegido]}: ${e0(suma(c))}`;
    detalle.textContent = partes.length > 1 ? `(${enLista(partes.map(([k, t]) => `${e0(c[k])} ${k === "bono" ? (c.nombre ?? t) : t}`))})` : "";
  }

  const elige = (i) => {
    elegido = i;
    if (meses.length) dibujar();
  };
  const lugar = (e) => {
    const c = caja.getBoundingClientRect();
    return Math.max(0, Math.min(11, Math.floor(((e.clientX - c.left) / c.width) * 12)));
  };
  caja.addEventListener("pointermove", (e) => elige(lugar(e)));
  caja.addEventListener("pointerdown", (e) => elige(lugar(e)));
  caja.addEventListener("pointerleave", () => elige(null));

  return (nuevos, rotulo) => {
    meses = nuevos;
    destaca = rotulo;
    dibujar();
  };
}
