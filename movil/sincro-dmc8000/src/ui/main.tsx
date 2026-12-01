import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./App";
import "./estilos.css";

registerSW({ immediate: true });
const raiz = document.getElementById("root");
if (!raiz) throw new Error("Falta #root");
createRoot(raiz).render(<StrictMode><App /></StrictMode>);
