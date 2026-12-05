/* Modo misión: un técnico en tercera persona arma, prueba, repara y opera la planta de 4 grupos.
   4 niveles: 1 Montaje (día) · 2 Pruebas previas (mañana) · 3 Cacería de fallas (atardecer) · 4 Apagón nocturno (noche).
   Teclado: WASD o flechas, Shift corre, E interactúa, arrastrar gira la cámara, rueda acerca. Táctil: palanca y botón E.
   Juego original sobre la planta de este documento; valores de prueba y tiempos son supuestos (S) didácticos. */
window.Juego3D = function (pl, opts = {}) {
  const T = window.THREE, { scene, camera, host, G, msc, eth, tr } = pl;
  const L = pl.L;
  const $h = (html) => { const d = document.createElement("div"); d.innerHTML = html.trim(); return d.firstChild; };

  /* ---------- HUD ---------- */
  const hud = $h(`<div class="ghud" hidden>
    <div class="gvig"></div>
    <div class="gtop"><div class="gmis"><b id="gTitle">Misión</b><ol id="gList"></ol></div>
      <div class="gside"><canvas class="gmap" width="180" height="130" aria-label="Mapa"></canvas>
      <div class="gstat"><span id="gTime">00:00</span> · <span id="gPts">1000</span> pts</div>
      <div class="gbtns"><button data-g="menu" title="Niveles">☰</button><button data-g="full" title="Pantalla completa">⛶</button><button data-g="exit">Salir</button></div></div></div>
    <div class="gtimer" id="gTimer" hidden></div>
    <div class="gtoast" id="gToast"></div>
    <div class="gprompt" id="gPrompt"></div>
    <div class="gcarry" id="gCarry"></div>
    <div class="gjoy" aria-hidden="true"><i></i></div>
    <button class="gE" aria-label="Interactuar">E</button>
    <div class="gquiz" id="gQuiz" hidden></div>
    <div class="gend" id="gEnd" hidden></div>
    <div class="gsel" id="gSel" hidden></div>
  </div>`);
  host.appendChild(hud);
  const q = (s) => hud.querySelector(s), map = q(".gmap"), mctx = map.getContext("2d");

  /* ---------- técnico: casco, camisa, chaleco con cintas, guantes, cinturón y botas; rodillas y codos articulados ---------- */
  const av = new T.Group(); scene.add(av); av.visible = false;
  const Mt = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.65, ...o });
  const skin = Mt(0xc68a62, { roughness: 0.6 }), vest = Mt(0xff5a0a, { roughness: 0.55 }), shirt = Mt(0x24324f), pants = Mt(0x2e3d5c, { roughness: 0.85 }),
    boot = Mt(0x3a2a1c, { roughness: 0.8 }), glove = Mt(0xe2b93b), belt = Mt(0x17181a, { roughness: 0.5 }), hatM = Mt(0xf6f7f8, { roughness: 0.3 }),
    refl = Mt(0xe8edf2, { emissive: 0xb8c2cc, emissiveIntensity: 0.45, roughness: 0.25 }), dark = Mt(0x111111, { roughness: 0.3 });
  const part = (geo, mat, x, y, z, parent = av) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const cap = (r, l) => new T.CapsuleGeometry(r, l, 4, 10);
  const hip = new T.Group(); hip.position.y = 0.95; av.add(hip);
  const legs = [-0.11, 0.11].map((x) => { const g = new T.Group(); g.position.set(x, 0, 0); hip.add(g);
    part(cap(0.085, 0.3), pants, 0, -0.22, 0, g); const kn = new T.Group(); kn.position.y = -0.45; g.add(kn);
    part(cap(0.075, 0.28), pants, 0, -0.2, 0, kn); part(new T.BoxGeometry(0.16, 0.11, 0.29), boot, 0, -0.43, 0.04, kn); g.userData.kn = kn; return g; });
  const torso = part(cap(0.19, 0.34), shirt, 0, 1.3, 0); torso.scale.set(1, 1, 0.68);
  const v1 = part(new T.CylinderGeometry(0.215, 0.205, 0.5, 18), vest, 0, 1.27, 0); v1.scale.set(1, 1, 0.7);
  for (const y of [1.13, 1.3]) { const s = part(new T.CylinderGeometry(0.219, 0.217, 0.045, 18), refl, 0, y, 0); s.scale.set(1, 1, 0.71); }
  for (const x of [-0.09, 0.09]) part(new T.BoxGeometry(0.045, 0.5, 0.02), refl, x, 1.27, 0.15);
  const bl = part(new T.CylinderGeometry(0.2, 0.2, 0.07, 18), belt, 0, 1.0, 0); bl.scale.set(1, 1, 0.72);
  part(new T.BoxGeometry(0.12, 0.13, 0.08), Mt(0x5a4630), 0.2, 0.96, 0.02); part(new T.BoxGeometry(0.06, 0.06, 0.02), Mt(0xb0b4b8, { metalness: 0.7 }), 0, 1.0, 0.145);
  part(new T.CylinderGeometry(0.06, 0.07, 0.1, 12), skin, 0, 1.6, 0);
  const head = part(new T.SphereGeometry(0.13, 20, 16), skin, 0, 1.74, 0); head.scale.set(1, 1.1, 1);
  for (const x of [-0.045, 0.045]) part(new T.SphereGeometry(0.016, 8, 6), dark, x, 1.76, 0.118);
  part(new T.BoxGeometry(0.05, 0.012, 0.01), Mt(0x8a4a3a), 0, 1.7, 0.125);
  part(new T.SphereGeometry(0.152, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), hatM, 0, 1.79, 0);
  part(new T.CylinderGeometry(0.19, 0.19, 0.018, 24), hatM, 0, 1.79, 0.035); part(new T.BoxGeometry(0.035, 0.05, 0.3), hatM, 0, 1.92, 0);
  const arms = [-0.27, 0.27].map((x) => { const g = new T.Group(); g.position.set(x, 1.5, 0); av.add(g);
    part(new T.SphereGeometry(0.075, 12, 8), vest, 0, 0, 0, g); part(cap(0.06, 0.22), shirt, 0, -0.17, 0, g);
    const el = new T.Group(); el.position.y = -0.33; g.add(el); part(cap(0.055, 0.2), shirt, 0, -0.14, 0, el); part(new T.SphereGeometry(0.066, 10, 8), glove, 0, -0.3, 0, el); g.userData.el = el; return g; });
  // sombra de contacto (se lee bien también de noche)
  const blob = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"), g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    const m = new T.Mesh(new T.PlaneGeometry(0.95, 0.95), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.025; scene.add(m); m.visible = false; return m; })();
  // linterna de casco (noche)
  const torch = new T.SpotLight(0xfff1d0, 0, 24, 0.55, 0.5, 1.2); torch.position.set(0, 1.7, 0.2); torch.target.position.set(0, 0, 6); av.add(torch, torch.target);
  // objetos en las manos
  const hand = new T.Group(); hand.position.set(0, 1.02, 0.36); av.add(hand);
  const reel = (c) => { const m = part(new T.CylinderGeometry(0.2, 0.2, 0.2, 20), Mt(c), 0, 0, 0, hand); m.rotation.x = Math.PI / 2; return m; };
  const carryMesh = {
    dse: part(new T.BoxGeometry(0.34, 0.26, 0.12), Mt(0x16181b), 0, 0, 0, hand),
    msc: reel(0x3e63dd), j1939: reel(0xe57610), eth: reel(0x30a46c), pow: reel(0x1a1b1d), ctl: reel(0x9aa0a8),
    meg: part(new T.BoxGeometry(0.3, 0.2, 0.22), Mt(0xf2c40f), 0, 0, 0, hand),
    rot: part(new T.BoxGeometry(0.18, 0.1, 0.26), Mt(0xe86a10), 0, 0, 0, hand),
    mm: part(new T.BoxGeometry(0.12, 0.05, 0.22), Mt(0xf0c020), 0, 0.03, 0, hand),
    fuel: part(new T.BoxGeometry(0.3, 0.38, 0.16), Mt(0xc8261c, { roughness: 0.4 }), 0, -0.05, 0, hand),
  };
  Object.values(carryMesh).forEach((m) => (m.visible = false));
  const NAME = { dse: "DSE8610 MKII", msc: "carrete MSC (par 120 Ω)", j1939: "carrete J1939", eth: "carrete Cat 6", meg: "megóhmetro 500 V", rot: "secuencímetro de fases", mm: "multímetro", fuel: "bidón de combustible 20 L", pow: "carrete de fuerza (cable unipolar, 4 por fase)", ctl: "manguera de control multipar apantallada" };

  /* ---------- utilería: tarima, carro de herramientas, cilindros de combustible, bloqueo, baliza de red, marcadores ---------- */
  const PAL = new T.Vector3(-8, 0, 10.2), CART = new T.Vector3(1.2, 0, 10.4), DRUM = new T.Vector3(5.6, 0, 10.6), LOTO = new T.Vector3(-8.6, 0, L.ZB + 0.85), DESK = new T.Vector3(L.XD, 0, L.ZD - 0.9);
  const world = new T.Group(); scene.add(world); world.visible = false;
  const wood = Mt(0xb58a57, { roughness: 0.85 });
  for (const dz of [-0.45, 0, 0.45]) part(new T.BoxGeometry(2.2, 0.05, 0.25), wood, PAL.x, 0.12, PAL.z + dz, world);
  for (const dx of [-0.9, 0, 0.9]) part(new T.BoxGeometry(0.12, 0.1, 1.2), wood, PAL.x + dx, 0.05, PAL.z, world);
  const stock = { dse: [] };
  for (let i = 0; i < 4; i++) stock.dse.push(part(new T.BoxGeometry(0.42, 0.32, 0.3), Mt(0xc9a86a, { roughness: 0.9 }), PAL.x - 0.8 + (i % 2) * 0.46, 0.31 + Math.floor(i / 2) * 0.33, PAL.z - 0.3, world));
  [["msc", 0x3e63dd, -0.2], ["j1939", 0xe57610, 0.35], ["eth", 0x30a46c, 0.85]].forEach(([k, c, dx]) => { const r = part(new T.CylinderGeometry(0.3, 0.3, 0.28, 24), Mt(c), PAL.x + dx, 0.45, PAL.z + 0.15, world); r.rotation.x = Math.PI / 2; part(new T.CylinderGeometry(0.1, 0.1, 0.3, 12), Mt(0xd8c7a0), 0, 0, 0, r); stock[k] = r; });
  // tarima de cables del armado (nivel 5): carrete de fuerza y manguera de control
  const PAL2 = new T.Vector3(-1.4, 0, 10.0);
  for (const dz of [-0.3, 0.3]) part(new T.BoxGeometry(1.3, 0.05, 0.25), wood, PAL2.x, 0.1, PAL2.z + dz, world);
  [["pow", 0x1a1b1d, -0.32, 0.42], ["ctl", 0x9aa0a8, 0.35, 0.32]].forEach(([k, c, dx, r0]) => { const r = part(new T.CylinderGeometry(r0, r0, 0.3, 24), Mt(c, { roughness: 0.7 }), PAL2.x + dx, 0.13 + r0, PAL2.z, world); r.rotation.x = Math.PI / 2; part(new T.CylinderGeometry(r0 + 0.04, r0 + 0.04, 0.04, 24), wood, 0, 0.16, 0, r); part(new T.CylinderGeometry(r0 + 0.04, r0 + 0.04, 0.04, 24), wood, 0, -0.16, 0, r); stock[k] = r; });
  const steel = Mt(0x8f969e, { metalness: 0.6, roughness: 0.35 });
  part(new T.BoxGeometry(1.4, 0.06, 0.7), Mt(0x3f6fb0, { metalness: 0.3 }), CART.x, 0.86, CART.z, world); part(new T.BoxGeometry(1.4, 0.04, 0.7), steel, CART.x, 0.35, CART.z, world);
  for (const [dx, dz] of [[-0.65, -0.3], [0.65, -0.3], [-0.65, 0.3], [0.65, 0.3]]) { part(new T.CylinderGeometry(0.025, 0.025, 0.8, 8), steel, CART.x + dx, 0.48, CART.z + dz, world); part(new T.CylinderGeometry(0.06, 0.06, 0.04, 12), dark, CART.x + dx, 0.06, CART.z + dz, world).rotation.z = Math.PI / 2; }
  stock.meg = part(new T.BoxGeometry(0.3, 0.2, 0.22), Mt(0xf2c40f), CART.x - 0.42, 0.99, CART.z, world);
  stock.rot = part(new T.BoxGeometry(0.18, 0.1, 0.26), Mt(0xe86a10), CART.x + 0.05, 0.94, CART.z, world);
  stock.mm = part(new T.BoxGeometry(0.12, 0.05, 0.22), Mt(0xf0c020), CART.x + 0.45, 0.92, CART.z, world);
  for (const [dx, dz] of [[-0.35, 0], [0.35, 0.05], [0, 0.6]]) { const d = part(new T.CylinderGeometry(0.29, 0.29, 0.88, 20), Mt(0xb3261e, { roughness: 0.45, metalness: 0.2 }), DRUM.x + dx, 0.44, DRUM.z + dz - 0.2, world); for (const y of [-0.2, 0.2]) part(new T.TorusGeometry(0.29, 0.015, 6, 20), steel, 0, y, 0, d).rotation.x = Math.PI / 2; }
  stock.fuel = part(new T.BoxGeometry(0.3, 0.38, 0.16), Mt(0xc8261c, { roughness: 0.4 }), DRUM.x + 0.9, 0.19, DRUM.z - 0.1, world);
  const lotoBox = part(new T.BoxGeometry(0.5, 0.6, 0.12), Mt(0xf2c40f), LOTO.x, 1.1, L.ZB + 0.66, world);
  const tag = part(new T.BoxGeometry(0.16, 0.22, 0.02), Mt(0xd1281f), LOTO.x + 0.1, 0.95, L.ZB + 0.73, world); tag.visible = false;
  const gridLamp = part(new T.SphereGeometry(0.16, 16, 12), new T.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff3b30, emissiveIntensity: 1, toneMapped: false }), L.X86, 2.75, L.ZT, world); gridLamp.visible = false;
  const gridLight = new T.PointLight(0xff3b30, 0, 9, 1.6); gridLight.position.set(L.X86, 2.9, L.ZT); world.add(gridLight);
  const ringGeo = new T.TorusGeometry(0.55, 0.06, 8, 40), ringMat = new T.MeshBasicMaterial({ color: 0xffd23f, toneMapped: false, transparent: true, opacity: 0.9 });
  const beamMat = new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false });
  const arrowGeo = new T.ConeGeometry(0.2, 0.42, 14);
  const markers = []; for (let i = 0; i < 6; i++) { const g = new T.Group(); const r = new T.Mesh(ringGeo, ringMat); r.rotation.x = Math.PI / 2; r.position.y = 0.06; g.add(r);
    const b = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 6, 16, 1, true), beamMat); b.position.y = 3; g.add(b); const a = new T.Mesh(arrowGeo, ringMat); a.rotation.x = Math.PI; a.position.y = 2.6; g.add(a); g.visible = false; scene.add(g); markers.push(g); }

  /* ---------- obstáculos (caja x0,x1,z0,z1,alto) ---------- */
  const OB = [];
  L.XS.forEach((x) => { OB.push([x - 2.45, x + 2.45, L.ZG - 1.23, L.ZG + 1.23, 3.7]); OB.push([x - 0.67, x + 0.67, L.ZP - 0.33, L.ZP + 0.36, 2.3]); });
  OB.push([L.BX0, L.BX1, L.ZB - 0.65, L.ZB + 0.65, 2.6], [L.X86 - 0.75, L.X86 + 0.75, L.ZB - 0.65, L.ZB + 0.65, 2.3], [L.X86 - 1.6, L.X86 + 1.6, L.ZT - 1.4, L.ZT + 1.4, 2.4],
    [L.XL - 1.15, L.XL + 1.15, L.ZB - 0.75, L.ZB + 0.75, 1.7], [L.XD - 0.95, L.XD + 0.95, L.ZD - 0.45, L.ZD + 0.45, 1.5], [PAL.x - 1.15, PAL.x + 1.15, PAL.z - 0.65, PAL.z + 0.65, 0.9],
    [CART.x - 0.75, CART.x + 0.75, CART.z - 0.4, CART.z + 0.4, 1.0], [PAL2.x - 0.75, PAL2.x + 0.75, PAL2.z - 0.5, PAL2.z + 0.5, 1.0], [DRUM.x - 0.7, DRUM.x + 0.7, DRUM.z - 0.55, DRUM.z + 0.75, 1.0]);
  [L.XS[0] - 2.9, L.XS[1] - 3, L.XS[2] - 3, L.XS[3] - 3, L.XS[3] + 0.8].forEach((x) => OB.push([x - 0.06, x + 0.06, L.ZP - 0.18, L.ZP - 0.06, 2.4])); // postes de la bandeja
  const R = 0.32;
  function collide(p) {
    p.x = Math.max(L.FX0 + R, Math.min(L.FX1 - R, p.x)); p.z = Math.max(L.FZ0 + R, Math.min(L.FZ1 - R, p.z));
    for (const [x0, x1, z0, z1] of OB) {
      const cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d < R) { if (d > 1e-4) { p.x = cx + (dx / d) * R; p.z = cz + (dz / d) * R; } else { const o = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], m = Math.min(...o); if (m === o[0]) p.x = x0 - R; else if (m === o[1]) p.x = x1 + R; else if (m === o[2]) p.z = z0 - R; else p.z = z1 + R; } }
    }
  }

  /* ---------- puntos de trabajo ---------- */
  const V = (x, z) => new T.Vector3(x, 0, z);
  const panelSpot = (i) => V(L.XS[i] - 0.36, L.ZP + 0.95);   // frente del tablero
  const backSpot = (i) => V(L.XS[i] - 0.35, L.ZP - 0.95);    // detrás del tablero: TC y salida de fuerza
  const ecuSpot = (i) => V(L.XS[i] - 1.2, L.ZG + 1.6);      // ECU del motor
  const termSpot = (i) => V(L.XS[i] + 1.5, L.ZG + 1.6);      // caja de bornes del alternador (T1–T6)
  const radSpot = (i) => V(L.XS[i] - 2.2, L.ZG + 1.6);      // radiador
  const fuelSpot = (i) => V(L.XS[i] + 2.0, L.ZG + 1.6);      // indicador y tapa del tanque de la base (S)
  const s86 = V(L.X86 + 1.25, L.ZB + 0.2);
  const SRC = { dse: PAL, msc: PAL, j1939: PAL, eth: PAL, meg: CART, rot: CART, mm: CART, fuel: DRUM, pow: PAL2, ctl: PAL2 };
  /* cables del armado que el juego dibuja: manguera de control grupo → tablero y señales del DSE8660 */
  const cablePath = (pts, r, mat) => { const c = new T.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new T.LineCurve3(new T.Vector3(...pts[i - 1]), new T.Vector3(...pts[i]))); const m = new T.Mesh(new T.TubeGeometry(c, 10 * pts.length, r, 8, false), mat); m.castShadow = true; scene.add(m); return m; };
  const ctlMat = Mt(0x8a9098, { roughness: 0.6 });
  const ctl = L.XS.map((x) => cablePath([[x + 1.78, 1.45, L.ZG + 0.83], [x + 1.78, 0.09, L.ZG + 1.3], [x + 1.68, 0.09, L.ZP - 0.42], [x - 0.2, 0.09, L.ZP - 0.42], [x - 0.2, 1.0, L.ZP - 0.31]], 0.024, ctlMat));
  const ctl86 = cablePath([[L.X86 - 0.2, 0.7, L.ZT - 0.72], [L.X86 - 0.2, 0.06, L.ZT - 0.9], [L.X86 - 0.2, 0.06, L.ZB + 0.75], [L.X86 - 0.2, 1.3, L.ZB + 0.61]], 0.026, ctlMat);
  const powOf = (g) => [g.pw, ...(g.pw.userData.sib || []), g.pb, ...(g.pb.userData.sib || [])];
  // crecimiento de un cable a lo largo de su ruta (rango de dibujo del tubo)
  const growQ = [];
  function grow(ms, ...meshes) { const t0 = performance.now(); meshes.forEach((m) => { m.visible = true; m.geometry.setDrawRange(0, 0); growQ.push({ m, t0, ms }); }); }
  function growTick(now) { for (let k = growQ.length - 1; k >= 0; k--) { const g = growQ[k], u = Math.min(1, (now - g.t0) / g.ms), n = g.m.geometry.index.count; g.m.geometry.setDrawRange(0, u >= 1 ? Infinity : Math.floor((n * u) / 3) * 3); if (u >= 1) growQ.splice(k, 1); } }

  /* ---------- motor del juego ---------- */
  let st = null, LV = null, mode = "off";
  const rnd = (n) => Math.floor(Math.random() * n);
  const cnt = (k) => st.c[k] || 0;
  const inc = (k) => { st.c[k] = (st.c[k] || 0) + 1; list(); };
  const cur = () => LV.steps[st.step]?.k;
  function list() {
    q("#gTitle").textContent = `Nivel ${LV.n} · ${LV.name}`;
    q("#gList").innerHTML = LV.steps.map((s, i) => `<li class="${i < st.step ? "ok" : i === st.step ? "now" : ""}">${s.t}${s.n ? ` <span>${Math.min(cnt(s.k), s.n)}/${s.n}</span>` : ""}</li>`).join("");
    q("#gPts").textContent = st.pts;
  }
  let toastT = 0;
  function toast(msg, kind = "") { const d = q("#gToast"); d.textContent = msg; d.className = "gtoast show " + kind; clearTimeout(toastT); toastT = setTimeout(() => (d.className = "gtoast"), 2800); }
  function err(msg, n = 50) { st.pts = Math.max(0, st.pts - n); toast(`${msg} (−${n})`, "bad"); list(); }
  function bonus(msg, n) { st.pts += n; toast(`${msg} (+${n})`, "ok"); list(); }
  function next() { st.step++; list(); const s = LV.steps[st.step]; if (s) setTimeout(() => st && !st.quiz && toast("Siguiente: " + s.t), 1500); }
  function setCarry(k) { st.carry = k; Object.entries(carryMesh).forEach(([n, m]) => (m.visible = n === k)); q("#gCarry").textContent = k ? "En las manos: " + NAME[k] : ""; }
  function putBack(k) { if (k === "dse") { stock.dse[st.stock].visible = true; st.stock++; } else if (stock[k]) stock[k].visible = true; }
  function take(k) { if (k === "dse") { st.stock--; stock.dse[st.stock].visible = false; } else stock[k].visible = false; setCarry(k); toast("Tomó: " + NAME[k]); }
  function drop() { if (st.carry) { putBack(st.carry); setCarry(null); } }
  function ask(title, body, ops, cb) {
    st.quiz = true; const box = q("#gQuiz"); box.hidden = false; const o = [...ops].sort(() => Math.random() - 0.5);
    box.innerHTML = `<b>${title}</b><p>${body}</p>${o.map(([t, ok], i) => `<button data-ok="${ok ? 1 : 0}" data-i="${i}">${t}</button>`).join("")}`;
    box.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; box.hidden = true; st.quiz = false; cb(b.dataset.ok === "1", o[+b.dataset.i]); };
  }
  // fuente de material: tomar lo que pide la tarea actual o devolver lo que lleva
  function srcAct(p, kinds, txt) {
    return { p, txt: st.carry && kinds.includes(st.carry) ? "Devolver " + NAME[st.carry] : txt, go() {
      if (st.carry) { if (!kinds.includes(st.carry)) return toast("Eso no se guarda aquí."); drop(); return; }
      const w = LV.want(cur()); if (!w || !kinds.includes(w)) return toast("Ahora no necesita nada de aquí.");
      if (LV.canTake && !LV.canTake(w)) return; take(w);
    } };
  }
  /* estado de los 4 grupos que dibuja la planta (niveles 2 a 4) */
  const S0 = (txt = "parado · auto") => ({ rpm: 0, g52: 0, kw: 0, b: "off", scr: ["PARADO", "auto · listo", ""], warn: false, txt });
  const SI = (txt = "en vacío · 52G abierto") => ({ rpm: 1800, g52: 0, kw: 0, b: "run", scr: ["EN VACÍO", "1800rpm 480V", "52G abierto"], warn: false, txt });
  const SP = (kw) => ({ rpm: 1800, g52: 1, kw, b: "run", scr: [kw >= 0.9 * 910 ? "PARALELO 3/4" : "PARALELO 4/4", `${Math.round(kw)}kW`, "isócrono · MSC"], warn: kw >= 0.9 * 910, txt: `En barra · ${Math.round(kw)} kW (${Math.round((kw / 910) * 100)} %)${kw >= 0.9 * 910 ? " · sin reserva" : ""}` });
  const SA = (scr, txt) => ({ rpm: 1800, g52: 1, kw: 683, b: "sync", scr, warn: true, txt });
  const ST = (txt) => ({ rpm: 0, g52: 0, kw: 0, b: "trip", scr: ["DISPARO", "52G abierto", "rearme pendiente"], warn: true, txt });
  function plant(fn) { fn && fn(st); opts.onPlant && opts.onPlant(); }
  function share() { const on = st.sets.filter((s) => s.g52 === 1).length; if (!on) return; st.sets.forEach((s, i) => { if (s.g52 === 1 && s.b === "run") st.sets[i] = SP(2730 / on); }); }
  function showAll(v) { G.forEach((g) => { g.fm.visible = v; g.j.visible = v; }); msc.forEach((m) => (m.visible = v)); eth.forEach((m) => (m.visible = v));
    if (v) { growQ.length = 0; [...G.flatMap(powOf), ...G.map((g) => g.j), ...msc, ...eth, ...ctl, ctl86].forEach((m) => { m.visible = true; m.geometry.setDrawRange(0, Infinity); }); } }
  const later = (ms, fn) => { const id = st.id; setTimeout(() => { if (st && st.id === id && mode === "play") fn(); }, ms); };

  /* ======================= NIVELES ======================= */
  const LEVELS = [
  /* ---------- 1 · Montaje ---------- */
  { n: 1, name: "Montaje", env: "day", par: 300, desc: "Bloqueo, controladores, J1939, cadena MSC, Ethernet y arranque.", sim: true,
    steps: [
      { k: "loto", t: "Aplicar bloqueo y etiquetado en la celda de barra" },
      { k: "dse", t: "Instalar los 4 DSE8610 en sus tableros", n: 4 },
      { k: "j1939", t: "Tender J1939 de cada motor a su DSE", n: 4 },
      { k: "msc", t: "Tender MSC en cadena: G1 → G2 → G3 → G4 → DSE8660", n: 5 },
      { k: "eth", t: "Llevar Ethernet de cada DSE y del DSE8660 al SCADA", n: 6 },
      { k: "unloto", t: "Retirar el bloqueo (todo conectado y revisado)" },
      { k: "start", t: "Arrancar la planta desde el SCADA" }],
    init() { st.dse = [0, 0, 0, 0]; st.j = [0, 0, 0, 0]; st.eth = [0, 0, 0, 0, 0, 0]; showAll(false); },
    want: (k) => ({ dse: "dse", j1939: "j1939", msc: "msc", eth: "eth" })[k] || null,
    canTake() { if (st.step === 0) { err("Primero el bloqueo y etiquetado"); return false; } return true; },
    acts(k) {
      const A = [srcAct(PAL, ["dse", "msc", "j1939", "eth"], "Tomar material de la tarima")];
      if (k === "loto" || k === "unloto") A.push({ p: LOTO, txt: k === "loto" ? "Colocar candado y tarjeta (LOTO)" : "Retirar candado y tarjeta", go() { tag.visible = k === "loto"; toast(k === "loto" ? "Bloqueo aplicado: barra sin tensión y verificada." : "Bloqueo retirado. Personal fuera de las celdas.", "ok"); next(); } });
      L.XS.forEach((x, i) => {
        A.push({ p: panelSpot(i), txt: `Tablero G${i + 1}`, go() {
          if (st.step === 0) return err("Sin bloqueo no se abre ningún tablero");
          if (st.carry === "dse") { if (st.dse[i]) return toast(`G${i + 1} ya tiene su DSE`); st.dse[i] = 1; G[i].fm.visible = true; setCarry(null); toast(`DSE8610 instalado en G${i + 1}. ID MSC = ${i + 1}.`, "ok"); inc("dse"); if (cnt("dse") === 4) next(); return; }
          if (st.carry === "msc") { const m = cnt("msc"); if (m !== i) return err(`La MSC va en cadena: siga con ${m < 4 ? "G" + (m + 1) : "el DSE8660"}`); if (i > 0) msc[i - 1].visible = true; toast(i === 0 ? "Inicio de la cadena MSC en G1 (resistencia de 120 Ω aquí)." : `MSC G${i} → G${i + 1} conectada.`, "ok"); inc("msc"); return; }
          if (st.carry === "eth") { if (st.eth[i]) return toast("Ya conectado"); st.eth[i] = 1; eth[i].visible = true; toast(`Cat 6 de G${i + 1} al switch N1.`, "ok"); inc("eth"); checkEth(); return; }
          if (st.carry === "j1939") return toast("El J1939 se conecta en la ECU del motor, en el pasillo de los grupos.");
          toast(`Tablero G${i + 1}: ${st.dse[i] ? "DSE instalado" : "falta el DSE8610"}.`);
        } });
        if (k === "j1939") A.push({ p: ecuSpot(i), txt: `ECU del motor G${i + 1}`, go() {
          if (st.carry !== "j1939") return toast("Lleve el carrete J1939 para conectar la ECU.");
          if (st.j[i]) return toast("Ya conectado");
          st.j[i] = 1; G[i].j.visible = true; toast(`J1939 de G${i + 1}: 120 Ω en ECU y en DSE.`, "ok"); inc("j1939");
          if (cnt("j1939") === 4) { drop(); next(); }
        } });
      });
      A.push({ p: s86, txt: "Celda DSE8660 MKII", go() {
        if (st.carry === "msc") { if (cnt("msc") !== 4) return err("La MSC llega al DSE8660 al final de la cadena"); msc[3].visible = true; inc("msc"); drop();
          ask("Cadena MSC terminada", "¿Dónde van las resistencias de terminación de 120 Ω?", [["Solo en G1 y en el DSE8660, los dos extremos", 1], ["En los cinco controladores", 0], ["En ninguno: el MSC no lleva terminación", 0]],
            (ok) => { if (ok) bonus("Correcto: solo en los extremos; con todo apagado se miden ≈ 60 Ω", 100); else err("No: van solo en los dos extremos de la cadena"); next(); }); return; }
        if (st.carry === "eth") { if (st.eth[4]) return toast("Ya conectado"); st.eth[4] = 1; eth[4].visible = true; toast("Cat 6 del DSE8660 al switch N1.", "ok"); inc("eth"); checkEth(); return; }
        toast("DSE8660 MKII: maneja el 52R hacia la red.");
      } });
      A.push({ p: DESK, txt: k === "start" ? "Arrancar la planta" : "Puesto SCADA", go() {
        if (st.carry === "eth") { if (st.eth[5]) return toast("Ya conectado"); st.eth[5] = 1; eth[5].visible = true; toast("Switch N1 → SCADA conectado.", "ok"); inc("eth"); checkEth(); return; }
        if (k === "start") { st.started = true; opts.onStart && opts.onStart(); toast("Orden de arranque enviada a los 4 grupos.", "ok"); next(); st.tEnd = performance.now(); later(9000, () => finish("Planta en marcha", "Mire los 4 grupos sincronizar y repartir la carga. En «Operar» puede provocar fallas.")); return; }
        err("Aún no: complete las tareas y retire el bloqueo");
      } });
      return A;
    },
    tg(k) {
      if (k === "loto" || k === "unloto") return [LOTO];
      if (k === "start") return [DESK];
      if (k === "dse") return [0, 1, 2, 3].filter((i) => !st.dse[i]).map(panelSpot);
      if (k === "j1939") return [0, 1, 2, 3].filter((i) => !st.j[i]).map(ecuSpot);
      if (k === "msc") return [cnt("msc") < 4 ? panelSpot(cnt("msc")) : s86];
      if (k === "eth") return [...[0, 1, 2, 3].filter((i) => !st.eth[i]).map(panelSpot), ...(st.eth[4] ? [] : [s86]), ...(st.eth[5] ? [] : [DESK])];
      return [];
    } },

  /* ---------- 2 · Pruebas previas ---------- */
  { n: 2, name: "Pruebas previas", env: "day", par: 330, desc: "Megóhmetro, resistencia del bus MSC y secuencia de fases antes de sincronizar.",
    steps: [
      { k: "loto", t: "Bloqueo y etiquetado: pruebas en frío" },
      { k: "meg", t: "Megóhmetro 500 V: aislamiento del cable de fuerza de cada grupo (detrás del tablero)", n: 4 },
      { k: "mm", t: "Multímetro: resistencia del bus MSC en el DSE8660, todo apagado" },
      { k: "unloto", t: "Retirar el bloqueo: barra con tensión de red, grupos en vacío" },
      { k: "rot", t: "Secuencímetro: comparar fases grupo / barra en cada tablero", n: 4 },
      { k: "sign", t: "Firmar el protocolo de pruebas en el SCADA" }],
    init() { showAll(true); st.meg = [0, 0, 0, 0]; st.rot = [0, 0, 0, 0]; st.badMeg = rnd(4); st.badRot = (st.badMeg + 1 + rnd(3)) % 4; st.rotFixed = false;
      st.mscCase = ["ok", "extra", "missing"][rnd(3)]; st.mscX = 1 + rnd(2); st.fix = null;
      st.sets = [0, 1, 2, 3].map(() => S0("pruebas · LOTO")); st.r52 = 0; st.f86 = ["SIN TENSIÓN", "pruebas", "52R abierto"]; },
    want(k) { if (st.fix) return null; return { meg: "meg", mm: "mm", rot: "rot" }[k] || null; },
    canTake(w) { if (st.step === 0) { err("Primero el bloqueo: estas pruebas son con todo desenergizado"); return false; } return true; },
    acts(k) {
      const A = [srcAct(CART, ["meg", "rot", "mm"], "Tomar instrumento del carro")];
      if (k === "loto" || k === "unloto") A.push({ p: LOTO, txt: k === "loto" ? "Colocar candado y tarjeta" : "Retirar candado y tarjeta", go() {
        if (k === "loto") { tag.visible = true; toast("Bloqueo aplicado. Verificada ausencia de tensión.", "ok"); next(); return; }
        tag.visible = false; plant((s) => { s.sets = [0, 1, 2, 3].map(() => SI()); s.r52 = 1; s.f86 = ["RED OK", "52R cerrado", "barra 480V"]; }); toast("Barra energizada desde la red (52R cerrado). Grupos en vacío con 52G abiertos.", "ok"); next(); } });
      if (st.fix) A.push({ p: st.fix.p, txt: st.fix.txt, go() { st.fix.go(); } });
      L.XS.forEach((x, i) => {
        if (k === "meg") A.push({ p: backSpot(i), txt: `Cable de fuerza G${i + 1}`, go() {
          if (st.carry !== "meg") return toast("Traiga el megóhmetro del carro.");
          if (st.meg[i]) return toast("Ya medido");
          const bad = i === st.badMeg, r = bad ? 0.6 : Math.round(900 + Math.random() * 1500);
          ask(`Aislamiento G${i + 1} · L1-L2-L3 a tierra`, `Megóhmetro a 500 V c.c. durante 1 min: <b>${r} MΩ</b>.<br>Mínimo para circuitos hasta 500 V: 1 MΩ (IEC 60364-6, S).`,
            [["Apto: supera el mínimo", !bad], ["Rechazar: limpiar y secar la terminación, repetir la medida", bad]],
            (ok) => { if (ok) toast(bad ? "Correcto. Terminación limpiada y secada: nueva medida 1 350 MΩ ✔" : "Registrado: apto.", "ok"); else err(bad ? "Ese valor no es apto: hay humedad o suciedad en la terminación" : "Ese valor es muy superior a 1 MΩ: es apto");
              st.meg[i] = 1; inc("meg"); if (cnt("meg") === 4) { drop(); next(); } });
        } });
        if (k === "rot") A.push({ p: panelSpot(i), txt: `52G de G${i + 1}: medir secuencia`, go() {
          if (st.carry !== "rot") return toast("Traiga el secuencímetro del carro.");
          if (st.rot[i]) return toast("Ya medido");
          const bad = i === st.badRot && !st.rotFixed;
          ask(`Secuencia de fases en el 52G de G${i + 1}`, `Lado grupo: <b>${bad ? "L1-L3-L2 (ACB)" : "L1-L2-L3 (ABC)"}</b> · lado barra: <b>L1-L2-L3 (ABC)</b>.`,
            [["Coinciden: apto para sincronizar", !bad], ["No coinciden: bloquear el grupo e intercambiar dos fases", bad]],
            (ok) => {
              if (!bad) { if (ok) toast(`G${i + 1}: secuencia correcta ✔`, "ok"); else err("Las dos lecturas son ABC: coinciden"); st.rot[i] = 1; inc("rot"); if (cnt("rot") === 4) { drop(); next(); } return; }
              if (ok) bonus("Bien visto: con fases cruzadas el DSE bloquea el cierre", 50); else err("No coinciden: el DSE bloquearía el cierre (o habría un cortocircuito si se forzara)");
              plant((s) => { s.sets[i] = { ...S0("bloqueado · cruzar fases"), b: "trip", warn: true, scr: ["ROTACIÓN ≠", "bloqueo cierre", "LOTO en grupo"] }; });
              st.fix = { p: termSpot(i), txt: `Caja de bornes G${i + 1}: intercambiar L1 y L3`, go() { st.rotFixed = true; st.fix = null; plant((s) => { s.sets[i] = SI(); }); toast(`Fases L1 y L3 intercambiadas en los bornes del alternador de G${i + 1}. Vuelva a medir en el tablero.`, "ok"); } };
            });
        } });
      });
      if (k === "mm") A.push({ p: s86, txt: "Bus MSC en el DSE8660: medir H–L", go() {
        if (st.carry !== "mm") return toast("Traiga el multímetro del carro.");
        if (st.mscDone) return;
        const r = { ok: 60, extra: 40, missing: 120 }[st.mscCase];
        ask("Resistencia del bus MSC (H–L), todo apagado", `El multímetro marca <b>≈ ${r} Ω</b>. ¿Qué significa?`,
          [["Dos terminaciones de 120 Ω en paralelo: correcto", st.mscCase === "ok"], ["Hay una tercera terminación: sobra una", st.mscCase === "extra"], ["Solo hay una terminación: falta un extremo", st.mscCase === "missing"]],
          (ok) => {
            if (ok) bonus("Lectura bien interpretada", 50); else err(`Era ${{ ok: "correcto (60 Ω)", extra: "una terminación de más (40 Ω)", missing: "una terminación faltante (120 Ω)" }[st.mscCase]}`);
            if (st.mscCase === "ok") { st.mscDone = true; drop(); next(); return; }
            const p = st.mscCase === "extra" ? panelSpot(st.mscX) : panelSpot(0), txt = st.mscCase === "extra" ? `G${st.mscX + 1}: quitar el puente de terminación (no es extremo)` : "G1: activar la terminación de 120 Ω (extremo de la cadena)";
            st.fix = { p, txt, go() { st.fix = null; st.mscDone = true; drop(); toast("Corregido. Nueva medida en el DSE8660: 60 Ω ✔", "ok"); next(); } };
          });
      } });
      if (k === "sign") A.push({ p: DESK, txt: "Firmar protocolo de pruebas", go() { st.tEnd = performance.now(); toast("Protocolo firmado: aislamiento, MSC y fases conformes.", "ok"); next(); later(1500, () => finish("Pruebas conformes", "Las pruebas en frío y en vacío protegen el equipo antes del primer cierre. Siguiente: operar con fallas.")); } });
      return A;
    },
    tg(k) {
      if (st.fix) return [st.fix.p];
      if (k === "loto" || k === "unloto") return [LOTO];
      if (k === "meg") return [0, 1, 2, 3].filter((i) => !st.meg[i]).map(backSpot);
      if (k === "mm") return [s86];
      if (k === "rot") return [0, 1, 2, 3].filter((i) => !st.rot[i]).map(panelSpot);
      if (k === "sign") return [DESK];
      return [];
    } },

  /* ---------- 3 · Cacería de fallas ---------- */
  { n: 3, name: "Cacería de fallas", env: "dusk", par: 260, desc: "La planta reparte 2730 kW. Diagnostique y repare 3 alarmas antes de que el grupo dispare.",
    steps: [
      { k: "f", t: "Atender 3 alarmas: leer el DSE, diagnosticar y reparar", n: 3 },
      { k: "rep", t: "Informar en el SCADA: planta normal" }],
    init() { showAll(true); st.sets = [0, 1, 2, 3].map(() => SP(682.5)); st.r52 = 0; st.f86 = null;
      const kinds = ["ct", "msc", "temp", "fuel"].sort(() => Math.random() - 0.5).slice(0, 3), gs = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
      st.queue = kinds.map((k, j) => ({ k, g: gs[j] })); st.fi = -1; st.ph = "wait"; later(3500, nextFault); },
    want: () => null,
    acts(k) {
      const A = [], f = st.queue[st.fi];
      if (f && st.ph === "alarm") A.push({ p: panelSpot(f.g), txt: `Leer la alarma en el DSE8610 de G${f.g + 1}`, go() { diagnose(f); } });
      if (f && st.ph === "fix") A.push({ p: FAULT[f.k].at(f.g), txt: FAULT[f.k].fix, go() { repair(f); } });
      if (k === "rep") A.push({ p: DESK, txt: "Informar: planta normal", go() { st.tEnd = performance.now(); next(); toast("Turno registrado sin pérdida de carga.", "ok"); later(1500, () => finish("Planta normal", "Leer la pantalla, pensar la causa y reparar en el punto correcto: así se evita el disparo.")); } });
      return A;
    },
    tg(k) { const f = st.queue[st.fi]; if (k === "rep") return [DESK]; if (!f) return []; return st.ph === "alarm" ? [panelSpot(f.g)] : st.ph === "fix" ? [FAULT[f.k].at(f.g)] : []; },
    tick(now) {
      const f = st.queue[st.fi], tm = q("#gTimer");
      if (!f || st.ph === "wait" || st.ph === "done") { tm.hidden = true; return; }
      G[f.g].beacon.material.emissiveIntensity = Math.sin(now * 0.012) > 0 ? 1.4 : 0.1;
      if (f.tripped) { tm.hidden = false; tm.textContent = `G${f.g + 1} disparado · los otros 3 sin reserva`; tm.className = "gtimer bad"; return; }
      const left = Math.max(0, Math.ceil((st.dl - now) / 1000)); tm.hidden = false; tm.className = "gtimer" + (left <= 15 ? " bad" : ""); tm.textContent = `⚠ G${f.g + 1}: ${FAULT[f.k].short} · disparo en ${left} s`;
      if (left <= 0) { f.tripped = true; st.pts = Math.max(0, st.pts - 150); toast(`G${f.g + 1} DISPARÓ. Los otros 3 toman 910 kW cada uno, sin reserva (−150)`, "bad"); plant((s) => { s.sets[f.g] = ST("disparo · reparar y rearmar"); share(); }); list(); }
    } },

  /* ---------- 4 · Apagón nocturno ---------- */
  { n: 4, name: "Apagón nocturno", env: "night", par: 280, desc: "Cae la red de noche. Arranque en negro con linterna y devuelva la carga a la red.",
    steps: [
      { k: "r52", t: "La red cayó: ir al DSE8660 (52R)" },
      { k: "fuel", t: "Revisar con linterna el tanque diario de cada grupo", n: 4 },
      { k: "start", t: "Arranque en negro desde el SCADA" },
      { k: "wait", t: "Esperar a que vuelva la red estable" },
      { k: "ret", t: "Devolver la carga a la red en el DSE8660" }],
    init() { showAll(true); st.low = rnd(4); st.tank = [0, 0, 0, 0]; st.lowSeen = false; st.grid = false;
      st.sets = [0, 1, 2, 3].map(() => S0("parado · sin red")); st.r52 = 1; st.f86 = ["RED FALLA", "0 V · 0 Hz", "52R cerrado"]; st.f86bg = "#5a1714"; pl.lights(false); },
    want(k) { return k === "fuel" && st.lowSeen && !st.tank[st.low] ? "fuel" : null; },
    acts(k) {
      const A = [srcAct(DRUM, ["fuel"], "Llenar un bidón de combustible")];
      if (k === "r52" || k === "ret") A.push({ p: s86, txt: k === "r52" ? "DSE8660: red en falla" : "DSE8660: retornar a la red", go() {
        if (k === "r52") return ask("Falla de red", "El DSE8660 mide 0 V en la red. ¿Qué debe hacer?", [["Abrir el 52R y pedir arranque a los grupos (la barra queda aislada de la red)", 1], ["Mantener el 52R cerrado y esperar", 0], ["Cerrar los 52G de los grupos parados", 0]],
          (ok) => { if (ok) bonus("Correcto: primero aislar de la red", 50); else err("Primero se abre el 52R: si no, los grupos alimentarían la red caída"); plant((s) => { s.r52 = 0; s.f86 = ["RED FALLA", "52R abierto", "arranque pedido"]; }); next(); });
        ask("Volvió la red", "La red está estable desde hace 5 min (S). ¿Cómo se devuelve la carga?", [["Sincronizar la barra con la red, cerrar el 52R (transición cerrada) y descargar los grupos en rampa", 1], ["Abrir los 4 52G y cerrar el 52R de golpe", 0], ["Cerrar el 52R de inmediato sin sincronizar", 0]],
          (ok) => { if (ok) bonus("Correcto: sin corte para la carga", 100); else err("Así se corta la carga o se cierra fuera de sincronismo; lo correcto es transición cerrada con rampa");
            plant((s) => { s.r52 = 1; s.f86 = ["RED OK", "52R cerrado", "rampa de descarga"]; s.f86bg = "#173a8f"; s.sets = s.sets.map(() => SP(300)); });
            later(1600, () => plant((s) => { s.sets = s.sets.map(() => SI("enfriamiento · 52G abierto")); s.f86 = ["RED OK", "52R cerrado", "carga en red"]; }));
            st.tEnd = performance.now(); next(); later(3500, () => finish("Noche resuelta", "Aislar, arrancar en negro, cerrar a barra muerta con arbitraje y volver a la red sin corte.")); });
      } });
      if (k === "fuel") L.XS.forEach((x, i) => { if (!st.tank[i]) A.push({ p: fuelSpot(i), txt: `Tanque diario G${i + 1}`, go() {
        if (i !== st.low) { st.tank[i] = 1; toast(`G${i + 1}: ${80 + rnd(15)} % ✔`, "ok"); inc("fuel"); check(); return; }
        if (st.carry !== "fuel") { st.lowSeen = true; return toast(`G${i + 1}: 9 % — no alcanza para el arranque. Traiga combustible de los cilindros.`, "bad"); }
        setCarry(null); stock.fuel.visible = true; st.tank[i] = 1; toast(`G${i + 1} rellenado: 55 %. Purgado el aire del filtro.`, "ok"); inc("fuel"); check();
        function check() { if (cnt("fuel") === 4) next(); }
      } }); });
      if (k === "start") A.push({ p: DESK, txt: "Arranque en negro", go() { blackStart(); } });
      return A;
    },
    tg(k) {
      if (k === "r52" || k === "ret") return [s86];
      if (k === "fuel") return [0, 1, 2, 3].filter((i) => !st.tank[i]).map(fuelSpot);
      if (k === "start") return [DESK];
      return [];
    },
    tick(now) { const on = !st.grid; gridLamp.material.color.set(on ? 0xff3b30 : 0x30d27c); gridLamp.material.emissive.set(on ? 0xff3b30 : 0x30d27c); gridLight.color.set(on ? 0xff3b30 : 0x30d27c);
      const b = on ? (Math.sin(now * 0.01) > 0 ? 1 : 0.15) : 1; gridLamp.material.emissiveIntensity = b; gridLight.intensity = 2.2 * b; } },
  /* ---------- 5 · Armado del cableado ---------- */
  { n: 5, name: "Armado del cableado", env: "day", par: 420, free: true, desc: "Tienda y conecte a borne la fuerza, el control, J1939, MSC y Ethernet de los 4 grupos a sus DSE8610 y al tablero principal DSE8660.",
    steps: [
      { k: "loto", t: "Bloqueo y etiquetado: armado con todo desenergizado" },
      { k: "pow", t: "Fuerza: bornes T1–T3 del alternador → 52G → barra, 4 cables por fase", n: 4 },
      { k: "ctl", t: "Control: manguera de la caja de bornes al DSE8610 (TC, tensiones, AVR)", n: 4 },
      { k: "j1939", t: "J1939: ECM → EMCP 4.4 → DSE8610 (bornes 26–28)", n: 4 },
      { k: "msc", t: "MSC en cadena (bornes 32–34): G1 → G2 → G3 → G4 → DSE8660", n: 5 },
      { k: "m86", t: "Tablero principal DSE8660: tensión de red y mando del 52R" },
      { k: "eth", t: "Ethernet de los 5 controladores y del SCADA al switch N1", n: 6 },
      { k: "p2p", t: "Prueba punto a punto y firma de la lista de cableado en el SCADA" },
      { k: "unloto", t: "Retirar el bloqueo: tableros listos para energizar" }],
    init() { showAll(false); growQ.length = 0; G.forEach((g) => { g.fm.visible = true; powOf(g).forEach((m) => (m.visible = false)); }); ctl.forEach((m) => (m.visible = false)); ctl86.visible = false;
      st.pow = [0, 0, 0, 0]; st.ctl = [0, 0, 0, 0]; st.j = [0, 0, 0, 0]; st.eth = [0, 0, 0, 0, 0, 0];
      st.sets = [0, 1, 2, 3].map(() => ({ ...S0("armado · LOTO"), scr: ["SIN TENSIÓN", "armado", "LOTO"] })); st.r52 = 0; st.f86 = ["SIN TENSIÓN", "armado", "52R abierto"]; },
    want: (k) => ({ pow: "pow", ctl: "ctl", j1939: "j1939", msc: "msc", m86: "ctl", eth: "eth" })[k] || null,
    canTake() { if (st.step === 0) { err("Primero el bloqueo: no se cablea un tablero con tensión"); return false; } return true; },
    acts(k) {
      const A = [srcAct(PAL, ["msc", "j1939", "eth"], "Tomar carrete de la tarima"), srcAct(PAL2, ["pow", "ctl"], "Tomar cable de la tarima de fuerza")];
      if (k === "loto" || k === "unloto") A.push({ p: LOTO, txt: k === "loto" ? "Colocar candado y tarjeta (LOTO)" : "Retirar candado y tarjeta", go() {
        if (k === "loto") { tag.visible = true; toast("Bloqueo aplicado: 52R y 52G abiertos, grupos en OFF, baterías desconectadas.", "ok"); next(); return; }
        tag.visible = false; st.tEnd = performance.now(); plant((s) => { s.sets = [0, 1, 2, 3].map((i) => ({ ...S0("cableado · listo"), scr: ["PARADO", "auto · listo", `MSC ID ${i + 1}`] })); s.f86 = ["RED OK", "4 grupos MSC", "52R abierto"]; });
        toast("Bloqueo retirado. Los 5 DSE encienden y ven a los demás por MSC.", "ok"); next(); later(2500, () => finish("Cableado completo", "Fuerza, control, J1939, MSC y Ethernet tendidos y conectados a borne en los 5 tableros. Siguiente: pruebas previas (nivel 2)."));
      } });
      const Q = [
        ["TC 1500/5 A de las tres fases", "¿A qué bloque del DSE8610 van los secundarios de los TC?", [["Bornes 52–56: entradas de corriente", 1], ["Bornes 44–47: tensión del grupo", 0], ["Bornes 48–51: tensión de barra", 0]], "Secundarios de TC: nunca abiertos con carga; puente de cortocircuito hasta conectar."],
        ["Tensión del grupo L1-L2-L3-N", "¿Dónde se conecta la medida de tensión del alternador?", [["Bornes 44–47: tensión del grupo", 1], ["Bornes 48–51: tensión de barra", 0], ["Bornes 52–56: corriente", 0]], "Con fusibles de 2 A en cada fase (S)."],
        ["Tensión de barra (lado barra del 52G)", "¿Dónde se conecta la tensión de barra para sincronizar?", [["Bornes 48–51: tensión de barra", 1], ["Bornes 44–47: tensión del grupo", 0], ["Bornes 32–34: MSC", 0]], "El DSE compara 44–47 con 48–51 para cerrar dentro de 0.2 Hz, 5 % y 15°."],
        ["Bias de tensión al regulador CDVR (P12-6 / P12-3)", "¿Qué salida del DSE8610 lleva el bias de tensión al regulador?", [["Bornes 38–39: salida analógica AVR", 1], ["Bornes 35–36: gobernador", 0], ["Bornes 26–28: J1939", 0]], "1 V = 1 % de tensión. La velocidad va por J1939 (TSC1), no por 35–36."]];
      L.XS.forEach((x, i) => {
        if (k === "pow") A.push({ p: termSpot(i), txt: `Caja de bornes G${i + 1}: conectar T1–T3`, go() {
          if (st.carry !== "pow") return toast("Traiga el carrete de fuerza de la tarima.");
          if (st.pow[i]) return toast("Ya conectado");
          const done = () => { st.pow[i] = 1; const m = powOf(G[i]); grow(2200, ...m.slice(0, m.length / 2)); later(2200, () => grow(1400, ...m.slice(m.length / 2))); toast(`G${i + 1}: 4 cables por fase de T1–T3 al 52G y del 52G a la barra. Torque según el fabricante y marca de pintura.`, "ok"); inc("pow"); if (cnt("pow") === 4) { drop(); next(); } };
          if (i > 0) return done();
          ask("Identificación de fases", "Antes de apretar los terminales: ¿qué colores lleva cada fase (IEC 60445)?", [["L1 marrón · L2 negro · L3 gris · N azul claro · PE verde/amarillo", 1], ["L1 rojo · L2 amarillo · L3 azul", 0], ["Da igual: se ordena en el tablero", 0]],
            (ok) => { if (ok) bonus("Correcto: IEC 60445", 50); else err("La norma IEC 60445 fija L1 marrón, L2 negro y L3 gris"); done(); });
        } });
        if (k === "ctl") A.push({ p: panelSpot(i), txt: `Tablero G${i + 1}: conectar el control al DSE8610`, go() {
          if (st.carry !== "ctl") return toast("Traiga la manguera de control de la tarima.");
          if (st.ctl[i]) return toast("Ya conectado");
          const [c, qq, ops, nota] = Q[i];
          ask(`G${i + 1} · ${c}`, qq, ops, (ok) => { if (ok) bonus("Borne correcto", 50); else err(`No: ${ops.find((o) => o[1])[0]}`);
            st.ctl[i] = 1; grow(2400, ctl[i]); toast(`${nota} Además: 24 Vcc a 1–2 y paro de emergencia a 3.`, "ok"); inc("ctl"); if (cnt("ctl") === 4) { drop(); next(); } });
        } });
        if (k === "j1939") A.push({ p: ecuSpot(i), txt: `ECM del motor G${i + 1}: J1939`, go() {
          if (st.carry !== "j1939") return toast("Traiga el carrete J1939 de la tarima.");
          if (st.j[i]) return toast("Ya conectado");
          const done = () => { st.j[i] = 1; grow(2600, G[i].j); toast(`J1939 de G${i + 1}: CAN-H amarillo, CAN-L verde, pantalla a tierra en un solo extremo.`, "ok"); inc("j1939"); if (cnt("j1939") === 4) { drop(); next(); } };
          if (i > 0) return done();
          ask("Red J1939", "El bus va del ECM al EMCP 4.4 y al DSE8610. ¿Dónde van las resistencias de 120 Ω?", [["En los dos extremos del bus: ECM y DSE8610", 1], ["En cada uno de los tres equipos", 0], ["Solo en el EMCP 4.4", 0]],
            (ok) => { if (ok) bonus("Correcto: con todo apagado, CAN-H a CAN-L ≈ 60 Ω", 50); else err("Van en los dos extremos del bus"); done(); });
        } });
        if (k === "msc" || k === "eth") A.push({ p: panelSpot(i), txt: `Tablero G${i + 1}: ${k === "msc" ? "MSC 32–34" : "Ethernet"}`, go() {
          if (k === "msc") {
            if (st.carry !== "msc") return toast("Traiga el carrete MSC de la tarima.");
            const m = cnt("msc"); if (m !== i) return err(`La MSC va en cadena: siga con ${m < 4 ? "G" + (m + 1) : "el DSE8660"}`);
            const done = () => { if (i > 0) grow(1800, msc[i - 1]); toast(i === 0 ? "Inicio de la cadena MSC en G1, bornes 32–34, terminación de 120 Ω aquí." : `MSC G${i} → G${i + 1} conectada a 32–34.`, "ok"); inc("msc"); };
            if (i > 0) return done();
            ask("Bus MSC", "¿En qué bornes del DSE8610 se conecta el MSC?", [["32–34 (MSC: H, L y pantalla)", 1], ["71–76 (RS485 Modbus)", 0], ["20–22 (MSC redundante, solo si se usa el segundo bus)", 0]],
              (ok) => { if (ok) bonus("Correcto", 50); else err("El MSC principal va a 32–34"); done(); });
            return;
          }
          if (st.carry !== "eth") return toast("Traiga el carrete Cat 6 de la tarima.");
          if (st.eth[i]) return toast("Ya conectado"); st.eth[i] = 1; grow(1600, eth[i]); toast(`Cat 6 de G${i + 1} al switch N1 (Modbus TCP).`, "ok"); inc("eth"); checkEth();
        } });
      });
      A.push({ p: s86, txt: "Tablero principal DSE8660 MKII", go() {
        if (k === "msc") { if (st.carry !== "msc") return toast("Traiga el carrete MSC."); if (cnt("msc") !== 4) return err("La MSC llega al DSE8660 al final de la cadena"); grow(2200, msc[3]); inc("msc"); drop();
          ask("Final de la cadena MSC", "Con todo apagado, ¿cuánto debe medir el multímetro entre MSC H y L?", [["≈ 60 Ω: dos terminaciones de 120 Ω en paralelo", 1], ["≈ 120 Ω", 0], ["≈ 0 Ω", 0]],
            (ok) => { if (ok) bonus("Correcto", 100); else err("Con las dos terminaciones de 120 Ω en paralelo se miden ≈ 60 Ω"); next(); }); return; }
        if (k === "m86") { if (st.carry !== "ctl") return toast("Traiga la manguera de control.");
          ask("DSE8660 MKII · tablero principal", "¿De dónde toma el DSE8660 la tensión de red para sincronizar la barra con la red y cerrar el 52R?", [["Del lado red del 52R (transformador) y, aparte, la tensión de la barra común", 1], ["Solo de la barra común", 0], ["De los bornes de un DSE8610", 0]],
            (ok) => { if (ok) bonus("Correcto: compara red con barra", 100); else err("Necesita las dos: red (lado transformador) y barra común"); grow(2600, ctl86); drop(); toast("Red, barra, TC de importación y bobinas de cierre/apertura del 52R conectados (bornes del DSE8660: ver su manual, S).", "ok"); next(); }); return; }
        if (k === "eth") { if (st.carry !== "eth") return toast("Traiga el carrete Cat 6."); if (st.eth[4]) return toast("Ya conectado"); st.eth[4] = 1; grow(1800, eth[4]); toast("Cat 6 del DSE8660 al switch N1.", "ok"); inc("eth"); checkEth(); return; }
        toast("DSE8660 MKII: tablero principal, maneja el 52R hacia la red.");
      } });
      A.push({ p: DESK, txt: k === "p2p" ? "Firmar la lista de cableado" : "Puesto SCADA", go() {
        if (k === "eth" && st.carry === "eth") { if (st.eth[5]) return toast("Ya conectado"); st.eth[5] = 1; grow(1800, eth[5]); toast("Switch N1 → SCADA conectado.", "ok"); inc("eth"); checkEth(); return; }
        if (k === "p2p") { ask("Antes de energizar", "¿Qué se verifica en la prueba punto a punto?", [["Cada conductor de borne a borne con el multímetro, su marquilla, el torque y que no haya puentes de prueba olvidados", 1], ["Solo que los DSE enciendan", 0], ["El aislamiento a 5 kV de los cables de control", 0]],
          (ok) => { if (ok) bonus("Correcto: lista de cableado firmada", 100); else err("Es una verificación de borne a borne con marquillas y torque"); next(); }); return; }
        toast("Puesto SCADA: aquí se firma la lista de cableado al final.");
      } });
      return A;
    },
    tg(k) {
      if (k === "loto" || k === "unloto") return [LOTO];
      if (k === "pow") return [0, 1, 2, 3].filter((i) => !st.pow[i]).map(termSpot);
      if (k === "ctl") return [0, 1, 2, 3].filter((i) => !st.ctl[i]).map(panelSpot);
      if (k === "j1939") return [0, 1, 2, 3].filter((i) => !st.j[i]).map(ecuSpot);
      if (k === "msc") return [cnt("msc") < 4 ? panelSpot(cnt("msc")) : s86];
      if (k === "m86") return [s86];
      if (k === "eth") return [...[0, 1, 2, 3].filter((i) => !st.eth[i]).map(panelSpot), ...(st.eth[4] ? [] : [s86]), ...(st.eth[5] ? [] : [DESK])];
      if (k === "p2p") return [DESK];
      return [];
    } },
  ];

  /* nivel 3: catálogo de fallas */
  const FAULT = {
    ct: { short: "potencia inversa (32)", scr: ["ALARMA 32", "P = −210kW", "tras cambio TC"], at: backSpot, fix: "Cortocircuitar el TC en la bornera y corregir S1/S2", done: "TC corregido: la medida vuelve a +683 kW.",
      q: "El motor empuja pero el DSE mide potencia negativa y avisa 32. Ayer se cambió un TC.", ops: [["TC con S1/S2 invertidos: la medida sale con signo cambiado", 1], ["Falta de combustible", 0], ["Pérdida del enlace MSC", 0]] },
    msc: { short: "enlace MSC perdido", scr: ["MSC FALLA", "droop · 600kW", "enlace perdido"], at: panelSpot, fix: "Reconectar y asegurar el conector MSC", done: "MSC recuperado: vuelve el reparto isócrono.",
      q: "El DSE dice MSC FALLA, pasó a droop y la frecuencia de barra bajó.", ops: [["Conector MSC suelto: sin enlace el DSE reparte por caída (droop)", 1], ["Secuencia de fases invertida", 0], ["Sobrecarga de la planta", 0]] },
    temp: { short: "alta temperatura", scr: ["ALTA TEMP AGUA", "98 °C ↑", "prealarma"], at: radSpot, fix: "Limpiar el panal del radiador y tensar la correa", done: "Temperatura bajando: 84 °C.",
      q: "Prealarma de alta temperatura de refrigerante: 98 °C y subiendo, carga normal.", ops: [["Panal del radiador obstruido o correa del ventilador floja", 1], ["TC invertido", 0], ["Batería baja", 0]] },
    fuel: { short: "bajo combustible", scr: ["BAJO COMBUST.", "tanque diario 12%", "prealarma"], at: fuelSpot, fix: "Poner la bomba de transferencia en automático", done: "Tanque diario llenándose: 35 % y subiendo.",
      q: "Prealarma de bajo nivel en el tanque diario; el tanque principal está lleno.", ops: [["Bomba de transferencia en manual o apagada: no rellena el tanque diario", 1], ["Inyectores sucios", 0], ["Falla del regulador de tensión", 0]] },
  };
  function nextFault() {
    st.fi++; const f = st.queue[st.fi];
    if (!f) { st.ph = "done"; next(); return; }
    st.ph = "alarm"; st.dl = performance.now() + 60000; f.t0 = performance.now(); f.tries = 0;
    plant((s) => { s.sets[f.g] = SA(FAULT[f.k].scr, `ALARMA · ${FAULT[f.k].short}`); });
    toast(`¡Alarma en G${f.g + 1}! Vaya a su tablero.`, "bad");
  }
  function diagnose(f) {
    const F = FAULT[f.k], ops = F.ops.filter((o) => !(f.no || []).includes(o[0]));
    ask(`G${f.g + 1} · pantalla del DSE8610`, `<code>${F.scr.join("<br>")}</code><br>${F.q}<br>¿Causa más probable?`, ops, (ok, o) => {
      if (!ok) { (f.no = f.no || []).push(o[0]); f.tries++; err("No es esa causa: vuelva a leer la pantalla"); return; }
      if (!f.tries) bonus("Diagnóstico correcto al primer intento", 50); else toast("Diagnóstico correcto.", "ok");
      st.ph = "fix"; toast(`Vaya a reparar: ${F.fix}.`);
    });
  }
  function repair(f) {
    const F = FAULT[f.k]; st.ph = "wait";
    if (!f.tripped && performance.now() - f.t0 < 25000) bonus(F.done + " Reparación rápida", 50); else toast(F.done + (f.tripped ? " Grupo rearmado y resincronizado." : ""), "ok");
    plant((s) => { s.sets[f.g] = SP(682.5); share(); }); G[f.g].beacon.material.emissiveIntensity = 1;
    inc("f"); later(3000, nextFault);
  }
  /* nivel 4: arranque en negro, cierre a barra muerta por arbitraje y luz de vuelta */
  function blackStart() {
    if (st.bs) return; st.bs = true; toast("Orden de arranque en negro: los 4 grupos arrancan con baterías.", "ok");
    plant((s) => { s.sets = s.sets.map(() => ({ ...SI("arrancando…"), b: "sync", scr: ["ARRANQUE", "1800 rpm", "barra muerta"] })); });
    later(1800, () => ask("Barra muerta", "Los 4 grupos están en tensión y frecuencia. La barra está sin tensión. ¿Cómo se cierra?", [["Un solo grupo cierra a barra muerta (lo elige el arbitraje por MSC); los demás sincronizan con él", 1], ["Los 4 cierran a la vez: total, la barra está muerta", 0], ["Ninguno: hay que esperar la red", 0]],
      (ok) => { if (ok) bonus("Correcto: arbitraje de barra muerta", 100); else err("Si cierran todos a la vez pueden quedar fuera de fase entre sí; el arbitraje MSC deja cerrar a uno solo");
        const w = rnd(4); plant((s) => { s.sets = s.sets.map((x, i) => (i === w ? SP(0) : { ...SI("sincronizando…"), b: "sync" })); s.f86 = ["BARRA OK", "isla", "52R abierto"]; s.f86bg = "#173a8f"; });
        pl.lights(true); toast(`G${w + 1} cerró a barra muerta. ¡Volvió la luz!`, "ok");
        [0, 1, 2, 3].filter((i) => i !== w).forEach((i, j) => later(900 * (j + 1), () => plant((s) => { s.sets[i] = SP(0); })));
        later(3600, () => { plant((s) => { s.sets = s.sets.map(() => SP(682.5)); }); next(); later(4500, () => { st.grid = true; toast("La red volvió y está estable. Vaya al DSE8660.", "ok"); plant((s) => { s.f86 = ["RED OK", "estable", "52R abierto"]; }); next(); }); });
      }));
  }

  /* ---------- progreso y final ---------- */
  const KEY = "anat-juego-v2";
  function prog() { try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && p.stars) { while (p.stars.length < LEVELS.length) { p.stars.push(0); p.best.push(0); } return p; } } catch (e) {} return { stars: [0, 0, 0, 0, 0], best: [0, 0, 0, 0, 0] }; }
  function finish(title, msg) {
    if (st.over) return; st.over = true; q("#gTimer").hidden = true;
    const secs = Math.round(((st.tEnd || performance.now()) - st.t0) / 1000), bon = Math.max(0, LV.par - secs) * 2, total = st.pts + bon;
    const stars = total >= 1250 ? 3 : total >= 1000 ? 2 : 1, P = prog(), i = LV.n - 1, rec = total > P.best[i];
    P.stars[i] = Math.max(P.stars[i], stars); P.best[i] = Math.max(P.best[i], total); try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {}
    const e = q("#gEnd"); e.hidden = false;
    e.innerHTML = `<div><small>Nivel ${LV.n} · ${LV.name}</small><b>${title}</b><div class="stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div>
      <p>Tiempo ${fmt(secs)} · puntos ${st.pts} + bono de tiempo ${bon} = <b>${total}</b>${rec ? " · ¡nuevo récord!" : ` · récord ${P.best[i]}`}</p>
      <p class="prog">${msg}</p>
      ${LV.free ? "" : LV.n < LEVELS.length && !LEVELS[LV.n].free ? `<button data-g="lv" data-n="${LV.n + 1}" class="pri">▶ Nivel ${LV.n + 1}: ${LEVELS[LV.n].name}</button>` : `<p class="prog">Completó los niveles de operación.</p>`}
      <button data-g="again">Repetir el nivel</button> <button data-g="menu">Elegir nivel</button> <button data-g="exit">Salir al visor</button></div>`;
    confetti();
  }
  const fmt = (s) => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  function menu() {
    mode = "menu"; if (st) st.over = true; q("#gEnd").hidden = true; q("#gQuiz").hidden = true; q("#gTimer").hidden = true; markers.forEach((m) => (m.visible = false));
    const P = prog(), ico = { day: "☀", dusk: "🌇", night: "🌙" };
    const box = q("#gSel"); box.hidden = false;
    box.innerHTML = `<div><b>Modo misión · elija el nivel</b><div class="glv">${LEVELS.map((l, i) => { const lock = i > 0 && !l.free && !P.stars[i - 1];
      return `<button data-g="lv" data-n="${l.n}" ${lock ? 'aria-disabled="true" class="lock"' : ""}><span class="n">${l.n}</span><span><b>${ico[l.env]} ${l.name}</b><small>${l.desc}</small></span><span class="st">${lock ? "🔒" : "★".repeat(P.stars[i]) + "☆".repeat(3 - P.stars[i])}</span></button>`; }).join("")}</div>
      <p class="prog">Se desbloquea un nivel al terminar el anterior. WASD/flechas, Shift corre, E interactúa, arrastre para girar y rueda para acercar.</p><button data-g="exit">Salir al visor</button></div>`;
    av.visible = true; blob.visible = true; av.position.set(-5.5, 0, 13.6); av.rotation.y = Math.PI; if (st) setCarry(null); else Object.values(carryMesh).forEach((m) => (m.visible = false)); pl.env("day");
  }
  function start(n, force) {
    const P = prog(); if (!force && n > 1 && !LEVELS[n - 1].free && !P.stars[n - 2]) { toast("Complete primero el nivel anterior."); return; }
    LV = LEVELS[n - 1]; mode = "play"; q("#gSel").hidden = true; q("#gEnd").hidden = true; q("#gQuiz").hidden = true; q("#gTimer").hidden = true;
    st = { id: Math.random(), step: 0, c: {}, carry: null, pts: 1000, t0: performance.now(), t: 0, over: false, quiz: false, started: false, stock: 4, sets: null };
    stock.dse.forEach((b) => (b.visible = true)); ["msc", "j1939", "eth", "meg", "rot", "mm", "fuel", "pow", "ctl"].forEach((k) => (stock[k].visible = true)); showAll(true);
    tag.visible = false; setCarry(null); gridLamp.visible = n === 4; gridLight.intensity = 0;
    pl.env(LV.env); torch.intensity = LV.env === "night" ? 2.0 : 0; q(".gvig").className = "gvig " + LV.env;
    av.position.set(-5.5, 0, 13.6); yaw = 0; av.rotation.y = Math.PI; camera.position.set(-5.5, 3.4, 20);
    LV.init(); opts.onReset && opts.onReset(n); list();
    toast(`Nivel ${n} · ${LV.name}. ${LV.steps[0].t}.`);
  }
  function checkEth() { if (st.eth.every(Boolean)) { drop(); next(); } }
  // confeti al terminar
  const conf = []; const confG = new T.PlaneGeometry(0.12, 0.07);
  function confetti() { for (let k = 0; k < 90; k++) { const m = new T.Mesh(confG, new T.MeshBasicMaterial({ color: [0xffd23f, 0x30a46c, 0x3e63dd, 0xff5a0a, 0xffffff][k % 5], side: T.DoubleSide, toneMapped: false }));
    m.position.copy(av.position).add(new T.Vector3((Math.random() - 0.5) * 2, 2.4 + Math.random(), (Math.random() - 0.5) * 2)); m.userData.v = new T.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3); m.userData.r = Math.random() * 10; scene.add(m); conf.push(m); } }

  /* ---------- entrada ---------- */
  const keys = {}; let yaw = 0, joy = { x: 0, y: 0 }, active = false, zoom = 1;
  const kd = (e) => { if (!active) return; const k = e.key.toLowerCase(); if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault(); keys[k] = true; if (k === "e" && !e.repeat) interact(); if (k === "escape") exit(); };
  const ku = (e) => { keys[e.key.toLowerCase()] = false; };
  addEventListener("keydown", kd); addEventListener("keyup", ku);
  let drag = null;
  pl.renderer.domElement.addEventListener("pointerdown", (e) => { if (active) drag = e.clientX; });
  addEventListener("pointermove", (e) => { if (active && drag !== null) { yaw -= (e.clientX - drag) * 0.006; drag = e.clientX; } });
  addEventListener("pointerup", () => (drag = null));
  pl.renderer.domElement.addEventListener("wheel", (e) => { if (!active) return; e.preventDefault(); zoom = Math.max(0.6, Math.min(1.5, zoom * (1 + e.deltaY * 0.001))); }, { passive: false });
  const jb = q(".gjoy"), jk = jb.querySelector("i"); let jid = null;
  jb.addEventListener("pointerdown", (e) => { jid = e.pointerId; jb.setPointerCapture(jid); jmove(e); });
  jb.addEventListener("pointermove", (e) => { if (e.pointerId === jid) jmove(e); });
  jb.addEventListener("pointerup", () => { jid = null; joy = { x: 0, y: 0 }; jk.style.transform = ""; });
  function jmove(e) { const r = jb.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2), m = Math.min(1, Math.hypot(x, y)) / (Math.hypot(x, y) || 1); joy = { x: x * m, y: y * m }; jk.style.transform = `translate(${joy.x * 34}px,${joy.y * 34}px)`; }
  q(".gE").addEventListener("click", () => interact());
  hud.addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (!b) return; const g = b.dataset.g;
    if (g === "exit") exit(); if (g === "again") start(LV.n, true); if (g === "menu") menu(); if (g === "lv") start(+b.dataset.n);
    if (g === "full") { document.fullscreenElement ? document.exitFullscreen() : host.requestFullscreen?.().catch(() => {}); } });

  let near = null;
  function interact() { if (!active || mode !== "play" || st.quiz || st.over) return; if (near) near.go(); else toast("Acérquese a un punto marcado en amarillo."); }

  /* ---------- bucle ---------- */
  const tmp = new T.Vector3(), camPos = new T.Vector3(), look = new T.Vector3();
  let walk = 0;
  function tick(dt, t) {
    if (!active) return;
    conf.forEach((m, k) => { m.userData.v.y -= 6 * dt; m.position.addScaledVector(m.userData.v, dt); m.rotation.set(t * m.userData.r, t * 3, 0); if (m.position.y < 0) { scene.remove(m); conf.splice(k, 1); } });
    if (mode === "menu") { const a = t * 0.12; camera.position.set(0.5 + Math.sin(a) * 21, 15, 3.5 + Math.cos(a) * 17); camera.lookAt(0.5, 0.5, 3.5); blob.position.set(av.position.x, 0.025, av.position.z); pose(0); return; }
    growTick(performance.now());
    if (!st.over) { st.t = Math.round((performance.now() - st.t0) / 1000); q("#gTime").textContent = fmt(st.t); LV.tick && LV.tick(performance.now()); }
    // movimiento relativo a la cámara
    let f = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - joy.y, r = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;
    if (st.quiz || st.over) f = r = 0;
    let sp = 0;
    if (Math.hypot(f, r) > 0.05) {
      const dir = Math.atan2(r, f), ang = yaw + Math.PI - dir; sp = (keys.shift ? 5.2 : 2.8) * Math.min(1, Math.hypot(f, r));
      av.position.x += Math.sin(ang) * sp * dt; av.position.z += Math.cos(ang) * sp * dt; collide(av.position);
      let d = ang - av.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); av.rotation.y += d * Math.min(1, dt * 12);
      walk += dt * sp * 3.2;
    } else walk *= 0.85;
    pose(sp);
    blob.position.set(av.position.x, 0.025, av.position.z);
    // cámara de tercera persona: si un equipo tapa al técnico, sube por encima; si aún tapa, se acerca
    const blocked = (dx, hy, dz) => { for (let u = 0.15; u <= 1.001; u += 0.05) { const x = av.position.x + dx * u, z = av.position.z + dz * u, y = 1.3 + (hy - 1.3) * u;
      if (OB.some(([x0, x1, z0, z1, h]) => x > x0 - 0.25 && x < x1 + 0.25 && z > z0 - 0.25 && z < z1 + 0.25 && y < h + 0.35)) return u; } return 0; };
    let best = null;
    for (const [d0, hy] of [[6.6, 3.9], [5.6, 5.4], [4.4, 6.6], [3.2, 7.4]]) { const d = d0 * zoom, dx = Math.sin(yaw) * d, dz = Math.cos(yaw) * d; if (!blocked(dx, hy, dz)) { best = [dx, hy * (0.7 + 0.3 * zoom), dz]; break; } }
    if (!best) { const dx = Math.sin(yaw) * 6.6 * zoom, dz = Math.cos(yaw) * 6.6 * zoom, u = Math.max(0.25, blocked(dx, 3.9, dz) - 0.08); best = [dx * u, Math.max(1.8, 3.9 * u), dz * u]; }
    tmp.set(...best); camPos.copy(av.position).add(tmp);
    camera.position.lerp(camPos, Math.min(1, dt * 6)); look.copy(av.position).setY(1.3); camera.lookAt(look);
    // punto de interacción más cercano y marcadores
    const A = st.over ? [] : LV.acts(cur()); near = null; let nd = 1.35;
    for (const a of A) { const d = Math.hypot(a.p.x - av.position.x, a.p.z - av.position.z); if (d < nd) { nd = d; near = a; } }
    q("#gPrompt").innerHTML = near ? `<kbd>E</kbd> ${near.txt || ""}` : ""; q("#gPrompt").hidden = !near;
    const goals = targets(); markers.forEach((m, i) => { m.visible = i < goals.length; if (m.visible) { m.position.set(goals[i].x, 0, goals[i].z); m.children[0].scale.setScalar(1 + 0.12 * Math.sin(t * 5)); m.children[2].position.y = 2.5 + 0.18 * Math.sin(t * 4); m.children[2].rotation.y = t * 2; } });
    drawMap(goals);
  }
  function pose(sp) {
    const sw = Math.sin(walk) * 0.6 * Math.min(1, sp / 2.8 + 0.15), carry = !!(st && st.carry);
    legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
    legs[0].userData.kn.rotation.x = Math.max(0, -Math.sin(walk)) * 0.9 * Math.min(1, sp); legs[1].userData.kn.rotation.x = Math.max(0, Math.sin(walk)) * 0.9 * Math.min(1, sp);
    arms[0].rotation.x = carry ? -0.75 : -sw * 0.8; arms[1].rotation.x = carry ? -0.75 : sw * 0.8;
    arms.forEach((a) => (a.userData.el.rotation.x = carry ? -0.9 : -0.25 - Math.abs(sw) * 0.3));
    av.position.y = Math.abs(Math.sin(walk)) * 0.035 * Math.min(1, sp);
  }
  function targets() {
    if (!st || st.over || mode !== "play") return [];
    const k = cur(), w = LV.want(k);
    if (w && st.carry !== w) return [SRC[w]];
    return LV.tg(k).slice(0, 6);
  }
  function drawMap(goals) {
    const W = map.width, H = map.height, sx = W / (L.FX1 - L.FX0), sz = H / (L.FZ1 - L.FZ0), X = (x) => (x - L.FX0) * sx, Z = (z) => (z - L.FZ0) * sz;
    mctx.fillStyle = LV && LV.env === "night" ? "rgba(4,6,14,.85)" : "rgba(12,16,28,.78)"; mctx.fillRect(0, 0, W, H);
    mctx.fillStyle = "#7d8696"; for (const [x0, x1, z0, z1] of OB) mctx.fillRect(X(x0), Z(z0), (x1 - x0) * sx, (z1 - z0) * sz);
    if (st && st.sets) st.sets.forEach((s, i) => { mctx.fillStyle = { run: "#30d27c", sync: "#ffb22e", trip: "#ff4a3d", off: "#555a60" }[s.b]; mctx.fillRect(X(L.XS[i]) - 3, Z(L.ZG) - 3, 6, 6); });
    mctx.fillStyle = "#ffd23f"; for (const g of goals) { mctx.beginPath(); mctx.arc(X(g.x), Z(g.z), 3.5, 0, 7); mctx.fill(); }
    const px = X(av.position.x), pz = Z(av.position.z), a = av.rotation.y;
    mctx.fillStyle = "#4f8cff"; mctx.beginPath(); mctx.moveTo(px + Math.sin(a) * 7, pz + Math.cos(a) * 7); mctx.lineTo(px + Math.sin(a + 2.5) * 5, pz + Math.cos(a + 2.5) * 5); mctx.lineTo(px + Math.sin(a - 2.5) * 5, pz + Math.cos(a - 2.5) * 5); mctx.fill();
  }

  /* ---------- entrar y salir ---------- */
  function enter(n) {
    if (active) return; active = true;
    pl.orbit = false; pl.controls.enabled = false; world.visible = true; hud.hidden = false; host.classList.add("gaming");
    pl.hook = tick; showAll(true); if (n) start(n, true); else menu();
  }
  function exit() {
    if (!active) return; active = false; mode = "off"; if (st) st.over = true; pl.hook = null; av.visible = false; blob.visible = false; world.visible = false; hud.hidden = true; host.classList.remove("gaming");
    markers.forEach((m) => (m.visible = false)); torch.intensity = 0; pl.env("base"); conf.splice(0).forEach((m) => scene.remove(m));
    showAll(true); G.forEach((g) => (g.beacon.material.emissiveIntensity = 1));
    pl.orbit = true; pl.controls.enabled = true; pl.view("planta"); if (document.fullscreenElement) document.exitFullscreen();
    opts.onExit && opts.onExit();
  }
  // auto(): lleva al técnico al siguiente punto e interactúa (demostración y pruebas)
  function auto() { if (!active || mode !== "play" || st.over) return; if (st.quiz) { q("#gQuiz button[data-ok='1']").click(); return; } const g = targets()[0]; if (!g) return; av.position.set(g.x, 0, g.z); tick(0.016, 0); interact(); }
  return { enter, exit, auto, start: (n) => start(n, true), menu,
    plant: () => ({ sets: st.sets, total: st.sets.reduce((a, s) => a + (s.g52 === 1 ? s.kw : 0), 0), mscFail: st.queue ? st.queue[st.fi]?.k === "msc" && st.ph !== "wait" : false, f86: st.f86, f86bg: st.f86bg, r52: st.r52 }),
    get level() { return LV && LV.n; }, get active() { return active; }, get started() { return !!(st && st.started); } };
};
