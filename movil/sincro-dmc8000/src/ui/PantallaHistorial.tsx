import { useEffect, useState } from "react";
import type { PruebaSincronismo } from "../domain/prueba";
import { fmt } from "../domain/sincronismo";
import { anular, listarPruebas } from "../storage/pruebas";
import type { Db } from "../storage/db";
import type { Sistema } from "../domain/sistemas";
import { PanelNube } from "./PanelNube";

export function PantallaHistorial({ db, version, sistema }: { db: Db | null; version: number; sistema: Sistema }) {
  const [pruebas, setPruebas] = useState<PruebaSincronismo[]>([]);
  const [filtro, setFiltro] = useState("");
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    if (!db) return;
    void listarPruebas(db, { sistema, ...(filtro.trim() ? { tag: filtro.trim().toUpperCase() } : {}) }).then(setPruebas);
  }, [db, filtro, version, recarga, sistema]);

  async function pedirAnulacion(id: string) {
    if (!db) return;
    const motivo = window.prompt("Motivo de la anulación (queda registrado):");
    if (motivo === null) return;
    try { await anular(db, id, motivo, new Date()); setRecarga((n) => n + 1); }
    catch (e) { window.alert((e as Error).message); }
  }

  return (
    <section>
      <PanelNube db={db} alCambiar={() => setRecarga((n) => n + 1)} />
      <label className="campo"><span>Filtrar por TAG</span><input name="filtro-tag" value={filtro} onChange={(e) => setFiltro(e.target.value)} /></label>
      {pruebas.length === 0 && <p className="nota">Sin pruebas guardadas.</p>}
      {pruebas.map((p) => (
        <article key={p.id} className={p.anulada ? "tarjeta anulada" : "tarjeta"}>
          <header>
            <b>{p.tag}</b> <time>{new Date(p.fecha).toLocaleString("es-PE")}</time>
            <span className={p.resultado.permiteCierre ? "etiqueta ok" : "etiqueta bloquea"}>
              {p.resultado.permiteCierre ? "En ventana" : "Fuera de ventana"}</span>
          </header>
          <p>ΔV {fmt(p.resultado.dVPct, 1)} % · Δf {fmt(p.resultado.dfHz, 3)} Hz · Δφ {fmt(p.resultado.dPhiDeg, 1)}°</p>
          {p.observaciones && <p className="nota">{p.observaciones}</p>}
          {p.anulada
            ? <p className="nota">Anulada: {p.anulada.motivo}</p>
            : <button onClick={() => void pedirAnulacion(p.id)}>Anular</button>}
        </article>
      ))}
    </section>
  );
}
