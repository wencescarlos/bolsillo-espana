import test from "node:test";
import assert from "node:assert/strict";
import { escala, pasos, nomina, retencion, recibo, brutoDesdePaga } from "../public/js/fiscal.js";
import { edadOrdinaria, jubilacion, netoPension, porcentaje } from "../public/js/pension.js";
import { simular } from "../public/js/simulador.js";
import { AHORRO, autonomica, declaracion, AUTONOMICAS } from "../public/js/renta.js";
import { indemnizacion, calcular, devengo, finiquito, hora } from "../public/js/pagas.js";
import { rebajas } from "../public/js/tramos.js";
import { readFile } from "node:fs/promises";
import { orientativos, GASTOS } from "../public/js/gastos.js";
import { plazo, proyeccion } from "../public/js/ahorro.js";
import { posicion, topeAlquiler } from "../public/js/sociedad.js";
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
import { maximo, simularPlan } from "../public/js/privado.js";
import { valorar, brutoIgual } from "../public/js/ofertas.js";
import { comparar } from "../public/js/comprar.js";
import { gastosCompra, impuesto, ITP } from "../public/js/compra.js";
import { adelantar } from "../public/js/adelantar.js";

test("de neto a bruto y vuelta", () => {
  for (const pagas of [12, 14])
    for (const b of [17500, 22000, 30000, 48000, 90000]) {
      const p = { ...perfil(2027), pagas };
      const n = nomina(b, p).paga;
      assert.ok(Math.abs(nomina(brutoDesdePaga(n, p), p).paga - n) < 0.6, `${b}`);
    }
});

test("los recibos de los meses suman el neto del año", () => {
  for (const pagas of [12, 14])
    for (const b of [17500, 26000, 48000, 90000, 200000]) {
      const p = { ...perfil(2026), pagas };
      const total = recibo(b, p).neto * 12 + (pagas > 12 ? recibo(b, p, true).neto * 2 : 0);
      assert.ok(Math.abs(total - nomina(b, p).neto) < 1, `${b}: ${total}`);
    }
});

test("la declaración con la escala del Estado coincide con la retención", () => {
  for (const b of [25000, 40000, 60000]) {
    const p = perfil(2026);
    assert.ok(Math.abs(declaracion(b, p, "Castilla - La Mancha").total - nomina(b, p).irpf) < b * 0.0002, `${b}`);
  }
});

test("las escalas autonómicas suben siempre", () => {
  assert.equal(Object.keys(AUTONOMICAS).length, 17);
  for (const [c, t] of Object.entries(AUTONOMICAS))
    for (let i = 1; i < t.length; i++) assert.ok(t[i][0] > t[i - 1][0] && t[i][1] > t[i - 1][1], c);
});

test("Ceuta y Melilla retienen un 60 % menos", () => {
  const p = perfil(2026);
  assert.ok(Math.abs(retencion(30000, { ...p, ceutaMelilla: true }).tipo - retencion(30000, p).tipo * 0.4) < 0.011);
});

test("hipoteca", () => {
  assert.ok(Math.abs(cuota(150000, 3, 360) - 632.41) < 0.01);
  assert.ok(Math.abs(cuota(120000, 0, 240) - 500) < 1e-9);
  assert.ok(Math.abs(pendiente(150000, 3, 360, 360)) < 0.01);
  assert.ok(Math.abs(cuota(capitalMaximo(800, 2.8, 25), 2.8, 300) - 800) < 1e-6);
});

const C = { base: 1500, antiguedad: 60, convenio: 120, puesto: 100, variable: 0, fijo: 1200 };
const dia = (t) => Date.parse(`${t}T00:00Z`);

test("pagas extra según el sistema", () => {
  const p = perfil(2026);
  const o = { sistema: "antiguedad", numero: 2, prorrateo: false };
  const r = calcular(C, o, p);
  assert.equal(r.mes, 1780);
  assert.equal(r.extra, 1560);
  assert.equal(r.anual, 1780 * 12 + 3120);
  assert.equal(calcular(C, { ...o, sistema: "fijo" }, p).extra, 1200);
  const q = calcular(C, { ...o, prorrateo: true }, p);
  assert.ok(Math.abs(r.neto * 12 + r.extraNeta * 2 - q.neto * 12) < 0.01);
  const n = { ...p, proporcion: r.extra / r.mes };
  assert.ok(Math.abs(recibo(r.anual, n).salario - 1780) < 0.01 && Math.abs(recibo(r.anual, n, true).salario - 1560) < 0.01);
});

test("devengo de las extras", () => {
  const vieja = dia("2020-01-01");
  const s = devengo(dia("2026-09-30"), vieja, { numero: 2, periodo: "semestral" });
  assert.equal(s[0].parte, 0);
  assert.ok(Math.abs(s[1].parte - 92 / 184) < 1e-9);
  const a = devengo(dia("2026-12-31"), vieja, { numero: 2, periodo: "anual" });
  assert.ok(Math.abs(a[0].parte - 184 / 365) < 1e-9);
  assert.equal(a[1].parte, 1);
  assert.ok(Math.abs(devengo(dia("2026-12-31"), dia("2026-10-01"), { numero: 2, periodo: "semestral" })[1].final - 0.5) < 1e-9);
});

test("finiquito y hora", () => {
  const r = { bruto: 1500, anual: 21000, extra: 1500, tipo: 10, ss: 113.75, netoAnual: 17500 };
  const fecha = dia("2026-06-30");
  const entrada = dia("2024-07-01");
  const D = devengo(fecha, entrada, { numero: 2, periodo: "semestral" });
  const f = finiquito(r, D, { fecha, entrada, disfrutadas: 0, motivo: "improcedente", prorrateo: false });
  assert.equal(f.trabajados, 30);
  assert.equal(f.salario, 1500);
  assert.equal(f.extras, 1500);
  assert.equal(f.meses, 24);
  assert.ok(Math.abs(f.indemnizacion - (21000 / 365) * 66) < 0.01);
  assert.ok(Math.abs(f.vacaciones - (181 / 365) * 1500) < 0.01);
  assert.ok(Math.abs(hora(r, { semana: 40, recargo: 0, horas: 1 }).bruta - 21000 / 1826) < 1e-9);
});

const leer = async (n) => JSON.parse(await readFile(new URL(`../public/datos/${n}.json`, import.meta.url), "utf8"));

test("gastos orientativos razonables", async () => {
  const D = { hogares: await leer("hogares"), ipc: await leer("ipc"), provincias: await leer("provincias") };
  const suma = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const base = { personas: 1, ingresos: 1700, comunidad: "Madrid, Comunidad de", casa: "alquiler", auto: "gasolina", calor: "gas" };
  const uno = orientativos(D, base);
  assert.deepEqual(Object.keys(uno).sort(), GASTOS.map((x) => x[0]).sort());
  assert.ok(suma(uno) > 1100 && suma(uno) < 1900, `${suma(uno)}`);
  assert.ok(suma(orientativos(D, { ...base, personas: 4, ingresos: 3500 })) > suma(uno) * 1.4);
  assert.ok(suma(orientativos(D, { ...base, ingresos: 4000 })) > suma(uno));
  assert.equal(orientativos(D, { ...base, auto: "no" }).gasolina, 0);
  for (const c of Object.keys(D.hogares.comunidades)) for (const personas of [1, 3, 5]) assert.ok(Object.values(orientativos(D, { ...base, comunidad: c, personas })).every((v) => v >= 0 && v < 2000), c);
});

