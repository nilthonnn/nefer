import type { Db } from "./db";
import { ESTADO_SYNC_INICIAL } from "./db";
import { anularPrueba, type PruebaSincronismo } from "../domain/prueba";
import { esSistema, type Sistema } from "../domain/sistemas";

/** Las pruebas guardadas antes de existir el campo `sistema` eran todas del DMC 8000. */
function normalizar(p: PruebaSincronismo): PruebaSincronismo {
  return esSistema(p.sistema) ? p : { ...p, sistema: "dmc8000" };
}

/** Guarda la prueba y la deja en la cola de subida, en una sola transacción. */
async function escribirConPendiente(db: Db, p: PruebaSincronismo, nueva: boolean): Promise<void> {
  const tx = db.transaction(["pruebas", "sync"], "readwrite");
  const pruebas = tx.objectStore("pruebas");
  if (nueva) {
    if (await pruebas.get(p.id)) {
      tx.done.catch(() => undefined); // el aborto rechaza tx.done a propósito
      tx.abort();
      throw new Error("Ya existe una prueba con ese id");
    }
    await pruebas.add(p);
  } else await pruebas.put(p);
  const sync = tx.objectStore("sync");
  const estado = { ...ESTADO_SYNC_INICIAL, ...(await sync.get("estado")) };
  if (!estado.pendientes.includes(p.id)) estado.pendientes = [...estado.pendientes, p.id];
  await sync.put(estado, "estado");
  await tx.done;
}

export async function guardarPrueba(db: Db, p: PruebaSincronismo): Promise<void> {
  await escribirConPendiente(db, p, true);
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
  await escribirConPendiente(db, anulada, false);
  return anulada;
}
