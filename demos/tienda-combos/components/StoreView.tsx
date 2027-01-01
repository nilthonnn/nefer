"use client";

import Link from "next/link";
import { useState } from "react";
import { CONFIG_DEFAULT, TIENDA } from "@/data/config";
import { COMBOS } from "@/data/combos";
import { PRODUCTOS } from "@/data/products";
import { soles } from "@/lib/format";
import { precioVentaPack } from "@/lib/pricingEngine";
import type { Categoria, Pack } from "@/lib/types";
import CartPanel, { type LineaPedido } from "./CartPanel";
import ComboCard from "./ComboCard";
import PaymentBadges from "./PaymentBadges";
import ProductCard from "./ProductCard";

const CATEGORIAS: { id: Categoria | "todo"; nombre: string }[] = [
  { id: "todo", nombre: "Todo" },
  { id: "cocina", nombre: "Cocina" },
  { id: "hogar", nombre: "Hogar" },
  { id: "auto-celular", nombre: "Auto y celular" },
];

export default function StoreView() {
  const [cat, setCat] = useState<Categoria | "todo">("todo");
  const [lineas, setLineas] = useState<LineaPedido[]>([]);

  const agregar = (pack: Pack, detalle: string) =>
    setLineas((ls) => {
      const i = ls.findIndex((l) => l.pack.id === pack.id);
      if (i === -1) return [...ls, { pack, detalle, veces: 1 }];
      return ls.map((l, j) => (j === i ? { ...l, veces: l.veces + 1 } : l));
    });

  const cambiar = (packId: string, delta: number) =>
    setLineas((ls) => ls.map((l) => (l.pack.id === packId ? { ...l, veces: l.veces + delta } : l)).filter((l) => l.veces > 0));

  const productos = PRODUCTOS.filter((p) => cat === "todo" || p.categoria === cat);
  const combos = COMBOS.filter((c) => cat === "todo" || c.categoria === cat);
  const subtotal = lineas.reduce((s, l) => s + precioVentaPack(l.pack) * l.veces, 0);
  const unidades = lineas.reduce((s, l) => s + l.veces, 0);

  return (
    <div className="pb-24 lg:pb-0">
      <header className="bg-marca text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="text-xl font-extrabold tracking-tight">{TIENDA.nombre}</div>
          <p className="text-sm font-semibold">
            Envío GRATIS desde {soles(CONFIG_DEFAULT.envioGratisDesde ?? 0)} · Lima y provincias
          </p>
        </div>
      </header>

      <section className="border-b border-neutral-200 bg-white">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">Ordena tu casa y tu auto en un solo pedido</h1>
            <p className="mt-2 max-w-xl text-neutral-600">Mientras más llevas, más ahorras. Coordinamos todo por WhatsApp y pagas como prefieras.</p>
          </div>
          <PaymentBadges />
        </div>
        <ul className="mx-auto grid max-w-6xl grid-cols-1 gap-2 px-4 pb-4 text-sm sm:grid-cols-3">
          <li className="rounded-xl bg-neutral-100 p-3"><b>Lima 24–48 h</b> · contraentrega disponible</li>
          <li className="rounded-xl bg-neutral-100 p-3"><b>Provincias</b> · Shalom u Olva, recojo en agencia</li>
          <li className="rounded-xl bg-neutral-100 p-3"><b>Cambio en 7 días</b> si llega fallado</li>
        </ul>
      </section>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <main className="min-w-0 space-y-8">
          <nav className="flex flex-wrap gap-2" aria-label="Categorías">
            {CATEGORIAS.map((c) => (
              <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${cat === c.id ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 bg-white"}`}>
                {c.nombre}
              </button>
            ))}
          </nav>

          {combos.length > 0 && (
            <section>
              <h2 className="mb-3 text-2xl font-extrabold">Combos que más ahorran</h2>
              <div className="grid grid-cols-1 gap-4">
                {combos.map((c) => <ComboCard key={c.id} combo={c} onAgregar={agregar} />)}
              </div>
            </section>
          )}

          <section>
            <h2 className="mb-3 text-2xl font-extrabold">Arma tu pack</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {productos.map((p) => <ProductCard key={p.id} producto={p} onAgregar={agregar} />)}
            </div>
          </section>
        </main>

        <CartPanel lineas={lineas} onCambiar={cambiar} onAgregar={agregar} />
      </div>

      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6 text-sm text-neutral-500">
          <span>Tienda demo con productos y precios de ejemplo. <a href="#" className="underline">Libro de Reclamaciones</a></span>
          <Link href="/simulador" className="underline">Modo dueño</Link>
        </div>
      </footer>

      {unidades > 0 && (
        <a href="#pedido" className="fixed inset-x-3 bottom-3 z-10 flex min-h-12 items-center justify-between rounded-2xl bg-neutral-900 px-4 font-bold text-white shadow-lg lg:hidden" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <span>Ver pedido ({unidades})</span>
          <span className="num">{soles(subtotal)}</span>
        </a>
      )}
    </div>
  );
}
