"use client";

import { Calculator, FileUp, RotateCcw, Ship } from "lucide-react";
import { useState } from "react";
import { CONFIG_DEFAULT } from "@/data/config";
import type { ConfigNegocio } from "@/types";
import ImporterPanel from "./ImporterPanel";
import LotChecker from "./LotChecker";
import ProfitPanel from "./ProfitPanel";

const PESTANAS = [
  { id: "rentabilidad", nombre: "Rentabilidad", icono: Calculator },
  { id: "lote", nombre: "Lote US$ 200", icono: Ship },
  { id: "importador", nombre: "Importador", icono: FileUp },
] as const;

export default function OwnerPanel() {
  const [cfg, setCfg] = useState<ConfigNegocio>(CONFIG_DEFAULT);
  const [tab, setTab] = useState<(typeof PESTANAS)[number]["id"]>("rentabilidad");

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Panel del dueño</h1>
          <p className="text-neutral-600">Cuánto deja cada solución, si tu lote pasa la referencia y qué precio ponerle a lo nuevo.</p>
        </div>
        <button type="button" onClick={() => setCfg(CONFIG_DEFAULT)} className="flex min-h-10 items-center gap-2 rounded-lg bg-white px-3 text-sm font-semibold ring-1 ring-sillar-borde">
          <RotateCcw size={16} aria-hidden /> Restablecer supuestos
        </button>
      </header>
      <nav className="flex flex-wrap gap-2" role="tablist">
        {PESTANAS.map(({ id, nombre, icono: Icono }) => (
          <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)} className={`flex min-h-11 items-center gap-2 rounded-xl px-4 font-semibold ${tab === id ? "bg-misti text-white" : "bg-white ring-1 ring-sillar-borde"}`}>
            <Icono size={18} aria-hidden /> {nombre}
          </button>
        ))}
      </nav>
      {tab === "rentabilidad" && <ProfitPanel cfg={cfg} setCfg={setCfg} />}
      {tab === "lote" && <LotChecker cfg={cfg} />}
      {tab === "importador" && <ImporterPanel cfg={cfg} />}
    </main>
  );
}
