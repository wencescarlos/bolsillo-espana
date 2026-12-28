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
