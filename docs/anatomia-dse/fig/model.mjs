// Modelo de estados del tablero: lo que muestra el DSE, qué LED enciende y qué bus tiene tráfico.
// Los números de pantalla son de un grupo de 910 kW en una barra de 4 grupos (reparto igual).
const KW_TOTAL = 2730, GRUPOS = 4, FP = 0.958;
const kw = Math.round(KW_TOTAL / GRUPOS);           // 683 kW por grupo
const kvar = Math.round(kw * Math.tan(Math.acos(FP))); // ≈ 204 kVAr
export const STATES = [
  { k: "off", n: "Desenergizado", scr: ["", "", ""], g52: 0, bus: 0, lamps: [0, 0, 0], flow: [], leds: {},
    read: "Sin 24 Vcc · 52G abierto" },
  { k: "sync", n: "Sincronizando", scr: ["SYNC Δf +0.08Hz", "ΔV 0.6%  Δφ 12°", "ventana 0.1Hz 3% 10°"], g52: 0, bus: 1, lamps: [0, 0, 0],
    flow: ["j1939", "msc", "med"], leds: { "led-psu": "on", "led-net": "on", "led-run": "on", "led-sync": "amb!", "led-k3": "amb" },
    read: "Δf +0.08 Hz · Δφ 12° · 52G abierto" },
  { k: "par", n: "En paralelo", scr: ["PARALELO 4/4", `${kw}kW ${kvar}kVAr`, "isócrono · MSC"], g52: 1, bus: 2, lamps: [1, 0, 0],
    flow: ["j1939", "msc", "med"], leds: { "led-psu": "on", "led-net": "on", "led-run": "on", "led-52": "on", "led-k3": "amb" },
    read: `${kw} kW · ${kvar} kVAr · 52G cerrado` },
  { k: "tc", n: "Transferencia cerrada", scr: ["RED ‖ BARRA", "rampa −50 kW/s", "8660 cierra 52R"], g52: 1, bus: 2, lamps: [1, 0, 0],
    flow: ["j1939", "msc", "med"], leds: { "led-psu": "on", "led-net": "on", "led-run": "on", "led-52": "on", "led-sync": "amb", "led-k3": "amb" },
    read: "Barra en paralelo con red · bajando carga" },
  { k: "trip", n: "Falla / disparo", scr: ["DISPARO  32", "Potencia inversa", "52G bloqueado"], g52: 2, bus: 1, lamps: [0, 1, 0],
    flow: ["msc", "med"], leds: { "led-psu": "on", "led-net": "on", "led-run": "on", "led-alarm": "red!", "led-k2": "red", "led-k3": "amb" },
    read: "Disparo 32 · 52G abierto y bloqueado" },
  { k: "rem", n: "Remoto SCADA", scr: ["REMOTO ID 10", "Modbus TCP ok", `${kw} kW FP ${FP.toFixed(2)}`], g52: 1, bus: 2, lamps: [1, 0, 1],
    flow: ["eth", "modbus", "msc", "j1939", "med"], leds: { "led-psu": "on", "led-net": "on", "led-run": "on", "led-52": "on", "led-eth": "on!", "led-k3": "amb" },
    read: "SCADA en línea · sondeo 1 s" },
];
export const PARTS = {};
