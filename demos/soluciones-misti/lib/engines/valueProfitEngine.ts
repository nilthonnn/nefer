/**
 * Motor de rentabilidad y valor agregado (S/).
 * Funciones puras. Las fórmulas están en CLAUDE.md: si cambias una aquí, cámbiala allá.
 */
import { CONFIG_DEFAULT, NOMBRE_PAGO } from "@/data/config";
import { PRODUCTOS } from "@/data/solutions";
import type {
  Alerta,
  ConfigNegocio,
  Envio,
  ItemLote,
  LineaDesglose,
  LineaPedido,
  MetodoPago,
  OfertaBase,
  OpcionesVenta,
  Producto,
  ResultadoLote,
  ResultadoVenta,
  ZonaId,
} from "@/types";

/* ---------- redondeos ---------- */

/** Céntimos, corrigiendo el ruido de coma flotante (p. ej. 15.524999… → 15.53). */
export const round2 = (n: number): number => Math.round(Number((n * 100).toFixed(8))) / 100;

/** El ,90 más cercano hacia abajo (nunca sube el precio). Mínimo S/ 9,90. */
export const precio90 = (x: number): number => Math.max(9.9, round2(Math.floor(x + 0.1) - 0.1));

/** El ,90 más cercano hacia arriba (para precios mínimos: nunca baja del costo). */
export const precio90Arriba = (x: number): number => Math.max(9.9, round2(Math.ceil(round2(x) + 0.1) - 0.1));

/* ---------- producto y oferta ---------- */

function buscar(id: string, catalogo: Producto[]): Producto {
  const p = catalogo.find((x) => x.id === id);
  if (!p) throw new Error(`Producto no encontrado: ${id}`);
  return p;
}

/** Costo puesto en Perú = costoUSD × tipo de cambio × (1 + prorrateo de importación). */
export function costoPuestoPEN(p: Producto, cfg: ConfigNegocio = CONFIG_DEFAULT): number {
  return round2(p.costoUSD * cfg.tipoCambio * (1 + cfg.prorrateoImportacionPct));
}

export function pesoOferta(o: OfertaBase, catalogo: Producto[] = PRODUCTOS): number {
  return round2(o.items.reduce((s, it) => s + buscar(it.productoId, catalogo).pesoKg * it.cantidad, 0));
}

/** Precio de los productos sueltos en el mercado local. */
export function referenciaOfertaPEN(o: OfertaBase, catalogo: Producto[] = PRODUCTOS): number {
  return round2(o.items.reduce((s, it) => s + buscar(it.productoId, catalogo).precioReferenciaPEN * it.cantidad, 0));
}

/** Costo de entregar el conocimiento: material impreso + tu tiempo de soporte. */
export function costoValorAgregadoPEN(o: OfertaBase, cfg: ConfigNegocio = CONFIG_DEFAULT): number {
  return round2(o.costoMaterialGuiaPEN + (o.minutosSoporte / 60) * cfg.tarifaHoraSoportePEN);
}

/** Precio por valor = productos a precio de mercado + una parte del valor del servicio, terminado en ,90. */
export function precioAutomaticoPEN(o: OfertaBase, cfg: ConfigNegocio = CONFIG_DEFAULT, catalogo: Producto[] = PRODUCTOS): number {
  return precio90(referenciaOfertaPEN(o, catalogo) + cfg.capturaConocimientoPct * o.valorServicioPEN);
}

export function precioOfertaPEN(o: OfertaBase, cfg: ConfigNegocio = CONFIG_DEFAULT, catalogo: Producto[] = PRODUCTOS): number {
  return o.precioVentaPEN ?? precioAutomaticoPEN(o, cfg, catalogo);
}

/* ---------- envío y pago ---------- */

/** Costo del courier = base + kg adicionales (por fracción) × tarifa. El cliente paga costo + recargo, salvo envío gratis. */
export function calcularEnvio(zonaId: ZonaId, pesoKg: number, subtotalPEN: number, cfg: ConfigNegocio = CONFIG_DEFAULT): Envio {
  const z = cfg.zonas[zonaId];
  const extra = Math.max(0, Math.ceil(round2(pesoKg - z.pesoIncluidoKg)));
  const costoPEN = round2(z.costoBasePEN + extra * z.adicionalPorKgPEN);
  const gratis = z.gratisDesdePEN !== null && subtotalPEN >= z.gratisDesdePEN;
  return {
    costoPEN,
    cobroPEN: gratis ? 0 : round2(costoPEN + z.recargoClientePEN),
    gratis,
    pesoKg,
    faltaParaGratisPEN: z.gratisDesdePEN === null ? null : Math.max(0, round2(z.gratisDesdePEN - subtotalPEN)),
  };
}

