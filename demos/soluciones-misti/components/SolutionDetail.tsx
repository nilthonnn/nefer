"use client";

import Link from "next/link";
import { ArrowLeft, BadgeCheck, BookOpen, Check, ClipboardCheck, FlaskConical, Lightbulb, Lock, Package, Plus, Star, Wrench, XCircle } from "lucide-react";
import { useState } from "react";
import { productoPorId } from "@/data/solutions";
import { useCarrito } from "@/lib/cart";
import { evaluarOferta, referenciaOfertaPEN } from "@/lib/engines/valueProfitEngine";
import { soles } from "@/lib/format";
import type { Solucion } from "@/types";
import NichoIcon, { COLOR_NICHO } from "./NichoIcon";

function Estrellas({ n }: { n: number }) {
  return (
    <span className="flex" aria-label={`Utilidad ${n} de 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={14} className={i <= n ? "fill-sol text-sol" : "text-neutral-300"} aria-hidden />
      ))}
    </span>
  );
}

export default function SolutionDetail({ solucion: s }: { solucion: Solucion }) {
  const { agregar, zona } = useCarrito();
  const [ok, setOk] = useState(false);
  const r = evaluarOferta(s, { zona, pago: "yape" });
  const productosPEN = referenciaOfertaPEN(s);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <Link href="/" className="mb-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-misti hover:underline">
        <ArrowLeft size={16} aria-hidden /> Todas las soluciones
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <header className="space-y-3">
            <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${COLOR_NICHO[s.nicho]}`}>
              <NichoIcon nicho={s.nicho} size={16} /> Problema → solución
            </span>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{s.nombre}</h1>
            <p className="text-lg text-neutral-700"><b>El problema:</b> {s.problema}</p>
            <p className="text-lg text-neutral-700"><b>La solución:</b> {s.promesa}</p>
          </header>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-xl font-bold"><Package size={20} aria-hidden /> Qué incluye y por qué lo elegimos</h2>
            {s.items.map((it) => {
              const p = productoPorId(it.productoId);
              return (
                <article key={p.id} className="rounded-2xl border border-sillar-borde bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold">{it.cantidad > 1 ? `${it.cantidad}× ` : ""}{p.nombre}</h3>
                    <Estrellas n={p.curaduria.nivelUtilidad} />
                  </div>
                  <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="flex items-center gap-1 font-semibold text-emerald-800"><BadgeCheck size={16} aria-hidden /> Por qué sí sirve</dt>
                      <dd className="mt-1 text-neutral-700">{p.curaduria.porQueSiSirve}</dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1 font-semibold text-red-800"><XCircle size={16} aria-hidden /> Lo que descartamos</dt>
                      <dd className="mt-1 text-neutral-700">{p.curaduria.descartamos}</dd>
                    </div>
                    <div>
                      <dt className="flex items-center gap-1 font-semibold text-misti"><FlaskConical size={16} aria-hidden /> Prueba de cada lote</dt>
                      <dd className="mt-1 text-neutral-700">{p.curaduria.pruebaDeLote}</dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </section>

          <section className="rounded-2xl border-2 border-misti bg-white p-4">
            <h2 className="flex items-center gap-2 text-xl font-bold"><BookOpen size={20} aria-hidden /> Guía incluida: {s.guia.titulo}</h2>
            <ol className="mt-3 space-y-2">
              {s.guia.pasos.map((p, i) => (
                <li key={p} className={`flex gap-3 ${i >= 2 ? "select-none blur-[3px]" : ""}`} aria-hidden={i >= 2}>
                  <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-misti text-sm font-bold text-white">{i + 1}</span>
                  <span className="pt-0.5">{p}</span>
                </li>
              ))}
            </ol>
            {s.guia.pasos.length > 2 && (
              <p className="mt-3 flex items-center gap-2 rounded-lg bg-misti-claro px-3 py-2 text-sm font-semibold text-misti-oscuro">
                <Lock size={16} aria-hidden /> La guía completa ({s.guia.pasos.length} pasos) llega impresa con tu pedido y en PDF por WhatsApp.
              </p>
            )}
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <section className="rounded-2xl bg-sol-claro p-4">
              <h2 className="flex items-center gap-2 font-bold text-amber-900"><Lightbulb size={18} aria-hidden /> Tip del experto</h2>
              <p className="mt-2 text-sm text-amber-950">{s.tipExperto}</p>
            </section>
            <section className="rounded-2xl border border-sillar-borde bg-white p-4">
              <h2 className="flex items-center gap-2 font-bold"><ClipboardCheck size={18} aria-hidden /> Antes de pedir</h2>
              <ul className="mt-2 space-y-1 text-sm">
                {s.checklist.map((c) => <li key={c} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden />{c}</li>)}
              </ul>
            </section>
            <section className="rounded-2xl border border-sillar-borde bg-white p-4 sm:col-span-2">
              <h2 className="flex items-center gap-2 font-bold"><Wrench size={18} aria-hidden /> Compatibilidad</h2>
              <ul className="mt-2 flex flex-wrap gap-2 text-sm">
                {s.compatibilidad.map((c) => <li key={c} className="rounded-lg bg-sillar px-2 py-1">{c}</li>)}
              </ul>
              {s.repuesto && <p className="mt-3 text-sm text-neutral-600">Recomendado aparte: <b>{s.repuesto}</b>.</p>}
            </section>
          </div>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-sillar-borde bg-white p-4 lg:sticky lg:top-20">
          <h2 className="font-bold">Lo que recibes</h2>
          <dl className="num space-y-2 text-sm">
            <div className="flex justify-between gap-2"><dt>Productos (precio de mercado)</dt><dd>{soles(productosPEN)}</dd></div>
            <div className="flex justify-between gap-2"><dt>Guía y soporte (valor referencial)</dt><dd>{soles(s.valorServicioPEN)}</dd></div>
            <div className="flex justify-between gap-2 border-t border-sillar-borde pt-2 font-semibold"><dt>Valor total</dt><dd>{soles(r.valorPercibidoPEN)}</dd></div>
          </dl>
          <div>
            <div className="text-sm text-neutral-600">Pagas</div>
            <div className="num text-4xl font-extrabold">{soles(r.precioVentaPEN)}</div>
            {r.ahorroClientePEN > 0 && <div className="num mt-1 inline-block rounded-lg bg-emerald-50 px-2 py-1 font-bold text-emerald-800">Ahorras {soles(r.ahorroClientePEN)}</div>}
          </div>
          <p className="num text-sm text-neutral-600">
            Envío: {r.envio.gratis ? "gratis" : soles(r.envio.cobroPEN)} ({zona === "nacional" ? "envío nacional" : "Arequipa"})
          </p>
          <button
            type="button"
            onClick={() => { agregar(s.id); setOk(true); }}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-misti text-lg font-bold text-white hover:bg-misti-oscuro"
          >
            {ok ? <Check aria-hidden /> : <Plus aria-hidden />} {ok ? "Agregado al pedido" : "Agregar al pedido"}
          </button>
          {ok && <Link href="/pedido" className="block text-center text-sm font-semibold text-misti underline">Ir a mi pedido</Link>}
        </aside>
      </div>
    </main>
  );
}
