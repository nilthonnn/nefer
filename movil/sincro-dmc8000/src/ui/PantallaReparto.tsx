import { useMemo, useState } from "react";
import { consignaRecortePunta, evaluarReparto, type DatosReparto } from "../domain/reparto";
import { Campo, Comprobaciones } from "./comun";

const INICIAL: DatosReparto = {
  cargaSitioKW: 1500, consignaGenKW: 1000, nominalGenKW: 1600, nominalGenKVA: 2000,
  fp: 0.9, exportacionPermitida: false, kWActual: 0, rampaKWporS: 20,
};

export function PantallaReparto() {
  const [d, setD] = useState(INICIAL);
  const [limite, setLimite] = useState(800);
  const set = <K extends keyof DatosReparto>(k: K) => (v: DatosReparto[K]) => setD((x) => ({ ...x, [k]: v }));
  const r = useMemo(() => { try { return evaluarReparto(d); } catch (e) { return e as Error; } }, [d]);

  return (
    <section>
      <div className="rejilla">
        <Campo etiqueta="Carga del sitio" unidad="kW" valor={d.cargaSitioKW} onChange={set("cargaSitioKW")} />
        <Campo etiqueta="Consigna del grupo (carga base)" unidad="kW" valor={d.consignaGenKW} onChange={set("consignaGenKW")} />
        <Campo etiqueta="Nominal grupo" unidad="kW" valor={d.nominalGenKW} onChange={set("nominalGenKW")} />
        <Campo etiqueta="Nominal alternador" unidad="kVA" valor={d.nominalGenKVA} onChange={set("nominalGenKVA")} />
        <Campo etiqueta="Factor de potencia" valor={d.fp} paso={0.01} onChange={set("fp")} />
        <Campo etiqueta="kW actuales" unidad="kW" valor={d.kWActual} onChange={set("kWActual")} />
        <Campo etiqueta="Rampa" unidad="kW/s" valor={d.rampaKWporS} onChange={set("rampaKWporS")} />
        <label className="campo check">
          <input name="exportacion" type="checkbox" checked={d.exportacionPermitida} onChange={(e) => set("exportacionPermitida")(e.target.checked)} />
          <span>Exportación a red permitida</span>
        </label>
      </div>
      <div className="fila">
        <Campo etiqueta="Límite de importación (recorte de punta)" unidad="kW" valor={limite} onChange={setLimite} />
        <button onClick={() => set("consignaGenKW")(consignaRecortePunta(d.cargaSitioKW, limite, d.nominalGenKW))}>Usar como consigna</button>
      </div>
      {r instanceof Error ? <p className="error">{r.message}</p> : (
        <>
          <dl className="cifras">
            <div><dt>{r.importRedKW >= 0 ? "Importa de red" : "Exporta a red"}</dt><dd>{Math.abs(r.importRedKW).toFixed(0)} kW</dd></div>
            <div><dt>Grupo</dt><dd>{r.kvaGen.toFixed(0)} kVA · {r.kvarGen.toFixed(0)} kVAR</dd></div>
            <div><dt>Carga del grupo</dt><dd>{r.cargaGenPct.toFixed(0)} %</dd></div>
            <div><dt>Tiempo de rampa</dt><dd>{r.tiempoRampaS.toFixed(0)} s</dd></div>
          </dl>
          <Comprobaciones lista={r.comprobaciones} />
        </>
      )}
    </section>
  );
}
