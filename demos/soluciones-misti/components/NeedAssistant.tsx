"use client";

import { Bike, Building2, Car, Home, MapPin, Sparkles, type LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { NECESIDADES, SOLUCIONES, productoPorId } from "@/data/solutions";
import { useCarrito } from "@/lib/cart";
import type { ContextoUso, NecesidadId, Solucion } from "@/types";
import SolutionCard from "./SolutionCard";

const CONTEXTOS: { id: ContextoUso; nombre: string; icono: LucideIcon }[] = [
  { id: "auto", nombre: "Auto", icono: Car },
  { id: "moto", nombre: "Moto o bici", icono: Bike },
  { id: "casa", nombre: "Casa", icono: Home },
  { id: "oficina", nombre: "Oficina o estudio", icono: Building2 },
];

const utilidadMedia = (s: Solucion) => s.items.reduce((a, it) => a + productoPorId(it.productoId).curaduria.nivelUtilidad, 0) / s.items.length;

export default function NeedAssistant() {
  const { zona, setZona } = useCarrito();
  const [contextos, setContextos] = useState<ContextoUso[]>([]);
  const [elegidas, setElegidas] = useState<NecesidadId[]>(["bateria-madrugada"]);

  const visibles = NECESIDADES.filter((n) => contextos.length === 0 || n.contexto.some((c) => contextos.includes(c)));
  const toggle = <T,>(lista: T[], v: T) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

  const recomendadas = useMemo(
    () =>
      SOLUCIONES.map((s) => ({ s, cubre: s.necesidades.filter((n) => elegidas.includes(n)) }))
        .filter((x) => x.cubre.length > 0)
        .sort((a, b) => b.cubre.length - a.cubre.length || utilidadMedia(b.s) - utilidadMedia(a.s))
        .slice(0, 3),
    [elegidas],
  );

  const paso = "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-misti text-sm font-bold text-white";
  const chip = (activo: boolean) =>
    `flex min-h-11 items-center gap-2 rounded-xl border px-3 text-left text-sm font-semibold transition ${activo ? "border-misti bg-misti-claro text-misti-oscuro" : "border-sillar-borde bg-white hover:border-neutral-400"}`;

  return (
    <section id="asistente" className="grid grid-cols-1 gap-6 rounded-3xl border border-sillar-borde bg-white p-4 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="space-y-5">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
          <Sparkles className="text-sol" aria-hidden /> ¿Qué necesitas resolver?
        </h2>

        <div className="space-y-2">
          <p className="flex items-center gap-2 font-semibold"><span className={paso}>1</span> ¿Dónde estás?</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={zona !== "nacional"} onClick={() => setZona("aqp-delivery")} className={chip(zona !== "nacional")}>
              <MapPin size={18} aria-hidden /> Arequipa
            </button>
            <button type="button" aria-pressed={zona === "nacional"} onClick={() => setZona("nacional")} className={chip(zona === "nacional")}>
              <MapPin size={18} aria-hidden /> Otra ciudad
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <p className="flex items-center gap-2 font-semibold"><span className={paso}>2</span> ¿Para qué lo usarías?</p>
          <div className="grid grid-cols-2 gap-2">
            {CONTEXTOS.map(({ id, nombre, icono: Icono }) => (
              <button key={id} type="button" aria-pressed={contextos.includes(id)} onClick={() => setContextos((c) => toggle(c, id))} className={chip(contextos.includes(id))}>
                <Icono size={18} aria-hidden /> {nombre}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="flex items-center gap-2 font-semibold"><span className={paso}>3</span> ¿Qué te está pasando?</p>
          <div className="grid gap-2">
            {visibles.map((n) => (
              <label key={n.id} className={`${chip(elegidas.includes(n.id))} cursor-pointer`}>
                <input type="checkbox" className="h-4 w-4 accent-misti" checked={elegidas.includes(n.id)} onChange={() => setElegidas((e) => toggle(e, n.id))} />
                <span className="font-normal">{n.pregunta}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="min-w-0 space-y-3">
        <h3 className="text-lg font-bold">{recomendadas.length ? "Te recomendamos" : "Marca al menos un problema"}</h3>
        {recomendadas.length === 0 ? (
          <p className="rounded-xl bg-sillar p-4 text-sm text-neutral-600">
            Elige lo que te pasa y te mostramos la solución, qué incluye y cómo usarla. Si no está en la lista, escríbenos por WhatsApp.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {recomendadas.map(({ s, cubre }) => (
              <SolutionCard key={s.id} solucion={s} motivo={`Resuelve: ${cubre.map((c) => NECESIDADES.find((n) => n.id === c)?.pregunta.toLowerCase()).join(" · ")}`} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
