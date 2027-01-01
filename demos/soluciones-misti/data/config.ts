import type { ConfigNegocio, MetodoPago, Nicho } from "@/types";

/**
 * Supuestos de ejemplo. Reemplázalos con tus datos reales:
 * - recibos de Shalom u Olva;
 * - panel de anuncios;
 * - tipo de cambio del día;
 * - cuánto vale tu hora.
 */
export const CONFIG_DEFAULT: ConfigNegocio = {
  tipoCambio: 3.47,
  prorrateoImportacionPct: 0.2,
  mermaPct: 0.05,
  cpaPEN: 12,
  impuestoPct: 0,
  capturaConocimientoPct: 0.4,
  tarifaHoraSoportePEN: 30,
  margenMinimoPct: 0.3,
  limiteLoteUSD: 200,
  comisionPago: { yape: 0, plin: 0, transferencia: 0, contraentrega: 0 },
  tasaRechazoContraentrega: 0.08,
  zonas: {
    "aqp-recojo": {
      id: "aqp-recojo",
      nombre: "Recojo en Arequipa",
      operador: "Punto de entrega coordinado por WhatsApp",
      plazo: "Mismo día",
      costoBasePEN: 0,
      pesoIncluidoKg: 99,
      adicionalPorKgPEN: 0,
      recargoClientePEN: 0,
      gratisDesdePEN: 0,
      aceptaContraentrega: false,
    },
    "aqp-delivery": {
      id: "aqp-delivery",
      nombre: "Delivery en Arequipa",
      operador: "Motorizado (Cercado, Cayma, Yanahuara, JLByR, Cerro Colorado y alrededores)",
      plazo: "24 h",
      costoBasePEN: 8,
      pesoIncluidoKg: 5,
      adicionalPorKgPEN: 1,
      recargoClientePEN: 0,
      gratisDesdePEN: 199,
      aceptaContraentrega: true,
    },
    nacional: {
      id: "nacional",
      nombre: "Envío nacional",
      operador: "Shalom u Olva, recojo en agencia",
      plazo: "2–5 días",
      costoBasePEN: 14,
      pesoIncluidoKg: 1,
      adicionalPorKgPEN: 3,
      recargoClientePEN: 2,
      gratisDesdePEN: null,
      aceptaContraentrega: false,
    },
  },
};

export const NOMBRE_PAGO: Record<MetodoPago, string> = {
  yape: "Yape",
  plin: "Plin",
  transferencia: "Transferencia",
  contraentrega: "Contraentrega",
};

export const NICHOS: Nicho[] = [
  { id: "confort-solar-hogar", nombre: "Sol, confort y hogar", resumen: "Radiación fuerte, aire seco y polvo: soluciones para tu casa y tu auto." },
  { id: "movilidad", nombre: "Auto y moto", resumen: "Diagnóstico rápido y seguridad para la ciudad y la ruta del sur." },
  { id: "productividad", nombre: "Trabajo y estudio", resumen: "Escritorio cómodo, buena luz y enchufes seguros." },
];

export const TIENDA = {
  nombre: process.env.NEXT_PUBLIC_STORE_NAME ?? "Misti Soluciones",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "51999999999",
  pinDueno: process.env.NEXT_PUBLIC_OWNER_PIN ?? "2580",
  experto: "Ingeniero electricista con experiencia en mantenimiento y seguridad",
};
