// Source of scene3d.js, the 3D layer of the portfolio: the orbit system behind the hero portrait
// and the globe in the Dream section.
//
// Rebuild after editing (needs `npm i three esbuild` somewhere on the machine):
//   npx esbuild 3d/scene.src.js --bundle --minify --format=iife --target=es2019 --outfile=scene3d.js
//
// The page works without this file. site.js loads it only after the page is ready, and only on
// devices with a real graphics chip.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
  LineBasicMaterial, Line, LineLoop, LineSegments, Mesh, SphereGeometry, MeshBasicMaterial, IcosahedronGeometry,
  EdgesGeometry, Color, AdditiveBlending, CanvasTexture, Vector3, QuadraticBezierCurve3, Sprite, SpriteMaterial, Euler, Quaternion,
} from 'three';

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => window.innerWidth < 760;
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,.75)');
  grd.addColorStop(0.6, 'rgba(255,255,255,.16)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

function setup(canvas, fov, z) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: !small(), powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 0.1, 100); camera.position.z = z;
  const st = { renderer, scene, camera, w: 0, h: 0, onResize: null, dpr: Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 2) };
  st.fit = () => {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    if (w === st.w && h === st.h) return;
    st.w = w; st.h = h;
    renderer.setPixelRatio(st.dpr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (st.onResize) st.onResize();
  };
  if ('ResizeObserver' in window) new ResizeObserver(st.fit).observe(canvas);
  window.addEventListener('resize', st.fit);
  st.fit();
  return st;
}

// Runs `frame` only while the canvas is on screen and the tab is visible. With reduced motion it draws one still frame.
function run(canvas, st, frame) {
  let onScreen = true, raf = 0, last = 0, t = 0, n = 0, acc = 0, slow = 0, lowered = false;
  const draw = (dt) => { frame(t, dt); st.renderer.render(st.scene, st.camera); };
  function tick(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    draw(dt);
    // if the device struggles after warm-up, lower the pixel ratio once rather than stutter
    n += 1; acc += dt;
    if (n === 40) { slow = (t > 4 && acc / 40 > 0.03) ? slow + 1 : 0; if (slow >= 3 && !lowered) { lowered = true; st.dpr = 1; st.w = 0; st.fit(); } n = 0; acc = 0; }
    if (onScreen && !document.hidden) raf = requestAnimationFrame(tick);
  }
  const start = () => { if (!reduce && !raf && onScreen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  if ('IntersectionObserver' in window) new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; start(); }, { rootMargin: '120px' }).observe(canvas);
  document.addEventListener('visibilitychange', start);
  st.onResize = () => { if (reduce || !raf) draw(0); };
  draw(0);
  canvas.classList.add('is-ready');
  start();
}

