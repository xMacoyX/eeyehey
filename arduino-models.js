import * as THREE from 'three';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {COMPONENTS, pinDefinitions, BENCH_Y, unoX, unoZ, UNO_DIGITAL, UNO_POWER, UNO_ANALOG} from './arduino-definitions.js';
export {COMPONENTS, pinDefinitions, BENCH_Y};

// Original procedural models at real scale (1 unit = 1 cm). Geometry follows published
// footprints: Uno R3 68.6 × 53.3 mm, 400-tie breadboard, 1/4 W axial resistor, 5 mm CdS cell, HC-SR04.

const HAS_DOM = typeof document !== 'undefined';
const materialCache = new Map();
function material(key, opts) {
  if (!materialCache.has(key)) materialCache.set(key, new THREE.MeshPhysicalMaterial(opts));
  return materialCache.get(key);
}
const MAT = {
  get pcb() { return material('pcb', {color: 0x086471, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35}); },
  get pcbCore() { return material('pcbCore', {color: 0xb9ad84, roughness: 0.8}); },
  get blackPlastic() { return material('blackPlastic', {color: 0x18191b, roughness: 0.55}); },
  get headerPlastic() { return material('headerPlastic', {color: 0x151617, roughness: 0.42, clearcoat: 0.15}); },
  get socketPlastic() { return material('socketPlastic', {color: 0x1d1e20, roughness: 0.6}); },
  get chipEpoxy() { return material('chipEpoxy', {color: 0x1b1c1e, roughness: 0.7}); },
  get void() { return material('void', {color: 0x050505, roughness: 1}); },
  get tin() { return material('tin', {color: 0xd3d6d9, metalness: 1, roughness: 0.32}); },
  get steel() { return material('steel', {color: 0xc4c9ce, metalness: 1, roughness: 0.26}); },
  get brushed() { return material('brushed', {color: 0xd9dde0, metalness: 1, roughness: 0.38}); },
  get gold() { return material('gold', {color: 0xd8ae5a, metalness: 1, roughness: 0.28}); },
  get whitePlastic() { return material('whitePlastic', {color: 0xf1efe8, roughness: 0.5}); },
  get breadboardPlastic() { return material('breadboardPlastic', {color: 0xf1f0ea, roughness: 0.62, clearcoat: 0.08}); },
  get smdBody() { return material('smdBody', {color: 0x202122, roughness: 0.6}); },
  get capBody() { return material('capBody', {color: 0xa0784e, roughness: 0.65}); },
  get fuse() { return material('fuse', {color: 0x8fa65a, roughness: 0.6}); },
  get ceramic() { return material('ceramic', {color: 0xefe8da, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.15}); },
  get ultrasonicPcb() { return material('ultrasonicPcb', {color: 0x1d55a3, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.35}); },
  get ledOff() { return material('ledOff', {color: 0xe9c75a, roughness: 0.25, transmission: 0, clearcoat: 1, emissive: 0x000000}); },
  get ledOn() { return material('ledOn', {color: 0xffd36a, roughness: 0.2, clearcoat: 1, emissive: 0xffa21a, emissiveIntensity: 3.2}); },
  get ledGreen() { return material('ledGreen', {color: 0x8be59a, roughness: 0.2, clearcoat: 1, emissive: 0x2bff62, emissiveIntensity: 1.6}); },
  get ledDim() { return material('ledDim', {color: 0xf3e3b0, roughness: 0.25, clearcoat: 1}); },
  get ledFrame() { return material('ledFrame', {color: 0xf4f2ec, roughness: 0.4}); },
  get rubberBlack() { return material('rubberBlack', {color: 0x2a2b2d, roughness: 0.75}); },
  get dupont() { return material('dupont', {color: 0x141516, roughness: 0.5}); },
  get hit() {
    if (!materialCache.has('hit')) materialCache.set('hit', new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false}));
    return materialCache.get('hit');
  },
};

