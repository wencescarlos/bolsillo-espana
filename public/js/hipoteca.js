export function cuota(capital, interes, meses) {
  if (!(capital > 0) || !(meses > 0)) return 0;
  const i = interes / 1200;
  return Math.abs(i) < 1e-9 ? capital / meses : (capital * i) / (1 - (1 + i) ** -meses);
}

export function resumen(capital, interes, anios) {
  const meses = anios * 12;
  const c = cuota(capital, interes, meses);
  return { cuota: c, total: c * meses, intereses: Math.max(0, c * meses - capital) };
}

export function pendiente(capital, interes, meses, pagados) {
  const c = cuota(capital, interes, meses);
  const i = interes / 1200;
  if (Math.abs(i) < 1e-9) return capital - c * pagados;
  return capital * (1 + i) ** pagados - c * (((1 + i) ** pagados - 1) / i);
}

export function capitalMaximo(cuotaMaxima, interes, anios) {
  const i = interes / 1200;
  const n = anios * 12;
  return Math.abs(i) < 1e-9 ? cuotaMaxima * n : (cuotaMaxima * (1 - (1 + i) ** -n)) / i;
}

export function tae(recibe, pagos) {
  if (!(recibe > 0) || pagos.reduce((a, b) => a + b, 0) <= recibe) return 0;
  const valor = (r) => pagos.reduceRight((a, p) => (a + p) / (1 + r), 0);
  let a = 0;
  let b = 1;
  for (let i = 0; i < 70; i++) {
    const m = (a + b) / 2;
    if (valor(m) > recibe) a = m;
    else b = m;
  }
  return ((1 + (a + b) / 2) ** 12 - 1) * 100;
}

export function plan({ capital, meses, tipo }) {
  const cuotas = [];
  const debe = [capital];
  const intereses = [];
  let saldo = capital;
  let interes = 0;
  let c = 0;
  for (let m = 0; m < meses; m++) {
    if (m % 12 === 0) {
      interes = Math.max(0, tipo(m / 12));
      c = cuota(saldo, interes, meses - m);
      intereses.push(0);
    }
    const parte = (saldo * interes) / 1200;
    intereses[intereses.length - 1] += parte;
    saldo = Math.max(0, saldo + parte - c);
    cuotas.push(c);
    if ((m + 1) % 12 === 0 || m === meses - 1) debe.push(m === meses - 1 ? 0 : saldo);
  }
  return { cuotas, debe, intereses, total: cuotas.reduce((a, b) => a + b, 0) };
}

export function tablaAnual(P, formato) {
  const filas = P.intereses.map((i, t) => `<tr><th scope="row">${t + 1}</th><td>${formato(i)}</td><td>${formato(P.debe[t] - P.debe[t + 1])}</td><td>${formato(P.debe[t + 1])}</td></tr>`).join("");
  return `<table><thead><tr><th scope="col">Año</th><th scope="col">Intereses</th><th scope="col">Devuelves</th><th scope="col">Te queda</th></tr></thead><tbody>${filas}</tbody></table>`;
}
