import type { Db } from "./db";
import { anularPrueba, type PruebaSincronismo } from "../domain/prueba";
import { esSistema, type Sistema } from "../domain/sistemas";

/** Las pruebas guardadas antes de existir el campo `sistema` eran todas del DMC 8000. */
function normalizar(p: PruebaSincronismo): PruebaSincronismo {
  return esSistema(p.sistema) ? p : { ...p, sistema: "dmc8000" };
}

export async function guardarPrueba(db: Db, p: PruebaSincronismo): Promise<void> {
  if (await db.get("pruebas", p.id)) throw new Error("Ya existe una prueba con ese id");
  await db.add("pruebas", p);
}

/** Más recientes primero; incluye anuladas para no perder trazabilidad. */
export async function listarPruebas(db: Db, filtro: { tag?: string; sistema?: Sistema } = {}): Promise<PruebaSincronismo[]> {
  const todas = filtro.tag ? await db.getAllFromIndex("pruebas", "por-tag", filtro.tag) : await db.getAll("pruebas");
  return todas
    .map(normalizar)
    .filter((p) => !filtro.sistema || p.sistema === filtro.sistema)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export async function anular(db: Db, id: string, motivo: string, ahora: Date): Promise<PruebaSincronismo> {
  const p = await db.get("pruebas", id);
  if (!p) throw new Error("Prueba no encontrada");
  const anulada = anularPrueba(normalizar(p), motivo, ahora);
  await db.put("pruebas", anulada);
  return anulada;
}
