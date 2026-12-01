import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { PruebaSincronismo } from "../domain/prueba";

interface Esquema extends DBSchema {
  pruebas: { key: string; value: PruebaSincronismo; indexes: { "por-tag": string } };
}

export type Db = IDBPDatabase<Esquema>;

export function abrirDb(nombre = "sincro-dmc8000"): Promise<Db> {
  return openDB<Esquema>(nombre, 1, {
    upgrade(db, versionAnterior) {
      if (versionAnterior < 1) {
        const s = db.createObjectStore("pruebas", { keyPath: "id" });
        s.createIndex("por-tag", "tag");
      }
    },
  });
}
