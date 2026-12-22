"use client";

import { Ship } from "lucide-react";
import { useState } from "react";
import { PRODUCTOS } from "@/data/solutions";
import { verificarLote } from "@/lib/engines/valueProfitEngine";
import { dolares, soles } from "@/lib/format";
import type { ConfigNegocio } from "@/types";
import AlertList from "./AlertList";

export default function LotChecker({ cfg }: { cfg: ConfigNegocio }) {
  const [cant, setCant] = useState<Record<string, number>>({ arrancador: 2, obd2: 6, regleta: 3 });
  const [flete, setFlete] = useState(18);
  const items = PRODUCTOS.map((p) => ({ productoId: p.id, cantidad: cant[p.id] ?? 0 }));
  const r = verificarLote(items, flete, cfg);
  const uso = Math.min(1, r.usoPct);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-sillar-borde">
        <h2 className="mb-3 font-bold">Unidades en el lote</h2>
        <div className="overflow-x-auto">
          <table className="num w-full min-w-[480px] text-sm">
            <thead className="text-left">
              <tr className="border-b border-sillar-borde">
                <th className="py-2 pr-2">Producto</th>
                <th className="py-2 pr-2 text-right">Costo US$</th>
                <th className="py-2 pr-2 text-right">Cantidad</th>
                <th className="py-2 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {PRODUCTOS.map((p) => (
                <tr key={p.id} className="border-b border-sillar-borde">
                  <td className="py-1.5 pr-2">{p.nombre}</td>
                  <td className="py-1.5 pr-2 text-right">{p.costoUSD.toFixed(2)}</td>
                  <td className="py-1.5 pr-2 text-right">
                    <input
                      aria-label={`Cantidad de ${p.nombre}`}
                      type="number"
                      min={0}
                      value={cant[p.id] ?? 0}
                      onChange={(e) => setCant((c) => ({ ...c, [p.id]: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))}
                      className="w-20 rounded-lg border border-neutral-300 px-2 py-1 text-right text-base"
                    />
                  </td>
                  <td className="whitespace-nowrap py-1.5 text-right">{dolares(p.costoUSD * (cant[p.id] ?? 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <aside className="h-fit space-y-4 rounded-2xl bg-white p-4 ring-1 ring-sillar-borde lg:sticky lg:top-20">
        <h2 className="flex items-center gap-2 font-bold"><Ship size={18} aria-hidden /> Verificador de lote</h2>
        <label className="block text-sm font-semibold" htmlFor="flete">Flete internacional del lote (US$)</label>
        <input id="flete" type="number" min={0} step={0.5} value={flete} onChange={(e) => setFlete(Math.max(0, Number(e.target.value) || 0))} className="min-h-11 w-full rounded-xl border border-neutral-300 px-3 text-base" />
        <dl className="num space-y-1 text-sm">
          <div className="flex justify-between"><dt>Mercadería</dt><dd>{dolares(r.valorMercaderiaUSD)}</dd></div>
          <div className="flex justify-between"><dt>Flete</dt><dd>{dolares(r.fleteUSD)}</dd></div>
          <div className="flex justify-between border-t border-sillar-borde pt-1 text-lg font-extrabold"><dt>Total del lote</dt><dd>{dolares(r.totalUSD)}</dd></div>
          <div className="flex justify-between text-neutral-600"><dt>En soles (TC {cfg.tipoCambio.toFixed(2)})</dt><dd>{soles(r.totalPEN)}</dd></div>
        </dl>
        <div>
          <div className="h-3 overflow-hidden rounded-full bg-sillar">
            <div className={`h-full ${r.supera ? "bg-red-600" : r.usoPct > 0.85 ? "bg-sol" : "bg-emerald-600"}`} style={{ width: `${uso * 100}%` }} />
          </div>
          <p className="num mt-1 text-sm font-semibold">{(r.usoPct * 100).toFixed(0)} % de la referencia de {dolares(r.limiteUSD)}</p>
        </div>
        {r.alerta ? <AlertList alertas={[r.alerta]} /> : <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Dentro de la referencia de {dolares(r.limiteUSD)}.</p>}
        <p className="text-xs text-neutral-500">Referencia configurable. Las reglas aduaneras cambian: confirma la norma vigente con un agente de aduanas o con SUNAT.</p>
      </aside>
    </div>
  );
}
