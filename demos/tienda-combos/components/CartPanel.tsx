"use client";

import { useMemo, useState } from "react";
import { CONFIG_DEFAULT, TIPOS_PACK } from "@/data/config";
import { soles } from "@/lib/format";
import { calcularPedido, complementoParaCliente, packDeProducto, pagoDisponible, precioVentaPack } from "@/lib/pricingEngine";
import type { MetodoPago, Pack, Producto, Zona } from "@/lib/types";
import { linkWhatsApp, NOMBRE_PAGO, textoPedido } from "@/lib/whatsapp";
import PaymentBadges from "./PaymentBadges";

export interface LineaPedido {
  pack: Pack;
  detalle: string;
  veces: number;
}

interface Props {
  lineas: LineaPedido[];
  onCambiar: (packId: string, delta: number) => void;
  onAgregar: (pack: Pack, detalle: string) => void;
}

const METODOS: MetodoPago[] = ["yape", "plin", "contraentrega", "tarjeta"];

export default function CartPanel({ lineas, onCambiar, onAgregar }: Props) {
  const [zona, setZona] = useState<Zona>("lima");
  const [metodo, setMetodo] = useState<MetodoPago>("yape");
  const [nombre, setNombre] = useState("");
  const [ubicacion, setUbicacion] = useState("");

  const metodoValido = pagoDisponible(metodo, zona) ? metodo : "yape";
  const packs = useMemo(() => lineas.flatMap((l) => Array.from({ length: l.veces }, () => l.pack)), [lineas]);
  const r = useMemo(() => calcularPedido(packs, { zona, metodoPago: metodoValido }), [packs, zona, metodoValido]);
  const ids = lineas.flatMap((l) => l.pack.items.map((i) => i.productoId));
  const upsell: Producto | null = lineas.length ? complementoParaCliente(ids) : null;
  const umbral = CONFIG_DEFAULT.envioGratisDesde;
  const falta = umbral === null ? null : Math.max(0, umbral - r.precioVenta);
  const tarifa = CONFIG_DEFAULT.envio[zona];

  const texto = textoPedido(
    lineas.map((l) => ({ nombre: l.pack.nombre, detalle: `${l.detalle}${l.veces > 1 ? ` ×${l.veces}` : ""}`, precio: precioVentaPack(l.pack) * l.veces })),
    r,
    { nombre, ubicacion, zona, metodoPago: metodoValido },
  );

  return (
    <aside id="pedido" className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
      <h2 className="text-xl font-extrabold">Tu pedido</h2>

      {lineas.length === 0 ? (
        <p className="rounded-xl bg-neutral-100 p-4 text-sm text-neutral-600">
          Aún no agregas nada. Los packs y combos salen más baratos y comparten un solo envío.
        </p>
      ) : (
        <ul className="divide-y divide-neutral-100">
          {lineas.map((l) => (
            <li key={l.pack.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{l.pack.nombre}</div>
                <div className="text-xs text-neutral-500">{l.detalle}</div>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Quitar uno" onClick={() => onCambiar(l.pack.id, -1)} className="h-8 w-8 rounded-lg border border-neutral-300 font-bold">−</button>
                <span className="num w-5 text-center text-sm">{l.veces}</span>
                <button type="button" aria-label="Agregar uno" onClick={() => onCambiar(l.pack.id, 1)} className="h-8 w-8 rounded-lg border border-neutral-300 font-bold">+</button>
              </div>
              <div className="num w-20 text-right text-sm font-bold">{soles(precioVentaPack(l.pack) * l.veces)}</div>
            </li>
          ))}
        </ul>
      )}

      {upsell && (
        <div className="flex items-center gap-3 rounded-xl bg-marca-claro p-3 text-sm">
          <div className="min-w-0 flex-1">
            <span className="font-semibold">Agrégale {upsell.nombre}</span> por solo <span className="num font-bold">{soles(upsell.precioIndividual)}</span>
          </div>
          <button type="button" onClick={() => onAgregar(packDeProducto(upsell, TIPOS_PACK[0]), "1 und.")} className="shrink-0 rounded-lg bg-marca px-3 py-2 font-bold text-white">
            Agregar
          </button>
        </div>
      )}

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-bold">¿A dónde lo enviamos?</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["lima", "provincia"] as Zona[]).map((z) => (
            <button key={z} type="button" aria-pressed={zona === z} onClick={() => setZona(z)} className={`rounded-xl border p-2 text-left text-sm ${zona === z ? "border-marca bg-marca-claro" : "border-neutral-200"}`}>
              <span className="block font-bold">{z === "lima" ? "Lima Metropolitana" : "Provincias"}</span>
              <span className="num block text-xs text-neutral-600">{soles(CONFIG_DEFAULT.envio[z].cobroCliente)} · {CONFIG_DEFAULT.envio[z].plazo}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-neutral-500">{tarifa.operador}</p>
        <label className="text-sm font-semibold" htmlFor="ubicacion">{zona === "lima" ? "Distrito" : "Ciudad y agencia Shalom/Olva"}</label>
        <input id="ubicacion" value={ubicacion} onChange={(e) => setUbicacion(e.target.value)} placeholder={zona === "lima" ? "Ej.: San Juan de Lurigancho" : "Ej.: Arequipa, agencia Shalom Av. Parra"} className="min-h-11 rounded-xl border border-neutral-300 px-3 text-base" />
        <label className="text-sm font-semibold" htmlFor="nombre">Tu nombre</label>
        <input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" className="min-h-11 rounded-xl border border-neutral-300 px-3 text-base" />
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-bold">¿Cómo pagas?</legend>
        <div className="grid grid-cols-2 gap-2">
          {METODOS.map((m) => {
            const ok = pagoDisponible(m, zona);
            return (
              <button key={m} type="button" disabled={!ok} aria-pressed={metodoValido === m} onClick={() => setMetodo(m)} className={`min-h-11 rounded-xl border px-2 text-sm font-semibold disabled:opacity-40 ${metodoValido === m ? "border-marca bg-marca-claro" : "border-neutral-200"}`}>
                {NOMBRE_PAGO[m]}
              </button>
            );
          })}
        </div>
        {zona === "provincia" && <p className="mt-1 text-xs text-neutral-500">En provincias el pago es adelantado con Yape, Plin o tarjeta.</p>}
      </fieldset>

      <dl className="num space-y-1 border-t border-neutral-200 pt-3 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{soles(r.precioVenta)}</dd></div>
        {r.ahorro > 0 && <div className="flex justify-between font-semibold text-green-700"><dt>Estás ahorrando</dt><dd>{soles(r.ahorro)}</dd></div>}
        <div className="flex justify-between"><dt>Envío</dt><dd>{lineas.length === 0 ? "—" : r.envioGratis ? "GRATIS" : soles(r.envioCobrado)}</dd></div>
        <div className="flex justify-between pt-1 text-lg font-extrabold"><dt>Total</dt><dd>{soles(lineas.length ? r.totalCliente : 0)}</dd></div>
      </dl>

      {falta !== null && lineas.length > 0 && (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-neutral-200">
            <div className="h-full bg-green-600 transition-all" style={{ width: `${Math.min(100, (r.precioVenta / (umbral ?? 1)) * 100)}%` }} />
          </div>
          <p className="mt-1 text-xs font-semibold text-neutral-700">
            {falta > 0 ? `Te faltan ${soles(falta)} para envío GRATIS` : "¡Tienes envío GRATIS!"}
          </p>
        </div>
      )}

      <a
        href={lineas.length ? linkWhatsApp(texto) : undefined}
        aria-disabled={!lineas.length}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-lg font-extrabold text-white ${lineas.length ? "bg-wsp hover:brightness-95" : "pointer-events-none bg-neutral-300"}`}
      >
        Pedir por WhatsApp
      </a>
      <PaymentBadges compacto />
      {lineas.length > 0 && (
        <details className="text-xs text-neutral-500">
          <summary className="cursor-pointer">Ver el mensaje que se enviará</summary>
          <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-neutral-100 p-2 font-sans">{texto}</pre>
        </details>
      )}
    </aside>
  );
}
