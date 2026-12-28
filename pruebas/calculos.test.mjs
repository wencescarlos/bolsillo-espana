import test from "node:test";
import assert from "node:assert/strict";
import { nomina, retencion, brutoDesdeNeto } from "../public/js/fiscal.js";
import { cuota, pendiente, capitalMaximo } from "../public/js/hipoteca.js";

const TABLA = [
  [15000, 0, 0], [16000, 0.33, 0], [17000, 2.84, 0], [18004, 5.08, 0], [19000, 7.07, 3.83], [20000, 8.86, 7.03],
  [21000, 10.49, 9.94], [22000, 11.96, 11.56], [23000, 13.06, 12.9], [24000, 13.51, 13.5], [25000, 14.09, 14.08],
  [27500, 15.36, 15.35], [30000, 16.42, 16.41], [35000, 18.08, 18.07], [40000, 19.36, 19.35], [45000, 21.05, 21.04],
  [50000, 22.4, 22.4], [60000, 24.44, 24.43], [70000, 26.64, 26.51], [80000, 28.92, 28.81], [100000, 32.11, 32.02],
];
const perfil = (anio) => ({ anio, situacion: 3, hijos: 0, pagas: 14 });

for (const [i, anio] of [[1, 2026], [2, 2027]])
  test(`retención ${anio} igual a la tabla publicada`, () => {
    for (const fila of TABLA) {
      const { tipo } = retencion(fila[0], perfil(anio));
      assert.ok(Math.abs(tipo - fila[i]) < 0.011, `${fila[0]} €: sale ${tipo} y debe ser ${fila[i]}`);
    }
  });

test("de neto a bruto y vuelta", () => {
  for (const b of [17500, 22000, 30000, 48000, 90000]) {
    const n = nomina(b, perfil(2027)).neto;
    assert.ok(Math.abs(nomina(brutoDesdeNeto(n, perfil(2027)), perfil(2027)).neto - n) < 6, `${b}`);
  }
});

test("hipoteca", () => {
  assert.ok(Math.abs(cuota(150000, 3, 360) - 632.41) < 0.01);
  assert.ok(Math.abs(cuota(120000, 0, 240) - 500) < 1e-9);
  assert.ok(Math.abs(pendiente(150000, 3, 360, 360)) < 0.01);
  assert.ok(Math.abs(cuota(capitalMaximo(800, 2.8, 25), 2.8, 300) - 800) < 1e-6);
});
