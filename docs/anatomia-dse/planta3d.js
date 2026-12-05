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
  sun.shadow.mapSize.set(matchMedia("(pointer:coarse)").matches ? 2048 : 4096, matchMedia("(pointer:coarse)").matches ? 2048 : 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.025; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 20, bottom: -20, near: 1, far: 80 }); scene.add(sun);
  /* texturas de lienzo: pasto, asfalto y concreto con juntas (sin descargar imágenes) */
  const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(7);
  function canvasTx0(w, h, draw) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h); return new T.CanvasTexture(cv); }
  function tex(base, amp, rep, extra) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const c = cv.getContext("2d");
    c.fillStyle = base; c.fillRect(0, 0, 256, 256); const im = c.getImageData(0, 0, 256, 256), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * amp; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    c.putImageData(im, 0, 0); extra && extra(c);
    const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(...rep); tx.encoding = T.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  // relieve: campo de alturas con ruido + manchas, convertido a mapa normal (canal lineal)
  function hfield(n, blobs, grain, seed) { const r = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(seed), h = new Float32Array(n * n);
    for (let i = 0; i < h.length; i++) h[i] = (r() - 0.5) * grain;
    for (let k = 0; k < blobs; k++) { const cx = r() * n, cy = r() * n, rr = 1 + r() * n * 0.06, a = (r() - 0.6) * 1.4; for (let y = -rr * 2; y <= rr * 2; y++) for (let x = -rr * 2; x <= rr * 2; x++) { const d = (x * x + y * y) / (rr * rr); if (d < 4) { const X = (Math.floor(cx + x) + n) % n, Y = (Math.floor(cy + y) + n) % n; h[Y * n + X] += a * Math.exp(-d * 1.5); } } }
    return h; }
  function nrmTx(n, blobs, grain, seed, rep, k = 1) { const h = hfield(n, blobs, grain, seed), cv = document.createElement("canvas"); cv.width = cv.height = n; const c = cv.getContext("2d"), im = c.createImageData(n, n), d = im.data;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * k, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * k, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255; }
    c.putImageData(im, 0, 0); const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(...rep); tx.anisotropy = 4; return tx; }
  const concN = nrmTx(128, 60, 0.35, 11, [12, 8], 1.2), paintN = nrmTx(64, 0, 0.5, 5, [3, 3], 0.6), stoneN = nrmTx(64, 30, 0.6, 3, [2, 1], 1.4);
  // rugosidad de la losa: zonas pulidas por el tránsito y charcos secos que reflejan el cielo
  const concR = canvasTx0(256, 256, (c) => { c.fillStyle = "#e6e6e6"; c.fillRect(0, 0, 256, 256); for (let k = 0; k < 26; k++) { const x = rnd() * 256, y = rnd() * 256, r = 8 + rnd() * 34, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(70,70,70,${0.4 + rnd() * 0.5})`); g.addColorStop(1, "rgba(70,70,70,0)"); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } });
  concR.wrapS = concR.wrapT = T.RepeatWrapping; concR.repeat.set(3, 2);
  const grassTx = tex("#6a8646", 46, [34, 26], (c) => { for (let k = 0; k < 900; k++) { c.fillStyle = rnd() > 0.5 ? "rgba(40,70,25,.35)" : "rgba(150,170,90,.3)"; c.fillRect(rnd() * 256, rnd() * 256, 1.5, 4 + rnd() * 5); } });
  const floor = new T.Mesh(new T.PlaneGeometry(220, 180), new T.MeshStandardMaterial({ map: grassTx, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; floor.receiveShadow = true; scene.add(floor);
  const asphTx = tex("#4b4e53", 34, [2, 14], (c) => { for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(200,200,200,${rnd() * 0.25})`; c.fillRect(rnd() * 256, rnd() * 256, 1, 1); } });
  const road = new T.Mesh(new T.PlaneGeometry(7, 70), new T.MeshStandardMaterial({ map: asphTx, normalMap: stoneN, normalScale: new T.Vector2(0.5, 0.5), roughness: 0.95 }));
  road.rotation.x = -Math.PI / 2; road.position.set(-5.5, -0.005, 15.3 + 35); road.receiveShadow = true; scene.add(road);
  const ring = new T.Mesh(new T.PlaneGeometry(42, 30), new T.MeshStandardMaterial({ map: tex("#55585d", 30, [6, 4]), roughness: 0.95 }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0.5, -0.01, 3.5); ring.receiveShadow = true; scene.add(ring);
  /* losa de concreto, demarcación de pasillos, cerco y postes de luz */
  const concTx = tex("#b3b5b8", 16, [12, 8], (c) => { c.strokeStyle = "rgba(90,92,96,.55)"; c.lineWidth = 2; c.strokeRect(1, 1, 254, 254); for (let k = 0; k < 40; k++) { c.fillStyle = `rgba(120,110,95,${rnd() * 0.12})`; c.beginPath(); c.arc(rnd() * 256, rnd() * 256, 4 + rnd() * 18, 0, 7); c.fill(); } });
  const slab = new T.Mesh(new T.BoxGeometry(36, 0.12, 24), new T.MeshStandardMaterial({ map: concTx, normalMap: concN, normalScale: new T.Vector2(0.6, 0.6), roughnessMap: concR, roughness: 0.95 }));
  slab.position.set(0.5, -0.04, 3.5); slab.receiveShadow = true; scene.add(slab);
  const paint = new T.MeshStandardMaterial({ color: 0xf2c40f, roughness: 0.7 });
  for (const [x0, x1, z] of [[-12.5, 12, -1.75], [-12.5, 12, 2.45], [-15, 15, 7.25], [-15, 15, 9.1]]) { const l = new T.Mesh(new T.BoxGeometry(x1 - x0, 0.012, 0.1), paint); l.position.set((x0 + x1) / 2, 0.03, z); l.receiveShadow = true; scene.add(l); }
  const fenceMat = new T.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.5, roughness: 0.4 });
  const FX0 = -17.5, FX1 = 18.5, FZ0 = -8.3, FZ1 = 15.3;
  for (let x = FX0; x <= FX1 + 0.01; x += 3) for (const z of [FZ0, FZ1]) { if (z === FZ1 && x > -8.4 && x < -2.6) continue; const p = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 2.2, 8), fenceMat); p.position.set(x, 1.1, z); scene.add(p); }
  for (let z = FZ0; z <= FZ1 + 0.01; z += 3) for (const x of [FX0, FX1]) { const p = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 2.2, 8), fenceMat); p.position.set(x, 1.1, z); scene.add(p); }
  const linkTx = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"); c.strokeStyle = "rgba(205,210,215,1)"; c.lineWidth = 2.2;
    for (let k = -64; k <= 128; k += 16) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 64, 64); c.stroke(); c.beginPath(); c.moveTo(k, 64); c.lineTo(k + 64, 0); c.stroke(); }
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; })();
  const linkMat = (w, h) => { const m = new T.MeshStandardMaterial({ map: linkTx.clone(), color: 0xaab1b8, metalness: 0.6, roughness: 0.45, transparent: true, side: T.DoubleSide, depthWrite: false }); m.map.needsUpdate = true; m.map.repeat.set(w / 0.24, h / 0.24); return m; };
  const meshMat = { isProxy: true };
  for (const [w, x, z, ry] of [[FX1 - FX0, (FX0 + FX1) / 2, FZ0, 0], [-8.5 - FX0, (FX0 - 8.5) / 2, FZ1, 0], [FX1 + 2.5, (FX1 - 2.5) / 2, FZ1, 0], [FZ1 - FZ0, FX0, (FZ0 + FZ1) / 2, Math.PI / 2], [FZ1 - FZ0, FX1, (FZ0 + FZ1) / 2, Math.PI / 2]]) { const r = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, w, 8), fenceMat); r.rotation.z = Math.PI / 2; r.rotation.y = ry; r.position.set(x, 2.12, z); scene.add(r); }
  for (const [w, x, z, ry] of [[FX1 - FX0, (FX0 + FX1) / 2, FZ0, 0], [-8.5 - FX0, (FX0 - 8.5) / 2, FZ1, 0], [FX1 + 2.5, (FX1 - 2.5) / 2, FZ1, 0], [FZ1 - FZ0, FX0, (FZ0 + FZ1) / 2, Math.PI / 2], [FZ1 - FZ0, FX1, (FZ0 + FZ1) / 2, Math.PI / 2]]) { const f = new T.Mesh(new T.PlaneGeometry(w, 2.1), linkMat(w, 2.1)); f.position.set(x, 1.05, z); f.rotation.y = ry; scene.add(f); }
  // portón de acceso con barrera a franjas
  const stripe = (() => { const cv = document.createElement("canvas"); cv.width = 128; cv.height = 8; const c = cv.getContext("2d"); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#111" : "#f2c40f"; c.fillRect(i * 16, 0, 16, 8); } const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; return tx; })();
  const bar = new T.Mesh(new T.BoxGeometry(5.6, 0.1, 0.1), new T.MeshStandardMaterial({ map: stripe, roughness: 0.5 })); bar.position.set(-8.4 + Math.cos(1.35) * 2.8, 1.0 + Math.sin(1.35) * 2.8, FZ1); bar.rotation.z = 1.35; bar.castShadow = true; scene.add(bar);
  const gpost = new T.Mesh(new T.BoxGeometry(0.3, 1.1, 0.3), new T.MeshStandardMaterial({ color: 0xf2c40f, roughness: 0.5 })); gpost.position.set(-8.4, 0.55, FZ1); scene.add(gpost);
  const lampMat = new T.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 0.6 }), poleLights = [], lampGlows = [];
  for (const [x, z] of [[FX0 + 0.6, FZ0 + 0.6], [FX1 - 0.6, FZ0 + 0.6], [FX0 + 0.6, FZ1 - 0.6], [FX1 - 0.6, FZ1 - 0.6]]) {
    const pole = new T.Mesh(new T.CylinderGeometry(0.08, 0.11, 7, 10), fenceMat); pole.position.set(x, 3.5, z); pole.castShadow = true; scene.add(pole);
    const arm = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.9), fenceMat); arm.position.set(x, 6.95, z - Math.sign(z - 3.5) * 0.4); scene.add(arm);
    const lamp = new T.Mesh(new T.BoxGeometry(0.7, 0.15, 0.35), lampMat); lamp.position.set(x, 7, z - Math.sign(z - 3.5) * 0.8); scene.add(lamp);
    lampGlows.push(lamp);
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
  { const tg = new T.ConeGeometry(0.07, 0.32, 4); tg.translate(0, 0.14, 0); const n = matchMedia("(pointer:coarse)").matches ? 1200 : 3000, im = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), n), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color();
    let k = 0; while (k < n) { const x = -40 + rnd() * 81, z = -30 + rnd() * 72; if (x > FX0 - 0.4 && x < FX1 + 0.4 && z > FZ0 - 0.4 && z < FZ1 + 0.4) continue; if (Math.abs(x + 5.5) < 3.8 && z > 14) continue;
      const s = 0.6 + rnd() * 1.3; e.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5); q.setFromEuler(e); m4.compose(new T.Vector3(x, 0, z), q, new T.Vector3(s, s * (0.45 + rnd() * 0.5), s)); im.setMatrixAt(k, m4); im.setColorAt(k, col.setHSL(0.24 + rnd() * 0.05, 0.45 + rnd() * 0.15, 0.16 + rnd() * 0.1)); k++; }
    im.receiveShadow = true; scene.add(im); }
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
  // aristas redondeadas (RoundedBoxGeometry): la luz marca los cantos como en una chapa doblada
  const geoBox = (w, h, d) => { const r = Math.min(w, h, d); return T.RoundedBoxGeometry && r > 0.03 ? new T.RoundedBoxGeometry(w, h, d, 2, Math.min(0.022, r * 0.12)) : new T.BoxGeometry(w, h, d); };
  const glowTx = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 64; const c = cv.getContext("2d"), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new T.CanvasTexture(cv); })();
  const glow = (color, size, parent, x = 0, y = 0, z = 0) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glowTx, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 })); s.scale.setScalar(size); s.position.set(x, y, z); parent.add(s); return s; };
  const canvasTx = (w, h, draw) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h); const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; tx.anisotropy = 4; return tx; };
  const signTx = canvasTx(128, 112, (c) => { c.fillStyle = "#f2c40f"; c.beginPath(); c.moveTo(64, 6); c.lineTo(122, 106); c.lineTo(6, 106); c.closePath(); c.fill(); c.lineWidth = 7; c.strokeStyle = "#111"; c.stroke(); c.fillStyle = "#111"; c.beginPath(); c.moveTo(70, 34); c.lineTo(50, 72); c.lineTo(64, 72); c.lineTo(56, 96); c.lineTo(80, 60); c.lineTo(66, 60); c.lineTo(74, 34); c.fill(); });
  const sign = (parent, x, y, z, ry = 0, s = 0.22) => { const m = new T.Mesh(new T.PlaneGeometry(s, s * 0.875), new T.MeshStandardMaterial({ map: signTx, transparent: true, alphaTest: 0.3, roughness: 0.5 })); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };
  lampGlows.forEach((l, k) => (lampGlows[k] = glow(0xfff0c8, 2.4, scene, l.position.x, l.position.y - 0.15, l.position.z)));
  const box = (w, h, d, mat, x, y, z, parent = scene) => { const m = new T.Mesh(geoBox(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const tube = (pts, r, mat) => { const c = new T.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new T.LineCurve3(new T.Vector3(...pts[i - 1]), new T.Vector3(...pts[i]))); const m = new T.Mesh(new T.TubeGeometry(c, 8 * pts.length, r, 8, false), mat); scene.add(m); m.userData.curve = c; return m; };
  const XS = [-9, -3, 3, 9], ZG = -3, ZP = 3.2, ZB = 6.2;
  const labels = [];
  const label = (html, pos, cls = "") => { const d = document.createElement("div"); d.className = "plabel " + cls; d.innerHTML = html; host.appendChild(d); labels.push({ d, p: new T.Vector3(...pos) }); return d; };

  /* ---------- frentes dibujados en lienzo (réplicas aproximadas, sin planos del fabricante) ---------- */
  // DSE8610 MKII / DSE8660 MKII: caja 245 × 184 mm (hoja de datos); 2 px por mm. Pantalla a color arriba a la izquierda,
  // navegación a la derecha, fila inferior de modos y de mando del interruptor. Posiciones exactas: aproximadas (S).
  function dseFace(kind = "8610") {
    const cv = document.createElement("canvas"); cv.width = 490; cv.height = 368; const c = cv.getContext("2d");
    const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; tx.anisotropy = 4;
    const rr = (x, y, w, h, r, f) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fillStyle = f; c.fill(); };
    const key = (x, y, w, h, sym, col = "#d9dde3") => { rr(x, y, w, h, 7, "#2a2e35"); rr(x + 2, y + 2, w - 4, h - 5, 6, "#353a43"); c.fillStyle = col; c.font = "700 20px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(sym, x + w / 2, y + h / 2); c.textAlign = "left"; c.textBaseline = "alphabetic"; };
    return { tx, draw(lines, bg, leds = {}) {
      rr(0, 0, 490, 368, 18, "#101215"); rr(8, 8, 474, 352, 14, "#1b1e23");
      c.fillStyle = "#8b93a0"; c.font = "600 15px sans-serif"; c.fillText(`DSE${kind} MKII`, 24, 34);
      // pantalla (≈ 4.3 in)
      rr(22, 46, 300, 178, 6, "#05070a"); rr(28, 52, 288, 166, 3, bg);
      c.fillStyle = "rgba(255,255,255,.12)"; c.fillRect(28, 52, 288, 26); c.fillStyle = "#f4f6ff"; c.font = "600 15px sans-serif"; c.fillText(kind === "8610" ? "Generador" : "Red / barra", 36, 70);
      c.font = "700 27px ui-monospace,monospace"; lines.forEach((l, i) => c.fillText(String(l).slice(0, 16), 36, 112 + i * 36));
      // LED de estado a la derecha de la pantalla
      [["Alarma", leds.alarm ? "#ff3b30" : "#3a1512"], ["Disponible", leds.ok ? "#30d27c" : "#123a22"], [kind === "8610" ? "52G cerrado" : "52R cerrado", leds.cb ? "#ff3b30" : "#3a1512"]].forEach(([t, col], i) => {
        c.beginPath(); c.arc(346, 70 + i * 34, 8, 0, 7); c.fillStyle = col; c.fill(); c.fillStyle = "#8b93a0"; c.font = "500 13px sans-serif"; c.fillText(t, 360, 75 + i * 34); });
      // cruz de navegación
      key(384, 170, 44, 34, "▲"); key(338, 206, 44, 34, "◀"); key(384, 206, 44, 34, "✓"); key(430, 206, 44, 34, "▶"); key(384, 242, 44, 34, "▼");
      // fila inferior: parar/rearmar, manual, auto, arrancar, abrir y cerrar interruptor, silenciar/prueba de lámparas
      const row = [["O", "#ff5a4d"], ["✋"], ["AUTO"], ["I", "#3fdc8a"], ["○—", "#ffb22e"], ["●—", "#3fdc8a"], ["🔇"]];
      row.forEach(([s, col], i) => key(22 + i * 64, 298, 56, 46, s, col));
      tx.needsUpdate = true; } };
  }
  // EMCP 4.4 en la caja de bornes del alternador: pantalla monocroma y teclado (réplica aproximada)
  function emcpFace() {
    const cv = document.createElement("canvas"); cv.width = 300; cv.height = 230; const c = cv.getContext("2d");
    c.fillStyle = "#1c1d20"; c.fillRect(0, 0, 300, 230); c.fillStyle = "#c9a400"; c.fillRect(0, 0, 300, 8);
    c.fillStyle = "#99a36a"; c.fillRect(20, 24, 170, 100); c.fillStyle = "#1c2410"; c.font = "700 17px monospace"; ["1800 RPM", "480 V 60.0Hz", "AUTO  RUN"].forEach((l, i) => c.fillText(l, 28, 52 + i * 26));
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { c.fillStyle = "#3a3d44"; c.fillRect(204 + k * 30, 28 + r * 32, 24, 24); }
    [["#d33a2f", "STOP"], ["#3b3f46", "MAN"], ["#2fbf71", "AUTO"]].forEach(([col, t], i) => { c.fillStyle = col; c.fillRect(22 + i * 62, 150, 52, 40); c.fillStyle = "#fff"; c.font = "600 12px sans-serif"; c.fillText(t, 28 + i * 62, 175); });
    c.fillStyle = "#c33"; c.beginPath(); c.arc(258, 172, 26, 0, 7); c.fill(); c.fillStyle = "#e8c000"; c.beginPath(); c.arc(258, 172, 32, 0, 7); c.lineWidth = 6; c.strokeStyle = "#e8c000"; c.stroke();
    const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; return tx;
  }
  // placa del grupo (datos de la placa EG088 del repositorio: C32 · SR5 armazón 1402)
  function plateTx() {
    const cv = document.createElement("canvas"); cv.width = 320; cv.height = 180; const c = cv.getContext("2d");
    c.fillStyle = "#d8d9d4"; c.fillRect(0, 0, 320, 180); c.strokeStyle = "#555"; c.lineWidth = 4; c.strokeRect(4, 4, 312, 172);
    c.fillStyle = "#222"; c.font = "700 20px sans-serif"; c.fillText("GENERATOR SET", 16, 32);
    c.font = "500 15px monospace"; ["Motor C32 · 1800 rpm", "Alternador SR5 · 1402", "Prime 910 kW · 1137 kVA", "480 V · 1368 A · 60 Hz", "FP 0.8 · 4 polos · clase H"].forEach((l, i) => c.fillText(l, 16, 58 + i * 23));
    const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; return tx;
  }
  const finTx = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 128; const c = cv.getContext("2d"); c.fillStyle = "#2b2e32"; c.fillRect(0, 0, 128, 128); c.fillStyle = "#16181b"; for (let x = 0; x < 128; x += 4) c.fillRect(x, 0, 2, 128); c.fillStyle = "rgba(0,0,0,.5)"; for (let y = 0; y < 128; y += 16) c.fillRect(0, y, 128, 2); const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(6, 6); return t; })();
  const louvTx = (() => { const cv = document.createElement("canvas"); cv.width = 64; cv.height = 128; const c = cv.getContext("2d"); c.fillStyle = "#e9ad00"; c.fillRect(0, 0, 64, 128); c.fillStyle = "#1a1b1d"; for (let y = 8; y < 128; y += 14) c.fillRect(6, y, 52, 6); const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; t.repeat.set(10, 1); return t; })();

  /* ---------- grupo electrógeno: motor C32 (V12) + alternador SR5 + EMCP 4.4, sobre bastidor ----------
     Dimensiones de la ficha comercial del grupo abierto C32 60 Hz: largo 4166–4387 mm, ancho 1684–2228 mm, alto 2162–2194 mm,
     peso seco 6668–7600 kg. Disposición: radiador al frente, motor, volante, alternador; turbos y filtros de aire hacia el alternador. */
  const grimeTx = (tone) => canvasTx(128, 128, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 128, 128); const g = c.createLinearGradient(0, 128, 0, 60); g.addColorStop(0, `rgba(${tone},.4)`); g.addColorStop(1, `rgba(${tone},0)`); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 18; k++) { const x = rnd() * 128, y = rnd() * 128, r = 4 + rnd() * 12, gg = c.createRadialGradient(x, y, 0, x, y, r); gg.addColorStop(0, `rgba(${tone},${0.04 + rnd() * 0.06})`); gg.addColorStop(1, `rgba(${tone},0)`); c.fillStyle = gg; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    c.strokeStyle = `rgba(${tone},.18)`; c.lineWidth = 3; c.strokeRect(0, 0, 128, 128); });
  const CATY = M(0xf0b000, { roughness: 0.42, metalness: 0.15, map: grimeTx("70,52,20"), normalMap: paintN, normalScale: new T.Vector2(0.12, 0.12) }), BLK = M(0x1c1e21, { roughness: 0.55 }), STEEL = M(0x9aa0a8, { metalness: 0.75, roughness: 0.32 }),
    HOT = M(0x6d6158, { metalness: 0.6, roughness: 0.5 }), ALU = M(0xc4c8cc, { metalness: 0.8, roughness: 0.28 }), RUB = M(0x111214, { roughness: 0.9 });
  const cyl = (r, l, mat, x, y, z, axis, parent, seg = 20) => { const m = new T.Mesh(new T.CylinderGeometry(r, r, l, seg), mat); if (axis === "x") m.rotation.z = Math.PI / 2; if (axis === "z") m.rotation.x = Math.PI / 2; m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const hose = (pts, r, mat, parent) => { const cu = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))); const m = new T.Mesh(new T.TubeGeometry(cu, 24, r, 8, false), mat); m.castShadow = true; parent.add(m); return m; };
  function genset(g) {
    // bastidor (dos largueros en C y travesaños) y aisladores
    for (const z of [-0.82, 0.82]) { box(4.3, 0.28, 0.14, BLK, 0, 0, z, g); box(4.3, 0.04, 0.3, BLK, 0, 0.24, z - Math.sign(z) * 0.08, g); for (let k = -3; k <= 3; k++) cyl(0.05, 0.16, M(0x050505), k * 0.6, 0.14, z * 1.09, "z", g, 10); }
    for (let k = -1; k <= 1; k++) box(0.12, 0.2, 1.6, BLK, k * 1.6, 0.04, 0, g);
    box(4.1, 0.03, 1.5, M(0x2a2c30), 0, 0.2, 0, g);
    // radiador con marco amarillo, panal y tanque superior; protección del ventilador
    const rad = new T.Group(); rad.position.set(-1.98, 0.28, 0); g.add(rad);
    box(0.26, 1.86, 1.9, CATY, 0, 0, 0, rad);
    const core = new T.Mesh(new T.PlaneGeometry(1.7, 1.6), new T.MeshStandardMaterial({ map: finTx, roughness: 0.8 })); core.rotation.y = -Math.PI / 2; core.position.set(-0.135, 0.94, 0); rad.add(core);
    box(0.3, 0.16, 1.4, CATY, 0.02, 1.86, 0, rad); cyl(0.06, 0.08, BLK, 0.05, 2.06, 0.5, null, rad);
    cyl(0.78, 0.18, BLK, 0.26, 0.98, 0, "x", rad, 28); cyl(0.7, 0.2, M(0x2a2c2f, { wireframe: true }), 0.3, 0.98, 0, "x", rad, 18);
    hose([[0.2, 1.75, -0.45], [0.55, 1.75, -0.4], [0.7, 1.55, -0.3]], 0.06, RUB, rad); hose([[0.2, 0.35, 0.5], [0.55, 0.35, 0.45], [0.7, 0.55, 0.35]], 0.065, RUB, rad);
    // motor C32: cárter, bloque, dos bancadas en V con tapas de balancines, múltiple de admisión con posenfriador
    const eng = new T.Group(); g.add(eng);
    box(1.95, 0.36, 0.95, CATY, -0.45, 0.28, 0, eng);             // cárter de aceite
    box(2.0, 0.72, 1.0, CATY, -0.45, 0.64, 0, eng);               // bloque
    box(0.25, 1.0, 1.15, CATY, -1.55, 0.5, 0, eng);               // tapa delantera / bomba de agua
    cyl(0.17, 0.12, STEEL, -1.72, 0.85, 0, "x", eng, 24);          // amortiguador de vibración
    for (const s of [-1, 1]) {
      const bank = new T.Group(); bank.position.set(-0.45, 1.36, s * 0.27); bank.rotation.x = -s * 0.52; eng.add(bank);
      box(1.9, 0.38, 0.46, CATY, 0, 0, 0, bank);                // culatas
      box(1.86, 0.12, 0.4, CATY, 0, 0.38, 0, bank);              // tapas de balancines
      for (let k = 0; k < 6; k++) cyl(0.025, 0.05, BLK, -0.78 + k * 0.31, 0.53, 0, null, bank, 8);
      hose([[-1.0, 1.25, s * 0.66], [-0.2, 1.3, s * 0.7], [0.55, 1.4, s * 0.62], [0.85, 1.75, s * 0.38]], 0.075, HOT, eng); // múltiple de escape
      for (let k = 0; k < 6; k++) cyl(0.04, 0.14, HOT, -1.2 + k * 0.31, 1.28, s * 0.6, "z", eng, 8);
      // filtros de combustible y aceite del lado de servicio
    }
    box(1.7, 0.2, 0.34, ALU, -0.5, 1.78, 0, eng);                 // múltiple de admisión / posenfriador
    for (const z of [0.5, 0.62]) cyl(0.055, 0.22, M(0xd8d8d0), -0.1 + (z - 0.5) * 2, 0.95, z, null, eng, 14); // filtros de combustible
    for (const x of [-1.0, -0.8]) cyl(0.07, 0.26, M(0xe8e3d4), x, 0.72, 0.6, null, eng, 14);                     // filtros de aceite
    cyl(0.09, 0.32, BLK, 0.42, 0.72, -0.5, "x", eng, 14);            // motor de arranque
    const ecm = box(0.4, 0.3, 0.07, BLK, -1.2, 0.98, 0.56, eng); for (let k = 0; k < 6; k++) box(0.36, 0.02, 0.02, M(0x34373c), -1.2, 1.0 + k * 0.045, 0.6, eng); // ECM ADEM (aletas)
    box(0.12, 0.06, 0.05, M(0x30343a), -1.2, 1.3, 0.56, eng);       // conector J1939 del ECM
    // turbos (2) y filtros de aire (2) hacia el alternador
    for (const s of [-1, 1]) {
      const tb = new T.Group(); tb.position.set(0.82, 1.82, s * 0.34); eng.add(tb);
      const tur = new T.Mesh(new T.TorusGeometry(0.13, 0.07, 10, 20), HOT); tur.rotation.y = Math.PI / 2; tur.position.x = -0.08; tb.add(tur);
      const cmp = new T.Mesh(new T.TorusGeometry(0.12, 0.06, 10, 20), ALU); cmp.rotation.y = Math.PI / 2; cmp.position.x = 0.12; tb.add(cmp);
      cyl(0.09, 0.3, STEEL, 0.02, 0, 0, "x", tb, 14);
      cyl(0.12, 0.28, HOT, -0.08, 0.2, 0, null, tb, 14);           // codo de salida de escape
      box(0.32, 0.03, 0.32, STEEL, -0.08, 0.33, 0, tb);            // brida de salida
      cyl(0.22, 0.6, BLK, 1.05, 1.98, s * 0.58, "z", g, 22);         // filtro de aire
      cyl(0.235, 0.06, M(0x3a3d42), 1.05, 1.98, s * 0.9, "z", g, 22);
      hose([[1.05, 1.98, s * 0.3], [0.95, 1.9, s * 0.25], [0.94, 1.82, s * 0.34]], 0.07, BLK, g);
    }
    // carcasa del volante y alternador SR5 (rejillas, patas, caja de bornes con EMCP 4.4 y placa)
    cyl(0.64, 0.26, CATY, 0.72, 1.04, 0, "x", g, 30);
    const alt = cyl(0.72, 1.3, new T.MeshStandardMaterial({ map: louvTx, roughness: 0.45, metalness: 0.1 }), 1.5, 1.04, 0, "x", g, 32);
    cyl(0.74, 0.08, CATY, 0.88, 1.04, 0, "x", g, 32); cyl(0.74, 0.08, CATY, 2.12, 1.04, 0, "x", g, 32); cyl(0.5, 0.06, BLK, 2.16, 1.04, 0, "x", g, 24);
    for (const x of [1.05, 1.95]) for (const z of [-0.55, 0.55]) box(0.18, 0.3, 0.2, CATY, x, 0.26, z, g);
    const tbx = box(0.72, 0.62, 0.62, CATY, 1.52, 1.55, 0.48, g);  // caja de bornes T1–T6 y CDVR
    const emcp = new T.Mesh(new T.PlaneGeometry(0.3, 0.23), new T.MeshBasicMaterial({ map: emcpFace(), toneMapped: false })); emcp.position.set(1.5, 1.72, 0.795); g.add(emcp);
    const plate = new T.Mesh(new T.PlaneGeometry(0.2, 0.11), new T.MeshStandardMaterial({ map: plateTx(), roughness: 0.4, metalness: 0.4 })); plate.position.set(1.3, 0.62, 0.62); plate.rotation.x = -0.9; g.add(plate);
    box(0.2, 0.2, 0.18, BLK, 1.52, 1.28, 0.86, g);                 // salida de cables al canal
    for (const x of [-2.05, 2.05]) for (const z of [-0.82, 0.82]) { const ey = new T.Mesh(new T.TorusGeometry(0.07, 0.022, 8, 16), BLK); ey.position.set(x, 0.36, z); g.add(ey); }   // cáncamos de izaje del bastidor
    for (const x of [0.86, 2.14]) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; cyl(0.018, 0.03, STEEL, x + (x < 1 ? -0.05 : 0.05), 1.04 + Math.sin(a) * 0.69, Math.cos(a) * 0.69, "x", g, 6); }   // pernos de las tapas
    cyl(0.012, 0.45, M(0xf2c40f), -0.7, 0.95, 0.52, null, g, 6); cyl(0.03, 0.03, M(0xf2c40f), -0.7, 1.19, 0.52, null, g, 10);   // varilla de nivel de aceite
    hose([[-1.2, 1.1, 0.6], [-0.6, 1.2, 0.62], [0.2, 1.12, 0.58], [0.9, 1.3, 0.55], [1.3, 1.5, 0.5]], 0.022, M(0x101113, { roughness: 0.8 }), g);   // mazo de cables del motor
    for (let k = 0; k < 4; k++) box(0.03, 0.04, 0.05, M(0x2a2c30), -0.9 + k * 0.6, 1.14 + (k === 2 ? -0.03 : 0.04), 0.6, g);   // abrazaderas
    // baterías 24 V (2 × 12 V) en el bastidor, junto al radiador
    for (const z of [-0.55, -0.2]) { box(0.5, 0.25, 0.22, M(0x16171a), -1.45, 0.24, z, g); cyl(0.025, 0.04, M(0xc0392b), -1.6, 0.51, z, null, g, 8); cyl(0.025, 0.04, M(0x222222), -1.3, 0.51, z, null, g, 8); }
    // tanque de combustible en la base (S): indicador de nivel y tapa de llenado del lado de servicio
    box(0.16, 0.2, 0.04, M(0xe8e8e8), 1.95, 0.05, 0.9, g); box(0.1, 0.1, 0.02, M(0x30a46c), 1.95, 0.1, 0.93, g); cyl(0.06, 0.08, BLK, 2.08, 0.3, 0.75, null, g, 12);
    // escape de la instalación (S): fuelles, colector, silenciador horizontal sobre soportes y cola con sombrerete
    const outs = [], bel = M(0x8e9298, { metalness: 0.85, roughness: 0.38 });
    for (const s of [-1, 1]) { const z = s * 0.34; for (let k = 0; k < 5; k++) cyl(0.125, 0.035, bel, 0.74, 2.3 + k * 0.05, z, null, g, 16); cyl(0.12, 0.55, STEEL, 0.74, 2.55, z, null, g, 16); }
    hose([[0.74, 2.8, -0.34], [0.74, 3.05, -0.2], [0.6, 3.2, 0]], 0.12, STEEL, g); hose([[0.74, 2.8, 0.34], [0.74, 3.05, 0.2], [0.6, 3.2, 0]], 0.12, STEEL, g);
    const sil = cyl(0.36, 2.3, M(0x5d6066, { metalness: 0.5, roughness: 0.55 }), 0.75, 3.35, 0, "x", g, 28);
    for (const x of [-0.42, 1.92]) { const cn = new T.Mesh(new T.CylinderGeometry(0.36, 0.14, 0.2, 28), sil.material); cn.rotation.z = x < 0 ? Math.PI / 2 : -Math.PI / 2; cn.position.set(x - Math.sign(x) * -0.02, 3.35, 0); cn.castShadow = true; g.add(cn); }
    for (const x of [0.1, 1.4]) { cyl(0.38, 0.05, STEEL, x, 3.35, 0, "x", g, 28); box(0.1, 3.52, 0.1, M(0x3d4249, { metalness: 0.4 }), x, -0.15, -1.12, g); box(0.08, 0.08, 1.12, M(0x3d4249, { metalness: 0.4 }), x, 2.95, -0.56, g); }
    hose([[2.0, 3.35, 0], [2.15, 3.4, 0], [2.18, 3.6, 0], [2.18, 4.35, 0]], 0.13, STEEL, g);
    const capm = new T.Mesh(new T.CylinderGeometry(0.02, 0.2, 0.1, 16), STEEL); capm.position.set(2.18, 4.42, 0.04); capm.rotation.x = 0.45; g.add(capm); outs.push([2.18, 4.5, 0], [2.18, 4.5, 0]);
    // manchas de aceite bajo el motor (desgaste de servicio)
    const stain = new T.Mesh(new T.CircleGeometry(0.5, 24), new T.MeshBasicMaterial({ map: smokeTx, color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })); stain.rotation.x = -Math.PI / 2; stain.position.set(-0.6, 0.205, 0.35); stain.scale.set(1.4, 0.8, 1); g.add(stain);
    // rótulo del grupo en la caja de bornes
    const stn = new T.Mesh(new T.PlaneGeometry(0.34, 0.2), new T.MeshStandardMaterial({ map: canvasTx(128, 76, (c) => { c.fillStyle = "#111"; c.font = "900 70px sans-serif"; c.fillText(g.name.slice(0, 2), 14, 66); }), transparent: true, roughness: 0.5 })); stn.position.set(1.52, 2.0, 0.795); g.add(stn);
    return { eng, ecm, alt, tbx, outs };
  }
  // tablero del grupo: sección de control (DSE8610 MKII, lámparas, selector, seta) + sección del 52G (2000 A, extraíble)
  const encM = M(0xd3d6da, { roughness: 0.45, map: grimeTx("90,88,80"), normalMap: paintN, normalScale: new T.Vector2(0.1, 0.1) });
  const ventTx = canvasTx(64, 64, (c) => { c.fillStyle = "#c9ccd0"; c.fillRect(0, 0, 64, 64); for (let y = 4; y < 64; y += 8) { c.fillStyle = "#24272b"; c.fillRect(4, y, 56, 4); c.fillStyle = "#eef0f2"; c.fillRect(4, y + 4, 56, 1); } });
  function panel(p, i) {
    box(1.3, 0.1, 0.62, BLK, 0, 0, 0, p);                                  // zócalo
    const enc = encM;
    box(1.3, 2.0, 0.6, enc, 0, 0.1, 0, p);
    box(0.012, 1.94, 0.01, M(0x8a8f96), -0.05, 0.13, 0.305, p);             // junta entre puertas
    for (const x of [-0.645, 0.645]) for (const y of [0.35, 1.05, 1.8]) cyl(0.012, 0.1, STEEL, x, y, 0.3, null, p, 8);   // bisagras
    for (const x of [-0.36, 0.3]) { const vt = new T.Mesh(new T.PlaneGeometry(0.34, 0.16), new T.MeshStandardMaterial({ map: ventTx, roughness: 0.6 })); vt.position.set(x, 0.32, 0.303); p.add(vt); }   // rejillas con filtro
    box(1.36, 0.04, 0.68, enc, 0, 2.1, 0, p);                               // techo con alero
    for (const x of [-0.55, 0.55]) { const ey = new T.Mesh(new T.TorusGeometry(0.035, 0.01, 6, 14), STEEL); ey.position.set(x, 2.18, 0); p.add(ey); }   // cáncamos
    for (const x of [-0.08, 0.6]) box(0.03, 0.16, 0.04, M(0x30343a, { metalness: 0.5 }), x, 1.0, 0.32, p);   // manijas
    const cut = new T.Mesh(new T.PlaneGeometry(0.222, 0.162), M(0x050505)); cut.position.set(-0.36, 1.58, 0.302); p.add(cut);   // recorte 220 × 160 mm (S)
    const face = dseFace("8610"); const fm = new T.Mesh(new T.PlaneGeometry(0.245, 0.184), new T.MeshBasicMaterial({ map: face.tx, toneMapped: false })); fm.position.set(-0.36, 1.58, 0.312); p.add(fm);
    const lampM = (c) => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.15, toneMapped: false });
    const lamps = [0x30a46c, 0xe5484d, 0xf2c40f].map((c, k) => { const l = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.03, 16), lampM(c)); l.rotation.x = Math.PI / 2; l.position.set(-0.48 + k * 0.08, 1.3, 0.315); p.add(l); l.userData.glow = glow(c, 0.075, p, l.position.x, 1.3, 0.34); cyl(0.03, 0.012, M(0x9aa0a8, { metalness: 0.8, roughness: 0.3 }), l.position.x, 1.3, 0.305, "z", p, 16); return l; });
    const sel = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.03, 16), M(0x1c1e21)); sel.rotation.x = Math.PI / 2; sel.position.set(-0.22, 1.3, 0.315); p.add(sel); box(0.012, 0.05, 0.012, M(0xeeeeee), -0.22, 1.28, 0.33, p);
    const es = new T.Mesh(new T.CylinderGeometry(0.045, 0.035, 0.05, 20), M(0xd1281f, { roughness: 0.3 })); es.rotation.x = Math.PI / 2; es.position.set(-0.36, 1.1, 0.33); p.add(es);
    const esb = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.012, 20), M(0xf2c40f)); esb.rotation.x = Math.PI / 2; esb.position.set(-0.36, 1.1, 0.307); p.add(esb);
    // frente del interruptor 52G (ACB) visto por la ventana de la puerta derecha
    box(0.5, 0.42, 0.04, M(0x2b2e33), 0.3, 0.75, 0.29, p);
    const win = new T.Mesh(new T.PlaneGeometry(0.1, 0.07), new T.MeshBasicMaterial({ color: 0x30a46c, toneMapped: false })); win.position.set(0.2, 1.0, 0.315); p.add(win);
    for (const [x, c] of [[0.36, 0x2fbf71], [0.44, 0xd33a2f]]) { const b = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 0.02, 14), M(c)); b.rotation.x = Math.PI / 2; b.position.set(x, 1.0, 0.315); p.add(b); }
    box(0.36, 0.08, 0.02, M(0x111315), 0.3, 0.8, 0.312, p);                // manija de carga del resorte
    // placa de identificación
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64; const c = cv.getContext("2d"); c.fillStyle = "#f4f4f0"; c.fillRect(0, 0, 256, 64); c.fillStyle = "#111"; c.font = "700 30px sans-serif"; c.fillText(`+G${i + 1}  -A1`, 14, 30); c.font = "500 16px sans-serif"; c.fillText("Control y 52G 2000 A · 480 V", 14, 54);
    const nt = new T.CanvasTexture(cv); nt.encoding = T.sRGBEncoding; const np = new T.Mesh(new T.PlaneGeometry(0.3, 0.075), new T.MeshBasicMaterial({ map: nt, toneMapped: false })); np.position.set(-0.3, 1.88, 0.31); p.add(np);
    sign(p, 0.3, 1.62, 0.312, 0, 0.16); sign(p, 0.652, 1.5, 0, Math.PI / 2, 0.2);
    const ext = new T.Group(); ext.position.set(0.95, 0, 0.12); p.add(ext);
    cyl(0.085, 0.5, M(0xc0141c, { roughness: 0.3 }), 0, 0.25, 0, null, ext, 18); cyl(0.04, 0.08, BLK, 0, 0.53, 0, null, ext, 10); box(0.1, 0.03, 0.03, BLK, 0.03, 0.57, 0, ext);
    hose([[0.04, 0.55, 0], [0.1, 0.45, 0.06], [0.09, 0.2, 0.08]], 0.012, BLK, ext);
    return { face, fm, win, lamps };
  }

  /* canaleta prefabricada: paredes de concreto, fondo oscuro y tapas de rejilla (una sí, una no, para ver los cables) */
  const gratTx = canvasTx(64, 64, (c) => { c.clearRect(0, 0, 64, 64); c.fillStyle = "#7d838b"; for (let k = 0; k < 64; k += 8) { c.fillRect(k, 0, 3, 64); } c.fillRect(0, 0, 64, 4); c.fillRect(0, 30, 64, 4); });
  gratTx.wrapS = gratTx.wrapT = T.RepeatWrapping;
  const trenchWall = M(0x9fa2a5, { roughness: 0.95 }), trenchBot = M(0x1d1e20, { roughness: 1 }), gratM = new T.MeshStandardMaterial({ map: gratTx, transparent: true, alphaTest: 0.4, metalness: 0.6, roughness: 0.5, side: T.DoubleSide });
  function trench(x0, z0, x1, z1) {
    const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = Math.abs(alongX ? x1 - x0 : z1 - z0) + 0.5, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, W = 0.5;
    const b = new T.Mesh(new T.PlaneGeometry(alongX ? L : W, alongX ? W : L), trenchBot); b.rotation.x = -Math.PI / 2; b.position.set(cx, 0.026, cz); b.receiveShadow = true; scene.add(b);
    for (const s of [-1, 1]) box(alongX ? L : 0.06, 0.1, alongX ? 0.06 : L, trenchWall, cx + (alongX ? 0 : s * (W / 2 + 0.03)), 0.02, cz + (alongX ? s * (W / 2 + 0.03) : 0));
    for (let u = -L / 2 + 0.35; u < L / 2 - 0.3; u += 1.4) { const gm = new T.Mesh(new T.PlaneGeometry(alongX ? 0.7 : W + 0.1, alongX ? W + 0.1 : 0.7), gratM); gm.rotation.x = -Math.PI / 2; gm.position.set(cx + (alongX ? u : 0), 0.125, cz + (alongX ? 0 : u)); gm.material.map.repeat.set(alongX ? 6 : 4, alongX ? 4 : 6); scene.add(gm); }
  }
  /* sombra de contacto: la luz del cielo no llega bajo los equipos; un degradé oscuro asienta cada pieza en el piso */
  const aoTx = canvasTx0(128, 128, (c) => { c.filter = "blur(14px)"; c.fillStyle = "#000"; c.fillRect(26, 26, 76, 76); });
  const ao = (w, d, x, z, y = 0.026, o = 0.55, parent = scene) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: aoTx, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 1; parent.add(m); return m; };
  /* grupos */
  const G = XS.map((x, i) => {
    box(4.9, 0.15, 2.45, M(0xa9abae, { roughness: 0.92, normalMap: concN, normalScale: new T.Vector2(0.5, 0.5) }), x, 0, ZG);   // losa del grupo
    ao(6.4, 3.9, x, ZG, 0.025, 0.4);
    const g = new T.Group(); g.name = `G${i + 1}_GRUPO_C32`; g.position.set(x, 0.15, ZG); scene.add(g);
    const gs = genset(g), eng = gs.eng; ao(5.6, 2.7, 0, 0, 0.004, 0.7, g);
    const p = new T.Group(); p.name = `G${i + 1}_TABLERO_DSE8610`; p.position.set(x, 0, ZP); scene.add(p); ao(2.2, 1.4, 0, 0, 0.026, 0.6, p);
    const pn = panel(p, i), face = pn.face, fm = pn.fm, win = pn.win;
    const beacon = new T.Mesh(new T.SphereGeometry(0.09, 16, 10), new T.MeshStandardMaterial({ color: 0x777777, emissive: 0, toneMapped: false, transparent: true, opacity: 0.92 })); beacon.position.set(0.5, 2.2, 0.1); p.add(beacon);
    beacon.userData.glow = glow(0xffffff, 0.7, beacon);
    box(0.06, 0.12, 0.06, M(0x30343a), 0.5, 2.1, 0.1, p);
    const puffs = []; for (let k = 0; k < 14; k++) { const s = new T.Sprite(new T.SpriteMaterial({ map: smokeTx, color: 0x8d9095, transparent: true, opacity: 0, depthWrite: false })); s.userData.life = k / 14; s.userData.o = gs.outs[k % 2].map((v, n) => (n === 1 ? v + 0.15 : v)); s.visible = false; scene.add(s); puffs.push(s); }
    // conexiones de este grupo: fuerza desde la caja de bornes al canal y al 52G; 52G a barra; J1939 ECM → EMCP → DSE
    // fuerza: 4 cables por fase en haz (S-07) por canaleta prefabricada con tapas de rejilla
    const cabM = M(0x17181a, { roughness: 0.7 });
    const bundle = (pts, n = 4) => { const main = tube(pts, 0.045, cabM); main.userData.sib = []; for (let k = 1; k < n; k++) { const o = [(k % 2 ? 1 : -1) * 0.07 * Math.ceil(k / 2), 0, 0]; main.userData.sib.push(tube(pts.map((q, m) => (m === 0 || m === pts.length - 1 ? q : [q[0] + (Math.abs(pts[m][0] - pts[m - 1][0]) > 0.01 ? 0 : o[0]), q[1] + (k > 1 ? 0.05 : 0), q[2] + (Math.abs(pts[m][2] - pts[m - 1][2]) > 0.01 ? 0 : o[0])])), 0.04, cabM)); } return main; };
    const pw = bundle([[x + 1.52, 1.35, ZG + 0.95], [x + 1.52, 0.07, ZG + 1.3], [x + 1.52, 0.07, ZP - 0.47], [x + 0.3, 0.07, ZP - 0.47], [x + 0.3, 0.4, ZP - 0.32]]);
    const pb = bundle([[x + 0.3, 0.07, ZP + 0.34], [x + 0.3, 0.07, ZB - 0.62], [x + 0.3, 0.5, ZB - 0.6]]);
    trench(x + 1.52, ZG + 1.25, x + 1.52, ZP - 0.47); trench(x - 0.45, ZP - 0.47, x + 1.75, ZP - 0.47); trench(x + 0.3, ZP + 0.34, x + 0.3, ZB - 0.62);
    const j = tube([[x - 1.2, 1.07, ZG + 0.62], [x - 1.2, 0.49, ZG + 0.92], [x + 1.25, 0.49, ZG + 0.92], [x + 1.25, 1.95, ZG + 0.84], [x + 1.36, 1.95, ZG + 0.84], [x + 1.36, 0.06, ZG + 1.3], [x + 1.36, 0.06, ZP - 0.52], [x - 0.4, 0.06, ZP - 0.52], [x - 0.4, 1.3, ZP - 0.3]], 0.028, M(0xe57610, { emissive: 0, roughness: 0.5 }));
    const lab = label(`<b>G${i + 1}</b> · C32 · DSE8610 MKII<br><span>—</span>`, [x, 3.0, ZP]);
    return { g, p, fm, eng, beacon, win, face, pw, pb, j, lab, x, run: false, puffs, lamps: pn.lamps };
  });

  /* barra común (celdas) con DSE8660 y red */
  const BLKZ = () => M(0x2a2c30); const BX0 = -11, BX1 = 11.4, X86 = 12.6, ZT = 11, XL = -12.9, XD = -4, ZD = 11.5, XS1 = -11.6;
  const secTx = canvasTx(128, 256, (c) => { c.fillStyle = "#dfe1e4"; c.fillRect(0, 0, 128, 256); c.fillStyle = "#9da2a8"; c.fillRect(0, 0, 3, 256); c.fillRect(125, 0, 3, 256); c.fillRect(0, 128, 128, 2);
    c.fillStyle = "#2e3238"; c.fillRect(104, 60, 8, 30); c.fillRect(104, 170, 8, 30); for (let y = 214; y < 248; y += 7) c.fillRect(20, y, 70, 3); c.fillStyle = "#f4f4f0"; c.fillRect(20, 12, 60, 14);
    c.fillStyle = "#f2c40f"; c.beginPath(); c.moveTo(50, 36); c.lineTo(66, 64); c.lineTo(34, 64); c.closePath(); c.fill(); });
  secTx.wrapS = T.RepeatWrapping; secTx.repeat.set(Math.round((BX1 - BX0) / 0.9), 1);
  const swgM = M(0xdfe1e4, { roughness: 0.5 }), swgF = new T.MeshStandardMaterial({ map: secTx, roughness: 0.5 });
  const swg = new T.Mesh(new T.BoxGeometry(BX1 - BX0, 2.2, 1.2), [swgM, swgM, swgM, swgM, swgF, swgF]); swg.position.set((BX0 + BX1) / 2, 1.1, ZB); swg.castShadow = swg.receiveShadow = true; scene.add(swg);
  box(BX1 - BX0 + 0.04, 0.1, 1.24, BLKZ(), (BX0 + BX1) / 2, 0, ZB); ao(BX1 - BX0 + 1.6, 2.4, (BX0 + BX1) / 2, ZB, 0.026, 0.55);
  const busMat = M(0xc8834d, { metalness: 0.75, roughness: 0.3, emissive: 0x000000 });
  const busbars = [0, 1, 2].map((k) => box(BX1 - BX0 - 0.4, 0.08, 0.06, busMat, (BX0 + BX1) / 2, 2.25 + k * 0.14, ZB));
  label("<b>Barra común</b> 480 V · 60 Hz", [(BX0 + BX1) / 2 - 6, 2.9, ZB], "wide");
  const m8660 = new T.Group(); m8660.name = "DSE8660_52R"; m8660.position.set(X86, 0, ZB); scene.add(m8660);
  box(1.4, 2.2, 1.2, encM, 0, 0, 0, m8660); ao(2.2, 2, 0, 0, 0.026, 0.55, m8660);
  const f86 = dseFace("8660"); const f86m = new T.Mesh(new T.PlaneGeometry(0.245, 0.184), new T.MeshBasicMaterial({ map: f86.tx, toneMapped: false })); f86m.position.set(-0.3, 1.6, 0.61); m8660.add(f86m);
  const win52R = new T.Mesh(new T.PlaneGeometry(0.16, 0.12), new T.MeshBasicMaterial({ color: 0x30a46c, toneMapped: false })); win52R.position.set(0.3, 0.8, 0.61); m8660.add(win52R);
  label("<b>DSE8660 MKII</b> · 52R a la red<br><span>abierto · isla</span>", [X86, 2.9, ZB]);
  tube([[BX1 - 0.2, 1.8, ZB], [X86 - 0.7, 1.8, ZB]], 0.08, M(0xc8834d, { metalness: 0.7 }));
  const tr = new T.Group(); tr.name = "T01_TRANSFORMADOR"; tr.position.set(X86, 0, ZT); scene.add(tr);
  box(1.8, 1.9, 1.4, M(0x5f7a64, { map: grimeTx("40,40,30") }), 0, 0, 0, tr); ao(2.8, 2.4, 0, 0, 0.026, 0.6, tr);
  box(2.2, 0.08, 1.8, M(0x8a8c8e, { normalMap: stoneN }), 0, -0.04, 0, tr);   // lecho de grava for (let k = -3; k <= 3; k++) box(0.05, 1.4, 1.6, M(0x4f6854), k * 0.22, 0.2, 0, tr);
  [-0.5, 0, 0.5].forEach((dx) => { const b = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 0.5, 12), M(0x8a5a3a)); b.position.set(dx, 2.15, 0); tr.add(b); });
  label("<b>Red</b> 10 kV / 480 V (S)", [X86, 2.9, ZT]);
  { const cm = null, fx0 = X86 - 1.6, fx1 = X86 + 1.6, fz0 = ZT - 1.4, fz1 = ZT + 1.4;
    for (const [w, x, z, ry] of [[fx1 - fx0, X86, fz0, 0], [fx1 - fx0, X86, fz1, 0], [fz1 - fz0, fx0, ZT, Math.PI / 2], [fz1 - fz0, fx1, ZT, Math.PI / 2]]) { const f = new T.Mesh(new T.PlaneGeometry(w, 1.8), linkMat(w, 1.8)); f.position.set(x, 0.9, z); f.rotation.y = ry; scene.add(f); }
    for (const [x, z] of [[fx0, fz0], [fx1, fz0], [fx0, fz1], [fx1, fz1]]) cyl(0.04, 1.9, fenceMat, x, 0.95, z, null, scene, 8);
    sign(scene, X86, 1.3, fz1 + 0.01, 0, 0.32); }
  tube([[X86, 0.6, ZB + 0.6], [X86, 0.06, ZB + 0.8], [X86, 0.06, ZT - 0.7], [X86, 0.6, ZT - 0.7]], 0.08, M(0x1b1d21));
  // carga
  const load = box(2.2, 1.6, 1.4, M(0xb9c2cf, { map: grimeTx("80,80,80") }), XL, 0, ZB); ao(3, 2.2, XL, ZB); label("<b>Carga</b> 2730 kW · FP 0.958", [XL, 2.3, ZB]);
  tube([[BX0 + 0.2, 1.4, ZB], [XL + 1.1, 1.4, ZB]], 0.1, M(0xc8834d, { metalness: 0.7 }));
  // SCADA y switch
  const desk = new T.Group(); desk.name = "SCADA"; desk.position.set(XD, 0, ZD); scene.add(desk);
  box(1.8, 0.75, 0.8, M(0x8a8f98), 0, 0, 0, desk); ao(2.4, 1.4, 0, 0, 0.026, 0.5, desk); box(0.9, 0.6, 0.06, M(0x111315), 0, 0.85, -0.2, desk);
  const scr = new T.Mesh(new T.PlaneGeometry(0.84, 0.52), new T.MeshBasicMaterial({ color: 0x1240e0, toneMapped: false })); scr.position.set(0, 1.15, -0.165); desk.add(scr);
  label("<b>SCADA</b> Modbus TCP", [XD, 2.1, ZD]);
  box(0.5, 0.3, 0.3, M(0x2a2e34), XS1, 2.3, ZP); label("switch N1", [XS1, 2.95, ZP], "small");
  { const tm = M(0xb8bec5, { metalness: 0.7, roughness: 0.35 }), x0 = XS1 - 0.2, x1 = XS[3] + 0.9, y = 2.36, z = ZP - 0.12;
    for (const s of [-1, 1]) box(x1 - x0, 0.08, 0.02, tm, (x0 + x1) / 2, y, z + s * 0.15);
    for (let x = x0; x <= x1; x += 0.3) box(0.025, 0.02, 0.3, tm, x, y, z);
    for (const x of [XS[0] - 2.9, XS[1] - 3, XS[2] - 3, XS[3] - 3, XS[3] + 3 - 2.2]) { box(0.06, y, 0.06, M(0x6c737b, { metalness: 0.5 }), x, 0, z); box(0.06, 0.06, 0.36, M(0x6c737b, { metalness: 0.5 }), x, y - 0.06, z); } }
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
      g.beacon.material.color.set(COLB[s.b]); g.beacon.userData.glow.material.color.set(COLB[s.b]); g.beacon.userData.glow.material.opacity = s.b === "off" ? 0 : 0.85; g.beacon.material.emissive.set(COLB[s.b]); g.beacon.material.emissiveIntensity = s.b === "off" ? 0 : 1;
      g.win.material.color.set([0x30a46c, 0xe5484d, 0xf2c40f][s.g52]);
      g.run = s.rpm > 300; g.kw = s.kw; g.g52 = s.g52;
      g.j.material.emissive.set(g.run ? 0xe57610 : 0); g.j.material.emissiveIntensity = g.run ? 0.6 : 0;
      g.lab.innerHTML = `<b>G${i + 1}</b> · C32 · DSE8610 MKII${i === 0 ? " · <i>simulado</i>" : ""}<br><span class="${s.warn ? "w" : ""}">${s.txt}</span>`;
      g.face.draw(s.scr, s.b === "trip" ? "#5a1714" : "#173a8f", { alarm: s.b === "trip" || s.warn, ok: s.rpm > 300, cb: s.g52 === 1 });
      [s.g52 !== 1, s.g52 === 1, s.b === "trip" || !!s.warn].forEach((on, k) => { g.lamps[k].material.emissiveIntensity = on ? 1.3 : 0.08; g.lamps[k].userData.glow.material.opacity = on ? 0.6 : 0; });
    });
    msc.forEach((m, i) => { const ok = !(i === 0 && state.mscFail); m.material.color.set(ok ? 0x3e63dd : 0xff4a3d); m.userData.ok = ok; });
    f86.draw(state.f86 || ["BARRA OK", `${state.total.toFixed(0)} kW`, "52R abierto"], state.f86bg || "#173a8f", { cb: !!state.r52, ok: true, alarm: state.f86bg === "#5a1714" });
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
    base: { sky: 0, hemi: [0xf4f6ff, 0x9a9488, 0.42], sun: [0xffffff, 0.9, [-14, 26, 18]], fog: null, exp: 0.9 },
    day: { sky: [0x4f86d0, 0xb9d4ef, 0xdfe8ee], hemi: [0xeaf2ff, 0x7a7462, 0.32], sun: [0xfff2dc, 1.0, [-14, 26, 18]], fog: [0xc5d8ea, 45, 150], exp: 0.72 },
    dusk: { sky: [0x3a3f7a, 0xf09a62, 0xf6c48e], hemi: [0xffc89a, 0x3a3048, 0.22], sun: [0xff8a40, 1.1, [-30, 8, 6]], fog: [0xc98670, 35, 130], exp: 0.74 },
    night: { sky: [0x02040b, 0x0b1430, 0x141c34], hemi: [0x5468a0, 0x101418, 0.07], sun: [0x9fb4ff, 0.16, [16, 30, -10]], fog: [0x0a1022, 22, 95], exp: 0.95 },
  };
  const pmrem = new T.PMREMGenerator(renderer), envScene = new T.Scene();
  envScene.add(new T.Mesh(new T.SphereGeometry(100, 32, 16), sky.material));
  const sunDisc = new T.Mesh(new T.SphereGeometry(7, 16, 8), new T.MeshBasicMaterial({ color: 0xffffff })); envScene.add(sunDisc);
  const groundE = new T.Mesh(new T.CircleGeometry(95, 32), new T.MeshBasicMaterial({ color: 0x6a6c66 })); groundE.rotation.x = -Math.PI / 2; groundE.position.y = -3; envScene.add(groundE);
  let envRT = null;
  function bake(e) {
    const sk = e.sky || ENV.day.sky; skyU.top.value.set(sk[0]); skyU.mid.value.set(sk[1]); skyU.bot.value.set(sk[2]);
    sunDisc.material.color.set(e.sun[0]).multiplyScalar(e.sun[1] * 4); sunDisc.position.set(...e.sun[2]).normalize().multiplyScalar(85);
    groundE.material.color.set(0x7a7c78).multiplyScalar(Math.min(1, e.hemi[2] * 1.6));
    try { const rt = pmrem.fromScene(envScene, 0.02, 0.1, 300); if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; } catch (err) { scene.environment = null; }
  }
  function env(n) {
    const e = ENV[n] || ENV.base; sky.visible = !!e.sky; stars.visible = n === "night";
    if (e.sky) { skyU.top.value.set(e.sky[0]); skyU.mid.value.set(e.sky[1]); skyU.bot.value.set(e.sky[2]); }
    hemi.color.set(e.hemi[0]); hemi.groundColor.set(e.hemi[1]); hemi.intensity = e.hemi[2];
    sun.color.set(e.sun[0]); sun.intensity = e.sun[1]; sun.position.set(...e.sun[2]);
    scene.fog = e.fog ? new T.Fog(...e.fog) : null; scene.background = e.fog ? new T.Color(e.fog[0]) : null; renderer.toneMappingExposure = e.exp;
    lights(n === "night"); bake(e);
  }
  function lights(on) { poleLights.forEach((l) => (l.intensity = on ? 2.6 : 0)); lampGlows.forEach((g) => (g.material.opacity = on ? 0.9 : 0)); lampMat.emissiveIntensity = on ? 1.6 : n0(); }
  const n0 = () => (sky.visible && stars.visible ? 0.03 : 0.6);
  env("base");
  const api = { update, view, env, lights, scene, camera, controls, renderer, host, G, msc, eth, m8660, tr, desk, hook: null, orbit: true,
    L: { XS, ZG, ZP, ZB, X86, ZT, XL, XD, ZD, XS1, BX0, BX1, FX0, FX1, FZ0, FZ1 } };
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (prev || now)) / 1000); prev = now;
    if (!visible || host.hidden || !S) return;
    if (api.hook) api.hook(dt, now / 1000);
    if (fly && api.orbit) { const k = Math.min(1, (now - fly.t0) / fly.ms), e = 1 - (1 - k) ** 3; camera.position.lerpVectors(fly.a, fly.b, e); controls.target.lerpVectors(fly.ta, fly.tb, e); if (k >= 1) fly = null; }
    const t = now / 1000;
    G.forEach((g, i) => {
      g.eng.position.y = g.run ? Math.sin(t * 90 + i) * 0.004 : 0;
      const on = g.g52 === 1 && g.kw > 1, sp = 0.15 + (g.kw / 910) * 0.5;
      parts[i].forEach((s, k) => { s.visible = on; if (!on) return; const u = (t * sp + k / 6) % 1; const c = u < 0.62 ? g.pw.userData.curve : g.pb.userData.curve; s.position.copy(c.getPointAt(u < 0.62 ? u / 0.62 : (u - 0.62) / 0.38)); });
    });
    G.forEach((g, i) => g.puffs.forEach((s) => { const u = (s.userData.life += dt * 0.35) % 1; s.userData.life = u; s.visible = g.run;
      if (!g.run) return; s.position.set(g.x + s.userData.o[0] + u * 1.6 + Math.sin(t + i) * 0.1, s.userData.o[1] + u * 3.2, ZG + s.userData.o[2] + u * 0.5); s.scale.setScalar(0.35 + u * 2.2); s.material.opacity = 0.32 * (1 - u) * Math.min(1, u * 8); }));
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
