/* ===================== Catálogo ===================== */

export type NichoId = "confort-solar-hogar" | "movilidad" | "productividad";

export interface Nicho {
  id: NichoId;
  nombre: string;
  resumen: string;
}

/** Filtro de calidad aplicado por el experto antes de vender un producto. */
export interface Curaduria {
  /** 1 = poco útil … 5 = imprescindible. 0 = aún no revisado. */
  nivelUtilidad: 0 | 1 | 2 | 3 | 4 | 5;
  porQueSiSirve: string;
  /** Variantes o versiones que se descartaron y por qué. */
  descartamos: string;
  /** Prueba que se hace a cada lote antes de venderlo. */
  pruebaDeLote: string;
}

/** Producto físico base comprado en Temu. */
export interface Producto {
  id: string;
  nombre: string;
  nicho: NichoId;
  /** Precio pagado en Temu, en dólares, sin flete. */
  costoUSD: number;
  pesoKg: number;
  /** Lo que cobra un vendedor genérico en Perú por el mismo producto suelto (S/). */
  precioReferenciaPEN: number;
  curaduria: Curaduria;
}

export interface ItemOferta {
  productoId: string;
  cantidad: number;
}

/** Lo mínimo que el motor necesita para evaluar cualquier cosa que se vende. */
export interface OfertaBase {
  id: string;
  nombre: string;
  items: ItemOferta[];
  /** Precio que costaría en el mercado local el servicio o consejo incluido (S/). 0 si no incluye. */
  valorServicioPEN: number;
  /** Tiempo de soporte por WhatsApp que se estima por venta. */
  minutosSoporte: number;
  /** Impresión de la guía, tarjeta QR y bolsa (S/). */
  costoMaterialGuiaPEN: number;
  /** Precio fijo opcional. Si no existe, se calcula con la fórmula de valor. */
  precioVentaPEN?: number;
}

export interface Guia {
  titulo: string;
  pasos: string[];
}

/** Problema → solución (productos) + guía + tip experto. */
export interface Solucion extends OfertaBase {
  nicho: NichoId;
  problema: string;
  promesa: string;
  necesidades: NecesidadId[];
  guia: Guia;
  checklist: string[];
  tipExperto: string;
  compatibilidad: string[];
  /** Repuesto o accesorio recomendado que se vende aparte. */
  repuesto?: string;
}

export type NecesidadId =
  | "calor-auto"
  | "habitacion-caliente"
  | "aire-seco-polvo"
  | "bateria-madrugada"
  | "viaje-carretera"
  | "moto-noche"
  | "cuello-ojos"
  | "enchufes-seguros";

export interface Necesidad {
  id: NecesidadId;
  nicho: NichoId;
  pregunta: string;
  contexto: ContextoUso[];
}

export type ContextoUso = "auto" | "moto" | "casa" | "oficina";

/* ===================== Negocio ===================== */

export type ZonaId = "aqp-recojo" | "aqp-delivery" | "nacional";

export interface Zona {
  id: ZonaId;
  nombre: string;
  operador: string;
  plazo: string;
  /** Costo del courier para el primer bloque de peso (S/). */
  costoBasePEN: number;
  pesoIncluidoKg: number;
  /** Costo por cada kg adicional o fracción (S/). */
  adicionalPorKgPEN: number;
  /** Lo que se suma al costo al cobrarle al cliente (embalaje, manejo) (S/). */
  recargoClientePEN: number;
  /** Desde este subtotal (S/) el envío es gratis para el cliente. null = nunca. */
  gratisDesdePEN: number | null;
  aceptaContraentrega: boolean;
}

export type MetodoPago = "yape" | "plin" | "transferencia" | "contraentrega";

export interface ConfigNegocio {
  /** Soles por dólar. */
  tipoCambio: number;
  /** Flete internacional + manejo, como % del costo en soles (0–1). */
  prorrateoImportacionPct: number;
  mermaPct: number;
  /** Publicidad por pedido (S/). */
  cpaPEN: number;
  impuestoPct: number;
  /** Parte del valor del servicio que se cobra al cliente (0–1). El resto es su ahorro. */
  capturaConocimientoPct: number;
  /** Valor de tu hora de soporte (S/). */
  tarifaHoraSoportePEN: number;
  margenMinimoPct: number;
  /** Referencia de valor por lote de importación (US$). */
  limiteLoteUSD: number;
  comisionPago: Record<MetodoPago, number>;
  tasaRechazoContraentrega: number;
  zonas: Record<ZonaId, Zona>;
}

/* ===================== Resultados del motor ===================== */

export type NivelAlerta = "error" | "aviso" | "info";

export interface Alerta {
  nivel: NivelAlerta;
  codigo: "PERDIDA" | "MARGEN_BAJO" | "SOBRE_VALOR" | "SIN_CURADURIA" | "SIN_VALOR_AGREGADO" | "LOTE_SUPERA_LIMITE";
  mensaje: string;
}

export interface LineaDesglose {
  concepto: string;
  montoPEN: number;
  signo: "+" | "-";
}

export interface OpcionesVenta {
  zona: ZonaId;
  pago: MetodoPago;
}

export interface Envio {
  costoPEN: number;
  cobroPEN: number;
  gratis: boolean;
  pesoKg: number;
  faltaParaGratisPEN: number | null;
}

export interface ResultadoVenta {
  precioVentaPEN: number;
  /** Lo que el cliente pagaría por separado: productos al precio de mercado + servicio. */
  valorPercibidoPEN: number;
  ahorroClientePEN: number;
  /** Cuánto del precio corresponde al conocimiento (precio − productos a precio de mercado). */
  primaConocimientoPEN: number;
  costoProductosPEN: number;
  mermaPEN: number;
  costoValorAgregadoPEN: number;
  envio: Envio;
  totalClientePEN: number;
  comisionPEN: number;
  cpaPEN: number;
  rechazoPEN: number;
  impuestoPEN: number;
  gananciaNetaPEN: number;
  margenNetoPct: number;
  /** Precio más bajo que cumple el margen mínimo, terminado en ,90. */
  precioMinimoSaludablePEN: number;
  cpaEquilibrioPEN: number;
  alertas: Alerta[];
  desglose: LineaDesglose[];
}

export interface LineaPedido {
  oferta: OfertaBase;
  cantidad: number;
}

export interface ItemLote {
  productoId: string;
  cantidad: number;
}

export interface ResultadoLote {
  valorMercaderiaUSD: number;
  fleteUSD: number;
  totalUSD: number;
  totalPEN: number;
  limiteUSD: number;
  usoPct: number;
  supera: boolean;
  alerta: Alerta | null;
}

/* ===================== Importador ===================== */

export interface FilaImportada {
  nombre: string;
  costoUSD: number;
  pesoKg: number;
  nicho: NichoId;
  precioReferenciaPEN?: number;
}

export interface ProductoImportado {
  producto: Producto;
  costoPuestoPEN: number;
  precioSugeridoPEN: number;
  /** De dónde salió el precio sugerido. */
  origenPrecio: "mercado" | "minimo-saludable";
  margenNetoPct: number;
}

export interface PackGenerado {
  oferta: OfertaBase;
  tipo: "duo" | "solucion";
  precioVentaPEN: number;
  ahorroClientePEN: number;
  margenNetoPct: number;
}

export interface ResultadoImportacion {
  productos: ProductoImportado[];
  packs: PackGenerado[];
  errores: string[];
}
