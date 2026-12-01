import { useMemo, useState } from "react";
import { evaluarCierre, fmt, type MedidasSincronismo } from "../domain/sincronismo";
import { CHECKLIST, type Respuesta } from "../domain/checklist";
import { crearPrueba } from "../domain/prueba";
import { guardarPrueba } from "../storage/pruebas";
import type { Db } from "../storage/db";
import { Campo, Comprobaciones } from "./comun";
import { Sincronoscopio } from "./Sincronoscopio";

const INICIAL: MedidasSincronismo = {
  kVA: 2000, vGenV: 4170, vRedV: 4160, fGenHz: 60.05, fRedHz: 60, faseDeg: 0, rotacionCorrecta: true, tCierreMs: 80,
};

export function PantallaSincronismo({ db, alGuardar }: { db: Db | null; alGuardar: () => void }) {
  const [m, setM] = useState(INICIAL);
  const [tag, setTag] = useState("");
  const [obs, setObs] = useState("");
  const [lista, setLista] = useState<Record<string, Respuesta>>({});
  const [mensaje, setMensaje] = useState("");
  const set = <K extends keyof MedidasSincronismo>(k: K) => (v: MedidasSincronismo[K]) => setM((x) => ({ ...x, [k]: v }));

  const r = useMemo(() => { try { return evaluarCierre(m); } catch (e) { return e as Error; } }, [m]);

  async function guardar() {
    if (!db) return;
    try {
      await guardarPrueba(db, crearPrueba({ tag, medidas: m, checklist: lista, observaciones: obs }, new Date(), crypto.randomUUID()));
      setMensaje("Prueba guardada en el teléfono"); setObs(""); setLista({}); alGuardar();
    } catch (e) { setMensaje((e as Error).message); }
  }

  return (
    <section>
      <div className="rejilla">
        <Campo etiqueta="Potencia del grupo" unidad="kVA" valor={m.kVA} onChange={set("kVA")} />
        <Campo etiqueta="Tiempo de cierre interruptor" unidad="ms" valor={m.tCierreMs} onChange={set("tCierreMs")} />
        <Campo etiqueta="V grupo" unidad="V" valor={m.vGenV} onChange={set("vGenV")} />
        <Campo etiqueta="V red" unidad="V" valor={m.vRedV} onChange={set("vRedV")} />
        <Campo etiqueta="f grupo" unidad="Hz" valor={m.fGenHz} paso={0.01} onChange={set("fGenHz")} />
        <Campo etiqueta="f red" unidad="Hz" valor={m.fRedHz} paso={0.01} onChange={set("fRedHz")} />
        <Campo etiqueta="Ángulo grupo − red" unidad="°" valor={m.faseDeg} onChange={set("faseDeg")} />
        <label className="campo check">
          <input type="checkbox" checked={m.rotacionCorrecta} onChange={(e) => set("rotacionCorrecta")(e.target.checked)} />
          <span>Rotación de fases verificada igual</span>
        </label>
      </div>

      {r instanceof Error ? <p className="error">{r.message}</p> : (
        <div className="resultado">
          <Sincronoscopio faseDeg={r.dPhiDeg} ventanaDeg={r.ventana.dPhiDeg} />
          <div>
            <p className={r.permiteCierre ? "veredicto ok" : "veredicto bloquea"}>
              {r.permiteCierre ? "Cierre permitido" : "No cerrar"}
            </p>
            <p className="nota">Ventana IEEE 1547-2018, {r.ventana.tramo}
              {r.periodoSincronoscopioS !== null && <> · sincronoscopio {fmt(r.periodoSincronoscopioS, 1)} s/vuelta</>}</p>
            <Comprobaciones lista={r.comprobaciones} />
          </div>
        </div>
      )}

      <details>
        <summary>Lista de puesta en servicio ({Object.keys(lista).length}/{CHECKLIST.length})</summary>
        {CHECKLIST.map((it) => (
          <div key={it.id} className="item">
            <span><small>{it.grupo}</small><br />{it.texto}</span>
            <div className="botones">
              {(["OK", "NO", "NA"] as const).map((v) => (
                <button key={v} className={lista[it.id] === v ? "activo" : ""} onClick={() => setLista((x) => ({ ...x, [it.id]: v }))}>{v}</button>
              ))}
            </div>
          </div>
        ))}
      </details>

      <div className="guardar">
        <label className="campo"><span>TAG del grupo</span><input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="GE-01" /></label>
        <label className="campo"><span>Observaciones</span><textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} /></label>
        <button className="primario" disabled={!db || r instanceof Error} onClick={guardar}>Guardar prueba</button>
        {mensaje && <p className="nota" role="status">{mensaje}</p>}
      </div>
    </section>
  );
}
