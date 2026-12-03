import type { Comprobacion } from "../domain/sincronismo";

export function Campo(p: { etiqueta: string; valor: number; onChange: (v: number) => void; paso?: number; unidad?: string }) {
  return (
    <label className="campo">
      <span>{p.etiqueta}{p.unidad ? ` (${p.unidad})` : ""}</span>
      <input name={p.etiqueta} type="number" inputMode="decimal" step={p.paso ?? "any"} value={Number.isFinite(p.valor) ? p.valor : ""}
        onChange={(e) => p.onChange(e.target.value === "" ? Number.NaN : Number(e.target.value))} />
    </label>
  );
}

const ICONO = { ok: "✔", aviso: "⚠", bloquea: "✖" } as const;

export function Comprobaciones({ lista }: { lista: Comprobacion[] }) {
  return (
    <ul className="comprobaciones">
      {lista.map((c) => <li key={c.id} className={c.nivel}><b aria-hidden>{ICONO[c.nivel]}</b> {c.texto}</li>)}
    </ul>
  );
}
