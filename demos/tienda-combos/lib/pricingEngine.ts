/**
 * Motor de rentabilidad en soles (S/).
 * Todas las fórmulas están documentadas en CLAUDE.md. Si cambias una aquí, cámbiala allá.
 *
 * Funciones puras: no leen estado global salvo los valores por defecto,
 * así se pueden probar y reutilizar en el servidor cuando haya backend.
 */
import { CONFIG_DEFAULT, NOMBRE_PAGO, TIPOS_PACK } from "@/data/config";
import { PRODUCTOS } from "@/data/products";
import type {
  ConfigNegocio,
  ItemPack,
  LineaDesglose,
  MetodoPago,
  OpcionesPedido,
  Pack,
  Producto,
  ResultadoPedido,
  Sugerencia,
  TipoPack,
  Zona,
} from "@/lib/types";

/** Redondeo a céntimos que corrige el ruido de coma flotante (13.5 × 1.15 = 15.524999… → 15.53). */
export const round2 = (n: number): number => Math.round(Number((n * 100).toFixed(8))) / 100;

/** Precio psicológico terminado en ,90 sin pasarse del valor original. Mínimo S/ 9,90. */
export function precioPsicologico(x: number): number {
  return Math.max(9.9, round2(Math.floor(x + 0.1) - 0.1));
}

/** Costo puesto en Perú = costo Temu × (1 + prorrateo de importación). */
export function costoPuesto(p: Producto, cfg: ConfigNegocio = CONFIG_DEFAULT): number {
  return round2(p.costoTemu * (1 + cfg.prorrateoImportacionPct));
}

function buscar(id: string, catalogo: Producto[]): Producto {
  const p = catalogo.find((x) => x.id === id);
  if (!p) throw new Error(`Producto no encontrado: ${id}`);
  return p;
}

/** Suma cantidades si el mismo producto aparece varias veces. */
export function normalizarItems(items: ItemPack[]): ItemPack[] {
  const m = new Map<string, number>();
  for (const it of items) if (it.cantidad > 0) m.set(it.productoId, (m.get(it.productoId) ?? 0) + it.cantidad);
  return [...m].map(([productoId, cantidad]) => ({ productoId, cantidad }));
}

export function precioListaPack(pack: Pack, catalogo: Producto[] = PRODUCTOS): number {
  return round2(pack.items.reduce((s, it) => s + buscar(it.productoId, catalogo).precioIndividual * it.cantidad, 0));
}

/** Precio de venta del pack: lista × (1 − descuento), redondeado a ,90. Sin descuento se respeta la lista. */
export function precioVentaPack(pack: Pack, catalogo: Producto[] = PRODUCTOS): number {
  const lista = precioListaPack(pack, catalogo);
  if (pack.descuentoPct <= 0) return lista;
  return Math.min(lista, precioPsicologico(lista * (1 - pack.descuentoPct)));
}

export function packDeProducto(p: Producto, tipo: TipoPack): Pack {
  return {
    id: `${p.id}-${tipo.id}`,
    nombre: tipo.cantidad === 1 ? p.nombre : `${tipo.nombre} · ${p.nombre}`,
    items: [{ productoId: p.id, cantidad: tipo.cantidad }],
    descuentoPct: tipo.descuentoPct,
  };
}

export function pagoDisponible(metodo: MetodoPago, zona: Zona, cfg: ConfigNegocio = CONFIG_DEFAULT): boolean {
  return metodo !== "contraentrega" || cfg.contraentregaZonas.includes(zona);
}

/** Envío que paga el cliente: gratis si el subtotal llega al umbral. */
export function envioCliente(subtotal: number, zona: Zona, cfg: ConfigNegocio = CONFIG_DEFAULT) {
  const gratis = cfg.envioGratisDesde !== null && subtotal >= cfg.envioGratisDesde;
  return { gratis, monto: gratis ? 0 : cfg.envio[zona].cobroCliente, faltaParaGratis: cfg.envioGratisDesde === null ? null : Math.max(0, round2(cfg.envioGratisDesde - subtotal)) };
}

/**
 * Calcula un pedido completo (uno o varios packs que viajan en el mismo envío).
 *
 * ganancia = precioVenta + envioCobrado
 *          − costoProductos − merma − costoEnvio − comisión − CPA − rechazoContraentrega − impuesto
 * margen % = ganancia / precioVenta
 */
