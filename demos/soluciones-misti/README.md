# Misti Soluciones (MVP)

Tienda de **soluciones con valor agregado** para Arequipa y todo el Perú. No revende productos de Temu sueltos. Arma:

> **Problema → productos seleccionados y probados + guía práctica + soporte por WhatsApp**

en tres nichos:
- sol, confort y hogar;
- auto y moto;
- trabajo y estudio.

El panel del dueño calcula la ganancia neta real en soles, avisa cuando un lote de importación pasa de US$ 200 e importa catálogos nuevos desde CSV o JSON.

> Productos, costos, precios de referencia y tarifas son **de ejemplo**. Reemplázalos con tus compras reales y una revisión de precios en Arequipa.

## Instalación

Requiere Node 18.17 o superior.

```bash
cp .env.example .env.local     # tu número de WhatsApp, PIN y nombre comercial
npm install && npm run dev
```

- Tienda: http://localhost:3000
- Panel del dueño: http://localhost:3000/panel (PIN por defecto `2580`)

Verificación completa: `npm run verify` (pruebas + `tsc --noEmit` + `next build`).

## Qué incluye

| Pantalla | Para qué |
|---|---|
| **Inicio + Asistente** | El cliente elige dónde está (Arequipa u otra ciudad), para qué lo usa y qué le pasa. Recibe hasta 3 soluciones con el motivo. |
| **Ficha de solución** (`/solucion/[id]`) | Por qué sí sirve, lo que descartamos y la prueba de cada lote. Muestra 2 pasos de la guía; el resto llega con el pedido. También el tip experto, la compatibilidad y el desglose «valor total → pagas → ahorras». |
| **Pedido** (`/pedido`) | Recojo, delivery en Arequipa o envío nacional por Shalom u Olva, con flete calculado por peso. Pago con Yape, Plin, transferencia o contraentrega (esta última solo en delivery dentro de Arequipa). El botón **Pedir por WhatsApp** arma el mensaje. |
| **Panel → Rentabilidad** | Sliders de tipo de cambio, CPA, envíos, margen mínimo, captura del valor del servicio, prorrateo y valor de tu hora. Por solución muestra la ganancia, el precio mínimo saludable, el CPA máximo y las alertas. |
| **Panel → Lote US$ 200** | Cantidades por producto + flete → total del lote en US$ y S/, con alerta si pasa la referencia. |
| **Panel → Importador** | Pegas o subes un CSV/JSON en USD y obtienes el costo puesto, el precio sugerido con margen saludable y packs Dúo y Solución generados. Descarga el resultado en JSON. |

Formato del CSV:

```csv
nombre,costo_usd,peso_kg,nicho,precio_referencia
Termo de acero 1 L,6.9,0.5,hogar,49
```

Las fórmulas exactas y las reglas de negocio están en [`CLAUDE.md`](./CLAUDE.md).

## De demo a producción

1. **Datos reales**
   - Pon en `costoUSD` lo que pagaste y en `precioReferenciaPEN` lo que cuesta en Arequipa.
   - Ajusta `prorrateoImportacionPct` con tus facturas de flete.
   - Completa la `curaduria` después de probar cada lote.
2. **Supabase**
   - Tablas `productos`, `soluciones`, `solucion_items`, `necesidades`, `pedidos`, `pedido_items` y `config`.
   - Lee el catálogo con Server Components.
   - Guarda el pedido **antes** de abrir WhatsApp, con un código corto (ej. `MS-1042`) que vaya en el mensaje.
   - Recalcula el total en el servidor con el mismo `valueProfitEngine`.
3. **Pagos**
   - **Culqi** o **Mercado Pago**: crea la orden en `app/api/pago/route.ts` y confírmala por webhook.
   - Registra su comisión real en `config.comisionPago`.
   - Yape y Plin siguen con confirmación del voucher.
4. **Panel seguro**: reemplaza `PinGate` (que solo oculta la vista) por Supabase Auth con rol `dueno` y middleware en `/panel`.
5. **Guías en PDF**: genera el PDF de cada solución (por ejemplo con `@react-pdf/renderer`) y envíalo con el pedido.
6. **Obligaciones en Perú**
   - RUC y régimen tributario. Si tu régimen lo exige, configura `impuestoPct`.
   - **Libro de Reclamaciones virtual** (obligatorio).
   - Términos de cambio y devolución.
   - Política de privacidad según la Ley 29733.
   - Antes de importar en volumen, confirma con un agente de aduanas o con SUNAT la norma vigente sobre el valor de los envíos. Dividir compras para no pasar un límite no está permitido.
7. **Medición**: Meta Pixel o TikTok Pixel con el evento `Contact` en el botón de WhatsApp. Lleva el CPA real a `config.cpaPEN`.
8. **Despliegue**: Vercel con las variables de `.env.example` y un dominio propio.

## Estructura

```
app/                 inicio, solucion/[id], pedido, panel
components/          asistente, fichas, checkout, panel (rentabilidad, lote, importador)
data/                config.ts (supuestos) · solutions.ts (catálogo y valor agregado)
lib/engines/         valueProfitEngine.ts · catalogImporter.ts · pruebas
lib/                 cart, whatsapp, format
types/index.ts       tipos de dominio
```
