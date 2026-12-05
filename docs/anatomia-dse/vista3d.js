/* Vista 3D del tablero: misma geometría que el dibujo isométrico (geo.json), con Three.js r147.
   Ejes del kit: x derecha, y hacia el observador, z arriba → Three: (x, z, y). 1 unidad ≈ 5 mm. */
window.Vista3D = function (host, GEO, opts) {
  const T = window.THREE;
  if (!T || !T.OrbitControls) throw new Error("Three.js no cargó");
  const test = document.createElement("canvas");
  if (!(test.getContext("webgl2") || test.getContext("webgl"))) throw new Error("WebGL no disponible");

  const V = (x, y, z) => new T.Vector3(x, z, y);
  const W = host.clientWidth || 600, H = host.clientHeight || 520;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setSize(W, H);
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, W / H, 5, 5000);
  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 60; controls.maxDistance = 1600;
  controls.maxPolarAngle = Math.PI * 0.53;

  scene.add(new T.HemisphereLight(0xf4f6ff, 0x8a8f99, 0.75));
  const sun = new T.DirectionalLight(0xffffff, 0.95);
  sun.position.set(-260, 620, 520); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -360, right: 360, top: 480, bottom: -120, near: 50, far: 1600 });
  sun.target.position.set(30, 180, 50); scene.add(sun, sun.target);
  const fill = new T.DirectionalLight(0xdfe6ff, 0.35); fill.position.set(500, 260, 300); scene.add(fill);
  const floor = new T.Mesh(new T.PlaneGeometry(1600, 1600), new T.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -20; floor.receiveShadow = true; scene.add(floor);

  /* materiales por pieza y tono */
  const PAL = {
    cab: { hi: 0xf0f0ec, mid: 0xd9dad5, lo: 0x3b3e44 }, plate: { hi: 0xcfd3d6, mid: 0xc6cbcf, lo: 0xaeb4b9 },
    duct: { hi: 0xc2c7cc, mid: 0xb1b7bd, lo: 0x8f969d }, din: { hi: 0xc9cdd2, mid: 0xb4b9bf, lo: 0x9aa0a7 },
    g52: { hi: 0x41464e, mid: 0x5a6068, lo: 0x2b2e33 }, bus: { hi: 0xc8834d, mid: 0xb0b4b8, lo: 0x34373c },
    ct: { hi: 0x3a3f46, mid: 0x4a4f57, lo: 0x3a3f46 }, pe: { hi: 0xc8834d, mid: 0x8fbf6f, lo: 0x4b4f55 },
    dse: { hi: 0x1d2024, mid: 0x3d434b, lo: 0x2a2e33 }, ann: { hi: 0x2a2e33, mid: 0x2f3338, lo: 0x2a2e33 },
    sw: { hi: 0xf3f3f0, mid: 0x5a6068, lo: 0x2f3338 }, comm: { hi: 0xb1b7bd, mid: 0x9aa1a8, lo: 0x6b7280 },
    def: { hi: 0xf3f3f0, mid: 0xcfd2d6, lo: 0x3a3e44 },
  };
  const WIRE = { blue: 0x3e63dd, green: 0x30a46c, lit: 0x8a3ffc, mid: 0x7a7f88, lo: 0x2b5fb8 };
  const metal = (part, tone) => (part === "bus" || part === "pe") && tone === "hi" ? [0.75, 0.32] : part === "din" || part === "plate" ? [0.55, 0.45] : [0.05, 0.62];
  function mat(color, part, tone) {
    const [m, r] = metal(part, tone);
    return new T.MeshStandardMaterial({ color, metalness: m, roughness: r, transparent: true, opacity: 1 });
  }
  const yAxis = new T.Vector3(0, 1, 0);
  /* frentes impresos: cada equipo principal lleva su cara frontal dibujada como la del equipo real */
  const PX = 22; // px de textura por unidad (≈ 4.4 px/mm)
  function faceCanvas(w, h, draw) {
    const cv = document.createElement("canvas"); cv.width = Math.round(w * PX); cv.height = Math.round(h * PX);
    const c = cv.getContext("2d"); c.scale(PX, PX); draw(c, w, h);
    const tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; tx.anisotropy = 4; return tx;
  }
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
  const txt = (c, t, x, y, size, color, align = "center", weight = 600) => { c.fillStyle = color; c.font = `${weight} ${size}px Inter,Arial,sans-serif`; c.textAlign = align; c.textBaseline = "middle"; c.fillText(t, x, y); };
  const FACES = {
    dse(c, w, h) { // DSE8610 MKII: marco negro, LCD, cruceta, fila de mandos con símbolos, LEDs
      c.fillStyle = "#16181b"; c.fillRect(0, 0, w, h); c.strokeStyle = "#3a3f46"; c.lineWidth = 0.25; rr(c, 0.4, 0.4, w - 0.8, h - 0.8, 1.2); c.stroke();
      c.fillStyle = "#0b0c0e"; rr(c, 4, h - 34, 32, 20, 0.8); c.fill();
      txt(c, "DSE8610 MKII", 44, h - 31.6, 1.5, "#9aa3b2", "center", 600);
      const nav = [[42, h - 30, "▲"], [38, h - 25, "◀"], [42, h - 25, "✓"], [46, h - 25, "▶"], [42, h - 20, "▼"]];
      for (const [x, y, g] of nav) { c.fillStyle = "#2b3038"; rr(c, x - 1.7, y - 1.7, 3.4, 3.4, 0.6); c.fill(); txt(c, g, x, y + 0.1, 1.7, "#e6e9ef"); }
      const keys = [["O", "#d33a2f"], ["✋", "#e6e9ef"], ["AUTO", "#e6e9ef"], ["🔔", "#e6e9ef"], ["TEST", "#e6e9ef"], ["I", "#2fbf71"], ["52 O", "#d33a2f"], ["52 I", "#2fbf71"]];
      keys.forEach(([g, col], i) => { const x = 4 + i * 5.4; c.fillStyle = "#2b3038"; rr(c, x, h - 8, 4, 4, 0.7); c.fill(); txt(c, g, x + 2, h - 6, g.length > 2 ? 1.05 : 1.9, col); });
      ["MARCHA", "SYNC", "52G", "ALARMA"].forEach((t, i) => txt(c, t, 6 + i * 5.4, h - 12.9, 0.75, "#8b93a1"));
      c.fillStyle = "#3a3f46"; [[2, 2], [w - 2, 2], [2, h - 2], [w - 2, h - 2]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 0.55, 0, 7); c.fill(); });
    },
    acb(c, w, h) { // frente de interruptor abierto (ACB) motorizado; posiciones = geometría del dibujo (y = 144 − z, x − 30)
      c.fillStyle = "#3b4048"; c.fillRect(0, 0, w, h);
      c.fillStyle = "#2a2e34"; rr(c, 1.5, 1.5, w - 3, h - 3, 1.5); c.fill();
      txt(c, "52G", 4, 6, 3.2, "#f2f4f7", "left", 700); txt(c, "interruptor de grupo · motorizado", 13, 6.2, 1.5, "#aeb5c0", "left", 500);
      c.fillStyle = "#2fbf71"; rr(c, 6, 18, 8, 8, 1); c.fill(); txt(c, "I", 10, 22.2, 4.6, "#fff", "center", 700);
      c.fillStyle = "#d33a2f"; rr(c, 18, 18, 8, 8, 1); c.fill(); txt(c, "O", 22, 22.2, 4.4, "#fff", "center", 700);
      txt(c, "ON", 10, 28.6, 1.5, "#cfd4dc"); txt(c, "OFF", 22, 28.6, 1.5, "#cfd4dc");
      c.fillStyle = "#111316"; rr(c, 32, 18, 10, 8, 0.6); c.fill(); rr(c, 46, 18, 10, 8, 0.6); c.fill();
      txt(c, "ABIERTO·CERRADO", 37, 16, 1.05, "#cfd4dc"); txt(c, "RESORTE", 51, 16, 1.05, "#cfd4dc");
      txt(c, "O  I", 37, 28.6, 1.3, "#cfd4dc"); txt(c, "carg.", 51, 28.6, 1.2, "#cfd4dc");
      c.fillStyle = "#1a1c20"; rr(c, 4, 36, 26, 26, 1.2); c.fill(); c.strokeStyle = "#555c66"; c.lineWidth = 0.25; c.stroke();
      c.fillStyle = "#9fb7c9"; rr(c, 6, 38, 22, 7, 0.5); c.fill(); txt(c, "Ir 1600 A", 17, 41.6, 2, "#10202c", "center", 700);
      ["Ir", "tr", "Isd", "Ii"].forEach((t, i) => { const x = 8 + i * 6; c.strokeStyle = "#cfd4dc"; c.lineWidth = 0.3; c.beginPath(); c.arc(x, 51, 1.9, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x, 51); c.lineTo(x + 1.2, 49.6); c.stroke(); txt(c, t, x, 55.6, 1.25, "#cfd4dc"); });
      txt(c, "unidad de disparo LSI", 17, 59.6, 1.2, "#8f98a5");
      c.fillStyle = "#e8e9eb"; rr(c, 36, 38, 22, 16, 0.6); c.fill();
      txt(c, "4P · 1600 A", 47, 41.2, 1.7, "#222", "center", 700); txt(c, "Icu 65 kA · 690 V", 47, 44.8, 1.3, "#444"); txt(c, "bobinas 24 Vcc", 47, 47.9, 1.3, "#444"); txt(c, "IEC 60947-2", 47, 51, 1.3, "#444");
      txt(c, "CARGAR RESORTE ↕", 47, 61.5, 1.35, "#cfd4dc");
    },
    mcb(c, w, h) { c.fillStyle = "#f3f3f0"; c.fillRect(0, 0, w, h); txt(c, "C6", w / 2, 3, 1.3, "#222"); c.fillStyle = "#d8dadc"; c.fillRect(0.4, 7, w - 0.8, 4.5); txt(c, "I", w / 2, 13.5, 1, "#2a8a4a"); txt(c, "O", w / 2, 6, 1, "#c33"); txt(c, "6000", w / 2, h - 3, 0.75, "#555"); },
    psu(c, w, h) { c.fillStyle = "#eceeef"; c.fillRect(0, 0, w, h); txt(c, "24 V DC · 10 A", w / 2, h / 2 - 2, 1.8, "#222"); txt(c, "IN 100–240 V AC", w / 2, h / 2 + 1.2, 1.2, "#555"); txt(c, "DC OK", w - 4, h / 2 + 4.5, 1.1, "#2a8a4a"); c.fillStyle = "#c9ccd0"; c.fillRect(1, 1, w - 2, 4); c.fillRect(1, h - 5, w - 2, 4); },
    relay(c, w, h) { c.fillStyle = "#e9eef5"; c.fillRect(0, 0, w, h); c.fillStyle = "rgba(60,90,140,.25)"; c.fillRect(0.5, 0.5, w - 1, h - 1); txt(c, "24VDC", w / 2, 3, 0.8, "#223"); c.strokeStyle = "#556"; c.lineWidth = 0.15; c.strokeRect(1, 5, w - 2, 5); },
    mod(c, w, h) { c.fillStyle = "#f2f3f4"; c.fillRect(0, 0, w, h); c.fillStyle = "#1d2024"; c.fillRect(0, 0, w, 3.2); c.fillRect(0, h - 3.2, w, 3.2); txt(c, "DSENet", w / 2, h / 2 - 2.5, 1.3, "#3e63dd"); txt(c, "8 E/S", w / 2, h / 2 + 3.2, 1.1, "#444"); },
    sw(c, w, h) { c.fillStyle = "#2a2e34"; c.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) { c.fillStyle = "#0e1013"; c.fillRect(1.5 + i * 3.1, h - 9.5, 2.6, 3.5); } txt(c, "ETH 1–5", w / 2, 4, 1.3, "#cfd4dc"); txt(c, "PWR  RUN", w / 2, h - 3, 1, "#9aa3b2"); },
    term(c, w, h) { c.fillStyle = "#ededeb"; c.fillRect(0, 0, w, h); c.fillStyle = "#c7c9cc"; c.beginPath(); c.arc(w / 2, 2.2, Math.min(0.7, w / 3), 0, 7); c.arc(w / 2, h - 2.2, Math.min(0.7, w / 3), 0, 7); c.fill(); c.fillStyle = "#fff"; c.fillRect(0.1, h / 2 - 1.2, w - 0.2, 2.4); },
  };
  const texCache = {};
  function faceFor(part, s) {
    let kind = null;
    if (s.lit) kind = "dse";
    else if (part === "g52" && s.tone === "hi" && s.w === 64) kind = "acb";
    else if (part === "q" && s.tone === "hi") kind = "mcb";
    else if (part === "psu" && s.w === 22) kind = "psu";
    else if (part === "k" && s.tone === "hi") kind = "relay";
    else if ((part === "e2130" || part === "e2157") && s.tone === "hi" && s.w === 20) kind = "mod";
    else if (part === "sw" && s.tone === "lo" && s.w === 18) kind = "sw";
    else if ((part === "x1" || part === "x2" || part === "xt") && s.h === 18) kind = "term";
    if (!kind) return null;
    const id = kind + s.w + "x" + s.h;
    return (texCache[id] ||= faceCanvas(s.w, s.h, FACES[kind]));
  }

  const groups = [], byKey = {}, leds = [], wins = {}, wires = [], copper = [];
  let screen = null, screenCtx = null, screenTex = null;
  const root = new T.Group(); scene.add(root);

  for (const item of GEO.parts) {
    const g = new T.Group(); g.userData = { part: item.part, n: item.n }; root.add(g);
    for (const s of item.g) {
      let mesh = null;
      const part = s.sub || item.part;
      const pal = PAL[part] || PAL.def;
      if (s.t === "box" && part === "dse" && !s.lit) continue; // botones: ya están en el frente impreso
      if (s.t === "box" && part === "g52" && s.y >= 56 && ((s.w === 8 && s.h === 8) || (s.w === 26 && s.h === 26) || (s.w === 22 && s.h === 16))) continue; // dibujados en el frente
      if (s.t === "box") {
        let color = pal[s.tone] ?? pal.mid;
        if (s.cls === "estop-plate") color = 0xf2c40f;
        if (s.lit) color = 0x1d2024;
        const face = faceFor(part, s);
        if (face) {
          const side = mat(color, part, s.tone), front = new T.MeshStandardMaterial({ map: face, roughness: 0.5, transparent: true });
          mesh = new T.Mesh(new T.BoxGeometry(s.w, s.h, s.d), [side, side, side, side, front, side]);
          mesh.userData.multi = true;
        } else mesh = new T.Mesh(new T.BoxGeometry(s.w, s.h, s.d), mat(color, part, s.tone));
        mesh.position.copy(V(s.x + s.w / 2, s.y + s.d / 2, s.z + s.h / 2));
        if (part === "bus" && s.tone === "hi") copper.push(mesh);
      } else if (s.t === "cyl") {
        mesh = new T.Mesh(new T.CylinderGeometry(s.r, s.r, s.h, 24), mat(pal[s.tone] ?? pal.mid, part, s.tone));
        mesh.position.copy(V(s.cx, s.cy, s.z + s.h / 2));
      } else if (s.t === "rod") {
        const a = V(...s.a).normalize(), len = s.len - s.s0;
        let color = pal[s.tone] ?? pal.mid;
        if (part === "es") color = s.tone === "hi" ? 0xb8141a : 0x2b2e33;
        if (s.key && s.key.startsWith("lamp")) color = 0xe9ebee;
        mesh = new T.Mesh(new T.CylinderGeometry(s.r, s.r, len, 28), mat(color, part, s.tone));
        mesh.quaternion.setFromUnitVectors(yAxis, a);
        mesh.position.copy(V(...s.o)).addScaledVector(a, s.s0 + len / 2);
        if (s.key) { byKey[s.key] = mesh; mesh.material.emissive = new T.Color(0); mesh.material.toneMapped = false; }
      } else if (s.t === "led") {
        mesh = new T.Mesh(new T.SphereGeometry(Math.max(0.55, s.r), 12, 8), new T.MeshStandardMaterial({ color: 0x9aa0a6, emissive: 0x000000, roughness: 0.35, transparent: true, toneMapped: false }));
        mesh.position.copy(V(...s.pos)); mesh.userData.key = s.key; leds.push(mesh);
      } else if (s.t === "win") {
        mesh = new T.Mesh(new T.PlaneGeometry(s.x1 - s.x0, s.z1 - s.z0), new T.MeshStandardMaterial({ color: 0x30a46c, roughness: 0.4, transparent: true }));
        mesh.position.copy(V((s.x0 + s.x1) / 2, s.y + 0.06, (s.z0 + s.z1) / 2)); wins[s.key] = mesh;
      } else if (s.t === "screen") {
        const cv = document.createElement("canvas"); cv.width = 512; cv.height = 300;
        screenCtx = cv.getContext("2d"); screenTex = new T.CanvasTexture(cv); screenTex.encoding = T.sRGBEncoding;
        mesh = new T.Mesh(new T.PlaneGeometry(s.x1 - s.x0, s.z1 - s.z0), new T.MeshBasicMaterial({ map: screenTex, transparent: true, toneMapped: false }));
        mesh.position.copy(V((s.x0 + s.x1) / 2, s.y + 0.08, (s.z0 + s.z1) / 2)); screen = mesh;
      } else if (s.t === "wire") {
        const path = new T.CurvePath();
        for (let i = 1; i < s.pts.length; i++) path.add(new T.LineCurve3(V(...s.pts[i - 1]), V(...s.pts[i])));
        const r = s.key === "ctl" ? 0.32 : 0.5;
        mesh = new T.Mesh(new T.TubeGeometry(path, 6 * (s.pts.length - 1), r, 6, false),
          new T.MeshStandardMaterial({ color: WIRE[s.tone] ?? 0x2b5fb8, roughness: 0.55, emissive: 0x000000, transparent: true }));
        if (s.key === "ctl") mesh.material.color.set(0x24467e);
        mesh.userData.key = s.key; wires.push(mesh);
      }
      if (!mesh) continue;
      mesh.castShadow = s.t === "box" || s.t === "cyl";
      mesh.receiveShadow = true;
      mesh.userData.part = part;
      g.add(mesh);
    }
    g.userData.home = g.position.clone();
    groups.push(g);
  }
  const box3 = new T.Box3().setFromObject(root);
  const centre = box3.getCenter(new T.Vector3());

  /* despiece: cada zona sale hacia el observador según su capa */
  const EXP = { duct: 14, din: 18, psu: 34, spd: 34, q: 34, e2130: 34, e2157: 34, heat: 30, fus: 34, k: 34, sw: 34, gw: 34, x1: 30, x2: 30, xt: 30, wire: 24, comm: 26, g52: 60, bus: 46, ct: 52, pe: 70, dse: 26, ann: 26, lamp: 26, sel: 26, es: 26, doc: 20 };
  let explode = 0, explodeTo = 0;

  /* estados */
  const COL = { on: 0x30d27c, amb: 0xffb22e, red: 0xff4a3d };
  let st = GEO.states.find((x) => x.k === "par"), t0 = performance.now();
  function drawScreen() {
    if (!screenCtx) return;
    const c = screenCtx, w = 512, h = 300;
    c.fillStyle = st.k === "off" ? "#15171a" : st.k === "trip" ? "#5a1714" : "#173a8f"; c.fillRect(0, 0, w, h);
    if (st.k !== "off") {
      c.fillStyle = "#f4f6ff"; c.font = "600 52px ui-monospace,Menlo,monospace"; c.fillText(st.scr[0] || "", 26, 84);
      c.fillText(st.scr[1] || "", 26, 168); c.fillStyle = "#b9c6f2"; c.font = "500 38px ui-monospace,Menlo,monospace"; c.fillText(st.scr[2] || "", 26, 256);
    }
    screenTex.needsUpdate = true;
  }
  function setState(key) {
    st = typeof key === "object" ? key : GEO.states.find((x) => x.k === key) || st;
    for (const m of leds) {
      let v = st.leds[m.userData.key] || "";
      if (m.userData.key.startsWith("ann")) { const i = +m.userData.key.slice(3); v = st.k === "trip" && i === 1 ? "red!" : st.k !== "off" && i === 0 ? "on" : ""; }
      m.userData.v = v.replace("!", ""); m.userData.blink = v.endsWith("!");
      m.material.color.set(v ? COL[m.userData.v] : 0x5d636b);
    }
    for (let i = 0; i < 3; i++) { const l = byKey["lamp" + i]; if (l) { const on = st.lamps[i]; const c = [0x30d27c, 0xff4a3d, 0x4a74ff][i]; l.material.color.set(on ? c : 0xb9bdc3); l.material.emissive.set(on ? c : 0); l.material.emissiveIntensity = on ? 0.8 : 0; } }
    if (wins.win52) wins.win52.material.color.set([0x30a46c, 0xe5484d, 0xf2c40f][st.g52]);
    if (wins.spring) wins.spring.material.color.set(0xf2c40f);
    for (const w of wires) if (w.userData.key !== "ctl") w.userData.on = st.flow.includes(w.userData.key);
    drawScreen();
  }

  /* resaltar piezas (recorrido) */
  let focus = null;
  function highlight(parts) {
    focus = parts && parts.length ? new Set(parts) : null;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const on = !focus || focus.has(o.userData.part);
      for (const m of [].concat(o.material)) {
        m.opacity = on ? 1 : 0.12; m.depthWrite = on;
        if (m.emissive && !o.userData.key && !leds.includes(o) && !wires.includes(o)) { m.emissive.set(focus && on ? 0x1a2f8a : 0x000000); m.emissiveIntensity = focus && on ? 0.3 : 0; }
      }
    });
  }

  /* cámara */
  const VIEWS = {
    general: [[-260, 330, 520], [30, 180, 40]],
    puerta: [[-60, 290, 210], [-52, 250, 100]],
    placa: [[120, 330, 230], [80, 285, 0]],
    fuerza: [[150, 170, 220], [70, 110, 20]],
    barras: [[210, 230, 140], [90, 170, 20]],
  };
  let fly = null;
  function view(name, ms = 900) {
    const [p, t] = VIEWS[name] || VIEWS.general;
    fly = { a: camera.position.clone(), b: new T.Vector3(...p), ta: controls.target.clone(), tb: new T.Vector3(...t), t0: performance.now(), ms: matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : ms };
  }
  camera.position.set(...VIEWS.general[0]); controls.target.set(...VIEWS.general[1]);

  /* armado pieza por pieza */
  let build = null;
  function assemble() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { groups.forEach((g) => (g.visible = true)); build = null; opts.onCount && opts.onCount(groups.length, groups.length); return; }
    groups.forEach((g) => (g.visible = false)); build = { t0: performance.now(), ms: 3200 };
  }

  /* selección */
  const ray = new T.Raycaster(), ptr = new T.Vector2();
  let down = null;
  renderer.domElement.addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]));
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(root.children, true).find((h) => h.object.visible && [].concat(h.object.material)[0].opacity > 0.5);
    if (hit) opts.onPick && opts.onPick(hit.object.userData.part);
  });

  /* bucle */
  let raf = 0, visible = true;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!visible) return;
    if (fly) {
      const k = Math.min(1, (now - fly.t0) / fly.ms), e = 1 - (1 - k) ** 3;
      camera.position.lerpVectors(fly.a, fly.b, e); controls.target.lerpVectors(fly.ta, fly.tb, e);
      if (k >= 1) fly = null;
    }
    if (build) {
      const n = Math.min(groups.length, Math.ceil(((now - build.t0) / build.ms) * groups.length));
      for (let i = 0; i < groups.length; i++) {
        const g = groups[i];
        if (i < n) { g.visible = true; const age = Math.min(1, (now - build.t0 - (i / groups.length) * build.ms) / 380); g.position.y = g.userData.home.y + (1 - age) ** 2 * 40; }
      }
      opts.onCount && opts.onCount(n, groups.length);
      if (n >= groups.length && now - build.t0 > build.ms + 400) { groups.forEach((g) => (g.position.y = g.userData.home.y)); build = null; }
    }
    explode += (explodeTo - explode) * 0.12;
    if (!build) for (const g of groups) g.position.z = g.userData.home.z + (EXP[g.userData.part] || 0) * explode;
    const t = (now - t0) / 1000, pulse = 0.5 + 0.5 * Math.sin(t * 6);
    for (const m of leds) {
      const v = m.userData.v;
      m.material.emissive.set(v ? COL[v] : 0x000000);
      m.material.emissiveIntensity = v ? (m.userData.blink ? pulse * 1.4 : 1.1) : 0;
    }
    for (const w of wires) {
      if (w.userData.key === "ctl") continue;
      const on = w.userData.on;
      w.material.emissive.set(on ? w.material.color : 0x000000);
      w.material.emissiveIntensity = on ? 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 5 + w.position.x)) : 0;
      if (!focus) w.material.opacity = on ? 1 : 0.45;
    }
    const live = st.g52 === 1 && st.bus === 2, half = st.bus === 1;
    for (const c of copper) { c.material.emissive.set(live || half ? 0xff8a1e : 0); c.material.emissiveIntensity = live ? 0.18 + 0.12 * Math.sin(t * 3) : half ? 0.08 : 0; }
    controls.update();
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  new IntersectionObserver((en) => (visible = en[en.length - 1].isIntersecting)).observe(host);
  new ResizeObserver(() => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  }).observe(host);

  setState(st.k);
  return {
    setState, highlight, view, assemble,
    explode: (on) => (explodeTo = on ? 1 : 0),
    centre, root,
  };
};
