"use client";

import { Download, Upload } from "lucide-react";
import { useState } from "react";
import { NICHOS } from "@/data/config";
import { CSV_EJEMPLO, importarCatalogo } from "@/lib/engines/catalogImporter";
import { porcentaje, soles } from "@/lib/format";
import type { ConfigNegocio, ResultadoImportacion } from "@/types";

export default function ImporterPanel({ cfg }: { cfg: ConfigNegocio }) {
  const [texto, setTexto] = useState(CSV_EJEMPLO);
  const [res, setRes] = useState<ResultadoImportacion | null>(() => importarCatalogo(CSV_EJEMPLO, cfg));

  const procesar = () => setRes(importarCatalogo(texto, cfg));
  const descargar = () => {
    if (!res) return;
    const blob = new Blob([JSON.stringify(res, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "catalogo-importado.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const nombreNicho = (id: string) => NICHOS.find((n) => n.id === id)?.nombre ?? id;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-white p-4 ring-1 ring-sillar-borde">
        <h2 className="font-bold">Pega tu CSV o JSON</h2>
        <p className="mb-2 text-sm text-neutral-600">
          Columnas: <code>nombre, costo_usd, peso_kg, nicho, precio_referencia</code>. El precio de referencia en S/ es opcional. Nicho: hogar, auto o productividad.
        </p>
        <label htmlFor="csv" className="sr-only">Catálogo</label>
        <textarea id="csv" value={texto} onChange={(e) => setTexto(e.target.value)} rows={7} className="w-full rounded-xl border border-neutral-300 p-3 font-mono text-sm" spellCheck={false} />
        <div className="mt-2 flex flex-wrap gap-2">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 px-3 text-sm font-semibold">
            <Upload size={16} aria-hidden /> Cargar archivo
            <input type="file" accept=".csv,.json,text/csv,application/json" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setTexto(await f.text()); }} />
          </label>
          <button type="button" onClick={procesar} className="min-h-11 rounded-xl bg-misti px-4 font-bold text-white">Procesar</button>
          {res && res.productos.length > 0 && (
            <button type="button" onClick={descargar} className="flex min-h-11 items-center gap-2 rounded-xl border border-neutral-300 px-3 text-sm font-semibold">
              <Download size={16} aria-hidden /> Descargar JSON
            </button>
          )}
        </div>
      </section>

      {res && res.errores.length > 0 && (
        <ul className="space-y-1 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          {res.errores.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}

      {res && res.productos.length > 0 && (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-sillar-borde">
          <h2 className="mb-2 font-bold">Productos ({res.productos.length})</h2>
          <p className="mb-2 text-sm text-neutral-600">Escenario exigente: envío nacional, sin envío gratis y CPA de {soles(cfg.cpaPEN)}.</p>
          <div className="overflow-x-auto">
            <table className="num w-full min-w-[620px] text-sm">
              <thead className="text-left">
                <tr className="border-b border-sillar-borde">
                  <th className="py-2 pr-2">Producto</th>
                  <th className="py-2 pr-2">Nicho</th>
                  <th className="py-2 pr-2 text-right">Costo puesto</th>
                  <th className="py-2 pr-2 text-right">Precio sugerido</th>
                  <th className="py-2 pr-2">Origen</th>
                  <th className="py-2 text-right">Margen</th>
                </tr>
              </thead>
              <tbody>
                {res.productos.map((p) => (
                  <tr key={p.producto.id} className="border-b border-sillar-borde">
                    <td className="py-1.5 pr-2">{p.producto.nombre}</td>
                    <td className="py-1.5 pr-2">{nombreNicho(p.producto.nicho)}</td>
                    <td className="whitespace-nowrap py-1.5 pr-2 text-right">{soles(p.costoPuestoPEN)}</td>
                    <td className="whitespace-nowrap py-1.5 pr-2 text-right font-bold">{soles(p.precioSugeridoPEN)}</td>
                    <td className="py-1.5 pr-2 text-xs">{p.origenPrecio === "mercado" ? "Precio de mercado" : "Subido al mínimo saludable"}</td>
                    <td className="whitespace-nowrap py-1.5 text-right font-semibold text-emerald-700">{porcentaje(p.margenNetoPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className="mb-2 mt-6 font-bold">Packs generados ({res.packs.length})</h2>
          <div className="overflow-x-auto">
            <table className="num w-full min-w-[560px] text-sm">
              <thead className="text-left">
                <tr className="border-b border-sillar-borde">
                  <th className="py-2 pr-2">Pack</th>
                  <th className="py-2 pr-2">Tipo</th>
                  <th className="py-2 pr-2 text-right">Precio</th>
                  <th className="py-2 pr-2 text-right">Ahorro cliente</th>
                  <th className="py-2 text-right">Margen</th>
                </tr>
              </thead>
              <tbody>
                {res.packs.map((k) => (
                  <tr key={k.oferta.id} className="border-b border-sillar-borde">
                    <td className="py-1.5 pr-2">{k.oferta.nombre}</td>
                    <td className="py-1.5 pr-2">{k.tipo === "duo" ? "Dúo" : "Solución"}</td>
                    <td className="whitespace-nowrap py-1.5 pr-2 text-right font-bold">{soles(k.precioVentaPEN)}</td>
                    <td className="whitespace-nowrap py-1.5 pr-2 text-right">{soles(k.ahorroClientePEN)}</td>
                    <td className="whitespace-nowrap py-1.5 text-right font-semibold text-emerald-700">{porcentaje(k.margenNetoPct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-neutral-600">Los productos importados entran sin curaduría. Pruébalos y escríbeles su guía antes de anunciarlos.</p>
        </section>
      )}
    </div>
  );
}