test("ahorro", () => {
  assert.equal(plazo(1200, 0, 100, 0), 12);
  assert.equal(plazo(1000, 2000, 0, 0), 0);
  assert.equal(plazo(1000, 0, 0, 0), Infinity);
  assert.ok(Math.abs(proyeccion(1000, 0, 2, 2, 10).at(-1).real - 1000) < 1e-6);
  assert.equal(proyeccion(0, 100, 0, 0, 2).at(-1).saldo, 2400);
});

test("posición del sueldo", () => {
  const c = [12000, 17000, 24000, 37000, 52000];
  assert.equal(Math.round(posicion(24000, c)), 50);
  assert.equal(Math.round(posicion(52000, c)), 90);
  let antes = 0;
  for (let x = 1000; x < 400000; x += 1000) {
    const p = posicion(x, c);
    assert.ok(p >= antes && p <= 99, `${x}: ${p}`);
    antes = p;
  }
});

test("subida máxima del alquiler", () => {
  const b = { antigua: false, pacto: false, supera: false, irav: 2.32, ipc: 4, hoy: "2026-12-28" };
  assert.equal(topeAlquiler(b).tope, 2);
  assert.equal(topeAlquiler({ ...b, irav: 1.5 }).tope, 1.5);
  assert.equal(topeAlquiler({ ...b, supera: true }).tope, 0);
  assert.equal(topeAlquiler({ ...b, antigua: true }).tope, 2);
  assert.equal(topeAlquiler({ ...b, hoy: "2028-01-01" }).tope, 2.32);
});

test("indemnización por despido", () => {
  const I = (a, b, m = "improcedente") => indemnizacion(36500, dia(a), dia(b), m);
  assert.equal(I("2016-01-01", "2025-12-31").dias, 330);
  assert.equal(I("2016-01-01", "2025-12-31").importe, 33000);
  assert.equal(I("1998-07-01", "2012-04-30").tramos[0].dias, 615);
  assert.equal(I("1998-07-01", "2012-04-30").tramos[1].dias, 8.25);
  assert.equal(I("2004-02-12", "2026-02-11").dias, 720);
  assert.equal(I("1993-02-12", "2026-02-11").dias, 855);
  assert.ok(I("1993-02-12", "2026-02-11").congelada);
  assert.ok(Math.abs(I("1971-01-01", "2026-02-11").importe - (36500 / 12) * 42) < 0.01);
  assert.ok(Math.abs(I("2012-02-12", "2050-01-01").importe - 73000) < 0.01);
  assert.equal(I("2020-01-01", "2025-12-31", "objetivo").importe, 12000);
  assert.ok(Math.abs(I("1990-01-01", "2025-12-31", "objetivo").importe - 36500) < 0.01);
  assert.equal(I("2025-01-01", "2025-12-31", "temporal").importe, 1200);
  assert.equal(I("2020-01-01", "2025-12-31", "voluntaria").importe, 0);
});

test("escalas autonómicas por año y rebajas", () => {
  const p = { anio: 2026, pagas: 14, edad: 35, situacion: 3, hijos: 0, compartidos: true };
  assert.equal(autonomica("Andalucía", 2026)[0][1], 0.0925);
  assert.equal(autonomica("Aragón", 2026)[0][1], 0.095);
  assert.equal(autonomica("Aragón", 2027)[0][1], 0.0925);
  assert.equal(autonomica("Canarias", 2026)[0][0], 14064);
  assert.equal(autonomica("Comunitat Valenciana", 2027).at(-1)[1], 0.2925);
  assert.equal(escala(60000, AHORRO), 1140 + 9240 + 2300);
  for (const c of Object.keys(AUTONOMICAS)) for (const anio of [2026, 2027]) {
    let antes = -1;
    for (let b = 12000; b < 120000; b += 100) {
      const q = { ...p, anio };
      const neto = b - pasos(b, q).ss - declaracion(b, q, c).total;
      assert.ok(neto > antes, `${c} ${anio} ${b}`);
      antes = neto;
    }
    assert.ok(rebajas(30000, { ...p, anio }, c).every(([, v]) => v >= 0 && v < 3000), c);
  }
  const plan = rebajas(40000, p, "Madrid, Comunidad de").find(([t]) => t.startsWith("Aportar"))[1];
  assert.ok(plan > 400 && plan < 480, `${plan}`);
});

test("simulador a futuro", () => {
  const perfil = { anio: 2026, pagas: 12, edad: 35, situacion: 3, hijos: 0, compartidos: true };
  const base = { bruto: 30000, perfil, otros: 0, gastos: 800, casa: 600, tipoCasa: "alquiler", mantener: 60, ahorro: 10000 };
  const cero = { sueldo: 0, precios: 0, alquiler: 0, interes: 0 };
  const mes = nomina(30000, perfil).neto / 12 - 1400;
  const f = (s, p, t = 10) => simular(base, s, p, t).lista.at(-1);
  assert.ok(Math.abs(f(cero, {}).total - (10000 + mes * 120)) < 0.01);
  assert.ok(Math.abs(f({ ...cero, sueldo: 2, precios: 2, alquiler: 2 }, {}).queda - mes) < 0.01);
  assert.ok(Math.abs(f({ ...cero, sueldo: 2, precios: 2, alquiler: 2 }, {}).total - (10000 / 1.02 ** 10 + Array.from({ length: 10 }, (_, i) => (mes * 12) / 1.02 ** (10 - i)).reduce((a, b) => a + b, 0))) < 0.01);
  assert.ok(f({ ...cero, sueldo: 2, precios: 2, alquiler: 2, congelados: true }, {}).queda < mes);
  assert.ok(Math.abs(f(cero, { coche: { en: 2, euros: 5000 } }).total - f(cero, {}).total + 5000) < 0.01);
  assert.ok(Math.abs(f(cero, { recorte: { euros: 100 } }).total - f(cero, {}).total - 12000) < 0.01);
  assert.ok(f(cero, { ascenso: { en: 0, euros: 3000 } }).total > f(cero, {}).total);
  assert.ok(f(cero, { hijo: { en: 0, euros: 250 } }).total < f(cero, {}).total);
  const compra = simular({ ...base, ahorro: 40000 }, cero, { casa: { en: 0, precio: 120000, interes: 3, plazo: 20 } }, 30);
  assert.equal(compra.compra.t, 0);
  assert.ok(Math.abs(compra.lista.at(-1).casa - 120000) < 0.01);
  assert.ok(Math.abs(compra.lista.at(-1).vivienda - 60) < 0.01);
  assert.ok(simular(base, cero, { casa: { en: 0, precio: 150000, interes: 3, plazo: 20 } }, 30).compra.t > 0);
});

