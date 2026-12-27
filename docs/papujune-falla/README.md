# Papujune: informe de falla y simulador de secuencia

Informe de preparación para el especialista sobre el evento en que los grupos no
arrancaron porque el SCADA no pudo maniobrar algunas celdas de 22,9 kV.

- `index.html`: página única. Trae un simulador del unifilar (6 grupos PCC3300,
  3 buses, DMC 8000 y celdas J05–J40) con 14 pasos y 11 fallas que se pueden activar.
  También tiene las causas probables, el arranque manual, preguntas y respuestas,
  los eventos posibles, observaciones al procedimiento, la prevención y los datos a recoger.
- `herramientas/simtest.cjs`: recorre los 6 escenarios en escritorio y teléfono, y
  comprueba errores y desborde. Se ejecuta con `node docs/papujune-falla/herramientas/simtest.cjs`.
- `operacion-dmc.html`: guía de operación y arranque manual.
- `hmi-dmc8000.html`: simulador del DMC 8000 con 13 lecciones; `auditoria-simulador.md` lleva sus
  no conformidades y lo que falta confirmar en la planta.
- `manual-pcc3300.html`: el manual de servicio del PCC3300 explicado en español, capítulo por
  capítulo, con la ruta de alarmas y un glosario. No es la traducción literal.
- `manual-dmc8000.html`: el DMC 8000 explicado en español desde el folleto, el procedimiento y sus
  capturas, con comprobador del estado de espera. El manual oficial no está disponible.

Fuente: procedimiento de operación 5110-ER-003 Rev. 3 y folleto del DMC 8000.
Lo marcado (S) es supuesto y las causas son hipótesis. Queda sujeto a revisión de
los registros del evento y de un ingeniero colegiado.