export function pagoDisponible(pago: MetodoPago, zonaId: ZonaId, cfg: ConfigNegocio = CONFIG_DEFAULT): boolean {
  return pago !== "contraentrega" || cfg.zonas[zonaId].aceptaContraentrega;
}

/* ---------- evaluación ---------- */

/**
 * Evalúa un pedido (una o varias ofertas que viajan en un solo envío).
 *
 * ganancia = precioVenta + envioCobrado − costoProductos − merma − costoValorAgregado
 *          − courier − comisión − CPA − rechazoContraentrega − impuesto
 * margen % = ganancia / precioVenta
 */
export function evaluarPedido(
  lineas: LineaPedido[],
  opts: OpcionesVenta,
  cfg: ConfigNegocio = CONFIG_DEFAULT,
  catalogo: Producto[] = PRODUCTOS,
): ResultadoVenta {
  const suma = (f: (o: OfertaBase) => number) => round2(lineas.reduce((s, l) => s + f(l.oferta) * l.cantidad, 0));

  const precioVentaPEN = suma((o) => precioOfertaPEN(o, cfg, catalogo));
  const referenciaPEN = suma((o) => referenciaOfertaPEN(o, catalogo));
  const valorServicioPEN = suma((o) => o.valorServicioPEN);
  const valorPercibidoPEN = round2(referenciaPEN + valorServicioPEN);
  const costoProductosPEN = suma((o) => o.items.reduce((a, it) => a + costoPuestoPEN(buscar(it.productoId, catalogo), cfg) * it.cantidad, 0));
  const mermaPEN = round2(costoProductosPEN * cfg.mermaPct);
  const costoVA = suma((o) => costoValorAgregadoPEN(o, cfg));
  const peso = suma((o) => pesoOferta(o, catalogo));

  const envio = calcularEnvio(opts.zona, peso, precioVentaPEN, cfg);
  const totalClientePEN = round2(precioVentaPEN + envio.cobroPEN);
  const pctPago = cfg.comisionPago[opts.pago];
  const comisionPEN = round2(totalClientePEN * pctPago);
  const rechazoPEN = opts.pago === "contraentrega" ? round2(cfg.tasaRechazoContraentrega * envio.costoPEN * 2) : 0;
  const impuestoPEN = round2(totalClientePEN * cfg.impuestoPct);
  const cpaPEN = round2(cfg.cpaPEN);

  const gananciaNetaPEN = round2(
    precioVentaPEN + envio.cobroPEN - costoProductosPEN - mermaPEN - costoVA - envio.costoPEN - comisionPEN - cpaPEN - rechazoPEN - impuestoPEN,
  );
  const margenNetoPct = precioVentaPEN > 0 ? gananciaNetaPEN / precioVentaPEN : 0;

  // Precio mínimo que deja el margen mínimo, con el mismo escenario de envío y pago.
  const costosFijos =
    costoProductosPEN + mermaPEN + costoVA + cpaPEN + rechazoPEN + (envio.costoPEN - envio.cobroPEN) + (pctPago + cfg.impuestoPct) * envio.cobroPEN;
  const denominador = 1 - cfg.margenMinimoPct - pctPago - cfg.impuestoPct;
  const precioMinimoSaludablePEN = denominador > 0 ? precio90Arriba(costosFijos / denominador) : Number.POSITIVE_INFINITY;

  const alertas: Alerta[] = [];
  if (gananciaNetaPEN < 0) alertas.push({ nivel: "error", codigo: "PERDIDA", mensaje: `Cada venta pierde ${fmt(-gananciaNetaPEN)}.` });
  if (margenNetoPct < cfg.margenMinimoPct)
    alertas.push({
      nivel: "aviso",
      codigo: "MARGEN_BAJO",
      mensaje: `Margen ${(margenNetoPct * 100).toFixed(1)} % (mínimo ${(cfg.margenMinimoPct * 100).toFixed(0)} %). Sube el precio a ${fmt(precioMinimoSaludablePEN)}, baja el CPA o agrega guía o servicio que justifique el precio.`,
    });
  if (precioVentaPEN > valorPercibidoPEN)
    alertas.push({ nivel: "aviso", codigo: "SOBRE_VALOR", mensaje: "El precio supera lo que costaría comprar todo por separado. El cliente no verá ahorro." });
  const sinRevisar = lineas.flatMap((l) => l.oferta.items).filter((it) => buscar(it.productoId, catalogo).curaduria.nivelUtilidad === 0);
  if (sinRevisar.length)
    alertas.push({ nivel: "aviso", codigo: "SIN_CURADURIA", mensaje: "Hay productos sin filtro de calidad. Pruébalos antes de anunciarlos." });
  if (valorServicioPEN === 0)
    alertas.push({ nivel: "info", codigo: "SIN_VALOR_AGREGADO", mensaje: "Sin guía ni servicio, compites solo por precio. Agrégale conocimiento." });

  const desglose: LineaDesglose[] = [
    { concepto: "Precio de venta", montoPEN: precioVentaPEN, signo: "+" },
    { concepto: envio.gratis ? "Envío cobrado (gratis para el cliente)" : "Envío cobrado al cliente", montoPEN: envio.cobroPEN, signo: "+" },
    { concepto: "Costo puesto de productos", montoPEN: costoProductosPEN, signo: "-" },
    { concepto: `Merma (${Math.round(cfg.mermaPct * 100)} %)`, montoPEN: mermaPEN, signo: "-" },
    { concepto: "Guía impresa y tiempo de soporte", montoPEN: costoVA, signo: "-" },
    { concepto: `Courier (${cfg.zonas[opts.zona].nombre}, ${peso} kg)`, montoPEN: envio.costoPEN, signo: "-" },
    { concepto: `Comisión ${NOMBRE_PAGO[opts.pago]}`, montoPEN: comisionPEN, signo: "-" },
    { concepto: "Publicidad (CPA)", montoPEN: cpaPEN, signo: "-" },
    ...(rechazoPEN > 0 ? [{ concepto: "Rechazos de contraentrega (esperado)", montoPEN: rechazoPEN, signo: "-" as const }] : []),
    ...(impuestoPEN > 0 ? [{ concepto: "Impuesto", montoPEN: impuestoPEN, signo: "-" as const }] : []),
  ];

  return {
    precioVentaPEN,
    valorPercibidoPEN,
    ahorroClientePEN: Math.max(0, round2(valorPercibidoPEN - precioVentaPEN)),
    primaConocimientoPEN: round2(precioVentaPEN - referenciaPEN),
    costoProductosPEN,
    mermaPEN,
    costoValorAgregadoPEN: costoVA,
    envio,
    totalClientePEN,
    comisionPEN,
    cpaPEN,
    rechazoPEN,
    impuestoPEN,
    gananciaNetaPEN,
    margenNetoPct,
    precioMinimoSaludablePEN,
    cpaEquilibrioPEN: round2(gananciaNetaPEN + cpaPEN),
    alertas,
    desglose,
  };
}

