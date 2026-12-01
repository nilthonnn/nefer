import { SINTOMAS } from "../domain/diagnostico";

export function PantallaDiagnostico() {
  return (
    <section>
      <p className="nota">Causas típicas de sistemas de paralelo con control maestro. Los nombres de parámetros y
        códigos de falla del DMC 8000 y de los controladores de grupo se confirman en el manual del equipo instalado.</p>
      {SINTOMAS.map((s) => (
        <details key={s.id}>
          <summary>{s.titulo}</summary>
          <h4>Causas probables</h4>
          <ul>{s.causas.map((c) => <li key={c}>{c}</li>)}</ul>
          <h4>Qué verificar</h4>
          <ol>{s.verificar.map((v) => <li key={v}>{v}</li>)}</ol>
        </details>
      ))}
    </section>
  );
}
