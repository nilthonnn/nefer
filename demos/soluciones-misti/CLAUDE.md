# CLAUDE.md — Misti Soluciones

Tienda de **soluciones con valor agregado** para Arequipa y el resto del Perú. No es reventa genérica de Temu: cada oferta es
**Problema → productos probados + guía + soporte**, curada por un ingeniero electricista con experiencia en mantenimiento y seguridad.

## Comandos

```bash
npm install
npm run dev         # http://localhost:3000 · panel en /panel (PIN en .env.local; por defecto 2580)
npm test            # pruebas de los motores (vitest)
npx tsc --noEmit    # tipos
npm run build       # build de producción
npm run verify      # las tres anteriores en orden: córrelo antes de cada commit
```

## Mapa del código

| Ruta | Qué hace |
|---|---|
| `types/index.ts` | Todos los tipos. Sin `any`. Empieza por aquí. |
| `data/config.ts` | Supuestos: tipo de cambio, zonas y courier, CPA, comisiones, captura del conocimiento, margen mínimo, límite de lote. |
| `data/solutions.ts` | 12 productos (con `curaduria`), 8 necesidades y 8 soluciones (con guía, tip, checklist y compatibilidad). |
| `lib/engines/valueProfitEngine.ts` | **Única fuente de verdad del dinero.** Funciones puras. |
| `lib/engines/catalogImporter.ts` | CSV/JSON en USD → productos en S/ con precio sugerido + packs generados. |
| `lib/engines/engines.test.ts` | Casos calculados a mano. Si cambias una fórmula, actualiza el caso. |
| `lib/cart.tsx` | Carrito (contexto de React + localStorage con try/catch). |
| `lib/whatsapp.ts` | Texto del pedido y link `wa.me`. |
| `components/NeedAssistant.tsx` | Asistente: dónde estás → para qué → qué te pasa → soluciones recomendadas. |
| `components/SolutionDetail.tsx` | Ficha con valor agregado: curaduría, guía (2 pasos visibles), tip, compatibilidad, desglose de valor. |
| `components/CheckoutWhatsApp.tsx` | Zona (recojo, delivery Arequipa o nacional), pago y mensaje de WhatsApp. |
| `components/OwnerPanel.tsx` | Panel del dueño: Rentabilidad, Lote US$ 200 e Importador. |

## Principios de valor agregado (no negociables)

1. **Curaduría antes que catálogo.** Un producto solo se publica con `curaduria.nivelUtilidad ≥ 1`, explicando por qué sí sirve, qué se descartó y cómo se prueba cada lote. Los productos importados entran con nivel 0, y el motor avisa `SIN_CURADURIA`.
2. **Toda oferta resuelve un problema concreto** (`Solucion.problema`) y trae guía y checklist. Si una oferta no tiene servicio (`valorServicioPEN = 0`), el motor avisa `SIN_VALOR_AGREGADO`.
3. **Honestidad.**
   - No inventar urgencia, reseñas ni certificaciones.
   - No afirmar protecciones (UV, sobretensión, etc.) que no se hayan verificado.
   - No vender cosméticos, alimentos ni equipos que requieren registro sanitario o certificación.
4. **Seguridad eléctrica primero.**
   - Las guías de productos eléctricos indican límites (watts, amperios) y qué no conectar.
   - Ante una duda, se deriva a un técnico.
5. **Contexto local.**
   - Sol y radiación fuertes, aire seco, madrugadas frías, rutas a la altura (Puno, Cusco) y a la costa.
   - Red de 220 V / 60 Hz.
   - Pagos con Yape, Plin y transferencia; contraentrega solo en delivery dentro de Arequipa.

## Fórmulas (S/)

