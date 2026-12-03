# Sincronismo grupo–red · DMC 8000 y DeepSea + CAT

PWA sin conexión para poner en servicio y diagnosticar el paralelo de grupos
electrógenos con la red. Arriba se elige el sistema:

- **DMC 8000 (Cummins):** control maestro DMC 8000 sobre controladores PowerCommand.
- **DeepSea + CAT 800 kW:** un DSE8610 MKII por grupo CAT (1000 kVA), enlazados por
  MSC, y un DSE8660 MKII en la acometida. «Paralelo con red» pasa a ser una central
  de N grupos (recorte de punta o carga base, arranque por demanda, reparto por
  grupo) y el diagnóstico y la lista son los propios de DSE (MSC, J1939 con el ECM
  CAT, polarización de velocidad y de tensión, desacople de red).

Cada prueba guardada lleva su sistema; el historial muestra las del sistema elegido.

| Pestaña | Qué hace |
|---|---|
| Sincronismo | Ventana de cierre según IEEE 1547-2018 (tabla 5) por potencia del grupo; ΔV, Δf, Δφ, ángulo de avance del interruptor, tiempo en ventana y sincronoscopio. Lista de puesta en servicio (OK/NO/NA) y guardado por TAG. |
| Paralelo con red | Carga base y recorte de punta: importación/exportación, kVA y kVAR del grupo, tiempo de rampa, avisos de exportación sin permiso y de carga baja. |
| Red comercial | **Retorno sin corte:** descarga en rampa y tiempo en paralelo contra el máximo de la distribuidora (propone la rampa mínima). **Ajustes de desacople:** 27/59, 81U/O, ROCOF y salto de vector contra una referencia editable (por defecto IEEE 1547-2018 cat. II, 60 Hz, como supuesto). **Corte de red:** despeje ≤ 2 s, margen al recierre y carga a deslastrar en isla. |
| Modbus (solo DeepSea) | Lectura Modbus RTU de un DSE por RS485 con adaptador USB (Web Serial: Chrome o Edge de computadora). Solo función 03: no escribe en el controlador. Mapas verificados contra el GenComm de DSE (v2.228PKH, 16/07/2020, págs. 4 y 6) para **DSE8610 MKII** (grupo contra barra) y **DSE8660 MKII** (barra contra red): f, V L1-L2, rotación de fases, kW total, fp, rpm y batería. Los 32 bits se leen en un solo mensaje, palabra alta primero, y los centinelas se muestran como «sin dato» con su motivo. El mapa es editable, se guarda en el teléfono y se exporta/importa en JSON. «Usar f, V y rotación en Sincronismo» precarga la pantalla de cierre. |
| Diagnóstico | Síntomas → causas probables → qué verificar (no sincroniza, sin permisivo 25, potencia inversa, reactivos, oscilación, pérdida de red). |
| Historial | Pruebas guardadas en el teléfono (IndexedDB). Se anulan con motivo; no se borran. |

Los nombres de parámetros, menús y textos de alarma exactos del DMC 8000 y de los
DSE no están en la app: se confirman en el manual del equipo y, en DeepSea, en
DSE Configuration Suite para el firmware instalado.

## Nube (opcional)
El teléfono guarda primero. Si el despliegue define `VITE_SUPABASE_URL` y
`VITE_SUPABASE_ANON_KEY` (ver `.env.example`), en Historial aparece «Nube»:
entrada con código al correo, botón Sincronizar y sincronización automática al
volver la señal. Cada técnico ve solo sus pruebas (RLS por `owner`); la base no
admite borrar ni editar, solo anular una vez. Migración en
`supabase/migrations/`; la reversión en `supabase/reversion/` es destructiva y no
se aplica sin aprobación explícita. Sin esas variables la app sigue 100 % local.

## Unifilar
Diagrama unifilar interactivo del sistema elegido (DeepSea + CAT o DMC 8000) con 1 a 4 grupos: red de
media tensión, medición, transformador, TC, protección de interconexión (25, 27/59, 81, 81R, 78, 32),
interruptor de red 52-R, barra común, alimentadores y, por grupo, 52-G, TC, alternador y controlador,
con el enlace MSC en DeepSea. Al tocar cada elemento se ven sus valores calculados desde la placa
(In, calibre ≥ 1,25 × In, relación de TC, aporte a cortocircuito In ÷ x″d e In ÷ z) y los términos
para repasar. Lo marcado (S) es supuesto; no reemplaza el estudio IEC 60909 ni la firma de un
ingeniero colegiado.

