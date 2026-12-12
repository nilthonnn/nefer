/** S/ 1,234.90 — determinista (igual en servidor y navegador). */
export function soles(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const neg = n < 0;
  const [ent, dec] = Math.abs(n).toFixed(2).split(".");
  return `${neg ? "−" : ""}S/ ${ent.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${dec}`;
}

export const porcentaje = (n: number, d = 1): string => `${(n * 100).toFixed(d)} %`;

export const dolares = (n: number): string => `US$ ${n.toFixed(2)}`;
