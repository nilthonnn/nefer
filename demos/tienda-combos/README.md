# Tienda de combos Perú (demo)

MVP para revender productos de alta rotación de Temu, armados en **packs y combos**, pensado para el comprador peruano:
- precios en soles con el ahorro a la vista;
- envío a Lima o a provincias por Shalom u Olva;
- pago con Yape, Plin o contraentrega en Lima;
- cierre del pedido por WhatsApp.

Incluye un **simulador de rentabilidad** para el dueño.

> Productos, costos y tarifas son **de ejemplo**. Reemplázalos con tus números reales antes de vender.

## Instalación

Requiere Node 18.17 o superior.

```bash
cp .env.example .env.local   # pon tu número de WhatsApp y tu PIN
npm install && npm run dev
```

- Tienda: http://localhost:3000
- Simulador (Modo dueño): http://localhost:3000/simulador. El PIN por defecto es `2580`.

Otros comandos: `npm test` (motor de precios), `npm run typecheck`, `npm run build`.

## Qué hay en el demo

**Vista tienda**
- Catálogo por categoría.
- Selector de presentación: 1 unidad, Pack Dúo o Pack Familiar Ahorro.
- Combos con descuento y la etiqueta "Ahorras S/ X".
- Aviso de "Quedan X" según el stock real.
- Carrito con:
  - calculadora de envío Lima/Provincia;
  - barra de "te faltan S/ X para envío gratis";
  - sugerencia de un complemento barato;
  - selección de pago (la contraentrega solo aparece en Lima);
  - botón **Pedir por WhatsApp**, que arma el mensaje listo para enviar.

**Simulador (Modo dueño)**
- Elige un producto, un combo o arma un pack a medida.
- Sliders de descuento, CPA, costo del courier, prorrateo de importación, merma y umbral de envío gratis.
- Desglose de ganancia neta en S/ y %, con el **CPA máximo sin perder**.
- Alerta cuando el margen baja del 30 %, con un complemento sugerido que se agrega con un clic.
- Ranking de todos los packs y combos, para decidir qué anunciar.

Las fórmulas exactas están en [`CLAUDE.md`](./CLAUDE.md).

## Cómo pasarlo a producción

1. **Catálogo y pedidos en Supabase**
   - Tablas `productos`, `combos`, `pedidos`, `pedido_items` y `config`.
   - Mueve `data/*.ts` a la base y léela con Server Components.
   - Guarda cada pedido **antes** de abrir WhatsApp, con un código corto (ej. `CP-1042`) que vaya en el mensaje.
   - Recalcula los precios en el servidor con el mismo `pricingEngine`. Nunca confíes en el total que manda el navegador.
2. **Pagos**
   - **Culqi** o **Mercado Pago**: crea la orden en una Route Handler (`app/api/pago/route.ts`) y confirma el pago por webhook.
   - Yape y Plin siguen funcionando con la confirmación manual del voucher.
   - Pon la comisión real de tu pasarela en `config.comisionPago`.
3. **Modo dueño seguro**: reemplaza `PinGate` por Supabase Auth con rol `dueno` y protege `/simulador` con middleware.
4. **Catálogo real**
   - Fotos propias de los productos: evitan la desconfianza que generan las imágenes genéricas.
   - Pon los costos reales en `costoTemu` y ajusta `prorrateoImportacionPct` con tus facturas de envío.
5. **Obligaciones en Perú**
   - RUC con un régimen adecuado. Si emites comprobante electrónico, configura `impuestoPct` según tu régimen.
   - **Libro de Reclamaciones virtual**: es obligatorio.
   - Políticas de cambio y devolución, y aviso de privacidad (Ley 29733).
   - Antes de importar en volumen, revisa con un agente de aduanas los límites y tributos vigentes para envíos.
6. **Medición**: Meta Pixel / TikTok Pixel con el evento `Contact` al hacer clic en WhatsApp, y el CPA real del panel de anuncios en `config.cpa`.
7. **Despliegue**: Vercel, con las variables de `.env.example` y un dominio propio.

## Estructura

```
app/            páginas (tienda en /, simulador en /simulador)
components/     UI de la tienda y del simulador
data/           catálogo, combos y supuestos del negocio
lib/            tipos, motor de precios, formato y WhatsApp
```