export const evaluarOferta = (o: OfertaBase, opts: OpcionesVenta, cfg: ConfigNegocio = CONFIG_DEFAULT, catalogo: Producto[] = PRODUCTOS) =>
  evaluarPedido([{ oferta: o, cantidad: 1 }], opts, cfg, catalogo);

/* ---------- lote de importación ---------- */

/**
 * Valor del lote = Σ cantidad × costoUSD + flete declarado.
 * Compara contra cfg.limiteLoteUSD (referencia que tú defines; valida la norma vigente con un agente de aduanas).
 */
export function verificarLote(items: ItemLote[], fleteUSD: number, cfg: ConfigNegocio = CONFIG_DEFAULT, catalogo: Producto[] = PRODUCTOS): ResultadoLote {
  const valorMercaderiaUSD = round2(items.reduce((s, it) => s + buscar(it.productoId, catalogo).costoUSD * Math.max(0, it.cantidad), 0));
  const totalUSD = round2(valorMercaderiaUSD + Math.max(0, fleteUSD));
  const supera = totalUSD > cfg.limiteLoteUSD;
  return {
    valorMercaderiaUSD,
    fleteUSD: round2(Math.max(0, fleteUSD)),
    totalUSD,
    totalPEN: round2(totalUSD * cfg.tipoCambio),
    limiteUSD: cfg.limiteLoteUSD,
    usoPct: cfg.limiteLoteUSD > 0 ? totalUSD / cfg.limiteLoteUSD : 0,
    supera,
    alerta: supera
      ? {
          nivel: "error",
          codigo: "LOTE_SUPERA_LIMITE",
          mensaje: `El lote suma US$ ${totalUSD.toFixed(2)} y supera la referencia de US$ ${cfg.limiteLoteUSD}. Puede aplicar otro régimen aduanero y tributos: consúltalo con un agente de aduanas antes de comprar. Dividir una compra para no pasar el límite no está permitido.`,
        }
      : null,
  };
}

/* ---------- utilidades ---------- */

function fmt(n: number): string {
  return Number.isFinite(n) ? `S/ ${n.toFixed(2)}` : "—";
}
