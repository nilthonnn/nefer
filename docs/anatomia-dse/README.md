# Anatomía del tablero de grupo con DSE8610 MKII

Documento **ANAT-DSE-001 · Rev. H · para revisión**. PDF imprimible en `export/ANAT-DSE-001-revB.pdf` (A4, generado con la hoja de impresión de la página).

Página didáctica de un solo archivo (`index.html`) para formación en puesta en marcha de
grupos electrógenos en paralelo. Abre sin servidor; la vista 3D carga Three.js r147 desde
jsdelivr y, si no hay WebGL, muestra el dibujo isométrico.

## Qué contiene

| Vista / sección | Qué enseña |
|---|---|
| **3D** (tablero) | Cada pieza con su TAG; frentes del DSE8610 MKII, 52G, MCB, fuente, relés y módulos dibujados como réplica aproximada (sin planos del fabricante). Cámaras, despiece y armado pieza por pieza. |
| **Planta · 4 grupos** | G1–G4 con su tablero DSE8610, celda de barra común, DSE8660 MKII con 52R a la red, carga, SCADA y switch. Enlaces: potencia, J1939, MSC en cadena y Ethernet en estrella. |
| **Modo misión** (planta) | Juego original en tercera persona con 5 niveles (1–4 se desbloquean en orden; el 5 es libre; estrellas y récord en el navegador): **1 Montaje** (día) — LOTO, 4 DSE, J1939, cadena MSC con pregunta de 120 Ω, Ethernet y arranque con la simulación; **2 Pruebas previas** (día) — megóhmetro 500 V con mínimo 1 MΩ (S), resistencia del bus MSC (60/40/120 Ω) y secuencia de fases con corrección en bornes; **3 Cacería de fallas** (atardecer) — 3 alarmas al azar (TC invertido, MSC suelto, alta temperatura, bajo combustible) con cuenta regresiva de disparo; **4 Apagón nocturno** (noche, linterna) — abrir 52R, revisar tanques, arranque en negro con arbitraje de barra muerta y retorno a la red en transición cerrada. Teclado: WASD/flechas, Shift corre, E interactúa, arrastrar gira, rueda acerca; en teléfono, joystick y botón E. |
| **Isométrico** | El mismo tablero con el kit Anatomy (piezas sólidas, orden de pintado, cero líneas sueltas). |
| **Operar** | Simulación en tiempo real (`sim.js`): arranque → subida → calentamiento → sincronismo → cierre 52G → toma de carga → paralelo → descarga → enfriamiento. Fallas: TC invertido (disparo 32), rotación de fases (cierre bloqueado), MSC cortado (droop), paro de emergencia. |
| **Recorrido** | 11 pasos con resaltado de piezas, error típico de campo y pregunta con explicación. |
| **Unifilar** | Planta completa (G1–G4, 52G, TC, barra, 52R, T-01, carga, DSE8610/DSE8660, MSC) en IEC 60617, con estado en vivo desde la simulación. |
| **Grupo C32 en 3D** | Motor C32 V12 con cárter, bancadas en V, posenfriador, 2 turbos, 2 filtros de aire, ECM con conector J1939, baterías 24 V; alternador SR5 con rejillas, caja de bornes T1–T6, EMCP 4.4 y placa (datos de la placa EG088: 1137 kVA prime, 480 V, 1368 A). Medidas de la ficha comercial del grupo abierto 60 Hz: largo 4166–4387 mm, ancho 1684–2228 mm, alto 2162–2194 mm. Tablero de cada grupo con DSE8610 MKII a escala (245 × 184 mm), lámparas, selector, seta y frente del 52G. |
| **Cableado a borne** | Regleta trasera del DSE8610 MKII por bloques (hoja de datos 8610-02: 1–2 alimentación, 3 paro, 7–14 salidas E–L, 20–22 MSC redundante, 26–28 ECU J1939, 32–34 MSC, 35–36 gobernador, 38–39 AVR, 40–43 relés libres, 44–47 tensión grupo, 48–51 tensión barra, 52–56 TC, 59–70 entradas, 71–76 RS485) y cables W01–W14 por grupo con código, color y bornes. Arquitectura: ECM → EMCP 4.4 → DSE por J1939 (TSC1), bias de tensión al CDVR. El orden dentro de cada bloque se toma de 053-182. |
| **Configuración** | Parámetros por página para DSE8610 MKII (G1–G4), DSE8660 MKII (red, transferencia, desacople IEEE 1547-2018 cat. II), EMCP 4.4 / ECM / CDVR y plan de red de datos, con su fuente o (S). |
| **Lista de conexiones** | 15 enlaces: fuerza, PE, TC, tensiones, control 52G, paro de emergencia, J1939, MSC, DSENet, Ethernet, RS485, con cable y regla de instalación. |
| **Registro de supuestos** | S-01…S-12 con valor usado, cómo se confirma y estado; control de revisiones y bloque de firmas. |
| Comparativa, BOM, SCADA (GenComm), listas de pre/puesta en marcha, fallas y juego de 3 niveles | Ingeniería del tablero, separada por etapa. |

