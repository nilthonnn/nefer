# Papujune: informe de falla y simulador de secuencia

Informe de preparación para el especialista sobre el evento en que los grupos no
arrancaron porque el SCADA no pudo maniobrar algunas celdas de 22,9 kV.

- `index.html`: página única. Trae un simulador del unifilar (6 grupos PCC3300,
  3 buses, DMC 8000 y celdas J05–J40) con 14 pasos y 11 fallas que se pueden activar.
  También tiene las causas probables, el arranque manual, preguntas y respuestas,
  los eventos posibles, observaciones al procedimiento, la prevención y los datos a recoger.
- `herramientas/simtest.cjs`: recorre los 6 escenarios en escritorio y teléfono, y
  comprueba errores y desborde. Se ejecuta con `node docs/papujune-falla/herramientas/simtest.cjs`.

Fuente: procedimiento de operación 5110-ER-003 Rev. 3 y folleto del DMC 8000.
Lo marcado (S) es supuesto y las causas son hipótesis. Queda sujeto a revisión de
los registros del evento y de un ingeniero colegiado.