export function calcularPedido(
  packs: Pack[],
  opts: OpcionesPedido,
  cfg: ConfigNegocio = CONFIG_DEFAULT,
  catalogo: Producto[] = PRODUCTOS,
): ResultadoPedido {
  const precioLista = round2(packs.reduce((s, p) => s + precioListaPack(p, catalogo), 0));
  const precioVenta = round2(packs.reduce((s, p) => s + precioVentaPack(p, catalogo), 0));
  const ahorro = round2(precioLista - precioVenta);

  const costoProductos = round2(
    packs.reduce((s, p) => s + p.items.reduce((a, it) => a + costoPuesto(buscar(it.productoId, catalogo), cfg) * it.cantidad, 0), 0),
  );
  const costoMerma = round2(costoProductos * cfg.mermaPct);

  const env = envioCliente(precioVenta, opts.zona, cfg);
  const envioCobrado = env.monto;
  const totalCliente = round2(precioVenta + envioCobrado);
  const costoEnvio = cfg.envio[opts.zona].costo;

  const comision = round2(totalCliente * cfg.comisionPago[opts.metodoPago]);
  const costoRechazo = opts.metodoPago === "contraentrega" ? round2(cfg.tasaRechazoContraentrega * costoEnvio * 2) : 0;
  const impuesto = round2(totalCliente * cfg.impuestoPct);
  const cpa = round2(cfg.cpa);

  const gananciaNeta = round2(
    precioVenta + envioCobrado - costoProductos - costoMerma - costoEnvio - comision - cpa - costoRechazo - impuesto,
  );
  const margenNetoPct = precioVenta > 0 ? gananciaNeta / precioVenta : 0;

  const desglose: LineaDesglose[] = [
    { concepto: "Precio de venta del pack", monto: precioVenta, signo: "+" },
    { concepto: env.gratis ? "Envío cobrado (gratis para el cliente)" : "Envío cobrado al cliente", monto: envioCobrado, signo: "+" },
    { concepto: "Costo puesto de productos", monto: costoProductos, signo: "-" },
    { concepto: `Merma (${Math.round(cfg.mermaPct * 100)} %)`, monto: costoMerma, signo: "-" },
    { concepto: `Courier ${opts.zona === "lima" ? "Lima" : "provincia"}`, monto: costoEnvio, signo: "-" },
    { concepto: `Comisión ${NOMBRE_PAGO[opts.metodoPago]}`, monto: comision, signo: "-" },
    { concepto: "Publicidad (CPA)", monto: cpa, signo: "-" },
    ...(costoRechazo > 0 ? [{ concepto: "Rechazos contraentrega (esperado)", monto: costoRechazo, signo: "-" as const }] : []),
    ...(impuesto > 0 ? [{ concepto: "Impuesto", monto: impuesto, signo: "-" as const }] : []),
  ];

  return {
    precioLista,
    precioVenta,
    ahorro,
    ahorroPct: precioLista > 0 ? ahorro / precioLista : 0,
    envioCobrado,
    envioGratis: env.gratis,
    totalCliente,
    costoProductos,
    costoMerma,
    costoEnvio,
    comision,
    cpa,
    costoRechazo,
    impuesto,
    gananciaNeta,
    margenNetoPct,
    cpaEquilibrio: round2(gananciaNeta + cpa),
    bajoMargen: margenNetoPct < cfg.margenMinimoPct,
    desglose,
  };
}

export const calcularPack = (pack: Pack, opts: OpcionesPedido, cfg: ConfigNegocio = CONFIG_DEFAULT, catalogo: Producto[] = PRODUCTOS) =>
  calcularPedido([pack], opts, cfg, catalogo);

/** Agrega 1 unidad de un producto al pack, con el mismo descuento del pack. */
export function agregarAlPack(pack: Pack, productoId: string): Pack {
  return { ...pack, items: normalizarItems([...pack.items, { productoId, cantidad: 1 }]) };
}

/**
 * Si el pack queda bajo el margen mínimo, prueba agregar cada "Complemento"
 * y devuelve el que deja el mayor margen %. null si no hace falta o si ninguno mejora.
 */
export function sugerirComplemento(
  pack: Pack,
  opts: OpcionesPedido,
  cfg: ConfigNegocio = CONFIG_DEFAULT,
  catalogo: Producto[] = PRODUCTOS,
): Sugerencia | null {
  const antes = calcularPack(pack, opts, cfg, catalogo);
  if (!antes.bajoMargen) return null;
  let mejor: Sugerencia | null = null;
  for (const c of catalogo.filter((p) => p.etiqueta === "Complemento")) {
    const despues = calcularPack(agregarAlPack(pack, c.id), opts, cfg, catalogo);
    if (despues.margenNetoPct > antes.margenNetoPct && (!mejor || despues.margenNetoPct > mejor.despues.margenNetoPct)) {
      mejor = { producto: c, antes, despues };
    }
  }
  return mejor;
}

/** Complemento barato para ofrecer al cliente en el carrito (upsell), sin mostrar márgenes. */
export function complementoParaCliente(idsEnCarrito: string[], catalogo: Producto[] = PRODUCTOS): Producto | null {
  const opciones = catalogo
    .filter((p) => p.etiqueta === "Complemento" && !idsEnCarrito.includes(p.id))
    .sort((a, b) => a.precioIndividual - b.precioIndividual);
  return opciones[0] ?? null;
}

/** Todas las presentaciones (1, Dúo, Familiar) de todos los productos. */
export function todosLosPacks(catalogo: Producto[] = PRODUCTOS): Pack[] {
  return catalogo.flatMap((p) => TIPOS_PACK.map((t) => packDeProducto(p, t)));
}
