#!/usr/bin/env node
// Arranque de la CLI: una orden con argumentos, o modo interactivo sin ellos.
// La lógica está en src/cli/comandos.ts (compilada a dist-cli con `npm run build:cli`).
import { createInterface } from "node:readline";
import { dividirLinea, ejecutar } from "../dist-cli/comandos.mjs";

const args = process.argv.slice(2);
if (args.length > 0) {
  const s = ejecutar(args);
  const aError = s.codigo === 1 && !args.includes("--json");
  (aError ? process.stderr : process.stdout).write(s.texto + "\n");
  process.exitCode = s.codigo;
} else {
  const rl = createInterface({ input: process.stdin, output: process.stdout, prompt: "sincro> " });
  if (process.stdin.isTTY) console.log("Sincronismo grupo–red. Escriba «ayuda» para ver los comandos o «salir» para terminar.");
  rl.prompt();
  rl.on("line", (linea) => {
    const t = dividirLinea(linea);
    if (t[0] === "salir" || t[0] === "exit") { rl.close(); return; }
    if (t.length) console.log(ejecutar(t).texto);
    rl.prompt();
  });
}
