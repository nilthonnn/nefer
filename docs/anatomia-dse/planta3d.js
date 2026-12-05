/* Vista de planta: 4 grupos con su tablero DSE8610, barra común, DSE8660 con 52R a la red, SCADA y todas las conexiones.
   Unidades en metros. Disposición típica (S): grupos en fila, tableros al frente, celda de barra común detrás de los tableros. */
window.Planta3D = function (host, opts = {}) {
  const T = window.THREE;
  if (!T || !T.OrbitControls) throw new Error("Three.js no cargó");
  const W = host.clientWidth || 700, H = host.clientHeight || 520;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(W, H);
  renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(44, W / H, 0.1, 400);
  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.48; controls.minDistance = 6; controls.maxDistance = 70;
  const hemi = new T.HemisphereLight(0xf4f6ff, 0x9a9488, 0.8); scene.add(hemi);
  const sun = new T.DirectionalLight(0xffffff, 0.9); sun.position.set(-14, 26, 18); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 20, bottom: -20, near: 1, far: 80 }); scene.add(sun);
  /* texturas de lienzo: pasto, asfalto y concreto con juntas (sin descargar imágenes) */
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(7);
  function tex(base, amp, rep, extra) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const c = cv.getContext("2d");
    c.fillStyle = base; c.fillRect(0, 0, 256, 256); const im = c.getImageData(0, 0, 256, 256), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * amp; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    c.putImageData(im, 0, 0); extra && extra(c);
    const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(...rep); tx.encoding = T.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  const grassTx = tex("#6a8646", 46, [34, 26], (c) => { for (let k = 0; k < 900; k++) { c.fillStyle = rnd() > 0.5 ? "rgba(40,70,25,.35)" : "rgba(150,170,90,.3)"; c.fillRect(rnd() * 256, rnd() * 256, 1.5, 4 + rnd() * 5); } });
  const floor = new T.Mesh(new T.PlaneGeometry(220, 180), new T.MeshStandardMaterial({ map: grassTx, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; floor.receiveShadow = true; scene.add(floor);
  const asphTx = tex("#4b4e53", 34, [2, 14], (c) => { for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(200,200,200,${rnd() * 0.25})`; c.fillRect(rnd() * 256, rnd() * 256, 1, 1); } });
  const road = new T.Mesh(new T.PlaneGeometry(7, 70), new T.MeshStandardMaterial({ map: asphTx, roughness: 0.95 }));
  road.rotation.x = -Math.PI / 2; road.position.set(-5.5, -0.005, 15.3 + 35); road.receiveShadow = true; scene.add(road);
  const ring = new T.Mesh(new T.PlaneGeometry(42, 30), new T.MeshStandardMaterial({ map: tex("#55585d", 30, [6, 4]), roughness: 0.95 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0.5, -0.01, 3.5); ring.receiveShadow = true; scene.add(ring);
  /* losa de concreto, demarcación de pasillos, cerco y postes de luz */
  const concTx = tex("#b3b5b8", 16, [12, 8], (c) => { c.strokeStyle = "rgba(90,92,96,.55)"; c.lineWidth = 2; c.strokeRect(1, 1, 254, 254); for (let k = 0; k < 40; k++) { c.fillStyle = `rgba(120,110,95,${rnd() * 0.12})`; c.beginPath(); c.arc(rnd() * 256, rnd() * 256, 4 + rnd() * 18, 0, 7); c.fill(); } });
  const slab = new T.Mesh(new T.BoxGeometry(36, 0.12, 24), new T.MeshStandardMaterial({ map: concTx, roughness: 0.9 }));
  slab.position.set(0.5, -0.04, 3.5); slab.receiveShadow = true; scene.add(slab);
  const paint = new T.MeshStandardMaterial({ color: 0xf2c40f, roughness: 0.7 });
  for (const [x0, x1, z] of [[-12.5, 12, -1.75], [-12.5, 12, 2.45], [-15, 15, 7.25], [-15, 15, 9.1]]) { const l = new T.Mesh(new T.BoxGeometry(x1 - x0, 0.012, 0.1), paint); l.position.set((x0 + x1) / 2, 0.03, z); l.receiveShadow = true; scene.add(l); }
  const fenceMat = new T.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.5, roughness: 0.4 });
  const FX0 = -17.5, FX1 = 18.5, FZ0 = -8.3, FZ1 = 15.3;
  for (let x = FX0; x <= FX1 + 0.01; x += 3) for (const z of [FZ0, FZ1]) { if (z === FZ1 && x > -8.4 && x < -2.6) continue; const p = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 2.2, 8), fenceMat); p.position.set(x, 1.1, z); scene.add(p); }
  for (let z = FZ0; z <= FZ1 + 0.01; z += 3) for (const x of [FX0, FX1]) { const p = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 2.2, 8), fenceMat); p.position.set(x, 1.1, z); scene.add(p); }
  const meshMat = new T.MeshStandardMaterial({ color: 0x9aa1a8, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false });
  for (const [w, x, z, ry] of [[FX1 - FX0, (FX0 + FX1) / 2, FZ0, 0], [-8.5 - FX0, (FX0 - 8.5) / 2, FZ1, 0], [FX1 + 2.5, (FX1 - 2.5) / 2, FZ1, 0], [FZ1 - FZ0, FX0, (FZ0 + FZ1) / 2, Math.PI / 2], [FZ1 - FZ0, FX1, (FZ0 + FZ1) / 2, Math.PI / 2]]) { const f = new T.Mesh(new T.PlaneGeometry(w, 2.1), meshMat); f.position.set(x, 1.05, z); f.rotation.y = ry; scene.add(f); }
  // portón de acceso con barrera a franjas
  const stripe = (() => { const cv = document.createElement("canvas"); cv.width = 128; cv.height = 8; const c = cv.getContext("2d"); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#111" : "#f2c40f"; c.fillRect(i * 16, 0, 16, 8); } const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; return tx; })();
  const bar = new T.Mesh(new T.BoxGeometry(5.6, 0.1, 0.1), new T.MeshStandardMaterial({ map: stripe, roughness: 0.5 })); bar.position.set(-8.4 + Math.cos(1.35) * 2.8, 1.0 + Math.sin(1.35) * 2.8, FZ1); bar.rotation.z = 1.35; bar.castShadow = true; scene.add(bar);
  const gpost = new T.Mesh(new T.BoxGeometry(0.3, 1.1, 0.3), new T.MeshStandardMaterial({ color: 0xf2c40f, roughness: 0.5 })); gpost.position.set(-8.4, 0.55, FZ1); scene.add(gpost);
  const lampMat = new T.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.6 }), poleLights = [];
  for (const [x, z] of [[FX0 + 0.6, FZ0 + 0.6], [FX1 - 0.6, FZ0 + 0.6], [FX0 + 0.6, FZ1 - 0.6], [FX1 - 0.6, FZ1 - 0.6]]) {
    const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.11, 7, 10), fenceMat); pole.position.set(x, 3.5, z); pole.castShadow = true; scene.add(pole);
    const arm = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.9), fenceMat); arm.position.set(x, 6.95, z - Math.sign(z - 3.5) * 0.4); scene.add(arm);
    const lamp = new T.Mesh(new T.BoxGeometry(0.7, 0.15, 0.35), lampMat); lamp.position.set(x, 7, z - Math.sign(z - 3.5) * 0.8); scene.add(lamp);
    const sl = new T.SpotLight(0xffe6b8, 0, 40, 0.95, 0.55, 1.2); sl.position.copy(lamp.position); sl.target.position.set(x * 0.35, 0, 3.5 + (z - 3.5) * 0.25); scene.add(sl, sl.target); poleLights.push(sl);
  }
  /* árboles bajos alrededor del cerco y lomas lejanas (se pierden en la niebla) */
  const trunkG = new T.CylinderGeometry(0.12, 0.18, 1.6, 7), leafG = new T.IcosahedronGeometry(1, 0), coneG = new T.ConeGeometry(1, 2.6, 7);
  const trunkM = new T.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 }), leafM = [0x3f6b34, 0x4d7a3a, 0x5a8540, 0x35602f].map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true }));
  for (let k = 0; k < 70; k++) {
    const a = rnd() * Math.PI * 2, dd = 4 + rnd() * 34, x = 0.5 + Math.cos(a) * (19 + dd), z = 3.5 + Math.sin(a) * (13 + dd * 0.8);
    if (Math.abs(x + 5.5) < 6 && z > 14) continue;
    const s = 0.8 + rnd() * 0.9, tg = new T.Group(); tg.position.set(x, 0, z); tg.scale.setScalar(s); tg.rotation.y = rnd() * 6;
    const tk = new T.Mesh(trunkG, trunkM); tk.position.y = 0.8; tk.castShadow = true; tg.add(tk);
    const lm = leafM[k % 4];
    if (k % 3) { for (const [dx, dy, r] of [[0, 2.3, 1.15], [0.5, 2.9, 0.8], [-0.45, 2.7, 0.85]]) { const l = new T.Mesh(leafG, lm); l.position.set(dx, dy, (dx * 0.6)); l.scale.setScalar(r); l.castShadow = true; tg.add(l); } }
    else { const c1 = new T.Mesh(coneG, lm); c1.position.y = 2.6; c1.castShadow = true; tg.add(c1); const c2 = new T.Mesh(coneG, lm); c2.position.y = 3.5; c2.scale.setScalar(0.7); tg.add(c2); }
    scene.add(tg);
  }
  const hillM = new T.MeshStandardMaterial({ color: 0x6f8a5c, roughness: 1, flatShading: true });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2 + 0.3, h = new T.Mesh(new T.SphereGeometry(1, 9, 6), hillM); h.position.set(Math.cos(a) * 95, -4, 3.5 + Math.sin(a) * 80); h.scale.set(26 + rnd() * 20, 10 + rnd() * 9, 20); scene.add(h); }
  /* cielo con degradé y estrellas (solo en el modo misión) */
  const skyU = { top: { value: new T.Color(0x5b8fd6) }, mid: { value: new T.Color(0xbcd6f0) }, bot: { value: new T.Color(0xe8eef2) } };
  const sky = new T.Mesh(new T.SphereGeometry(190, 32, 16), new T.ShaderMaterial({ uniforms: skyU, side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vp; void main(){ float h = vp.y; vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h*1.6,0.0,1.0),0.7)) : mix(mid, bot, clamp(-h*4.0,0.0,1.0)); gl_FragColor = vec4(c,1.0); }" }));
  sky.visible = false; sky.renderOrder = -1; scene.add(sky);
  const starG = new T.BufferGeometry(), sp = []; for (let k = 0; k < 700; k++) { const a = rnd() * Math.PI * 2, e = 0.08 + rnd() * 1.4; sp.push(Math.cos(a) * Math.cos(e) * 180, Math.sin(e) * 180, Math.sin(a) * Math.cos(e) * 180); }
  starG.setAttribute("position", new T.Float32BufferAttribute(sp, 3));
  const stars = new T.Points(starG, new T.PointsMaterial({ color: 0xffffff, size: 1.1, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85 })); stars.visible = false; scene.add(stars);
  /* humo del escape de cada grupo en marcha */
  const smokeTx = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"), g = c.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new T.CanvasTexture(cv); })();
  const M = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });
  const box = (w, h, d, mat, x, y, z, parent = scene) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const tube = (pts, r, mat) => { const c = new T.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new T.LineCurve3(new T.Vector3(...pts[i - 1]), new T.Vector3(...pts[i]))); const m = new T.Mesh(new T.TubeGeometry(c, 8 * pts.length, r, 8, false), mat); scene.add(m); m.userData.curve = c; return m; };
  const XS = [-9, -3, 3, 9], ZG = -3, ZP = 3.2, ZB = 6.2;
  const labels = [];
  const label = (html, pos, cls = "") => { const d = document.createElement("div"); d.className = "plabel " + cls; d.innerHTML = html; host.appendChild(d); labels.push({ d, p: new T.Vector3(...pos) }); return d; };

  /* textura del frente del DSE (pequeña) */
  function dseFace() {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 200; const c = cv.getContext("2d");
    const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding;
    return { tx, draw(lines, bg) { c.fillStyle = "#16181b"; c.fillRect(0, 0, 256, 200); c.fillStyle = bg; c.fillRect(18, 18, 160, 100);
      c.fillStyle = "#f4f6ff"; c.font = "600 24px monospace"; lines.forEach((l, i) => c.fillText(l, 26, 50 + i * 30));
      for (let i = 0; i < 8; i++) { c.fillStyle = i === 0 ? "#d33a2f" : i === 5 ? "#2fbf71" : "#2b3038"; c.fillRect(18 + i * 28, 150, 22, 22); }
      c.fillStyle = "#2b3038"; c.fillRect(196, 40, 40, 60); tx.needsUpdate = true; } };
  }

  /* grupos */
  const G = XS.map((x, i) => {
    const g = new T.Group(); g.name = `G${i + 1}_GRUPO`; g.position.set(x, 0, ZG); scene.add(g);
    box(5.2, 0.3, 1.9, M(0x2b2e33), 0, 0, 0, g); // bastidor
    const eng = box(2.5, 1.5, 1.4, M(0xd9a520, { roughness: 0.45 }), -0.7, 0.3, 0, g); // motor
    box(2.3, 0.35, 1.2, M(0x3a3d42), -0.7, 1.8, 0, g); // tapa de válvulas
    const alt = new T.Mesh(new T.CylinderGeometry(0.72, 0.72, 1.4, 32), M(0x4b5563, { metalness: 0.4 })); alt.rotation.z = Math.PI / 2; alt.position.set(1.3, 1.1, 0); alt.castShadow = true; g.add(alt);
    box(0.35, 2.0, 1.8, M(0x30343a), -2.3, 0.3, 0, g); // radiador
    const stack = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 1.2, 16), M(0x8b8f96, { metalness: 0.6 })); stack.position.set(-0.4, 2.7, 0.3); g.add(stack);
    const puffs = []; for (let k = 0; k < 14; k++) { const s = new T.Sprite(new T.SpriteMaterial({ map: smokeTx, color: 0x8d9095, transparent: true, opacity: 0, depthWrite: false })); s.userData.life = k / 14; s.visible = false; scene.add(s); puffs.push(s); }
    box(0.5, 0.5, 0.35, M(0x1f2226), 0.6, 0.75, 0.86, g); // caja de bornes del alternador
    const ecu = box(0.4, 0.3, 0.12, M(0x1f2226), -1.2, 1.2, 0.76, g); // ECU
    // tablero del grupo
    const p = new T.Group(); p.name = `G${i + 1}_TABLERO_DSE8610`; p.position.set(x, 0, ZP); scene.add(p);
    box(1.0, 2.1, 0.6, M(0xe9eaec), 0, 0, 0, p);
    const face = dseFace(); const fm = new T.Mesh(new T.PlaneGeometry(0.44, 0.34), new T.MeshBasicMaterial({ map: face.tx, toneMapped: false }));
    fm.position.set(-0.15, 1.55, 0.305); p.add(fm);
    const beacon = new T.Mesh(new T.SphereGeometry(0.1, 16, 10), new T.MeshStandardMaterial({ color: 0x777777, emissive: 0, toneMapped: false })); beacon.position.set(0.3, 2.18, 0.1); p.add(beacon);
    const win = new T.Mesh(new T.PlaneGeometry(0.14, 0.1), new T.MeshBasicMaterial({ color: 0x30a46c, toneMapped: false })); win.position.set(0.25, 0.8, 0.305); p.add(win);
    // conexiones de este grupo
    const pw = tube([[x + 1.3, 0.05, ZG + 0.9], [x + 1.3, 0.05, ZP - 0.4], [x + 0.2, 0.05, ZP - 0.4], [x + 0.2, 0.4, ZP - 0.3]], 0.07, M(0x1b1d21)); // alternador → 52G (cable en canal)
    const pb = tube([[x + 0.2, 0.05, ZP + 0.3], [x + 0.2, 0.05, ZB - 0.6], [x + 0.2, 0.5, ZB - 0.45]], 0.07, M(0x1b1d21)); // 52G → barra común
    const j = tube([[x - 1.2, 1.35, ZG + 0.85], [x - 1.2, 0.12, ZG + 1.1], [x - 0.35, 0.12, ZP - 0.3], [x - 0.35, 0.6, ZP - 0.3]], 0.035, M(0xe57610, { emissive: 0, roughness: 0.5 })); // J1939
    const lab = label(`<b>G${i + 1}</b> · DSE8610 MKII<br><span>—</span>`, [x, 3.0, ZP]);
    return { g, p, fm, eng, beacon, win, face, pw, pb, j, lab, x, run: false, puffs };
  });

  /* barra común (celdas) con DSE8660 y red */
  const BX0 = -11, BX1 = 11.4, X86 = 12.6, ZT = 11, XL = -12.9, XD = -4, ZD = 11.5, XS1 = -11.6;
  box(BX1 - BX0, 2.2, 1.2, M(0xdfe1e4), (BX0 + BX1) / 2, 0, ZB);
  const busMat = M(0xc8834d, { metalness: 0.75, roughness: 0.3, emissive: 0x000000 });
  const busbars = [0, 1, 2].map((k) => box(BX1 - BX0 - 0.4, 0.08, 0.06, busMat, (BX0 + BX1) / 2, 2.25 + k * 0.14, ZB));
  label("<b>Barra común</b> 480 V · 60 Hz", [(BX0 + BX1) / 2 - 6, 2.9, ZB], "wide");
  const m8660 = new T.Group(); m8660.name = "DSE8660_52R"; m8660.position.set(X86, 0, ZB); scene.add(m8660);
  box(1.4, 2.2, 1.2, M(0xe9eaec), 0, 0, 0, m8660);
  const f86 = dseFace(); const f86m = new T.Mesh(new T.PlaneGeometry(0.44, 0.34), new T.MeshBasicMaterial({ map: f86.tx, toneMapped: false })); f86m.position.set(-0.3, 1.6, 0.61); m8660.add(f86m);
  const win52R = new T.Mesh(new T.PlaneGeometry(0.16, 0.12), new T.MeshBasicMaterial({ color: 0x30a46c, toneMapped: false })); win52R.position.set(0.3, 0.8, 0.61); m8660.add(win52R);
  label("<b>DSE8660 MKII</b> · 52R a la red<br><span>abierto · isla</span>", [X86, 2.9, ZB]);
  tube([[BX1 - 0.2, 1.8, ZB], [X86 - 0.7, 1.8, ZB]], 0.08, M(0xc8834d, { metalness: 0.7 }));
  const tr = new T.Group(); tr.name = "T01_TRANSFORMADOR"; tr.position.set(X86, 0, ZT); scene.add(tr);
  box(1.8, 1.9, 1.4, M(0x5f7a64), 0, 0, 0, tr); for (let k = -3; k <= 3; k++) box(0.05, 1.4, 1.6, M(0x4f6854), k * 0.22, 0.2, 0, tr);
  [-0.5, 0, 0.5].forEach((dx) => { const b = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 0.5, 12), M(0x8a5a3a)); b.position.set(dx, 2.15, 0); tr.add(b); });
  label("<b>Red</b> 10 kV / 480 V (S)", [X86, 2.9, ZT]);
  tube([[X86, 0.6, ZB + 0.6], [X86, 0.06, ZB + 0.8], [X86, 0.06, ZT - 0.7], [X86, 0.6, ZT - 0.7]], 0.08, M(0x1b1d21));
  // carga
  const load = box(2.2, 1.6, 1.4, M(0xb9c2cf), XL, 0, ZB); label("<b>Carga</b> 2730 kW · FP 0.958", [XL, 2.3, ZB]);
  tube([[BX0 + 0.2, 1.4, ZB], [XL + 1.1, 1.4, ZB]], 0.1, M(0xc8834d, { metalness: 0.7 }));
  // SCADA y switch
  const desk = new T.Group(); desk.name = "SCADA"; desk.position.set(XD, 0, ZD); scene.add(desk);
  box(1.8, 0.75, 0.8, M(0x8a8f98), 0, 0, 0, desk); box(0.9, 0.6, 0.06, M(0x111315), 0, 0.85, -0.2, desk);
  const scr = new T.Mesh(new T.PlaneGeometry(0.84, 0.52), new T.MeshBasicMaterial({ color: 0x1240e0, toneMapped: false })); scr.position.set(0, 1.15, -0.165); desk.add(scr);
  label("<b>SCADA</b> Modbus TCP", [XD, 2.1, ZD]);
  box(0.5, 0.3, 0.3, M(0x2a2e34), XS1, 2.3, ZP); label("switch N1", [XS1, 2.95, ZP], "small");
  // MSC (cadena) y Ethernet (estrella)
  const mscMat = () => M(0x3e63dd, { emissive: 0, toneMapped: false });
  const msc = [];
  for (let i = 0; i < 4; i++) {
    const a = [XS[i] + 0.4, 2.12, ZP], b = i < 3 ? [XS[i + 1] - 0.4, 2.12, ZP] : [X86 - 0.4, 2.25, ZB];
    const mid = i < 3 ? [[a[0], 2.45, ZP], [b[0], 2.45, ZP]] : [[a[0], 2.45, ZP], [a[0] + 2, 2.45, ZP], [X86 - 0.4, 2.45, ZB - 0.3]];
    msc.push(tube([a, ...mid, b], 0.035, mscMat()));
  }
  const eth = XS.map((x) => tube([[x - 0.3, 2.12, ZP - 0.15], [x - 0.3, 2.65, ZP - 0.15], [XS1, 2.65, ZP - 0.15], [XS1, 2.6, ZP]], 0.025, M(0x30a46c, { emissive: 0, toneMapped: false })));
  eth.push(tube([[X86, 2.2, ZB - 0.3], [X86, 2.8, ZB - 0.3], [XS1, 2.8, ZB - 0.3], [XS1, 2.6, ZP + 0.1]], 0.025, M(0x30a46c, { emissive: 0, toneMapped: false })));
  eth.push(tube([[XS1, 2.3, ZP], [XS1, 0.1, ZP], [XS1, 0.1, ZD], [XD, 0.1, ZD], [XD, 0.75, ZD]], 0.025, M(0x30a46c, { emissive: 0, toneMapped: false })));

  /* partículas de potencia: corren por los cables de cada grupo con 52G cerrado */
  const pMat = new T.MeshBasicMaterial({ color: 0xffa040, toneMapped: false });
  const parts = G.map((g) => { const arr = []; for (let k = 0; k < 6; k++) { const s = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), pMat); s.visible = false; scene.add(s); arr.push(s); } return arr; });
  const loadParts = []; for (let k = 0; k < 8; k++) { const s = new T.Mesh(new T.SphereGeometry(0.1, 8, 6), pMat); scene.add(s); loadParts.push(s); }
  const loadCurve = new T.LineCurve3(new T.Vector3(BX0 + 0.2, 1.4, ZB), new T.Vector3(XL + 1.1, 1.4, ZB));

  /* estado */
  let S = null;
  const COLB = { run: 0x30d27c, sync: 0xffb22e, trip: 0xff4a3d, off: 0x555a60 };
  function update(state) {
    S = state;
    state.sets.forEach((s, i) => {
      const g = G[i];
      g.beacon.material.color.set(COLB[s.b]); g.beacon.material.emissive.set(COLB[s.b]); g.beacon.material.emissiveIntensity = s.b === "off" ? 0 : 1;
      g.win.material.color.set([0x30a46c, 0xe5484d, 0xf2c40f][s.g52]);
      g.run = s.rpm > 300; g.kw = s.kw; g.g52 = s.g52;
      g.j.material.emissive.set(g.run ? 0xe57610 : 0); g.j.material.emissiveIntensity = g.run ? 0.6 : 0;
      g.lab.innerHTML = `<b>G${i + 1}</b> · DSE8610 MKII${i === 0 ? " · <i>simulado</i>" : ""}<br><span class="${s.warn ? "w" : ""}">${s.txt}</span>`;
      g.face.draw(s.scr, s.b === "trip" ? "#5a1714" : "#173a8f");
    });
    msc.forEach((m, i) => { const ok = !(i === 0 && state.mscFail); m.material.color.set(ok ? 0x3e63dd : 0xff4a3d); m.userData.ok = ok; });
    f86.draw(state.f86 || ["BARRA OK", `${state.total.toFixed(0)} kW`, "52R abierto"], state.f86bg || "#173a8f");
    win52R.material.color.set(state.r52 ? 0xe5484d : 0x30a46c);
  }

  /* cámara */
  const VIEWS = { planta: [[0.5, 26, 32], [0.5, -1, 4]], grupos: [[-1, 7.5, 13], [0, 1.2, 0]], barra: [[6, 7, 20], [8, 1.2, 7.5]], com: [[-3, 9, 14], [-2, 2.2, 3]] };
  let fly = null;
  function view(n, ms = 900) { const [p, t] = VIEWS[n] || VIEWS.planta; fly = { a: camera.position.clone(), b: new T.Vector3(...p), ta: controls.target.clone(), tb: new T.Vector3(...t), t0: performance.now(), ms }; }
  camera.position.set(...VIEWS.planta[0]); controls.target.set(...VIEWS.planta[1]);

  /* selección: tocar un tablero de grupo abre su vista detallada */
  const ray = new T.Raycaster(), ptr = new T.Vector2(); let down = null;
  renderer.domElement.addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]));
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (!api.orbit || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = renderer.domElement.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera); const hit = ray.intersectObjects(scene.children, true)[0]; if (!hit) return;
    let o = hit.object; while (o.parent && o.parent !== scene) o = o.parent;
    const i = G.findIndex((g) => g.g === o || g.beacon.parent === o); if (i >= 0 && opts.onSet) opts.onSet(i);
    if (o === m8660 && opts.onPart) opts.onPart("8660");
  });

  let visible = true, prev = 0;
  const v = new T.Vector3();
  /* ambiente: base (página), día, atardecer y noche */
  const ENV = {
    base: { sky: 0, hemi: [0xf4f6ff, 0x9a9488, 0.8], sun: [0xffffff, 0.9, [-14, 26, 18]], fog: null, exp: 1 },
    day: { sky: [0x4f86d0, 0xb9d4ef, 0xdfe8ee], hemi: [0xeaf2ff, 0x7a7462, 0.62], sun: [0xfff2dc, 1.0, [-14, 26, 18]], fog: [0xc5d8ea, 45, 150], exp: 0.72 },
    dusk: { sky: [0x3a3f7a, 0xf09a62, 0xf6c48e], hemi: [0xffc89a, 0x3a3048, 0.42], sun: [0xff8a40, 1.1, [-30, 8, 6]], fog: [0xc98670, 35, 130], exp: 0.74 },
    night: { sky: [0x02040b, 0x0b1430, 0x141c34], hemi: [0x5468a0, 0x101418, 0.12], sun: [0x9fb4ff, 0.16, [16, 30, -10]], fog: [0x0a1022, 22, 95], exp: 0.95 },
  };
  function env(n) {
    const e = ENV[n] || ENV.base; sky.visible = !!e.sky; stars.visible = n === "night";
    if (e.sky) { skyU.top.value.set(e.sky[0]); skyU.mid.value.set(e.sky[1]); skyU.bot.value.set(e.sky[2]); }
    hemi.color.set(e.hemi[0]); hemi.groundColor.set(e.hemi[1]); hemi.intensity = e.hemi[2];
    sun.color.set(e.sun[0]); sun.intensity = e.sun[1]; sun.position.set(...e.sun[2]);
    scene.fog = e.fog ? new T.Fog(...e.fog) : null; scene.background = e.fog ? new T.Color(e.fog[0]) : null; renderer.toneMappingExposure = e.exp;
    lights(n === "night");
  }
  function lights(on) { poleLights.forEach((l) => (l.intensity = on ? 2.6 : 0)); lampMat.emissiveIntensity = on ? 1.6 : n0(); }
  const n0 = () => (sky.visible && stars.visible ? 0.03 : 0.6);
  const api = { update, view, env, lights, scene, camera, controls, renderer, host, G, msc, eth, m8660, tr, desk, hook: null, orbit: true,
    L: { XS, ZG, ZP, ZB, X86, ZT, XL, XD, ZD, XS1, BX0, BX1, FX0, FX1, FZ0, FZ1 } };
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (prev || now)) / 1000); prev = now;
    if (!visible || host.hidden || !S) return;
    if (api.hook) api.hook(dt, now / 1000);
    if (fly && api.orbit) { const k = Math.min(1, (now - fly.t0) / fly.ms), e = 1 - (1 - k) ** 3; camera.position.lerpVectors(fly.a, fly.b, e); controls.target.lerpVectors(fly.ta, fly.tb, e); if (k >= 1) fly = null; }
    const t = now / 1000;
    G.forEach((g, i) => {
      g.eng.position.y = 0.3 + 0.75 + (g.run ? Math.sin(t * 90 + i) * 0.006 : 0);
      const on = g.g52 === 1 && g.kw > 1, sp = 0.15 + (g.kw / 910) * 0.5;
      parts[i].forEach((s, k) => { s.visible = on; if (!on) return; const u = (t * sp + k / 6) % 1; const c = u < 0.62 ? g.pw.userData.curve : g.pb.userData.curve; s.position.copy(c.getPointAt(u < 0.62 ? u / 0.62 : (u - 0.62) / 0.38)); });
    });
    G.forEach((g, i) => g.puffs.forEach((s) => { const u = (s.userData.life += dt * 0.35) % 1; s.userData.life = u; s.visible = g.run;
      if (!g.run) return; s.position.set(g.x - 0.4 + u * 1.6 + Math.sin(t + i) * 0.1, 3.35 + u * 3.2, ZG + 0.3 + u * 0.5); s.scale.setScalar(0.35 + u * 2.2); s.material.opacity = 0.32 * (1 - u) * Math.min(1, u * 8); }));
    loadParts.forEach((s, k) => { s.visible = S.total > 1; s.position.copy(loadCurve.getPointAt((t * 0.35 + k / 8) % 1)); });
    busMat.emissive.set(S.total > 1 ? 0xff8a1e : 0); busMat.emissiveIntensity = 0.15 + 0.1 * Math.sin(t * 3);
    msc.forEach((m) => { m.material.emissive.set(m.userData.ok ? 0x3e63dd : 0xff4a3d); m.material.emissiveIntensity = m.userData.ok ? 0.4 + 0.4 * Math.sin(t * 6) : 0.8 * (Math.sin(t * 8) > 0); });
    eth.forEach((m, k) => { m.material.emissive.set(0x30a46c); m.material.emissiveIntensity = 0.3 + 0.3 * Math.sin(t * 4 + k); });
    if (api.orbit) controls.update(); renderer.render(scene, camera);
    const w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
    for (const l of labels) { v.copy(l.p).project(camera); const vis = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; l.d.style.display = vis ? "" : "none"; if (vis) l.d.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px,${(-v.y * 0.5 + 0.5) * h}px) translate(-50%,-100%)`; }
  }
  requestAnimationFrame(frame);
  new IntersectionObserver((en) => (visible = en[en.length - 1].isIntersecting)).observe(host);
  new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }).observe(host);
  return api;
};
