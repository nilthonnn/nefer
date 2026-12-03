import { useMemo, useState, type ReactNode } from "react";
import { BORNE_POR_CONFIRMAR, CLASES, COLOR_CSS, armarCableado, revisarCableado, type Cable, type Color, type Componente } from "../domain/cableado";
import { termino } from "../domain/glosario";
import { PLACAS } from "../domain/placa";
import { SimulacionCierre } from "./SimulacionCierre";

const PLACA = PLACAS.EG088!;
const GRUPO = "G3";
const VECINOS = ["G4", "G5"] as const;

/* Cajas de los componentes (x, y, ancho, alto). Cabina del grupo a la izquierda, tablero de barra a la derecha. */
const CAJA: Record<string, [number, number, number, number]> = {
  alt: [24, 40, 192, 80], ecm: [24, 140, 192, 50], emcp: [24, 210, 192, 180], bat: [24, 410, 192, 40],
  "52g": [424, 40, 156, 44], tc: [424, 92, 156, 26], fus: [424, 130, 156, 30], k: [424, 166, 156, 26],
  dse: [424, 200, 156, 195], otros: [424, 408, 156, 32], barra: [424, 450, 156, 30],
};

/* Recorrido de cada cable (solo tramos rectos) y dónde va su rótulo. */
const RUTA: Record<string, { d: string; rx: number; ry: number }> = {
  W01: { d: "M216 76 H424", rx: 250, ry: 71 },
  W02: { d: "M16 120 V496 H520 V480", rx: 250, ry: 491 },
  W03: { d: "M424 140 H400 V245 H424", rx: 336, ry: 186 },
  W04: { d: "M424 152 H410 V230 H424", rx: 336, ry: 200 },
  W05: { d: "M424 105 H390 V260 H424", rx: 336, ry: 172 },
  W06: { d: "M216 430 H300 V385 H424", rx: 304, ry: 380 },
  W07: { d: "M216 300 H424", rx: 250, ry: 295 },
  W08: { d: "M424 320 H216", rx: 250, ry: 315 },
  W09: { d: "M216 340 H424", rx: 250, ry: 335 },
  W10: { d: "M424 360 H216", rx: 250, ry: 355 },
  W11: { d: "M424 275 H340 V110 H216", rx: 250, ry: 105 },
  W12: { d: "M580 230 H600 V60 H580", rx: 586, ry: 34 },
  W13: { d: "M120 190 V210", rx: 126, ry: 203 },
  W14: { d: "M580 385 H612 V424 H580", rx: 586, ry: 402 },
};
/* Nombre corto de la señal en cada puerto: [x, y, texto, alineación]. */
const PUERTOS: Array<[number, number, string, "start" | "end"]> = [
  [210, 88, "T1·T2·T3 + N", "end"], [210, 116, "Ajuste de tensión", "end"],
  [30, 240, "J1939 (ECM)", "start"],
  [210, 303, "Paro de emergencia", "end"], [210, 323, "Arranque remoto", "end"], [210, 343, "Listo / falla", "end"],
  [210, 363, "J1939: DSE ↔ ECM (bus)", "end"], [210, 433, "+24 V / 0 V", "end"],
  [430, 233, "Tensión barra", "start"], [430, 248, "Tensión grupo", "start"], [430, 263, "TC S1 / S2", "start"],
  [430, 278, "Bias AVR", "start"], [430, 303, "Paro", "start"], [430, 323, "Arranque remoto", "start"],
  [430, 343, "Listo / falla", "start"], [430, 363, "J1939 (ECU)", "start"], [430, 388, "+24 V / 0 V", "start"],
  [574, 233, "Cerrar / abrir 52G", "end"], [574, 388, "MSC", "end"],
];
const ANCHO: Record<Cable["clase"], number> = { potencia: 5, pe: 3, medida: 2, tc: 2, cc: 2, externo: 2, analogica: 2, bus: 2.5 };
const W = 640;
const H = 510;

interface Props { alVerTermino: (id: string) => void }

