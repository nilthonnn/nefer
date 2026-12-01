import { useEffect, useState } from "react";
import { abrirDb, type Db } from "../storage/db";
import { SISTEMAS, esSistema, type Sistema } from "../domain/sistemas";
import { SINTOMAS } from "../domain/diagnostico";
import { CHECKLIST } from "../domain/checklist";
import { CHECKLIST_DEEPSEA, SINTOMAS_DEEPSEA } from "../domain/deepsea";
import { PantallaSincronismo } from "./PantallaSincronismo";
import { PantallaReparto } from "./PantallaReparto";
import { PantallaCentral } from "./PantallaCentral";
import { PantallaRed } from "./PantallaRed";
import { PantallaDiagnostico } from "./PantallaDiagnostico";
import { PantallaHistorial } from "./PantallaHistorial";

const PESTANAS = ["Sincronismo", "Paralelo con red", "Red comercial", "Diagnóstico", "Historial"] as const;
type Pestana = (typeof PESTANAS)[number];
const CLAVE = "sincro-sistema";

function sistemaGuardado(): Sistema {
  try { const v = localStorage.getItem(CLAVE); return esSistema(v) ? v : "dmc8000"; } catch { return "dmc8000"; }
}

const NOTA_DIAG: Record<Sistema, string> = {
  dmc8000: "Causas típicas de sistemas de paralelo con control maestro. Los nombres de parámetros y códigos de falla del DMC 8000 y de los controladores de grupo se confirman en el manual del equipo instalado.",
  deepsea: "Causas típicas con DSE8610 MKII / DSE8660 MKII y ECM CAT por J1939. Los textos de alarma exactos y los parámetros se confirman en el manual del DSE y en DSE Configuration Suite.",
};

export function App() {
  const [sistema, setSistema] = useState<Sistema>(sistemaGuardado);
  const [pestana, setPestana] = useState<Pestana>("Sincronismo");
  const [db, setDb] = useState<Db | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => { abrirDb().then(setDb, (e: Error) => setError(`Sin almacenamiento local: ${e.message}`)); }, []);
  useEffect(() => { try { localStorage.setItem(CLAVE, sistema); } catch { /* sin almacenamiento: no se recuerda */ } }, [sistema]);

  return (
    <>
      <header className="cabecera">
        <h1>Sincronismo grupo–red</h1>
        <div className="sistemas" role="radiogroup" aria-label="Sistema de control">
          {Object.values(SISTEMAS).map((s) => (
            <button key={s.id} role="radio" aria-checked={s.id === sistema} className={s.id === sistema ? "activo" : ""}
              onClick={() => setSistema(s.id)}>{s.nombre}</button>
          ))}
        </div>
        <p>{SISTEMAS[sistema].resumen} Funciona sin conexión.</p>
      </header>
      <nav role="tablist">
        {PESTANAS.map((p) => (
          <button key={p} role="tab" aria-selected={p === pestana} onClick={() => setPestana(p)}>{p}</button>
        ))}
      </nav>
      {error && <p className="error">{error}</p>}
      <main>
        {pestana === "Sincronismo" && (
          <PantallaSincronismo key={sistema} db={db} sistema={sistema}
            checklist={sistema === "deepsea" ? CHECKLIST_DEEPSEA : CHECKLIST} alGuardar={() => setVersion((v) => v + 1)} />
        )}
        {pestana === "Paralelo con red" && (sistema === "deepsea" ? <PantallaCentral /> : <PantallaReparto />)}
        {pestana === "Red comercial" && <PantallaRed sistema={sistema} />}
        {pestana === "Diagnóstico" && (
          <PantallaDiagnostico sintomas={sistema === "deepsea" ? SINTOMAS_DEEPSEA : SINTOMAS} nota={NOTA_DIAG[sistema]} />
        )}
        {pestana === "Historial" && <PantallaHistorial db={db} version={version} sistema={sistema} />}
      </main>
    </>
  );
}
