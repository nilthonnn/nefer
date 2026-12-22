import type { Metadata } from "next";
import PinGate from "@/components/PinGate";
import Simulator from "@/components/Simulator";

export const metadata: Metadata = { title: "Simulador de rentabilidad", robots: { index: false, follow: false } };

export default function SimuladorPage() {
  return (
    <PinGate>
      <Simulator />
    </PinGate>
  );
}
