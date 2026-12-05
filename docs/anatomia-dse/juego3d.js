/* Modo misión: un técnico en tercera persona arma y pone en marcha la planta de 4 grupos.
   Teclado: WASD o flechas para caminar, Shift para correr, E para interactuar, arrastrar para girar la cámara.
   Táctil: palanca virtual, botón E y arrastre en la escena. Juego original sobre la planta de este documento. */
window.Juego3D = function (pl, opts = {}) {
  const T = window.THREE, { scene, camera, host, G, msc, eth, m8660, desk } = pl;
  const L = pl.L;
  const $h = (html) => { const d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; };

  /* ---------- HUD ---------- */
  const hud = $h(`<div class="ghud" hidden>
    <div class="gtop"><div class="gmis"><b>Misión · Poner en marcha la planta</b><ol id="gList"></ol></div>
      <div class="gside"><canvas class="gmap" width="180" height="130" aria-label="Mapa"></canvas>
      <div class="gstat"><span id="gTime">00:00</span> · <span id="gPts">1000</span> pts</div>
      <div class="gbtns"><button data-g="full" title="Pantalla completa">⛶</button><button data-g="exit">Salir</button></div></div></div>
    <div class="gtoast" id="gToast"></div>
    <div class="gprompt" id="gPrompt"></div>
    <div class="gcarry" id="gCarry"></div>
    <div class="gjoy" aria-hidden="true"><i></i></div>
    <button class="gE" aria-label="Interactuar">E</button>
    <div class="gquiz" id="gQuiz" hidden></div>
    <div class="gend" id="gEnd" hidden></div>
  </div>`);
  host.appendChild(hud);
  const q = (s) => hud.querySelector(s), map = q(".gmap"), mctx = map.getContext("2d");

  /* ---------- técnico ---------- */
  const av = new T.Group(); scene.add(av); av.visible = false;
  const skin = new T.MeshStandardMaterial({ color: 0xc68a62, roughness: 0.7 });
  const vest = new T.MeshStandardMaterial({ color: 0xff4d00, roughness: 0.6 });
  const pants = new T.MeshStandardMaterial({ color: 0x2c3e66, roughness: 0.8 });
  const boot = new T.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.8 });
  const refl = new T.MeshStandardMaterial({ color: 0xe8edf2, emissive: 0x9aa4ad, emissiveIntensity: 0.4, roughness: 0.3 });
  const part = (geo, mat, x, y, z, parent = av) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const hip = new T.Group(); hip.position.y = 0.92; av.add(hip);
  const legs = [-0.11, 0.11].map((x) => { const g = new T.Group(); g.position.set(x, 0, 0); hip.add(g); part(new T.BoxGeometry(0.17, 0.82, 0.2), pants, 0, -0.41, 0, g); part(new T.BoxGeometry(0.19, 0.12, 0.3), boot, 0, -0.86, 0.04, g); return g; });
  const torso = part(new T.BoxGeometry(0.46, 0.6, 0.26), vest, 0, 1.24, 0);
  part(new T.BoxGeometry(0.47, 0.05, 0.27), refl, 0, 1.12, 0); part(new T.BoxGeometry(0.47, 0.05, 0.27), refl, 0, 1.3, 0);
  part(new T.BoxGeometry(0.12, 0.1, 0.12), skin, 0, 1.58, 0);
  const head = part(new T.SphereGeometry(0.13, 18, 14), skin, 0, 1.73, 0);
  const hat = part(new T.SphereGeometry(0.155, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.35 }), 0, 1.77, 0);
  part(new T.CylinderGeometry(0.2, 0.2, 0.02, 20), hat.material, 0, 1.77, 0.03);
  const arms = [-0.3, 0.3].map((x) => { const g = new T.Group(); g.position.set(x, 1.5, 0); av.add(g); part(new T.BoxGeometry(0.12, 0.62, 0.14), vest, 0, -0.29, 0, g); part(new T.BoxGeometry(0.1, 0.1, 0.1), skin, 0, -0.64, 0, g); return g; });
  // objeto en las manos
  const hand = new T.Group(); hand.position.set(0, 1.05, 0.34); av.add(hand);
  const carryMesh = {
    dse: part(new T.BoxGeometry(0.34, 0.26, 0.12), new T.MeshStandardMaterial({ color: 0x16181b }), 0, 0, 0, hand),
    msc: part(new T.CylinderGeometry(0.2, 0.2, 0.2, 20), new T.MeshStandardMaterial({ color: 0x3e63dd }), 0, 0, 0, hand),
    j1939: part(new T.CylinderGeometry(0.2, 0.2, 0.2, 20), new T.MeshStandardMaterial({ color: 0xe57610 }), 0, 0, 0, hand),
    eth: part(new T.CylinderGeometry(0.2, 0.2, 0.2, 20), new T.MeshStandardMaterial({ color: 0x30a46c }), 0, 0, 0, hand),
  };
  ["msc", "j1939", "eth"].forEach((k) => (carryMesh[k].rotation.x = Math.PI / 2));
  Object.values(carryMesh).forEach((m) => (m.visible = false));

  /* ---------- objetos del juego: tarima de materiales, punto de bloqueo, marcadores ---------- */
  const PAL = new T.Vector3(-8, 0, 10.2), LOTO = new T.Vector3(-8.6, 0, L.ZB + 0.85), DESK = new T.Vector3(L.XD, 0, L.ZD - 0.9);
  const world = new T.Group(); scene.add(world); world.visible = false;
  const wood = new T.MeshStandardMaterial({ color: 0xb58a57, roughness: 0.85 });
  part(new T.BoxGeometry(2.2, 0.14, 1.2), wood, PAL.x, 0.07, PAL.z, world);
  const stock = { dse: [], msc: null, j1939: null, eth: null };
  for (let i = 0; i < 4; i++) stock.dse.push(part(new T.BoxGeometry(0.42, 0.32, 0.3), new T.MeshStandardMaterial({ color: 0xc9a86a }), PAL.x - 0.8 + (i % 2) * 0.46, 0.3 + Math.floor(i / 2) * 0.33, PAL.z - 0.3, world));
  [["msc", 0x3e63dd, -0.2], ["j1939", 0xe57610, 0.35], ["eth", 0x30a46c, 0.85]].forEach(([k, c, dx]) => { const r = part(new T.CylinderGeometry(0.3, 0.3, 0.28, 24), new T.MeshStandardMaterial({ color: c }), PAL.x + dx, 0.45, PAL.z + 0.15, world); r.rotation.x = Math.PI / 2; stock[k] = r; });
  const lotoBox = part(new T.BoxGeometry(0.5, 0.6, 0.12), new T.MeshStandardMaterial({ color: 0xf2c40f }), LOTO.x, 1.1, L.ZB + 0.66, world);
  const tag = part(new T.BoxGeometry(0.16, 0.22, 0.02), new T.MeshStandardMaterial({ color: 0xd1281f }), LOTO.x + 0.1, 0.95, L.ZB + 0.73, world); tag.visible = false;
  const ringGeo = new T.TorusGeometry(0.55, 0.06, 8, 40), ringMat = new T.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false, transparent: true, opacity: 0.9 });
  const beamMat = new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false });
  const markers = []; for (let i = 0; i < 6; i++) { const g = new T.Group(); const r = new T.Mesh(ringGeo, ringMat); r.rotation.x = Math.PI / 2; r.position.y = 0.06; g.add(r); const b = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 6, 16, 1, true), beamMat); b.position.y = 3; g.add(b); g.visible = false; scene.add(g); markers.push(g); }

  /* ---------- obstáculos (caja x0,x1,z0,z1) ---------- */
  const OB = [];
  L.XS.forEach((x) => { OB.push([x - 2.7, x + 2.7, L.ZG - 1.05, L.ZG + 1.05, 2.9]); OB.push([x - 0.55, x + 0.55, L.ZP - 0.35, L.ZP + 0.35, 2.3]); });
  OB.push([L.BX0, L.BX1, L.ZB - 0.65, L.ZB + 0.65, 2.6], [L.X86 - 0.75, L.X86 + 0.75, L.ZB - 0.65, L.ZB + 0.65, 2.3], [L.X86 - 1.0, L.X86 + 1.0, L.ZT - 0.85, L.ZT + 0.85, 2.4],
    [L.XL - 1.15, L.XL + 1.15, L.ZB - 0.75, L.ZB + 0.75, 1.7], [L.XD - 0.95, L.XD + 0.95, L.ZD - 0.45, L.ZD + 0.45, 1.5], [PAL.x - 1.15, PAL.x + 1.15, PAL.z - 0.65, PAL.z + 0.65, 0.9]);
  const R = 0.32;
  function collide(p) {
    p.x = Math.max(L.FX0 + R, Math.min(L.FX1 - R, p.x)); p.z = Math.max(L.FZ0 + R, Math.min(L.FZ1 - R, p.z));
    for (const [x0, x1, z0, z1] of OB) {
      const cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < R) { if (d > 1e-4) { p.x = cx + (dx / d) * R; p.z = cz + (dz / d) * R; } else { const o = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], m = Math.min(...o); if (m === o[0]) p.x = x0 - R; else if (m === o[1]) p.x = x1 + R; else if (m === o[2]) p.z = z0 - R; else p.z = z1 + R; } }
    }
  }

  /* ---------- estado de la misión ---------- */
  let st;
  const panelSpot = (i) => new T.Vector3(L.XS[i] - 0.15, 0, L.ZP + 0.95);
  const backSpot = (i) => new T.Vector3(L.XS[i] - 0.35, 0, L.ZP - 0.95);
  const ecuSpot = (i) => new T.Vector3(L.XS[i] - 1.2, 0, L.ZG + 1.55);
  const s86 = new T.Vector3(L.X86 + 1.25, 0, L.ZB + 0.2);
  const STEPS = [
    { k: "loto", t: "Aplicar bloqueo y etiquetado en la celda de barra" },
    { k: "dse", t: "Instalar los 4 DSE8610 en sus tableros", n: 4 },
    { k: "j1939", t: "Tender J1939 de cada motor a su DSE", n: 4 },
    { k: "msc", t: "Tender MSC en cadena: G1 → G2 → G3 → G4 → DSE8660", n: 5 },
    { k: "eth", t: "Llevar Ethernet de cada DSE y del DSE8660 al SCADA", n: 6 },
    { k: "unloto", t: "Retirar el bloqueo (todo conectado y revisado)" },
    { k: "start", t: "Arrancar la planta desde el SCADA" },
  ];
  function reset() {
    st = { step: 0, done: { dse: 0, j1939: 0, msc: 0, eth: 0 }, dse: [0, 0, 0, 0], j: [0, 0, 0, 0], mscNext: 0, eth: [0, 0, 0, 0, 0, 0], carry: null, pts: 1000, t0: performance.now(), t: 0, over: false, quiz: false, started: false, stock: 4 };
    G.forEach((g) => { g.fm.visible = false; g.j.visible = false; });
    msc.forEach((m) => (m.visible = false)); eth.forEach((m) => (m.visible = false));
    stock.dse.forEach((b) => (b.visible = true)); ["msc", "j1939", "eth"].forEach((k) => (stock[k].visible = true));
    tag.visible = false; setCarry(null);
    av.position.set(-6, 0, 12.4); yaw = 0; av.rotation.y = Math.PI; camera.position.set(-6, 3.1, 18);
    q("#gEnd").hidden = true; q("#gQuiz").hidden = true; list(); opts.onReset && opts.onReset();
  }
  function setCarry(k) { st.carry = k; Object.entries(carryMesh).forEach(([n, m]) => (m.visible = n === k)); q("#gCarry").textContent = k ? "En las manos: " + { dse: "DSE8610 MKII", msc: "carrete MSC (par 120 Ω)", j1939: "carrete J1939", eth: "carrete Cat 6" }[k] : ""; }
  const cur = () => STEPS[st.step]?.k;
  function list() {
    q("#gList").innerHTML = STEPS.map((s, i) => { const n = s.n ? ` <span>${s.k === "msc" ? st.mscNext : s.k === "eth" ? st.eth.filter(Boolean).length : st.done[s.k]}/${s.n}</span>` : ""; return `<li class="${i < st.step ? "ok" : i === st.step ? "now" : ""}">${s.t}${n}</li>`; }).join("");
    q("#gPts").textContent = st.pts;
  }
  let toastT = 0;
  function toast(msg, kind = "") { const d = q("#gToast"); d.textContent = msg; d.className = "gtoast show " + kind; clearTimeout(toastT); toastT = setTimeout(() => (d.className = "gtoast"), 2600); }
  function err(msg) { st.pts = Math.max(0, st.pts - 50); toast(msg + " (−50)", "bad"); list(); }
  function next() { st.step++; list(); const s = STEPS[st.step]; if (s) toast("Siguiente: " + s.t); }

  /* interacciones: dónde, qué dice y qué hace */
  function actions() {
    const A = [], k = cur();
    if (k === "loto" || k === "unloto") A.push({ p: LOTO, txt: k === "loto" ? "Colocar candado y tarjeta (LOTO)" : "Retirar candado y tarjeta", go() { if (k === "loto") { tag.visible = true; toast("Bloqueo aplicado: barra sin tensión y verificada.", "ok"); next(); } else if (k === "unloto") { tag.visible = false; toast("Bloqueo retirado. Personal fuera de las celdas.", "ok"); next(); } } });
    A.push({ p: PAL, txt: st.carry ? "Dejar lo que lleva en la tarima" : "Tomar material de la tarima", go() {
      if (st.step === 0) return err("Primero el bloqueo y etiquetado");
      if (st.carry) { if (st.carry === "dse") { st.stock++; stock.dse[st.stock - 1].visible = true; } else stock[st.carry].visible = true; setCarry(null); return; }
      const want = k === "dse" ? "dse" : k === "j1939" ? "j1939" : k === "msc" ? "msc" : k === "eth" ? "eth" : null;
      if (!want) return toast("No necesita material ahora.");
      if (want === "dse") { st.stock--; stock.dse[st.stock].visible = false; } else stock[want].visible = false;
      setCarry(want); toast("Tomó: " + q("#gCarry").textContent.replace("En las manos: ", ""));
    } });
    L.XS.forEach((x, i) => {
      A.push({ p: panelSpot(i), txt: `Tablero G${i + 1}`, go() {
        if (st.step === 0) return err("Sin bloqueo no se abre ningún tablero");
        if (st.carry === "dse") { if (st.dse[i]) return toast(`G${i + 1} ya tiene su DSE`); st.dse[i] = 1; G[i].fm.visible = true; st.done.dse++; setCarry(null); toast(`DSE8610 instalado en G${i + 1}. ID MSC = ${i + 1}.`, "ok"); list(); if (st.done.dse === 4) next(); return; }
        if (st.carry === "msc") { if (!st.dse.every(Boolean)) return err("Instale primero los 4 DSE"); if (st.mscNext !== i) return err(`La MSC va en cadena: siga con ${st.mscNext < 4 ? "G" + (st.mscNext + 1) : "el DSE8660"}`); if (i > 0) msc[i - 1].visible = true; st.mscNext++; toast(i === 0 ? "Inicio de la cadena MSC en G1 (resistencia de 120 Ω aquí)." : `MSC G${i} → G${i + 1} conectada.`, "ok"); list(); return; }
        if (st.carry === "eth") { if (st.eth[i]) return toast("Ya conectado"); st.eth[i] = 1; eth[i].visible = true; toast(`Cat 6 de G${i + 1} al switch N1.`, "ok"); list(); checkEth(); return; }
        if (st.carry === "j1939") return toast("El J1939 se conecta en la ECU del motor, detrás del tablero, en el pasillo de los grupos.");
        toast(`Tablero G${i + 1}: ${st.dse[i] ? "DSE instalado" : "falta el DSE8610"}.`);
      } });
      A.push({ p: ecuSpot(i), txt: `ECU del motor G${i + 1}`, go() {
        if (st.carry !== "j1939") return toast("Lleve el carrete J1939 para conectar la ECU.");
        if (!st.dse[i]) return err(`G${i + 1} aún no tiene DSE`);
        if (st.j[i]) return toast("Ya conectado");
        st.j[i] = 1; G[i].j.visible = true; st.done.j1939++; toast(`J1939 de G${i + 1}: 120 Ω en ECU y en DSE.`, "ok"); list();
        if (st.done.j1939 === 4) { setCarry(null); stock.j1939.visible = true; next(); }
      } });
    });
    A.push({ p: s86, txt: "Celda DSE8660 MKII", go() {
      if (st.carry === "msc") { if (st.mscNext !== 4) return err("La MSC llega al DSE8660 al final de la cadena"); msc[3].visible = true; st.mscNext = 5; setCarry(null); stock.msc.visible = true; list(); quiz(); return; }
      if (st.carry === "eth") { if (st.eth[4]) return toast("Ya conectado"); st.eth[4] = 1; eth[4].visible = true; toast("Cat 6 del DSE8660 al switch N1.", "ok"); list(); checkEth(); return; }
      toast("DSE8660 MKII: maneja el 52R hacia la red.");
    } });
    A.push({ p: DESK, txt: k === "start" ? "Arrancar la planta" : "Puesto SCADA", go() {
      if (st.carry === "eth") { if (st.eth[5]) return toast("Ya conectado"); st.eth[5] = 1; eth[5].visible = true; toast("Switch N1 → SCADA conectado.", "ok"); list(); checkEth(); return; }
      if (k === "start") { st.started = true; opts.onStart && opts.onStart(); toast("Orden de arranque enviada a los 4 grupos.", "ok"); next(); st.tEnd = performance.now(); setTimeout(finish, 9000); return; }
      if (st.step < 6) return err("Aún no: complete las tareas y retire el bloqueo");
    } });
    return A;
  }
  function checkEth() { if (st.eth.every(Boolean)) { setCarry(null); stock.eth.visible = true; next(); } }
  function quiz() {
    st.quiz = true; const box = q("#gQuiz"); box.hidden = false;
    const ops = [["Solo en G1 y en el DSE8660, los dos extremos", 1], ["En los cinco controladores", 0], ["En ninguno: el MSC no lleva terminación", 0]].sort(() => Math.random() - 0.5);
    box.innerHTML = `<b>Cadena MSC terminada.</b><p>¿Dónde van las resistencias de 120 Ω?</p>${ops.map(([t, ok]) => `<button data-ok="${ok}">${t}</button>`).join("")}`;
    box.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; box.hidden = true; st.quiz = false;
      if (b.dataset.ok === "1") { st.pts += 100; toast("Correcto: solo en los extremos; con todo apagado se miden ≈ 60 Ω (+100).", "ok"); } else err("No: van solo en los dos extremos de la cadena");
      next(); };
  }
  function finish() {
    if (st.over) return; st.over = true;
    const secs = Math.round(((st.tEnd || performance.now()) - st.t0) / 1000), bonus = Math.max(0, 300 - secs) * 2, total = st.pts + bonus;
    const stars = total >= 1250 ? 3 : total >= 1000 ? 2 : 1;
    let best = 0; try { best = +localStorage.getItem("anat-juego-best") || 0; if (total > best) localStorage.setItem("anat-juego-best", total); } catch (e) {}
    const e = q("#gEnd"); e.hidden = false;
    e.innerHTML = `<div><b>Planta en marcha</b><div class="stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div>
      <p>Tiempo ${fmt(secs)} · puntos ${st.pts} + bono de tiempo ${bonus} = <b>${total}</b>${total > best ? " · ¡nuevo récord!" : ` · récord ${best}`}</p>
      <p class="prog">Mire los 4 grupos sincronizar y repartir la carga. En la consola «Operar» puede provocar fallas.</p>
      <button data-g="again">Jugar de nuevo</button> <button data-g="exit">Salir al visor</button></div>`;
  }
  const fmt = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");

  /* ---------- entrada ---------- */
  const keys = {}; let yaw = 0, joy = { x: 0, y: 0 }, active = false;
  const kd = (e) => { if (!active) return; const k = e.key.toLowerCase(); if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault(); keys[k] = true; if (k === "e" && !e.repeat) interact(); if (k === "escape") exit(); };
  const ku = (e) => { keys[e.key.toLowerCase()] = false; };
  addEventListener("keydown", kd); addEventListener("keyup", ku);
  let drag = null;
  pl.renderer.domElement.addEventListener("pointerdown", (e) => { if (active) drag = e.clientX; });
  addEventListener("pointermove", (e) => { if (active && drag !== null) { yaw -= (e.clientX - drag) * 0.006; drag = e.clientX; } });
  addEventListener("pointerup", () => (drag = null));
  const jb = q(".gjoy"), jk = jb.querySelector("i"); let jid = null;
  jb.addEventListener("pointerdown", (e) => { jid = e.pointerId; jb.setPointerCapture(jid); jmove(e); });
  jb.addEventListener("pointermove", (e) => { if (e.pointerId === jid) jmove(e); });
  jb.addEventListener("pointerup", () => { jid = null; joy = { x: 0, y: 0 }; jk.style.transform = ""; });
  function jmove(e) { const r = jb.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), m = Math.min(1, Math.hypot(x, y)) / (Math.hypot(x, y) || 1); joy = { x: x * m, y: y * m }; jk.style.transform = `translate(${joy.x * 34}px,${joy.y * 34}px)`; }
  q(".gE").addEventListener("click", () => interact());
  hud.addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (!b) return; const g = b.dataset.g;
    if (g === "exit") exit(); if (g === "again") reset(); if (g === "full") { document.fullscreenElement ? document.exitFullscreen() : host.requestFullscreen?.().catch(() => {}); } });

  let near = null;
  function interact() { if (!active || st.quiz || st.over) return; if (near) near.go(); else toast("Acérquese a un punto marcado en amarillo."); }

  /* ---------- bucle ---------- */
  const tmp = new T.Vector3(), camPos = new T.Vector3(), look = new T.Vector3();
  let walk = 0;
  function tick(dt, t) {
    if (!active) return;
    if (!st.over) { st.t = Math.round((performance.now() - st.t0) / 1000); q("#gTime").textContent = fmt(st.t); }
    // movimiento relativo a la cámara
    let f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - joy.y, r = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;
    const mag = Math.min(1, Math.hypot(f, r)), run = keys.shift || mag > 0.95 && joy.y !== 0 && false;
    if (st.quiz || st.over) f = r = 0;
    if (Math.hypot(f, r) > 0.05) {
      const dir = Math.atan2(r, f), ang = yaw + Math.PI - dir, sp = (keys.shift ? 5.2 : 2.8) * Math.min(1, Math.hypot(f, r));
      av.position.x += Math.sin(ang) * sp * dt; av.position.z += Math.cos(ang) * sp * dt; collide(av.position);
      let d = ang - av.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); av.rotation.y += d * Math.min(1, dt * 12);
      walk += dt * sp * 3.2;
    } else walk *= 0.85;
    const sw = Math.sin(walk) * 0.55 * Math.min(1, Math.abs(Math.sin(walk)) + 0.2);
    legs[0].rotation.x = sw; legs[1].rotation.x = -sw; arms[0].rotation.x = st.carry ? -1.1 : -sw * 0.8; arms[1].rotation.x = st.carry ? -1.1 : sw * 0.8;
    av.position.y = Math.abs(Math.sin(walk)) * 0.03;
    // cámara de tercera persona
    // si un equipo tapa al técnico, la cámara sube por encima; si aún tapa, se acerca
    const blocked = (dx, hy, dz) => { for (let u = 0.15; u <= 1.001; u += 0.05) { const x = av.position.x + dx * u, z = av.position.z + dz * u, y = 1.3 + (hy - 1.3) * u;
      if (OB.some(([x0, x1, z0, z1, h]) => x > x0 - 0.25 && x < x1 + 0.25 && z > z0 - 0.25 && z < z1 + 0.25 && y < h + 0.35)) return u; } return 0; };
    let best = null;
    for (const [d, hy] of [[6.6, 3.9], [5.6, 5.4], [4.4, 6.6], [3.2, 7.4]]) { const dx = Math.sin(yaw) * d, dz = Math.cos(yaw) * d; if (!blocked(dx, hy, dz)) { best = [dx, hy, dz]; break; } }
    if (!best) { const dx = Math.sin(yaw) * 6.6, dz = Math.cos(yaw) * 6.6, u = Math.max(0.25, blocked(dx, 3.9, dz) - 0.08); best = [dx * u, Math.max(1.8, 3.9 * u), dz * u]; }
    tmp.set(...best); camPos.copy(av.position).add(tmp);
    camera.position.lerp(camPos, Math.min(1, dt * 6)); look.copy(av.position).setY(1.3); camera.lookAt(look);
    // punto de interacción más cercano y marcadores
    const A = actions(); near = null; let nd = 1.35;
    for (const a of A) { const d = Math.hypot(a.p.x - av.position.x, a.p.z - av.position.z); if (d < nd) { nd = d; near = a; } }
    q("#gPrompt").innerHTML = near ? `<kbd>E</kbd> ${near.txt || ""}` : "";
    q("#gPrompt").hidden = !near;
    const goals = targets(); markers.forEach((m, i) => { m.visible = i < goals.length; if (m.visible) { m.position.set(goals[i].x, 0, goals[i].z); m.children[0].scale.setScalar(1 + 0.12 * Math.sin(t * 5)); } });
    drawMap(goals);
  }
  function targets() {
    const k = cur(); if (!st || st.over) return [];
    if (k === "loto" || k === "unloto") return [LOTO];
    if (k === "start") return [DESK];
    const need = { dse: "dse", j1939: "j1939", msc: "msc", eth: "eth" }[k];
    if (need && st.carry !== need) return [PAL];
    if (k === "dse") return L.XS.map((_, i) => i).filter((i) => !st.dse[i]).map(panelSpot);
    if (k === "j1939") return L.XS.map((_, i) => i).filter((i) => !st.j[i]).map(ecuSpot);
    if (k === "msc") return [st.mscNext < 4 ? panelSpot(st.mscNext) : s86];
    if (k === "eth") return [...L.XS.map((_, i) => i).filter((i) => !st.eth[i]).map(panelSpot), ...(st.eth[4] ? [] : [s86]), ...(st.eth[5] ? [] : [DESK])].slice(0, 6);
    return [];
  }
  function drawMap(goals) {
    const W = map.width, H = map.height, sx = W / (L.FX1 - L.FX0), sz = H / (L.FZ1 - L.FZ0), X = (x) => (x - L.FX0) * sx, Z = (z) => (z - L.FZ0) * sz;
    mctx.fillStyle = "rgba(12,16,28,.78)"; mctx.fillRect(0, 0, W, H);
    mctx.fillStyle = "#7d8696"; for (const [x0, x1, z0, z1] of OB) mctx.fillRect(X(x0), Z(z0), (x1 - x0) * sx, (z1 - z0) * sz);
    mctx.fillStyle = "#ffd23f"; for (const g of goals) { mctx.beginPath(); mctx.arc(X(g.x), Z(g.z), 3.5, 0, 7); mctx.fill(); }
    const px = X(av.position.x), pz = Z(av.position.z), a = av.rotation.y;
    mctx.fillStyle = "#4f8cff"; mctx.beginPath(); mctx.moveTo(px + Math.sin(a) * 7, pz + Math.cos(a) * 7); mctx.lineTo(px + Math.sin(a + 2.5) * 5, pz + Math.cos(a + 2.5) * 5); mctx.lineTo(px + Math.sin(a - 2.5) * 5, pz + Math.cos(a - 2.5) * 5); mctx.fill();
  }

  /* ---------- entrar y salir ---------- */
  let saved = null;
  function enter() {
    if (active) return; active = true; saved = { p: camera.position.clone(), bg: scene.background, fog: scene.fog };
    pl.orbit = false; pl.controls.enabled = false; saved.exp = pl.renderer.toneMappingExposure; pl.renderer.toneMappingExposure = 0.78; av.visible = true; world.visible = true; hud.hidden = false; host.classList.add("gaming");
    scene.background = new T.Color(0xb9d3ee); scene.fog = new T.Fog(0xb9d3ee, 30, 95);
    reset(); toast("Use WASD o la palanca para caminar y E para interactuar. Empiece por el bloqueo.");
    pl.hook = tick;
  }
  function exit() {
    if (!active) return; active = false; pl.hook = null; av.visible = false; world.visible = false; hud.hidden = true; host.classList.remove("gaming");
    markers.forEach((m) => (m.visible = false)); pl.renderer.toneMappingExposure = saved.exp; scene.background = saved.bg; scene.fog = saved.fog;
    G.forEach((g) => { g.fm.visible = true; g.j.visible = true; }); msc.forEach((m) => (m.visible = true)); eth.forEach((m) => (m.visible = true));
    pl.orbit = true; pl.controls.enabled = true; pl.view("planta"); if (document.fullscreenElement) document.exitFullscreen();
    opts.onExit && opts.onExit();
  }
  // auto(): lleva al técnico al siguiente punto e interactúa (demostración y pruebas)
  function auto() { if (!active || st.over) return; if (st.quiz) { q("#gQuiz button[data-ok='1']").click(); return; } const g = targets()[0]; if (!g) return; av.position.set(g.x, 0, g.z); tick(0.016, 0); interact(); }
  return { enter, exit, auto, get active() { return active; }, get started() { return !!(st && st.started); } };
};
