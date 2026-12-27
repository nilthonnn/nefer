# Auditoría del simulador DMC 8000

Se comparó `hmi-dmc8000.html` con el procedimiento 5110-ER-003 Rev. 3, el manual del
PCC3300 (0900-0670) y las fotos del tablero. (S) = supuesto.

## No conformidades levantadas

| N.º | Requisito | Qué hacía el simulador | Corrección |
|---|---|---|---|
| 1 | 4.1, paso 10: si fallan los dos interruptores del par 1, el DMC lo inhibe de nuevo y libera el par 2 | Se quedaba esperando sin fin | Libera el par siguiente; lección 10 nueva |
| 2 | 4.1, pasos 17 y 21: si falla el par 2 o el 3, el DMC lo inhibe y abre su enlace | El enlace quedaba cerrado | Abre 52-03-SG012 o SG013 y la secuencia sigue |
| 3 | 4.1, paso 24: al menos 2 grupos funcionando | Aceptaba carga con un solo grupo | Rechaza la carga y descuenta puntos |
| 4 | Un enlace no tiene sincronizador | El DMC podía cerrarlo con tensión a ambos lados | No cierra y da alarma |
| 5 | Las celdas de 22,9 kV tampoco sincronizan | Se podían unir dos islas vivas | Rechaza la celda y descuenta puntos |
| 6 | «Gen Bus Ready» indica una barra lista | Seguía encendida después de disparar el par | Se apaga y da alarma |
| 7 | Los botones deben responder | La pantalla se redibujaba durante el clic: algunos se perdían y los mensajes se borraban | Solo se redibuja lo que cambia |
| 8 | No inventar rótulos | Q1002A salía como dato del tablero | Marcado (S) |
| 9 | Alcance pedido | Incluía el bloqueo G1-G2 | Retirado |
| 10 | Manual del PCC3300, §7.2.2: ángulo, tensión, frecuencia y secuencia dentro de ventana durante 0,5 s | El sincronismo era solo un temporizador, y el 1457 daba por fuera de ventana 0,6 Hz cuando el límite de fábrica es 1 Hz | Se calcula con las reglas y ajustes de fábrica del manual; vista Sincronismo y lección 11 |
| 11 | La lección 4 no debe provocar errores | Pedía tomar carga antes de que GE5 cerrara: sobrecarga | Espera a que GE5 cierre |

## Por confirmar en sitio

- La Tabla 01 llama J07 al acoplador 52-07; la secuencia lo llama J12. El simulador usa J12.
- La Tabla 02 describe 52-01-G5 y 52-02-G6 como «GE3 / GE4, bus 2». Parece un error de copia: el simulador usa GE5 / GE6, bus 3.
- Ajustes de sincronismo de cada PCC3300: se usan los de fábrica (±5 %, 1 Hz, ±15°, 0,5 s; 1457 a 120 s).
- Potencia de cada grupo: 833 kW (S), 5 MW entre 6. Leer la placa.
- Carga en kW de J05, J06, J07, J21 y J39 (S).
- Cuánto espera el DMC antes de dar por fallido un par: 15 s (S).
- Q516 como alimentación del PC A516, y número del interruptor de medición de GE5 y GE6 (S).
