import { NOMBRE_PAGO, TIENDA } from "@/data/config";
import { soles } from "@/lib/format";
import type { MetodoPago, ResultadoPedido, Zona } from "@/lib/types";

export interface LineaCarrito {
  nombre: string;
  detalle: string;
  precio: number;
}

export interface DatosCliente {
  nombre: string;
  ubicacion: string;
  zona: Zona;
  metodoPago: MetodoPago;
}

export function textoPedido(lineas: LineaCarrito[], r: ResultadoPedido, c: DatosCliente): string {
  const items = lineas.map((l, i) => `${i + 1}. ${l.nombre}${l.detalle ? ` (${l.detalle})` : ""}: ${soles(l.precio)}`).join("\n");
  return [
    `Hola ${TIENDA.nombre}, quiero hacer este pedido:`,
    "",
    items,
    "",
    `Subtotal: ${soles(r.precioVenta)}${r.ahorro > 0 ? ` (ahorro ${soles(r.ahorro)})` : ""}`,
    `Envío ${c.zona === "lima" ? "Lima" : "provincia"}: ${r.envioGratis ? "GRATIS" : soles(r.envioCobrado)}`,
    `*Total: ${soles(r.totalCliente)}*`,
    "",
    `Nombre: ${c.nombre || "(por completar)"}`,
    `${c.zona === "lima" ? "Distrito" : "Ciudad y agencia"}: ${c.ubicacion || "(por completar)"}`,
    `Pago: ${NOMBRE_PAGO[c.metodoPago]}`,
  ].join("\n");
}

export function linkWhatsApp(texto: string, numero: string = TIENDA.whatsapp): string {
  return `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
}

export { NOMBRE_PAGO };