Tiempos de la simulación **comprimidos** (S). Ajustes de protección y tiempos de cierre son
supuestos declarados: confirmar con el manual del fabricante, el estudio de coordinación y el plano as-built.

## Archivos

- `index.html` — página publicada (todo en línea: geometría, visor 3D, planta, simulación).
- `vista3d.js`, `planta3d.js`, `sim.js`, `juego3d.js` — fuentes legibles de lo que va en línea en la página.
- `fig/build.mjs`, `fig/model.mjs` — generan el isométrico y `fig/geo.json` (geometría para el 3D).
  Requieren el kit Anatomy instalado en `~/.claude/skills/anatomy` (`node fig/build.mjs`).
- `export/tablero-dse8610.dxf` — modelo 3D en mallas, mm, una capa por TAG, más vista frontal y planta 2D (AutoCAD, ArchiCAD, SolidWorks).
- `export/tablero-dse8610.glb` — modelo 3D en metros con nombres por pieza (Blender: Archivo → Importar → glTF).
- `export/planta-4-grupos.dxf` — planta en mallas (mm), una capa por sistema: G1–G4, tableros, CABLE_FUERZA, J1939, MSC, ETHERNET, barras, DSE8660_52R, T01, SCADA.
- `export/planta-4-grupos.glb` — la misma planta para Blender (m).
- `herramientas/` — `plantexp.cjs` + `dxfplanta.py` (exporte de la planta), `dxf.py` (ezdxf), `glb.cjs` (exporta GLB con Playwright desde `t3d.html`), `simtest.cjs` (corre la simulación en los 4 casos sin navegador), `juegotest.cjs` (juega los 4 niveles con Playwright; `THREE_DIR` apunta a una copia local de three@0.147.0).

## Revisiones

| Rev. | Cambio |
|---|---|
| B | Entregable profesional: unifilar IEC 60617, conexiones, supuestos, firmas, PDF. |
| D | Grupo C32 + SR5 + EMCP 4.4 según placa; DSE8610 MKII a escala; regleta de bornes; cableado a borne W01–W14; configuración de los controladores. |
| H | Simulación didáctica tipo juego: 8 misiones con simulación interactiva (planta, regleta, terminaciones MSC, sincronismo manual, reparto con/sin MSC, protecciones IEEE 1547, fallas, arranque en negro), preguntas, estrellas, XP, rangos, logros, evaluación final y certificado. |
| G | «Cómo cablear y conectar»: orden de trabajo, reglas, instructivo por cable W01–W17 con esquema, material, pasos, prueba y errores; hoja punto a punto por tablero (G1–G4 y principal DSE8660). |
| F | Nivel 5 «Armado del cableado»: fuerza, control con elección de borne (TC 52–56, tensión 44–47, barra 48–51, AVR 38–39), J1939 26–28, MSC 32–34 hasta el DSE8660, red y 52R, Ethernet y prueba punto a punto; los cables crecen en 3D. Realismo: relieve y rugosidad procedurales, desgaste, sombras de contacto, malla romboidal, pasto, detalles de tablero y grupo. |
| E | Realismo 3D: mapa de ambiente por hora del día, sombras 4096, cantos redondeados, losa, silenciador con soportes, zanja con rejilla, 4 cables por fase, bandeja portacables, frente de celdas, cerco del transformador, señalética y extintores, halos de luminarias. |
| C | Modo misión 3D con 4 niveles; cielo con degradé y estrellas, texturas de pasto, asfalto y concreto, árboles, portón, humo de escape, luces de poste y modos día / atardecer / noche. |

Todo entregable queda sujeto a revisión y firma de un ingeniero colegiado.
