import type { ConfigNegocio, MetodoPago, TipoPack } from "@/lib/types";

export const NOMBRE_PAGO: Record<MetodoPago, string> = {
  yape: "Yape",
  plin: "Plin",
  contraentrega: "Pago contraentrega",
  tarjeta: "Tarjeta (link de pago)",
};

/**
 * Supuestos de ejemplo. Cámbialos con tus números reales
 * (recibos de Shalom/Olva, panel de Meta/TikTok Ads, comisiones de tu pasarela).
 */
export const CONFIG_DEFAULT: ConfigNegocio = {
  prorrateoImportacionPct: 0.15,
  mermaPct: 0.05,
  cpa: 8,
  impuestoPct: 0,
  envio: {
    lima: { costo: 10, cobroCliente: 12, operador: "Motorizado propio / courier Lima", plazo: "24–48 h" },
    provincia: { costo: 15, cobroCliente: 18, operador: "Shalom u Olva (recojo en agencia)", plazo: "2–5 días" },
  },
  envioGratisDesde: 149,
  comisionPago: {
    yape: 0,
    plin: 0,
    contraentrega: 0.03,
    tarjeta: 0.045,
  },
  tasaRechazoContraentrega: 0.1,
  contraentregaZonas: ["lima"],
  margenMinimoPct: 0.3,
};

export const TIPOS_PACK: TipoPack[] = [
  { id: "unidad", nombre: "1 unidad", cantidad: 1, descuentoPct: 0 },
  { id: "duo", nombre: "Pack Dúo", cantidad: 2, descuentoPct: 0.1 },
  { id: "familiar", nombre: "Pack Familiar Ahorro", cantidad: 3, descuentoPct: 0.18 },
];

export const TIENDA = {
  nombre: process.env.NEXT_PUBLIC_STORE_NAME ?? "CasaPack Perú",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "51999999999",
  pinDueno: process.env.NEXT_PUBLIC_OWNER_PIN ?? "2580",
};
