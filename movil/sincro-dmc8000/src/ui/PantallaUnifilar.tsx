import { useMemo, useState, type ReactNode } from "react";
import type { Sistema } from "../domain/sistemas";
import { MAX_GRUPOS, PARAMETROS_INICIALES, armarUnifilar, entero, unDecimal, type Elemento, type ParametrosUnifilar } from "../domain/unifilar";
import { termino } from "../domain/glosario";
import { CAMPOS_DE_PLACA, PLACAS, parametrosDesdePlaca, verificarPlaca, type PlacaGrupo } from "../domain/placa";
import { Campo } from "./comun";

const n0 = entero;
const n1 = unDecimal;

/* Coordenadas del dibujo: columna de red a la izquierda, grupos bajo la barra, cargas a la derecha. */
const Y = { red: 22, medidor: 62, trafo: 106, tcRed: 152, r52: 188, barra: 232, g52: 272, tcG: 306, gen: 352, ctrl: 402, msc: 442 };
const X_RED = 50;
const X_CAJA = 112;
const PASO = 100;
const xGrupo = (i: number) => 230 + (i - 1) * PASO;

interface Props { sistema: Sistema; alVerTermino: (id: string) => void }

export function PantallaUnifilar({ sistema, alVerTermino }: Props) {
  const [p, setP] = useState<ParametrosUnifilar>(PARAMETROS_INICIALES[sistema]);
  const [sel, setSel] = useState("52r");
  const u = useMemo(() => { try { return armarUnifilar(sistema, p); } catch (e) { return e as Error; } }, [sistema, p]);
  const set = (k: keyof ParametrosUnifilar) => (v: number) => setP((x) => {
    const y = { ...x, [k]: v };
    if ((CAMPOS_DE_PLACA as readonly string[]).includes(k)) delete y.placa;
    return y;
  });

  if (u instanceof Error) {
    return <section><Parametros p={p} set={set} setP={setP} sistema={sistema} /><p className="error">{u.message}</p></section>;
  }
  const W = 270 + p.grupos * PASO;
  const H = 460;
  const el = new Map(u.elementos.map((e) => [e.id, e]));
  const elegido = el.get(sel) ?? u.elementos[0];
  const ds = sistema === "deepsea";

  /** Envuelve un símbolo para que se pueda tocar y leer con lector de pantalla. */
  const toque = (id: string, children: ReactNode) => {
    const e = el.get(id);
    if (!e) return null;
    return (
      <g key={id} className={`el${sel === id ? " sel" : ""}`} role="button" tabIndex={0} aria-label={`${e.rotulo}: ${e.titulo}`} aria-pressed={sel === id}
        onClick={() => setSel(id)} onKeyDown={(k) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); setSel(id); } }}>
        {children}
      </g>
    );
  };
  const interruptor = (id: string, x: number, y: number) => (
    toque(id, <><rect x={x - 9} y={y - 9} width={18} height={18} className="cuerpo" /><text x={x + 13} y={y + 4} className="rot">{el.get(id)?.rotulo}</text></>)
  );
  const tc = (id: string, x: number, y: number, lado: "der" | "izq") => (
    toque(id, <><circle cx={x} cy={y} r={6} className="aro" /><text x={lado === "der" ? x + 10 : x - 10} y={lado === "der" ? y - 8 : y + 3} textAnchor={lado === "der" ? "start" : "end"} className="rot chico">{el.get(id)?.rotulo}</text></>)
  );

  return (
    <section>
      <p className="nota">Toque cada elemento para ver qué es, sus valores y qué protegen. Los números salen de la placa que cargue
        abajo; lo marcado (S) es supuesto hasta tener el estudio de la instalación.</p>
      <dl className="cifras">
        <div><dt>In por grupo</dt><dd>{n0(u.inGrupoA)} A</dd></div>
        <div><dt>In de diseño en barra</dt><dd>{n0(u.inBarraA)} A</dd></div>
        <div><dt>Cortocircuito en barra (S)</dt><dd>{n1(u.iccBarraKA)} kA</dd></div>
      </dl>

      <div className="unifilar-marco">
        <svg className="unifilar" style={{ minWidth: `${Math.min(W, 620)}px` }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Diagrama unifilar: red, transformador, barra y ${p.grupos} grupo(s)`}>
          {/* conductores */}
          <line x1={X_RED} y1={Y.red + 10} x2={X_RED} y2={Y.barra} className="cond" />
          <line x1={20} y1={Y.barra} x2={W - 16} y2={Y.barra} className="barra-linea" />
          {Array.from({ length: p.grupos }, (_, k) => <line key={k} x1={xGrupo(k + 1)} y1={Y.barra} x2={xGrupo(k + 1)} y2={Y.gen - 20} className="cond" />)}
          <line x1={W - 40} y1={Y.barra} x2={W - 40} y2={Y.trafo} className="cond" />
          <polygon points={`${W - 46},${Y.trafo + 10} ${W - 40},${Y.trafo - 2} ${W - 34},${Y.trafo + 10}`} className="punta" />
          <text x={W - 40} y={Y.trafo - 8} textAnchor="middle" className="rot">Cargas</text>
          {/* control: líneas punteadas */}
          <path d={`M ${X_RED + 6} ${Y.tcRed} H ${X_CAJA}`} className="senal" />
          <path d={`M ${X_RED + 9} ${Y.r52 + 7} H ${X_CAJA}`} className="senal" />
          {Array.from({ length: p.grupos }, (_, k) => {
            const x = xGrupo(k + 1);
            return <path key={k} d={`M ${x + 6} ${Y.tcG} H ${x + 20} V ${Y.ctrl - 12}`} className="senal" />;
          })}
          {ds && <path d={`M ${X_CAJA + 35} ${Y.r52 + 12} V ${Y.msc} H ${xGrupo(p.grupos)} `} className="senal msc" />}
          {ds && Array.from({ length: p.grupos }, (_, k) => <line key={k} x1={xGrupo(k + 1)} y1={Y.ctrl + 12} x2={xGrupo(k + 1)} y2={Y.msc} className="senal msc" />)}
          {ds && <text x={xGrupo(p.grupos) + 8} y={Y.msc + 3} className="rot chico">MSC</text>}

          {toque("red", <>
            <rect x={X_RED - 18} y={Y.red - 12} width={36} height={22} className="cuerpo" />
            <path d={`M ${X_RED - 11} ${Y.red - 1} q 5.5 -9 11 0 t 11 0`} className="onda" />
            <text x={X_RED + 24} y={Y.red + 3} className="rot">{el.get("red")?.rotulo}</text>
          </>)}
          {toque("medidor", <><circle cx={X_RED} cy={Y.medidor} r={11} className="cuerpo" /><text x={X_RED} y={Y.medidor + 3} textAnchor="middle" className="rot chico">Wh</text></>)}
          {toque("trafo", <>
            <circle cx={X_RED} cy={Y.trafo - 8} r={12} className="aro" /><circle cx={X_RED} cy={Y.trafo + 8} r={12} className="aro" />
            <text x={X_RED + 18} y={Y.trafo + 3} className="rot">{el.get("trafo")?.rotulo}</text>
          </>)}
          {tc("tc-red", X_RED, Y.tcRed, "der")}
          {interruptor("52r", X_RED, Y.r52)}
          {toque("rele-red", <><rect x={X_CAJA} y={Y.tcRed - 10} width={70} height={20} className="caja" /><text x={X_CAJA + 35} y={Y.tcRed + 4} textAnchor="middle" className="rot chico">{el.get("rele-red")?.rotulo}</text></>)}
          {toque("ctrl-red", <><rect x={X_CAJA} y={Y.r52 - 4} width={70} height={22} className="caja" /><text x={X_CAJA + 35} y={Y.r52 + 10} textAnchor="middle" className="rot chico">{el.get("ctrl-red")?.rotulo}</text></>)}
          {toque("barra", <><rect x={20} y={Y.barra - 5} width={W - 36} height={10} className="zona" /><text x={22} y={Y.barra + 18} className="rot">{el.get("barra")?.rotulo}</text></>)}
          {interruptor("52c", W - 40, Y.r52)}

          {Array.from({ length: p.grupos }, (_, k) => {
            const i = k + 1; const x = xGrupo(i);
            return (
              <g key={i}>
                {interruptor(`52g${i}`, x, Y.g52)}
                {tc(`tc-g${i}`, x, Y.tcG, "izq")}
                {toque(`g${i}`, <>
                  <circle cx={x} cy={Y.gen} r={20} className="cuerpo" />
                  <text x={x} y={Y.gen - 2} textAnchor="middle" className="rot fuerte">{el.get(`g${i}`)?.rotulo}</text>
                  <path d={`M ${x - 8} ${Y.gen + 8} q 4 -6 8 0 t 8 0`} className="onda" />
                </>)}
                {toque(`ctrl-g${i}`, <><rect x={x - 26} y={Y.ctrl - 12} width={52} height={24} className="caja" /><text x={x} y={Y.ctrl + 4} textAnchor="middle" className="rot chico">{el.get(`ctrl-g${i}`)?.rotulo}</text></>)}
              </g>
            );
          })}
        </svg>
      </div>

      {elegido && <Detalle e={elegido} alVerTermino={alVerTermino} />}
      {u.avisos.map((a) => <p key={a} className="aviso">{a}</p>)}

      <Parametros p={p} set={set} setP={setP} sistema={sistema} />
      <p className="nota">Esquema de referencia para entender y revisar la instalación, no un plano de construcción. Calibres con
        regla de 1,25 × In (S), TC con primario ≥ In, cortocircuito simplificado (In ÷ x″d e In ÷ z con red infinita, por el factor c = 1.1 de IEC 60909; validado con pandapower: 77.6 kA aquí contra 76.3 kA del cálculo IEC completo). El diseño final
        requiere estudio de cortocircuito y coordinación (IEC 60909), los requisitos de la distribuidora y el CNE, y la revisión y firma de un
        ingeniero colegiado.</p>
    </section>
  );
}

function Detalle({ e, alVerTermino }: { e: Elemento; alVerTermino: (id: string) => void }) {
  return (
    <article className="tarjeta detalle-unifilar" aria-live="polite">
      <header><b>{e.titulo}</b>{e.ansi.map((a) => <span key={a} className="chip">ANSI {a}</span>)}</header>
      <ul>{e.detalle.map((d) => <li key={d}>{d}</li>)}</ul>
      {e.terminos.length > 0 && (
        <div className="fila-terminos">
          <span className="nota">Repasar:</span>
          {e.terminos.map((id) => { const t = termino(id); return t && <button key={id} onClick={() => alVerTermino(id)}>{t.termino}</button>; })}
        </div>
      )}
    </article>
  );
}

/** El EG088 (G3) va en una barra de tres grupos (G3, G4, G5); se supone que los otros dos tienen la misma placa hasta confirmarlas. */
const GRUPOS_BARRA_EG088 = 3;

function Parametros({ p, set, setP, sistema }: { p: ParametrosUnifilar; set: (k: keyof ParametrosUnifilar) => (v: number) => void; setP: (f: (x: ParametrosUnifilar) => ParametrosUnifilar) => void; sistema: Sistema }) {
  const placa = p.placa ? PLACAS[p.placa.tag] : undefined;
  return (
    <details open={p.placa !== undefined}>
      <summary>Datos de placa del diagrama</summary>
      {sistema === "deepsea" && Object.values(PLACAS).map((pl) => (
        <div key={pl.tag} className="fila-terminos">
          <button aria-pressed={p.placa?.tag === pl.tag}
            onClick={() => setP((x) => parametrosDesdePlaca(pl, x, GRUPOS_BARRA_EG088))}>Placa {pl.tag} ({pl.motor})</button>
        </div>
      ))}
      {JSON.stringify(p) !== JSON.stringify(PARAMETROS_INICIALES[sistema]) && (
        <button onClick={() => setP(() => PARAMETROS_INICIALES[sistema])}>Restablecer valores iniciales</button>
      )}
      {placa && <FichaPlaca pl={placa} />}
      <div className="modo" role="radiogroup" aria-label="Número de grupos">
        {Array.from({ length: MAX_GRUPOS }, (_, k) => k + 1).map((n) => (
          <button key={n} role="radio" aria-checked={p.grupos === n} className={p.grupos === n ? "activo" : ""}
            onClick={() => setP((x) => ({ ...x, grupos: n }))}>{n} grupo{n > 1 ? "s" : ""}</button>
        ))}
      </div>
      <div className="rejilla">
        <Campo etiqueta="Potencia por grupo" unidad="kW" valor={p.kWGrupo} onChange={set("kWGrupo")} />
        <Campo etiqueta="Factor de potencia de placa" valor={p.fpGrupo} paso={0.01} onChange={set("fpGrupo")} />
        <Campo etiqueta="Tensión de barra" unidad="V" valor={p.tensionV} onChange={set("tensionV")} />
        <Campo etiqueta="Transformador de red" unidad="kVA" valor={p.kVATrafo} onChange={set("kVATrafo")} />
        <Campo etiqueta="Media tensión de la red" unidad="kV" valor={p.tensionMTkV} paso={0.1} onChange={set("tensionMTkV")} />
        <Campo etiqueta={`x″d del alternador (${p.placa ? "placa" : "S"})`} unidad="pu" valor={p.xdSubtransitoria} paso={0.01} onChange={set("xdSubtransitoria")} />
        <Campo etiqueta="Impedancia del transformador (S)" unidad="pu" valor={p.zTrafo} paso={0.0025} onChange={set("zTrafo")} />
      </div>
    </details>
  );
}

function FichaPlaca({ pl }: { pl: PlacaGrupo }) {
  return (
    <article className="tarjeta">
      <header><b>{pl.tag} · {pl.tagsAlternos.join(" · ")}</b></header>
      <ul>
        <li>{pl.motor}, alternador {pl.alternador}. Serie grupo {pl.serieGrupo}, alternador {pl.serieAlternador}, fabricado {pl.fabricado}.</li>
        <li>{pl.regimen === "prime" ? "Prime" : "Standby"} {n0(pl.kVA)} kVA / {n0(pl.kW)} kW, fp {pl.fp}, {pl.tensionV} V, {n0(pl.corrienteA)} A, {pl.rpm} rpm, {pl.conexion}, {pl.aislamiento}.</li>
        <li>x″d {pl.xdSub} · x′d {pl.xdTrans} · xd {pl.xd} · x0 {pl.x0} pu. Excitación {pl.excitacion.tensionV} V / {pl.excitacion.corrienteA} A.</li>
        <li>Potencia de placa válida hasta {n0(pl.alturaPlacaM)} m y {pl.ambientePlacaC} °C. Controlador en el grupo: {pl.controlador}.</li>
        {verificarPlaca(pl).map((c) => (
          <li key={c.que}>{c.ok ? "✔" : "✘"} {c.que}: {n1(c.calculado)} calculado, {n0(c.placa)} en placa.</li>
        ))}
      </ul>
      <p className="nota">El transformador elevador y su impedancia no están en la placa del grupo: siguen como supuesto (S).</p>
    </article>
  );
}
