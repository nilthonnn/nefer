import { useEffect, useRef, useState } from "react";
import {
  EQUIPOS, FUENTE_GENCOMM, avisoResolucionFrecuencia, MAPA_PLANTILLA, ROTACION, aMedidas, bloquesDeLectura, completo, direccion, leerMapa, validarMapa,
  type Equipo, type Magnitud, type Registro, type Valor,
} from "../domain/gencomm";
import type { MedidasSincronismo } from "../domain/sincronismo";
import type { Db } from "../storage/db";
import { cargarMapa, guardarMapa } from "../storage/mapa";
import { EnlaceModbus, hayWebSerial, type OpcionesSerie } from "../storage/serial";

interface Props { db: Db | null; alUsar: (m: Partial<MedidasSincronismo>) => void }

export function PantallaModbus({ db, alUsar }: Props) {
  const [mapa, setMapa] = useState<Registro[]>(() => MAPA_PLANTILLA.map((r) => ({ ...r })));
  const usarEquipo = (e: Equipo) => { setMapa(EQUIPOS[e].mapa.map((r) => ({ ...r }))); setValores(new Map()); setEstado(`Mapa de ${EQUIPOS[e].nombre} cargado: guárdelo para que quede en el teléfono`); };
  const equipoActual = (Object.keys(EQUIPOS) as Equipo[]).find((e) =>
    EQUIPOS[e].mapa.length === mapa.length && EQUIPOS[e].mapa.every((r, i) => r.pagina === mapa[i]?.pagina && r.offset === mapa[i]?.offset));
  const [serie, setSerie] = useState<OpcionesSerie>({ baudios: 19200, paridad: "none", bitsParada: 1 });
  const [esclavo, setEsclavo] = useState(1);
  const [enlace, setEnlace] = useState<EnlaceModbus | null>(null);
  const [valores, setValores] = useState<Map<Magnitud, Valor>>(new Map());
  const [continua, setContinua] = useState(false);
  const [estado, setEstado] = useState("");
  const [hora, setHora] = useState("");
  const ocupado = useRef(false);

  useEffect(() => { if (db) void cargarMapa(db).then(setMapa); }, [db]);
  useEffect(() => () => { void enlace?.cerrar(); }, [enlace]);

  async function conectar() {
    try { setEnlace(await EnlaceModbus.abrir(serie)); setEstado("Puerto abierto"); }
    catch (e) { setEstado((e as Error).message); }
  }
  async function desconectar() {
    setContinua(false); await enlace?.cerrar(); setEnlace(null); setEstado("Puerto cerrado");
  }

  async function leer() {
    if (!enlace || ocupado.current) return;
    ocupado.current = true;
    try {
      const regs = new Map<number, number>();
      const bloques = bloquesDeLectura(mapa);
      if (bloques.length === 0) throw new Error("El mapa no tiene direcciones cargadas");
      for (const b of bloques) {
        const datos = await enlace.leer(esclavo, b.inicio, b.cantidad);
        datos.forEach((v, i) => regs.set(b.inicio + i, v));
      }
      setValores(leerMapa(mapa, regs));
      setHora(new Date().toLocaleTimeString("es-PE"));
      setEstado("Lectura correcta");
    } catch (e) { setEstado((e as Error).message); setContinua(false); }
    finally { ocupado.current = false; }
  }

  // La última versión de leer() (con el mapa y el esclavo actuales) para el temporizador.
  const leerActual = useRef(leer);
  leerActual.current = leer;
  useEffect(() => {
    if (!continua) return;
    const t = setInterval(() => void leerActual.current(), 1000);
    return () => clearInterval(t);
  }, [continua]);

  const cambiarFila = (i: number, cambio: Partial<Registro>) =>
    setMapa((m) => m.map((r, j) => (j === i ? { ...r, ...cambio } : r)));

  async function guardar() {
    if (!db) return;
    try { await guardarMapa(db, mapa); setEstado("Mapa guardado en el teléfono"); }
    catch (e) { setEstado((e as Error).message); }
  }
  function exportar() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(mapa, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "mapa-gencomm.json"; a.click();
    URL.revokeObjectURL(url);
  }
  async function importar(archivo: File | undefined) {
    if (!archivo) return;
    try { setMapa(validarMapa(JSON.parse(await archivo.text()))); setEstado("Mapa importado: revíselo y guárdelo"); }
    catch (e) { setEstado(`No se pudo importar: ${(e as Error).message}`); }
  }

  const medidas = aMedidas(valores);
  const hayParaSincro = Object.keys(medidas).length > 0;
  const avisoFrecuencia = avisoResolucionFrecuencia(mapa);
  const noVerificados = mapa.filter((r) => completo(r) && !r.verificado).length;

  return (
    <section>
      <p className="nota">Lectura Modbus RTU de un DSE por RS485 (adaptador USB). <b>Solo lee</b> (función 03):
        no envía órdenes ni cambia ajustes del controlador.</p>
      {!hayWebSerial() && (
        <p className="error">Este navegador no tiene Web Serial. Use Chrome o Edge en una computadora con el adaptador USB–RS485.
          Modbus TCP no se puede abrir desde un navegador: necesita una pasarela.</p>
      )}
      <div className="sistemas" role="radiogroup" aria-label="Equipo que se lee">
        {(Object.keys(EQUIPOS) as Equipo[]).map((e) => (
          <button key={e} role="radio" aria-checked={equipoActual === e} className={equipoActual === e ? "activo" : ""}
            disabled={!!enlace} onClick={() => usarEquipo(e)}>{EQUIPOS[e].nombre}</button>
        ))}
      </div>
      <p className="nota">{equipoActual ? `${EQUIPOS[equipoActual].lados}. ` : "Mapa personalizado. "}Registros de {FUENTE_GENCOMM}.</p>
      {noVerificados > 0 && (
        <p className="aviso">⚠ {noVerificados} registro(s) del mapa sin verificar contra el documento GenComm de su DSE.
          Confirme página, offset y escala antes de usar las lecturas.</p>
      )}

      <div className="rejilla">
        <label className="campo"><span>Esclavo (ID Modbus)</span>
          <input name="esclavo" type="number" min={1} max={247} value={esclavo} onChange={(e) => setEsclavo(Number(e.target.value))} disabled={!!enlace} /></label>
        <label className="campo"><span>Baudios</span>
          <select name="baudios" value={serie.baudios} onChange={(e) => setSerie({ ...serie, baudios: Number(e.target.value) })} disabled={!!enlace}>
            {[9600, 19200, 38400, 57600, 115200].map((b) => <option key={b}>{b}</option>)}
          </select></label>
        <label className="campo"><span>Paridad</span>
          <select name="paridad" value={serie.paridad} onChange={(e) => setSerie({ ...serie, paridad: e.target.value as OpcionesSerie["paridad"] })} disabled={!!enlace}>
            <option value="none">Ninguna</option><option value="even">Par</option><option value="odd">Impar</option>
          </select></label>
        <label className="campo"><span>Bits de parada</span>
          <select name="bits-parada" value={serie.bitsParada} onChange={(e) => setSerie({ ...serie, bitsParada: Number(e.target.value) as 1 | 2 })} disabled={!!enlace}>
            <option value={1}>1</option><option value={2}>2</option>
          </select></label>
      </div>
      <p className="nota">Use el ID y la velocidad configurados en el puerto RS485 del DSE (DSE Configuration Suite). Según GenComm
        la familia 86xx MKII usa 8 bits, sin paridad y 1 bit de parada.</p>

      <div className="fila">
        {enlace
          ? <button onClick={() => void desconectar()}>Desconectar</button>
          : <button className="primario" disabled={!hayWebSerial()} onClick={() => void conectar()}>Conectar</button>}
        <button disabled={!enlace} onClick={() => void leer()}>Leer</button>
        <label className="campo check"><input name="continua" type="checkbox" checked={continua} disabled={!enlace} onChange={(e) => setContinua(e.target.checked)} /><span>Lectura continua (1 s)</span></label>
      </div>
      {estado && <p className="nota" role="status">{estado}{hora && ` · ${hora}`}</p>}

      <dl className="cifras">
        {mapa.map((r) => {
          const v = valores.get(r.magnitud);
          return (
            <div key={r.magnitud}>
              <dt>{r.nombre}{!r.verificado && completo(r) && <span className="aviso"> (S)</span>}</dt>
              <dd>{v?.ok ? (r.magnitud === "rotGen" || r.magnitud === "rotRed" ? ROTACION[v.valor] ?? `código ${v.valor}` : `${v.valor.toLocaleString("es-PE", { maximumFractionDigits: 3 })} ${r.unidad}`) : <small className="nota">{v ? v.motivo : completo(r) ? "—" : "sin dirección"}</small>}</dd>
            </div>
          );
        })}
      </dl>
      {avisoFrecuencia && <p className="aviso">{avisoFrecuencia}</p>}
      <button className="primario" disabled={!hayParaSincro} onClick={() => alUsar(medidas)}>Usar f, V y rotación en Sincronismo</button>

      <details>
        <summary>Mapa de registros GenComm ({mapa.filter(completo).length}/{mapa.length} con dirección)</summary>
        <p className="nota">Dirección = página × 256 + offset, desde 0. Valores de 32 bits: palabra alta en la dirección más baja y
          leídos en un solo mensaje. Los 8 valores más altos de cada tipo son centinelas («sin dato»), no lecturas. Todo según {FUENTE_GENCOMM}.</p>
        {mapa.map((r, i) => (
          <div key={r.magnitud} className="fila-mapa">
            <b>{r.nombre}</b>
            <small className="nota">{r.fuente}{completo(r) && ` · dirección ${direccion(r.pagina, r.offset)}`}</small>
            <div className="controles-mapa">
              <label>Pág.<input name={`pagina-${i}`} type="number" min={0} max={255} value={r.pagina ?? ""} onChange={(e) => cambiarFila(i, { pagina: e.target.value === "" ? null : Number(e.target.value) })} /></label>
              <label>Offset<input name={`offset-${i}`} type="number" min={0} max={255} value={r.offset ?? ""} onChange={(e) => cambiarFila(i, { offset: e.target.value === "" ? null : Number(e.target.value) })} /></label>
              <label>Escala<input name={`escala-${i}`} type="number" step="any" value={r.escala} onChange={(e) => cambiarFila(i, { escala: Number(e.target.value) })} /></label>
              <label>Bits<select name={`bits-${i}`} value={r.palabras} onChange={(e) => cambiarFila(i, { palabras: Number(e.target.value) as 1 | 2 })}><option value={1}>16</option><option value={2}>32</option></select></label>
              <label><input name={`signo-${i}`} type="checkbox" checked={r.conSigno} onChange={(e) => cambiarFila(i, { conSigno: e.target.checked })} />Con signo</label>
              <label><input name={`verificado-${i}`} type="checkbox" checked={r.verificado} onChange={(e) => cambiarFila(i, { verificado: e.target.checked, fuente: e.target.checked ? "Verificado con GenComm del equipo" : r.fuente })} />Verificado</label>
            </div>
          </div>
        ))}
        <div className="fila">
          <button className="primario" disabled={!db} onClick={() => void guardar()}>Guardar mapa</button>
          <button onClick={exportar}>Exportar</button>
          <label className="boton-archivo">Importar<input name="importar-mapa" type="file" accept="application/json" onChange={(e) => void importar(e.target.files?.[0])} /></label>

        </div>
      </details>
    </section>
  );
}
