export const REGLAS = {
  2026: {
    baseMaxima: 5101.2,
    tipos: { comunes: 4.7, desempleo: 1.55, desempleoTemporal: 1.6, formacion: 0.1, mei: 0.15 },
    empresa: { comunes: 23.6, desempleo: 5.5, desempleoTemporal: 6.7, formacion: 0.6, fogasa: 0.2, mei: 0.75 },
    solidaridad: [1.15, 1.25, 1.46],
    deduccion: null,
    deduccionRenta: { hasta: 17094, fin: 20048.45, importe: 590.89, pendiente: 0.2 },
    smi: 17094,
  },
  2027: {
    baseMaxima: 5340.96,
    tipos: { comunes: 4.7, desempleo: 1.55, desempleoTemporal: 1.6, formacion: 0.1, mei: 0.17 },
    empresa: { comunes: 23.6, desempleo: 5.5, desempleoTemporal: 6.7, formacion: 0.6, fogasa: 0.2, mei: 0.83 },
    solidaridad: [1.38, 1.5, 1.75],
    deduccion: { hasta: 18004, fin: 23171.89, importe: 1033.58, pendiente: 0.2 },
    deduccionRenta: { hasta: 18004, fin: 23171.89, importe: 1033.58, pendiente: 0.2 },
    smi: 18004,
  },
};

export const ULTIMAS_REGLAS = Math.max(...Object.keys(REGLAS).map(Number));
const MEI = { 2028: [0.18, 0.92], 2029: [0.2, 1] };
const centimos = (v) => Math.round(v * 100) / 100;
for (let anio = ULTIMAS_REGLAS + 1; anio <= 2050; anio++) {
  const previa = REGLAS[anio - 1];
  const [mei, meiEmpresa] = MEI[anio] ?? [previa.tipos.mei, previa.empresa.mei];
  const paso = Math.min(24, anio - 2021) / 24;
  REGLAS[anio] = { ...previa, provisional: true, tipos: { ...previa.tipos, mei }, empresa: { ...previa.empresa, mei: meiEmpresa }, solidaridad: [5.5, 6, 7].map((v) => centimos(v * paso)) };
}

