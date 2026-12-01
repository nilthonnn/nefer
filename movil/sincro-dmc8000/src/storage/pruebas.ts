import type { Db } from "./db";
import { anularPrueba, type PruebaSincronismo } from "../domain/prueba";

export async function guardarPrueba(db: Db, p: PruebaSincronismo): Promise<void> {
  if (await db.get("pruebas", p.id)) throw new Error("Ya existe una prueba con ese id");
  await db.add("pruebas", p);
}

/** Más recientes primero; incluye anuladas para no perder trazabilidad. */
export async function listarPruebas(db: Db, tag?: string): Promise<PruebaSincronismo[]> {
  const todas = tag ? await db.getAllFromIndex("pruebas", "por-tag", tag) : await db.getAll("pruebas");
  return todas.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export async function anular(db: Db, id: string, motivo: string, ahora: Date): Promise<PruebaSincronismo> {
  const p = await db.get("pruebas", id);
  if (!p) throw new Error("Prueba no encontrada");
  const anulada = anularPrueba(p, motivo, ahora);
  await db.put("pruebas", anulada);
  return anulada;
}
