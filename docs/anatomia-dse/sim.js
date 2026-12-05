/* Motor de simulación del grupo con DSE8610 MKII en barra común.
   Lógica pura (sin DOM): avanzar con step(dt) y leer el estado con view().
   Tiempos COMPRIMIDOS para enseñar (S): en sitio el calentamiento y el enfriamiento duran minutos.
   Referencias del modelo: 4 polos, 1800 rpm = 60 Hz; 480 V; reparto 683 kW / 204 kVAr (FP 0.958);
   ventana de cierre ΔV ≤ 3 %, Δf ≤ 0.1 Hz, Δφ ≤ 10° (IEEE 1547) con adelanto del tiempo de cierre 80 ms (S);
   32 potencia inversa: −8 % de 910 kW durante 2 s (S). */
(function (root) {
  const KW_RATED = 910, KW_SHARE = 683, TANPHI = Math.tan(Math.acos(0.958)), V_NOM = 480, F_NOM = 60;
  const T_CLOSE = 0.08, SLIP = 0.08, RAMP = 60; // s, Hz, kW/s (comprimida)
  const R32 = -0.08 * KW_RATED, T32 = 2;
  const FASES = {
    reposo: "Reposo en AUTO",
    arranque: "Arranque (burro)",
    aceleracion: "Subida de velocidad",
    calentamiento: "Calentamiento",
    sincronizando: "Sincronizando",
    cerrando: "Orden de cierre (K1)",
    rampa: "Toma de carga",
    paralelo: "En paralelo",
    descarga: "Descarga",
    enfriamiento: "Enfriamiento",
    parando: "Parando",
    disparo: "Disparo",
    emergencia: "Paro de emergencia",
  };
  const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

  function Sim() {
    const s = {
      t: 0, fase: "reposo", ft: 0, rpm: 0, f: 0, V: 0, phi: 0, kw: 0, kvar: 0, kwMeas: 0,
      fBus: F_NOM, VBus: V_NOM, g52: 0, k1: 0, k2: 0, k3: 0,
      falla: "none", alarmas: [], estop: false, t32: 0, log: [], pedido: false,
    };
    const log = (txt, nivel = "info") => { s.log.push({ t: s.t, txt, nivel }); if (s.log.length > 80) s.log.shift(); };
    const alarma = (id, txt, nivel) => { if (!s.alarmas.some((a) => a.id === id)) { s.alarmas.push({ id, txt, nivel }); log(txt, nivel); } };
    const ir = (fase, txt) => { s.fase = fase; s.ft = 0; if (txt) log(txt); };
    const toward = (x, target, rate, dt) => x + Math.sign(target - x) * Math.min(Math.abs(target - x), rate * dt);
    const lag = (x, target, tau, dt) => x + (target - x) * (1 - Math.exp(-dt / tau));
    const bloqueada = () => s.alarmas.some((a) => a.nivel === "disparo");

    const s0 = JSON.parse(JSON.stringify(s));
    const api = {
      FASES,
      state: s,
      reset() { Object.assign(s, JSON.parse(JSON.stringify(s0))); },
      arrancar() {
        if (s.estop) return log("Paro de emergencia activo: libérelo y reconozca antes de arrancar.", "aviso");
        if (bloqueada()) return log("Hay un disparo sin reconocer: pulse Reconocer.", "aviso");
        if (s.fase !== "reposo") return;
        s.pedido = true; s.k3 = 1; ir("arranque", "Orden de arranque remoto: K3 cierra la entrada «arranque remoto» del DSE.");
      },
      parar() {
        if (["reposo", "parando", "emergencia"].includes(s.fase)) return;
        s.pedido = false; s.k3 = 0;
        if (s.g52 === 1) ir("descarga", "Orden de parada: el DSE baja carga en rampa antes de abrir el 52G.");
        else ir("enfriamiento", "Orden de parada sin carga: enfriamiento y parada.");
      },
      emergencia() {
        s.estop = true; s.pedido = false; s.k3 = 0;
        if (s.g52 === 1) { s.g52 = 2; s.k2 = 1; }
        alarma("es", "PARO DE EMERGENCIA: corta combustible por hardware y abre el 52G por la bobina de apertura.", "disparo");
        ir("emergencia");
      },
      reconocer() {
        if (s.rpm > 5) return log("Espere a que el motor pare para reconocer el disparo.", "aviso");
        s.estop = false; s.alarmas = s.alarmas.filter((a) => a.id === "msc" && s.falla === "msc"); s.g52 = 0; s.k2 = 0; s.t32 = 0;
        ir("reposo", "Alarmas reconocidas. 52G desbloqueado. Grupo en AUTO.");
      },
      setFalla(f) {
        s.falla = f;
        const txt = { none: "Fallas retiradas.", rot: "Falla inyectada: secuencia de fases invertida en la medición de barra.", ct: "Falla inyectada: TC con S1/S2 invertidos.", msc: "Falla inyectada: enlace MSC cortado." }[f];
        log(txt, f === "none" ? "info" : "aviso");
        if (f !== "msc") s.alarmas = s.alarmas.filter((a) => a.id !== "msc");
        if (f !== "rot") s.alarmas = s.alarmas.filter((a) => a.id !== "rot");
      },
      step(dt) {
        s.t += dt; s.ft += dt;
        s.fBus = F_NOM + (s.falla === "msc" ? -0.12 : 0) + 0.006 * Math.sin(s.t * 0.7);
        if (s.falla === "msc") alarma("msc", "Falla de enlace MSC: el DSE pasa a reparto por caída (droop) y avisa.", "aviso");
        const run = ["aceleracion", "calentamiento", "sincronizando", "cerrando", "rampa", "paralelo", "descarga", "enfriamiento"].includes(s.fase);
        switch (s.fase) {
          case "arranque":
            s.rpm = toward(s.rpm, 190, 300, dt);
            if (s.ft > 1.6) ir("aceleracion", "El motor encendió: el DSE suelta el burro a 600 rpm (S) y deja acelerar por J1939.");
            break;
          case "aceleracion":
            s.rpm = lag(s.rpm, 1800, 1.2, dt);
            if (s.rpm > 1795) { s.rpm = 1800; ir("calentamiento", "1800 rpm y 480 V: grupo disponible. Calentamiento (comprimido; en sitio 1–5 min)."); }
            break;
          case "calentamiento":
            s.rpm = lag(s.rpm, 1800, 0.5, dt);
            if (s.ft > 3) ir("sincronizando", "Barra viva: el DSE empieza a sincronizar (velocidad por J1939, tensión por el AVR).");
            break;
          case "sincronizando": {
            const fTarget = s.fBus + SLIP;
            s.rpm = lag(s.rpm, fTarget * 30, 0.9, dt);
            const df = s.f - s.fBus, dv = Math.abs(s.V - s.VBus) / s.VBus;
            const phiClose = wrap(s.phi + 360 * df * T_CLOSE);
            if (s.falla === "rot") { alarma("rot", "Secuencia de fases de barra ≠ grupo: el DSE BLOQUEA el cierre (no hay ventana posible).", "aviso"); break; }
            if (Math.abs(df) <= 0.1 && dv <= 0.03 && Math.abs(s.phi) <= 10 && Math.abs(phiClose) <= 2 && s.ft > 1.5) {
              s.k1 = 1; ir("cerrando", `En ventana (Δf ${df >= 0 ? "+" : ""}${df.toFixed(2)} Hz, ΔV ${(dv * 100).toFixed(1)} %): orden K1 con Δφ ${s.phi.toFixed(1)}°, ${T_CLOSE * 1000} ms antes de llegar a 0°.`);
            }
            break;
          }
          case "cerrando":
            if (s.ft >= T_CLOSE) { const at = Math.abs(s.phi); s.g52 = 1; s.k1 = 0; s.phi = 0; ir("rampa", `52G cerrado con Δφ ≈ ${at.toFixed(1)}°: sin golpe de corriente. Toma de carga en rampa.`); }
            break;
          case "rampa":
            s.kw = toward(s.kw, s.falla === "msc" ? KW_SHARE * 0.88 : KW_SHARE, RAMP, dt);
            if (Math.abs(s.kw - (s.falla === "msc" ? KW_SHARE * 0.88 : KW_SHARE)) < 1) ir("paralelo", s.falla === "msc" ? "Carga tomada en droop: reparto desigual y frecuencia de barra baja." : "Reparto alcanzado: 683 kW y 204 kVAr, igual que los otros 3 grupos por MSC.");
            break;
          case "paralelo":
            s.kw = lag(s.kw, (s.falla === "msc" ? KW_SHARE * 0.88 : KW_SHARE) + 6 * Math.sin(s.t * 1.3), 0.8, dt);
            break;
          case "descarga":
            s.kw = toward(s.kw, 0.05 * KW_RATED, RAMP, dt);
            if (s.kw <= 0.05 * KW_RATED + 0.5) { s.g52 = 0; s.k2 = 1; ir("enfriamiento", "Carga en 5 %: K2 abre el 52G. Enfriamiento (comprimido; en sitio 3–5 min)."); }
            break;
          case "enfriamiento":
            s.k2 = s.ft < 0.4 && s.k2 ? 1 : 0;
            if (s.ft > 3.5) ir("parando", "Fin del enfriamiento: el DSE corta combustible.");
            break;
          case "parando": case "disparo": case "emergencia":
            if (s.fase === "disparo" && s.ft < 4) { s.rpm = lag(s.rpm, 1800, 0.4, dt); break; } // 32: abre y enfría en vacío
            s.k2 = s.fase === "emergencia" ? 1 : 0;
            s.rpm = toward(s.rpm, 0, s.fase === "emergencia" ? 900 : 520, dt);
            if (s.rpm <= 0) { s.rpm = 0; if (s.fase === "parando") ir("reposo", "Motor parado. Grupo en AUTO, listo para otro arranque."); }
            break;
        }
        if (!run && !["arranque", "parando", "disparo", "emergencia"].includes(s.fase)) s.rpm = toward(s.rpm, 0, 600, dt);
        if (s.g52 !== 1) s.kw = toward(s.kw, 0, 400, dt);
        // eléctrico
        if (s.g52 === 1) { s.f = s.fBus; s.phi = 0; s.rpm = s.f * 30; } else s.f = s.rpm / 30;
        const exc = s.rpm < 1000 || s.fase === "parando" || s.fase === "emergencia" ? 0 : Math.min(1, (s.rpm - 1000) / 700);
        s.V = lag(s.V, s.g52 === 1 ? s.VBus : (s.fase === "sincronizando" ? s.VBus * 0.998 : V_NOM) * exc, 0.35, dt);
        if (s.g52 !== 1 && s.rpm > 0) s.phi = wrap(s.phi + 360 * (s.f - s.fBus) * dt);
        s.kvar = s.kw * TANPHI;
        s.kwMeas = s.falla === "ct" ? -s.kw : s.kw;
        // protección 32
        if (s.g52 === 1 && s.kwMeas < R32) {
          s.t32 += dt;
          if (s.t32 >= T32) {
            s.g52 = 2; s.k2 = 1; s.t32 = 0; s.pedido = false; s.k3 = 0;
            alarma("32", `DISPARO 32: el DSE mide ${s.kwMeas.toFixed(0)} kW (potencia inversa) durante ${T32} s. Causa: TC invertido; el grupo en realidad entrega potencia.`, "disparo");
            ir("disparo");
          }
        } else s.t32 = Math.max(0, s.t32 - dt);
      },
      view() {
        const df = s.rpm > 0 ? s.f - s.fBus : 0, dv = s.V > 1 ? (s.V - s.VBus) / s.VBus : -1;
        const trip = s.alarmas.some((a) => a.nivel === "disparo"), warn = s.alarmas.some((a) => a.nivel === "aviso");
        const fmt = (x, n = 0) => (x >= 0 ? "+" : "") + x.toFixed(n);
        let scr;
        if (s.estop) scr = ["PARO EMERGENCIA", "52G abierto", "liberar y reconocer"];
        else if (trip) scr = ["DISPARO 32", `P ${s.kwMeas.toFixed(0)} kW`, "52G bloqueado"];
        else if (s.fase === "reposo") scr = ["AUTO · listo", `barra ${s.VBus.toFixed(0)}V ${s.fBus.toFixed(2)}Hz`, warn ? "aviso: ver alarmas" : "esperando orden"];
        else if (["arranque", "aceleracion", "calentamiento"].includes(s.fase)) scr = [FASES[s.fase].toUpperCase().slice(0, 15), `${s.rpm.toFixed(0)} rpm ${s.V.toFixed(0)} V`, `${s.f.toFixed(1)} Hz`];
        else if (s.fase === "sincronizando" || s.fase === "cerrando") scr = [`SYNC Δf ${fmt(df, 2)}Hz`, `ΔV ${(Math.abs(dv) * 100).toFixed(1)}%  Δφ ${s.phi.toFixed(0)}°`, s.falla === "rot" ? "ROTACIÓN ≠ bloqueo" : "ventana 0.1Hz 3% 10°"];
        else if (s.g52 === 1) scr = [s.falla === "msc" ? "PARALELO droop" : "PARALELO 4/4", `${s.kwMeas.toFixed(0)}kW ${s.kvar.toFixed(0)}kVAr`, s.falla === "msc" ? "MSC FALLA" : s.fase === "descarga" ? "descargando" : "isócrono · MSC"];
        else scr = [FASES[s.fase].toUpperCase().slice(0, 15), `${s.rpm.toFixed(0)} rpm`, "52G abierto"];
        const running = s.rpm > 300;
        const flow = ["med"]; if (running) flow.push("j1939"); if (s.falla !== "msc") flow.push("msc");
        const leds = { "led-psu": "on", "led-net": "on", "led-eth-idle": "on" };
        if (s.rpm > 1500) leds["led-run"] = "on";
        if (s.fase === "sincronizando") leds["led-sync"] = s.falla === "rot" ? "red" : "amb!";
        if (s.g52 === 1) leds["led-52"] = "on";
        if (trip) leds["led-alarm"] = "red!"; else if (warn) leds["led-alarm"] = "amb!";
        if (s.k1) leds["led-k1"] = "amb"; if (s.k2) leds["led-k2"] = "red"; if (s.k3) leds["led-k3"] = "amb";
        return {
          k: trip ? "trip" : "sim", n: FASES[s.fase], scr, g52: s.g52, bus: s.g52 === 1 ? 2 : 1,
          lamps: [s.g52 === 1 ? 1 : 0, trip || warn ? 1 : 0, 0], flow, leds,
          read: `${FASES[s.fase]} · ${s.rpm.toFixed(0)} rpm · ${s.kwMeas.toFixed(0)} kW · 52G ${["abierto", "cerrado", "bloqueado"][s.g52]}`,
          num: { rpm: s.rpm, f: s.f, V: s.V, kw: s.kwMeas, kvar: s.kvar, df, dv, phi: s.phi, fBus: s.fBus, VBus: s.VBus },
        };
      },
    };
    return api;
  }
  root.SimGrupo = Sim;
  if (typeof module === "object" && module.exports) module.exports = Sim;
})(typeof window !== "undefined" ? window : globalThis);
