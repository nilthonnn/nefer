"use client";

import Link from "next/link";
import { BookOpen, Check, Plus } from "lucide-react";
import { useState } from "react";
import { productoPorId } from "@/data/solutions";
import { useCarrito } from "@/lib/cart";
import { evaluarOferta } from "@/lib/engines/valueProfitEngine";
import { soles } from "@/lib/format";
import type { Solucion } from "@/types";
import NichoIcon, { COLOR_NICHO } from "./NichoIcon";

export default function SolutionCard({ solucion, motivo }: { solucion: Solucion; motivo?: string }) {
  const { agregar, zona } = useCarrito();
  const [agregado, setAgregado] = useState(false);
  const r = evaluarOferta(solucion, { zona, pago: "yape" });

  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-sillar-borde bg-white p-4">
      <div className="flex items-start gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${COLOR_NICHO[solucion.nicho]}`}>
          <NichoIcon nicho={solucion.nicho} size={22} />
        </span>
        <div className="min-w-0">
          <h3 className="font-bold leading-tight">
            <Link href={`/solucion/${solucion.id}`} className="hover:underline">{solucion.nombre}</Link>
          </h3>
          <p className="mt-1 text-sm text-neutral-600">{solucion.problema}</p>
        </div>
      </div>
      {motivo && <p className="rounded-lg bg-sol-claro px-3 py-2 text-sm text-amber-900">{motivo}</p>}
      <ul className="space-y-1 text-sm">
        {solucion.items.map((it) => (
          <li key={it.productoId} className="flex gap-2">
            <Check size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden />
            <span>{it.cantidad > 1 ? `${it.cantidad}× ` : ""}{productoPorId(it.productoId).nombre}</span>
          </li>
        ))}
        <li className="flex gap-2 font-semibold text-misti">
          <BookOpen size={16} className="mt-0.5 shrink-0" aria-hidden />
          <span>Guía: {solucion.guia.titulo} + soporte por WhatsApp</span>
        </li>
      </ul>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-sillar-borde pt-3">
        <div>
          <div className="num text-xs text-neutral-500">Valor {soles(r.valorPercibidoPEN)}</div>
          <div className="num whitespace-nowrap text-2xl font-extrabold">{soles(r.precioVentaPEN)}</div>
        </div>
        {r.ahorroClientePEN > 0 && (
          <span className="num whitespace-nowrap rounded-lg bg-emerald-50 px-2 py-1 text-sm font-bold text-emerald-800">Ahorras {soles(r.ahorroClientePEN)}</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Link href={`/solucion/${solucion.id}`} className="flex min-h-11 items-center justify-center rounded-xl border border-neutral-300 text-sm font-semibold hover:border-neutral-500">
          Ver ficha
        </Link>
        <button
          type="button"
          onClick={() => {
            agregar(solucion.id);
            setAgregado(true);
            setTimeout(() => setAgregado(false), 1500);
          }}
          className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-misti text-sm font-bold text-white hover:bg-misti-oscuro"
        >
          {agregado ? <Check size={18} aria-hidden /> : <Plus size={18} aria-hidden />}
          {agregado ? "Agregado" : "Agregar"}
        </button>
      </div>
    </article>
  );
}
