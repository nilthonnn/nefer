# Papujune: informe de falla y simulador de secuencia

Informe de preparación para el especialista sobre el evento del 26/12/2026: el primer grupo
quedó listo 1 h 29 min después de salir la red, con la alarma de comunicación entre el DMC y
el SCADA activa casi todo ese tiempo.

- `index.html`: página única. Trae un simulador del unifilar (6 grupos PCC3300,
  3 buses, DMC 8000 y celdas J05–J40) con 14 pasos y 11 fallas que se pueden activar.
  La sección «El registro» trae la línea de tiempo leída en las fotos del Event Log y del
  Alarm History del DMC, con los tramos que faltan. También tiene las causas probables, el arranque manual, preguntas y respuestas,
  los eventos posibles, observaciones al procedimiento, la prevención y los datos a recoger.
- `herramientas/simtest.cjs`: recorre los 6 escenarios en escritorio y teléfono, y
  comprueba errores, desborde y el gráfico del registro. Se ejecuta con `node docs/papujune-falla/herramientas/simtest.cjs`.
- `operacion-dmc.html`: guía de operación y arranque manual.
- `hmi-dmc8000.html`: simulador del DMC 8000 con 13 lecciones; `auditoria-simulador.md` lleva sus
  no conformidades y lo que falta confirmar en la planta.
- `manual-pcc3300.html`: el manual de servicio del PCC3300 explicado en español, capítulo por
  capítulo, con la ruta de alarmas y un glosario. No es la traducción literal.
- `manual-dmc8000.html`: el DMC 8000 explicado en español desde el folleto, el procedimiento y sus
  capturas, y fotos de la pantalla real, con comprobador del estado de espera. El manual oficial no está disponible.

Fuente: procedimiento de operación 5110-ER-003 Rev. 3, folleto del DMC 8000, manual del
PCC3300 y fotos de la pantalla del DMC del 27/12/2026 (no se guardan aquí).
Lo marcado (S) es supuesto y las causas son hipótesis. Queda sujeto a revisión de
los registros del evento y de un ingeniero colegiado.
