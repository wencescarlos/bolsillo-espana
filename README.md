# Bolsillo España

Para quien trabaja en una empresa en España. Calcula tu sueldo neto, lo que te queda después de los gastos y cuánto te cuesta la inflación, con datos oficiales que se actualizan solos.

Es una web estática, sin compilación. Lo que escribe cada persona no sale de su navegador.

## Archivos

| Archivo | Qué contiene |
| --- | --- |
| `public/index.html`, `public/css/estilo.css` | Página y diseño |
| `public/js/fiscal.js` | Seguridad Social y retención de IRPF, por año |
| `public/js/renta.js` | Escalas y mínimos del IRPF de cada comunidad, y estimación de la declaración |
| `public/js/nomina.js` | Nómina, tramos, impuestos, subida de sueldo y prestaciones |
| `public/js/tramos.js` | Gráficas de los tramos, rebajas del IRPF y tramos del ahorro |
| `public/js/despido.js` | Indemnización por despido y finiquito |
| `public/js/flujo.js` | Flujo del sueldo, calendario de impuestos y carrera de precios |
| `public/js/cifras.js` | Pone los puntos al escribir y avisa si un sueldo parece raro |
| `public/js/datos.js` | Preguntas para poner los datos y resumen de «Mis datos» |
| `public/js/anios.js` | Qué año toca. La simulación pasa al siguiente cada 1 de octubre |
| `public/js/copia.js` | Guarda y carga una copia de los datos en un archivo |
| `public/js/portada.js` | Gráficos del desglose en la portada |
| `public/js/proximo.js` | Simulación de 2027 a partir de lo cobrado en 2026 |
| `public/js/falta.js` | Qué datos necesita cada apartado. Si falta alguno, lo pide en lugar de calcular |
| `public/js/migrar.js` | Quita los valores de ejemplo de los datos guardados con versiones antiguas |
| `public/js/panel.js` | Panel: resumen, nómina, economía de España y decisiones |
| `public/js/buscar.js` | Buscador de preguntas |
| `public/js/seguro.js` | Parte del seguro médico de empresa que tributa y lo que ahorra |
| `public/js/declara.js` | Lo que devuelve Hacienda y por qué: sindicato, plan, conjunta y modelo 145 |
| `public/js/tipos.js` | IRPF que calcula la empresa cada mes y tipo fijo que deja la declaración a cero |
| `public/js/meses.js` | Gráfica de los 12 meses |
| `public/js/vistas.js` | Portada, temas y paso de un apartado a otro |
| `public/js/vigia.js` | Recarga la página si se ha cargado a medias |
| `public/js/animar.js` | Animaciones |
| `public/js/informe.js`, `public/js/pdf.js` | Informe en PDF, creado en el navegador. Usa `public/fuentes/informe*` |
| `public/js/gastos.js` | Gasto medio de un hogar como el tuyo |
| `public/js/ahorro.js` | Ahorro, metas y proyección |
| `public/js/sociedad.js` | Comparación de sueldos, municipios, condiciones de vida, alquiler y población |
| `public/js/pagas.js` | Pagas extra, cálculo de la indemnización y el finiquito, y precio de la hora |
| `public/js/pension.js` | Pensión de jubilación |
| `public/js/ofertas.js` | Comparador de dos trabajos |
| `public/js/compra.js` | Impuestos y gastos de comprar en cada comunidad |
| `public/js/adelantar.js` | Adelantar hipoteca: menos años o menos cuota |
| `public/js/necesitas.js` | Ahorros que hacen falta para comprar y precio máximo según ahorros e ingresos |
| `public/js/ofertas-hipoteca.js` | Comparación de hipoteca fija, variable y mixta con distintos euríbor |
| `public/js/prestamo.js` | Préstamo personal: cuota, TAE, comparación y pago anticipado |
| `public/js/comprar.js` | Comprar o alquilar una casa |
| `public/js/privado.js` | Plan de pensiones privado: límites, IRPF y comparación con un fondo |
| `public/js/simulador.js` | Simulador a futuro, con planes y escenarios |
| `public/js/hipoteca.js` | Cuota, intereses, TAE, cuadro anual y capital pendiente |
| `public/js/mapa.js`, `public/js/territorio.js` | Contornos y datos de las 50 provincias, Ceuta y Melilla |
| `public/js/pais.js` | Indicadores de España y comparación con la Unión Europea |
| `public/js/graficas.js`, `public/js/app.js` | Gráficas y funcionamiento de la página |
| `public/datos/` | Datos oficiales. Los escribe el robot: no se editan a mano |
| `scripts/actualizar.mjs` | Consulta las fuentes y guarda lo nuevo |
| `scripts/xls.mjs` | Lee el fichero de Excel con los precios de las gasolineras |
| `scripts/municipios.mjs` | Renta de los municipios y distritos. Se renueva una vez al mes |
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
| Sueldos por edad, oficio, estudios y sector | INE, tablas 28186, 28187, 28189, 28191, 36829, 36846 y 36847 |
| Condiciones de vida y empleo | INE, tablas 9972, 9990, 9997, 60162, 60264, 49146, 6063, 6064, 65319, 65326, 65328, 65334 y 65340 |
| Índice de alquileres (IRAV) | INE, tabla 72975 |
| Población futura | INE, tabla 36643 |
| Renta por municipio y distrito | INE, Atlas de distribución de renta de los hogares |
| España y la Unión Europea, y gasto público por funciones | Eurostat |
| Euríbor a un año | Banco de España, serie D_1NBAF472 |
| Interés de las hipotecas nuevas | INE, series HPT64406, HPT64407 y HPT64408 |
| Luz por horas (PVPC) | Red Eléctrica |
| Bombona de butano | BOE |
| Gasolina y gasóleo | Ministerio para la Transición Ecológica |