// ---------- geometry helpers ----------
function add(parent, geometry, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const rbox = (w, h, d, r = 0.02, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Many identical small parts merged into one mesh (fast to render, raycast and preview).
const _o = new THREE.Object3D();
function merged(parent, geometry, mat, transforms) {
  if (!transforms.length) return null;
  const parts = transforms.map(([x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1]) => {
    _o.position.set(x, y, z); _o.rotation.set(rx, ry, rz); _o.scale.set(sx, sy, sz); _o.updateMatrix();
    return geometry.clone().applyMatrix4(_o.matrix);
  });
  const g = mergeGeometries(parts);
  parts.forEach(p => p.dispose());
  geometry.dispose();
  return add(parent, g, mat);
}

// Round-cornered wire path (component leads, header pins).
function bentWire(points, radius, bend, mat, parent, radial = 8) {
  const path = new THREE.CurvePath();
  const v = points.map(p => new THREE.Vector3(...p));
  let start = v[0];
  for (let i = 1; i < v.length - 1; i++) {
    const a = v[i - 1], b = v[i], c = v[i + 1];
    const r = Math.min(bend, a.distanceTo(b) / 2, b.distanceTo(c) / 2);
    const p1 = b.clone().add(a.clone().sub(b).normalize().multiplyScalar(r));
    const p2 = b.clone().add(c.clone().sub(b).normalize().multiplyScalar(r));
    if (start.distanceTo(p1) > 1e-5) path.add(new THREE.LineCurve3(start, p1));
    path.add(new THREE.QuadraticBezierCurve3(p1, b, p2));
    start = p2;
  }
  path.add(new THREE.LineCurve3(start, v[v.length - 1]));
  const segments = Math.max(16, Math.round(path.getLength() * 30));
  return add(parent, new THREE.TubeGeometry(path, segments, radius, radial, false), mat);
}

function hitTarget(parent, pin, w = 0.22, h = 0.26, d = 0.22) {
  const m = add(parent, box(w, h, d), MAT.hit, pin.x, pin.y, pin.z);
  m.userData.pin = pin.id;
  m.userData.hitTarget = true;
  return m;
}

// ---------- canvas textures ----------
const canvasCache = new Map();
function cachedCanvas(key, w, h, draw) {
  if (!HAS_DOM) return null;
  if (!canvasCache.has(key)) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    canvasCache.set(key, c);
  }
  return canvasCache.get(key);
}
function texture(canvas, anisotropy = 8) {
  if (!canvas) return null;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
function text(ctx, s, x, y, size, {align = 'center', rot = 0, weight = 600, color = '#f2f5f4', baseline = 'middle', italic = false} = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = color;
  ctx.fillText(s, 0, 0);
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
}
function seeded(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Plane lying on an XZ surface, textured from a sub-rectangle of a larger canvas.
function topPlane(parent, tex, mat, x0, x1, z0, z1, y, full) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv, pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const x = pos.getX(i) + (x0 + x1) / 2, z = pos.getZ(i) + (z0 + z1) / 2;
    uv.setXY(i, (x - full.x0) / (full.x1 - full.x0), 1 - (z - full.z0) / (full.z1 - full.z0));
  }
  const m = add(parent, g, mat, (x0 + x1) / 2, y, (z0 + z1) / 2);
  m.userData.overlay = true;
  return m;
}
function labelMaterial(canvas, {fallback = MAT.blackPlastic, ...opts} = {}) {
  const map = texture(canvas);
  return map ? new THREE.MeshPhysicalMaterial({map, alphaTest: 0.5, roughness: 0.5, ...opts}) : fallback;
}

// ======================================================================
// Arduino Uno R3
// ======================================================================
const PB = BENCH_Y + 0.07;      // PCB bottom (rests on through-hole solder joints)
const PT = PB + 0.16;           // PCB top surface
const HEADER_H = 0.85;          // female header height
const UNO_HOLES = [[550, 100], [600, 2000], [2600, 300], [2600, 1400]];
const UNO_OUTLINE = [[0, 0], [2600, 0], [2700, 100], [2700, 2000], [2600, 2100], [0, 2100]];
const U = (X, Y) => [unoX(X), unoZ(Y)];

function unoSilkscreen() {
  const s = 2048 / 2700, W = 2048, H = Math.round(2100 * s);
  return cachedCanvas('uno', W, H, ctx => {
    const P = (X, Y) => [X * s, (2100 - Y) * s];
    const L = mil => mil * s;
    // Board body, clipped to the outline with mounting holes cut out.
    ctx.beginPath();
    UNO_OUTLINE.forEach(([X, Y], i) => ctx[i ? 'lineTo' : 'moveTo'](...P(X, Y)));
    ctx.closePath();
    for (const [X, Y] of UNO_HOLES) { const [x, y] = P(X, Y); ctx.moveTo(x + L(64), y); ctx.arc(x, y, L(64), 0, Math.PI * 2, true); }
    ctx.save();
    ctx.clip('evenodd');
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#0a6c79'); grad.addColorStop(1, '#07606d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Copper pour texture: very faint mottling.
    const rnd = seeded(7);
    ctx.fillStyle = 'rgba(0,40,48,0.05)';
    for (let i = 0; i < 1600; i++) ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 5);

    // Traces under soldermask (raised copper reads lighter).
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const trace = (pts, w = 9, color = 'rgba(96,205,214,0.32)') => {
      ctx.strokeStyle = color; ctx.lineWidth = L(w);
      ctx.beginPath(); pts.forEach(([X, Y], i) => ctx[i ? 'lineTo' : 'moveTo'](...P(X, Y))); ctx.stroke();
    };
    const via = (X, Y) => {
      const [x, y] = P(X, Y);
      ctx.fillStyle = 'rgba(150,230,235,0.55)'; ctx.beginPath(); ctx.arc(x, y, L(16), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#063f47'; ctx.beginPath(); ctx.arc(x, y, L(7), 0, Math.PI * 2); ctx.fill();
    };
    const chipTop = Array.from({length: 14}, (_, k) => 1300 + k * 100);
    const digitalX = UNO_DIGITAL.map(([, X]) => X).sort((a, b) => a - b);
    digitalX.forEach((X, i) => {
      const Xc = chipTop[Math.min(13, Math.round(i * 13 / (digitalX.length - 1)))];
      const turn = 1840 - (i % 6) * 32;
      const yEnd = Math.max(880, turn - Math.abs(Xc - X));
      trace([[X, 1960], [X, turn], [Xc, turn - Math.abs(Xc - X)], [Xc, 880]]);
      if (i % 4 === 1) via(Xc, Math.min(yEnd + 40, 1500));
    });
    [...UNO_ANALOG].forEach(([, X], i) => {
      const Xc = 1900 + i * 100;
      trace([[X, 140], [X, 260 + i * 12], [Xc, 260 + i * 12 + Math.abs(Xc - X)], [Xc, 420]]);
    });
    trace([[1440, 140], [1440, 300], [1150, 300], [1150, 640], [1000, 640]], 24);
    trace([[1540, 140], [1540, 230], [880, 230], [760, 350]], 24);
    trace([[1740, 140], [1740, 200], [700, 200], [480, 420]], 22);
    trace([[400, 1525], [560, 1525], [700, 1400], [800, 1400]], 12);
    trace([[400, 1460], [560, 1460], [650, 1360], [800, 1340]], 12);
    trace([[940, 1350], [1100, 1350], [1180, 1430], [1180, 1700], [1100, 1760]], 9);
    trace([[940, 1300], [1250, 1300]], 9);
    trace([[2450, 950], [2450, 860], [2300, 860]], 9);
    trace([[2550, 1150], [2620, 1220], [2620, 1700], [2520, 1800]], 9);
    trace([[1290, 1680], [1450, 1680], [1550, 1580], [1650, 1580]], 7);
    trace([[1290, 1560], [1200, 1560], [1000, 1360]], 7);
    trace([[1290, 1460], [1220, 1460], [1100, 1340]], 7);
    for (const [X, Y] of [[1180, 1560], [2250, 1450], [1600, 1040], [950, 1150], [2080, 1660], [700, 1000]]) via(X, Y);

    // Silkscreen.
    const ink = '#f1f5f3';
    const lbl = (str, X, Y, size, opt = {}) => text(ctx, str, ...P(X, Y), L(size), {color: ink, ...opt});
    const digitalLabels = {D0: 'RX◂0', D1: 'TX▸1', D2: '2', D3: '~3', D4: '4', D5: '~5', D6: '~6', D7: '7', D8: '8', D9: '~9', D10: '~10', D11: '~11', D12: '12', D13: '13', GND3: 'GND', AREF: 'AREF', SDA: 'SDA', SCL: 'SCL'};
    for (const [id, X] of UNO_DIGITAL) lbl(digitalLabels[id], X, 1920, 50, {rot: -Math.PI / 2, align: 'right'});
    lbl('DIGITAL (PWM~)', 1880, 1650, 62, {weight: 700});
    const powerLabels = {NC: '', IOREF: 'IOREF', RESET: 'RESET', '3V3': '3.3V', '5V': '5V', GND: 'GND', GND2: 'GND', VIN: 'Vin'};
    for (const [id, X] of UNO_POWER) lbl(powerLabels[id], X, 175, 46, {rot: -Math.PI / 2, align: 'left'});
    for (const [id, X] of UNO_ANALOG) lbl(id, X, 175, 50, {rot: -Math.PI / 2, align: 'left'});
    lbl('POWER', 1390, 385, 58, {weight: 700});
    lbl('ANALOG IN', 2290, 385, 58, {weight: 700});
    // Header bracket lines.
    ctx.strokeStyle = ink; ctx.lineWidth = L(7);
    const line = pts => { ctx.beginPath(); pts.forEach(([X, Y], i) => ctx[i ? 'lineTo' : 'moveTo'](...P(X, Y))); ctx.stroke(); };
    line([[1000, 330], [1000, 385], [1270, 385]]); line([[1510, 385], [1780, 385], [1780, 330]]);
    line([[2000, 330], [2000, 385], [2110, 385]]); line([[2470, 385], [2580, 385], [2580, 330]]);
    // Product marking (generic lettering, no logo artwork).
    lbl('UNO', 1880, 1250, 250, {weight: 800, italic: true});
    lbl('ARDUINO', 1880, 1060, 64, {weight: 700});
    ctx.lineWidth = L(14);
    for (const dx of [-62, 62]) { const [x, y] = P(1880 + dx, 1440); ctx.beginPath(); ctx.arc(x, y, L(58), 0, Math.PI * 2); ctx.stroke(); }
    lbl('−', 1818, 1440, 80, {weight: 800}); lbl('+', 1942, 1440, 80, {weight: 800});
    // Component outlines / legends.
    ctx.lineWidth = L(6);
    const rect = (X0, Y0, X1, Y1) => { const [x0, y0] = P(X0, Y1), [x1, y1] = P(X1, Y0); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); };
    rect(1215, 430, 2685, 850);
    rect(640, 1210, 960, 1490);
    rect(2340, 890, 2560, 1210);
    rect(850, 1650, 1150, 1850);
    for (const [X, Y] of [[660, 300], [660, 560]]) { const [x, y] = P(X, Y); ctx.beginPath(); ctx.arc(x, y, L(140), 0, Math.PI * 2); ctx.stroke(); lbl('+', X + 160, Y + 90, 60); }
    lbl('L', 1205, 1680, 48); lbl('TX', 1190, 1560, 44); lbl('RX', 1190, 1460, 44);
    lbl('ON', 2470, 1480, 48);
    lbl('RESET', 330, 1760, 44);
    lbl('ICSP', 2450, 830, 46); lbl('ICSP', 1000, 1600, 42);
    lbl('1', 2600, 1150, 40); lbl('1', 1170, 1700, 36);
    // Pin-1 dots.
    ctx.fillStyle = ink;
    for (const [X, Y] of [[2690, 640], [700, 1470]]) { const [x, y] = P(X, Y); ctx.beginPath(); ctx.arc(x, y, L(14), 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  });
}

function chipTopCanvas(key, lines, w, h, notch) {
  return cachedCanvas(key, w, h, (ctx) => {
    ctx.fillStyle = '#1e1f21'; ctx.fillRect(0, 0, w, h);
    const rnd = seeded(key.length * 31);
    for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(255,255,255,${0.012 + rnd() * 0.02})`; ctx.fillRect(rnd() * w, rnd() * h, 2, 2); }
    if (notch === 'end') { ctx.fillStyle = '#121314'; ctx.beginPath(); ctx.arc(w, h / 2, h * 0.16, 0, Math.PI * 2); ctx.fill(); }
    if (notch === 'start') { ctx.fillStyle = '#121314'; ctx.beginPath(); ctx.arc(0, h / 2, h * 0.16, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#151617'; ctx.beginPath(); ctx.arc(notch === 'end' ? w - h * 0.38 : notch === 'start' ? h * 0.38 : h * 0.18, notch === 'end' || notch === 'start' ? h * 0.78 : h * 0.18, h * 0.07, 0, Math.PI * 2); ctx.fill();
    lines.forEach(([str, size, y]) => text(ctx, str, w * (notch === 'end' ? 0.46 : notch === 'start' ? 0.54 : 0.5), h * y, h * size, {color: '#9a9b9c', weight: 500}));
  });
}

function femaleHeader(root, positions, Y) {
  const xs = positions.map(unoX), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const len = x1 - x0 + 0.254, z = unoZ(Y), cx = (x0 + x1) / 2;
  add(root, rbox(len - 0.006, HEADER_H, 0.254, 0.018), MAT.headerPlastic, cx, PT + HEADER_H / 2, z);
  merged(root, box(0.1, 0.02, 0.1), MAT.void, xs.map(x => [x, PT + HEADER_H - 0.005, z]));
  // Contact springs visible deep in each opening + groove lines between positions.
  merged(root, box(0.05, 0.01, 0.03), MAT.tin, xs.map(x => [x, PT + HEADER_H - 0.03, z + 0.02]));
  merged(root, box(0.008, HEADER_H * 0.92, 0.262), MAT.void, xs.slice(1).map(x => [x - 0.127, PT + HEADER_H / 2, z]));
  // Through-hole tails under the board (the board rests on these).
  merged(root, box(0.064, 0.08, 0.064), MAT.tin, xs.map(x => [x, PB - 0.035, z]));
}

function maleHeader(root, cols, rows, pinMat = MAT.gold) {
  const xs = cols.map(unoX), zs = rows.map(unoZ);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const w = Math.max(...xs) - Math.min(...xs) + 0.254, d = Math.max(...zs) - Math.min(...zs) + 0.254;
  add(root, rbox(w - 0.01, 0.25, d - 0.01, 0.02), MAT.headerPlastic, cx, PT + 0.125, cz);
  const pins = [];
  for (const x of xs) for (const z of zs) pins.push([x, PT + 0.25 + 0.27, z]);
  merged(root, rbox(0.064, 0.6, 0.064, 0.012), pinMat, pins);
}

function smd(root, X, Y, rot, kind) {
  const [x, z] = U(X, Y);
  const g = new THREE.Group();
  g.position.set(x, PT, z);
  g.rotation.y = rot * Math.PI / 180;
  root.add(g);
  if (kind === 'r' || kind === 'c') {
    add(g, box(0.1, 0.045, 0.08), kind === 'r' ? MAT.smdBody : MAT.capBody, 0, 0.024, 0);
    merged(g, box(0.03, 0.05, 0.082), MAT.tin, [[-0.065, 0.025, 0], [0.065, 0.025, 0]]);
  } else if (kind === 'sot23') {
    add(g, rbox(0.29, 0.1, 0.13, 0.01), MAT.chipEpoxy, 0, 0.06, 0);
    merged(g, box(0.04, 0.03, 0.08), MAT.tin, [[-0.095, 0.015, -0.1], [0.095, 0.015, -0.1], [0, 0.015, 0.1]]);
  } else if (kind === 'diode') {
    add(g, rbox(0.43, 0.2, 0.26, 0.02), MAT.chipEpoxy, 0, 0.1, 0);
    add(g, box(0.05, 0.005, 0.24), MAT.whitePlastic, -0.15, 0.2, 0);
    merged(g, box(0.08, 0.03, 0.14), MAT.tin, [[-0.25, 0.015, 0], [0.25, 0.015, 0]]);
  } else if (kind === 'fuse') {
    add(g, rbox(0.45, 0.12, 0.32, 0.015), MAT.fuse, 0, 0.065, 0);
    merged(g, box(0.06, 0.13, 0.33), MAT.tin, [[-0.215, 0.065, 0], [0.215, 0.065, 0]]);
  }
}

function soic(root, X, Y, pins, w, l, rot = 0, mat = MAT.chipEpoxy) {
  const [x, z] = U(X, Y);
  const g = new THREE.Group();
  g.position.set(x, PT, z);
  g.rotation.y = rot;
  root.add(g);
  add(g, rbox(l, 0.15, w, 0.012), mat, 0, 0.1, 0);
  const t = [], n = pins / 2;
  for (let i = 0; i < n; i++) for (const sgn of [-1, 1]) t.push([(i - (n - 1) / 2) * 0.127, 0.03, sgn * (w / 2 + 0.06)]);
  merged(g, box(0.042, 0.03, 0.14), MAT.tin, t);
  return g;
}

function electrolytic(root, X, Y) {
  const [x, z] = U(X, Y);
  const g = new THREE.Group(); g.position.set(x, PT, z); root.add(g);
  add(g, rbox(0.66, 0.1, 0.66, 0.03), MAT.blackPlastic, 0, 0.05, 0);
  const prof = [[0.3, 0], [0.315, 0.02], [0.315, 0.4], [0.302, 0.42], [0.302, 0.445], [0.315, 0.47], [0.315, 0.53], [0.3, 0.55], [0.29, 0.552]].map(([r, y]) => new THREE.Vector2(r, y));
  add(g, new THREE.LatheGeometry(prof, 40), MAT.brushed, 0, 0.1, 0);
  const topCanvas = cachedCanvas('capTop', 256, 256, (ctx, w) => {
    const r = w / 2;
    const grad = ctx.createRadialGradient(r, r, 0, r, r, r); grad.addColorStop(0, '#e2e5e7'); grad.addColorStop(1, '#b8bdc1');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(r, r, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1b1d'; ctx.beginPath(); ctx.arc(r, r, r, Math.PI * 0.62, Math.PI * 1.38); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(70,74,78,0.75)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(r * 0.45, r); ctx.lineTo(r * 1.6, r); ctx.moveTo(r * 1.02, r * 0.4); ctx.lineTo(r * 1.02, r * 1.6); ctx.stroke();
    text(ctx, '47', r * 1.3, r * 0.62, 34, {color: '#5a5e62'});
  });
  const top = add(g, new THREE.CircleGeometry(0.29, 40).rotateX(-Math.PI / 2), labelMaterial(topCanvas, {metalness: 0.7, roughness: 0.35, alphaTest: 0, fallback: MAT.brushed}), 0, 0.652, 0);
  top.userData.overlay = true;
}

function usbB(root) {
  const front = unoX(-250), back = unoX(400), z = unoZ(1525), w = 1.2, h = 1.09, sleeve = 0.42;
  const g = new THREE.Group(); g.position.set(front, PT, z); root.add(g);
  // Front sleeve with the chamfered USB-B opening.
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2, h); shape.lineTo(-w / 2, h); shape.closePath();
  const ow = 0.845, oh = 0.778, ob = (h - oh) / 2, c = 0.17;
  const hole = new THREE.Path();
  hole.moveTo(-ow / 2, ob); hole.lineTo(-ow / 2, ob + oh - c); hole.lineTo(-ow / 2 + c, ob + oh); hole.lineTo(ow / 2 - c, ob + oh); hole.lineTo(ow / 2, ob + oh - c); hole.lineTo(ow / 2, ob); hole.closePath();
  shape.holes.push(hole);
  const sleeveGeo = new THREE.ExtrudeGeometry(shape, {depth: sleeve, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 4});
  const sl = add(g, sleeveGeo, MAT.steel, 0, 0, 0);
  sl.rotation.y = Math.PI / 2;
  // Body behind the sleeve.
  add(g, rbox(back - front - sleeve, h, w, 0.03), MAT.steel, sleeve + (back - front - sleeve) / 2, h / 2, 0);
  // Interior: dark cavity back wall, white tongue with contacts.
  add(g, box(0.02, oh, ow), MAT.void, sleeve - 0.01, ob + oh / 2, 0);
  add(g, box(sleeve - 0.04, oh * 0.98, 0.012), MAT.void, sleeve / 2, ob + oh / 2, ow / 2 - 0.008);
  add(g, box(sleeve - 0.04, oh * 0.98, 0.012), MAT.void, sleeve / 2, ob + oh / 2, -ow / 2 + 0.008);
  add(g, box(sleeve - 0.04, 0.012, ow), MAT.void, sleeve / 2, ob + 0.008, 0);
  add(g, rbox(sleeve - 0.06, 0.3, 0.56, 0.015), MAT.whitePlastic, sleeve / 2 + 0.02, ob + oh * 0.5, 0);
  merged(g, box(sleeve - 0.12, 0.012, 0.07), MAT.gold, [-0.18, -0.06, 0.06, 0.18].map(dz => [sleeve / 2 + 0.03, ob + oh * 0.5 + 0.156, dz]));
  // Stamped ridges on the shell top.
  merged(g, rbox(0.5, 0.02, 0.06, 0.008), MAT.steel, [[0.95, h + 0.005, -0.35], [0.95, h + 0.005, 0.35]]);
  // Mounting tabs under the board edge.
  merged(g, box(0.1, 0.14, 0.04), MAT.tin, [[1.0, -0.17, -w / 2 + 0.02], [1.0, -0.17, w / 2 - 0.02]]);
}

function barrelJack(root) {
  const front = unoX(-75), back = unoX(475), z = unoZ(400), w = 0.9, h = 1.1, sleeve = 0.5, hc = 0.62;
  const g = new THREE.Group(); g.position.set(front, PT, z); root.add(g);
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(w / 2, h - 0.08); shape.quadraticCurveTo(w / 2, h, w / 2 - 0.08, h); shape.lineTo(-w / 2 + 0.08, h); shape.quadraticCurveTo(-w / 2, h, -w / 2, h - 0.08); shape.closePath();
  const hole = new THREE.Path(); hole.absarc(0, hc, 0.32, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const front3d = add(g, new THREE.ExtrudeGeometry(shape, {depth: sleeve, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 32}), MAT.blackPlastic);
  front3d.rotation.y = Math.PI / 2;
  add(g, rbox(back - front - sleeve, h * 0.92, w, 0.04), MAT.blackPlastic, sleeve + (back - front - sleeve) / 2, h * 0.46, 0);
  const cavity = add(g, new THREE.CylinderGeometry(0.32, 0.32, sleeve - 0.02, 32, 1, true), new THREE.MeshStandardMaterial({color: 0x070707, roughness: 1, side: THREE.BackSide}), sleeve / 2, hc, 0);
  cavity.rotation.z = Math.PI / 2;
  const backWall = add(g, new THREE.CircleGeometry(0.32, 32), MAT.void, sleeve - 0.01, hc, 0); backWall.rotation.y = -Math.PI / 2;
  const pin = add(g, new THREE.CylinderGeometry(0.1, 0.1, sleeve - 0.08, 20), MAT.tin, sleeve / 2 + 0.04, hc, 0); pin.rotation.z = Math.PI / 2;
  // Side spring contact visible at the bottom of the bore.
  add(g, box(sleeve - 0.12, 0.02, 0.12), MAT.tin, sleeve / 2 + 0.03, hc - 0.29, 0);
}

function dipChip(root) {
  const [x, z] = U(1950, 640);
  const g = new THREE.Group(); g.position.set(x, PT, z); root.add(g);
  const len = 3.62, sockH = 0.33;
  // Socket frame: two rails with contact openings, end bars, open centre.
  merged(g, rbox(len, sockH, 0.24, 0.02), MAT.socketPlastic, [[0, sockH / 2, -0.381], [0, sockH / 2, 0.381]]);
  merged(g, rbox(0.2, sockH * 0.85, 0.55, 0.02), MAT.socketPlastic, [[-len / 2 + 0.1, sockH * 0.425, 0], [len / 2 - 0.1, sockH * 0.425, 0]]);
  const holes = [];
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) holes.push([(i - 6.5) * 0.254, sockH + 0.002, s * 0.381]);
  merged(g, box(0.07, 0.01, 0.07), MAT.void, holes);
  // Chip body.
  const bodyY = sockH + 0.08, bodyH = 0.33;
  add(g, rbox(3.56, bodyH, 0.66, 0.03, 3), MAT.chipEpoxy, 0, bodyY + bodyH / 2, 0);
  const top = topPlane(g, null, labelMaterial(chipTopCanvas('dip', [['ATMEGA328P', 0.2, 0.42], ['-PU  2148', 0.15, 0.68]], 1024, 190, 'end'), {alphaTest: 0, roughness: 0.7, fallback: MAT.chipEpoxy}), -1.75, 1.75, -0.3, 0.3, bodyY + bodyH + 0.001, {x0: -1.75, x1: 1.75, z0: -0.3, z1: 0.3});
  top.userData.overlay = true;
  // Gull legs: shoulder out of the body, then down into the socket.
  const shoulders = [], drops = [];
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) {
    const lx = (i - 6.5) * 0.254;
    shoulders.push([lx, bodyY + 0.13, s * 0.36]);
    drops.push([lx, sockH + 0.02, s * 0.381]);
  }
  merged(g, box(0.12, 0.028, 0.08), MAT.tin, shoulders);
  merged(g, box(0.07, 0.24, 0.028), MAT.tin, drops);
}

function tqfp(root, X, Y) {
  const [x, z] = U(X, Y);
  const g = new THREE.Group(); g.position.set(x, PT, z); root.add(g);
  add(g, rbox(0.7, 0.1, 0.7, 0.01), MAT.chipEpoxy, 0, 0.07, 0);
  const t = [];
  for (let i = 0; i < 8; i++) {
    const o = (i - 3.5) * 0.08;
    t.push([o, 0.025, 0.42, 0, 0], [o, 0.025, -0.42, 0, 0], [0.42, 0.025, o, 0, Math.PI / 2], [-0.42, 0.025, o, 0, Math.PI / 2]);
  }
  merged(g, box(0.03, 0.02, 0.16), MAT.tin, t);
  topPlane(g, null, labelMaterial(chipTopCanvas('tqfp', [['ATMEGA16U2', 0.12, 0.45], ['MU', 0.12, 0.62]], 256, 256, 'dot'), {alphaTest: 0, roughness: 0.7, fallback: MAT.chipEpoxy}), -0.34, 0.34, -0.34, 0.34, 0.121, {x0: -0.34, x1: 0.34, z0: -0.34, z1: 0.34});
}

function crystal(root, X, Y, len = 1.15, wid = 0.47, hgt = 0.35, mark = '16.000') {
  const [x, z] = U(X, Y);
  const g = new THREE.Group(); g.position.set(x, PT, z); root.add(g);
  const r = wid / 2, shape = new THREE.Shape();
  shape.moveTo(-len / 2 + r, -r); shape.lineTo(len / 2 - r, -r); shape.absarc(len / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false); shape.lineTo(-len / 2 + r, r); shape.absarc(-len / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const geo = new THREE.ExtrudeGeometry(shape, {depth: hgt - 0.03, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 3, curveSegments: 24});
  const m = add(g, geo, MAT.brushed, 0, 0.02, 0);
  m.rotation.x = -Math.PI / 2;
  add(g, rbox(len * 0.95, 0.03, wid * 0.95, 0.01), MAT.blackPlastic, 0, 0.015, 0);
  const markCanvas = cachedCanvas('xtal' + mark, 256, 96, (ctx, w, h) => text(ctx, mark, w / 2, h / 2, 56, {color: '#6f757a', weight: 700}));
  topPlane(g, null, labelMaterial(markCanvas, {metalness: 0.6, roughness: 0.5, transparent: true, alphaTest: 0.1}), -len * 0.3, len * 0.3, -wid * 0.25, wid * 0.25, hgt + 0.022, {x0: -len * 0.3, x1: len * 0.3, z0: -wid * 0.25, z1: wid * 0.25});
}

function tactileButton(root, X, Y) {
  const [x, z] = U(X, Y);
  const g = new THREE.Group(); g.position.set(x, PT, z); root.add(g);
  add(g, rbox(0.6, 0.2, 0.6, 0.02), MAT.blackPlastic, 0, 0.1, 0);
  add(g, rbox(0.62, 0.03, 0.62, 0.01), MAT.steel, 0, 0.215, 0);
  merged(g, box(0.06, 0.18, 0.12), MAT.steel, [[-0.31, 0.1, -0.18], [-0.31, 0.1, 0.18], [0.31, 0.1, -0.18], [0.31, 0.1, 0.18]]);
  add(g, new THREE.CylinderGeometry(0.17, 0.18, 0.13, 32), MAT.rubberBlack, 0, 0.29, 0);
}

function smdLed(root, X, Y, topMat) {
  const [x, z] = U(X, Y);
  const g = new THREE.Group(); g.position.set(x, PT, z); root.add(g);
  add(g, box(0.2, 0.04, 0.125), MAT.ledFrame, 0, 0.02, 0);
  const lens = add(g, rbox(0.15, 0.05, 0.11, 0.015), topMat, 0, 0.065, 0);
  merged(g, box(0.035, 0.05, 0.127), MAT.tin, [[-0.09, 0.025, 0], [0.09, 0.025, 0]]);
  return lens;
}

function glowSprite() {
  const c = cachedCanvas('glow', 128, 128, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,214,120,1)'); g.addColorStop(0.25, 'rgba(255,170,50,0.55)'); g.addColorStop(1, 'rgba(255,140,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
  });
  if (!c) return null;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: texture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true}));
  s.scale.set(0.7, 0.7, 0.7);
  return s;
}

function buildUno(root, pins, pickables) {
  // PCB (FR-4 core visible on the edges).
  const shape = new THREE.Shape();
  UNO_OUTLINE.forEach(([X, Y], i) => shape[i ? 'lineTo' : 'moveTo'](unoX(X), -unoZ(Y)));
  for (const [X, Y] of UNO_HOLES) { const h = new THREE.Path(); h.absarc(unoX(X), -unoZ(Y), 64 * 0.00254, 0, Math.PI * 2, true); shape.holes.push(h); }
  const pcbGeo = new THREE.ExtrudeGeometry(shape, {depth: 0.16, bevelEnabled: false, curveSegments: 20});
  const pcb = add(root, pcbGeo, MAT.pcb, 0, PB, 0);
  pcb.rotation.x = -Math.PI / 2;
  const silk = unoSilkscreen();
  if (silk) {
    const top = topPlane(root, null, new THREE.MeshPhysicalMaterial({map: texture(silk, 16), alphaTest: 0.5, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3}), unoX(0), unoX(2700), unoZ(2100), unoZ(0), PT + 0.0015, {x0: unoX(0), x1: unoX(2700), z0: unoZ(2100), z1: unoZ(0)});
    top.receiveShadow = true;
  }
  // Headers.
  femaleHeader(root, UNO_DIGITAL.slice(0, 8).map(d => d[1]), 2000);
  femaleHeader(root, UNO_DIGITAL.slice(8).map(d => d[1]), 2000);
  femaleHeader(root, UNO_POWER.map(d => d[1]), 100);
  femaleHeader(root, UNO_ANALOG.map(d => d[1]), 100);
  maleHeader(root, [2400, 2500], [950, 1050, 1150]);
  maleHeader(root, [900, 1000, 1100], [1700, 1800]);
  // Major parts.
  usbB(root);
  barrelJack(root);
  electrolytic(root, 660, 300);
  electrolytic(root, 660, 560);
  dipChip(root);
  tqfp(root, 800, 1350);
  crystal(root, 1330, 1250);
  crystal(root, 2190, 940, 0.42, 0.16, 0.12, '');
  tactileButton(root, 330, 1930);
  // SOT-223 5 V regulator with tab.
  const reg = soic(root, 1000, 640, 6, 0.35, 0.65);
  reg.children[0].geometry.dispose();
  reg.children[0].geometry = rbox(0.65, 0.16, 0.35, 0.012);
  add(reg, box(0.3, 0.025, 0.2), MAT.tin, 0, 0.012, -0.28);
  soic(root, 1650, 1480, 8, 0.39, 0.49);
  soic(root, 2030, 1560, 6, 0.16, 0.29);
  smd(root, 520, 1100, 90, 'fuse');
  smd(root, 900, 330, 0, 'diode');
  smd(root, 1570, 1580, 0, 'sot23');
  const smdParts = [[560, 1250, 0, 'c'], [1050, 900, 90, 'r'], [1120, 900, 90, 'r'], [1190, 900, 90, 'c'], [1000, 1050, 0, 'c'], [880, 1050, 0, 'r'], [1450, 1650, 0, 'r'], [1450, 1720, 0, 'r'], [1450, 1580, 0, 'r'], [2200, 1500, 90, 'r'], [2250, 1580, 0, 'c'], [2100, 1700, 0, 'r'], [2100, 1020, 0, 'c'], [1600, 1000, 0, 'c'], [1700, 1000, 0, 'c'], [800, 1000, 90, 'c'], [700, 1080, 90, 'r'], [1250, 1060, 0, 'r'], [1250, 1110, 0, 'c'], [850, 820, 0, 'r'], [800, 700, 90, 'c'], [2620, 1700, 90, 'r'], [2620, 1600, 90, 'c'], [1180, 1500, 90, 'r'], [1180, 1420, 90, 'r'], [2300, 1700, 0, 'c'], [600, 1700, 90, 'r'], [600, 1600, 90, 'c']];
  for (const p of smdParts) smd(root, ...p);
  // LEDs: L (driven by PB5), TX, RX, ON.
  const led = smdLed(root, 1290, 1680, MAT.ledOff);
  smdLed(root, 1290, 1560, MAT.ledDim);
  smdLed(root, 1290, 1460, MAT.ledDim);
  smdLed(root, 2360, 1480, MAT.ledGreen);
  const glow = glowSprite();
  if (glow) { glow.position.set(unoX(1290), PT + 0.12, unoZ(1680)); glow.visible = false; root.add(glow); }
  for (const p of pins) pickables.push(hitTarget(root, p, 0.22, 0.3, 0.23));
  const F = (X, Y, h) => [unoX(X), PT + h, unoZ(Y)];
  const features = {
    usb: F(75, 1525, 1.1), jack: F(200, 400, 1.1), regulator: F(1000, 640, 0.2), capacitors: F(660, 430, 0.66),
    atmega: F(1950, 640, 0.75), resonator: F(2190, 940, 0.15), usbChip: F(800, 1350, 0.13), crystal: F(1330, 1250, 0.38),
    reset: F(330, 1930, 0.36), ledL: F(1290, 1680, 0.1), ledTxRx: F(1290, 1510, 0.1), ledOn: F(2360, 1480, 0.1),
    icsp: F(2450, 1050, 0.85), icsp2: F(1000, 1750, 0.85),
    digital: F(1700, 2000, HEADER_H), digitalLow: F(2250, 2000, HEADER_H), analog: F(2290, 100, HEADER_H), power: F(1390, 100, HEADER_H),
  };
  return {led, glow, features};
}

// ======================================================================
// Breadboard (400-tie style, 30 rows)
// ======================================================================
const BB = {x0: -4.2, x1: 4.2, z0: -2.85, z1: 2.85, top: 0.28};
function breadboardCanvas() {
  const ppc = 2048 / (BB.x1 - BB.x0), W = 2048, H = Math.round((BB.z1 - BB.z0) * ppc);
  return cachedCanvas('breadboard', W, H, ctx => {
    const P = (x, z) => [(x - BB.x0) * ppc, (z - BB.z0) * ppc];
    ctx.fillStyle = '#f3f2ec'; ctx.fillRect(0, 0, W, H);
    const rnd = seeded(3);
    for (let i = 0; i < 2500; i++) { ctx.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '160,155,140'},${0.05 + rnd() * 0.06})`; ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 3); }
    const holeSize = 0.105 * ppc;
    const hole = (x, z) => {
      const [px, py] = P(x, z), h = holeSize;
      ctx.fillStyle = 'rgba(120,118,110,0.35)'; roundRect(ctx, px - h / 2 - 2, py - h / 2 - 2, h + 4, h + 4, 4); ctx.fill();
      const g = ctx.createLinearGradient(px, py - h / 2, px, py + h / 2);
      g.addColorStop(0, '#0e0f10'); g.addColorStop(0.7, '#2a2b2c'); g.addColorStop(1, '#55565a');
      ctx.fillStyle = g; roundRect(ctx, px - h / 2, py - h / 2, h, h, 3); ctx.fill();
      ctx.fillStyle = 'rgba(190,190,180,0.55)'; ctx.fillRect(px - h * 0.18, py + h * 0.05, h * 0.36, h * 0.12);
    };
    for (const p of pinDefinitions('breadboard')) hole(p.x, p.z);
    // Power rail stripes and polarity marks.
    const stripe = (z, color) => { ctx.fillStyle = color; const [x0, y] = P(-3.85, z), [x1] = P(3.85, z); ctx.fillRect(x0, y - 0.014 * ppc, x1 - x0, 0.028 * ppc); };
    stripe(-2.13, '#d23a32'); stripe(-2.77, '#2b62b5'); stripe(2.13, '#d23a32'); stripe(2.77, '#2b62b5');
    for (const sx of [-4.0, 4.0]) {
      text(ctx, '+', ...P(sx, -2.3), 0.2 * ppc, {color: '#d23a32', weight: 700});
      text(ctx, '−', ...P(sx, -2.6), 0.2 * ppc, {color: '#2b62b5', weight: 700});
      text(ctx, '+', ...P(sx, 2.3), 0.2 * ppc, {color: '#d23a32', weight: 700});
      text(ctx, '−', ...P(sx, 2.6), 0.2 * ppc, {color: '#2b62b5', weight: 700});
    }
    for (let row = 1; row <= 30; row++) {
      if (row !== 1 && row % 5) continue;
      const x = (row - 15.5) * 0.254;
      text(ctx, String(row), ...P(x, -1.69), 0.12 * ppc, {color: '#5d625f', weight: 600});
      text(ctx, String(row), ...P(x, 1.69), 0.12 * ppc, {color: '#5d625f', weight: 600, rot: Math.PI});
    }
    for (let c = 0; c < 10; c++) {
      const z = c < 5 ? -1.45 + c * 0.254 : 0.43 + (c - 5) * 0.254;
      text(ctx, 'abcdefghij'[c], ...P(-3.98, z), 0.12 * ppc, {color: '#5d625f', rot: Math.PI / 2});
      text(ctx, 'abcdefghij'[c], ...P(3.98, z), 0.12 * ppc, {color: '#5d625f', rot: -Math.PI / 2});
    }
  });
}

