import { useMemo, useState } from "react";
import {
  FUNCIONES_DESACOPLE, REFERENCIA_IEEE1547, compararAjuste, evaluarCorte, evaluarRetorno,
  type Ajuste, type DatosCorte, type DatosRetorno,
} from "../domain/red";
import type { Sistema } from "../domain/sistemas";
import { Campo, Comprobaciones } from "./comun";

const SECCIONES = ["Retorno sin corte", "Ajustes de desacople", "Corte de red"] as const;
type Seccion = (typeof SECCIONES)[number];

function intentar<T>(f: () => T): T | Error {
  try { return f(); } catch (e) { return e as Error; }
}

export function PantallaRed({ sistema }: { sistema: Sistema }) {
  const [seccion, setSeccion] = useState<Seccion>("Retorno sin corte");
  const nominal = sistema === "deepsea" ? 2400 : 2000;
  return (
    <section>
      <div className="modo" role="tablist" aria-label="Operación con red comercial">
        {SECCIONES.map((s) => (
          <button key={s} role="tab" aria-selected={s === seccion} className={s === seccion ? "activo" : ""} onClick={() => setSeccion(s)}>{s}</button>
        ))}
      </div>
      {seccion === "Retorno sin corte" && <Retorno key={sistema} nominal={nominal} tApertura={sistema === "deepsea" ? 60 : 80} />}
      {seccion === "Ajustes de desacople" && <Desacople />}
      {seccion === "Corte de red" && <Corte key={sistema} capacidad={nominal} />}
    </section>
  );
}

function Retorno({ nominal, tApertura }: { nominal: number; tApertura: number }) {
  const [d, setD] = useState<DatosRetorno>({
    kWGrupos: Math.round(nominal * 0.66), rampaDescargaKWporS: 100, umbralAperturaKW: Math.round(nominal * 0.03),
    tAperturaMs: tApertura, tMaxParaleloS: 30, kWNominalGrupos: nominal,
  });
  const set = <K extends keyof DatosRetorno>(k: K) => (v: DatosRetorno[K]) => setD((x) => ({ ...x, [k]: v }));
  const r = useMemo(() => intentar(() => evaluarRetorno(d)), [d]);
  return (
    <>
      <p className="nota">Vuelve la red: la barra de grupos se sincroniza con la red, cierra, descarga los grupos en rampa y abre su interruptor. Sin corte para la carga.</p>
      <div className="rejilla">
        <Campo etiqueta="kW que dan los grupos" unidad="kW" valor={d.kWGrupos} onChange={set("kWGrupos")} />
        <Campo etiqueta="kW nominales de la central" unidad="kW" valor={d.kWNominalGrupos} onChange={set("kWNominalGrupos")} />
        <Campo etiqueta="Rampa de descarga" unidad="kW/s" valor={d.rampaDescargaKWporS} onChange={set("rampaDescargaKWporS")} />
        <Campo etiqueta="Abre el interruptor con" unidad="kW" valor={d.umbralAperturaKW} onChange={set("umbralAperturaKW")} />
        <Campo etiqueta="Apertura del interruptor" unidad="ms" valor={d.tAperturaMs} onChange={set("tAperturaMs")} />
        <Campo etiqueta="Paralelo máx. permitido" unidad="s" valor={d.tMaxParaleloS} onChange={set("tMaxParaleloS")} />
      </div>
      {r instanceof Error ? <p className="error">{r.message}</p> : (
        <>
          <dl className="cifras">
            <div><dt>Descarga</dt><dd>{r.tDescargaS.toFixed(1)} s</dd></div>
            <div><dt>Tiempo en paralelo</dt><dd>{r.tParaleloS.toFixed(1)} s</dd></div>
          </dl>
          <Comprobaciones lista={r.comprobaciones} />
        </>
      )}
      <p className="nota">El tiempo máximo de paralelo lo fija la distribuidora; 30 s es solo un valor de partida.</p>
    </>
  );
}

