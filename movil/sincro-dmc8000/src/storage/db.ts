import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { PruebaSincronismo } from "../domain/prueba";
import type { Registro } from "../domain/gencomm";
import type { SesionNube } from "../domain/nube";

export interface EstadoSync {
  /** Ids guardados o anulados en el teléfono que faltan subir. */
  pendientes: string[];
  /** Marca «actualizado» de la última fila bajada. */
  ultimaBajada: string | null;
  /** Id de esa última fila: junto con `ultimaBajada` es el cursor de la descarga. */
  ultimaBajadaId: string | null;
  sesion: SesionNube | null;
  ultimaSync: string | null;
}

export const ESTADO_SYNC_INICIAL: EstadoSync = { pendientes: [], ultimaBajada: null, ultimaBajadaId: null, sesion: null, ultimaSync: null };

interface Esquema extends DBSchema {
  pruebas: { key: string; value: PruebaSincronismo; indexes: { "por-tag": string } };
  config: { key: string; value: Registro[] };
  sync: { key: string; value: EstadoSync };
}

export type Db = IDBPDatabase<Esquema>;

export function abrirDb(nombre = "sincro-dmc8000"): Promise<Db> {
  return openDB<Esquema>(nombre, 3, {
    upgrade(db, versionAnterior) {
      if (versionAnterior < 1) {
        const s = db.createObjectStore("pruebas", { keyPath: "id" });
        s.createIndex("por-tag", "tag");
      }
      if (versionAnterior < 2) db.createObjectStore("config");
      if (versionAnterior < 3) db.createObjectStore("sync");
    },
  });
}

export async function leerEstadoSync(db: Db): Promise<EstadoSync> {
  return { ...ESTADO_SYNC_INICIAL, ...(await db.get("sync", "estado")) };
}

export async function escribirEstadoSync(db: Db, cambio: Partial<EstadoSync>): Promise<EstadoSync> {
  const tx = db.transaction("sync", "readwrite");
  const actual = { ...ESTADO_SYNC_INICIAL, ...(await tx.store.get("estado")) };
  const nuevo = { ...actual, ...cambio };
  await tx.store.put(nuevo, "estado");
  await tx.done;
  return nuevo;
}
