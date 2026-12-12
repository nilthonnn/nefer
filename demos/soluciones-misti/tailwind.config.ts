import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        sillar: { DEFAULT: "#f6f3ee", borde: "#e6dfd3" },
        misti: { DEFAULT: "#1f3a5f", oscuro: "#132640", claro: "#e7eef7" },
        sol: { DEFAULT: "#f59e0b", claro: "#fef3c7" },
        yape: "#742284",
        plin: "#00b2a9",
        wsp: "#25d366",
      },
    },
  },
  plugins: [],
};
export default config;
