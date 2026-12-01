/** Registro de una prueba de sincronismo. Se anula, no se borra. */
import { evaluarCierre, type MedidasSincronismo, type ResultadoSincronismo } from "./sincronismo";
import type { Respuesta } from "./checklist";
import type { Sistema } from "./sistemas";

export interface PruebaSincronismo {
  id: string;
  sistema: Sistema;
  tag: string;
  fecha: string;
  medidas: MedidasSincronismo;
  resultado: ResultadoSincronismo;
  checklist: Record<string, Respuesta>;
  observaciones: string;
  anulada?: { motivo: string; fecha: string };
}

export interface DatosNuevaPrueba {
  sistema: Sistema;
  tag: string;
  medidas: MedidasSincronismo;
  checklist?: Record<string, Respuesta>;
  observaciones?: string;
}

export function normalizarTag(tag: string): string {
  return tag.trim().toUpperCase().replace(/\s+/g, "-");
}

export function crearPrueba(d: DatosNuevaPrueba, ahora: Date, id: string): PruebaSincronismo {
  const tag = normalizarTag(d.tag);
  if (!tag) throw new Error("El TAG del grupo es obligatorio");
  return {
    id,
    sistema: d.sistema,
    tag,
    fecha: ahora.toISOString(),
    medidas: { ...d.medidas },
    resultado: evaluarCierre(d.medidas),
    checklist: { ...(d.checklist ?? {}) },
    observaciones: (d.observaciones ?? "").trim(),
  };
}

export function anularPrueba(p: PruebaSincronismo, motivo: string, ahora: Date): PruebaSincronismo {
  if (p.anulada) throw new Error("La prueba ya está anulada");
  const m = motivo.trim();
  if (m.length < 5) throw new Error("Indique el motivo de la anulación");
  return { ...p, anulada: { motivo: m, fecha: ahora.toISOString() } };
}
