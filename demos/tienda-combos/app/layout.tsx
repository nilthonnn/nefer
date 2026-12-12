import type { Metadata, Viewport } from "next";
import "./globals.css";
import { TIENDA } from "@/data/config";

export const metadata: Metadata = {
  title: `${TIENDA.nombre} · Combos para tu casa y tu auto`,
  description: "Packs con envío a todo el Perú. Paga con Yape, Plin o contraentrega en Lima.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#e4002b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE">
      <body>{children}</body>
    </html>
  );
}
