import { useEffect, useState } from "react";
import { abrirDb, type Db } from "../storage/db";
import { PantallaSincronismo } from "./PantallaSincronismo";
import { PantallaReparto } from "./PantallaReparto";
import { PantallaDiagnostico } from "./PantallaDiagnostico";
import { PantallaHistorial } from "./PantallaHistorial";

const PESTANAS = ["Sincronismo", "Paralelo con red", "Diagnóstico", "Historial"] as const;
type Pestana = (typeof PESTANAS)[number];

export function App() {
  const [pestana, setPestana] = useState<Pestana>("Sincronismo");
  const [db, setDb] = useState<Db | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => { abrirDb().then(setDb, (e: Error) => setError(`Sin almacenamiento local: ${e.message}`)); }, []);

  return (
    <>
      <header className="cabecera">
        <h1>Sincronismo grupo–red</h1>
        <p>DMC 8000 · funciona sin conexión</p>
      </header>
      <nav role="tablist">
        {PESTANAS.map((p) => (
          <button key={p} role="tab" aria-selected={p === pestana} onClick={() => setPestana(p)}>{p}</button>
        ))}
      </nav>
      {error && <p className="error">{error}</p>}
      <main>
        {pestana === "Sincronismo" && <PantallaSincronismo db={db} alGuardar={() => setVersion((v) => v + 1)} />}
        {pestana === "Paralelo con red" && <PantallaReparto />}
        {pestana === "Diagnóstico" && <PantallaDiagnostico />}
        {pestana === "Historial" && <PantallaHistorial db={db} version={version} />}
      </main>
    </>
  );
}