Si una fuente falla, se conserva el último dato bueno y el error queda en `public/datos/estado.json`.

## Qué hay que revisar cada trimestre

El Ministerio de Vivienda publica el valor tasado por provincia cada tres meses. Hay que copiarlo en `scripts/semilla.json`. El alquiler parte del último nivel provincial del Ministerio y se actualiza con el índice del INE.

## Qué hay que revisar cada año

El límite del 2 % en la subida de los alquileres termina el 31 de diciembre de 2027. Está en `topeAlquiler`, dentro de `public/js/sociedad.js`.

La página cambia de año sola. Si faltan las reglas de un año, usa las últimas publicadas, sube las cuotas que la ley ya fija para los años siguientes (MEI y solidaridad) y avisa en la portada. Para poner las definitivas basta con añadir el año en `REGLAS`, dentro de `public/js/fiscal.js` y comprobar la escala, los mínimos y los límites con el algoritmo de retenciones de la Agencia Tributaria. El aviso desaparece solo.

También cambian cada año las escalas y los mínimos autonómicos, en `public/js/renta.js`, y los límites del paro, en `public/js/nomina.js`. Las escalas nuevas de cada año están en `TIPOS`, `LIMITES` y `NUEVAS`. Las aprobadas en diciembre de 2026 hay que comprobarlas cuando salgan en su boletín oficial, y falta la rebaja de medio punto que Madrid prevé aprobar en 2027.

Las cuantías de las pensiones están en `CUANTIAS`, dentro de `public/js/pension.js`. Cambian cada enero. En ese archivo están también los recortes por adelantar la jubilación.

La indemnización por despido está en `indemnizacion`, dentro de `public/js/pagas.js`. El Gobierno ha anunciado una reforma: si se aprueba, hay que revisarla.

La TAE media de los préstamos al consumo está escrita en el apartado `prestamo` de `public/index.html`, con su mes. También el tope del 22 %, que cambiará cuando se apruebe el reglamento del Real Decreto-ley 44/2026.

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

## Licencia y aviso

El código tiene licencia MIT, en `LICENSE`. No cubre los datos, el mapa ni la letra, que tienen sus propias condiciones.

Los cálculos son orientativos y no tienen valor oficial. El aviso legal está en la página. La letra Archivo usa la licencia SIL OFL 1.1, en `public/fuentes/OFL.txt`. Los datos pertenecen a los organismos que se citan en la página.
