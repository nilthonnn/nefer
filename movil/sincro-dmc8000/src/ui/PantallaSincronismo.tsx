import { useMemo, useState } from "react";
import { evaluarCierre, fmt, type MedidasSincronismo } from "../domain/sincronismo";
import type { ItemChecklist, Respuesta } from "../domain/checklist";
import { SISTEMAS, type Sistema } from "../domain/sistemas";
import { crearPrueba } from "../domain/prueba";
import { guardarPrueba } from "../storage/pruebas";
import type { Db } from "../storage/db";
import { Campo, Comprobaciones } from "./comun";
import { Sincronoscopio } from "./Sincronoscopio";

interface Props { db: Db | null; sistema: Sistema; precarga?: Partial<MedidasSincronismo>; checklist: readonly ItemChecklist[]; alGuardar: () => void }

export function PantallaSincronismo({ db, sistema, precarga, checklist, alGuardar }: Props) {
  const [m, setM] = useState<MedidasSincronismo>(() => ({ ...SISTEMAS[sistema].medidasIniciales, ...precarga }));
  const [tag, setTag] = useState("");
  const [obs, setObs] = useState("");
  const [lista, setLista] = useState<Record<string, Respuesta>>({});
  const [mensaje, setMensaje] = useState("");
  const set = <K extends keyof MedidasSincronismo>(k: K) => (v: MedidasSincronismo[K]) => setM((x) => ({ ...x, [k]: v }));

  const r = useMemo(() => { try { return evaluarCierre(m); } catch (e) { return e as Error; } }, [m]);

  async function guardar() {
    if (!db) return;
    try {
      await guardarPrueba(db, crearPrueba({ sistema, tag, medidas: m, checklist: lista, observaciones: obs }, new Date(), crypto.randomUUID()));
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
          <input name="rotacion" type="checkbox" checked={m.rotacionCorrecta} onChange={(e) => set("rotacionCorrecta")(e.target.checked)} />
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
            <p className="nota">Ventana IEEE 1547-2018 para {r.ventana.tramo}.
              {r.periodoSincronoscopioS !== null && <> El sincronoscopio da una vuelta cada {fmt(r.periodoSincronoscopioS, 1)} s.</>}</p>
            <Comprobaciones lista={r.comprobaciones} />
          </div>
        </div>
      )}

      <details>
        <summary>Lista de puesta en servicio ({Object.keys(lista).length}/{checklist.length})</summary>
        {checklist.map((it) => (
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
        <label className="campo"><span>TAG del grupo</span><input name="tag" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="GE-01" /></label>
        <label className="campo"><span>Observaciones</span><textarea name="observaciones" value={obs} onChange={(e) => setObs(e.target.value)} rows={2} /></label>
        <button className="primario" disabled={!db || r instanceof Error} onClick={guardar}>Guardar prueba</button>
        {mensaje && <p className="nota" role="status">{mensaje}</p>}
      </div>
    </section>
  );
}
