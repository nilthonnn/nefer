# Pruebas de la CLI `sincro`

## Plan
| Archivo | Qué cubre | Casos |
|---|---|---|
| `src/tests/cli.test.ts` | Cada comando, códigos de salida 0/1/2, mensajes de error, paridad con el dominio, flujo completo con un DSE8610 simulado (`respuestaLectura`), CRC malo, rotación no informada, aviso de resolución de frecuencia, partición de líneas del REPL | 9 |
| `scripts/probar-cli.mjs` | La CLI compilada como subproceso: ayuda, «no cerrar» con salida 2 y JSON, error a stderr con salida 1, trama exacta del DSE8610 esclavo 10, REPL por stdin | 5 |

Escenario de campo simulado: técnico en un CAT 800 kW con DSE8610 MKII, esclavo 10 → `tramas` → respuestas del
controlador → `decodificar` con kVA, ángulo y tiempo de cierre → veredicto. Se verifica con 3° (cierra, salida 0) y 30° (no cerrar, salida 2).

## Resultados (03/12/2026)
- `npm test`: 68 de 68 (9 de la CLI).
- `npm run test:cli`: 5 de 5 escenarios por subproceso.

## Hallazgo
La prueba de flujo completo mostró que GenComm entrega la frecuencia en pasos de 0.1 Hz: 60.05 Hz se lee 60.0.
Se agregó `avisoResolucionFrecuencia` al dominio; lo muestran la CLI (`datos.avisos`) y la pantalla Modbus.

## No cubierto
Lectura por puerto serie real (la CLI no abre puertos: decodifica lo que se capture con otra herramienta).
