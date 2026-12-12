import { AlertTriangle, Info, XCircle } from "lucide-react";
import type { Alerta } from "@/types";

const ESTILO = {
  error: { cls: "border-red-300 bg-red-50 text-red-900", Icono: XCircle },
  aviso: { cls: "border-amber-300 bg-amber-50 text-amber-900", Icono: AlertTriangle },
  info: { cls: "border-sky-200 bg-sky-50 text-sky-900", Icono: Info },
} as const;

export default function AlertList({ alertas }: { alertas: Alerta[] }) {
  if (!alertas.length) return null;
  return (
    <ul className="space-y-2" role="status">
      {alertas.map((a) => {
        const { cls, Icono } = ESTILO[a.nivel];
        return (
          <li key={a.codigo} className={`flex gap-2 rounded-xl border px-3 py-2 text-sm ${cls}`}>
            <Icono size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span>{a.mensaje}</span>
          </li>
        );
      })}
    </ul>
  );
}