export const ESCALA = [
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
const PARTE_TRABAJADOR = 4.7 / 28.3;

const redondear = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const truncar = (n) => Math.floor(n * 100 + 1e-9) / 100;

export function escala(base, tabla = ESCALA) {
  let cuota = 0;
  let desde = 0;
  for (const [hasta, tipo] of tabla) {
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

export function cotizacion(dinero, { anio, temporal = false, pension = false, especie = 0 }) {
  if (pension) return { trabajador: 0, empresa: 0 };
  const r = REGLAS[anio];
  const bruto = dinero > 0 ? dinero + especie : 0;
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

const MINIMO = { base: 5550, m65: 1150, m75: 1400, hijos: [2400, 2700, 4000, 4500], bebe: 2800, d33: 3000, d65: 12000 };

export function minimoPersonal({ edad = 35, hijos = 0, hijosMenores3 = 0, compartidos = true, discapacidad = 0 }, t = MINIMO) {
  const parte = compartidos ? 0.5 : 1;
  let m = t.base + (edad >= 65 ? t.m65 : 0) + (edad >= 75 ? t.m75 : 0);
  for (let i = 0; i < hijos; i++) m += t.hijos[Math.min(i, 3)] * parte;
  m += Math.min(hijosMenores3, hijos) * t.bebe * parte;
  if (discapacidad >= 65) m += t.d65;
  else if (discapacidad >= 33) m += t.d33;
  return m;
}

function deduccionBaja(d, bruto) {
  if (!d || bruto >= d.fin) return 0;
  return bruto <= d.hasta ? d.importe : d.importe - d.pendiente * (bruto - d.hasta);
}

export function pasos(dinero, perfil) {
  const { anio, situacion = 3, hijos = 0, discapacidad = 0, temporal = false, ceutaMelilla = false, pension = false } = perfil;
  const r = REGLAS[anio];
  const especie = pension || !(dinero > 0) ? 0 : (perfil.especie ?? 0);
  const flexible = pension ? 0 : Math.min(perfil.flexible ?? 0, Math.max(0, dinero));
  const bruto = dinero - flexible + especie;
  const limite = EXENTO[perfil.m145 ?? situacion][Math.min(hijos, 2)] + (pension ? 600 : 0);
  const ss = cotizacion(dinero, perfil).trabajador;
  const rnt = Math.max(0, bruto - ss);
  const gastos = 2000 + (discapacidad >= 65 ? 7750 : discapacidad >= 33 ? 3500 : 0);
  const reduccion = reduccionTrabajo(rnt);
  const familia = (hijos > 2 ? 600 : 0) + (pension ? 600 : 0);
  const base = Math.max(0, rnt - gastos - reduccion - familia);
  const minimo = minimoPersonal(perfil);
  const integra = escala(base);
  const porMinimo = Math.min(integra, escala(minimo));
  let cuota = integra - porMinimo;
  const deduccion = Math.min(cuota, deduccionBaja(pension ? null : r.deduccion, bruto));
  cuota -= deduccion;
  const tope = bruto <= 35200 ? Math.max(0, 0.43 * (bruto - limite)) : Infinity;
  const recorte = Math.max(0, cuota - tope);
  cuota -= recorte;
  const exento = bruto <= limite;
  if (exento) cuota = 0;
  const suelo = temporal ? 2 : 0;
  let tipo = bruto > 0 ? Math.max(suelo, truncar((cuota / bruto) * 100)) : 0;
  if (ceutaMelilla) tipo = truncar(tipo * 0.4);
  return { bruto, especie, flexible, ss, rnt, gastos, reduccion, familia, base, minimo, integra, porMinimo, deduccion, recorte, exento, limite, cuota, tipo, importe: redondear(((dinero - flexible) * tipo) / 100), aCuenta: redondear((especie * tipo) / 100) };
}

export function retencion(bruto, perfil) {
  if (!(bruto > 0)) return { tipo: 0, importe: 0, aCuenta: 0 };
  const { tipo, importe, aCuenta, especie, flexible } = pasos(bruto, perfil);
  if (!perfil.margen) return { tipo, importe, aCuenta };
  const previsto = pasos(Math.max(1, bruto + perfil.margen), perfil).tipo;
  return { tipo: previsto, importe: redondear(((bruto - flexible) * previsto) / 100), aCuenta: redondear((especie * previsto) / 100) };
}

const LINEAS = ["comunes", "mei", "desempleo", "formacion", "fogasa"];

export function recibo(bruto, perfil, extra = false) {
  const r = REGLAS[perfil.anio];
  const parte = perfil.proporcion ?? 1;
  const mes = bruto / (12 + (perfil.pagas - 12) * parte);
  const fija = perfil.fija ?? 0;
  const aparte = mes * parte * (perfil.unidas ? 2 : 1);
  const salario = redondear(extra === "fija" ? fija : extra === "variables" ? aparte - fija * 2 : extra ? aparte : mes);
  const { tipo, aCuenta: anual } = retencion(bruto, perfil);
  const flexible = extra ? 0 : Math.min(redondear((perfil.flexible ?? 0) / 12), salario);
  const irpf = redondear(((salario - flexible) * tipo) / 100);
  if (extra) return { salario, base: 0, exceso: 0, trabajador: [], empresa: [], tipo, irpf, ss: 0, aCuenta: 0, plan: 0, flexible: 0, sindicato: 0, cuotaEmpresa: 0, neto: redondear(salario - irpf) };
  const cotiza = bruto > 0 ? (bruto + (perfil.especie ?? 0)) / 12 : 0;
  const base = Math.min(cotiza, r.baseMaxima);
  const exceso = Math.max(0, cotiza - r.baseMaxima);
  const lista = (t) =>
    LINEAS.filter((k) => t[k] != null).map((k) => {
      const p = k === "desempleo" && perfil.temporal ? t.desempleoTemporal : t[k];
      return { k, tipo: p, importe: redondear((base * p) / 100) };
    });
  const trabajador = lista(r.tipos);
  const empresa = lista(r.empresa);
  if (exceso > 0) {
    const extraMes = solidaridad(exceso * 12, r) / 12;
    trabajador.push({ k: "solidaridad", tipo: null, importe: redondear(extraMes * PARTE_TRABAJADOR) });
    empresa.push({ k: "solidaridad", tipo: null, importe: redondear(extraMes * (1 - PARTE_TRABAJADOR)) });
  }
  const suma = (l) => redondear(l.reduce((a, x) => a + x.importe, 0));
  const ss = suma(trabajador);
  const limpio = redondear(salario - flexible - ss - irpf);
  const aCuenta = Math.min(redondear(anual / 12), Math.max(0, limpio));
  const plan = Math.min(redondear((perfil.plan ?? 0) / 12), Math.max(0, redondear(limpio - aCuenta)));
  const sindicato = Math.min(redondear((perfil.sindicato ?? 0) / 12), Math.max(0, redondear(limpio - aCuenta - plan)));
  return { salario, base, exceso, trabajador, empresa, tipo, irpf, ss, aCuenta, plan, flexible, sindicato, cuotaEmpresa: suma(empresa), neto: redondear(limpio - aCuenta - plan - sindicato) };
}

export function nomina(bruto, perfil) {
  const ss = cotizacion(bruto, perfil);
  const irpf = retencion(bruto, perfil);
  const flexible = perfil.pension ? 0 : Math.min(perfil.flexible ?? 0, Math.max(0, bruto));
  const limpio = redondear(bruto - flexible - ss.trabajador - irpf.importe);
  const aCuenta = Math.min(irpf.aCuenta, Math.max(0, limpio));
  const plan = perfil.pension ? 0 : Math.min(perfil.plan ?? 0, Math.max(0, redondear(limpio - aCuenta)));
  const sindicato = perfil.pension ? 0 : Math.min(perfil.sindicato ?? 0, Math.max(0, redondear(limpio - aCuenta - plan)));
  const neto = redondear(limpio - aCuenta - plan - sindicato);
  return { bruto, especie: bruto > 0 && !perfil.pension ? (perfil.especie ?? 0) : 0, ss: ss.trabajador, empresa: ss.empresa, tipo: irpf.tipo, irpf: redondear(irpf.importe + aCuenta), aCuenta, plan, flexible, sindicato, neto, mes: neto / 12, paga: recibo(bruto, perfil).neto, extra: perfil.pagas > 12 ? recibo(bruto, perfil, true).neto : 0 };
}

export function conMesNormal(bruto, perfil, mes, extra = 0) {
  if (perfil.pagas === 12) return perfil;
  if (!(mes > 0)) return extra > 0 && bruto > extra * 2 ? { ...perfil, proporcion: (extra * 12) / (bruto - extra * 2) } : perfil;
  const resto = bruto - mes * 12;
  if (resto <= 0) return perfil;
  if (extra > 0 && Math.abs(resto - extra * 2) < 1) return { ...perfil, proporcion: resto / 2 / mes };
  return { ...perfil, proporcion: resto / 2 / mes, unidas: true, fija: extra * 2 < resto ? extra : 0 };
}

export function margenPara(bruto, perfil, porcentaje) {
  let a = -bruto;
  let b = 2e6;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (pasos(Math.max(1, bruto + m), perfil).tipo < porcentaje) a = m;
    else b = m;
  }
  return b;
}

export const soloSueldo = (perfil) => ({ ...perfil, especie: 0, plan: 0, flexible: 0, sindicato: 0, margen: 0 });

export function brutoDesdePaga(paga, perfil, extra = 0) {
  let a = 0;
  let b = paga * perfil.pagas * 2.5 + 1000 + extra * 2;
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if ((extra > 0 && m <= extra * 2) || nomina(m, conMesNormal(m, perfil, 0, extra)).paga < paga) a = m;
    else b = m;
  }
  return Math.round(b);
}
