import type { Metadata } from "next";
import CheckoutWhatsApp from "@/components/CheckoutWhatsApp";

export const metadata: Metadata = { title: "Tu pedido" };

export default function PedidoPage() {
  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Tu pedido</h1>
      <CheckoutWhatsApp />
    </main>
  );
}