test("pensión de jubilación", () => {
  assert.equal(porcentaje(14.9), 0);
  assert.equal(porcentaje(15), 50);
  assert.ok(Math.abs(porcentaje(16) - 52.28) < 1e-9);
  assert.equal(porcentaje(37), 100);
  assert.ok(porcentaje(36.9) < 100);
  assert.equal(edadOrdinaria(35, 11), 65);
  assert.equal(edadOrdinaria(35, 5), 67);
  assert.equal(edadOrdinaria(60, 32.5), 66);
  const base = { edad: 60, cotizados: 33.5, antes: 24000, sueldoEn: () => 24000, precios: 0, este: 2026 };
  const J = jubilacion(base);
  assert.equal(J.ordinaria, 65);
  assert.ok(Math.abs(J.reguladora - (2000 * 6) / 7) < 0.01);
  assert.ok(Math.abs(J.mes - (2000 * 6) / 7) < 0.01);
  assert.ok(Math.abs(J.anual - 24000) < 0.01);
  assert.ok(Math.abs(jubilacion({ ...base, cuando: -24 }).recorte - 21) < 1e-9);
  assert.ok(Math.abs(jubilacion({ ...base, cotizados: 36, cuando: -24 }).recorte - 19) < 1e-9);
  assert.ok(Math.abs(jubilacion({ ...base, cuando: 24 }).mes - J.mes * 1.08) < 0.01);
  assert.ok(!jubilacion({ ...base, cotizados: 20, cuando: -12 }).puede);
  assert.ok(jubilacion({ ...base, cotizados: 5 }).derecho === false);
  const alta = jubilacion({ ...base, antes: 90000, sueldoEn: () => 90000 });
  assert.ok(alta.topada && alta.mes >= 3481 && alta.mes < 3520);
  assert.equal(jubilacion({ ...base, antes: 8000, sueldoEn: () => 8000 }).mes, 1019);
  assert.ok(jubilacion({ ...base, precios: 3 }).reguladora < J.reguladora);
  const joven = { edad: 35, cotizados: 11, antes: 24000, sueldoEn: () => 24000, precios: 0, este: 2026 };
  const medio = jubilacion({ ...joven, ritmo: 0.5 });
  assert.equal(medio.ordinaria, 67);
  assert.ok(Math.abs(medio.total - 27) < 0.01);
  assert.ok(medio.mes < jubilacion(joven).mes * 0.75);
  assert.ok(jubilacion({ ...joven, ritmo: 0.9 }).total > 38);
  const perfil = { anio: 2027, pagas: 14, edad: 67, situacion: 3, hijos: 0, compartidos: true };
  assert.equal(netoPension(14266, perfil), 14266);
  assert.ok(netoPension(24000, perfil) > 19500 && netoPension(24000, perfil) < 21500);
});

test("plan de pensiones: límites y comparación con un fondo", () => {
  const perfil = { anio: 2026, pagas: 14, edad: 40, situacion: 3, hijos: 0, compartidos: true };
  assert.equal(maximo(26000, perfil).total, 1500);
  assert.equal(maximo(26000, perfil, 500).total, 2750);
  assert.equal(maximo(26000, perfil, 1400).total, 2975);
  assert.equal(maximo(50000, perfil, 3000).total, 4500);
  assert.equal(maximo(90000, perfil, 500).total, 2000);
  assert.equal(maximo(120000, perfil, 8500).total, 1500);
  assert.ok(maximo(5000, perfil).porSueldo && maximo(5000, perfil).total < 1500);
  const base = { faltan: 20, cobro: 1, aporta: 1000, rentabilidad: 5, comision: 0, comisionFondo: 0, precios: 0, trabajando: (t, menos) => 0.3 * (30000 - menos), jubilado: (k, extra) => 0.3 * extra };
  const R = simularPlan(base);
  const capital = 1000 * ((1.05 ** 20 - 1) / 0.05) * 1.05;
  assert.ok(Math.abs(R.final - capital) < 0.01);
  assert.ok(Math.abs(R.neto - capital * 0.7) < 0.01);
  assert.ok(Math.abs(R.rinde - 5) < 0.001);
  assert.ok(Math.abs(R.fondo.final - capital * 0.7) < 0.01);
  assert.ok(R.nuevo > R.fondo.total && R.empate === null);
  const quieto = simularPlan({ ...base, rentabilidad: 0 });
  assert.ok(Math.abs(quieto.nuevo - quieto.fondo.total) < 0.01 && Math.abs(quieto.nuevo - quieto.quieto) < 0.01);
  const caro = simularPlan({ ...base, comision: 1.5 });
  assert.ok(caro.empate > 0 && caro.empate < 1.5);
  const igualado = simularPlan({ ...base, comision: 1.5, comisionFondo: caro.empate });
  assert.ok(Math.abs(igualado.nuevo - igualado.fondo.total) < 0.01);
  const largo = simularPlan({ ...base, cobro: 10, precios: 2, saldo: 5000 });
  assert.ok(Math.abs(largo.rinde - (1.05 / 1.02 - 1) * 100) < 0.001);
  assert.ok(largo.neto > largo.nuevo);
});

test("comparar trabajos", () => {
  const perfil = { anio: 2026, pagas: 14, edad: 35, situacion: 3, hijos: 0, compartidos: true };
  const A = { bruto: 30000, comunidad: "Madrid, Comunidad de", horas: 40, ir: 50, extras: 0, gastos: 1500 };
  const a = valorar(A, perfil);
  assert.ok(Math.abs(a.queda - (a.neto + a.renta - 50 - 1500)) < 1e-9);
  assert.ok(Math.abs(valorar({ ...A, extras: 100 }, perfil).queda - a.queda - 100) < 1e-9);
  assert.ok(Math.abs(brutoIgual(A, perfil, a.queda) - 30000) < 5);
  assert.ok(brutoIgual({ ...A, gastos: 1700 }, perfil, a.queda) > 32400);
  assert.ok(valorar({ ...A, horas: 35 }, perfil).hora > a.hora);
  assert.ok(valorar({ ...A, comunidad: "País Vasco" }, perfil).foral);
});

