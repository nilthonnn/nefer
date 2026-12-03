import { useMemo, useState } from "react";
import { ESCENARIO_EG088, simularSincronismo, type EscenarioSync, type PuntoTraza, type ResultadoSim } from "../domain/simulacion";
import { ventanaIEEE1547 } from "../domain/sincronismo";
import { unDecimal } from "../domain/unifilar";

const ESCENARIOS: Array<{ id: string; nombre: string; e: EscenarioSync }> = [
  { id: "normal", nombre: "TSC1 llega al ECM", e: ESCENARIO_EG088 },
  { id: "caido", nombre: "Bus J1939 cortado", e: { ...ESCENARIO_EG088, tsc1: false } },
  { id: "cierre", nombre: "Interruptor real 150 ms, DSE en 60 ms", e: { ...ESCENARIO_EG088, tCierreRealMs: 150, slipObjetivoHz: 0.18 } },
];

const ANCHO = 600;
const ALTO = 150;
const M = { izq: 44, der: 12, arr: 10, aba: 24 };

export function SimulacionCierre() {
  const [id, setId] = useState("normal");
  const esc = ESCENARIOS.find((x) => x.id === id)!;
  const r = useMemo(() => simularSincronismo(esc.e), [esc]);
  const v = ventanaIEEE1547(esc.e.kVA);
  const traza = r.cerro ? r.traza : r.traza.filter((p) => p.t <= 30);
  const tMax = Math.max(traza[traza.length - 1]?.t ?? 0, 1); // al menos 1 s: evita dividir por cero si cierra en t = 0

  return (
    <section aria-labelledby="sim-titulo">
      <h2 id="sim-titulo" className="nivel-titulo">Simular el cierre por J1939</h2>
      <p className="nota">El DSE manda la velocidad al ECM con TSC1 cada 10 ms (0.125 rpm por bit) y la tensión al CDVR (1 V = 1 %).
        El veredicto de la orden lo da la misma función de la pestaña Sincronismo. Gobernador y regulador con respuesta de primer orden
        (S: 0.5 s y 0.3 s).</p>
      <div className="modo" role="radiogroup" aria-label="Escenario">
        {ESCENARIOS.map((x) => (
          <button key={x.id} role="radio" aria-checked={x.id === id} className={x.id === id ? "activo" : ""} onClick={() => setId(x.id)}>{x.nombre}</button>
        ))}
      </div>
      <Resumen r={r} ventanaDeg={v.dPhiDeg} duracionS={esc.e.duracionS} />
      <Grafico titulo="Deslizamiento Δf (Hz)" traza={traza} tMax={tMax} valor={(p) => p.fHz - esc.e.fRedHz}
        banda={v.dfHz} dominio={[-0.1, 0.4]} unidad="Hz" dec={3} tCierre={r.tOrdenS} />
      <Grafico titulo="Ángulo de fase Δφ (°)" traza={traza} tMax={tMax} valor={(p) => p.faseDeg}
        banda={v.dPhiDeg} dominio={[-180, 180]} unidad="°" dec={1} tCierre={r.tOrdenS} />
      <details>
        <summary>Ver los datos de la simulación</summary>
        <div className="tabla-marco">
          <table className="tabla">
            <thead><tr><th>t (s)</th><th>f (Hz)</th><th>V (V)</th><th>Δφ (°)</th></tr></thead>
            <tbody>
              {traza.filter((_, i) => i % 10 === 0).map((p) => (
                <tr key={p.t}><td>{p.t.toFixed(0)}</td><td>{p.fHz.toFixed(3)}</td><td>{unDecimal(p.vV)}</td><td>{unDecimal(p.faseDeg)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Resumen({ r, ventanaDeg, duracionS }: { r: ResultadoSim; ventanaDeg: number; duracionS: number }) {
  if (!r.cerro || !r.enOrden || r.anguloContactoDeg === null || r.tOrdenS === null) {
    return <p className="resultado-sim mal" role="status"><b>✘ No cierra en {duracionS} s.</b> {r.motivo}. Sin TSC1 el ECM se queda en su consigna propia y el DSE no puede llevar el grupo a la ventana.</p>;
  }
  const o = r.enOrden;
  return (
    <p className="resultado-sim ok" role="status">
      <b>✔ Cierra a los {unDecimal(r.tOrdenS)} s.</b> En la orden: Δf {o.dfHz.toFixed(3)} Hz, ΔV {unDecimal(o.dVPct)} %, Δφ {unDecimal(o.dPhiDeg)}°.
      Al tocar los contactos: {unDecimal(r.anguloContactoDeg)}° (ventana ±{ventanaDeg}°).
    </p>
  );
}

function Grafico({ titulo, traza, tMax, valor, banda, dominio, unidad, dec, tCierre }: {
  titulo: string; traza: PuntoTraza[]; tMax: number; valor: (p: PuntoTraza) => number;
  banda: number; dominio: [number, number]; unidad: string; dec: number; tCierre: number | null;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [y0, y1] = dominio;
  const x = (t: number) => M.izq + (t / tMax) * (ANCHO - M.izq - M.der);
  const y = (v: number) => M.arr + (1 - (Math.min(y1, Math.max(y0, v)) - y0) / (y1 - y0)) * (ALTO - M.arr - M.aba);
  // Al dar la vuelta (±180°) la línea se corta en vez de cruzar el gráfico de arriba abajo.
  const d = traza.map((p, i) => {
    const salta = i > 0 && Math.abs(valor(p) - valor(traza[i - 1]!)) > (y1 - y0) / 2;
    return `${i && !salta ? "L" : "M"}${x(p.t).toFixed(1)} ${y(valor(p)).toFixed(1)}`;
  }).join(" ");
  const marcas = [y0, 0, y1];
  const pasoT = tMax > 20 ? 5 : tMax > 8 ? 2 : 1;
  const h = hover === null ? null : traza[hover];

  return (
    <figure className="grafico">
      <figcaption>{titulo}</figcaption>
      <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} role="img" aria-label={`${titulo} contra el tiempo; la banda gris es la ventana de ±${banda} ${unidad}`}
        onPointerMove={(ev) => {
          const caja = ev.currentTarget.getBoundingClientRect();
          const t = ((ev.clientX - caja.left) / caja.width * ANCHO - M.izq) / (ANCHO - M.izq - M.der) * tMax;
          let mejor = 0;
          for (let i = 1; i < traza.length; i++) if (Math.abs(traza[i]!.t - t) < Math.abs(traza[mejor]!.t - t)) mejor = i;
          setHover(mejor);
        }}
        onPointerLeave={() => setHover(null)}>
        <rect x={M.izq} y={y(banda)} width={ANCHO - M.izq - M.der} height={y(-banda) - y(banda)} className="g-banda" />
        {marcas.map((m) => (
          <g key={m}>
            <line x1={M.izq} x2={ANCHO - M.der} y1={y(m)} y2={y(m)} className="g-rejilla" />
            <text x={M.izq - 6} y={y(m) + 3} textAnchor="end" className="g-eje">{m}</text>
          </g>
        ))}
        {Array.from({ length: Math.floor(tMax / pasoT) + 1 }, (_, k) => k * pasoT).map((t) => (
          <text key={t} x={x(t)} y={ALTO - 8} textAnchor="middle" className="g-eje">{t} s</text>
        ))}
        <path d={d} className="g-linea" />
        {tCierre !== null && (
          <g>
            <line x1={x(tCierre)} x2={x(tCierre)} y1={M.arr} y2={ALTO - M.aba} className="g-cierre" />
            <text x={x(tCierre) - 4} y={M.arr + 9} textAnchor="end" className="g-eje">orden de cierre</text>
          </g>
        )}
        {h && (
          <g>
            <line x1={x(h.t)} x2={x(h.t)} y1={M.arr} y2={ALTO - M.aba} className="g-cruz" />
            <circle cx={x(h.t)} cy={y(valor(h))} r={4} className="g-punto" />
            <text x={Math.min(x(h.t) + 8, ANCHO - 120)} y={M.arr + 22} className="g-tip">{h.t.toFixed(1)} s · {valor(h).toFixed(dec)} {unidad}</text>
          </g>
        )}
      </svg>
    </figure>
  );
}
