// Educational DC circuit model: union-find nets, ideal sources, linear resistors, and simple
// piecewise models for LEDs, the TMP36 and the L293D. Not SPICE: no transients or thermal effects.
import {pinDefinitions, COMPONENT_TYPES, L293D_PIN_NAMES} from './arduino-definitions.js';

export const nodeKey = (id, pin) => `${id}:${pin}`;
// Sensor module logic, shared by the circuit and the runtime.
export const IR_DEFAULT_THRESHOLD = 10, HALL_RANGE = 1;
export function moduleDetects(m) {
  if (m.type === 'pir') return !!m.motion;
  if (m.type === 'irsensor') return (m.distance ?? 30) <= (m.threshold ?? IR_DEFAULT_THRESHOLD);
  if (m.type === 'hall') return (m.magnet ?? 5) <= HALL_RANGE;
  return false;
}
// PIR output is active HIGH; the IR and Hall modules pull OUT LOW when they detect.
export const moduleOutputHigh = m => (m.type === 'pir' ? moduleDetects(m) : !moduleDetects(m));
export function ldrResistance(light) { return 500 + 499500 * (1 - Math.max(0, Math.min(100, light)) / 100) ** 2; }
export const LED_VF = 1.9;          // red LED forward voltage
export const LED_RON = 15;          // series resistance once conducting
export const LED_MAX_SAFE = 0.03;   // 30 mA
export const POT_OHMS = 10000;
export const BATTERY_VOLTS = 6;
export const MOTOR_OHMS = 8;
const GND_PINS = ['GND', 'GND2', 'GND3'];

function solve(nodes, fixed, edges) {
  // Only nodes reachable from a fixed voltage through elements have a defined voltage.
  const connected = new Set(fixed.keys());
  for (let changed = true; changed;) {
    changed = false;
    for (const [a, b] of edges) if (connected.has(a) !== connected.has(b)) { connected.add(a); connected.add(b); changed = true; }
  }
  const unknown = nodes.filter(n => !fixed.has(n) && connected.has(n)), index = new Map(unknown.map((n, i) => [n, i])), size = unknown.length;
  const m = unknown.map(() => new Float64Array(size + 1));
  for (const [a, b, r, emf = 0] of edges) {
    if (a === b) continue;
    const g = 1 / r;
    // Current a→b = g·(Va − Vb − emf)
    for (const [x, y, sign] of [[a, b, 1], [b, a, -1]]) {
      if (!index.has(x)) continue;
      const row = m[index.get(x)];
      row[index.get(x)] += g;
      if (index.has(y)) row[index.get(y)] -= g; else row[size] += g * (fixed.get(y) ?? 0);
      row[size] += sign * g * emf;
    }
  }
  for (let i = 0; i < size; i++) {
    let pivot = i;
    for (let j = i + 1; j < size; j++) if (Math.abs(m[j][i]) > Math.abs(m[pivot][i])) pivot = j;
    [m[i], m[pivot]] = [m[pivot], m[i]];
    const d = m[i][i];
    if (Math.abs(d) < 1e-15) continue;
    for (let k = i; k <= size; k++) m[i][k] /= d;
    for (let j = 0; j < size; j++) if (j !== i) { const f = m[j][i]; if (f) for (let k = i; k <= size; k++) m[j][k] -= f * m[i][k]; }
  }
  const values = new Map(fixed);
  unknown.forEach((n, i) => values.set(n, m[i][size]));
  return values;
}