function buildBreadboard(root, pins, pickables) {
  const base = BENCH_Y, upper = BB.top - 0.25, w = BB.x1 - BB.x0;
  add(root, rbox(w, upper - base, BB.z1 - BB.z0, 0.05), MAT.breadboardPlastic, 0, (base + upper) / 2, 0);
  const strips = [[-2.85, -2.02], [-1.96, -0.15], [0.15, 1.96], [2.02, 2.85]];
  const canvas = breadboardCanvas();
  const topMat = canvas ? new THREE.MeshPhysicalMaterial({map: texture(canvas, 16), roughness: 0.6, clearcoat: 0.08}) : MAT.breadboardPlastic;
  for (const [z0, z1] of strips) {
    add(root, rbox(w, 0.26, z1 - z0, 0.03), MAT.breadboardPlastic, 0, upper + 0.12, (z0 + z1) / 2);
    topPlane(root, null, topMat, BB.x0 + 0.03, BB.x1 - 0.03, z0 + 0.03, z1 - 0.03, BB.top + 0.0015, BB).receiveShadow = true;
  }
  // Recessed floor of the centre channel and rail grooves (slightly darker, shadowed).
  add(root, box(w - 0.06, 0.01, 0.3), material('bbChannel', {color: 0xdedcd3, roughness: 0.8}), 0, upper + 0.005, 0);
  // Interlocking dovetail tabs and slots on the ends and sides.
  const tab = rbox(0.14, 0.42, 0.34, 0.03);
  merged(root, tab, MAT.breadboardPlastic, [[BB.x1 + 0.06, base + 0.32, -1.2], [BB.x1 + 0.06, base + 0.32, 1.2]]);
  merged(root, box(0.02, 0.42, 0.36), material('bbSlot', {color: 0xbab8ae, roughness: 0.9}), [[BB.x0 - 0.002, base + 0.32, -1.2], [BB.x0 - 0.002, base + 0.32, 1.2]]);
  merged(root, rbox(0.4, 0.3, 0.12, 0.03), MAT.breadboardPlastic, [[-2.4, base + 0.25, BB.z1 + 0.05], [2.4, base + 0.25, BB.z1 + 0.05]]);
  merged(root, box(0.42, 0.3, 0.02), material('bbSlot', {}), [[-2.4, base + 0.25, BB.z0 - 0.002], [2.4, base + 0.25, BB.z0 - 0.002]]);
  // Adhesive backing paper.
  add(root, box(w - 0.1, 0.02, BB.z1 - BB.z0 - 0.1), material('bbBacking', {color: 0xe9e2cf, roughness: 0.95}), 0, base + 0.01, 0);
  const hitGeo = box(0.21, 0.22, 0.21);
  root.userData.features = {rails: [0, BB.top, -2.45], rows: [(5 - 15.5) * 0.254, BB.top, -0.95], channel: [0, BB.top, 0], row15: [(15 - 15.5) * 0.254, BB.top, -0.95]};
  for (const p of pins) {
    const m = add(root, hitGeo, MAT.hit, p.x, p.y - 0.04, p.z);
    m.userData.pin = p.id; m.userData.hitTarget = true;
    pickables.push(m);
  }
}

