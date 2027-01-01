"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TIENDA } from "@/data/config";

const CLAVE = "modo-dueno";

/** Oculta el simulador a clientes curiosos. No es seguridad: el PIN viaja en el bundle. */
export default function PinGate({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(CLAVE) === "1") setOk(true);
    } catch {
      /* sin storage: se pide el PIN cada vez */
    }
  }, []);

  if (ok) return <>{children}</>;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 px-4">
      <h1 className="text-2xl font-extrabold">Modo dueño</h1>
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (pin === TIENDA.pinDueno) {
            setOk(true);
            try { sessionStorage.setItem(CLAVE, "1"); } catch { /* opcional */ }
          } else setError(true);
        }}
      >
        <label htmlFor="pin" className="text-sm font-semibold">PIN</label>
        <input id="pin" type="password" inputMode="numeric" value={pin} onChange={(e) => { setPin(e.target.value); setError(false); }} className="min-h-11 rounded-xl border border-neutral-300 px-3 text-base" />
        {error && <p className="text-sm font-semibold text-red-700">PIN incorrecto.</p>}
        <button className="min-h-11 rounded-xl bg-neutral-900 font-bold text-white">Entrar</button>
      </form>
      <Link href="/" className="text-sm underline">Volver a la tienda</Link>
    </main>
  );
}
