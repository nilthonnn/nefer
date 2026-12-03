/**
 * Sincronización opcional con la nube (Supabase). Reglas puras:
 * el teléfono es la fuente; la nube es copia y respaldo. Nada se borra:
 * una anulación, venga de donde venga, gana.
 */
import { evaluarCierre } from "./sincronismo";
import type { PruebaSincronismo } from "./prueba";
import { esSistema } from "./sistemas";

/** Fila tal como la guarda la tabla public.pruebas_sincronismo. */
export interface FilaNube {
  id: string;
  sistema: string;
  tag: string;
  fecha: string;
  medidas: unknown;
  resultado: unknown;
  checklist: unknown;
  observaciones: string;
  anulada: { motivo: string; fecha: string } | null;
  actualizado?: string;
}

export function aFila(p: PruebaSincronismo): FilaNube {
  return {
    id: p.id, sistema: p.sistema, tag: p.tag, fecha: p.fecha,
    medidas: p.medidas, resultado: p.resultado, checklist: p.checklist,
    observaciones: p.observaciones, anulada: p.anulada ?? null,
  };
}

const RESPUESTAS = new Set(["OK", "NO", "NA"]);

/** Valida una fila que viene de la red; el resultado se recalcula, no se confía en el guardado. */
export function deFila(f: FilaNube): PruebaSincronismo {
  if (typeof f.id !== "string" || !f.id) throw new Error("Fila sin id");
  if (!esSistema(f.sistema)) throw new Error(`Fila ${f.id}: sistema no válido`);
  if (typeof f.tag !== "string" || !f.tag.trim()) throw new Error(`Fila ${f.id}: sin TAG`);
  if (Number.isNaN(Date.parse(f.fecha))) throw new Error(`Fila ${f.id}: fecha no válida`);
  const m = f.medidas as PruebaSincronismo["medidas"];
  const resultado = evaluarCierre(m); // lanza si las medidas no son válidas
  const checklist: PruebaSincronismo["checklist"] = {};
  if (f.checklist && typeof f.checklist === "object") {
    for (const [k, v] of Object.entries(f.checklist as Record<string, unknown>)) {
      if (typeof v === "string" && RESPUESTAS.has(v)) checklist[k] = v as "OK" | "NO" | "NA";
    }
  }
  const p: PruebaSincronismo = {
    id: f.id, sistema: f.sistema, tag: f.tag, fecha: new Date(f.fecha).toISOString(),
    medidas: { ...m }, resultado, checklist, observaciones: String(f.observaciones ?? ""),
  };
  if (f.anulada && typeof f.anulada.motivo === "string" && !Number.isNaN(Date.parse(f.anulada.fecha))) {
    p.anulada = { motivo: f.anulada.motivo, fecha: f.anulada.fecha };
  }
  return p;
}

/**
 * Qué guardar en el teléfono al recibir una prueba de la nube.
 * Devuelve null si no hay nada que cambiar.
 */
export function fusionar(local: PruebaSincronismo | undefined, remota: PruebaSincronismo): PruebaSincronismo | null {
  if (!local) return remota;
  if (!local.anulada && remota.anulada) return { ...local, anulada: remota.anulada };
  return null;
}

export interface SesionNube {
  accessToken: string;
  refreshToken: string;
  /** Epoch en ms. */
  venceEn: number;
  email: string;
}

/** Se renueva un minuto antes de vencer. */
export function sesionPorVencer(s: SesionNube, ahora: number): boolean {
  return ahora >= s.venceEn - 60_000;
}

export function correoValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
