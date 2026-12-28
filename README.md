# Bolsillo España

Calcula tu sueldo neto, lo que te queda después de los gastos y cuánto te cuesta la inflación, con datos oficiales de España que se actualizan solos.

Es una web estática, sin compilación. Lo que escribe cada persona no sale de su navegador.

## Archivos

| Archivo | Qué contiene |
| --- | --- |
| `public/index.html`, `public/css/estilo.css` | Página y diseño |
| `public/js/fiscal.js` | Seguridad Social y retención de IRPF, por año |
| `public/js/hipoteca.js` | Cuota, intereses y capital pendiente |
| `public/js/graficas.js`, `public/js/app.js` | Gráficas y funcionamiento de la página |
| `public/datos/` | Datos oficiales. Los escribe el robot: no se editan a mano |
| `scripts/actualizar.mjs` | Consulta las fuentes y guarda lo nuevo |
| `.github/workflows/datos.yml` | Ejecuta el robot dos veces cada mañana |
| `pruebas/` | Comprueba los cálculos |

## Datos automáticos

| Dato | Fuente |
| --- | --- |
| Precios (IPC) por producto y comunidad | INE, tablas 76125, 76128 y 76136 |
| Precio de la vivienda (IPV) | INE, tabla 80270 |
| Euríbor a un año | Banco de España, serie D_1NBAF472 |
| Luz por horas (PVPC) | Red Eléctrica |
| Bombona de butano | BOE |
| Gasolina y gasóleo | Ministerio para la Transición Ecológica |

Si una fuente falla, se conserva el último dato bueno y el error queda en `public/datos/estado.json`.

## Qué hay que revisar cada año

Las reglas del sueldo no se actualizan solas, porque cambian por ley. Cada enero hay que añadir el nuevo año en `REGLAS`, dentro de `public/js/fiscal.js`, y comprobar la escala, los mínimos y los límites con el algoritmo de retenciones de la Agencia Tributaria. También hay que añadir el año en `public/index.html` y en `anioHoy`, dentro de `public/js/app.js`.

El cálculo no cubre los regímenes forales de Navarra y el País Vasco ni la reducción de Ceuta y Melilla.

## Pruebas

`node --test pruebas/*.mjs`

## Publicación

La web está en https://bolsillo-espana.wencescarlos.workers.dev

Cloudflare publica la rama `main` con `npx wrangler deploy`, según `wrangler.jsonc`.
