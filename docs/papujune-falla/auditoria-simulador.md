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
| 12 | 4.1, pasos 8 y 10: la prioridad de Gen Bus se preestablece en el HMI | El orden 1-2-3 estaba fijo en la lógica y no se podía cambiar | Orden configurable desde el HMI y el SCADA, prioridad 0, vista Prioridades y lección 12 |
| 13 | Capturas del SCADA: existe la señal «Transformer Nº 1 is Energized» | Solo estaban la Nº 2 y la Nº 3: el par 1 no podía volver si otro par arrancaba primero | Señal agregada en SCADA y HMI |
| 14 | Manual del PCC3300, §7.6 y Apéndice B: prioridad de grupos por demanda de carga | No estaba | Laboratorio aparte y lección 13; los umbrales coinciden con la figura 138 |
| 15 | No presentar supuestos como datos | El nivel Technician para cambiar prioridades salía como dato, y la prioridad se citaba en la pág. 7 | Marcado (S); el texto está en la pág. 6 y la pantalla en la 7 |

## Por confirmar en sitio

- La Tabla 01 llama J07 al acoplador 52-07; la secuencia lo llama J12. El simulador usa J12.
- La Tabla 02 describe 52-01-G5 y 52-02-G6 como «GE3 / GE4, bus 2». Parece un error de copia: el simulador usa GE5 / GE6, bus 3.
- Ajustes de sincronismo de cada PCC3300: se usan los de fábrica (±5 %, 1 Hz, ±15°, 0,5 s; 1457 a 120 s).
- Potencia de cada grupo: 833 kW (S), 5 MW entre 6. Leer la placa.
- Carga en kW de J05, J06, J07, J21 y J39 (S).
- Cuánto espera el DMC antes de dar por fallido un par: 15 s (S).
- Cómo se cambia la prioridad de Gen Bus (HMI o solo SCADA), con qué nivel, y si vale con la secuencia en marcha (S).
- Orden de las otras dos barras cuando el SCADA elige una con «Priority Genbus Selection Command»: conservan su orden (S).
- Prioridad 0: en la captura sale con «Genbus 2 not available» y el enlace SG012 sin estado. Puede ponerla el operador o el propio DMC.
- Si los PCC3300 tienen la opción MLD (pantallas Paralleling/Basic Setup 7/9 a 9/9).
- Estado de espera del DMC: la foto del 27/12 muestra SCADA, Auto-Soft Closed Transition, Off y Generator Bus 1, como pide la
  pág. 2. Las capturas de la pág. 7 muestran otra cosa (Manual, Gen Bus 2 en prioridad 0 y J24 cerrado).
- Barra inferior de la pantalla real: Oneline, Generator Summary, AC Metering, Trending, System Control, Load Demand, Event Log,
  Alarm History, Scheduler y Generator Report. El simulador todavía usa nombres propios en español.
- El registro del 26/12 muestra a GE2 y GE1 abriendo 1 s después de cerrar, con J08 abierto. El simulador no reproduce ese caso:
  falta el código de falla de cada PCC3300.
- Nivel de combustible de GE2: la captura de la pág. 7 marca 3276 %, valor propio de un sensor o cable en falla (S).
- Etiquetas de los interruptores de GE3 a GE6: la pág. 7 dice 52-03-G3 a 52-06-G6; el procedimiento, 52-01-G3 a 52-02-G6.
- Q516 como alimentación del PC A516, y número del interruptor de medición de GE5 y GE6 (S).
