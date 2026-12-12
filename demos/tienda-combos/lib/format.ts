/** S/ 1,234.90 — formato determinista (igual en servidor y navegador). */
export function soles(n: number): string {
  const neg = n < 0;
  const [ent, dec] = Math.abs(n).toFixed(2).split(".");
  const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "−" : ""}S/ ${miles}.${dec}`;
}

export function porcentaje(n: number, decimales = 1): string {
  return `${(n * 100).toFixed(decimales)} %`;
}
