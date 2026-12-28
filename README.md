# Bolsillo España

Calcula tu sueldo neto, lo que te queda después de los gastos y cuánto te cuesta la inflación, con datos oficiales de España que se actualizan solos.

Es una web estática, sin compilación. Lo que escribe cada persona no sale de su navegador.

## Archivos

| Archivo | Qué contiene |
| --- | --- |
| `public/index.html`, `public/css/estilo.css` | Página y diseño |
| `public/js/fiscal.js` | Seguridad Social y retención de IRPF, por año |
| `public/js/renta.js` | Escalas y mínimos del IRPF de cada comunidad, y estimación de la declaración |
| `public/js/nomina.js` | Nómina, tramos, impuestos, subida de sueldo y prestaciones |
| `public/js/gastos.js` | Gasto medio de un hogar como el tuyo |
| `public/js/ahorro.js` | Ahorro, metas y proyección |
| `public/js/pagas.js` | Pagas extra, finiquito y precio de la hora |
| `public/js/hipoteca.js` | Cuota, intereses y capital pendiente |
| `public/js/mapa.js`, `public/js/territorio.js` | Contornos y datos de las 50 provincias, Ceuta y Melilla |
| `public/js/pais.js` | Indicadores de España y comparación con la Unión Europea |
| `public/js/graficas.js`, `public/js/app.js` | Gráficas y funcionamiento de la página |
| `public/datos/` | Datos oficiales. Los escribe el robot: no se editan a mano |
| `scripts/actualizar.mjs` | Consulta las fuentes y guarda lo nuevo |
| `scripts/semilla.json` | Precio de la vivienda y alquiler por provincia, que no se actualizan solos |
| `.github/workflows/datos.yml` | Ejecuta el robot dos veces cada mañana |
| `pruebas/` | Comprueba los cálculos |

## Datos automáticos

| Dato | Fuente |
| --- | --- |
| Precios (IPC) por producto y comunidad | INE, tablas 76125, 76128 y 76136 |
| Precio de la vivienda (IPV) | INE, tabla 80270 |
| Paro, actividad, PIB, población, sueldos, compraventas, hipotecas y turismo | INE |
| Gasto de los hogares | INE, Encuesta de Presupuestos Familiares, tablas 73779, 73781, 73806, 73809, 73992 y 75412 |
| España y la Unión Europea, y gasto público por funciones | Eurostat |
| Euríbor a un año | Banco de España, serie D_1NBAF472 |
| Luz por horas (PVPC) | Red Eléctrica |
| Bombona de butano | BOE |
| Gasolina y gasóleo | Ministerio para la Transición Ecológica |

Si una fuente falla, se conserva el último dato bueno y el error queda en `public/datos/estado.json`.

## Qué hay que revisar cada trimestre

El Ministerio de Vivienda publica el valor tasado por provincia cada tres meses. Hay que copiarlo en `scripts/semilla.json`. El alquiler parte del último nivel provincial del Ministerio y se actualiza con el índice del INE.

## Qué hay que revisar cada año

Las reglas del sueldo no se actualizan solas, porque cambian por ley. Cada enero hay que añadir el nuevo año en `REGLAS`, dentro de `public/js/fiscal.js`, y comprobar la escala, los mínimos y los límites con el algoritmo de retenciones de la Agencia Tributaria. También hay que añadir el año en `public/index.html` y en `anioHoy`, dentro de `public/js/app.js`.

También cambian cada año las escalas y los mínimos autonómicos, en `public/js/renta.js`, y los límites del paro, en `public/js/nomina.js`. Ahora están los de 2026.

El cálculo no cubre los regímenes forales de Navarra y el País Vasco.

## Pruebas

`node --test pruebas/*.mjs`

## Gastos orientativos

Parten del gasto medio nacional de cada partida, en dinero de verdad y sin alquileres imputados. Se ajustan por el tamaño del hogar, por su nivel de ingresos y, con la mitad de peso, por la comunidad. Después se actualizan con el IPC de cada partida. El gas, el butano y el coche usan la media de quien sí los paga. El alquiler sale del precio medio por metro de la comunidad y de una superficie de 55 a 100 m².

## Mapa

Límites provinciales: Instituto Geográfico Nacional (CC BY 4.0), a través de es-atlas. Países vecinos: Natural Earth.

## Publicación

La web está en https://bolsillo-espana.wencescarlos.workers.dev

Cloudflare publica la rama `main` con `npx wrangler deploy`, según `wrangler.jsonc`.
