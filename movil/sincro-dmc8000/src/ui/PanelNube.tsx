import { useCallback, useEffect, useMemo, useState } from "react";
import { correoValido } from "../domain/nube";
import { escribirEstadoSync, leerEstadoSync, type Db, type EstadoSync } from "../storage/db";
import { ClienteNube, configDesdeEntorno } from "../storage/nube";
import { sincronizar } from "../storage/sync";

const CONFIG = configDesdeEntorno(import.meta.env as Record<string, string | undefined>);

export function PanelNube({ db, alCambiar }: { db: Db | null; alCambiar: () => void }) {
  const cliente = useMemo(() => (CONFIG ? new ClienteNube(CONFIG) : null), []);
  const [estado, setEstado] = useState<EstadoSync | null>(null);
  const [email, setEmail] = useState("");
  const [codigo, setCodigo] = useState("");
  const [codigoEnviado, setCodigoEnviado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState("");

  const recargar = useCallback(async () => { if (db) setEstado(await leerEstadoSync(db)); }, [db]);
  useEffect(() => { void recargar(); }, [recargar]);

  const sync = useCallback(async () => {
    if (!db || !cliente || ocupado) return;
    setOcupado(true);
    try {
      const r = await sincronizar(db, cliente);
      setMensaje(`Sincronizado: ${r.subidas} subida(s), ${r.bajadas} bajada(s)${r.rechazadas.length ? `, ${r.rechazadas.length} rechazada(s) por datos no válidos` : ""}`);
      if (r.bajadas) alCambiar();
    } catch (e) { setMensaje((e as Error).message); }
    finally { setOcupado(false); void recargar(); }
  }, [db, cliente, ocupado, alCambiar, recargar]);

  // Al volver la señal, se sincroniza solo si hay sesión.
  useEffect(() => {
    const alVolver = () => { if (estado?.sesion) void sync(); };
    window.addEventListener("online", alVolver);
    return () => window.removeEventListener("online", alVolver);
  }, [estado?.sesion, sync]);

  if (!cliente) {
    return <details className="nube"><summary>Nube: sin configurar</summary>
      <p className="nota">Las pruebas se guardan solo en este teléfono. Para respaldarlas en Supabase, el despliegue necesita
        VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.</p></details>;
  }

  async function pedirCodigo() {
    if (!cliente || !correoValido(email)) { setMensaje("Escriba un correo válido"); return; }
    setOcupado(true);
    try { await cliente.enviarCodigo(email); setCodigoEnviado(true); setMensaje("Le enviamos un código al correo"); }
    catch (e) { setMensaje((e as Error).message); } finally { setOcupado(false); }
  }
  async function entrar() {
    if (!db || !cliente) return;
    setOcupado(true);
    try {
      const sesion = await cliente.verificarCodigo(email, codigo, Date.now());
      await escribirEstadoSync(db, { sesion }); setCodigo(""); setCodigoEnviado(false); setMensaje("Sesión iniciada");
      await recargar();
    } catch (e) { setMensaje((e as Error).message); } finally { setOcupado(false); }
  }
  async function salir() {
    if (!db) return;
    await escribirEstadoSync(db, { sesion: null }); setMensaje("Sesión cerrada: las pruebas siguen en el teléfono"); void recargar();
  }

  const pendientes = estado?.pendientes.length ?? 0;
  return (
    <details className="nube" open={!estado?.sesion && codigoEnviado}>
      <summary>Nube: {estado?.sesion ? `${estado.sesion.email} · ${pendientes} pendiente(s)` : "sin sesión"}</summary>
      <p className="nota">El teléfono guarda primero; la nube es respaldo y copia entre equipos. Nada se borra: las anulaciones viajan.</p>
      {estado?.sesion ? (
        <div className="fila">
          <button className="primario" disabled={ocupado} onClick={() => void sync()}>{ocupado ? "Sincronizando…" : "Sincronizar"}</button>
          <button disabled={ocupado} onClick={() => void salir()}>Cerrar sesión</button>
        </div>
      ) : (
        <div className="guardar">
          <label className="campo"><span>Correo</span><input name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          {codigoEnviado && <label className="campo"><span>Código recibido</span><input name="codigo" inputMode="numeric" autoComplete="one-time-code" value={codigo} onChange={(e) => setCodigo(e.target.value)} /></label>}
          <button className="primario" disabled={ocupado} onClick={() => void (codigoEnviado ? entrar() : pedirCodigo())}>{codigoEnviado ? "Entrar" : "Enviar código"}</button>
        </div>
      )}
      {estado?.ultimaSync && <p className="nota">Última sincronización: {new Date(estado.ultimaSync).toLocaleString("es-PE")}</p>}
      {mensaje && <p className="nota" role="status">{mensaje}</p>}
    </details>
  );
}
