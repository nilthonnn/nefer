# CLAUDE.md — Tienda de combos (Perú)

MVP de reventa de productos de Temu armados en packs y combos para Perú.
Tiene dos vistas: la **tienda**, pensada para que el cliente cierre la compra por WhatsApp,
y el **simulador**, donde el dueño ve cuánto dinero limpio deja cada venta.

## Comandos

```bash
npm install
npm run dev        # http://localhost:3000  (simulador en /simulador, PIN en .env)
npm test           # pruebas del motor de precios (vitest)
npm run typecheck  # tsc --noEmit
npm run build      # build de producción; debe pasar sin errores antes de cada commit
```

## Mapa del código

| Ruta | Qué hace |
|---|---|
| `lib/types.ts` | Todos los tipos de dominio. Empieza por aquí. |
| `lib/pricingEngine.ts` | **Única fuente de verdad del dinero.** Funciones puras. |
| `lib/pricingEngine.test.ts` | Casos calculados a mano. Si cambias una fórmula, actualiza el caso. |
| `lib/format.ts` | `soles()` y `porcentaje()`, con formato determinista (servidor = navegador). |
| `lib/whatsapp.ts` | Texto del pedido y link `wa.me`. |
| `data/config.ts` | Supuestos del negocio (envíos, CPA, comisiones, packs) y datos de la tienda. |
| `data/products.ts` | Catálogo de 10 productos de ejemplo. |
| `data/combos.ts` | Combos armados a mano. |
| `components/StoreView.tsx` | Vista cliente: catálogo, combos y carrito. |
| `components/CartPanel.tsx` | Carrito, calculadora de envío, método de pago y botón de WhatsApp. |
| `components/Simulator.tsx` | Modo dueño: sliders, desglose, alerta de margen y ranking. |
| `components/PinGate.tsx` | PIN del modo dueño. **No es seguridad**: el PIN va en el bundle. |

## Reglas de negocio

- Moneda: soles (PEN). Todo monto se redondea a céntimos con `round2()`. No uses `toFixed` para hacer cálculos.
- Los precios al cliente terminan en **,90** (`precioPsicologico`) y nunca superan la suma de los precios sueltos.
- Presentaciones por producto: 1 unidad (0 %), **Pack Dúo** (2 und., −10 %) y **Pack Familiar Ahorro** (3 und., −18 %).
- Envío por zona. En `config.envio` cada zona tiene:
  - `costo`: lo que cobra el courier al negocio;
  - `cobroCliente`: lo que paga el cliente.
  - Valores por defecto: Lima S/ 10 → S/ 12; provincia (Shalom/Olva) S/ 15 → S/ 18.
- **Envío gratis** cuando el subtotal llega a `envioGratisDesde`. Por defecto es S/ 149. En ese caso el cliente no paga envío y el negocio asume el `costo` del courier.
- **Contraentrega solo en Lima** (`contraentregaZonas`). En provincias el pago es adelantado.
- Margen mínimo: **30 %**. Por debajo, la vista dueño muestra una alerta y sugiere un "Complemento".
- Etiquetas internas:
  - "Producto Gancho": atrae al cliente, con margen menor;
  - "Alto Margen";
  - "Complemento": barato, para subir el ticket o rescatar el margen.
  - Al cliente nunca se le muestran las etiquetas ni los márgenes. Solo ve "Recomendado" y el ahorro.
- Urgencia honesta: "Quedan X" sale del `stock` real. Nunca inventes contadores ni stock falso.

## Fórmulas (exactas, en S/)

Para un pedido con packs `P₁…Pₙ` que viajan en un solo envío:

```
costoPuesto(producto) = costoTemu × (1 + prorrateoImportacionPct)

precioLista            = Σ cantidad × precioIndividual
precioVenta(pack)      = descuento = 0 ? precioLista
                                     : min(precioLista, ,90(precioLista × (1 − descuento)))
,90(x)                 = max(9.90, floor(x + 0.10) − 0.10)
ahorro                 = precioLista − precioVenta            (ahorro% = ahorro / precioLista)

envioCobrado           = precioVenta ≥ envioGratisDesde ? 0 : envio[zona].cobroCliente
totalCliente           = precioVenta + envioCobrado

costoProductos         = Σ cantidad × costoPuesto
merma                  = costoProductos × mermaPct
costoEnvio             = envio[zona].costo
comision               = totalCliente × comisionPago[metodo]
rechazoContraentrega   = metodo = contraentrega ? tasaRechazo × costoEnvio × 2 : 0   (ida y vuelta)
impuesto               = totalCliente × impuestoPct           (0 si estás en NRUS con cuota fija)

GANANCIA NETA = precioVenta + envioCobrado
              − costoProductos − merma − costoEnvio − comision − CPA − rechazoContraentrega − impuesto

MARGEN NETO % = gananciaNeta / precioVenta      (sin contar el envío: el envío no es venta)
CPA equilibrio = gananciaNeta + CPA             (lo máximo que puedes pagar en anuncios sin perder)
```

**Sugerencia de complemento.** Si `margen < margenMinimoPct`, el sistema prueba agregar 1 unidad de cada producto "Complemento", con el mismo descuento del pack. Elige el que deja el mayor margen %, y solo lo sugiere si ese margen sube.

Caso de control (está en las pruebas): 1 Organizador Giratorio, Lima, Yape.
- Costo puesto: 13.50 × 1.15 = **15.53**. Merma: **0.78**.
- 39.90 + 12 − 15.53 − 0.78 − 10 − 0 − 8 = **S/ 17.59** (44.1 %).

## Convenciones

- TypeScript `strict`. Sin `any`. Los tipos de dominio van en `lib/types.ts`.
- Nombres de dominio en español (`precioVenta`, `costoPuesto`). Los términos técnicos de React/Next se quedan en inglés.
- Ningún componente calcula dinero por su cuenta: todo pasa por `pricingEngine`.
- Los supuestos se leen de `config`, nunca se escriben como números sueltos en los componentes.
- Tailwind sin librerías de UI. Colores de marca en `tailwind.config.ts` (`marca`, `yape`, `plin`, `wsp`).
- Móvil primero. Botones de al menos 44 px. Sin scroll horizontal a 390 px.
- No agregues dependencias sin una razón fuerte. Next, React y Tailwind alcanzan.

## Antes de terminar un cambio

1. `npm test && npm run typecheck && npm run build`.
2. Si tocaste una fórmula: actualiza la sección **Fórmulas** de este archivo y el caso de control.
3. Revisa la tienda y el simulador a 390 px y a 1366 px.

## Pendiente para producción (ver README)

- Persistencia con Supabase.
- Pagos con Culqi o Mercado Pago.
- Libro de Reclamaciones virtual: es obligatorio en Perú. En el demo es solo un enlace de ejemplo.
- Políticas de cambios y privacidad.
- Auth real para el modo dueño.
