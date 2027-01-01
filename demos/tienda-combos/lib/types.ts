export type Categoria = "hogar" | "cocina" | "auto-celular";

export type Etiqueta = "Producto Gancho" | "Alto Margen" | "Complemento";

export type Zona = "lima" | "provincia";

export type MetodoPago = "yape" | "plin" | "contraentrega" | "tarjeta";

export interface Producto {
  id: string;
  nombre: string;
  categoria: Categoria;
  /** Precio pagado en Temu, ya convertido a soles (S/). Sin flete ni importación. */
  costoTemu: number;
  /** Precio de venta sugerido por 1 unidad (S/). */
  precioIndividual: number;
  pesoKg: number;
  volumenL: number;
  etiqueta: Etiqueta;
  /** Problemas concretos del cliente peruano que resuelve. */
  dolores: string[];
  descripcion: string;
  /** Unidades disponibles. Se usa para el aviso honesto de "quedan X". */
  stock: number;
}

/** Una línea de un pack: producto y cantidad. */
export interface ItemPack {
  productoId: string;
  cantidad: number;
}

/** Un pack (presentación de un producto o combo armado) antes de calcular precios. */
export interface Pack {
  id: string;
  nombre: string;
  items: ItemPack[];
  /** Descuento sobre el precio de lista, 0–1. */
  descuentoPct: number;
}

export interface TipoPack {
  id: "unidad" | "duo" | "familiar";
  nombre: string;
  cantidad: number;
  descuentoPct: number;
}

export interface Combo extends Pack {
  descripcion: string;
  categoria: Categoria;
}

export interface TarifaEnvio {
  /** Lo que cobra el courier al negocio (S/). */
  costo: number;
  /** Lo que se le cobra al cliente si no aplica envío gratis (S/). */
  cobroCliente: number;
  operador: string;
  plazo: string;
}

export interface ConfigNegocio {
  /** Flete internacional + manejo prorrateado, como % del costo Temu (0–1). */
  prorrateoImportacionPct: number;
  /** Producto dañado, perdido o regalado, como % del costo puesto (0–1). */
  mermaPct: number;
  /** Costo publicitario por venta (S/). */
  cpa: number;
  /** Impuesto sobre la venta (0–1). 0 si estás en NRUS con cuota fija. */
  impuestoPct: number;
  envio: Record<Zona, TarifaEnvio>;
  /** Desde este subtotal (S/) el envío es gratis para el cliente. null = nunca. */
  envioGratisDesde: number | null;
  /** Comisión sobre el total cobrado (0–1) por método de pago. */
  comisionPago: Record<MetodoPago, number>;
  /** % de pedidos contraentrega que el cliente rechaza (0–1). */
  tasaRechazoContraentrega: number;
  /** Zonas donde se acepta contraentrega. */
  contraentregaZonas: Zona[];
  /** Margen neto mínimo aceptable (0–1). */
  margenMinimoPct: number;
}

export interface OpcionesPedido {
  zona: Zona;
  metodoPago: MetodoPago;
}

export interface LineaDesglose {
  concepto: string;
  monto: number;
  /** "+" ingresa al negocio, "-" sale del negocio. */
  signo: "+" | "-";
}

export interface ResultadoPedido {
  precioLista: number;
  precioVenta: number;
  ahorro: number;
  ahorroPct: number;
  envioCobrado: number;
  envioGratis: boolean;
  totalCliente: number;
  costoProductos: number;
  costoMerma: number;
  costoEnvio: number;
  comision: number;
  cpa: number;
  costoRechazo: number;
  impuesto: number;
  gananciaNeta: number;
  margenNetoPct: number;
  /** CPA máximo con el que la venta aún no pierde dinero. */
  cpaEquilibrio: number;
  bajoMargen: boolean;
  desglose: LineaDesglose[];
}

export interface Sugerencia {
  producto: Producto;
  antes: ResultadoPedido;
  despues: ResultadoPedido;
}
