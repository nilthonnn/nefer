"use client";

import { productoPorId } from "@/data/products";
import { porcentaje, soles } from "@/lib/format";
import { precioListaPack, precioVentaPack } from "@/lib/pricingEngine";
import type { Combo, Pack } from "@/lib/types";
import ProductArt from "./ProductArt";

export default function ComboCard({ combo, onAgregar }: { combo: Combo; onAgregar: (pack: Pack, detalle: string) => void }) {
  const lista = precioListaPack(combo);
  const venta = precioVentaPack(combo);
  const ahorro = lista - venta;
  return (
    <article className="grid grid-cols-1 gap-3 rounded-2xl border-2 border-marca bg-white p-3 sm:grid-cols-[200px_minmax(0,1fr)]">
      <ProductArt categoria={combo.categoria} etiqueta={`−${porcentaje(ahorro / lista, 0)}`} />
      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="text-lg font-extrabold leading-tight">{combo.nombre}</h3>
        <p className="text-sm text-neutral-600">{combo.descripcion}</p>
        <ul className="text-sm">
          {combo.items.map((it) => (
            <li key={it.productoId}>
              <span className="font-semibold">{it.cantidad}×</span> {productoPorId(it.productoId).nombre}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="num text-sm text-neutral-500 line-through">{soles(lista)}</div>
            <div className="num text-2xl font-extrabold">{soles(venta)}</div>
          </div>
          <span className="num whitespace-nowrap rounded-lg bg-green-100 px-2 py-1 text-sm font-bold text-green-800">Ahorras {soles(ahorro)}</span>
        </div>
        <button type="button" onClick={() => onAgregar(combo, "combo")} className="min-h-11 rounded-xl bg-neutral-900 px-4 font-bold text-white hover:bg-neutral-700">
          Agregar combo
        </button>
      </div>
    </article>
  );
}