test("comprar o alquilar", () => {
  const base = { precio: 200000, entrada: 200000, interes: 3, plazo: 30, alquiler: 0, compra: 0, venta: 0, mantener: 0, casaSube: 0, alquilerSube: 0, gana: 0 };
  const quieto = comparar(base);
  assert.ok(quieto.lista.every((x) => Math.abs(x.compra - 200000) < 0.01 && Math.abs(x.alquila - 200000) < 0.01));
  const conRenta = comparar({ ...base, alquiler: 1000 });
  assert.ok(Math.abs(conRenta.lista[10].compra - 320000) < 0.01);
  assert.equal(conRenta.cruce, 1);
  const banco = comparar({ ...base, entrada: 40000, interes: 0 });
  assert.ok(Math.abs(banco.lista[30].compra - 200000) < 0.01 && Math.abs(banco.lista[30].alquila - 200000) < 0.01);
  const real = { ...base, entrada: 57000, compra: 10, venta: 4, mantener: 1.5, casaSube: 2, alquilerSube: 2, gana: 3, alquiler: 830 };
  const R = comparar(real);
  assert.ok(R.lista[1].compra < R.lista[1].alquila);
  const barato = comparar({ ...real, alquiler: 500 });
  assert.ok((barato.cruce ?? 99) > R.cruce);
  assert.ok((comparar({ ...real, gana: 6 }).cruce ?? 99) > R.cruce);
});

test("impuestos al comprar", () => {
  assert.equal(impuesto(ITP["Madrid, Comunidad de"], 200000), 12000);
  assert.equal(impuesto(ITP["Cataluña"], 900000), 93000);
  assert.equal(impuesto(ITP["Cataluña"], 800000), 82000);
  assert.equal(impuesto(ITP["Asturias, Principado de"], 400000), 36000);
  assert.equal(impuesto(ITP["Castilla y León"], 300000), 25000);
  const nueva = gastosCompra({ precio: 250000, comunidad: "Madrid, Comunidad de", nueva: true });
  assert.equal(nueva.tributos, 26875);
  assert.ok(Math.abs(nueva.total - 29125) < 150);
  assert.equal(gastosCompra({ precio: 100000, comunidad: "Ceuta", nueva: true }).tributos, 3000);
  assert.equal(gastosCompra({ precio: 100000, comunidad: "Galicia", tipo: 3 }).tributos, 3000);
});

test("adelantar hipoteca", () => {
  const R = adelantar({ debe: 100000, interes: 3, meses: 240, extra: 10000 });
  assert.ok(Math.abs(R.cuota - cuota(100000, 3, 240)) < 1e-9);
  assert.ok(R.porPlazo.ahorra > R.porCuota.ahorra && R.porCuota.ahorra > 0);
  assert.ok(Math.abs(pendiente(90000, 3, R.porPlazo.meses, R.porPlazo.meses)) < 0.01);
  assert.ok(Math.abs(cuota(90000, 3, R.porPlazo.meses) - R.cuota) < 0.001);
  assert.ok(Math.abs(R.porCuota.ahorra - R.intereses * 0.1) < 0.01);
  assert.ok(Math.abs(adelantar({ debe: 100000, interes: 3, meses: 240, extra: 10000, comision: 2 }).porPlazo.ahorra - R.porPlazo.ahorra + 200) < 1e-6);
  const cero = adelantar({ debe: 100000, interes: 0, meses: 100, extra: 10000 });
  assert.ok(Math.abs(cero.porPlazo.meses - 90) < 1e-9 && Math.abs(cero.porPlazo.ahorra) < 1e-6);
  assert.equal(adelantar({ debe: 5000, interes: 3, meses: 24, extra: 10000 }).porPlazo.meses, 0);
});

test("el bruto se deduce de lo que llega en todo el año", async () => {
  const { brutoDesdeNeto } = await import("../public/js/datos.js");
  const p = { anio: 2026, pagas: 14, proporcion: 1, edad: 35, situacion: 3, hijos: 0, hijosMenores3: 0, compartidos: true, discapacidad: 0, temporal: false, ceutaMelilla: false };
  for (const bruto of [18000, 26000, 48000, 90000]) {
    const { neto } = nomina(bruto, p);
    assert.ok(Math.abs(nomina(brutoDesdeNeto(neto, p), p).neto - neto) < 1);
  }
});

test("los puntos se ponen solos y no cambian la cifra", async () => {
  const { conPuntos, duda } = await import("../public/js/cifras.js");
  const casos = [["90000", "90.000"], ["90.0000", "900.000"], ["2.00", "200"], ["1.444,61", "1.444,61"], ["1444,", "1.444,"], ["0500", "500"], ["0", "0"], [",5", "0,5"], ["", ""], ["1234567", "1.234.567"]];
  for (const [a, b] of casos) assert.equal(conPuntos(a), b);
  assert.equal(conPuntos("4.", "."), "4,");
  assert.equal(conPuntos("1.444.", "."), "1.444,");
  assert.ok(duda(900000, false) && duda(90000, true) && duda(1700, false));
  assert.ok(!duda(90000, false) && !duda(26000, false) && !duda(1700, true) && !duda(0, false));
});

test("lo cobrado en especie y el plan de empresa acercan el neto a una nómina real", () => {
  const p = { anio: 2026, pagas: 14, proporcion: 1, edad: 40, situacion: 3, hijos: 1, hijosMenores3: 0, compartidos: true, discapacidad: 0, temporal: false, ceutaMelilla: false };
  const sin = nomina(80000, p);
  const con = nomina(80000, { ...p, especie: 600, plan: 900 });
  assert.ok(con.tipo > sin.tipo && con.aCuenta > 0 && con.plan === 900);
  assert.ok(Math.abs(80000 - con.ss - con.irpf - con.plan - con.neto) < 0.01);
  assert.ok(Math.abs(con.paga * 12 + con.extra * 2 - con.neto) < 1);
  assert.deepEqual(nomina(80000, { ...p, especie: 0, plan: 0 }), sin);
  assert.equal(nomina(0, { ...p, especie: 600, plan: 900 }).neto, 0);
  assert.equal(nomina(20000, { ...p, pension: true, especie: 600, plan: 900 }).neto, nomina(20000, { ...p, pension: true }).neto);
  assert.ok(nomina(3000, { ...p, especie: 0, plan: 9000 }).neto >= 0);
  const a = declaracion(80000, p, "Andalucía").total;
  assert.ok(declaracion(80000, { ...p, plan: 900 }, "Andalucía").total < a && declaracion(80000, { ...p, especie: 600 }, "Andalucía").total > a);
});

test("la retribución flexible no paga IRPF pero cotiza, y la cuota sindical solo cambia la declaración", () => {
  const p = { anio: 2026, pagas: 14, proporcion: 1, edad: 35, situacion: 3, hijos: 0, hijosMenores3: 0, compartidos: true, discapacidad: 0, temporal: false, ceutaMelilla: false };
  const nada = nomina(40000, p);
  const flex = nomina(40000, { ...p, flexible: 2400 });
  assert.equal(flex.ss, nada.ss);
  assert.ok(flex.irpf < nada.irpf && flex.neto > nada.neto - 2400);
  assert.ok(Math.abs(40000 - flex.flexible - flex.ss - flex.irpf - flex.neto) < 0.01);
  assert.ok(Math.abs(flex.paga * 12 + flex.extra * 2 - flex.neto) < 1);
  const sind = nomina(40000, { ...p, sindicato: 240 });
  assert.equal(sind.tipo, nada.tipo);
  assert.ok(Math.abs(nada.neto - sind.neto - 240) < 0.01);
  assert.ok(declaracion(40000, { ...p, sindicato: 240 }, "Andalucía").total < declaracion(40000, p, "Andalucía").total);
  assert.ok(nomina(1000, { ...p, flexible: 24000, sindicato: 5000 }).neto >= -100);
  assert.ok(Math.abs(nomina(brutoDesdePaga(2000, { ...p, flexible: 2400, sindicato: 240 }), { ...p, flexible: 2400, sindicato: 240 }).paga - 2000) < 1);
});