## Cableado (DeepSea)

Interconexión del grupo G3 (placa EG088, CAT C32 con EMCP 4.4 en la cabina) con su DSE8610 MKII en el
tablero de barra: 11 componentes y 14 cables (W01–W14) con cada conductor, su señal, su color y su código
(`grupo-circuito-hilo`, p. ej. `G3-CAN2-H`). Colores según IEC 60445 (fuerza y tierra), IEC 60204-1 §13.2
(control: azul oscuro 24 Vcc, naranja si viene de otra fuente) y SAE J1939/11 (CAN-H amarillo, CAN-L verde).
Los bornes del DSE y del EMCP no se escriben de memoria: figuran como «borne ?» hasta copiarlos del manual
y confirmarlos en sitio. Lo demás que depende del tablero (secciones, rango de la polarización de
tensión). La velocidad va por J1939 directo al ECM (mensaje TSC1), en un bus ECM — EMCP — DSE con
120 Ω en los extremos) va marcado (S). `src/domain/cableado.ts` arma los datos y `revisarCableado`
comprueba extremos, códigos únicos y que el verde/amarillo sea solo tierra.

### Bornes, investigación y simulación

- Bloques de bornes del DSE8610 MKII tomados de su hoja de datos oficial (parte 8610-02): ECU J1939 26–28,
  MSC 32–34, gobernador 35–36, AVR 38–39, tensión de grupo 44–47, de barra 48–51, TC 52–56, entradas 59–70,
  salidas CC 7–14. El orden dentro de cada bloque sigue «borne ?» hasta ver las instrucciones 053-182.
- Polarización de tensión al regulador CDVR: P12-6 (+) y P12-3 (−), ±10 Vcc, 1 V = 1 % en modo AVR.
- `src/domain/simulacion.ts`: el DSE manda TSC1 cada 10 ms (0.125 rpm por bit) y la tensión al CDVR; la
  orden de cierre la juzga `evaluarCierre`. Con TSC1 cierra a ~3° al tocar contactos; sin TSC1 no cierra.
  Se ve en la pestaña Cableado.
- `scripts/validar_cortocircuito.py` (pandapower, IEC 60909): 76.3 kA en barra frente a 70.5 kA del cálculo
  simple; la app aplica ahora c = 1.1 y da 77.6 kA. X″d de placa = 0.029 Ω, igual que la placa.

## Aprender
48 términos en 6 niveles (lo básico → sincronizar → paralelo con red → proteger → comunicar), cada uno
con la palabra que muestra el controlador en inglés, por qué importa y un ejemplo real calculado con
las mismas funciones del veredicto (caso CAT 800 kW, 480 V). Buscador sin tildes y enlaces entre
términos; desde el unifilar se salta al término.

## CLI para agentes y técnicos (`sincro`)
Mismo dominio que la app, por terminal y con `--json` (método CLI-Anything).
```
npm run build:cli
node bin/sincro.mjs ayuda
node bin/sincro.mjs cierre --kva 800 --v-gen 482 --v-red 480 --f-gen 60.1 --f-red 60 --fase 5 --t-cierre 60
node bin/sincro.mjs tramas --equipo dse8610 --esclavo 10
```
Sale con 0 (bien), 1 (error de uso) o 2 (no cerrar). Sin argumentos abre un modo
interactivo. Comandos y reglas para agentes: `.claude/skills/sincro-cli/SKILL.md`;
pruebas: `src/cli/PRUEBAS.md`.

## Diseño
Colores de tablero (gris RAL 7035, azul de mímico, lámpara verde y rojo de
disparo); el veredicto se muestra como ventana de anunciador. Contraste AA en
claro y oscuro, foco visible, cifras tabulares.

## Estructura
- `src/domain/` cálculos y reglas puras (sin React)
- `src/storage/` IndexedDB con `idb`, cliente Supabase con `fetch` y sincronización
- `src/ui/` pantallas React
- `src/cli/` comandos de la CLI (puros); arranque en `bin/sincro.mjs`
- `src/tests/` Vitest (dominio y almacén con `fake-indexeddb`)

## Comandos
```
npm install
npm run typecheck && npm test && npm run test:cli && npm run build
npm run dev
```

## Entrega 1.0.0

Instalación y uso del paquete descargable: [INSTALAR.md](INSTALAR.md). Revisión previa a la entrega: [INFORME-CALIDAD.md](INFORME-CALIDAD.md).
