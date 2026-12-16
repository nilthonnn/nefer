---
name: informe-grupo-electrogeno
description: Generar o revisar el informe técnico de grupo electrógeno (secciones 1–8 del formato en papel) desde la placa confirmada, lo leído en el panel y lo que hizo el técnico, en la app de actas de campo.
---

# Informe técnico de grupo electrógeno

Textos y estructura: `MANT.modelo.FORMATO.informe`; modelo `MANT.modelo.informe()`.

1. **Encabezado**: cliente, dirección, O/T, fecha. Cuadro EQUIPO: grupo, motor
   y generador con marca, modelo/serie, SPEC y horas (CPL del motor).
   - El alternador tiene placa propia (frame, serie, WDG): no confundirla con
     la del grupo. Series repetidas entre placas → aviso.
2. **1. Generalidades**: voltaje (lo que escribe el técnico, que puede ser lo
   medido), velocidad, módulo de control (marca/modelo), fases, frecuencia,
   derrateo (msnm).
3. **2. Tipo de servicio**: una sola casilla, la de la clasificación de la orden.
4. **3. Motor** 3.1–3.12 y **4. Generador y tablero** 4.1.1–4.2.6: OK / NO / NA.
   «Fugas» = OK si no hay fugas. Otros: texto libre.
   Lo que el técnico ya marcó en las fotos se PROPONE con el botón «Pasar a
   los ítems lo marcado en las fotos» (`MANT.modelo.itemsDesdeFotos(m)`):
   sólo ítems vacíos; todas OK → OK, alguna Observada/Falla → NO; la foto de
   fugas sólo pasa si está OK (con falla elige el técnico qué fluido).
5. **5. Repuestos** 5.1–5.14: sólo lo cambiado. Guía de remisión.
6. **6. Parámetros de operación y prueba**: columnas VALOR INICIAL, VACÍO,
   25 %, 50 %, 100 %; filas Voltaje AC, Corriente, kW, kVA, Hz, Volt. batería,
   presión de aceite (PSI), T° refrigerante (°C), RPM. Lo leído en el panel.
7. **7. Observaciones**: hallazgos de seguridad, reloj desfasado, etc.
8. **8. Grupo operativo** SÍ/NO (es la aptitud de la orden) y firmas: dos por
   la empresa, dos por el cliente.

Reglas: un informe = un TAG; lo no leído queda vacío o «[ leer en equipo ]»,
nunca se inventa; las validaciones avisan, no bloquean.

PDF: `MANT.documentos.pdf(m, ["informe"])` (también "aviso", "ficha",
"baterias", "iperc", "anexo"; `MANT.documentos.todos(m)` da el juego completo
en el orden: resumen, aviso, ficha, informe, check-list, IPERC, fotos). El
**resumen** (`"resumen"`) es la primera página: resultado apto / no apto con
quién lo declaró, datos de la orden, cifras (fotos obligatorias, OK,
Observado, Falla), hallazgos con su foto y nota, lo medido en el panel, el
trabajo realizado y lo pendiente; también las baterías (lectura de cada
una y los cambios: qué salió, qué entró y por qué) y la prueba del
interruptor principal (ITM). Lo mismo va a las observaciones del informe y
del check-list de baterías. Sale de lo registrado; no agrega nada. Sigue
el papel sección por sección; lo vacío sale en blanco.

Informe final editable: `MANT.documentos.docx(m)` (Word, con firmas y fotos
dentro) y `MANT.documentos.xlsx(m)` (Excel, una hoja por documento; lo medido
va como número). Los dos salen de `MANT.documentos.contenido(m)`, el mismo
contenido que el PDF: si se agrega un campo a un formato, se agrega ahí y
sale en los tres. Se arman en el teléfono, sin bibliotecas ni red.
Pruebas: `clientes/campo/tests/test_documentos.py` y `test_informe_final.py`.