export function createCircuit(components, wires, outputs = {}, externalSources = {}) {
  const parents = new Map(), warnings = [], notes = [];
  const find = x => { if (!parents.has(x)) parents.set(x, x); let r = x; while (parents.get(r) !== r) r = parents.get(r); parents.set(x, r); return r; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parents.set(a, b); };
  const byType = type => components.filter(c => c.type === type);

  for (const c of components) {
    const k = p => nodeKey(c.id, p);
    for (const p of pinDefinitions(c.type)) find(k(p.id));
    if (c.type === 'uno') { union(k('SDA'), k('A4')); union(k('SCL'), k('A5')); }
    if (c.type === 'breadboard') {
      for (let r = 1; r <= 30; r++) for (const group of ['abcde', 'fghij']) for (const col of group) union(k(group[0] + r), k(col + r));
      for (const side of ['t', 'b']) for (const sign of ['+', '-']) for (let r = 2; r <= 30; r++) union(k(side + sign + 1), k(side + sign + r));
    }
    if (c.type === 'button') { union(k('1'), k('2')); union(k('3'), k('4')); if (c.pressed) union(k('1'), k('3')); }
    if (c.type === 'tilt' && !c.tilted) union(k('1'), k('2'));
    if (c.type === 'l293d') for (const g of ['GND2', 'GND3', 'GND4']) union(k('GND1'), k(g));
  }
  for (const w of wires) if (parents.has(w.a) && parents.has(w.b)) union(w.a, w.b);

  const fixed = new Map(), edges = [], pwm = [];
  const fix = (map, key, v) => {
    const n = find(key);
    if (map.has(n) && Math.abs(map.get(n) - v) > 0.1) warnings.push('Conflicting outputs or power-to-ground short. Stop and check the wiring.');
    map.set(n, v);
  };
  const unoGroundNets = new Set();
  for (const c of components) {
    const k = p => nodeKey(c.id, p);
    if (c.type === 'uno') {
      fix(fixed, k('5V'), 5); fix(fixed, k('IOREF'), 5); fix(fixed, k('3V3'), 3.3);
      for (const g of GND_PINS) { fix(fixed, k(g), 0); unoGroundNets.add(find(k(g))); }
      for (const [p, v] of Object.entries(outputs[c.id] ?? {})) {
        if (v.mode === 'output') fix(fixed, k(p), v.high ? 5 : 0);
        else if (v.mode === 'pwm') { fix(fixed, k(p), v.duty > 0 ? 5 : 0); pwm.push([find(k(p)), v.duty]); }
        else if (v.mode === 'pullup') edges.push([find(k(p)), '@5', 30000]);
      }
    }
    if (c.type === 'resistor' || c.type === 'ldr') edges.push([find(k('1')), find(k('2')), c.type === 'ldr' ? ldrResistance(c.light ?? 50) : Math.max(1, c.resistance ?? 10000)]);
    if (c.type === 'potentiometer') {
      const t = Math.max(0, Math.min(100, c.position ?? 50)) / 100;
      edges.push([find(k('1')), find(k('W')), Math.max(1, POT_OHMS * t)], [find(k('W')), find(k('2')), Math.max(1, POT_OHMS * (1 - t))]);
    }
    if (c.type === 'motor') edges.push([find(k('1')), find(k('2')), MOTOR_OHMS]);
  }
  // A battery pack only drives the circuit when its − shares the Uno's ground (common ground).
  for (const b of byType('battery')) {
    const plus = find(nodeKey(b.id, '+')), minus = find(nodeKey(b.id, '-'));
    if (unoGroundNets.has(minus)) fix(fixed, nodeKey(b.id, '+'), BATTERY_VOLTS);
    else if (wires.some(w => w.a.startsWith(b.id + ':') || w.b.startsWith(b.id + ':')) && plus !== minus) notes.push('The battery pack’s − is not connected to the Uno’s GND. Without a common ground the motor driver can’t use it.');
  }
  for (const [key, voltage] of Object.entries(externalSources)) if (parents.has(key) && Number.isFinite(voltage)) fix(fixed, key, voltage);
  fixed.set('@5', 5);

  const nodes = [...new Set([...parents.keys()].map(find))];
  const leds = byType('led'), sensors = byType('tmp36'), drivers = byType('l293d'), modules = components.filter(c => ['pir', 'irsensor', 'hall'].includes(c.type));
  let ledOn = new Set(), values = null;
  // Dependent sources and LEDs: iterate until the operating point settles.
  for (let iter = 0; iter < 10; iter++) {
    const dep = new Map(fixed), ledEdges = [];
    for (const l of leds) if (ledOn.has(l.id)) ledEdges.push([find(nodeKey(l.id, 'A')), find(nodeKey(l.id, 'K')), LED_RON, LED_VF]);
    if (values) {
      const v = key => values.get(find(key));
      for (const s of sensors) {
        const vs = v(nodeKey(s.id, 'VS')), g = v(nodeKey(s.id, 'GND'));
        if (vs !== undefined && g !== undefined && vs - g >= 2.7) fix(dep, nodeKey(s.id, 'VOUT'), Math.min(vs, g + 0.5 + 0.01 * (s.temperature ?? 25)));
      }
      // Sensor modules drive OUT from their own supply (PIR: 3.3 V output; IR and Hall: open-collector with on-board pull-up).
      for (const m of modules) {
        const vcc = v(nodeKey(m.id, 'VCC')), g = v(nodeKey(m.id, 'GND'));
        if (vcc === undefined || g === undefined || vcc - g < (m.type === 'pir' ? 4.5 : 3)) continue;
        const high = moduleOutputHigh(m);
        fix(dep, nodeKey(m.id, 'OUT'), high ? (m.type === 'pir' ? g + 3.3 : vcc) : g);
      }
      for (const d of drivers) {
        const k = p => nodeKey(d.id, p), gnd = v(k('GND1')), logic = v(k('VCC1')), motor = v(k('VCC2'));
        if (gnd === undefined || logic === undefined || logic - gnd < 4.5) continue;
        for (const [en, pairs] of [['EN12', [['IN1', 'OUT1'], ['IN2', 'OUT2']]], ['EN34', [['IN3', 'OUT3'], ['IN4', 'OUT4']]]]) {
          if ((v(k(en)) ?? 0) - gnd < 2.5) continue;
          for (const [input, out] of pairs) {
            const high = (v(k(input)) ?? 0) - gnd >= 2.5;
            if (high && motor === undefined) continue;
            fix(dep, k(out), high ? motor : gnd);
          }
        }
      }
    }
    const next = solve(nodes, dep, [...edges, ...ledEdges]);
    const nextOn = new Set();
    for (const l of leds) {
      const a = next.get(find(nodeKey(l.id, 'A'))), kk = next.get(find(nodeKey(l.id, 'K')));
      if (a === undefined || kk === undefined) continue;
      if (ledOn.has(l.id) ? (a - kk - LED_VF) / LED_RON > 1e-6 : a - kk > LED_VF + 1e-3) nextOn.add(l.id);
    }
    let settled = !!values && [...nextOn].sort().join() === [...ledOn].sort().join() && next.size === values.size;
    if (settled) for (const [n, x] of next) if (!(Math.abs((values.get(n) ?? Infinity) - x) < 1e-6)) { settled = false; break; }
    values = next;
    if (settled) break;
    ledOn = nextOn;
  }

  const voltage = key => values.get(find(key));
  const ledCurrent = id => {
    if (!ledOn.has(id)) return 0;
    const a = voltage(nodeKey(id, 'A')), k = voltage(nodeKey(id, 'K'));
    return a === undefined || k === undefined ? 0 : Math.max(0, (a - k - LED_VF) / LED_RON);
  };
  for (const l of leds) {
    const i = ledCurrent(l.id);
    if (i > LED_MAX_SAFE) notes.push(`Too much current through the LED: about ${Math.round(i * 1000)} mA. A real LED and Arduino pin would be damaged — add a resistor (220 Ω).`);
  }
  const driverOutputs = new Set(drivers.flatMap(d => ['OUT1', 'OUT2', 'OUT3', 'OUT4'].map(p => find(nodeKey(d.id, p)))));
  for (const m of byType('motor')) {
    const a = voltage(nodeKey(m.id, '1')), b = voltage(nodeKey(m.id, '2'));
    if (a === undefined || b === undefined) continue;
    const amps = Math.abs(a - b) / MOTOR_OHMS;
    if (amps > 0.05 && !driverOutputs.has(find(nodeKey(m.id, '1'))) && !driverOutputs.has(find(nodeKey(m.id, '2')))) notes.push(`The motor would draw about ${Math.round(amps * 1000)} mA straight from the Arduino — far more than a pin can give (40 mA max). Use a motor driver.`);
  }

  // Which PWM pin (if any) feeds a node through resistive parts: used for average LED brightness and motor speed.
  const groups = new Map(), gfind = x => { while (groups.has(x) && groups.get(x) !== x) x = groups.get(x); return x; };
  for (const [a, b] of [...edges, ...leds.map(l => [find(nodeKey(l.id, 'A')), find(nodeKey(l.id, 'K'))])]) { const ra = gfind(a), rb = gfind(b); if (ra !== rb && ra !== '@5' && rb !== '@5') groups.set(ra, rb); }
  const dutyAt = key => {
    const g = gfind(find(key));
    let duty = null;
    for (const [net, d] of pwm) if (gfind(net) === g) duty = Math.max(duty ?? 0, d);
    return duty ?? 1;
  };

  return {
    warnings: [...new Set(warnings)], notes: [...new Set(notes)], net: find, voltage, ledCurrent, dutyAt,
    connected: (a, b) => find(a) === find(b),
    motorVoltage: id => { const a = voltage(nodeKey(id, '1')), b = voltage(nodeKey(id, '2')); return a === undefined || b === undefined ? 0 : a - b; },
    unoGround: key => unoGroundNets.has(find(key)),
  };
}

