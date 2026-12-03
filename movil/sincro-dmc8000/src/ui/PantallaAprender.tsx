import { useEffect, useRef, useState } from "react";
import { NIVELES, buscarTerminos, termino, type Nivel, type Termino } from "../domain/glosario";

const LISTA_NIVELES = Object.keys(NIVELES).map(Number) as Nivel[];

interface Props { foco: { id: string; n: number } | null }

export function PantallaAprender({ foco }: Props) {
  const [texto, setTexto] = useState("");
  const [nivel, setNivel] = useState<Nivel | undefined>(undefined);
  const [abierto, setAbierto] = useState<string | null>(foco?.id ?? null);
  const refs = useRef(new Map<string, HTMLElement>());

  const irA = (id: string) => {
    const t = termino(id);
    if (!t) return;
    setTexto(""); setNivel(undefined); setAbierto(id);
    requestAnimationFrame(() => refs.current.get(id)?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };
  useEffect(() => { if (foco) irA(foco.id); }, [foco]); // eslint-disable-line react-hooks/exhaustive-deps

  const lista = buscarTerminos(texto, nivel);
  const grupos = LISTA_NIVELES.map((n) => ({ n, terminos: lista.filter((t) => t.nivel === n) })).filter((g) => g.terminos.length);

  return (
    <section>
      <p className="nota">Del nivel 1 al 6, cada término trae qué es, por qué importa al sincronizar y un ejemplo con números del caso
        real de la app (grupo CAT a 480 V y la placa y pantallas del EG088). Los ejemplos se calculan con las mismas fórmulas que dan el veredicto.</p>
      <label className="campo"><span>Buscar término o palabra que ve en el controlador</span>
        <input name="buscar-termino" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="slip, droop, 32, barra muerta…" />
      </label>
      <div className="modo" role="radiogroup" aria-label="Nivel">
        <button role="radio" aria-checked={nivel === undefined} className={nivel === undefined ? "activo" : ""} onClick={() => setNivel(undefined)}>Todos</button>
        {LISTA_NIVELES.map((n) => (
          <button key={n} role="radio" aria-checked={nivel === n} className={nivel === n ? "activo" : ""} onClick={() => setNivel(n)}>{n}. {NIVELES[n].titulo}</button>
        ))}
      </div>

      {grupos.length === 0 && <p className="nota">Nada coincide con «{texto}». Pruebe con la palabra en inglés que muestra el controlador.</p>}
      {grupos.map((g) => (
        <div key={g.n}>
          <h2 className="nivel-titulo">Nivel {g.n}: {NIVELES[g.n].titulo}</h2>
          <p className="nota">{NIVELES[g.n].meta}</p>
          {g.terminos.map((t) => (
            <Ficha key={t.id} t={t} abierto={abierto === t.id} alAbrir={(si) => setAbierto(si ? t.id : null)} irA={irA}
              refFicha={(e) => { if (e) refs.current.set(t.id, e); else refs.current.delete(t.id); }} />
          ))}
        </div>
      ))}
    </section>
  );
}

function Ficha({ t, abierto, alAbrir, irA, refFicha }: { t: Termino; abierto: boolean; alAbrir: (si: boolean) => void; irA: (id: string) => void; refFicha: (e: HTMLElement | null) => void }) {
  return (
    <details ref={refFicha} className="ficha" open={abierto} onToggle={(e) => { const si = (e.currentTarget as HTMLDetailsElement).open; if (si !== abierto) alAbrir(si); }}>
      <summary>{t.termino}{t.enPantalla && <small className="en-pantalla">{t.enPantalla}</small>}</summary>
      <p>{t.definicion}</p>
      <h3>Por qué importa</h3>
      <p>{t.porQue}</p>
      <div className="ejemplo"><h3>Ejemplo real</h3><p>{t.ejemplo}</p></div>
      {t.relacionados.length > 0 && (
        <div className="fila-terminos">
          <span className="nota">Siga con:</span>
          {t.relacionados.map((id) => { const r = termino(id); return r && <button key={id} onClick={() => irA(id)}>{r.termino}</button>; })}
        </div>
      )}
    </details>
  );
}