// ======================================================================
// Axial resistor (1/4 W carbon film) with leads bent to a 1" span
// ======================================================================
const BAND_COLORS = ['#141414', '#7a4a22', '#c7362c', '#e0782a', '#e6c12c', '#3f8f4f', '#2f6fb8', '#7d4b9b', '#8b8b8b', '#f4f4f0'];
function resistorBands(value) {
  value = Math.max(10, Number(value) || 10000);
  let exp = Math.floor(Math.log10(value)) - 1, digits = Math.round(value / 10 ** exp);
  if (digits >= 100) { digits = Math.round(digits / 10); exp += 1; }
  return [BAND_COLORS[Math.floor(digits / 10)], BAND_COLORS[digits % 10], BAND_COLORS[Math.max(0, Math.min(9, exp))], '#c7a14a'];
}
function buildResistor(root, pins, pickables, props) {
  const L = 0.63, N = 48, Hb = 0.3;
  root.userData.features = {body: [0, Hb + 0.12, 0]};
  const radius = t => {
    const e = Math.min(1, Math.min(t, 1 - t) / 0.07), round = Math.sqrt(1 - (1 - e) ** 2);
    const capT = Math.min(Math.abs(t - 0.14), Math.abs(t - 0.86));
    const bulge = 0.104 + 0.016 * (1 - THREE.MathUtils.smoothstep(capT, 0.1, 0.16));
    return Math.max(0.032, bulge * round);
  };
  const profile = Array.from({length: N + 1}, (_, i) => new THREE.Vector2(radius(i / N), i / N * L - L / 2));
  const bands = resistorBands(props.resistance);
  const canvas = HAS_DOM ? (() => {
    const c = document.createElement('canvas'); c.width = 8; c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#cdb27c'); g.addColorStop(0.5, '#dcc495'); g.addColorStop(1, '#cdb27c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 8, 512);
    [[0.22, bands[0]], [0.34, bands[1]], [0.46, bands[2]], [0.78, bands[3]]].forEach(([t, col]) => { ctx.fillStyle = col; ctx.fillRect(0, (1 - t - 0.045) * 512, 8, 0.09 * 512); });
    return c;
  })() : null;
  const bodyMat = canvas ? new THREE.MeshPhysicalMaterial({map: texture(canvas), roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4}) : material('resBody', {color: 0xd6bf8f});
  const body = add(root, new THREE.LatheGeometry(profile, 40), bodyMat, 0, Hb, 0);
  body.rotation.z = -Math.PI / 2;
  for (const s of [-1, 1]) bentWire([[s * L / 2 * 0.95, Hb, 0], [s * 1.27, Hb, 0], [s * 1.27, BENCH_Y, 0]], 0.03, 0.09, MAT.tin, root);
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
}

