"use client";

interface Props {
  id: string;
  etiqueta: string;
  valor: number;
  min: number;
  max: number;
  paso: number;
  mostrar: (v: number) => string;
  onChange: (v: number) => void;
}

export default function Slider({ id, etiqueta, valor, min, max, paso, mostrar, onChange }: Props) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-semibold">{etiqueta}</label>
        <output htmlFor={id} className="num text-sm font-bold">{mostrar(valor)}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={paso} value={valor} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
    </div>
  );
}
