/* The fingerprint: ridges swept along a loop pattern over a fingertip-shaped surface,
   with one tile per project standing on them. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const RX = 1.16, RY = 1.5, TUBE = 0.054, STEP = 0.116;
const inside = (x, y, m = 1) => (x / (RX * m)) ** 2 + (y / (RY * m)) ** 2 < 1;
const height = (x, y) => 0.74 * Math.sqrt(Math.max(0.0001, 1 - (x / 1.3) ** 2 - (y / 1.68) ** 2));
const lift = (x, y) => new THREE.Vector3(x, y, height(x, y));
const normal = (x, y) => {
  const e = 0.01, a = lift(x + e, y).sub(lift(x - e, y)), b = lift(x, y + e).sub(lift(x, y - e));
  return a.cross(b).normalize();
};
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

function ridgePaths() {
  const rnd = seeded(77), runs = [], cy = 0.22;
  for (let k = 0; k <= 14; k++) {
    const a = Math.max(0.0001, k * STEP), b = a * 1.16 + (k ? 0.05 : 0), pts = [];
    const left = k ? 9 : 0, right = 9;
    const bend = (x, y) => [x + 0.09 * Math.sin(y * 1.5 + 0.5) + 0.012 * Math.sin(y * 7 + k * 1.7), y + 0.012 * Math.sin(x * 8 + k)];
    if (k) for (let d = Math.min(left, 1.9); d > 0; d -= 0.03) pts.push(bend(-a * (1 + 0.05 * d), cy - d));
    if (k) for (let t = 0; t <= 1; t += 0.03 / (Math.PI * Math.max(a, 0.12))) pts.push(bend(-a * Math.cos(Math.PI * t), cy + b * Math.sin(Math.PI * t)));
    for (let d = 0; d < Math.min(right, 1.9); d += 0.03) pts.push(bend(a * (1 + 0.05 * d), cy - d));
    const cuts = k < 1 ? [38] : Array.from({ length: k > 5 ? 3 : 2 }, () => rnd() * pts.length);
    let run = [];
    pts.forEach(([x, y], i) => {
      const open = inside(x, y, 1.03) && !cuts.some(c => Math.abs(c - i) < 2.6);
      if (open) run.push([x, y]);
      if (!open || i === pts.length - 1) { if (run.length > 8) runs.push(run); run = []; }
    });
  }
  return runs;
}

function tileSpots(runs, n) {
  const all = runs.flat().filter(([x, y]) => inside(x, y, 0.93)), spots = [[0.02, 0.1]];
  while (spots.length < n) {
    let best = null, far = -1;
    for (let i = 0; i < all.length; i += 2) {
      const p = all[i]; let d = 9;
      for (const s of spots) d = Math.min(d, Math.hypot(p[0] - s[0], p[1] - s[1]));
      if (d > far) { far = d; best = p; }
    }
    spots.push(best);
  }
  return spots;
}

function roundedShape(s, r) {
  const h = s / 2, p = new THREE.Shape();
  p.moveTo(-h + r, -h); p.lineTo(h - r, -h); p.quadraticCurveTo(h, -h, h, -h + r); p.lineTo(h, h - r); p.quadraticCurveTo(h, h, h - r, h);
  p.lineTo(-h + r, h); p.quadraticCurveTo(-h, h, -h, h - r); p.lineTo(-h, -h + r); p.quadraticCurveTo(-h, -h, -h + r, -h);
  return p;
}

export function mount(host, { atlas, count = 33, still = false, ties = [], ridge = '#0c9565', base = '#04402d', onHover = () => {}, onPick = () => {}, onReady = () => {} }) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: still === 'poster' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30);
  camera.position.set(0, 0, 8.1);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.42;
  const sun = new THREE.DirectionalLight('#fff1d6', 2.5);
  sun.position.set(-2.6, 3.8, 5); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 2, far: 12 });
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#9dffd8', 1.5); rim.position.set(4, -2, 1.5); scene.add(rim);

  const print = new THREE.Group(); scene.add(print);
  const runs = ridgePaths(), parts = [];
  for (const run of runs) {
    const pts = run.filter((_, i) => i % 2 === 0 || i === run.length - 1).map(([x, y]) => lift(x, y).addScaledVector(normal(x, y), 0.028));
    const curve = new THREE.CatmullRomCurve3(pts);
    parts.push(new THREE.TubeGeometry(curve, Math.max(8, pts.length * 2), TUBE, 12));
    for (const e of [pts[0], pts[pts.length - 1]]) parts.push(new THREE.SphereGeometry(TUBE, 14, 10).translate(e.x, e.y, e.z));
  }
  const gloss = (color, rough) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.75, clearcoatRoughness: 0.22 });
  const ridges = new THREE.Mesh(mergeGeometries(parts), gloss(ridge, 0.34)); ridges.castShadow = ridges.receiveShadow = true; print.add(ridges);
  const pad = new THREE.SphereGeometry(1, 72, 56), pp = pad.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i) * (RX + 0.02), y = pp.getY(i) * (RY + 0.02), z = pp.getZ(i);
    pp.setXYZ(i, x, y, z >= 0 ? Math.max(0.02, height(x, y) - 0.0) * Math.min(1, z * 3 + 0.12) : z * 0.2);
  }
  pad.computeVertexNormals();
  const body = new THREE.Mesh(pad, new THREE.MeshStandardMaterial({ color: base, roughness: 0.85, envMapIntensity: 0.4 })); body.receiveShadow = true; print.add(body);

  const shape = roundedShape(0.2, 0.046), tiles = [];
  const faceGeo = new THREE.ShapeGeometry(shape, 6);
  const sideGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 2, curveSegments: 6 });
  const sideMat = new THREE.MeshStandardMaterial({ color: '#fffdf6', roughness: 0.5 });
  const faceMat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.7 });
  const rnd = seeded(9), z = new THREE.Vector3(0, 0, 1);
  tileSpots(runs, count).forEach(([x, y], i) => {
    const g = new THREE.Group(), n = normal(x, y), uv = faceGeo.clone(), a = uv.attributes.position, t = uv.attributes.uv;
    for (let v = 0; v < a.count; v++) t.setXY(v, ((i % 6) + a.getX(v) / 0.2 + 0.5) / 6, 1 - (Math.floor(i / 6) + 0.5 - a.getY(v) / 0.2) / 6);
    const side = new THREE.Mesh(sideGeo, sideMat), face = new THREE.Mesh(uv, faceMat);
    side.castShadow = true; face.position.z = 0.0435; face.receiveShadow = true;
    g.add(side, face);
    g.userData = { i, home: lift(x, y).addScaledVector(n, 0.082), n, s: 1, to: 1 };
    g.position.copy(g.userData.home);
    g.quaternion.setFromUnitVectors(z, n).multiply(new THREE.Quaternion().setFromAxisAngle(z, (rnd() - 0.5) * 0.55));
    side.userData = face.userData = g.userData; tiles.push(g); print.add(g);
  });

  const tex = new THREE.TextureLoader().load(atlas, () => { faceMat.map = tex; faceMat.needsUpdate = true; draw(); onReady(canvas); });
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;

  /* A tile lifts when it is pointed at; the projects it is tied to lift with it. */
  let chosen = new Set();
  function settle() {
    const i = hot ? hot.userData.i : -1, near = new Set();
    for (const [a, b] of ties) { if (a === i) near.add(b); if (b === i) near.add(a); }
    for (const g of tiles) { const n = g.userData.i; g.userData.to = n === i ? 1.7 : near.has(n) ? 1.32 : chosen.has(n) ? 1.45 : i >= 0 || chosen.size ? 0.78 : 1; }
  }
  const aim = { x: -0.06, y: -0.3 }, spin = { x: aim.x, y: aim.y }, held = { x: 0, y: 0 };
  let raf = 0, seen = false, drag = null, hot = null, moved = 0;
  const pointer = new THREE.Vector2(9, 9), ray = new THREE.Raycaster();
  function size() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); draw();
  }
  function draw() { print.rotation.set(spin.x, spin.y, 0.1); renderer.render(scene, camera); }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const idle = drag ? 0 : 1;
    spin.x += (aim.x + held.x + idle * Math.sin(t / 2300) * 0.035 - spin.x) * 0.07;
    spin.y += (aim.y + held.y + idle * Math.sin(t / 3100) * 0.11 - spin.y) * 0.07;
    for (const g of tiles) { const u = g.userData; if (Math.abs(u.to - u.s) > 0.002) { u.s += (u.to - u.s) * 0.2; g.scale.setScalar(u.s); g.position.copy(u.home).addScaledVector(u.n, (u.s - 1) * 0.16); } }
    draw();
    if (hot) { const v = hot.getWorldPosition(new THREE.Vector3()).project(camera); onHover(hot.userData.i, (v.x + 1) / 2 * host.clientWidth, (1 - v.y) / 2 * host.clientHeight); }
  }
  const play = () => { if (!raf && seen && !still && !document.hidden) raf = requestAnimationFrame(frame); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  function look(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects([...tiles, ridges], true)[0], g = hit && hit.object !== ridges ? hit.object.parent : null;
    if (g !== hot) { hot = g; settle(); if (!hot) onHover(-1); }
    canvas.style.cursor = g ? 'pointer' : hit ? (drag ? 'grabbing' : 'grab') : '';
  }
  if (!still) {
    addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' && !drag) return;
      aim.y = -0.3 + (e.clientX / innerWidth - 0.4) * 0.5; aim.x = -0.06 + (e.clientY / innerHeight - 0.5) * 0.3;
      if (drag) { held.y = Math.max(-0.95, Math.min(0.95, drag.y + (e.clientX - drag.px) * 0.006)); held.x = Math.max(-0.5, Math.min(0.5, drag.x + (e.clientY - drag.py) * 0.004)); moved = Math.max(moved, Math.hypot(e.clientX - drag.px, e.clientY - drag.py)); }
    }, { passive: true });
    canvas.addEventListener('pointermove', look);
    canvas.addEventListener('pointerleave', () => { if (hot) { hot = null; settle(); onHover(-1); } });
    canvas.addEventListener('pointerdown', e => { drag = { px: e.clientX, py: e.clientY, ...held }; moved = 0; look(e); });
    addEventListener('pointerup', () => { drag = null; }); addEventListener('pointercancel', () => { drag = null; });
    canvas.addEventListener('click', () => { if (hot && moved < 6) onPick(hot.userData.i); });
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? play() : stop(); }).observe(host);
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : play());
  }
  new ResizeObserver(size).observe(host);
  host.append(canvas); size();
  return { canvas, draw, choose(list) { chosen = new Set(list); settle(); } };
}