/* ───────────────────────── hero: identities in orbit around the human ───────────────────────── */
function initHero(canvas) {
  const anchor = document.querySelector(canvas.getAttribute('data-anchor'));
  if (!anchor) return;
  const FOV = 50, Z = 9;
  const st = setup(canvas, FOV, Z);
  const tex = glowTexture();

  // depth field
  const N = small() ? 380 : 900;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const palette = [[0x60a5fa, 0.46], [0xffffff, 0.34], [0xf59e0b, 0.12], [0xa855f7, 0.08]];
  const pick = () => { let r = Math.random(); for (const [c, w] of palette) { if ((r -= w) <= 0) return new Color(c); } return new Color(0xffffff); };
  for (let i = 0; i < N; i += 1) {
    pos[i * 3] = rand(-16, 16); pos[i * 3 + 1] = rand(-9.5, 9.5); pos[i * 3 + 2] = rand(-15, -0.5);
    const c = pick().multiplyScalar(rand(0.3, 1)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const sg = new BufferGeometry(); sg.setAttribute('position', new Float32BufferAttribute(pos, 3)); sg.setAttribute('color', new Float32BufferAttribute(col, 3));
  const stars = new Points(sg, new PointsMaterial({ size: 0.11, map: tex, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending }));
  st.scene.add(stars);

  // the orbit system; one unit = the portrait's radius
  const system = new Group(); st.scene.add(system);
  const halo = new Sprite(new SpriteMaterial({ map: tex, color: 0x3b82f6, transparent: true, opacity: 0.28, depthWrite: false, blending: AdditiveBlending }));
  halo.scale.setScalar(5.4); halo.position.z = -0.6; system.add(halo);
  const shell = new LineSegments(new EdgesGeometry(new IcosahedronGeometry(1.2, 1)), new LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.13 }));
  system.add(shell);

  const rings = [
    { r: 1.42, tilt: [1.16, 0.18], color: 0x60a5fa, op: 0.55, n: 5, speed: 0.24 },
    { r: 1.88, tilt: [1.34, -0.55], color: 0xf59e0b, op: 0.4, n: 4, speed: -0.17 },
    { r: 2.36, tilt: [0.98, 0.9], color: 0xa855f7, op: 0.36, n: 5, speed: 0.12 },
  ];
  const nodes = [];
  rings.forEach((ring, k) => {
    const pts = []; for (let i = 0; i < 160; i += 1) { const a = i / 160 * TAU; pts.push(Math.cos(a) * ring.r, Math.sin(a) * ring.r, 0); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pts, 3));
    const loop = new LineLoop(g, new LineBasicMaterial({ color: ring.color, transparent: true, opacity: ring.op }));
    loop.rotation.set(ring.tilt[0], ring.tilt[1], 0); system.add(loop);
    ring.q = new Quaternion().setFromEuler(new Euler(ring.tilt[0], ring.tilt[1], 0));
    for (let i = 0; i < ring.n; i += 1) {
      const s = new Sprite(new SpriteMaterial({ map: tex, color: ring.color, transparent: true, opacity: 1, depthWrite: false, blending: AdditiveBlending }));
      const size = rand(0.26, 0.42); s.scale.setScalar(size); system.add(s);
      nodes.push({ s, ring, a: i / ring.n * TAU + k * 0.7 + rand(-0.25, 0.25), size, v: new Vector3() });
    }
  });
  const linkPos = new Float32Array(nodes.length * 2 * 3);
  const lg = new BufferGeometry(); lg.setAttribute('position', new Float32BufferAttribute(linkPos, 3));
  const links = new LineSegments(lg, new LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.2 }));
  system.add(links);

  // keep the system centred on the portrait, sized by it
  function place() {
    const c = canvas.getBoundingClientRect(), a = anchor.getBoundingClientRect();
    if (!c.width || !a.width) return;
    const halfH = Math.tan(FOV * Math.PI / 360) * Z, halfW = halfH * st.camera.aspect;
    const nx = ((a.left + a.width / 2) - c.left) / c.width * 2 - 1, ny = -(((a.top + a.height / 2) - c.top) / c.height * 2 - 1);
    system.position.set(nx * halfW, ny * halfH, 0);
    system.scale.setScalar((a.width / 2) * (2 * halfH / c.height) * (small() ? 0.74 : window.innerWidth < 900 ? 0.82 : 1));
  }

  let tx = 0, ty = 0, px = 0, py = 0;
  window.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; tx = e.clientX / window.innerWidth * 2 - 1; ty = e.clientY / window.innerHeight * 2 - 1; }, { passive: true });

  let since = 99;
  run(canvas, st, (t, dt) => {
    since += 1; if (since > 20) { place(); since = 0; }
    px += (tx - px) * 0.05; py += (ty - py) * 0.05;
    system.rotation.y = px * 0.38 + Math.sin(t * 0.16) * 0.14;
    system.rotation.x = py * 0.24 + Math.cos(t * 0.13) * 0.05;
    shell.rotation.y = t * 0.1; shell.rotation.x = t * 0.06;
    stars.rotation.y = px * 0.035 + t * 0.006; stars.rotation.x = py * 0.025;
    stars.position.y = (window.scrollY / Math.max(1, window.innerHeight)) * 0.8;   // slower than the page: depth
    for (let i = 0; i < nodes.length; i += 1) {
      const nd = nodes[i], a = nd.a + t * nd.ring.speed;
      nd.v.set(Math.cos(a) * nd.ring.r, Math.sin(a) * nd.ring.r, 0).applyQuaternion(nd.ring.q);
      nd.s.position.copy(nd.v); nd.s.scale.setScalar(nd.size * (1 + 0.22 * Math.sin(t * 1.8 + i * 1.7)));
    }
    // each node holds a line to its nearest neighbour
    for (let i = 0; i < nodes.length; i += 1) {
      let best = -1, bd = 1e9;
      for (let j = 0; j < nodes.length; j += 1) { if (j === i) continue; const d = nodes[i].v.distanceToSquared(nodes[j].v); if (d < bd) { bd = d; best = j; } }
      const o = i * 6, a = nodes[i].v, b = bd < 2.6 ? nodes[best].v : a;
      linkPos[o] = a.x; linkPos[o + 1] = a.y; linkPos[o + 2] = a.z; linkPos[o + 3] = b.x; linkPos[o + 4] = b.y; linkPos[o + 5] = b.z;
    }
    lg.attributes.position.needsUpdate = true;
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { since = 99; });
}

