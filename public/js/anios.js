export function periodo(hoy) {
  const actual = Math.max(2026, hoy.getFullYear());
  const antes = Math.max(2026, hoy.getMonth() >= 9 ? actual : actual - 1);
  return { actual, antes, despues: antes + 1 };
}

const P = periodo(new Date());
export const ACTUAL = P.actual;
export const ANTES = P.antes;
export const DESPUES = P.despues;

export function deAnio(tabla, anio) {
  const hay = Object.keys(tabla).map(Number).filter((a) => a <= anio);
  return tabla[hay.length ? Math.max(...hay) : Math.min(...Object.keys(tabla).map(Number))];
}

export function ponAnios(raiz = document) {
  const cual = { antes: ANTES, despues: DESPUES };
  for (const x of raiz.querySelectorAll("[data-anio]")) {
    if (x.tagName === "INPUT") x.value = cual[x.dataset.anio];
    else x.textContent = cual[x.dataset.anio];
  }
}
