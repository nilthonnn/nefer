import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        marca: { DEFAULT: "#e4002b", oscuro: "#b0001f", claro: "#ffe8ec" },
        yape: "#742284",
        plin: "#00b2a9",
        wsp: "#25d366",
      },
    },
  },
  plugins: [],
};
export default config;