// ======================================================================
// 5 mm CdS photoresistor
// ======================================================================
function ldrCanvas() {
  return cachedCanvas('ldr', 512, 512, (ctx, w) => {
    const r = w / 2;
    ctx.fillStyle = '#f1ebdf'; ctx.beginPath(); ctx.arc(r, r, r, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(r, r, r * 0.86, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#cfcabd'; ctx.fillRect(0, 0, w, w);
    const g = ctx.createLinearGradient(0, 0, w, w); g.addColorStop(0, '#d8d4c8'); g.addColorStop(1, '#a9a597');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
    // Serpentine CdS track.
    ctx.strokeStyle = '#c4532a'; ctx.lineWidth = w * 0.055; ctx.lineJoin = 'round';
    const rows = 8, top = w * 0.17, bottom = w * 0.83, step = (bottom - top) / rows;
    ctx.beginPath(); ctx.moveTo(w * 0.08, top);
    for (let i = 0; i <= rows; i++) { const y = top + i * step; ctx.lineTo(i % 2 ? w * 0.08 : w * 0.92, y); if (i < rows) ctx.lineTo(i % 2 ? w * 0.08 : w * 0.92, y + step); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,170,120,0.35)'; ctx.lineWidth = w * 0.015; ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(120,110,95,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(r, r, r * 0.86, 0, Math.PI * 2); ctx.stroke();
  });
}
function buildLdr(root, pins, pickables) {
  const R = 0.255, T = 0.2, Y = 0.78;
  root.userData.features = {face: [0, Y + T / 2, 0]};
  add(root, new THREE.CylinderGeometry(R, R * 0.97, T, 48), MAT.ceramic, 0, Y, 0);
  const c = ldrCanvas();
  const face = add(root, new THREE.CircleGeometry(R * 0.995, 48).rotateX(-Math.PI / 2), c ? new THREE.MeshPhysicalMaterial({map: texture(c), roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08}) : MAT.ceramic, 0, Y + T / 2 + 0.001, 0);
  face.userData.overlay = true;
  for (const s of [-1, 1]) bentWire([[s * 0.17, Y - T / 2 + 0.02, 0], [s * 0.17, 0.42, 0], [s * 1.27, 0.42, 0], [s * 1.27, BENCH_Y, 0]], 0.025, 0.06, MAT.tin, root);
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
}

// ======================================================================
// HC-SR04 ultrasonic module (standing, transducers facing +z)
// ======================================================================
const US = {w: 4.5, h: 2.0, y0: 0.05, t: 0.16, cx: 1.3};
function ultrasonicCanvas() {
  const ppc = 1024 / US.w, W = 1024, H = Math.round(US.h * ppc);
  return cachedCanvas('ultrasonic', W, H, ctx => {
    const P = (x, y) => [(x + US.w / 2) * ppc, (US.h - y) * ppc];
    ctx.fillStyle = '#1e57a6'; ctx.fillRect(0, 0, W, H);
    for (const [x, y] of [[-2.05, 0.2], [2.05, 0.2], [-2.05, 1.8], [2.05, 1.8]]) { const [px, py] = P(x, y); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(px, py, 0.1 * ppc, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#d7d9d6'; ctx.lineWidth = 0.05 * ppc; ctx.beginPath(); ctx.arc(px, py, 0.13 * ppc, 0, Math.PI * 2); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(110,170,235,0.35)'; ctx.lineWidth = 0.035 * ppc; ctx.lineJoin = 'round';
    for (const pts of [[[-0.38, 0.25], [-0.38, 0.55], [-0.6, 0.75]], [[-0.13, 0.25], [-0.13, 0.7], [0.2, 1.0], [0.2, 1.35]], [[0.13, 0.25], [0.13, 0.62], [0.45, 0.9]], [[0.38, 0.25], [0.38, 0.5], [0.6, 0.65], [0.6, 1.2]], [[-0.4, 1.9], [0.4, 1.9]]]) {
      ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...P(...p))); ctx.stroke();
    }
    ctx.strokeStyle = '#eef1f4'; ctx.lineWidth = 0.025 * ppc;
    for (const s of [-1, 1]) { const [px, py] = P(s * US.cx, 1.0); ctx.beginPath(); ctx.arc(px, py, 0.86 * ppc, 0, Math.PI * 2); ctx.stroke(); }
    const ink = {color: '#eef1f4', weight: 700};
    text(ctx, 'T', ...P(-0.38, 1.55), 0.22 * ppc, ink);
    text(ctx, 'R', ...P(0.38, 1.55), 0.22 * ppc, ink);
    text(ctx, 'HC-SR04', ...P(0, 1.2), 0.17 * ppc, ink);
    ['Vcc', 'Trig', 'Echo', 'Gnd'].forEach((n, i) => text(ctx, n, ...P((i - 1.5) * 0.254, 0.42), 0.085 * ppc, {color: '#eef1f4', weight: 600, rot: -Math.PI / 2}));
  });
}
function meshCanvas() {
  return cachedCanvas('usMesh', 256, 256, (ctx, w) => {
    const r = w / 2;
    ctx.fillStyle = '#1f2123'; ctx.beginPath(); ctx.arc(r, r, r, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(120,124,128,0.55)'; ctx.lineWidth = 1;
    for (let i = 0; i < w; i += 4) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, w); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke(); }
    const v = ctx.createRadialGradient(r, r, r * 0.3, r, r, r); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, w);
    ctx.restore();
  });
}
function buildUltrasonic(root, pins, pickables) {
  const {w, h, y0, t} = US;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, y0); shape.lineTo(w / 2, y0); shape.lineTo(w / 2, y0 + h); shape.lineTo(-w / 2, y0 + h); shape.closePath();
  for (const [x, y] of [[-2.05, 0.2], [2.05, 0.2], [-2.05, 1.8], [2.05, 1.8]]) { const p = new THREE.Path(); p.absarc(x, y0 + y, 0.1, 0, Math.PI * 2, true); shape.holes.push(p); }
  add(root, new THREE.ExtrudeGeometry(shape, {depth: t, bevelEnabled: false, curveSegments: 16}), MAT.ultrasonicPcb, 0, 0, -t / 2);
  const c = ultrasonicCanvas();
  if (c) {
    const g = new THREE.PlaneGeometry(w, h);
    const f = add(root, g, new THREE.MeshPhysicalMaterial({map: texture(c, 16), alphaTest: 0.5, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.35}), 0, y0 + h / 2, t / 2 + 0.0015);
    f.userData.overlay = true;
  }
  // Transducer cans.
  const prof = [[0.79, 0], [0.8, 0.02], [0.8, 1.12], [0.785, 1.17], [0.75, 1.2], [0.7, 1.2], [0.665, 1.18], [0.66, 1.12]].map(([r, y]) => new THREE.Vector2(r, y));
  const meshTex = meshCanvas();
  for (const s of [-1, 1]) {
    const cx = s * US.cx, cy = y0 + h / 2;
    const ring = add(root, new THREE.CylinderGeometry(0.82, 0.82, 0.06, 48), MAT.blackPlastic, cx, cy, t / 2 + 0.03); ring.rotation.x = Math.PI / 2;
    const can = add(root, new THREE.LatheGeometry(prof, 64), MAT.brushed, cx, cy, t / 2 + 0.06); can.rotation.x = Math.PI / 2;
    const inner = add(root, new THREE.CylinderGeometry(0.66, 0.66, 0.08, 48, 1, true), new THREE.MeshStandardMaterial({color: 0x9da3a8, metalness: 1, roughness: 0.5, side: THREE.BackSide}), cx, cy, t / 2 + 0.06 + 1.08); inner.rotation.x = Math.PI / 2;
    const mesh = add(root, new THREE.CircleGeometry(0.66, 48), meshTex ? new THREE.MeshStandardMaterial({map: texture(meshTex), roughness: 0.9}) : MAT.rubberBlack, cx, cy, t / 2 + 0.06 + 1.04);
    mesh.userData.overlay = true;
  }
  // Crystal between the transducers and a few SMD parts.
  const xg = new THREE.Group(); xg.position.set(0, y0 + 1.68, t / 2); root.add(xg);
  const xs = new THREE.Shape(), xl = 0.78, xr = 0.17;
  xs.moveTo(-xl / 2 + xr, -xr); xs.lineTo(xl / 2 - xr, -xr); xs.absarc(xl / 2 - xr, 0, xr, -Math.PI / 2, Math.PI / 2, false); xs.lineTo(-xl / 2 + xr, xr); xs.absarc(-xl / 2 + xr, 0, xr, Math.PI / 2, Math.PI * 1.5, false);
  add(xg, new THREE.ExtrudeGeometry(xs, {depth: 0.18, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3, curveSegments: 20}), MAT.brushed, 0, 0, 0.025);
  const front = new THREE.Group(); front.position.z = t / 2; root.add(front);
  merged(front, box(0.1, 0.08, 0.05), MAT.smdBody, [[-0.25, y0 + 0.75, 0.025], [0.25, y0 + 0.75, 0.025], [0, y0 + 0.95, 0.025], [0.2, y0 + 1.3, 0.025]]);
  merged(front, box(0.03, 0.082, 0.052), MAT.tin, [[-0.315, y0 + 0.75, 0.025], [-0.185, y0 + 0.75, 0.025], [0.185, y0 + 0.75, 0.025], [0.315, y0 + 0.75, 0.025]]);
  // Back side: three SOIC controllers.
  const back = new THREE.Group(); back.position.z = -t / 2; back.rotation.x = -Math.PI / 2; root.add(back);
  for (const [x, y] of [[-1.2, 1.2], [0, 1.2], [1.2, 1.1]]) {
    const g = soicFree(0.49, 0.39, 8); g.position.set(x, 0, y0 + y); back.add(g);
  }
  // Right-angle 4-pin header: through the board, black spacer behind, pins bent down.
  const pinY = y0 + 0.13, bendZ = -0.45;
  add(root, rbox(4 * 0.254, 0.25, 0.25, 0.02), MAT.headerPlastic, 0, pinY, -t / 2 - 0.125);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.254;
    bentWire([[x, pinY, t / 2 + 0.06], [x, pinY, bendZ], [x, BENCH_Y, bendZ]], 0.032, 0.05, MAT.gold, root, 4);
    add(root, new THREE.SphereGeometry(0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), MAT.tin, x, pinY, t / 2);
  }
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.5, 0.22));
  root.userData.features = {transmitter: [-US.cx, y0 + h / 2 + 0.8, t / 2 + 1.25], receiver: [US.cx, y0 + h / 2 + 0.8, t / 2 + 1.25], pins: [0, -0.1, -0.45], crystal: [0, y0 + 1.68, t / 2 + 0.25]};
}
function soicFree(l, w, n) {
  const g = new THREE.Group();
  add(g, rbox(l, 0.15, w, 0.012), MAT.chipEpoxy, 0, 0.09, 0);
  const t = [];
  for (let i = 0; i < n / 2; i++) for (const s of [-1, 1]) t.push([(i - (n / 2 - 1) / 2) * 0.127, 0.03, s * (w / 2 + 0.06)]);
  merged(g, box(0.042, 0.03, 0.14), MAT.tin, t);
  return g;
}

