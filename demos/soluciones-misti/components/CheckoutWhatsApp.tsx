"use client";

import Link from "next/link";
import { BookOpen, MessageCircle, Minus, Plus, Truck } from "lucide-react";
import { useMemo, useState } from "react";
import { CONFIG_DEFAULT, NOMBRE_PAGO } from "@/data/config";
import { useCarrito } from "@/lib/cart";
import { evaluarPedido, pagoDisponible, precioOfertaPEN } from "@/lib/engines/valueProfitEngine";
import { soles } from "@/lib/format";
import { linkWhatsApp, textoPedido } from "@/lib/whatsapp";
import type { MetodoPago, ZonaId } from "@/types";

const ZONAS: ZonaId[] = ["aqp-delivery", "aqp-recojo", "nacional"];
const PAGOS: MetodoPago[] = ["yape", "plin", "transferencia", "contraentrega"];

export default function CheckoutWhatsApp() {
  const { lineas, cambiar, zona, setZona } = useCarrito();
  const [pago, setPago] = useState<MetodoPago>("yape");
  const [nombre, setNombre] = useState("");
  const [ubicacion, setUbicacion] = useState("");
  const [nota, setNota] = useState("");

  const pagoValido: MetodoPago = pagoDisponible(pago, zona) ? pago : "yape";
  const r = useMemo(
    () => (lineas.length ? evaluarPedido(lineas.map((l) => ({ oferta: l.solucion, cantidad: l.cantidad })), { zona, pago: pagoValido }) : null),
    [lineas, zona, pagoValido],
  );

  if (!lineas.length || !r) {
    return (
      <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-sillar-borde">
        <p className="text-lg font-semibold">Tu pedido está vacío.</p>
        <Link href="/#asistente" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-misti px-4 font-bold text-white">Encontrar mi solución</Link>
      </div>
    );
  }

  const texto = textoPedido(
    lineas.map((l) => ({ solucion: l.solucion, cantidad: l.cantidad, precio: precioOfertaPEN(l.solucion) })),
    r,
    { nombre, ubicacion, zona, pago: pagoValido, nota },
  );
  const z = CONFIG_DEFAULT.zonas[zona];
  const input = "min-h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-5">
        <ul className="divide-y divide-sillar-borde rounded-2xl bg-white ring-1 ring-sillar-borde">
          {lineas.map((l) => (
            <li key={l.solucion.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{l.solucion.nombre}</div>
                <div className="flex items-center gap-1 text-xs text-misti"><BookOpen size={14} aria-hidden /> Incluye guía: {l.solucion.guia.titulo}</div>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Quitar uno" onClick={() => cambiar(l.solucion.id, -1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-300"><Minus size={16} /></button>
                <span className="num w-6 text-center">{l.cantidad}</span>
                <button type="button" aria-label="Agregar uno" onClick={() => cambiar(l.solucion.id, 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-300"><Plus size={16} /></button>
              </div>
              <div className="num w-24 text-right font-bold">{soles(precioOfertaPEN(l.solucion) * l.cantidad)}</div>
            </li>
          ))}
        </ul>

        <fieldset className="space-y-2">
          <legend className="mb-2 flex items-center gap-2 font-bold"><Truck size={18} aria-hidden /> Entrega</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {ZONAS.map((id) => {
              const zz = CONFIG_DEFAULT.zonas[id];
              return (
                <button key={id} type="button" aria-pressed={zona === id} onClick={() => setZona(id)} className={`rounded-xl border p-3 text-left ${zona === id ? "border-misti bg-misti-claro" : "border-sillar-borde bg-white"}`}>
                  <span className="block font-bold">{zz.nombre}</span>
                  <span className="block text-xs text-neutral-600">{zz.plazo}</span>
                </button>
              );
            })}
          </div>
          <p className="text-sm text-neutral-600">
            {z.operador}. Peso del pedido: <span className="num">{r.envio.pesoKg} kg</span>.
          </p>
          <label htmlFor="ubic" className="block text-sm font-semibold">
            {zona === "nacional" ? "Ciudad y agencia de Shalom u Olva" : zona === "aqp-delivery" ? "Distrito y referencia" : "Horario preferido de recojo"}
          </label>
          <input id="ubic" className={input} value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} placeholder={zona === "nacional" ? "Ej.: Juliaca, Shalom Av. Circunvalación" : zona === "aqp-delivery" ? "Ej.: Cayma, cerca al Real Plaza" : "Ej.: sábado en la mañana"} />
          <label htmlFor="nom" className="block text-sm font-semibold">Tu nombre</label>
          <input id="nom" className={input} value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" />
          <label htmlFor="nota" className="block text-sm font-semibold">Nota (modelo del auto, medidas, dudas)</label>
          <input id="nota" className={input} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: Toyota Yaris 2015, parabrisas de 140 cm" />
        </fieldset>

        <fieldset>
          <legend className="mb-2 font-bold">Pago</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PAGOS.map((m) => (
              <button key={m} type="button" disabled={!pagoDisponible(m, zona)} aria-pressed={pagoValido === m} onClick={() => setPago(m)} className={`min-h-11 rounded-xl border text-sm font-semibold disabled:opacity-40 ${pagoValido === m ? "border-misti bg-misti-claro" : "border-sillar-borde bg-white"}`}>
                {NOMBRE_PAGO[m]}
              </button>
            ))}
          </div>
          {!z.aceptaContraentrega && <p className="mt-1 text-xs text-neutral-500">La contraentrega solo está disponible para delivery en Arequipa.</p>}
        </fieldset>
      </div>

      <aside className="h-fit space-y-3 rounded-2xl bg-white p-4 ring-1 ring-sillar-borde lg:sticky lg:top-20">
        <h2 className="text-lg font-bold">Resumen</h2>
        <dl className="num space-y-1 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{soles(r.precioVentaPEN)}</dd></div>
          <div className="flex justify-between text-neutral-600"><dt>Valor de lo que recibes</dt><dd>{soles(r.valorPercibidoPEN)}</dd></div>
          {r.ahorroClientePEN > 0 && <div className="flex justify-between font-semibold text-emerald-700"><dt>Ahorras</dt><dd>{soles(r.ahorroClientePEN)}</dd></div>}
          <div className="flex justify-between"><dt>Envío</dt><dd>{r.envio.gratis ? "GRATIS" : soles(r.envio.cobroPEN)}</dd></div>
          <div className="flex justify-between border-t border-sillar-borde pt-2 text-xl font-extrabold"><dt>Total</dt><dd>{soles(r.totalClientePEN)}</dd></div>
        </dl>
        {r.envio.faltaParaGratisPEN !== null && r.envio.faltaParaGratisPEN > 0 && (
          <p className="num rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">Te faltan {soles(r.envio.faltaParaGratisPEN)} para delivery gratis.</p>
        )}
        <a href={linkWhatsApp(texto)} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-wsp text-lg font-extrabold text-white hover:brightness-95">
          <MessageCircle aria-hidden /> Pedir por WhatsApp
        </a>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-yape px-2 py-0.5 text-white">Yape</span>
          <span className="rounded-full bg-plin px-2 py-0.5 text-white">Plin</span>
          <span className="rounded-full bg-sillar px-2 py-0.5">Transferencia</span>
          <span className="rounded-full bg-sillar px-2 py-0.5">Contraentrega AQP</span>
        </div>
        <details className="text-xs text-neutral-500">
          <summary className="cursor-pointer">Ver el mensaje</summary>
          <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-sillar p-2 font-sans">{texto}</pre>
        </details>
      </aside>
    </div>
  );
}
