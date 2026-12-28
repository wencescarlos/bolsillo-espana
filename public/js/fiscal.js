export const REGLAS = {
  2026: {
    baseMaxima: 5101.2,
    tipos: { comunes: 4.7, desempleo: 1.55, desempleoTemporal: 1.6, formacion: 0.1, mei: 0.15 },
    empresa: { comunes: 23.6, desempleo: 5.5, desempleoTemporal: 6.7, formacion: 0.6, fogasa: 0.2, mei: 0.75 },
    solidaridad: [1.15, 1.25, 1.46],
    deduccion: null,
    smi: 17094,
  },
  2027: {
    baseMaxima: 5340.96,
    tipos: { comunes: 4.7, desempleo: 1.55, desempleoTemporal: 1.6, formacion: 0.1, mei: 0.17 },
    empresa: { comunes: 23.6, desempleo: 5.5, desempleoTemporal: 6.7, formacion: 0.6, fogasa: 0.2, mei: 0.83 },
    solidaridad: [1.38, 1.5, 1.75],
    deduccion: { hasta: 18004, fin: 23171.89, importe: 1033.58, pendiente: 0.2 },
    smi: 18004,
  },
};

const ESCALA = [
  [12450, 0.19],
  [20200, 0.24],
  [35200, 0.3],
  [60000, 0.37],
  [300000, 0.45],
  [Infinity, 0.47],
];
const EXENTO = {
  1: [17644, 17644, 18694],
  2: [17197, 18130, 19262],
  3: [15876, 16342, 16867],
};
const HIJOS = [2400, 2700, 4000, 4500];
const PARTE_TRABAJADOR = 4.7 / 28.3;

const redondear = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const truncar = (n) => Math.floor(n * 100 + 1e-9) / 100;

export function escala(base) {
  let cuota = 0;
  let desde = 0;
  for (const [hasta, tipo] of ESCALA) {
    if (base <= desde) break;
    cuota += (Math.min(base, hasta) - desde) * tipo;
    desde = hasta;
  }
  return cuota;
}

function solidaridad(exceso, regla) {
  const b = regla.baseMaxima * 12;
  const [a, m, z] = regla.solidaridad;
  const t1 = Math.min(exceso, b * 0.1);
  const t2 = Math.min(Math.max(0, exceso - b * 0.1), b * 0.4);
  const t3 = Math.max(0, exceso - b * 0.5);
  return (t1 * a + t2 * m + t3 * z) / 100;
}

export function cotizacion(bruto, { anio, temporal = false }) {
  const r = REGLAS[anio];
  const base = Math.min(bruto, r.baseMaxima * 12);
  const suma = (t) => t.comunes + (temporal ? t.desempleoTemporal : t.desempleo) + t.formacion + (t.fogasa ?? 0) + t.mei;
  const extra = solidaridad(Math.max(0, bruto - r.baseMaxima * 12), r);
  return {
    trabajador: redondear((base * suma(r.tipos)) / 100 + extra * PARTE_TRABAJADOR),
    empresa: redondear((base * suma(r.empresa)) / 100 + extra * (1 - PARTE_TRABAJADOR)),
  };
}

function reduccionTrabajo(rnt) {
  if (rnt <= 14852) return 7302;
  if (rnt <= 17673.52) return redondear(7302 - 1.75 * (rnt - 14852));
  if (rnt < 19747.5) return redondear(2364.34 - 1.14 * (rnt - 17673.52));
  return 0;
}

export function minimoPersonal({ edad = 35, hijos = 0, hijosMenores3 = 0, compartidos = true, discapacidad = 0 }) {
  const parte = compartidos ? 0.5 : 1;
  let m = 5550 + (edad >= 65 ? 1150 : 0) + (edad >= 75 ? 1400 : 0);
  for (let i = 0; i < hijos; i++) m += HIJOS[Math.min(i, 3)] * parte;
  m += Math.min(hijosMenores3, hijos) * 2800 * parte;
  if (discapacidad >= 65) m += 12000;
  else if (discapacidad >= 33) m += 3000;
  return m;
}

export function retencion(bruto, perfil) {
  const { anio, situacion = 3, hijos = 0, discapacidad = 0, temporal = false } = perfil;
  if (!(bruto > 0)) return { tipo: 0, importe: 0 };
  const r = REGLAS[anio];
  const limite = EXENTO[situacion][Math.min(hijos, 2)];
  const minimo = temporal ? 2 : 0;
  const sinRetener = { tipo: minimo, importe: redondear((bruto * minimo) / 100) };
  if (bruto <= limite) return sinRetener;
  const rnt = Math.max(0, bruto - cotizacion(bruto, perfil).trabajador);
  const gastos = 2000 + (discapacidad >= 65 ? 7750 : discapacidad >= 33 ? 3500 : 0);
  const base = Math.max(0, rnt - gastos - reduccionTrabajo(rnt) - (hijos > 2 ? 600 : 0));
  let cuota = Math.max(0, escala(base) - escala(minimoPersonal(perfil)));
  const d = r.deduccion;
  if (d && bruto < d.fin) cuota = Math.max(0, cuota - (bruto <= d.hasta ? d.importe : d.importe - d.pendiente * (bruto - d.hasta)));
  if (bruto <= 35200) cuota = Math.min(cuota, 0.43 * (bruto - limite));
  const tipo = Math.max(minimo, truncar((cuota / bruto) * 100));
  return { tipo, importe: redondear((bruto * tipo) / 100) };
}

export function nomina(bruto, perfil) {
  const ss = cotizacion(bruto, perfil);
  const irpf = retencion(bruto, perfil);
  const neto = redondear(bruto - ss.trabajador - irpf.importe);
  return { bruto, ss: ss.trabajador, empresa: ss.empresa, tipo: irpf.tipo, irpf: irpf.importe, neto, mes: neto / 12, paga: neto / perfil.pagas };
}

export function brutoDesdeNeto(netoAnual, perfil) {
  let a = netoAnual;
  let b = netoAnual * 2.2 + 1000;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (nomina(m, perfil).neto < netoAnual) a = m;
    else b = m;
  }
  return Math.round(b);
}
