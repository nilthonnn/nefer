import { useMemo, useState } from "react";
import { evaluarCentral, type DatosCentral, type ModoCentral } from "../domain/central";
import { Campo, Comprobaciones } from "./comun";

const INICIAL: DatosCentral = {
  gruposInstalados: 3, kWporGrupo: 910, kVAporGrupo: 1137, cargaSitioKW: 2000,
  modo: "recorte-punta", consignaTotalKW: 1600, limiteImportKW: 600, fp: 0.9,
  umbralArranquePct: 80, exportacionPermitida: false,
};

export function PantallaCentral() {
  const [d, setD] = useState(INICIAL);
  const set = <K extends keyof DatosCentral>(k: K) => (v: DatosCentral[K]) => setD((x) => ({ ...x, [k]: v }));
  const r = useMemo(() => { try { return evaluarCentral(d); } catch (e) { return e as Error; } }, [d]);

  return (
    <section>
      <p className="nota">Central de grupos CAT C32 (EMCP 4.4 en cada grupo) con DSE8610 MKII (reparto por enlace MSC) en paralelo con la red a través del DSE8660 MKII.</p>
      <div className="modo" role="radiogroup" aria-label="Modo de operación">
        {([["recorte-punta", "Recorte de punta"], ["carga-base", "Carga base"]] as Array<[ModoCentral, string]>).map(([v, t]) => (
          <button key={v} role="radio" aria-checked={d.modo === v} className={d.modo === v ? "activo" : ""} onClick={() => set("modo")(v)}>{t}</button>
        ))}
      </div>
      <div className="rejilla">
        <Campo etiqueta="Grupos instalados" valor={d.gruposInstalados} paso={1} onChange={set("gruposInstalados")} />
        <Campo etiqueta="kW por grupo" unidad="kW" valor={d.kWporGrupo} onChange={set("kWporGrupo")} />
        <Campo etiqueta="kVA por grupo" unidad="kVA" valor={d.kVAporGrupo} onChange={set("kVAporGrupo")} />
        <Campo etiqueta="Carga del sitio" unidad="kW" valor={d.cargaSitioKW} onChange={set("cargaSitioKW")} />
        {d.modo === "carga-base"
          ? <Campo etiqueta="Consigna total de la central" unidad="kW" valor={d.consignaTotalKW} onChange={set("consignaTotalKW")} />
          : <Campo etiqueta="Límite de importación de red" unidad="kW" valor={d.limiteImportKW} onChange={set("limiteImportKW")} />}
        <Campo etiqueta="Factor de potencia" valor={d.fp} paso={0.01} onChange={set("fp")} />
        <Campo etiqueta="Arranca otro grupo sobre" unidad="%" valor={d.umbralArranquePct} onChange={set("umbralArranquePct")} />
        <label className="campo check">
          <input name="exportacion" type="checkbox" checked={d.exportacionPermitida} onChange={(e) => set("exportacionPermitida")(e.target.checked)} />
          <span>Exportación a red permitida</span>
        </label>
      </div>
      {r instanceof Error ? <p className="error">{r.message}</p> : (
        <>
          <dl className="cifras">
            <div><dt>Central entrega</dt><dd>{r.consignaKW.toFixed(0)} kW</dd></div>
            <div><dt>Grupos en marcha</dt><dd>{r.gruposEnMarcha} de {d.gruposInstalados}</dd></div>
            <div><dt>Por grupo</dt><dd>{r.kWporGrupoEnMarcha.toFixed(0)} kW · {r.cargaPorGrupoPct.toFixed(0)} %</dd></div>
            <div><dt>kVAR por grupo</dt><dd>{r.kVARporGrupo.toFixed(0)} kVAR</dd></div>
            <div><dt>{r.importRedKW >= 0 ? "Importa de red" : "Exporta a red"}</dt><dd>{Math.abs(r.importRedKW).toFixed(0)} kW</dd></div>
          </dl>
          <div className="barra-grupos" aria-hidden>
            {Array.from({ length: d.gruposInstalados }, (_, i) => (
              <div key={i} className={i < r.gruposEnMarcha ? "grupo marcha" : "grupo"}>
                <span style={{ height: `${i < r.gruposEnMarcha ? Math.min(100, r.cargaPorGrupoPct) : 0}%` }} />
                <small>G{i + 1}</small>
              </div>
            ))}
          </div>
          <Comprobaciones lista={r.comprobaciones} />
        </>
      )}
    </section>
  );
}
