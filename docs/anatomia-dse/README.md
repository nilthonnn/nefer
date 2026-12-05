# Anatomía del tablero de grupo con DSE8610 MKII

Documento **ANAT-DSE-001 · Rev. B · para revisión**. PDF imprimible en `export/ANAT-DSE-001-revB.pdf` (A4, generado con la hoja de impresión de la página).

Página didáctica de un solo archivo (`index.html`) para formación en puesta en marcha de
grupos electrógenos en paralelo. Abre sin servidor; la vista 3D carga Three.js r147 desde
jsdelivr y, si no hay WebGL, muestra el dibujo isométrico.

## Qué contiene

| Vista / sección | Qué enseña |
|---|---|
| **3D** (tablero) | Cada pieza con su TAG; frentes del DSE8610 MKII, 52G, MCB, fuente, relés y módulos dibujados como réplica aproximada (sin planos del fabricante). Cámaras, despiece y armado pieza por pieza. |
| **Planta · 4 grupos** | G1–G4 con su tablero DSE8610, celda de barra común, DSE8660 MKII con 52R a la red, carga, SCADA y switch. Enlaces: potencia, J1939, MSC en cadena y Ethernet en estrella. |
| **Modo misión** (planta) | Juego original en tercera persona: un técnico con casco y chaleco monta la planta. 7 misiones: bloqueo y etiquetado (LOTO), 4 controladores DSE en sus puertas, 4 cables J1939, cadena MSC G1→G4→8660 (pregunta sobre la terminación de 120 Ω), Ethernet en estrella al switch, retiro del bloqueo y arranque con la simulación. Puntos, tiempo, estrellas (mejor marca en el navegador). Teclado: WASD/flechas, Shift corre, E interactúa, arrastrar gira la cámara; en teléfono, joystick y botón E. |
| **Isométrico** | El mismo tablero con el kit Anatomy (piezas sólidas, orden de pintado, cero líneas sueltas). |
| **Operar** | Simulación en tiempo real (`sim.js`): arranque → subida → calentamiento → sincronismo → cierre 52G → toma de carga → paralelo → descarga → enfriamiento. Fallas: TC invertido (disparo 32), rotación de fases (cierre bloqueado), MSC cortado (droop), paro de emergencia. |
| **Recorrido** | 11 pasos con resaltado de piezas, error típico de campo y pregunta con explicación. |
| **Unifilar** | Planta completa (G1–G4, 52G, TC, barra, 52R, T-01, carga, DSE8610/DSE8660, MSC) en IEC 60617, con estado en vivo desde la simulación. |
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
- `herramientas/` — `plantexp.cjs` + `dxfplanta.py` (exporte de la planta), `dxf.py` (ezdxf), `glb.cjs` (exporta GLB con Playwright desde `t3d.html`), `simtest.cjs` (corre la simulación en los 4 casos sin navegador).

## Revisiones

| Rev. | Cambio |
|---|---|
| B | Entregable profesional: unifilar IEC 60617, conexiones, supuestos, firmas, PDF. |
| C | Modo misión 3D (montaje de la planta en tercera persona); ambiente de la planta (losa, cerco, postes). |

Todo entregable queda sujeto a revisión y firma de un ingeniero colegiado.
