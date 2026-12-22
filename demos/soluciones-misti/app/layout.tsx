import type { Metadata, Viewport } from "next";
import Header from "@/components/Header";
import { TIENDA } from "@/data/config";
import { CartProvider } from "@/lib/cart";
import "./globals.css";

export const metadata: Metadata = {
  title: `${TIENDA.nombre} · Soluciones probadas para Arequipa y el Perú`,
  description: "Productos seleccionados y probados, con guía de uso y soporte por WhatsApp. Yape, Plin y contraentrega en Arequipa.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f3a5f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE">
      <body>
        <CartProvider>
          <Header />
          {children}
        </CartProvider>
      </body>
    </html>
  );
}