test("con el bruto de un mes normal, el resto del año va aparte y el total no cambia", async () => {
  const { conMesNormal } = await import("../public/js/fiscal.js");
  const p = { anio: 2026, pagas: 14, proporcion: 1, edad: 35, situacion: 3, hijos: 0, hijosMenores3: 0, compartidos: true, discapacidad: 0, temporal: false, ceutaMelilla: false };
  const q = conMesNormal(50000, p, 2800);
  const n = nomina(50000, q);
  assert.equal(recibo(50000, q).salario, 2800);
  assert.ok(Math.abs(recibo(50000, q, true).salario - (50000 - 2800 * 12)) < 0.02);
  assert.equal(n.neto, nomina(50000, p).neto);
  assert.ok(Math.abs(n.paga * 12 + n.extra - n.neto) < 1);
  assert.equal(conMesNormal(50000, p, 5000), p);
  assert.equal(conMesNormal(50000, p, 0), p);
});

test("la paga extra propia se separa del mes normal y de las variables", async () => {
  const { conMesNormal, brutoDesdePaga } = await import("../public/js/fiscal.js");
  const p = { anio: 2026, pagas: 14, proporcion: 1, edad: 35, situacion: 3, hijos: 0, hijosMenores3: 0, compartidos: true, discapacidad: 0, temporal: false, ceutaMelilla: false };
  const q = conMesNormal(50000, p, 2800, 1500);
  const r = (t) => recibo(50000, q, t);
  assert.equal(r("fija").salario, 1500);
  assert.ok(Math.abs(r("variables").salario - (50000 - 2800 * 12 - 3000)) < 0.02);
  assert.ok(Math.abs(r().neto * 12 + r("fija").neto * 2 + r("variables").neto - nomina(50000, p).neto) < 1);
  const solo = conMesNormal(50000, p, 0, 1500);
  assert.equal(recibo(50000, solo, true).salario, 1500);
  assert.ok(Math.abs(recibo(50000, solo).salario - 47000 / 12) < 0.02);
  const b = brutoDesdePaga(2000, p, 1500);
  assert.ok(Math.abs(nomina(b, conMesNormal(b, p, 0, 1500)).paga - 2000) < 0.1);
  assert.equal(conMesNormal(50000, p, 2800, 9000).fija, 0);
});

test("la simulación de 2027 parte de lo cobrado en 2026 y solo cuenta lo que se ha escrito", async () => {
  const { repartir, proyectar, margenDeEmpresa, ajusteRenta } = await import("../public/js/proximo.js");
  const variables = { horas: 4000, formacion: 500, pluses: 0, comisiones: 0, beneficios: 3000, otros: 0 };
  const a = repartir({ bruto: 50000, mes: 2800, extra: 1500, pagas: 14, variables });
  assert.equal(a.suelto, 50000 - 2800 * 12 - 3000 - 7500);
  assert.equal(a.sobra, 0);
  const igual = proyectar(a, variables, { subida: 0, cambios: {} });
  assert.ok(Math.abs(igual.total - (50000 - a.suelto)) < 0.01);
  const b = proyectar(a, variables, { subida: 10, cambios: { horas: 0.5 } });
  assert.ok(Math.abs(b.mes - 3080) < 1e-6 && Math.abs(b.extra - 1650) < 1e-6);
  assert.ok(Math.abs(b.variables.horas - 2200) < 1e-6 && b.variables.beneficios === 3000);
  assert.equal(repartir({ bruto: 20000, mes: 2800, extra: 1500, pagas: 14, variables }).total, 2800 * 12 + 3000 + 7500);
  const c = repartir({ bruto: 28000, mes: 0, extra: 0, pagas: 14, variables: { horas: 0 } });
  assert.ok(Math.abs(c.mes - 2000) < 1e-6 && Math.abs(c.extra - 2000) < 1e-6);
  const p = { anio: 2027, pagas: 14, edad: 35, situacion: 3, hijos: 0, hijosMenores3: 0, compartidos: true, discapacidad: 0, temporal: false, ceutaMelilla: false };
  const { margenPara } = await import("../public/js/fiscal.js");
  const d = proyectar(a, variables, { subida: 0, cambios: { horas: 0, formacion: 0, beneficios: 0 } });
  const margen = margenDeEmpresa(a, d, variables);
  assert.ok(Math.abs(margen - (4000 + 500 + 3000 + a.suelto)) < 0.01);
  const con = nomina(d.total, { ...p, margen });
  assert.equal(con.tipo, nomina(50000, p).tipo);
  assert.ok(Math.abs(con.irpf - (d.total * con.tipo) / 100) < 0.01);
  assert.ok(ajusteRenta(d.total, { ...p, margen }, "Castilla - La Mancha").devuelve > 1000);
  assert.ok(Math.abs(ajusteRenta(d.total, p, "Castilla - La Mancha").devuelve) < 100);
  assert.ok(Math.abs(nomina(40000, { ...p, margen: margenPara(40000, p, 25) }).tipo - 25) < 0.02);
});

test("la página cambia de año sola y avisa si faltan las reglas nuevas", async () => {
  const { periodo, deAnio } = await import("../public/js/anios.js");
  const { REGLAS, ULTIMAS_REGLAS } = await import("../public/js/fiscal.js");
  const en = (f) => Object.values(periodo(new Date(f)));
  assert.deepEqual(en("2026-12-30T12:00"), [2026, 2026, 2027]);
  assert.deepEqual(en("2027-03-01T12:00"), [2027, 2026, 2027]);
  assert.deepEqual(en("2027-10-01T12:00"), [2027, 2027, 2028]);
  assert.deepEqual(en("2031-02-01T12:00"), [2031, 2030, 2031]);
  assert.equal(deAnio({ 2026: "a", 2027: "b" }, 2030), "b");
  assert.deepEqual([REGLAS[2028].tipos.mei, REGLAS[2028].empresa.mei, REGLAS[2029].tipos.mei], [0.18, 0.92, 0.2]);
  assert.deepEqual([REGLAS[2028].solidaridad, REGLAS[2032].solidaridad, REGLAS[2045].solidaridad], [[1.6, 1.75, 2.04], [2.52, 2.75, 3.21], [5.5, 6, 7]]);
  assert.equal(!!REGLAS[ULTIMAS_REGLAS].provisional, false);
  assert.equal(REGLAS[ULTIMAS_REGLAS + 1].provisional, true);
  const p = { pagas: 14, edad: 35, situacion: 3, hijos: 0, hijosMenores3: 0, compartidos: true, discapacidad: 0, temporal: false, ceutaMelilla: false };
  for (const anio of [2028, 2035, 2050]) assert.ok(nomina(30000, { ...p, anio }).neto > 20000);
});