export function PantallaCableado({ alVerTermino }: Props) {
  const c = useMemo(() => armarCableado(PLACA, GRUPO, VECINOS), []);
  const problemas = useMemo(() => revisarCableado(c), [c]);
  const [sel, setSel] = useState("W10");
  const cable = c.cables.find((w) => w.id === sel);
  const comp = c.componentes.find((x) => x.id === sel);

  const tocable = (id: string, etiqueta: string, hijos: ReactNode) => (
    <g key={id} className={`el${sel === id ? " sel" : ""}`} role="button" tabIndex={0} aria-label={etiqueta} aria-pressed={sel === id}
      onClick={() => setSel(id)} onKeyDown={(k) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); setSel(id); } }}>
      {hijos}
    </g>
  );

  return (
    <section>
      <p className="nota">Interconexión del grupo {GRUPO} ({PLACA.tag}, {PLACA.motor}) con su DSE8610 MKII en el tablero de barra. Toque un
        componente o un cable (W01…W14) para ver sus conductores, colores y códigos. Los bornes del DSE y del EMCP no se inventan: se copian
        del manual de cada equipo y se confirman en sitio.</p>

      <div className="unifilar-marco">
        <svg className="unifilar cableado" style={{ minWidth: "620px" }} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Diagrama de interconexión EMCP 4.4 y DSE8610 MKII del grupo ${GRUPO}`}>
          <rect x={10} y={14} width={220} height={448} className="recinto" />
          <text x={16} y={28} className="rot fuerte">Cabina {GRUPO} · {PLACA.tag}</text>
          <rect x={410} y={14} width={222} height={476} className="recinto" />
          <text x={416} y={28} className="rot fuerte">Tablero de barra</text>

          {c.cables.map((w) => {
            const r = RUTA[w.id];
            if (!r) return null;
            const ancho = ANCHO[w.clase];
            const colores = [...new Set(w.conductores.map((k) => k.color))];
            return tocable(w.id, `${w.id}: ${w.titulo}`, <>
              <path d={r.d} className="funda" style={{ strokeWidth: ancho + 2.5 }} />
              <path d={r.d} className="hilo" style={{ stroke: COLOR_CSS[CLASES[w.clase].trazo], strokeWidth: ancho }}
                strokeDasharray={w.clase === "analogica" ? "6 3" : w.clase === "bus" ? "2 2" : undefined} />
              <path d={r.d} className="zona-toque" />
              <text x={r.rx} y={r.ry} className="rot chico fuerte-w">{w.id}</text>
              {colores.map((col, i) => <rect key={col} x={r.rx + 24 + i * 9} y={r.ry - 7} width={7} height={7} className="muestra" style={{ fill: COLOR_CSS[col] }} />)}
            </>);
          })}

          {c.componentes.map((x) => {
            const b = CAJA[x.id];
            if (!b) return null;
            const [bx, by, bw, bh] = b;
            return tocable(x.id, `${x.nombre}`, <>
              <rect x={bx} y={by} width={bw} height={bh} className="cuerpo" rx={3} />
              <Rotulo x={bx + 6} y={by + 13} ancho={bw - 10} texto={x.nombre} />
            </>);
          })}
          {PUERTOS.map(([x, y, t, a]) => <text key={`${x}-${y}`} x={x} y={y} textAnchor={a} className="rot chico puerto">{t}</text>)}
        </svg>
      </div>

      {cable && <DetalleCable w={cable} c={c.componentes} alVerTermino={alVerTermino} />}
      {comp && <DetalleComponente x={comp} alVerTermino={alVerTermino} />}
      {problemas.map((p) => <p key={p} className="aviso">{p}</p>)}

      <h2 className="nivel-titulo">Código de colores</h2>
      <div className="tabla-marco">
        <table className="tabla">
          <thead><tr><th>Circuito</th><th>Colores</th><th>Norma</th></tr></thead>
          <tbody>
            {Object.entries(CLASES).map(([k, v]) => (
              <tr key={k}><td><Muestra color={v.trazo} /> {v.nombre}</td><td>{v.colores}</td><td>{v.norma}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="nivel-titulo">Lista de cables</h2>
      <p className="nota">Código de conductor = grupo − circuito − hilo (p. ej. {GRUPO}-VR+). Marcador con el mismo código en las dos puntas.</p>
      <div className="tabla-marco">
        <table className="tabla">
          <thead><tr><th>Cable</th><th>Desde → hasta</th><th>Tipo</th><th>Hilos</th></tr></thead>
          <tbody>
            {c.cables.map((w) => (
              <tr key={w.id} className={sel === w.id ? "sel" : ""}>
                <td><button className="enlace" onClick={() => setSel(w.id)}>{w.id}</button></td>
                <td>{nombre(c.componentes, w.desde)} → {nombre(c.componentes, w.hasta)}</td>
                <td>{w.tipo}</td>
                <td>{w.conductores.map((k) => <Muestra key={k.codigo} color={k.color} />)} {w.conductores.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SimulacionCierre />

      <p className="nota">Esquema de referencia para revisar e identificar el cableado, no un plano de construcción. Secciones, calibres de
        fusible, rango de la polarización de tensión y bornes salen de la memoria de cálculo y de los manuales (DSE 057-254, guía de aplicación del
        EMCP 4.4), y el plano final lo revisa y firma un ingeniero colegiado. Colores según IEC 60445 e IEC 60204-1; confirme lo que exija el CNE
        y el estándar del tablero.</p>
    </section>
  );
}

const nombre = (cs: Componente[], id: string) => cs.find((x) => x.id === id)?.nombre ?? id;

function Muestra({ color }: { color: Color }) {
  return <span className="muestra-color" style={{ background: COLOR_CSS[color] }} title={color} aria-label={color} role="img" />;
}

/** Rótulo en una o dos líneas, cortado por palabras. */
function Rotulo({ x, y, ancho, texto }: { x: number; y: number; ancho: number; texto: string }) {
  const porLinea = Math.floor(ancho / 5.2);
  const lineas: string[] = [];
  for (const p of texto.split(" ")) {
    const u = lineas[lineas.length - 1];
    if (u !== undefined && (u + " " + p).length <= porLinea) lineas[lineas.length - 1] = u + " " + p;
    else lineas.push(p);
  }
  return <text x={x} y={y} className="rot">{lineas.slice(0, 2).map((l, i, todas) => <tspan key={i} x={x} dy={i ? 11 : 0}>{i < todas.length - 1 ? `${l} ` : l}</tspan>)}</text>;
}

const MARCA = ` (${BORNE_POR_CONFIRMAR})`;

function Extremo({ t }: { t: string }) {
  if (!t.includes(MARCA)) return <>{t}</>;
  return <>{t.replace(MARCA, "")} <span className="chip" title={BORNE_POR_CONFIRMAR}>borne ?</span></>;
}

function Repasar({ ids, alVerTermino }: { ids: string[]; alVerTermino: (id: string) => void }) {
  if (!ids.length) return null;
  return (
    <div className="fila-terminos">
      <span className="nota">Repasar:</span>
      {ids.map((id) => { const t = termino(id); return t && <button key={id} onClick={() => alVerTermino(id)}>{t.termino}</button>; })}
    </div>
  );
}

function DetalleCable({ w, c, alVerTermino }: { w: Cable; c: Componente[]; alVerTermino: (id: string) => void }) {
  return (
    <article className="tarjeta detalle-unifilar" aria-live="polite">
      <header><b>{w.id} · {w.titulo}</b> <span className="chip">{CLASES[w.clase].nombre}</span></header>
      <p className="nota">{nombre(c, w.desde)} → {nombre(c, w.hasta)}. {w.tipo}.</p>
      <div className="tabla-marco">
        <table className="tabla">
          <thead><tr><th>Código</th><th>Señal</th><th>Color</th><th>Desde</th><th>Hasta</th></tr></thead>
          <tbody>
            {w.conductores.map((k) => (
              <tr key={k.codigo}><td><code>{k.codigo}</code></td><td>{k.senal}</td><td><Muestra color={k.color} /> {k.color}</td><td><Extremo t={k.desde} /></td><td><Extremo t={k.hasta} /></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      {w.conductores.some((k) => `${k.desde}${k.hasta}`.includes(BORNE_POR_CONFIRMAR)) && (
        <p className="nota"><span className="chip">borne ?</span> número de borne que se copia del manual del equipo y se confirma en sitio.</p>
      )}
      <ul>{w.notas.map((n) => <li key={n}>{n}</li>)}</ul>
      <Repasar ids={w.terminos} alVerTermino={alVerTermino} />
    </article>
  );
}

function DetalleComponente({ x, alVerTermino }: { x: Componente; alVerTermino: (id: string) => void }) {
  return (
    <article className="tarjeta detalle-unifilar" aria-live="polite">
      <header><b>{x.nombre}</b> <span className="chip">{x.lugar === "grupo" ? "Cabina del grupo" : "Tablero de barra"}</span></header>
      <ul>{x.detalle.map((d) => <li key={d}>{d}</li>)}</ul>
      <Repasar ids={x.terminos} alVerTermino={alVerTermino} />
    </article>
  );
}
