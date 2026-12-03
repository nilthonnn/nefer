# Sincro DMC 8000 · versión 1.0.0

Sincronismo grupo–red para Cummins DMC 8000 y DeepSea + CAT C32 (EMCP 4.4 y DSE8610 MKII).
Funciona sin conexión una vez abierta. Los datos quedan en el teléfono.

## Contenido

| Carpeta | Qué es |
|---|---|
| `app/` | La aplicación lista para usar (PWA). Se sirve tal cual con cualquier servidor estático. |
| `cli/` | La herramienta de terminal `sincro` (Node 18 o superior). |
| `fuente/` | El código fuente completo, con pruebas y scripts de validación (es esta carpeta del repositorio). |
| `INFORME-CALIDAD.md` | Revisión hecha antes de esta entrega. |

## Abrir la app en una computadora

```
cd app
python3 -m http.server 8080
```

Abra `http://localhost:8080` en Chrome o Edge. Con el ícono «Instalar» de la barra de direcciones queda
como aplicación y funciona sin conexión.

## Usarla en el teléfono

El modo sin conexión de una PWA exige HTTPS. Suba la carpeta `app/` a un hosting con HTTPS (por ejemplo
Vercel, Netlify o GitHub Pages; `fuente/vercel.json` ya trae la configuración de Vercel), ábrala en el
teléfono y elija «Agregar a la pantalla de inicio». Desde una red local por `http://` abre, pero no
queda instalada para usar sin conexión.

## CLI

```
node cli/bin/sincro.mjs ventana --kva 1137
node cli/bin/sincro.mjs cierre --kva 1137 --v-gen 482 --v-red 480 --f-gen 60.05 --f-red 60 --fase 5 --t-cierre 60
node cli/bin/sincro.mjs ayuda
```

Sin argumentos abre el modo interactivo. Código de salida: 0 correcto, 1 error de uso, 2 bloquea (no cerrar).

## Desde el código fuente

```
cd fuente
npm ci
npm run typecheck && npm test && npm run build && npm run test:cli
```

## Pestañas (sistema DeepSea)

Sincronismo · Paralelo con red · Red comercial · Modbus · Unifilar · Cableado · Aprender · Diagnóstico · Historial

## Antes de usarla en campo

Lo marcado (S) es supuesto. Confirme en sitio:
- el orden de cada borne dentro de los bloques del DSE8610 y los bornes del EMCP 4.4;
- que el regulador del SR5 es un CDVR;
- la placa de los transformadores elevadores (6050-PT-001/002);
- el derrateo del C32 a la altura del sitio, con la hoja de clasificación de Cat.

Es una herramienta de referencia y verificación. No reemplaza el estudio de cortocircuito y coordinación ni
la firma de un ingeniero colegiado.
