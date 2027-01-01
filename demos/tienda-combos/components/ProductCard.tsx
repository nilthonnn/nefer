"use client";

import { useState } from "react";
import { TIPOS_PACK } from "@/data/config";
import { soles } from "@/lib/format";
import { packDeProducto, precioListaPack, precioVentaPack } from "@/lib/pricingEngine";
import type { Pack, Producto } from "@/lib/types";
import ProductArt from "./ProductArt";

interface Props {
  producto: Producto;
  onAgregar: (pack: Pack, detalle: string) => void;
}

export default function ProductCard({ producto, onAgregar }: Props) {
  const [tipoId, setTipoId] = useState<(typeof TIPOS_PACK)[number]["id"]>("duo");
  const tipo = TIPOS_PACK.find((t) => t.id === tipoId) ?? TIPOS_PACK[0];
  const pack = packDeProducto(producto, tipo);
  const lista = precioListaPack(pack);
  const venta = precioVentaPack(pack);
  const ahorro = lista - venta;
  const sinStock = producto.stock < tipo.cantidad;

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm">
      <ProductArt categoria={producto.categoria} etiqueta={producto.etiqueta === "Producto Gancho" ? "Recomendado" : undefined} />
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-bold leading-tight">{producto.nombre}</h3>
        {producto.stock <= 10 && <span className="shrink-0 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Quedan {producto.stock}</span>}
      </div>
      <ul className="space-y-1 text-sm text-neutral-600">
        {producto.dolores.map((d) => (
          <li key={d} className="flex gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-marca" />
            <span>{d}</span>
          </li>
        ))}
      </ul>

      <fieldset className="mt-auto grid grid-cols-3 gap-1.5">
        <legend className="sr-only">Elige tu pack</legend>
        {TIPOS_PACK.map((t) => {
          const p = packDeProducto(producto, t);
          const activo = t.id === tipoId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTipoId(t.id)}
              aria-pressed={activo}
              className={`rounded-lg border px-1 py-2 text-center text-xs leading-tight transition ${activo ? "border-marca bg-marca-claro font-bold text-marca-oscuro" : "border-neutral-200 hover:border-neutral-400"}`}
            >
              <span className="block">{t.nombre.replace(" Ahorro", "")}</span>
              <span className="num block font-semibold">{soles(precioVentaPack(p))}</span>
            </button>
          );
        })}
      </fieldset>

      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          {ahorro > 0 && <div className="num text-sm text-neutral-500 line-through">{soles(lista)}</div>}
          <div className="num whitespace-nowrap text-2xl font-extrabold">{soles(venta)}</div>
        </div>
        {ahorro > 0 && <span className="num whitespace-nowrap rounded-lg bg-green-100 px-2 py-1 text-sm font-bold text-green-800">Ahorras {soles(ahorro)}</span>}
      </div>
      <button
        type="button"
        disabled={sinStock}
        onClick={() => onAgregar(pack, tipo.cantidad > 1 ? `${tipo.nombre}, ${tipo.cantidad} und.` : "1 und.")}
        className="min-h-11 rounded-xl bg-marca px-4 font-bold text-white hover:bg-marca-oscuro disabled:bg-neutral-300"
      >
        {sinStock ? "Sin stock para este pack" : "Agregar al pedido"}
      </button>
    </article>
  );
}
