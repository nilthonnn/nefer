import type { Metadata } from "next";
import OwnerPanel from "@/components/OwnerPanel";
import PinGate from "@/components/PinGate";

export const metadata: Metadata = { title: "Panel del dueño", robots: { index: false, follow: false } };

export default function PanelPage() {
  return (
    <PinGate>
      <OwnerPanel />
    </PinGate>
  );
}
