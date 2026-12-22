"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { solucionPorId } from "@/data/solutions";
import type { Solucion, ZonaId } from "@/types";

interface Linea {
  solucionId: string;
  cantidad: number;
}

interface Carrito {
  lineas: { solucion: Solucion; cantidad: number }[];
  unidades: number;
  zona: ZonaId;
  setZona: (z: ZonaId) => void;
  agregar: (id: string) => void;
  cambiar: (id: string, delta: number) => void;
  vaciar: () => void;
}

const Ctx = createContext<Carrito | null>(null);
const CLAVE = "misti-carrito-v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [zona, setZona] = useState<ZonaId>("aqp-delivery");
  const [cargado, setCargado] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CLAVE);
      if (raw) {
        const data = JSON.parse(raw) as { lineas?: Linea[]; zona?: ZonaId };
        if (Array.isArray(data.lineas)) setLineas(data.lineas.filter((l) => solucionPorId(l.solucionId) && l.cantidad > 0));
        if (data.zona) setZona(data.zona);
      }
    } catch {
      /* sin almacenamiento: el carrito vive solo en esta pestaña */
    }
    setCargado(true);
  }, []);

  useEffect(() => {
    if (!cargado) return;
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ lineas, zona }));
    } catch {
      /* opcional */
    }
  }, [lineas, zona, cargado]);

  const valor = useMemo<Carrito>(() => {
    const resueltas = lineas.flatMap((l) => {
      const s = solucionPorId(l.solucionId);
      return s ? [{ solucion: s, cantidad: l.cantidad }] : [];
    });
    return {
      lineas: resueltas,
      unidades: resueltas.reduce((a, l) => a + l.cantidad, 0),
      zona,
      setZona,
      agregar: (id) =>
        setLineas((ls) => (ls.some((l) => l.solucionId === id) ? ls.map((l) => (l.solucionId === id ? { ...l, cantidad: l.cantidad + 1 } : l)) : [...ls, { solucionId: id, cantidad: 1 }])),
      cambiar: (id, delta) =>
        setLineas((ls) => ls.map((l) => (l.solucionId === id ? { ...l, cantidad: l.cantidad + delta } : l)).filter((l) => l.cantidad > 0)),
      vaciar: () => setLineas([]),
    };
  }, [lineas, zona]);

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useCarrito(): Carrito {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCarrito debe usarse dentro de CartProvider");
  return c;
}
