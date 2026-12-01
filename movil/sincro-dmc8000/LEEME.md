# Sincronismo grupo–red · DMC 8000

PWA sin conexión para poner en servicio y diagnosticar el paralelo de grupos
electrógenos con la red en sistemas con control maestro DMC 8000.

| Pestaña | Qué hace |
|---|---|
| Sincronismo | Ventana de cierre según IEEE 1547-2018 (tabla 5) por potencia del grupo; ΔV, Δf, Δφ, ángulo de avance del interruptor, tiempo en ventana y sincronoscopio. Lista de puesta en servicio (OK/NO/NA) y guardado por TAG. |
| Paralelo con red | Carga base y recorte de punta: importación/exportación, kVA y kVAR del grupo, tiempo de rampa, avisos de exportación sin permiso y de carga baja. |
| Diagnóstico | Síntomas → causas probables → qué verificar (no sincroniza, sin permisivo 25, potencia inversa, reactivos, oscilación, pérdida de red). |
| Historial | Pruebas guardadas en el teléfono (IndexedDB). Se anulan con motivo; no se borran. |

Los nombres de parámetros, menús y códigos de falla del DMC 8000 no están en la
app: se confirman en el manual del equipo instalado.

## Estructura
- `src/domain/` cálculos y reglas puras (sin React)
- `src/storage/` IndexedDB con `idb`
- `src/ui/` pantallas React
- `src/tests/` Vitest (dominio y almacén con `fake-indexeddb`)

## Comandos
```
npm install
npm run typecheck && npm test && npm run build
npm run dev
```