/* ───────────────────────── Dream: a globe of nations, three products in orbit ───────────────────────── */
function initGlobe(canvas) {
  const st = setup(canvas, 38, 9.0);
  const tex = glowTexture();
  const tilt = new Group(); tilt.rotation.set(0.32, 0, -0.22); st.scene.add(tilt);
  const globe = new Group(); tilt.add(globe);
  const R = 2;

  // atmosphere behind, solid dark body, dotted surface
  const atmo = new Sprite(new SpriteMaterial({ map: tex, color: 0x8b5cf6, transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending }));
  atmo.scale.setScalar(6.6); atmo.position.z = -2.6; st.scene.add(atmo);
  globe.add(new Mesh(new SphereGeometry(R * 0.985, 48, 32), new MeshBasicMaterial({ color: 0x0b0b13 })));
  { const pts = []; for (let i = 0; i < 200; i += 1) { const a = i / 200 * TAU; pts.push(Math.cos(a) * R * 1.004, Math.sin(a) * R * 1.004, 0); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pts, 3));
    st.scene.add(new LineLoop(g, new LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.55 }))); }

  const want = small() ? 1500 : 2600, P = [], C = [];
  const cA = new Color(0x60a5fa), cB = new Color(0xa855f7), cC = new Color(0xf472b6), tmp = new Color();
  const land = (x, y, z) => Math.sin(x * 2.1 + 1.3) * Math.cos(y * 2.6 - 0.4) + Math.sin(z * 2.3 + y * 1.7) * 0.8 + Math.cos(x * 3.7 - z * 2.9) * 0.35;
  for (let i = 0; i < want; i += 1) {
    const y = 1 - (i / (want - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963229728653;
    const x = Math.cos(th) * r, z = Math.sin(th) * r, v = land(x, y, z);
    if (v < -0.25) continue;                                     // "sea": no dot
    P.push(x * R, y * R, z * R);
    tmp.copy(cA).lerp(cB, Math.min(1, Math.max(0, (y + 1) / 2 + v * 0.15))).lerp(cC, Math.max(0, v - 0.9) * 0.6).multiplyScalar(0.8 + Math.min(0.5, Math.max(0, v) * 0.4));
    C.push(tmp.r, tmp.g, tmp.b);
  }
  const dg = new BufferGeometry(); dg.setAttribute('position', new Float32BufferAttribute(P, 3)); dg.setAttribute('color', new Float32BufferAttribute(C, 3));
  globe.add(new Points(dg, new PointsMaterial({ size: 0.115, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending })));
  // faint graticule so the sphere reads as a globe even where there are no dots
  const grid = new LineSegments(new EdgesGeometry(new SphereGeometry(R * 0.99, 18, 12)), new LineBasicMaterial({ color: 0x6d5bd0, transparent: true, opacity: 0.1 }));
  globe.add(grid);

  // links between nations
  const arcs = [];
  const onSphere = () => { const u = rand(-1, 1), a = rand(0, TAU), r = Math.sqrt(1 - u * u); return new Vector3(Math.cos(a) * r, u, Math.sin(a) * r); };
  const arcColors = [0xf472b6, 0xa855f7, 0x60a5fa, 0xf472b6, 0x8b5cf6, 0x60a5fa, 0xc084fc];
  for (let k = 0; k < 7; k += 1) {
    let a, b, ang; do { a = onSphere(); b = onSphere(); ang = a.angleTo(b); } while (ang < 0.5 || ang > 1.7);
    const mid = a.clone().add(b).normalize().multiplyScalar(R * (1.12 + ang * 0.26));
    const pts = new QuadraticBezierCurve3(a.multiplyScalar(R * 1.005), mid, b.multiplyScalar(R * 1.005)).getPoints(56);
    const line = new Line(new BufferGeometry().setFromPoints(pts), new LineBasicMaterial({ color: arcColors[k], transparent: true, opacity: 0.85 }));
    const end = new Sprite(new SpriteMaterial({ map: tex, color: arcColors[k], transparent: true, depthWrite: false, blending: AdditiveBlending }));
    end.scale.setScalar(0.16); end.position.copy(pts[56]);
    globe.add(line); globe.add(end);
    arcs.push({ line, end, phase: k * 0.93 + rand(0, 0.5) });
  }

  // three products in orbit: Atlas, Sphere, Hero (colours match the cards next to the globe)
  const sats = [
    { r: 2.3, tilt: [1.25, 0.25], color: 0x60a5fa, speed: 0.42, a: 0.4 },
    { r: 2.55, tilt: [1.02, -0.7], color: 0xa855f7, speed: -0.33, a: 2.3 },
    { r: 2.8, tilt: [1.4, 1.05], color: 0xf472b6, speed: 0.26, a: 4.4 },
  ];
  sats.forEach((s) => {
    const pts = []; for (let i = 0; i < 180; i += 1) { const a = i / 180 * TAU; pts.push(Math.cos(a) * s.r, Math.sin(a) * s.r, 0); }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pts, 3));
    const loop = new LineLoop(g, new LineBasicMaterial({ color: s.color, transparent: true, opacity: 0.3 }));
    loop.rotation.set(s.tilt[0], s.tilt[1], 0); tilt.add(loop);
    s.q = new Quaternion().setFromEuler(new Euler(s.tilt[0], s.tilt[1], 0));
    s.dot = new Sprite(new SpriteMaterial({ map: tex, color: s.color, transparent: true, depthWrite: false, blending: AdditiveBlending })); s.dot.scale.setScalar(0.42); tilt.add(s.dot);
    s.core = new Sprite(new SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, depthWrite: false, blending: AdditiveBlending })); s.core.scale.setScalar(0.13); tilt.add(s.core);
    s.v = new Vector3();
  });

  // drag to spin (horizontal only, so the page still scrolls under a finger)
  let dragging = false, lastX = 0, vel = 0, spin = 0.6;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; vel = 0; canvas.classList.add('is-dragging'); try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ } });
  canvas.addEventListener('pointermove', (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; vel = dx * 0.006; spin += vel; });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => canvas.addEventListener(ev, () => { dragging = false; canvas.classList.remove('is-dragging'); }));

  run(canvas, st, (t, dt) => {
    if (!dragging) { spin += dt * 0.13 + vel; vel *= 0.94; }
    globe.rotation.y = spin;
    arcs.forEach((arc) => {
      const c = ((t * 0.28 + arc.phase) % 2.4) / 2.4;       // 0..1 cycle: grow, hold, retract, rest
      const total = 57; let from = 0, count = 0;
      if (c < 0.3) count = Math.round(total * (c / 0.3));
      else if (c < 0.55) count = total;
      else if (c < 0.85) { from = Math.round(total * ((c - 0.55) / 0.3)); count = total - from; }
      arc.line.geometry.setDrawRange(from, count);
      arc.end.material.opacity = c > 0.28 && c < 0.85 ? 1 : 0;
    });
    sats.forEach((s) => {
      const a = s.a + t * s.speed;
      s.v.set(Math.cos(a) * s.r, Math.sin(a) * s.r, 0).applyQuaternion(s.q);
      s.dot.position.copy(s.v); s.core.position.copy(s.v);
      s.dot.scale.setScalar(0.42 * (1 + 0.15 * Math.sin(t * 2 + s.a)));
    });
  });
}

function boot() {
  document.querySelectorAll('canvas[data-3d]').forEach((c) => {
    try { (c.getAttribute('data-3d') === 'globe' ? initGlobe : initHero)(c); }
    catch (e) { document.documentElement.classList.add('no-3d'); }
  });
}
boot();