// ======================================================================
// Jumper wire ends (used by the workbench when drawing wires)
// ======================================================================
export function wireEndStyle(type) {
  return type === 'uno' || type === 'breadboard' || type === 'servo' ? 'plug' : 'bare';
}
// Male DuPont plug standing in a socket. Returns the group and how far above the pin the wire leaves it.
export function createWireEnd(style, color) {
  const g = new THREE.Group();
  if (style === 'plug') {
    add(g, box(0.064, 0.36, 0.064), new THREE.MeshStandardMaterial({color: 0xd8ae5a, metalness: 1, roughness: 0.3}), 0, 0.0, 0);
    add(g, rbox(0.25, 1.0, 0.25, 0.025), new THREE.MeshStandardMaterial({color: 0x141516, roughness: 0.5}), 0, 0.12 + 0.5, 0);
    add(g, new THREE.CylinderGeometry(0.075, 0.085, 0.14, 16), new THREE.MeshStandardMaterial({color, roughness: 0.45}), 0, 1.18, 0);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return {group: g, lift: 1.24};
  }
  add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.16, 12), new THREE.MeshStandardMaterial({color: 0xd3d6d9, metalness: 1, roughness: 0.32}), 0, 0, 0);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return {group: g, lift: 0.08};
}

// ======================================================================
export function createComponent(type, props = {}) {
  const root = new THREE.Group(), pins = pinDefinitions(type), pickables = [];
  root.userData.type = type;
  let led = null, glow = null, features = {}, live = {};
  if (type === 'uno') ({led, glow, features} = buildUno(root, pins, pickables));
  else if (PART_BUILDERS[type]) live = PART_BUILDERS[type](root, pins, pickables, props) || {};
  else if (type === 'breadboard') buildBreadboard(root, pins, pickables);
  else if (type === 'resistor') buildResistor(root, pins, pickables, props);
  else if (type === 'ldr') buildLdr(root, pins, pickables);
  else if (type === 'ultrasonic') buildUltrasonic(root, pins, pickables);
  root.traverse(o => {
    if (!o.isMesh || o.userData.hitTarget) return;
    o.receiveShadow = true;
    o.castShadow = !o.userData.overlay;
  });
  return {
    root, pins, pickables, led, features: {...features, ...root.userData.features},
    setLed(on) {
      if (!led) return;
      led.material = on ? MAT.ledOn : MAT.ledOff;
      if (glow) glow.visible = !!on;
    },
    setExplosion() {},
    // Live visuals: called every frame with the component's settings and its simulated state.
    animate(dt, part = props, state = {}) { live.animate?.(dt, part, state); },
  };
}

export function createArduinoPreview() {
  const model = createComponent('uno');
  for (const m of model.pickables) m.parent?.remove(m);
  return model;
}

// ======================================================================
// Roadmap parts (lessons 2–12). Leads end at the bench so seated parts disappear into the breadboard.
// ======================================================================
const own = m => { m.userData.dispose = true; return m; };
const lead = (root, x, z, top, r = 0.025) => bentWire([[x, top, z], [x, BENCH_Y, z]], r, 0.02, MAT.tin, root, 6);
function softGlow(rgb) {
  const c = cachedCanvas('glow-' + rgb, 128, 128, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.3, `rgba(${rgb},0.45)`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
  });
  if (!c) return null;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: texture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0}));
  s.visible = false;
  return s;
}
const pinAt = (pins, id) => pins.find(p => p.id === id);

function buildLed(root, pins, pickables) {
  const A = pinAt(pins, 'A'), K = pinAt(pins, 'K'), base = 0.42;
  const epoxy = own(new THREE.MeshPhysicalMaterial({color: 0xd0241a, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.86, emissive: 0xff2a10, emissiveIntensity: 0}));
  // Flange with the flat on the cathode side.
  const flangeShape = new THREE.Shape();
  const a = Math.acos(0.25 / 0.29);
  flangeShape.absarc(0, 0, 0.29, a, Math.PI * 2 - a, false); flangeShape.closePath();
  const fl = add(root, new THREE.ExtrudeGeometry(flangeShape, {depth: 0.08, bevelEnabled: false, curveSegments: 32}), epoxy, 0, base, 0);
  fl.rotation.x = -Math.PI / 2;
  const prof = [[0.248, 0], [0.25, 0.46], [0.24, 0.55], [0.21, 0.63], [0.16, 0.69], [0.09, 0.73], [0, 0.745]].map(([r, y]) => new THREE.Vector2(r, y));
  add(root, new THREE.LatheGeometry(prof, 40), epoxy, 0, base + 0.08, 0);
  // Lead frame visible through the epoxy: thin post (anode) and the larger anvil (cathode).
  add(root, box(0.03, 0.42, 0.03), MAT.steel, A.x * 0.45, base + 0.28, 0);
  add(root, box(0.1, 0.36, 0.03), MAT.steel, K.x * 0.45, base + 0.25, 0);
  // Leads: the anode (+, longer in real life) has a small knee bend.
  bentWire([[A.x, base + 0.05, 0], [A.x, base - 0.08, 0], [A.x - 0.08, base - 0.16, 0], [A.x, base - 0.24, 0], [A.x, BENCH_Y, 0]], 0.022, 0.03, MAT.tin, root, 6);
  lead(root, K.x, 0, base + 0.05, 0.022);
  const glow = softGlow('255,70,40');
  if (glow) { glow.position.set(0, base + 0.5, 0); root.add(glow); }
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  root.userData.features = {lens: [0, base + 0.8, 0], anode: [A.x - 0.08, base - 0.16, 0], flat: [K.x + 0.12, base + 0.05, 0]};
  return {animate(dt, part, s) {
    const b = s.brightness ?? 0;
    epoxy.emissiveIntensity = b * 4;
    if (glow) { glow.visible = b > 0.02; glow.material.opacity = Math.min(1, b * 1.4); glow.scale.setScalar(0.5 + b * 1.6); }
  }};
}

function buildButton(root, pins, pickables) {
  const ze = pinAt(pins, '1').z, zf = pinAt(pins, '2').z, xs = [pinAt(pins, '1').x, pinAt(pins, '3').x], base = 0.32;
  add(root, rbox(0.62, 0.32, 0.62, 0.03), MAT.blackPlastic, 0, base + 0.16, 0);
  add(root, rbox(0.64, 0.03, 0.64, 0.01), MAT.steel, 0, base + 0.335, 0);
  merged(root, box(0.1, 0.24, 0.03), MAT.steel, [[-0.2, base + 0.22, -0.32], [0.2, base + 0.22, -0.32], [-0.2, base + 0.22, 0.32], [0.2, base + 0.22, 0.32]]);
  const cap = add(root, new THREE.CylinderGeometry(0.17, 0.18, 0.2, 32), MAT.rubberBlack, 0, base + 0.44, 0);
  for (const x of xs) for (const z of [ze, zf]) bentWire([[x, base + 0.05, Math.sign(z) * 0.29], [x, base - 0.05, Math.sign(z) * 0.29], [x, base - 0.14, z], [x, BENCH_Y, z]], 0.025, 0.04, MAT.tin, root, 6);
  // Big invisible target over the cap: hold it to press.
  const press = add(root, box(0.8, 0.5, 0.8), MAT.hit, 0, base + 0.45, 0);
  press.userData.pressable = true; press.userData.hitTarget = true;
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  root.userData.features = {cap: [0, base + 0.55, 0], legs: [xs[1], 0.05, zf]};
  let y = base + 0.44;
  return {animate(dt, part) { const target = base + (part.pressed ? 0.37 : 0.44); y += (target - y) * Math.min(1, dt * 30); cap.position.y = y; }};
}

function buildPotentiometer(root, pins, pickables) {
  const base = 0.34, bodyZ = -0.18;
  add(root, rbox(1.0, 0.62, 0.95, 0.05), material('potBody', {color: 0x203e74, roughness: 0.5, clearcoat: 0.2}), 0, base + 0.31, bodyZ);
  add(root, new THREE.CylinderGeometry(0.33, 0.33, 0.22, 32), MAT.brushed, 0, base + 0.73, bodyZ);
  const knob = new THREE.Group(); knob.position.set(0, base + 0.84, bodyZ); root.add(knob);
  const ridges = [];
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; ridges.push([Math.cos(a) * 0.3, 0.32, Math.sin(a) * 0.3, 0, -a, 0]); }
  add(knob, new THREE.CylinderGeometry(0.29, 0.3, 0.64, 32), MAT.rubberBlack, 0, 0.32, 0);
  merged(knob, box(0.05, 0.6, 0.05), MAT.rubberBlack, ridges);
  add(knob, box(0.05, 0.02, 0.24), MAT.whitePlastic, 0, 0.65, -0.13);
  for (const p of pins) bentWire([[p.x, base + 0.02, bodyZ + 0.3], [p.x, base - 0.06, bodyZ + 0.3], [p.x, base - 0.14, 0], [p.x, BENCH_Y, 0]], 0.03, 0.04, MAT.tin, root, 6);
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  root.userData.features = {knob: [0, base + 1.5, bodyZ], wiper: [pinAt(pins, 'W').x, 0.1, 0.05], end1: [pinAt(pins, '1').x, 0.1, 0.05], end2: [pinAt(pins, '2').x, 0.1, 0.05]};
  return {animate(dt, part) { knob.rotation.y = -((part.position ?? 50) / 100 * 300 - 150) * Math.PI / 180; }};
}

function buildTmp36(root, pins, pickables) {
  const base = 0.45, r = 0.24, h = 0.52;
  const d = new THREE.Shape(); d.absarc(0, 0, r, Math.PI * 0.08, Math.PI * 0.92, false); d.closePath();
  const body = add(root, new THREE.ExtrudeGeometry(d, {depth: h, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 24}), MAT.chipEpoxy, 0, base, 0.06);
  body.rotation.x = -Math.PI / 2; body.position.z = 0.06;
  // Flat face (towards +z after rotation) carries the marking.
  const mark = cachedCanvas('tmp36', 256, 256, (ctx, w) => { ctx.fillStyle = '#1e1f21'; ctx.fillRect(0, 0, w, w); text(ctx, 'TMP', w / 2, w * 0.36, 64, {color: '#a3a4a6', weight: 600}); text(ctx, '36GZ', w / 2, w * 0.62, 56, {color: '#a3a4a6', weight: 600}); });
  const face = add(root, new THREE.PlaneGeometry(0.42, 0.46), labelMaterial(mark, {alphaTest: 0, roughness: 0.6, fallback: MAT.chipEpoxy}), 0, base + h / 2, 0.06 - r * Math.sin(Math.PI * 0.08) + 0.002);
  face.rotation.y = Math.PI; face.userData.overlay = true;
  for (const p of pins) bentWire([[p.x * 0.7, base + 0.02, 0], [p.x, base - 0.15, 0], [p.x, BENCH_Y, 0]], 0.022, 0.04, MAT.tin, root, 6);
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  root.userData.features = {body: [0, base + h, 0], vs: [pinAt(pins, 'VS').x, 0.1, 0], vout: [0, 0.1, 0], gnd: [pinAt(pins, 'GND').x, 0.1, 0]};
}

function buildBuzzer(root, pins, pickables) {
  const base = 0.3, h = 0.85;
  add(root, new THREE.CylinderGeometry(0.6, 0.6, h, 48), material('buzzer', {color: 0x1a1b1d, roughness: 0.8}), 0, base + h / 2, 0);
  add(root, new THREE.CylinderGeometry(0.12, 0.12, 0.02, 24), MAT.void, 0, base + h + 0.002, 0);
  add(root, new THREE.TorusGeometry(0.45, 0.012, 6, 48).rotateX(Math.PI / 2), material('buzzerRing', {color: 0x2a2b2d, roughness: 0.7}), 0, base + h, 0);
  const plus = cachedCanvas('buzzerPlus', 64, 64, (ctx, w) => text(ctx, '+', w / 2, w / 2, 56, {color: '#d8d9da', weight: 700}));
  const pl = add(root, new THREE.PlaneGeometry(0.2, 0.2).rotateX(-Math.PI / 2), labelMaterial(plus, {transparent: true, alphaTest: 0.2}), pinAt(pins, '+').x * 0.9, base + h + 0.003, -0.2);
  pl.userData.overlay = true;
  add(root, new THREE.CylinderGeometry(0.58, 0.58, 0.06, 48), material('buzzerPcb', {color: 0x2f6b3a, roughness: 0.6}), 0, base - 0.03, 0);
  for (const p of pins) lead(root, p.x, 0, base);
  const waves = [0, 1, 2].map(() => { const m = add(root, new THREE.TorusGeometry(0.4, 0.02, 6, 48).rotateX(Math.PI / 2), own(new THREE.MeshBasicMaterial({color: 0x934b29, transparent: true, opacity: 0, depthWrite: false})), 0, base + h + 0.05, 0); m.visible = false; return m; });
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  root.userData.features = {top: [0, base + h, 0], plus: [pinAt(pins, '+').x, 0.1, 0]};
  let t = 0;
  return {animate(dt, part, s) {
    const on = (s.frequency ?? 0) > 0; t += dt;
    waves.forEach((w, i) => { const k = ((t * 1.2 + i / 3) % 1); w.visible = on; w.scale.setScalar(1 + k * 2.2); w.material.opacity = on ? 0.6 * (1 - k) : 0; });
  }};
}

