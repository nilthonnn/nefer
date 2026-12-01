/** Aguja en el ángulo medido y sector de la ventana permitida. */
export function Sincronoscopio({ faseDeg, ventanaDeg }: { faseDeg: number; ventanaDeg: number }) {
  const punto = (deg: number, r: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return `${50 + r * Math.cos(rad)} ${50 + r * Math.sin(rad)}`;
  };
  const dentro = Math.abs(faseDeg) <= ventanaDeg;
  return (
    <svg viewBox="0 0 100 100" className="sincronoscopio" role="img" aria-label={`Ángulo ${faseDeg.toFixed(1)} grados`}>
      <circle cx="50" cy="50" r="44" className="dial" />
      <path d={`M50 50 L${punto(-ventanaDeg, 44)} A44 44 0 0 1 ${punto(ventanaDeg, 44)} Z`} className="sector" />
      <line x1="50" y1="50" x2={punto(faseDeg, 40).split(" ")[0]} y2={punto(faseDeg, 40).split(" ")[1]}
        className={dentro ? "aguja dentro" : "aguja fuera"} />
      <circle cx="50" cy="50" r="3" className="eje" />
      <text x="50" y="12" textAnchor="middle">0°</text>
    </svg>
  );
}