const RESISTOR_VALUES = [10, 22, 47, 100, 220, 330, 470, 1000, 2200, 4700, 10000, 22000, 47000, 100000, 470000, 1000000];
export function validateProject(p) {
  if (!p || p.version !== 1 || !Array.isArray(p.components) || p.components.length > 60 || !Array.isArray(p.wires) || p.wires.length > 250 || typeof p.code !== 'string' || p.code.length > 32000) throw Error('Invalid project file or project exceeds limits.');
  const ids = new Set(), keys = new Set();
  for (const c of p.components) {
    if (!COMPONENT_TYPES.includes(c.type) || typeof c.id !== 'string' || !/^[\w-]{1,64}$/.test(c.id) || ids.has(c.id) || !Number.isFinite(c.x) || !Number.isFinite(c.z) || Math.abs(c.x) > 100 || Math.abs(c.z) > 100 || !Number.isFinite(c.rotation) || (c.type === 'resistor' && c.resistance !== undefined && !RESISTOR_VALUES.includes(c.resistance))) throw Error('Invalid component.');
    ids.add(c.id);
    for (const prop of ['resistance', 'light', 'distance', 'y', 'position', 'temperature', 'threshold', 'magnet', 'hold']) if (c[prop] !== undefined && !Number.isFinite(c[prop])) throw Error('Invalid component setting.');
    for (const prop of ['pressed', 'tilted', 'motion']) if (c[prop] !== undefined && typeof c[prop] !== 'boolean') throw Error('Invalid component setting.');
    for (const pin of pinDefinitions(c.type)) keys.add(nodeKey(c.id, pin.id));
  }
  if (p.components.some(c => c.y !== undefined && Math.abs(c.y) > 10)) throw Error('Invalid component height.');
  if (p.components.filter(c => c.type === 'uno').length > 1) throw Error('Use one Uno per project.');
  for (const w of p.wires) if (!keys.has(w.a) || !keys.has(w.b) || !/^#[0-9a-f]{6}$/i.test(w.color)) throw Error('Invalid wire.');
  return p;
}
export {L293D_PIN_NAMES};