```
costoPuesto(producto)  = costoUSD × tipoCambio × (1 + prorrateoImportacionPct)          [3.47 · 20 %]
referencia(oferta)     = Σ cantidad × precioReferenciaPEN          (productos a precio de mercado)
costoValorAgregado     = costoMaterialGuia + minutosSoporte / 60 × tarifaHoraSoporte     [S/ 1.50 · S/ 30/h]

precio(oferta)         = precioVentaPEN fijo, o si no:
                         ,90↓( referencia + capturaConocimientoPct × valorServicioPEN )  [captura 40 %]
valorPercibido         = referencia + valorServicioPEN
ahorroCliente          = max(0, valorPercibido − precio)
primaConocimiento      = precio − referencia

envío.costo            = costoBase + ⌈max(0, peso − pesoIncluido)⌉ × adicionalPorKg
envío.cobro            = gratis ? 0 : envío.costo + recargoCliente      (gratis si subtotal ≥ gratisDesde)
comisión               = (precio + envío.cobro) × comisionPago[pago]
rechazo                = pago = contraentrega ? tasaRechazo × envío.costo × 2 : 0
impuesto               = (precio + envío.cobro) × impuestoPct

GANANCIA NETA = precio + envío.cobro − costoProductos − merma − costoValorAgregado
              − envío.costo − comisión − CPA − rechazo − impuesto
MARGEN NETO % = ganancia / precio

precioMínimoSaludable  = ,90↑( C / (1 − margenMin − %pago − %impuesto) )
  donde C = costoProductos + merma + costoValorAgregado + CPA + rechazo
          + (envío.costo − envío.cobro) + (%pago + %impuesto) × envío.cobro
CPA de equilibrio      = ganancia + CPA

lote.totalUSD = Σ cantidad × costoUSD + fleteUSD  →  alerta si > limiteLoteUSD (200)
```

`,90↓(x) = floor(x + 0.10) − 0.10` (nunca sube el precio). `,90↑(x) = ceil(x + 0.10) − 0.10` (nunca baja del mínimo).
Todo monto pasa por `round2()`, que corrige el ruido de coma flotante.

**Caso de control** (está en las pruebas): «Arranque seguro», delivery en Arequipa, pago con Yape.
- Precio = ,90↓(189 + 49 + 0.4 × 80) = **269.90**.
- Costos: productos 116.59 + 18.74 = 135.33; merma 6.77; guía y soporte 11.50; courier 8 (el cliente no paga envío porque el pedido pasa de S/ 199); CPA 12.
- **Ganancia S/ 96.30** (35.7 %). El valor percibido es S/ 318 y el cliente ahorra S/ 48.10.

**Importador.**
- Usa el escenario más exigente: envío nacional, pago con Yape, sin envío gratis.
- Precio sugerido = el de mercado si cumple el mínimo saludable; si no, el mínimo.
- Packs que genera:
  - Dúo: 2 unidades con −10 %, nunca por debajo del mínimo.
  - Solución por nicho: el producto de mayor margen + el más barato del nicho, con −8 %.

## Convenciones

- TypeScript `strict`. Los tipos de dominio solo en `types/index.ts`.
- Nombres de dominio en español (`precioVentaPEN`, `costoPuestoPEN`). Sufijo `PEN` o `USD` en todo monto.
- Ningún componente calcula dinero: todo pasa por `valueProfitEngine`. Los supuestos se leen de `config`, nunca se escriben como números sueltos en la UI.
- Tailwind + `lucide-react`, sin librerías de UI. Colores: `misti` (azul), `sillar` (fondo), `sol` (acento).
- Móvil primero: botones de 44 px o más y sin scroll horizontal a 390 px.
- Textos al cliente: tuteo, frases cortas, sin tecnicismos innecesarios.

## Flujos recomendados con Claude Code

- **Nueva solución.** Agrega los productos en `data/solutions.ts` con su `curaduria` completa, luego la `Solucion` con guía (de 3 a 6 pasos), checklist, tip y compatibilidad. Enlázala a una `Necesidad`. Corre `npm run verify` y revisa su margen en `/panel`.
- **Cambiar una fórmula.** Edita `valueProfitEngine.ts`, actualiza la sección Fórmulas y el caso de control, y corre `npm test`.
- **Importar un catálogo.** Usa `/panel` → Importador. Copia a `data/solutions.ts` solo los productos que pasaron la prueba de lote.
- **Antes de publicar precios.** Revisa en `/panel` que ninguna solución tenga margen bajo en las tres zonas.
- **Revisión visual.** Antes de cerrar un cambio de UI, revisa la tienda a 390 px y a 1366 px.

## Pendiente para producción (ver README)

- Persistencia con Supabase.
- Pagos con Culqi o Mercado Pago.
- Auth real para `/panel`.
- Libro de Reclamaciones virtual (obligatorio).
- Política de privacidad (Ley 29733).
- PDF de guías por pedido.
