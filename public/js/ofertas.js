import { REGLAS, nomina, soloSueldo } from "./fiscal.js";
import { declaracion, esCiudad } from "./renta.js";

const SEMANAS = 45;
const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N2 = nf(2);
const e0 = (v) => `${v < -0.5 ? "−" : ""}${N0.format(Math.abs(v))}\u00a0€`;
const e2 = (v) => `${N2.format(v)}\u00a0€`;

export function valorar({ bruto, comunidad, horas, ir, extras, gastos }, todo) {
  const perfil = soloSueldo(todo);
  const n = nomina(bruto, { ...perfil, ceutaMelilla: esCiudad(comunidad) });
  const dec = declaracion(bruto, perfil, comunidad);
  const renta = dec ? (n.irpf - Math.max(0, dec.total)) / 12 : 0;
  const limpio = n.mes + renta + extras - ir;
  return { neto: n.mes, renta, foral: !dec, extras, ir, gastos, queda: limpio - gastos, hora: horas > 0 ? (limpio * 12) / (horas * SEMANAS) : 0 };
}

export function brutoIgual(oferta, perfil, meta) {
  let a = 0;
  let b = 1e6;
  for (let i = 0; i < 50; i++) {
    const m = (a + b) / 2;
    if (valorar({ ...oferta, bruto: m }, perfil).queda < meta) a = m;
    else b = m;
  }
  return b;
}

export function crearOfertas({ $, numero, sueldo, comunidad, comunidades, gastos }) {
  const mios = new Set();
  const campos = ["bruto", "comunidad", "horas", "ir", "extras"];
  for (const l of ["a", "b"]) {
    $(`of-${l}-comunidad`).innerHTML = Object.entries(comunidades).map(([k, t]) => `<option value="${k}">${t}</option>`).join("");
    for (const c of ["bruto", "comunidad"]) $(`of-${l}-${c}`).addEventListener("input", (e) => (e.target.value.trim() ? mios.add(e.target.id) : mios.delete(e.target.id)));
  }

  function pintar() {
    const N = sueldo();
    const propone = { "of-a-bruto": N0.format(N.bruto), "of-a-comunidad": comunidad(), "of-b-comunidad": comunidad() };
    for (const [id, v] of Object.entries(propone)) if (!mios.has(id) && document.activeElement !== $(id)) $(id).value = v;
    const n = (id, max) => Math.max(0, Math.min(max, numero($(id).value)));
    const [A, B] = ["a", "b"].map((l) => {
      const c = $(`of-${l}-comunidad`).value;
      return { bruto: n(`of-${l}-bruto`, 5e6), comunidad: c, horas: n(`of-${l}-horas`, 90), ir: n(`of-${l}-ir`, 1e5), extras: n(`of-${l}-extras`, 1e5), gastos: gastos(c) };
    });
    const listo = A.bruto > 0 && B.bruto > 0;
    $("of-resultado").hidden = !listo;
    if (!listo) {
      $("ofertas-titulo").textContent = "Compara dos trabajos";
      $("ofertas-texto").textContent = A.bruto > 0 ? "Escribe el sueldo que te ofrecen en el trabajo B." : "Escribe el sueldo de los dos.";
      return;
    }
    const a = valorar(A, N.perfil);
    const b = valorar(B, N.perfil);
    const d = b.queda - a.queda;
    const muda = A.comunidad !== B.comunidad;
    const igual = Math.abs(d) < 1;
    const gana = d > 0 ? "B" : "A";
    $("ofertas-titulo").textContent = igual ? "Los dos trabajos te dejan lo mismo" : `El trabajo ${gana} te deja ${e0(Math.abs(d))} más al mes`;
    const masHora = b.hora > a.hora ? "B" : "A";
    const hora = !(a.hora && b.hora) || Math.abs(a.hora - b.hora) < 0.05 ? "" : ` Por hora trabajada sale mejor el ${masHora}: ${e2(Math.max(a.hora, b.hora))} limpios frente a ${e2(Math.min(a.hora, b.hora))}.`;
    $("ofertas-texto").textContent = `${muda ? "Cuenta el sueldo, los impuestos y lo que cuesta vivir en cada comunidad." : "Cuenta el sueldo, los impuestos, los extras y lo que gastas en ir."}${hora}`;
    const filas = [
      ["Neto al mes", a.neto, b.neto],
      ["Lo que ajusta la renta", a.renta, b.renta],
      ["Extras", a.extras, b.extras],
      ["Ir a trabajar", -a.ir, -b.ir],
      [a.gastos > 0 ? "Gastos de tu casa" : "Lo que cambia el coste de la vida, según el INE", -a.gastos, -b.gastos],
    ].filter((f) => Math.abs(f[1]) >= 0.5 || Math.abs(f[2]) >= 0.5);
    const fila = ([t, x, y], c = "") => `<tr${c}><th scope="row">${t}</th><td>${e0(x)}</td><td>${e0(y)}</td><td>${y - x > 0.5 ? "+" : ""}${e0(y - x)}</td></tr>`;
    $("of-tabla").innerHTML = `<table><thead><tr><th scope="col">Al mes</th><th scope="col">A</th><th scope="col">B</th><th scope="col">Cambio</th></tr></thead><tbody>${filas.map((f) => fila(f)).join("")}${fila(["Te queda", a.queda, b.queda], ' class="tuya"')}</tbody></table>`;
    const meta = brutoIgual(B, N.perfil, a.queda);
    const smi = REGLAS[N.perfil.anio].smi;
    $("of-igual").textContent = meta < smi ? `Incluso con el salario mínimo a jornada completa, ${e0(smi)} brutos al año, el trabajo B te dejaría más que el A.` : `Para que el trabajo B te deje lo mismo que el A, tendría que pagarte ${e0(meta)} brutos al año.`;
    $("of-foral").hidden = !(a.foral || b.foral);
  }

  return {
    pintar,
    recuperar: (c) => {
      for (const l of ["a", "b"]) for (const k of campos) if (["bruto", "comunidad"].includes(k) && c[`of-${l}-${k}`]) mios.add(`of-${l}-${k}`);
    },
  };
}
