import { CONFIG_DEFAULT, NOMBRE_PAGO, TIENDA } from "@/data/config";
import { soles } from "@/lib/format";
import type { MetodoPago, ResultadoVenta, Solucion, ZonaId } from "@/types";

export interface DatosCliente {
  nombre: string;
  ubicacion: string;
  zona: ZonaId;
  pago: MetodoPago;
  nota: string;
}

export function textoPedido(lineas: { solucion: Solucion; cantidad: number; precio: number }[], r: ResultadoVenta, c: DatosCliente): string {
  const zona = CONFIG_DEFAULT.zonas[c.zona];
  return [
    `Hola ${TIENDA.nombre}, quiero este pedido:`,
    "",
    ...lineas.map((l, i) => `${i + 1}. ${l.solucion.nombre} ×${l.cantidad}: ${soles(l.precio * l.cantidad)} (incluye guía: ${l.solucion.guia.titulo})`),
    "",
    `Subtotal: ${soles(r.precioVentaPEN)}`,
    `Envío (${zona.nombre}): ${r.envio.gratis ? "GRATIS" : soles(r.envio.cobroPEN)}`,
    `*Total: ${soles(r.totalClientePEN)}*`,
    "",
    `Nombre: ${c.nombre || "(por completar)"}`,
    `${c.zona === "nacional" ? "Ciudad y agencia" : c.zona === "aqp-delivery" ? "Distrito y referencia" : "Recojo"}: ${c.ubicacion || "(por coordinar)"}`,
    `Pago: ${NOMBRE_PAGO[c.pago]}`,
    ...(c.nota ? [`Nota: ${c.nota}`] : []),
  ].join("\n");
}

export const linkWhatsApp = (texto: string, numero: string = TIENDA.whatsapp): string =>
  `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent(texto)}`;