function Desacople() {
  const [ajustes, setAjustes] = useState<Record<string, Ajuste | undefined>>({ ...REFERENCIA_IEEE1547 });
  const [refs, setRefs] = useState<Record<string, Ajuste | undefined>>({ ...REFERENCIA_IEEE1547 });
  const cambiar = (que: "a" | "r", id: string, campo: keyof Ajuste, v: number) => {
    const fijar = que === "a" ? setAjustes : setRefs;
    fijar((x) => ({ ...x, [id]: { valor: Number.NaN, tS: Number.NaN, ...x[id], [campo]: v } }));
  };
  const resultados = FUNCIONES_DESACOPLE.map((f) => compararAjuste(f, ajustes[f.id], refs[f.id]));
  const num = (v: number | undefined) => (v !== undefined && Number.isFinite(v) ? v : "");
  const entrada = (que: "a" | "r", id: string, campo: keyof Ajuste, v: number | undefined, etiqueta: string) => (
    <input name={etiqueta} type="number" inputMode="decimal" step="any" aria-label={etiqueta} value={num(v)}
      onChange={(e) => cambiar(que, id, campo, e.target.value === "" ? Number.NaN : Number(e.target.value))} />
  );
  return (
    <>
      <p className="nota">Cargue los ajustes del DSE8660 / relé de interconexión y la referencia de la distribuidora.
        La referencia viene con los valores por defecto de IEEE 1547-2018 (categoría II, 60 Hz) como <b>supuesto (S)</b>:
        reemplácela por lo que exija la distribuidora. ROCOF y salto de vector no tienen valor por defecto.</p>
      <div className="tabla-desacople">
        <div className="fila-d cabeza"><span>Función</span><span>Ajuste</span><span>Referencia</span></div>
        {FUNCIONES_DESACOPLE.map((f, i) => {
          const a = ajustes[f.id]; const r = refs[f.id]; const res = resultados[i];
          return (
            <div key={f.id} className="fila-d">
              <span><b>{f.ansi}</b> {f.nombre}<br /><small className={res?.nivel}>{res?.nivel === "ok" ? "✔ igual" : res?.nivel === "bloquea" ? "✖ permisivo" : "⚠ revisar"}</small></span>
              <span className="par">{entrada("a", f.id, "valor", a?.valor, `${f.nombre} ajuste ${f.unidad}`)}<small>{f.unidad}</small>
                {entrada("a", f.id, "tS", a?.tS, `${f.nombre} ajuste tiempo`)}<small>s</small></span>
              <span className="par">{entrada("r", f.id, "valor", r?.valor, `${f.nombre} referencia ${f.unidad}`)}<small>{f.unidad}</small>
                {entrada("r", f.id, "tS", r?.tS, `${f.nombre} referencia tiempo`)}<small>s</small></span>
            </div>
          );
        })}
      </div>
      <Comprobaciones lista={resultados.filter((c) => c.nivel !== "ok")} />
    </>
  );
}

function Corte({ capacidad }: { capacidad: number }) {
  const [d, setD] = useState<DatosCorte>({
    tDeteccionS: 0.5, tAperturaRedMs: 60, tRecierreS: 1, cargaSitioKW: 2000, capacidadGruposEnMarchaKW: capacidad,
  });
  const set = <K extends keyof DatosCorte>(k: K) => (v: DatosCorte[K]) => setD((x) => ({ ...x, [k]: v }));
  const r = useMemo(() => intentar(() => evaluarCorte(d)), [d]);
  return (
    <>
      <p className="nota">Se cae la red con los grupos en paralelo: el desacople debe abrir el interruptor de red antes del recierre de la distribuidora, y los grupos quedan solos con la carga.</p>
      <div className="rejilla">
        <Campo etiqueta="Detección (función más rápida)" unidad="s" valor={d.tDeteccionS} onChange={set("tDeteccionS")} />
        <Campo etiqueta="Apertura interruptor de red" unidad="ms" valor={d.tAperturaRedMs} onChange={set("tAperturaRedMs")} />
        <Campo etiqueta="Primer recierre de la distribuidora" unidad="s" valor={d.tRecierreS} onChange={set("tRecierreS")} />
        <Campo etiqueta="Carga del sitio" unidad="kW" valor={d.cargaSitioKW} onChange={set("cargaSitioKW")} />
        <Campo etiqueta="Capacidad grupos en marcha" unidad="kW" valor={d.capacidadGruposEnMarchaKW} onChange={set("capacidadGruposEnMarchaKW")} />
      </div>
      {r instanceof Error ? <p className="error">{r.message}</p> : (
        <>
          <dl className="cifras">
            <div><dt>Despeje total</dt><dd>{r.tDespejeS.toFixed(2)} s</dd></div>
            <div><dt>Margen al recierre</dt><dd>{r.margenRecierreS.toFixed(2)} s</dd></div>
            <div><dt>Deslastre necesario</dt><dd>{r.deslastreKW.toFixed(0)} kW</dd></div>
          </dl>
          <Comprobaciones lista={r.comprobaciones} />
        </>
      )}
      <p className="nota">El tiempo de recierre se pide a la distribuidora; 1 s es solo un valor de partida.</p>
    </>
  );
}