function buildL293d(root, pins, pickables) {
  const base = 0.38, bodyH = 0.32, len = 2.0;
  add(root, rbox(len, bodyH, 0.64, 0.03, 3), MAT.chipEpoxy, 0, base + bodyH / 2, 0);
  topPlane(root, null, labelMaterial(chipTopCanvas('l293d', [['L293D', 0.24, 0.42], ['e3  1951 MLT', 0.13, 0.7]], 640, 200, 'start'), {alphaTest: 0, roughness: 0.7, fallback: MAT.chipEpoxy}), -len / 2 + 0.02, len / 2 - 0.02, -0.3, 0.3, base + bodyH + 0.001, {x0: -len / 2 + 0.02, x1: len / 2 - 0.02, z0: -0.3, z1: 0.3});
  const shoulders = [], drops = [];
  for (const p of pins) { const s = Math.sign(p.z); shoulders.push([p.x, base + 0.12, s * 0.35]); drops.push([p.x, (base + BENCH_Y) / 2 + 0.05, p.z]); }
  merged(root, box(0.12, 0.028, 0.1), MAT.tin, shoulders);
  merged(root, box(0.07, base - BENCH_Y - 0.05, 0.028), MAT.tin, drops);
  merged(root, box(0.028, 0.028, 0.1), MAT.tin, pins.map(p => [p.x, base + 0.08, Math.sign(p.z) * 0.41]));
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  const xOf = id => pinAt(pins, id).x;
  root.userData.features = {notch: [-len / 2, base + bodyH, 0], pin1: [xOf('EN12'), base + 0.1, -0.45], inputs: [xOf('IN1'), base + 0.1, -0.45], outputs: [xOf('OUT1'), base + 0.1, -0.45], ground: [(xOf('GND1') + xOf('GND2')) / 2, base + 0.1, -0.45], motorPower: [xOf('VCC2'), base + 0.1, -0.45], logicPower: [xOf('VCC1'), base + 0.1, 0.45]};
}

function buildServo(root, pins, pickables) {
  const blue = material('servoBlue', {color: 0x2457c5, roughness: 0.32, clearcoat: 0.4, transparent: true, opacity: 0.93});
  const y0 = BENCH_Y, H = 2.26;
  add(root, rbox(2.28, 1.6, 1.22, 0.05), blue, 0, y0 + 0.8, 0);
  add(root, rbox(3.2, 0.24, 1.22, 0.04), blue, 0, y0 + 1.72, 0);
  for (const x of [-1.38, 1.38]) add(root, new THREE.CylinderGeometry(0.1, 0.1, 0.26, 16), MAT.void, x, y0 + 1.72, 0);
  add(root, rbox(2.28, 0.42, 1.22, 0.05), blue, 0, y0 + 2.05, 0);
  add(root, new THREE.CylinderGeometry(0.6, 0.6, 0.4, 40), blue, 0.55, y0 + H + 0.2, 0);
  add(root, new THREE.CylinderGeometry(0.22, 0.22, 0.3, 20), MAT.whitePlastic, 0.55, y0 + H + 0.5, 0);
  const label = cachedCanvas('sg90', 512, 256, (ctx, w, h) => { ctx.clearRect(0, 0, w, h); text(ctx, 'SG90', w / 2, h * 0.4, 96, {color: '#f4f6f8', weight: 700}); text(ctx, '9g MICRO SERVO', w / 2, h * 0.72, 40, {color: '#dfe6f2', weight: 600}); });
  const lab = add(root, new THREE.PlaneGeometry(1.7, 0.85), labelMaterial(label, {transparent: true, alphaTest: 0.1}), 0, y0 + 0.85, 0.612);
  lab.userData.overlay = true;
  // Output horn (single arm) turns to the commanded angle.
  const horn = new THREE.Group(); horn.position.set(0.55, y0 + H + 0.68, 0); root.add(horn);
  const arm = new THREE.Shape(); arm.absarc(0, 0, 0.3, Math.PI / 2, Math.PI * 1.5, false); arm.lineTo(1.6, -0.12); arm.absarc(1.6, 0, 0.12, -Math.PI / 2, Math.PI / 2, false); arm.lineTo(0, 0.3);
  const armMesh = add(horn, new THREE.ExtrudeGeometry(arm, {depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 16}), MAT.whitePlastic);
  armMesh.rotation.x = -Math.PI / 2;
  merged(horn, new THREE.CylinderGeometry(0.045, 0.045, 0.16, 10), MAT.void, [0.55, 0.85, 1.15, 1.45].map(x => [x, 0.06, 0]));
  // Cable: brown / red / orange to a 3-way female connector standing on the bench.
  const conn = pinAt(pins, 'VCC');
  [[0x5b3a24, -1], [0xc5372c, 0], [0xe48a22, 1]].forEach(([color, i]) => {
    const pts = [new THREE.Vector3(-1.15, y0 + 0.4, 0.25 + i * 0.1), new THREE.Vector3(-1.9, y0 + 0.12, 0.6 + i * 0.1), new THREE.Vector3(-2.9, y0 + 0.06, 1.3 + i * 0.05), new THREE.Vector3(conn.x + i * PITCH_M, y0 + 0.05, conn.z + 0.45), new THREE.Vector3(conn.x + i * PITCH_M, y0 + 0.08, conn.z + 0.16)];
    add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.045, 8, false), material('servoWire' + color, {color, roughness: 0.5}));
  });
  add(root, rbox(0.8, 0.6, 0.26, 0.02), MAT.headerPlastic, conn.x, y0 + 0.3, conn.z);
  merged(root, box(0.1, 0.02, 0.1), MAT.void, pins.map(p => [p.x, y0 + 0.6, p.z]));
  for (const p of pins) pickables.push(hitTarget(root, p, 0.22, 0.3, 0.3));
  root.userData.features = {horn: [1.6, y0 + H + 0.75, 0], wires: [conn.x, y0 + 0.7, conn.z], body: [-0.6, y0 + 1.9, 0.62]};
  let angle = 90;
  return {animate(dt, part, s) {
    const target = s.angle ?? angle;
    angle += Math.max(-dt * 360, Math.min(dt * 360, target - angle));
    horn.rotation.y = Math.PI / 2 - angle * Math.PI / 180;
  }};
}
const PITCH_M = 0.254;

function buildMotor(root, pins, pickables) {
  const cy = BENCH_Y + 0.76, squash = 0.76;
  const can = add(root, new THREE.CylinderGeometry(1.0, 1.0, 2.5, 48).rotateZ(Math.PI / 2), MAT.brushed, 0, cy, 0);
  can.scale.set(1, squash, 1);
  merged(root, box(0.6, 0.02, 0.14), MAT.void, [[0.2, cy + 0.761, -0.3], [0.2, cy + 0.761, 0.3]]);
  const cap = add(root, new THREE.CylinderGeometry(0.96, 0.96, 0.4, 48).rotateZ(Math.PI / 2), material('motorCap', {color: 0xe8e3d4, roughness: 0.55}), -1.45, cy, 0);
  cap.scale.set(1, squash, 1);
  for (const p of pins) {
    add(root, box(0.06, 0.38, 0.22), MAT.gold, p.x + 0.04, p.y - 0.05, p.z);
    add(root, new THREE.TorusGeometry(0.05, 0.015, 6, 16).rotateY(Math.PI / 2), MAT.void, p.x + 0.01, p.y + 0.05, p.z);
  }
  add(root, new THREE.CylinderGeometry(0.28, 0.28, 0.12, 24).rotateZ(Math.PI / 2), MAT.brushed, 1.31, cy, 0);
  add(root, new THREE.CylinderGeometry(0.1, 0.1, 0.8, 16).rotateZ(Math.PI / 2), MAT.steel, 1.7, cy, 0);
  const prop = new THREE.Group(); prop.position.set(1.95, cy, 0); root.add(prop);
  add(prop, new THREE.CylinderGeometry(0.18, 0.18, 0.2, 20).rotateZ(Math.PI / 2), material('propHub', {color: 0xd8432f, roughness: 0.5}));
  for (const s of [1, -1]) { const b = add(prop, rbox(0.06, 1.25, 0.34, 0.03), material('propHub', {}), 0, s * 0.7, 0); b.rotation.y = s * 0.35; }
  for (const p of pins) pickables.push(hitTarget(root, p, 0.25, 0.4, 0.3));
  root.userData.features = {terminals: [-1.6, cy + 0.5, 0], shaft: [1.95, cy + 1.35, 0]};
  return {animate(dt, part, s) { prop.rotation.x += (s.speed ?? 0) * dt * 30; }};
}

function cellCanvas() {
  return cachedCanvas('aaCell', 512, 460, (ctx, w, h) => {
    ctx.fillStyle = '#1d2a44'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c8cdd4'; ctx.fillRect(w * 0.82, 0, w * 0.18, h);
    ctx.fillStyle = '#e1a23a'; ctx.fillRect(w * 0.78, 0, w * 0.04, h);
    text(ctx, 'AA  1.5V  ALKALINE', w * 0.4, h * 0.25, 36, {color: '#eef2f8', weight: 700});
    text(ctx, 'AA  1.5V  ALKALINE', w * 0.4, h * 0.75, 36, {color: '#eef2f8', weight: 700});
    text(ctx, '+', w * 0.9, h * 0.5, 54, {color: '#1d2a44', weight: 800});
  });
}
function buildBattery(root, pins, pickables) {
  const y0 = BENCH_Y, L = 5.9, W = 6.2;
  const plastic = material('holder', {color: 0x18191b, roughness: 0.7});
  add(root, rbox(L, 0.16, W, 0.04), plastic, 0, y0 + 0.08, 0);
  merged(root, rbox(0.22, 1.15, W, 0.04), plastic, [[-L / 2 + 0.11, y0 + 0.58, 0], [L / 2 - 0.11, y0 + 0.58, 0]]);
  merged(root, rbox(L, 0.75, 0.16, 0.04), plastic, [[0, y0 + 0.38, -W / 2 + 0.08], [0, y0 + 0.38, W / 2 - 0.08]]);
  const tex = cellCanvas(), cellMap = tex && texture(tex);
  if (cellMap) { cellMap.center.set(0.5, 0.5); cellMap.rotation = -Math.PI / 2; }
  const cellMat = cellMap ? own(new THREE.MeshPhysicalMaterial({map: cellMap, roughness: 0.35, clearcoat: 0.6})) : MAT.brushed;
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 1.45, flip = i % 2 ? -1 : 1;
    const cell = add(root, new THREE.CylinderGeometry(0.7, 0.7, 4.9, 40).rotateZ(-Math.PI / 2 * flip), cellMat, 0, y0 + 0.16 + 0.7, z);
    add(root, new THREE.CylinderGeometry(0.25, 0.25, 0.12, 20).rotateZ(Math.PI / 2), MAT.steel, flip * 2.5, y0 + 0.86, z);
    // Spring contact at each negative end.
    const coil = [];
    for (let t = 0; t <= 1; t += 0.02) { const a = t * Math.PI * 8; coil.push(new THREE.Vector3(-flip * (2.62 + t * 0.2), y0 + 0.86 + Math.sin(a) * 0.32 * (1 - t * 0.4), z + Math.cos(a) * 0.32 * (1 - t * 0.4))); }
    add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 120, 0.025, 6, false), MAT.tin);
    cell.userData.cell = i;
  }
  for (const [p, color] of [[pinAt(pins, '+'), 0xc5372c], [pinAt(pins, '-'), 0x1c1d1f]]) {
    const pts = [new THREE.Vector3(L / 2 - 0.05, y0 + 0.9, p.z * 0.6), new THREE.Vector3(L / 2 + 0.35, y0 + 0.5, p.z * 0.8), new THREE.Vector3(p.x - 0.35, y0 + 0.08, p.z), new THREE.Vector3(p.x - 0.12, y0 + 0.06, p.z)];
    add(root, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.055, 8, false), material('lead' + color, {color, roughness: 0.5}));
    add(root, new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8).rotateZ(Math.PI / 2), MAT.tin, p.x, p.y, p.z);
  }
  for (const p of pins) pickables.push(hitTarget(root, p, 0.3, 0.25, 0.25));
  root.userData.features = {cells: [0, y0 + 1.6, 0], leads: [pinAt(pins, '+').x, y0 + 0.3, 0]};
}

