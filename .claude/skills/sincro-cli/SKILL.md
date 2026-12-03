---
name: sincro-cli
description: Evaluar desde la terminal el cierre de un grupo electrógeno contra la red o la barra (IEEE 1547-2018), revisar ajustes de desacople y leer/decodificar Modbus GenComm de DSE8610/DSE8660 MKII con la CLI `sincro` de movil/sincro-dmc8000. Úsala cuando haya que dar o verificar un veredicto de sincronismo, armar tramas Modbus FC03 para un DeepSea, decodificar respuestas capturadas o comparar ajustes 27/59/81 con la referencia, sin abrir la app.
---

# CLI `sincro` (sincronismo grupo–red)

Misma lógica que la PWA (`src/domain/`): la CLI y la app no pueden dar veredictos distintos.

## Preparar (una vez por sesión)
```bash
cd movil/sincro-dmc8000 && npm ci && npm run build:cli
node bin/sincro.mjs ayuda
```

## Reglas para agentes
- Use siempre `--json` y lea `codigo`: **0** bien · **1** error de uso o de datos (el mensaje dice qué falta) · **2** bloquea («no cerrar» o ajuste más permisivo que la referencia).
- Un código 2 es un resultado, no un fallo: infórmelo como «no cerrar» con las comprobaciones en `✖`.
- Nunca invente medidas para completar un comando. Si faltan, pídalas.
- La CLI **solo calcula**: no envía órdenes al controlador ni cierra interruptores.
- Lecturas por Modbus: la frecuencia llega en pasos de 0.1 Hz. Repita el aviso de `datos.avisos` al usuario y pida confirmar el deslizamiento en el sincronoscopio.
- Los ajustes de desacople de referencia (IEEE 1547 Cat II) son un **supuesto** hasta tener los de la distribuidora.

## Comandos
| Tarea | Comando |
|---|---|
| Ventana que corresponde | `sincro ventana --kva 800 --json` |
| Veredicto con medidas a mano | `sincro cierre --kva 800 --v-gen 482 --v-red 480 --f-gen 60.1 --f-red 60 --fase 5 --t-cierre 60 --json` (agregue `--rotacion-distinta` si el secuencímetro no coincide) |
| Comparar ajustes de desacople | `sincro desacople --uv1 0.7/10 --uf1 58.5/300 --json` (valor/segundos; sin opciones muestra la referencia) |
| Mapa GenComm verificado | `sincro equipos --equipo dse8610 --json` |
| Tramas a enviar | `sincro tramas --equipo dse8610 --esclavo 10 --json` |
| Decodificar respuestas | `sincro decodificar --equipo dse8610 --esclavo 10 --trama "0A 03 B4 …" --trama "0A 03 2C …" --json` |
| Lectura + veredicto | lo anterior más `--kva --fase --t-cierre` |

`dse8610` compara grupo contra barra común; `dse8660` compara barra contra red. Las `--trama` van en el mismo orden que `tramas`.

## Flujo típico
1. `tramas` → el técnico (o una herramienta Modbus) envía cada petición y copia la respuesta en hexadecimal.
2. `decodificar … --kva … --fase … --t-cierre …` → lectura, avisos y veredicto.
3. Si sale 2, informe cada comprobación `bloquea` con su valor y su límite.

Sin argumentos, `node bin/sincro.mjs` abre un modo interactivo (`salir` para terminar).
