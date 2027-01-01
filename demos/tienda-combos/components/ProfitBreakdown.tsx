import { porcentaje, soles } from "@/lib/format";
import type { ResultadoPedido } from "@/lib/types";

export default function ProfitBreakdown({ r, margenMin }: { r: ResultadoPedido; margenMin: number }) {
  const max = Math.max(...r.desglose.map((d) => d.monto), 1);
  const color = r.gananciaNeta < 0 ? "text-red-700" : r.bajoMargen ? "text-amber-700" : "text-green-700";
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="col-span-2 rounded-xl bg-neutral-900 p-4 text-white">
          <div className="text-sm text-neutral-300">Ganancia neta por venta</div>
          <div className="num text-4xl font-extrabold">{soles(r.gananciaNeta)}</div>
          <div className={`num text-lg font-bold ${r.gananciaNeta < 0 ? "text-red-300" : r.bajoMargen ? "text-amber-300" : "text-green-300"}`}>
            {porcentaje(r.margenNetoPct)} de margen neto
          </div>
        </div>
        <div className="rounded-xl bg-white p-3 ring-1 ring-neutral-200">
          <div className="text-xs text-neutral-500">Cliente ahorra</div>
          <div className="num text-xl font-extrabold">{soles(r.ahorro)}</div>
          <div className="num text-xs text-neutral-500">{porcentaje(r.ahorroPct, 0)} vs. comprar suelto</div>
        </div>
        <div className="rounded-xl bg-white p-3 ring-1 ring-neutral-200">
          <div className="text-xs text-neutral-500">CPA máximo sin perder</div>
          <div className="num text-xl font-extrabold">{soles(r.cpaEquilibrio)}</div>
          <div className="text-xs text-neutral-500">por venta en anuncios</div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="num w-full text-sm">
          <tbody>
            {r.desglose.map((d) => (
              <tr key={d.concepto} className="border-b border-neutral-100">
                <td className="py-1.5 pr-2">{d.concepto}</td>
                <td className="hidden w-1/3 py-1.5 sm:table-cell">
                  <div className={`h-2.5 rounded-full ${d.signo === "+" ? "bg-green-500" : "bg-neutral-400"}`} style={{ width: `${(d.monto / max) * 100}%` }} />
                </td>
                <td className={`whitespace-nowrap py-1.5 text-right font-semibold ${d.signo === "+" ? "text-green-700" : ""}`}>
                  {d.signo === "+" ? "+" : "−"} {soles(d.monto).replace("−", "")}
                </td>
              </tr>
            ))}
            <tr>
              <td className="pt-2 font-extrabold">Ganancia neta</td>
              <td className="hidden sm:table-cell" />
              <td className={`pt-2 text-right text-base font-extrabold ${color}`}>{soles(r.gananciaNeta)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs text-neutral-500">Margen mínimo configurado: {porcentaje(margenMin, 0)} sobre el precio del pack (sin contar el envío).</p>
    </div>
  );
}
