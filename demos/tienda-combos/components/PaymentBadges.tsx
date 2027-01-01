export default function PaymentBadges({ compacto = false }: { compacto?: boolean }) {
  const base = compacto ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm";
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Métodos de pago">
      <span className={`${base} rounded-full bg-yape font-semibold text-white`}>Yape</span>
      <span className={`${base} rounded-full bg-plin font-semibold text-white`}>Plin</span>
      <span className={`${base} rounded-full border border-neutral-300 bg-white font-semibold`}>Contraentrega Lima</span>
      {!compacto && <span className={`${base} rounded-full border border-neutral-300 bg-white font-semibold`}>Tarjeta</span>}
    </div>
  );
}
