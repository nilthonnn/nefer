"use client";

import Link from "next/link";
import { MapPin, ShoppingBag } from "lucide-react";
import { TIENDA } from "@/data/config";
import { useCarrito } from "@/lib/cart";

export default function Header() {
  const { unidades } = useCarrito();
  return (
    <header className="sticky top-0 z-20 border-b border-misti-oscuro bg-misti text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight">
          <svg viewBox="0 0 40 24" className="h-6 w-10" aria-hidden>
            <path d="M0 24 15 6l4 3 5-6 16 21z" fill="#f6f3ee" />
            <path d="M15 6l4 3 5-6 3 4-4 2-3-1-3 2z" fill="#fff" opacity=".9" />
          </svg>
          {TIENDA.nombre}
        </Link>
        <span className="hidden items-center gap-1 text-sm text-misti-claro sm:flex">
          <MapPin size={16} aria-hidden /> Arequipa · envíos a todo el Perú
        </span>
        <Link href="/pedido" className="flex min-h-10 items-center gap-2 rounded-lg bg-white/10 px-3 font-semibold hover:bg-white/20">
          <ShoppingBag size={18} aria-hidden />
          <span>Pedido</span>
          {unidades > 0 && <span className="num rounded-full bg-sol px-2 text-sm font-bold text-misti-oscuro">{unidades}</span>}
        </Link>
      </div>
    </header>
  );
}
