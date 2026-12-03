import type { Db } from "./db";
import { MAPA_PLANTILLA, validarMapa, type Registro } from "../domain/gencomm";

const CLAVE = "mapa-gencomm";

export async function cargarMapa(db: Db): Promise<Registro[]> {
  const guardado = await db.get("config", CLAVE);
  if (!guardado) return MAPA_PLANTILLA.map((r) => ({ ...r }));
  try { return validarMapa(guardado); } catch { return MAPA_PLANTILLA.map((r) => ({ ...r })); }
}

export async function guardarMapa(db: Db, mapa: Registro[]): Promise<void> {
  await db.put("config", validarMapa(mapa), CLAVE);
}