test("los meses reales de un año suman el total y se separan en fijo, extra y variables", async () => {
  const { mesesReales } = await import("../public/js/proximo.js");
  const puntuales = Array.from({ length: 12 }, (_, i) => (i === 2 ? [["beneficios", 3000]] : []));
  const base = { total: 50000, mes: 2800, extra: 1500, puntuales, tipos: Array.from({ length: 12 }, (_, i) => 20 + i) };
  const suma = (l, k) => l.reduce((a, m) => a + m[k], 0);
  const sin = mesesReales({ ...base, reales: Array(12).fill(0) });
  assert.ok(Math.abs(suma(sin, "bruto") - 50000) < 0.01);
  assert.deepEqual([sin[0].tipo, sin[11].tipo, sin[5].extra, sin[2].bonos[0][1]], [20, 31, 1500, 3000]);
  const reales = [2800, 3500, 6000, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const con = mesesReales({ ...base, reales });
  assert.ok(Math.abs(suma(con, "bruto") - 50000) < 0.01);
  assert.deepEqual([con[0].media, con[1].media, con[2].bonos[0][1]], [0, 700, 3000]);
  assert.ok(con.every((m) => Math.abs(m.base + m.extra + m.media + m.bonos.reduce((a, x) => a + x[1], 0) - m.bruto) < 0.01));
});

test("la copia solo admite archivos propios y quita lo que no sea texto normal", async () => {
  const { leerCopia } = await import("../public/js/copia.js");
  assert.equal(leerCopia("hola"), null);
  assert.equal(leerCopia('{"tipo":"otra","datos":{"campos":{},"radios":{}}}'), null);
  assert.equal(leerCopia('{"tipo":"bolsillo-espana","datos":null}'), null);
  const c = leerCopia(JSON.stringify({ tipo: "bolsillo-espana", fecha: "2026-12-30", recordar: true, datos: { campos: { cantidad: "50.000", "g-casa": "<img src=x onerror=alert(1)>" }, radios: { modo: "bruto" }, proximo: { mios: "x" } } }));
  assert.equal(c.datos.campos.cantidad, "50.000");
  assert.ok(!/[<>]/.test(c.datos.campos["g-casa"]));
  assert.deepEqual([c.fecha, c.recordar, c.datos.proximo], ["2026-12-30", true, undefined]);
});

test("el IRPF de la empresa sube con las variables y el fijo justo deja la declaración a cero", async () => {
  const { curva, curvaDeEmpresa, encajar, sujetoPara, tipoJusto } = await import("../public/js/tipos.js");
  const perfil = { anio: 2026, pagas: 14, edad: 35, situacion: 3, hijos: 0, hijosMenores3: 0, compartidos: true, discapacidad: 0, temporal: false, ceutaMelilla: false };
  const fijos = Array(12).fill(3000);
  const total = (l) => l.reduce((a, v) => a + v, 0);
  const quieto = curva({ sujetos: fijos, fijos, perfil });
  assert.ok(Math.max(...quieto) - Math.min(...quieto) < 0.03);
  assert.ok(Math.abs(quieto[0] - nomina(36000, perfil).tipo) < 0.02);
  const sujetos = fijos.map((v, i) => v + (i % 2 ? 1500 : 300));
  const sube = curva({ sujetos, fijos, perfil });
  assert.ok(sube.every((t, i) => !i || t >= sube[i - 1] - 0.02) && sube[11] > sube[0] + 5);
  const retenido = total(sujetos.map((s, i) => (s * sube[i]) / 100));
  assert.ok(Math.abs(retenido - nomina(total(sujetos), perfil).irpf) < 15);
  assert.ok(Math.abs(nomina(sujetoPara(25, perfil), perfil).tipo - 25) < 0.02);
  assert.equal(curva({ sujetos, fijos, perfil, enero: 22 })[0], 22);
  const encaje = encajar(curvaDeEmpresa({ sujetos, fijos, perfil, enero: 18, diciembre: 30 }).tipos, 18, 30);
  assert.ok(encaje.every((t, i) => t >= 17.99 && t <= 30.01 && (!i || t >= encaje[i - 1] - 1e-9)));
  const encima = curva({ sujetos, fijos, perfil, enero: 26, encima: true });
  assert.ok(encima.every((t, i) => !i || t >= encima[i - 1] - 0.02) && encima[2] > 26 && encima[11] > curva({ sujetos, fijos, perfil, enero: 26 })[11]);
  assert.deepEqual(curvaDeEmpresa({ sujetos, fijos, perfil, enero: 26, diciembre: encima[11] }).modo, { alDia: true, encima: true });
  assert.ok(Math.abs(encaje[0] - 18) < 1e-9 && Math.abs(encaje[11] - 30) < 1e-9);
  const cuadra = encajar(curvaDeEmpresa({ sujetos, fijos, perfil, enero: 18, diciembre: 30, retenido: total(sujetos) * 0.22 }).tipos, 18, 30, sujetos, total(sujetos) * 0.22);
  assert.ok(Math.abs(cuadra[0] - 18) < 1e-6 && Math.abs(cuadra[11] - 30) < 1e-6 && cuadra.every((t, i) => !i || t >= cuadra[i - 1] - 1e-9));
  assert.ok(Math.abs(total(sujetos.map((v, i) => (v * cuadra[i]) / 100)) - total(sujetos) * 0.22) < 0.5);
  const cobro = curva({ sujetos, fijos, perfil, enero: 26, porCobro: true, puntuales: [0, 0, 4000, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
  assert.ok(Math.abs(cobro[1] - 26) < 0.05 && cobro[2] > 26.3);
  const caso = { total: total(sujetos), perfil, sujetos };
  const j = tipoJusto(caso, "Castilla - La Mancha");
  assert.ok(j.fijo >= j.justo && j.fijo >= j.deEmpresa && j.fijo < Math.max(j.justo, j.deEmpresa) + 0.11);
  assert.ok(Math.max(...curva({ sujetos, fijos, perfil, enero: j.fijo })) <= j.fijo + 0.02);
  assert.ok(Math.abs((total(sujetos) * j.justo) / 100 - declaracion(total(sujetos), perfil, "Castilla - La Mancha").total) < 0.01);
});

test("la declaración separa lo que devuelve cada cosa y la conjunta", async () => {
  const { desgloseRenta } = await import("../public/js/declara.js");
  const { conjunta } = await import("../public/js/renta.js");
  const { pasos } = await import("../public/js/fiscal.js");
  const c = "Castilla - La Mancha";
  const perfil = { anio: 2026, pagas: 14, edad: 35, situacion: 2, hijos: 1, hijosMenores3: 0, compartidos: true, discapacidad: 0, temporal: false, ceutaMelilla: false, sindicato: 200, plan: 600 };
  const sujetos = Array(12).fill(6000);
  const caso = { total: 72000, perfil, sujetos, tipos: Array(12).fill(28) };
  const r = desgloseRenta(caso, c, 0);
  assert.ok(Math.abs(r.sindicato - 200 * 0.45) < 0.01 && Math.abs(r.plan - 600 * 0.45) < 0.01);
  assert.ok(Math.abs(r.ahorro - (3400 * 0.45 + 1200 * 0.19)) < 0.01);
  assert.ok(Math.abs(r.retenido - r.limpia + r.sindicato + r.plan + r.ahorro - r.devuelve) < 0.01);
  assert.ok(!desgloseRenta(caso, c, 40000).compensa && conjunta(72000, perfil, c, 40000).pareja > 4000);
  assert.equal(desgloseRenta(caso, c, null).juntos, null);
  const madre = desgloseRenta({ ...caso, perfil: { ...perfil, situacion: 1, compartidos: false } }, c, 0, true);
  assert.ok(Math.abs(madre.ahorro - 2150 * 0.45) < 0.01);
  const tipo = (bruto, m145) => pasos(bruto, { ...perfil, m145 }).tipo;
  assert.equal(tipo(72000, 2), tipo(72000, 3));
  assert.ok(tipo(17500, 3) > tipo(17500, 2));
});

test("detecta si la paga extra entra en noviembre o en julio", async () => {
  const { cuandoExtras, mesesReales } = await import("../public/js/proximo.js");
  const reales = [2800, 2800, 2800, 2800, 2800, 4300, 2800, 2800, 2800, 2800, 4400, 2850];
  assert.deepEqual(cuandoExtras(reales, 2800, 1500), [5, 10]);
  assert.deepEqual(cuandoExtras(Array(12).fill(0), 2800, 1500), [5, 11]);
  assert.deepEqual(cuandoExtras([...reales.slice(0, 5), 2800, 4300, ...reales.slice(7, 10), 2800, 4300], 2800, 1500), [6, 11]);
  const l = mesesReales({ total: 36750, mes: 2800, extra: 1500, puntuales: Array(12).fill([]), reales, extras: [5, 10] });
  assert.deepEqual([l[10].extra, l[10].media, l[11].extra, l[11].media], [1500, 100, 0, 50]);
});

test("el seguro médico tributa solo por lo que pasa del límite de cada persona", async () => {
  const { repartoSeguro } = await import("../public/js/seguro.js");
  const r = repartoSeguro({ precio: 60, empresa: 1, tuyos: 2 });
  assert.deepEqual([r.todo, r.tributa, r.libre, r.libreTuyo, r.mensual], [2160, 660, 1500, 1000, 120]);
  assert.equal(repartoSeguro({ precio: 40, empresa: 1, tuyos: 3 }).tributa, 0);
  const d = repartoSeguro({ precio: 60, empresa: 1, tuyos: 1, discapacidad: 2 });
  assert.deepEqual([d.tributa, d.libreTuyo], [0, 720]);
  assert.equal(repartoSeguro({ precio: 60, empresa: 0, tuyos: 0 }).todo, 0);
});

test("el panel calcula la subida que iguala los precios y los casos de prueba", async () => {
  const { brutoParaNeto, probar, sueldosYPrecios } = await import("../public/js/panel.js");
  const perfil = { anio: 2026, pagas: 14, edad: 35, situacion: 3, hijos: 0, compartidos: true };
  const N = nomina(30000, perfil);
  const b = brutoParaNeto(N.neto * 1.04, 30000, perfil);
  assert.ok(Math.abs(nomina(b, perfil).neto - N.neto * 1.04) < 5);
  assert.ok(b > 31200);
  const base = { bruto: 30000, escrito: 30000, perfil, otros: 100, gastos: 1000 };
  const A = probar(base);
  assert.ok(Math.abs(A.queda - (N.neto / 12 + 100 - 1000)) < 0.01);
  assert.equal(A.compra, 0);
  const B = probar({ ...base, precios: 10 });
  assert.ok(Math.abs(B.gastas - 1100) < 0.01);
  assert.ok(Math.abs(B.compra - (1 / 1.1 - 1) * 100) < 0.01);
  const T = [2019, 2020, 2021].flatMap((a) => [1, 2, 3, 4].map((t) => `${a}-T${t}`));
  const R = sueldosYPrecios(T.map((t) => [t, 2000]), T.flatMap((t) => [2, 1, 0].map((x) => [`${t.slice(0, 4)}-${String(+t.slice(-1) * 3 - x).padStart(2, "0")}`, t < "2021" ? 100 : 110])));
  assert.equal(R.sueldos.at(-1)[1], 100);
  assert.ok(Math.abs(R.precios.at(-1)[1] - 110) < 0.001);
});

test("el buscador entiende preguntas normales", async () => {
  const { encontrar } = await import("../public/js/buscar.js");
  const primera = (t) => encontrar(t)[0]?.[1];
  assert.equal(primera("me van a despedir"), "despido");
  assert.equal(primera("euríbor"), "hipoteca");
  assert.equal(primera("subir el alquiler"), "subida-alquiler");
  assert.equal(primera("jubilación"), "pension");
  assert.equal(primera("renta conjunta"), "declaracion");
  assert.equal(encontrar("zzzz").length, 0);
  assert.equal(encontrar("").length, 6);
});

test("en Ceuta y Melilla la curva mensual también lleva la rebaja", async () => {
  const { curva } = await import("../public/js/tipos.js");
  const perfil = { anio: 2026, pagas: 14, edad: 35, situacion: 3, hijos: 0, compartidos: true, ceutaMelilla: true };
  const sujetos = Array(12).fill(3000);
  const tipos = curva({ sujetos, fijos: sujetos, perfil });
  const tipo = nomina(36000, perfil).tipo;
  assert.ok(tipos.every((t) => Math.abs(t - tipo) < 0.05));
});

test("ningún identificador de la página se repite", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((x) => x[1]);
  assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
});

test("lo que te queda cuenta todos los gastos una sola vez", async () => {
  const { loQueQueda } = await import("../public/js/portada.js");
  const { GASTOS } = await import("../public/js/gastos.js");
  const gastos = Object.fromEntries(GASTOS.map(([k], i) => [k, i + 1]));
  const total = Object.values(gastos).reduce((a, b) => a + b, 0);
  const Q = loQueQueda(gastos, 1000);
  assert.equal(Q.gasta, total);
  assert.equal(Q.queda, 1000 - total);
});

test("la página precarga todos los módulos", async () => {
  const { readFile, readdir } = await import("node:fs/promises");
  const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
  const hay = (await readdir(new URL("../public/js/", import.meta.url))).filter((x) => x.endsWith(".js") && x !== "vigia.js").sort();
  assert.deepEqual([...html.matchAll(/modulepreload" href="js\/([^"]+)"/g)].map((x) => x[1]).sort(), hay);
});

test("la retención coincide con las tablas publicadas", () => {
  const P = (anio) => ({ anio, pagas: 14, edad: 35, situacion: 3, hijos: 0, compartidos: true });
  assert.deepEqual([15000, 16000, 17000, 18004].map((b) => nomina(b, P(2026)).tipo), [0, 0.33, 2.84, 5.08]);
  assert.deepEqual([15000, 16000, 17000, 18004].map((b) => nomina(b, P(2027)).tipo), [0, 0, 0, 0]);
});

test("los datos guardados pierden los ejemplos y conservan lo propio", async () => {
  const { sinEjemplos } = await import("../public/js/migrar.js");
  const base = { campos: { cantidad: "40.000", edad: "45", entrada: "2010-06-14", cotizados: "21", ahorrado: "3.000", precio: "190.000", aporte: "57.000", "co-alquiler": "790", "of-b-bruto": "44.000", "pp-aporta": "1.500", meta: "25.000", "g-casa": "700", "g-comida": "240" }, mios: ["casa"], datos: { hechos: ["sueldo", "lugar", "familia", "trabajo"], tipo: "bruto", cada: "anio" } };
  const s = sinEjemplos(base, new Date("2026-12-30"));
  assert.deepEqual([s.campos["g-casa"], s.campos["g-comida"], s.campos.ahorrado, s.campos.precio, s.campos["co-alquiler"], s.campos["of-b-bruto"], s.campos.cotizados], ["700", "", "", "", "", "", ""]);
  assert.deepEqual([s.campos.cantidad, s.campos.meta, s.campos.entrada, s.datos.tipo], ["40.000", "25.000", "2010-06-14", "bruto"]);
  assert.equal(sinEjemplos({ ...base, campos: { ...base.campos, cotizados: "18" } }).campos.cotizados, "18");
  assert.equal(sinEjemplos({ ...base, datos: { hechos: ["ahorro"] } }).campos.ahorrado, "3.000");
  assert.equal(sinEjemplos(s), s);
});

test("cada apartado dice qué le falta", async () => {
  const { queFalta, PIDE } = await import("../public/js/falta.js");
  assert.deepEqual(queFalta("simulador", (k) => k === "sueldo" || k === "lugar"), ["familia", "cotizados", "gastos", "ahorro"]);
  assert.deepEqual(queFalta("energia", () => false), []);
  assert.ok(Object.keys(PIDE).every((k) => !queFalta(k, () => true).length));
});

test("préstamo personal", async () => {
  const { prestamo, adelantarPrestamo } = await import("../public/js/prestamo.js");
  const { tae } = await import("../public/js/hipoteca.js");
  const P = prestamo({ importe: 10000, interes: 8, meses: 60 });
  assert.ok(Math.abs(P.cuota - 202.76) < 0.01);
  assert.ok(Math.abs(P.tae - ((1 + 0.08 / 12) ** 12 - 1) * 100) < 1e-6);
  const caro = prestamo({ importe: 10000, interes: 8, meses: 60, apertura: 2, seguro: 10 });
  assert.ok(caro.tae > P.tae + 2);
  assert.ok(Math.abs(caro.coste - P.coste - 200 - 600) < 1e-6);
  assert.ok(Math.abs(tae(1000, [...Array(11).fill(0), 1100]) - 10) < 1e-6);
  assert.equal(prestamo({ importe: 1200, interes: 0, meses: 12 }).tae, 0);
  const antes = adelantarPrestamo({ importe: 10000, interes: 8, meses: 60, extra: 2000, pagadas: 24 });
  assert.equal(antes.comision, 1);
  assert.ok(antes.porPlazo.ahorra > antes.porCuota.ahorra);
  assert.equal(adelantarPrestamo({ importe: 10000, interes: 8, meses: 60, extra: 2000, pagadas: 48 }).comision, 0.5);
});

test("hipoteca fija, variable y mixta", async () => {
  const { calcularOferta, empate } = await import("../public/js/ofertas-hipoteca.js");
  const { resumen, plan, pendiente } = await import("../public/js/hipoteca.js");
  const base = { capital: 150000, anios: 25, hoy: 3, luego: 3 };
  const fija = { ...base, clase: "fija", interes: 3.5 };
  const variable = { ...base, clase: "variable", diferencial: 0.5 };
  const r = resumen(150000, 3.5, 25);
  for (const x of [fija, variable, { ...base, clase: "mixta", interes: 3.5, fijos: 10, diferencial: 0.5 }]) {
    const R = calcularOferta(x);
    assert.ok(Math.abs(R.total - r.total) < 1e-4);
    assert.ok(Math.abs(R.tae - ((1 + 0.035 / 12) ** 12 - 1) * 100) < 1e-6);
  }
  assert.ok(Math.abs(empate(fija, variable) - 3) < 1e-6);
  assert.ok(empate({ ...fija, seguros: 300 }, variable) > 3);
  assert.ok(calcularOferta({ ...variable, luego: 6 }).mayor > calcularOferta(fija).mayor);
  const P = plan({ capital: 150000, meses: 300, tipo: () => 3.5 });
  assert.equal(P.debe.length, 26);
  assert.ok(Math.abs(P.debe[10] - pendiente(150000, 3.5, 300, 120)) < 1e-4);
});

test("ahorros para comprar una casa", async () => {
  const { loNecesario, precioPorAhorro, precioPorSueldo } = await import("../public/js/necesitas.js");
  const { cuota } = await import("../public/js/hipoteca.js");
  const gasto = (precio, prestamo) => gastosCompra({ precio, comunidad: "Aragón", nueva: false, prestamo });
  const R = loNecesario({ precio: 200000, presta: 80, muebles: 5000, colchon: 3000, gasto });
  assert.ok(Math.abs(R.entrada - 40000) < 1e-6);
  assert.ok(Math.abs(R.total - 48000 - gasto(200000, true).total) < 1e-6);
  const p = precioPorAhorro({ ahorros: R.total, presta: 80, muebles: 5000, colchon: 3000, gasto });
  assert.ok(Math.abs(p - 200000) < 1);
  assert.equal(precioPorAhorro({ ahorros: 500, presta: 80, gasto }), 0);
  const s = precioPorSueldo({ neto: 2000, cuotas: 100, interes: 3, anios: 30, presta: 80 });
  assert.ok(Math.abs(cuota(s * 0.8, 3, 360) - 600) < 1e-6);
});

test("los miles escritos con punto no se toman por decimales", async () => {
  const { conMiles, conPuntos } = await import("../public/js/cifras.js");
  assert.equal(conPuntos(conMiles("180,000"), ""), "180.000");
  assert.equal(conPuntos(conMiles("1.250,000"), ""), "1.250.000");
  assert.equal(conPuntos(conMiles("180,50"), ""), "180,50");
});
