import type { Sintoma } from "../domain/diagnostico";

export function PantallaDiagnostico({ sintomas, nota }: { sintomas: readonly Sintoma[]; nota: string }) {
  return (
    <section>
      <p className="nota">{nota}</p>
      {sintomas.map((s) => (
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
