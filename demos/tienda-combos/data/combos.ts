import type { Combo } from "@/lib/types";

export const COMBOS: Combo[] = [
  {
    id: "c-cocina",
    nombre: "Combo Cocina Ordenada",
    descripcion: "Alacena, granos y snacks en orden en un solo envío.",
    categoria: "cocina",
    items: [
      { productoId: "p01", cantidad: 1 },
      { productoId: "p02", cantidad: 1 },
      { productoId: "p06", cantidad: 1 },
    ],
    descuentoPct: 0.15,
  },
  {
    id: "c-auto",
    nombre: "Kit Auto Pro",
    descripcion: "Celular firme, carga rápida y auto limpio, sin pasar por el car wash.",
    categoria: "auto-celular",
    items: [
      { productoId: "p07", cantidad: 1 },
      { productoId: "p08", cantidad: 1 },
      { productoId: "p09", cantidad: 1 },
    ],
    descuentoPct: 0.15,
  },
  {
    id: "c-mudanza",
    nombre: "Pack Mudanza Ordenada",
    descripcion: "Para el depa nuevo: ropa al vacío, cajones listos y todo colgado sin taladro.",
    categoria: "hogar",
    items: [
      { productoId: "p03", cantidad: 2 },
      { productoId: "p04", cantidad: 1 },
      { productoId: "p10", cantidad: 2 },
    ],
    descuentoPct: 0.2,
  },
];
