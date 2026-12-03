/** Orquesta una sincronización: renueva sesión, sube pendientes y baja cambios. */
import { aFila, deFila, fusionar, sesionPorVencer, type SesionNube } from "../domain/nube";
import { ErrorNube, type ClienteNube } from "./nube";
import { escribirEstadoSync, leerEstadoSync, type Db } from "./db";

export interface ResultadoSync { subidas: number; bajadas: number; rechazadas: string[] }

async function sesionVigente(db: Db, cliente: ClienteNube, ahora: number): Promise<SesionNube> {
  const { sesion } = await leerEstadoSync(db);
  if (!sesion) throw new ErrorNube("Inicie sesión para sincronizar", 401);
  if (!sesionPorVencer(sesion, ahora)) return sesion;
  try {
    const nueva = await cliente.renovar(sesion, ahora);
    await escribirEstadoSync(db, { sesion: nueva });
    return nueva;
  } catch (e) {
    if (e instanceof ErrorNube && (e.estado === 400 || e.estado === 401)) await escribirEstadoSync(db, { sesion: null });
    throw e;
  }
}

export async function sincronizar(db: Db, cliente: ClienteNube, ahora: () => number = Date.now): Promise<ResultadoSync> {
  const sesion = await sesionVigente(db, cliente, ahora());

  // 1. Subir: solo se quitan de la cola los que la nube aceptó.
  const { pendientes } = await leerEstadoSync(db);
  const pruebas = (await Promise.all(pendientes.map((id) => db.get("pruebas", id)))).filter((p) => p !== undefined);
  if (pruebas.length) await cliente.subir(sesion, pruebas.map(aFila));
  const subidos = new Set(pendientes);
  const tx = db.transaction("sync", "readwrite");
  const estado = await tx.store.get("estado");
  if (estado) await tx.store.put({ ...estado, pendientes: estado.pendientes.filter((id) => !subidos.has(id)) }, "estado");
  await tx.done;

  // 2. Bajar cambios de otros dispositivos.
  let { ultimaBajada } = await leerEstadoSync(db);
  let bajadas = 0;
  const rechazadas: string[] = [];
  for (;;) {
    const filas = await cliente.bajar(sesion, ultimaBajada);
    for (const f of filas) {
      try {
        const remota = deFila(f);
        const cambio = fusionar(await db.get("pruebas", remota.id), remota);
        if (cambio) { await db.put("pruebas", cambio); bajadas++; }
      } catch { rechazadas.push(String(f.id)); }
      if (f.actualizado) ultimaBajada = f.actualizado;
    }
    if (filas.length < 500) break;
  }
  await escribirEstadoSync(db, { ultimaBajada, ultimaSync: new Date(ahora()).toISOString() });
  return { subidas: pruebas.length, bajadas, rechazadas };
}