const PART_BUILDERS = {led: buildLed, button: buildButton, potentiometer: buildPotentiometer, tmp36: buildTmp36, buzzer: buildBuzzer, l293d: buildL293d, servo: buildServo, motor: buildMotor, battery: buildBattery};

// ---------- Sensor lab modules ----------
function smdLedOn(color) { return own(new THREE.MeshPhysicalMaterial({color, roughness: 0.2, clearcoat: 1, emissive: color, emissiveIntensity: 0})); }
function headerDown(root, pins, top) {
  add(root, rbox(pins.length * PITCH_M, 0.25, 0.25, 0.02), MAT.headerPlastic, 0, top - 0.125, 0);
  for (const p of pins) lead(root, p.x, 0, top + 0.05, 0.032);
}
function silk(key, lines, w = 512, h = 128) {
  return cachedCanvas(key, w, h, (ctx) => { ctx.clearRect(0, 0, w, h); lines.forEach(([t, x, y, size]) => text(ctx, t, x * w, y * h, size, {color: '#eef1f2', weight: 700})); });
}

function buildPir(root, pins, pickables) {
  const top = 0.95, bz = -1.05, green = material('pirPcb', {color: 0x1d6a3c, roughness: 0.45, clearcoat: 0.4});
  headerDown(root, pins, top);
  add(root, rbox(3.2, 0.16, 2.4, 0.03), green, 0, top + 0.08, bz);
  // Fresnel lens: faceted white dome on a square base.
  const lens = own(new THREE.MeshPhysicalMaterial({color: 0xf4f4ef, roughness: 0.55, transmission: 0, transparent: true, opacity: 0.96, flatShading: true}));
  add(root, rbox(2.3, 0.3, 2.3, 0.04), lens, 0, top + 0.31, bz);
  add(root, new THREE.SphereGeometry(1.15, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), lens, 0, top + 0.46, bz);
  // Time and sensitivity knobs and the trigger jumper sit underneath.
  for (const x of [-0.9, 0.9]) {
    add(root, rbox(0.42, 0.22, 0.42, 0.03), material('trimOrange', {color: 0xe2862c, roughness: 0.5}), x, top - 0.11, bz + 0.6);
    add(root, box(0.3, 0.02, 0.05), MAT.void, x, top - 0.225, bz + 0.6);
  }
  merged(root, box(0.06, 0.25, 0.06), MAT.gold, [[-0.35, top - 0.12, bz + 0.9], [-0.1, top - 0.12, bz + 0.9], [0.15, top - 0.12, bz + 0.9]]);
  const waves = [0, 1, 2].map(() => { const m = add(root, new THREE.TorusGeometry(1.25, 0.025, 6, 64).rotateX(Math.PI / 2), own(new THREE.MeshBasicMaterial({color: 0x934b29, transparent: true, opacity: 0, depthWrite: false})), 0, top + 0.5, bz); m.visible = false; return m; });
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  root.userData.features = {lens: [0, top + 1.6, bz], knobs: [-0.9, top - 0.1, bz + 0.85], pins: [0, 0.2, 0]};
  let t = 0;
  return {animate(dt, part, s) { t += dt; const on = !!s.detect; waves.forEach((w, i) => { const k = (t * 0.8 + i / 3) % 1; w.visible = on; w.scale.setScalar(1 + k * 0.9); w.material.opacity = on ? 0.5 * (1 - k) : 0; }); }};
}

function buildTilt(root, pins, pickables) {
  const base = 0.3, A = pinAt(pins, '1'), B = pinAt(pins, '2');
  const g = new THREE.Group(); g.position.set(0, base, 0); root.add(g);
  add(g, new THREE.CylinderGeometry(0.21, 0.21, 0.55, 32), material('tiltCan', {color: 0x1b1c1e, roughness: 0.35, metalness: 0.3}), 0, 0.33, 0);
  add(g, new THREE.CylinderGeometry(0.22, 0.22, 0.06, 32), MAT.blackPlastic, 0, 0.03, 0);
  for (const p of [A, B]) add(g, new THREE.CylinderGeometry(0.022, 0.022, 0.1, 8), MAT.tin, p.x * 0.6, -0.04, 0);
  for (const p of [A, B]) bentWire([[p.x * 0.6, base - 0.06, 0], [p.x, base - 0.14, 0], [p.x, BENCH_Y, 0]], 0.022, 0.04, MAT.tin, root, 6);
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  root.userData.features = {body: [0, base + 0.75, 0], legs: [B.x, 0.1, 0]};
  let a = 0;
  return {animate(dt, part) { const target = part.tilted ? 1.15 : 0; a += (target - a) * Math.min(1, dt * 8); g.rotation.z = -a; }};
}

function buildIrSensor(root, pins, pickables) {
  const top = 0.75, L = 3.1, bz = -L / 2 + 0.1, blue = material('irPcb', {color: 0x1d55a3, roughness: 0.4, clearcoat: 0.45});
  headerDown(root, pins, top);
  add(root, rbox(1.45, 0.16, L, 0.03), blue, 0, top + 0.08, bz);
  const label = silk('fc51', [['VCC', 0.2, 0.5, 46], ['GND', 0.5, 0.5, 46], ['OUT', 0.8, 0.5, 46]]);
  const lab = add(root, new THREE.PlaneGeometry(1.2, 0.3).rotateX(-Math.PI / 2), labelMaterial(label, {transparent: true, alphaTest: 0.1}), 0, top + 0.162, 0.35 - 0.6);
  lab.userData.overlay = true;
  // Front edge: clear IR emitter and dark receiver, both pointing forward (−z).
  const front = bz - L / 2 + 0.25;
  const emitter = add(root, new THREE.CylinderGeometry(0.25, 0.25, 0.55, 24).rotateX(Math.PI / 2), material('irClear', {color: 0xdfe8ef, roughness: 0.1, transparent: true, opacity: 0.75, clearcoat: 1}), 0.33, top + 0.42, front);
  add(root, new THREE.SphereGeometry(0.25, 20, 10).rotateX(-Math.PI / 2), emitter.material, 0.33, top + 0.42, front - 0.27);
  add(root, new THREE.CylinderGeometry(0.25, 0.25, 0.55, 24).rotateX(Math.PI / 2), material('irDark', {color: 0x15161a, roughness: 0.25, clearcoat: 1}), -0.33, top + 0.42, front);
  add(root, new THREE.SphereGeometry(0.25, 20, 10).rotateX(-Math.PI / 2), material('irDark', {}), -0.33, top + 0.42, front - 0.27);
  // Blue trimmer (sensitivity), comparator chip, power and obstacle LEDs.
  add(root, rbox(0.62, 0.42, 0.62, 0.04), material('trimBlue', {color: 0x2f62c4, roughness: 0.5}), 0, top + 0.37, bz + 0.15);
  const rotor = add(root, new THREE.CylinderGeometry(0.2, 0.2, 0.06, 20), MAT.whitePlastic, 0, top + 0.6, bz + 0.15);
  add(root, rbox(0.4, 0.14, 0.32, 0.01), MAT.chipEpoxy, 0, top + 0.23, bz - 0.7);
  const pwr = smdLedOn(0xff3b2b), obs = smdLedOn(0x3dff6a);
  add(root, box(0.16, 0.08, 0.1), pwr, -0.45, top + 0.2, 0.05 - 0.6);
  add(root, box(0.16, 0.08, 0.1), obs, 0.45, top + 0.2, 0.05 - 0.6);
  // A white card shows where the obstacle is.
  const card = add(root, rbox(2.2, 1.6, 0.12, 0.04), material('card', {color: 0xf6f6f2, roughness: 0.8}), 0, top + 0.4, front - 3);
  card.userData.noFit = true;
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  root.userData.features = {emitter: [0, top + 0.75, front], knob: [0, top + 0.7, bz + 0.15], leds: [0, top + 0.3, -0.55], card: [0, top + 1.3, front - 3]};
  return {animate(dt, part, s) {
    pwr.emissiveIntensity = s.powered ? 2.5 : 0;
    obs.emissiveIntensity = s.detect ? 2.5 : 0;
    const d = part.distance ?? 30;
    card.visible = d <= 15;
    card.position.z = front - 0.3 - d;
    rotor.rotation.y = ((part.threshold ?? 10) / 30) * Math.PI * 1.6;
  }};
}

function buildHall(root, pins, pickables) {
  const top = 0.4, W = 1.5, H = 1.85, black = material('kyPcb', {color: 0x17181a, roughness: 0.5, clearcoat: 0.3});
  for (const p of pins) lead(root, p.x, 0, top + 0.1, 0.032);
  add(root, rbox(pins.length * PITCH_M, 0.25, 0.25, 0.02), MAT.headerPlastic, 0, top + 0.12, 0);
  add(root, rbox(W, H, 0.16, 0.03), black, 0, top + 0.25 + H / 2, 0);
  const label = silk('ky003', [['S', 0.17, 0.5, 70], ['+', 0.5, 0.5, 70], ['−', 0.83, 0.5, 70]], 256, 96);
  const lab = add(root, new THREE.PlaneGeometry(0.8, 0.3), labelMaterial(label, {transparent: true, alphaTest: 0.1}), 0, top + 0.5, 0.082);
  lab.userData.overlay = true;
  // A3144 Hall element (small TO-92) bent forward at the top edge, plus resistor and red LED.
  const yS = top + 0.25 + H + 0.05;
  add(root, rbox(0.4, 0.3, 0.16, 0.02), MAT.chipEpoxy, 0, yS + 0.22, 0.12);
  merged(root, box(0.03, 0.2, 0.03), MAT.tin, [[-0.1, yS, 0.05], [0, yS, 0.05], [0.1, yS, 0.05]]);
  add(root, box(0.16, 0.06, 0.08), MAT.smdBody, -0.35, top + 1.1, 0.11);
  const led = smdLedOn(0xff2a1a);
  add(root, box(0.16, 0.1, 0.08), led, 0.38, top + 1.1, 0.12);
  // Small neodymium magnet in front of the sensor face.
  const magnet = add(root, new THREE.CylinderGeometry(0.32, 0.32, 0.3, 32).rotateX(Math.PI / 2), MAT.steel, 0, yS + 0.22, 1.5);
  magnet.userData.noFit = true;
  for (const p of pins) pickables.push(hitTarget(root, p, 0.2, 0.3, 0.2));
  root.userData.features = {sensor: [0, yS + 0.45, 0.12], led: [0.38, top + 1.2, 0.12], pins: [0, top + 0.5, 0.1], magnet: [0, yS + 0.55, 1.5]};
  return {animate(dt, part, s) {
    led.emissiveIntensity = s.detect ? 3 : 0;
    const d = part.magnet ?? 5;
    magnet.visible = d <= 6;
    magnet.position.z = 0.28 + d;
  }};
}
Object.assign(PART_BUILDERS, {pir: buildPir, tilt: buildTilt, irsensor: buildIrSensor, hall: buildHall});
