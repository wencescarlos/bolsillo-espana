import { pon } from "./animar.js";
import { pasos } from "./fiscal.js";
import { declaracion } from "./renta.js";

const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: "always" });
const N0 = nf(0);
const N2 = nf(2);
const e0 = (v) => `${N0.format(v)}\u00a0€`;
const e2 = (v) => `${N2.format(v)}\u00a0€`;
const gente = (n) => (n === 1 ? "una persona" : `${n} personas`);

export function repartoSeguro({ precio, empresa, tuyos, discapacidad = 0 }) {
  const anual = precio * 12;
  const total = empresa + tuyos;
  const especiales = Math.min(discapacidad, total);
  const pasa = Math.max(0, anual - 500);
  const pasaEspecial = Math.max(0, anual - 1500);
  const tributa = Math.round((pasa * (total - especiales) + pasaEspecial * especiales) * 100) / 100;
  const especialesTuyos = Math.max(0, especiales - empresa);
  const tributaTuyo = pasa * (tuyos - especialesTuyos) + pasaEspecial * especialesTuyos;
  return { anual, personas: total, todo: anual * total, tributa, libre: anual * total - tributa, regalo: anual * empresa, tuyo: anual * tuyos, libreTuyo: anual * tuyos - tributaTuyo, mensual: Math.round(precio * tuyos * 100) / 100 };
}

export function crearSeguro({ $, numero, casos, comunidad, ponNomina }) {
  const cuantos = (id) => +$(id).value;
  $("se-usar").addEventListener("click", () => {
    const r = leer();
    ponNomina({ especie: N2.format(r.tributa), flexible: N2.format(r.mensual) });
  });
  const leer = (sube = 0) => repartoSeguro({ precio: Math.max(0, Math.min(2000, numero($("se-precio").value))) * (1 + sube / 100), empresa: cuantos("se-empresa"), tuyos: cuantos("se-tuyos"), discapacidad: cuantos("se-especial") });

  function pintar() {
    const T = casos();
    const r = leer();
    const hay = r.todo > 0;
    $("se-hay").hidden = !hay;
    if (!hay) {
      $("se-titulo").textContent = "Tu seguro médico de empresa";
      $("se-texto").textContent = "Pon lo que cuesta al mes por persona y a cuántos cubre. Verás qué parte paga impuestos y cuánto te ahorras.";
      return;
    }
    const C = T?.antes;
    const impuesto = (mas) => {
      const p = { ...C.perfil, margen: 0, especie: (C.perfil.especie ?? 0) + mas };
      return declaracion(C.total, p, comunidad())?.total ?? pasos(C.total, p).cuota;
    };
    const cuesta = (x) => (C && x > 0 ? impuesto(x) - impuesto(0) : 0);
    const paga = cuesta(r.tributa);
    const ahorro = cuesta(r.libreTuyo);
    $("se-titulo").textContent = r.tributa > 0.005 ? `De tu seguro médico tributan ${e2(r.tributa)} al año` : "Tu seguro médico no paga impuestos";
    $("se-texto").textContent = `Cuesta ${e2(r.anual)} al año por persona, ${e2(r.todo)} para ${gente(r.personas)}. ${r.tributa > 0.005 ? `Lo que pasa del límite es lo que debe salir en tu nómina como retribución en especie, y te cuesta unos ${e0(paga)} de impuestos al año.` : "No pasa del límite, así que no debería salir como retribución en especie que tributa."}`;
    const max = Math.max(r.libre, r.tributa, 1);
    pon($("se-barras"), [["Sin impuestos", "Hasta 500 € por persona, o 1.500 € con discapacidad", r.libre], ["Paga impuestos", "Lo que pasa del límite", r.tributa]].map(([t, s, v]) => `<div class="mas"><div>${t}<small>${s}</small></div><b>${e2(v)}</b><span><i style="width:${(v / max) * 100}%"></i></span></div>`).join(""));
    $("se-ganas").innerHTML = [
      r.regalo > 0 && ["Te lo paga la empresa", `${e0(r.regalo)} al año`],
      r.tuyo > 0 && ["Lo pagas tú, antes de impuestos", `${e2(r.mensual)} al mes`],
      r.tuyo > 0 && ["Te ahorras en impuestos por pagarlo así", `${e0(ahorro)} al año`],
      r.tributa > 0.005 && ["Pagas de impuestos por lo que se pasa", `${e0(paga)} al año`],
    ].filter(Boolean).map(([t, v]) => `<li><span>${t}</span><b>${v}</b></li>`).join("");

    const sube = +$("se-sube").value;
    const q = leer(sube);
    $("se-sube-valor").textContent = `${sube}\u00a0%`;
    $("se-sube-texto").textContent = !sube ? "Mueve la barra para ver qué pasaría." : `Costaría ${e2(q.anual / 12)} al mes por persona. ${q.tributa > 0.005 ? `Tributarían ${e2(q.tributa)} al año` : "Seguiría sin tributar"}${q.tributa > r.tributa + 0.005 ? `, y pagarías unos ${e0(cuesta(q.tributa) - paga)} más de impuestos` : ""}${q.mensual > r.mensual ? `. De tu nómina saldrían ${e2(q.mensual)} al mes` : ""}.`;
    const igual = Math.abs((C?.perfil.especie ?? 0) - r.tributa) < 0.02 && Math.abs((C?.perfil.flexible ?? 0) / 12 - r.mensual) < 0.02;
    $("se-usar").hidden = igual;
    $("se-usado").textContent = igual ? "Coincide con lo que ya tienes puesto en «Mis datos»." : `Pondrá ${e2(r.tributa)} al año en especie${r.mensual > 0 ? ` y ${e2(r.mensual)} al mes de retribución flexible` : ""}, en lugar de lo que haya. Si cobras algo más en especie, súmalo después.`;
  }
  return { pintar };
}
