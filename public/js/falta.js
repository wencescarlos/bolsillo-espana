const DATOS = {
  sueldo: ["tu sueldo", "paso-sueldo", "Poner mi sueldo"],
  lugar: ["tu comunidad, tu edad", "paso-lugar", "Poner comunidad y edad"],
  familia: ["tu situación familiar", "paso-familia", "Poner mi familia"],
  entrada: ["la fecha en que entraste en la empresa", "paso-trabajo", "Poner la fecha"],
  cotizados: ["los años que has cotizado", "paso-trabajo", "Poner mis años cotizados"],
  gastos: ["tus gastos", "lista-gastos", "Poner mis gastos"],
  ahorro: ["lo que tienes ahorrado", "paso-ahorro", "Poner mis ahorros"],
};
export const PIDE = {
  panel: ["sueldo"],
  nomina: ["sueldo", "familia"],
  extras: ["sueldo", "familia", "entrada"],
  irpf: ["sueldo", "lugar", "familia"],
  estado: ["sueldo", "lugar", "familia"],
  proximo: ["sueldo", "lugar", "familia"],
  "tipo-irpf": ["sueldo", "lugar", "familia"],
  declaracion: ["sueldo", "lugar", "familia"],
  aumento: ["sueldo", "familia"],
  compara: ["sueldo", "lugar"],
  ofertas: ["sueldo", "lugar", "familia"],
  despido: ["sueldo", "familia", "entrada"],
  derechos: ["sueldo", "familia"],
  reparto: ["sueldo", "gastos"],
  ahorro: ["sueldo"],
  gastos: ["gastos"],
  "gastos-compra": ["lugar"],
  necesitas: ["lugar"],
  simulador: ["sueldo", "lugar", "familia", "cotizados", "gastos", "ahorro"],
  pension: ["sueldo", "lugar", "familia", "cotizados"],
  "plan-pensiones": ["sueldo", "lugar", "familia", "cotizados"],
  poder: ["sueldo"],
  poblacion: ["lugar"],
};
const enLista = (l) => l.join(", ").replace(/, ([^,]*)$/, " y $1");

export const queFalta = (id, tiene) => (PIDE[id] ?? []).filter((k) => !tiene(k));

export function crearFalta({ $, tiene, nombreDe }) {
  const cajas = {};
  for (const id of Object.keys(PIDE)) {
    const s = $(id);
    const caja = document.createElement("div");
    caja.className = "falta";
    (s.querySelector(":scope>.ancho") ?? s).prepend(caja);
    cajas[id] = caja;
  }
  return () => {
    for (const [id, caja] of Object.entries(cajas)) {
      const l = queFalta(id, tiene);
      const s = $(id);
      if (!l.length) {
        delete s.dataset.falta;
        if (caja.innerHTML) caja.innerHTML = "";
        continue;
      }
      const texto = enLista(l.map((k) => DATOS[k][0]));
      if (s.dataset.falta === texto) continue;
      s.dataset.falta = texto;
      const [, a, boton] = DATOS[l[0]];
      caja.innerHTML = `<h2>${nombreDe(id)}</h2><p>Para calcularlo falta ${texto}. Aquí solo cuenta lo que pongas tú.</p><a class="accion" href="#${a}">${boton}</a>`;
    }
  };
}
