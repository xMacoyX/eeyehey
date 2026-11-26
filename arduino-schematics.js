// Circuit summaries: one hand-laid schematic per lesson, drawn as SVG with ANSI-style symbols,
// plus the list of connections it shows so they can be checked against the learner's bench.
//
// A schematic is a list of blocks stacked top to bottom beside an Arduino Uno block:
//   series  – a chain from an Uno pin through parts to GND (e.g. pin → LED → resistor → GND)
//   divider – 5 V → part → tap (to an Uno pin) → part → GND, drawn vertically
//   module  – a sensor/driver box whose pins go to Uno pins, 5 V or GND
//   hbridge – the L293D with motor and battery
// Endpoints: 'uno:D13', 'gnd', '5v', or {part: 'led', pin: 'A'} (pin '*' = either end of a 2-pin part).

const SYM = {
  resistor: {pins: ['1', '2'], symmetric: true},
  ldr: {pins: ['1', '2'], symmetric: true},
  led: {pins: ['A', 'K']},
  button: {pins: ['1', '3'], symmetric: true},
  tilt: {pins: ['1', '2'], symmetric: true},
  buzzer: {pins: ['+', '-']},
  motor: {pins: ['1', '2'], symmetric: true},
};
const PIN_NAMES = {A: '+ (anode)', K: '− (cathode)', '+': '+', '-': '−', W: 'wiper', VCC: 'VCC', GND: 'GND', OUT: 'OUT', VS: '+Vs', VOUT: 'Vout', TRIG: 'Trig', ECHO: 'Echo', SIG: 'signal'};
const PART_NAMES = {resistor: 'resistor', ldr: 'LDR', led: 'LED', button: 'button', tilt: 'tilt switch', buzzer: 'buzzer', motor: 'motor', potentiometer: 'potentiometer', tmp36: 'TMP36', ultrasonic: 'HC-SR04', servo: 'servo', l293d: 'L293D', battery: 'battery', pir: 'PIR', irsensor: 'IR sensor', hall: 'Hall sensor'};
const unoLabel = pin => (pin.startsWith('D') ? `pin ${pin.slice(1)}` : pin === '3V3' ? '3.3V' : pin.replace(/\d$/, '') === 'GND' ? 'GND' : pin);

// ---------- lesson diagrams ----------
const LED_CHAIN = (pin, ohms = '220 Ω') => ({kind: 'series', from: `uno:${pin}`, parts: [{type: 'led', label: 'LED'}, {type: 'resistor', label: ohms}], to: 'gnd'});
const MOD = (type, title, pins) => ({kind: 'module', type, title, pins});
export const SCHEMATICS = {
  blink: {blocks: [{kind: 'series', from: 'uno:D13', parts: [{type: 'resistor', label: '1 kΩ', onboard: true}, {type: 'led', label: 'L', onboard: true}], to: 'gnd', onboard: true}], notes: ['The L LED and its resistor are built into the Uno (simplified).']},
  led: {blocks: [LED_CHAIN('D8')], notes: ['After the challenge, your LED is on pin 8.']},
  button: {blocks: [LED_CHAIN('D13'), {kind: 'series', from: 'uno:D2', parts: [{type: 'button', label: 'button'}], to: 'gnd', note: 'INPUT_PULLUP'}], notes: ['INPUT_PULLUP adds a resistor inside the Uno from pin 2 to 5 V.']},
  fade: {blocks: [LED_CHAIN('D9')], notes: ['Pin 9 has a ~: it can do PWM.']},
  knob: {blocks: [LED_CHAIN('D9'), {kind: 'divider', tap: 'uno:A0', top: {type: 'potentiometer', pin: '2'}, pot: true, bottom: {type: 'potentiometer', pin: '1'}, label: '10 kΩ'}]},
  ldr: {blocks: [{kind: 'divider', tap: 'uno:A0', top: {type: 'ldr', label: 'LDR'}, bottom: {type: 'resistor', label: '10 kΩ'}}]},
  temperature: {blocks: [MOD('tmp36', 'TMP36', [['VS', '5v'], ['VOUT', 'uno:A0'], ['GND', 'gnd']])], notes: ['Vout = 0.5 V + 10 mV per °C.']},
  ultrasonic: {blocks: [MOD('ultrasonic', 'HC-SR04', [['VCC', '5v'], ['TRIG', 'uno:D9'], ['ECHO', 'uno:D10'], ['GND', 'gnd']])]},
  servo: {blocks: [MOD('servo', 'SG90 servo', [['VCC', '5v'], ['SIG', 'uno:D9'], ['GND', 'gnd']])], notes: ['Brown = GND, red = 5 V, orange = signal.']},
  motor: {blocks: [{kind: 'hbridge'}], notes: ['The battery’s − joins GND: a common ground.']},
  buzzer: {blocks: [{kind: 'series', from: 'uno:D8', parts: [{type: 'buzzer', label: 'piezo'}], to: 'gnd'}]},
  parking: {blocks: [MOD('ultrasonic', 'HC-SR04', [['VCC', '5v'], ['TRIG', 'uno:D9'], ['ECHO', 'uno:D10'], ['GND', 'gnd']]), LED_CHAIN('D13'), {kind: 'series', from: 'uno:D8', parts: [{type: 'buzzer', label: 'piezo'}], to: 'gnd'}]},
  pir: {blocks: [MOD('pir', 'PIR (HC-SR501)', [['VCC', '5v'], ['OUT', 'uno:D2'], ['GND', 'gnd']])], notes: ['OUT gives 3.3 V: still HIGH for the Uno.']},
  tilt: {blocks: [{kind: 'series', from: 'uno:D2', parts: [{type: 'tilt', label: 'tilt switch'}], to: 'gnd', note: 'INPUT_PULLUP'}]},
  irsensor: {blocks: [MOD('irsensor', 'IR sensor (FC-51)', [['VCC', '5v'], ['GND', 'gnd'], ['OUT', 'uno:D7']])], notes: ['OUT is active LOW: LOW = something close.']},
  hall: {blocks: [MOD('hall', 'Hall sensor (KY-003)', [['OUT', 'uno:D2'], ['VCC', '5v'], ['GND', 'gnd']])], notes: ['S is active LOW: LOW = magnet near.']},
};

// ---------- connections ----------
// Each connection: {label, a, b, onboard?}. Endpoints may be '5v', 'gnd', 'uno:PIN' or {part, pin}.
export function connectionsOf(def) {
  const list = [];
  const name = e => (typeof e === 'string' ? (e === 'gnd' ? 'GND' : e === '5v' ? '5V' : unoLabel(e.split(':')[1])) : `${PART_NAMES[e.part]} ${e.pin === '*' ? '' : PIN_NAMES[e.pin] ?? e.pin}`.trim());
  const add = (a, b, extra = {}) => list.push({a, b, label: `${name(a)} → ${name(b)}`, ...extra});
  for (const b of def.blocks) {
    if (b.kind === 'series') {
      let prev = b.from;
      for (const p of b.parts) {
        const sym = SYM[p.type], first = {part: p.type, pin: sym.symmetric ? '*' : sym.pins[0], series: true};
        add(prev, first, {onboard: p.onboard});
        prev = {part: p.type, pin: sym.symmetric ? '*' : sym.pins[1], series: true, after: true};
      }
      add(prev, b.to, {onboard: b.onboard});
    } else if (b.kind === 'divider') {
      const top = b.pot ? {part: 'potentiometer', pin: b.top.pin} : {part: b.top.type, pin: '*', series: true};
      const bottom = b.pot ? {part: 'potentiometer', pin: b.bottom.pin} : {part: b.bottom.type, pin: '*', series: true};
      add('5v', top);
      if (b.pot) add({part: 'potentiometer', pin: 'W'}, b.tap);
      else { add({...top, after: true}, b.tap); add(b.tap, bottom); }
      add({...bottom, after: true}, 'gnd');
    } else if (b.kind === 'module') {
      for (const [pin, to] of b.pins) add({part: b.type, pin}, to);
    } else if (b.kind === 'hbridge') {
      for (const [pin, to] of [['EN12', 'uno:D9'], ['IN1', 'uno:D7'], ['IN2', 'uno:D8'], ['VCC1', '5v'], ['GND1', 'gnd']]) add({part: 'l293d', pin}, to);
      add({part: 'l293d', pin: 'OUT1'}, {part: 'motor', pin: '*', series: true});
      add({part: 'l293d', pin: 'OUT2'}, {part: 'motor', pin: '*', series: true, after: true});
      add({part: 'battery', pin: '+'}, {part: 'l293d', pin: 'VCC2'});
      add({part: 'battery', pin: '-'}, 'gnd');
    }
  }
  return list;
}

// Check every connection on a bench. Two-pin parts may be inserted either way round, so the end
// used first decides which end continues the chain. Returns [{...connection, ok, keys}].
export function checkConnections(def, project, circuit) {
  const first = type => project.components.find(c => c.type === type);
  const uno = first('uno');
  const used = new Map();
  const keysOf = (e, partner) => {
    if (e === '5v') return uno ? [`${uno.id}:5V`] : [];
    if (e === 'gnd') return uno ? ['GND', 'GND2', 'GND3'].map(p => `${uno.id}:${p}`) : [];
    if (typeof e === 'string') { const [, pin] = e.split(':'); return uno ? [`${uno.id}:${pin}`] : []; }
    const c = first(e.part);
    if (!c) return [];
    if (e.pin !== '*') return [`${c.id}:${e.pin}`];
    const pins = SYM[e.part].pins.map(p => `${c.id}:${p}`);
    if (e.after && used.has(e.part)) return pins.filter(k => k !== used.get(e.part));
    return pins;
  };
  return connectionsOf(def).map(conn => {
    if (conn.onboard) return {...conn, ok: true, keys: [], builtIn: true};
    const as = keysOf(conn.a), bs = keysOf(conn.b);
    let hit = null;
    for (const a of as) for (const b of bs) if (!hit && circuit.connected(a, b)) hit = [a, b];
    // Remember which end of a symmetric part was used on the way in.
    for (const [e, key] of [[conn.a, hit?.[0]], [conn.b, hit?.[1]]]) if (typeof e === 'object' && e.pin === '*' && !e.after && key) used.set(e.part, key);
    return {...conn, ok: !!hit, keys: hit ?? [...as.slice(0, 1), ...bs.slice(0, 1)]};
  });
}

// ---------- drawing ----------
const INK = '#25313b', MUTED = '#586c79';
const esc = s => String(s).replace(/[&<>"]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch]));
const line = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const text = (x, y, s, {anchor = 'middle', size = 12, weight = 500, color = INK, cls = ''} = {}) => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${color}" stroke="none"${cls ? ` class="${cls}"` : ''}>${esc(s)}</text>`;
const dot = (x, y) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${INK}" stroke="none"/>`;

// Two-terminal symbols, drawn horizontally between x−30 and x+30 at y = 0.
function symbol(type) {
  const zig = (amp = 7) => { let d = 'M-30 0 H-21'; for (let i = 0; i < 6; i++) d += ` L${-18 + i * 7} ${i % 2 ? amp : -amp}`; return `<path d="${d} L21 0 H30" fill="none"/>`; };
  const arrow = (x1, y1, x2, y2) => { const a = Math.atan2(y2 - y1, x2 - x1), h = 5; return `${line(x1, y1, x2, y2)}<path d="M${x2} ${y2} L${x2 - h * Math.cos(a - 0.5)} ${y2 - h * Math.sin(a - 0.5)} L${x2 - h * Math.cos(a + 0.5)} ${y2 - h * Math.sin(a + 0.5)} Z" fill="${INK}" stroke="none"/>`; };
  switch (type) {
    case 'resistor': return zig();
    case 'ldr': return `${zig()}<circle cx="0" cy="0" r="17" fill="none"/>${arrow(-26, -26, -12, -12)}${arrow(-16, -30, -2, -16)}`;
    case 'led': return `${line(-30, 0, -9, 0)}<path d="M-9 -10 L9 0 L-9 10 Z" fill="none"/>${line(9, -10, 9, 10)}${line(9, 0, 30, 0)}${arrow(2, -12, 12, -24)}${arrow(9, -9, 19, -21)}`;
    case 'button': return `${line(-30, 0, -14, 0)}${line(14, 0, 30, 0)}<circle cx="-14" cy="0" r="2.5" fill="#fff"/><circle cx="14" cy="0" r="2.5" fill="#fff"/>${line(-16, -9, 16, -9)}${line(0, -9, 0, -19)}${line(-6, -19, 6, -19)}`;
    case 'tilt': return `${line(-30, 0, -14, 0)}${line(14, 0, 30, 0)}<circle cx="-14" cy="0" r="2.5" fill="#fff"/><circle cx="14" cy="0" r="2.5" fill="#fff"/>${line(-12, -1, 12, -13)}<circle cx="3" cy="-17" r="3.5" fill="none"/>`;
    case 'buzzer': return `${line(-30, 0, -10, 0)}${line(10, 0, 30, 0)}${line(-10, 0, -10, -6)}${line(10, 0, 10, -6)}<path d="M-14 -6 H14 A14 14 0 0 0 -14 -6 Z" fill="none"/>${text(-20, -10, '+', {size: 11})}`;
    case 'motor': return `${line(-30, 0, -15, 0)}${line(15, 0, 30, 0)}<circle cx="0" cy="0" r="15" fill="#fff"/>${text(0, 5, 'M', {size: 14, weight: 700})}`;
    default: return line(-30, 0, 30, 0);
  }
}
const power5v = (x, y) => `<g class="sch-power">${line(x, y, x, y - 14)}${line(x - 9, y - 14, x + 9, y - 14)}${text(x, y - 19, '5V', {size: 11, weight: 600})}</g>`;
const ground = (x, y) => `<g class="sch-power">${line(x, y, x, y + 12)}${line(x - 10, y + 12, x + 10, y + 12)}${line(x - 6, y + 16, x + 6, y + 16)}${line(x - 2, y + 20, x + 2, y + 20)}</g>`;

export function renderSchematic(def, {title = ''} = {}) {
  const conns = connectionsOf(def);
  let ci = 0;
  const net = body => `<g class="sch-net" data-conn="${ci++}">${body}</g>`;
  const UNO_R = 200, X0 = 270;
  let y = 64, body = '', unoPins = [], width = 640;
  const unoPin = (pin, py) => unoPins.push([pin, py]);
  for (const b of def.blocks) {
    if (b.kind === 'series') {
      const py = y + 34, xs = b.parts.map((_, i) => X0 + 70 + i * 110), endX = xs.at(-1) + 90;
      unoPin(b.from.split(':')[1], py);
      if (b.onboard) body += `<rect x="${X0 + 10}" y="${py - 38}" width="${endX - X0}" height="76" rx="8" fill="none" stroke="${MUTED}" stroke-dasharray="5 4"/>${text(X0 + 16, py + 32, 'built into the Uno', {anchor: 'start', size: 10, color: MUTED})}`;
      let x = UNO_R;
      b.parts.forEach((p, i) => {
        body += net(line(x, py, xs[i] - 30, py));
        body += `<g class="sch-part" data-part="${p.type}" transform="translate(${xs[i]} ${py})">${symbol(p.type)}${text(0, -30, p.label, {size: 12, weight: 600})}</g>`;
        x = xs[i] + 30;
      });
      body += net(line(x, py, endX, py) + ground(endX, py));
      if (b.note) body += text(UNO_R + 8, py - 8, b.note, {anchor: 'start', size: 10, color: MUTED});
      width = Math.max(width, endX + 60);
      y += 96;
    } else if (b.kind === 'divider') {
      const cx = X0 + 150, top = y + 30, tap = y + 130, bot = y + 230;
      unoPin(b.tap.split(':')[1], tap);
      const vert = (ty, part, label, extra = '') => `<g class="sch-part" data-part="${part}" transform="translate(${cx} ${ty}) rotate(90)">${symbol(part === 'potentiometer' ? 'resistor' : part)}</g>${text(cx + 26, ty + 4, label, {anchor: 'start', size: 12, weight: 600})}${extra}`;
      if (b.pot) {
        body += net(power5v(cx, top) + line(cx, top, cx, top + 70));
        body += `<g class="sch-part" data-part="potentiometer" transform="translate(${cx} ${tap}) rotate(90)">${symbol('resistor').replace('M-30 0 H-21', 'M-60 0 H-21').replace('L21 0 H30', 'L21 0 H60')}</g>${text(cx + 26, tap - 26, `${b.label} pot`, {anchor: 'start', size: 12, weight: 600})}`;
        body += net(`${line(UNO_R, tap, cx - 22, tap)}<path d="M${cx - 10} ${tap} l-8 -5 v10 z" fill="${INK}" stroke="none"/>`);
        body += net(line(cx, tap + 60, cx, bot) + ground(cx, bot));
      } else {
        body += net(power5v(cx, top) + line(cx, top, cx, tap - 80));
        body += vert(tap - 50, b.top.type, b.top.label);
        body += net(line(cx, tap - 20, cx, tap) + dot(cx, tap) + line(UNO_R, tap, cx, tap));
        body += net(line(cx, tap, cx, tap + 20));
        body += vert(tap + 50, b.bottom.type, b.bottom.label);
        body += net(line(cx, tap + 80, cx, bot) + ground(cx, bot));
      }
      y += 270;
    } else if (b.kind === 'module') {
      const bx = X0 + 120, top = y + 24, h = b.pins.length * 34 + 22;
      body += `<g class="sch-part" data-part="${b.type}"><rect x="${bx}" y="${top}" width="170" height="${h}" rx="6" fill="#f8fafb"/>${text(bx + 85, top - 8, b.title, {size: 12, weight: 700})}</g>`;
      b.pins.forEach(([pin, to], i) => {
        const py = top + 28 + i * 34;
        body += text(bx + 10, py + 4, PIN_NAMES[pin] ?? pin, {anchor: 'start', size: 11, weight: 600});
        if (to === '5v') body += net(line(bx - 40, py, bx, py) + power5v(bx - 40, py));
        else if (to === 'gnd') body += net(line(bx - 40, py, bx, py) + ground(bx - 40, py));
        else { unoPin(to.split(':')[1], py); body += net(line(UNO_R, py, bx, py)); }
      });
      y += h + 46;
    } else if (b.kind === 'hbridge') {
      const bx = X0 + 120, top = y + 24, rows = [['EN12', 'EN 1,2', 'uno:D9'], ['IN1', 'IN1', 'uno:D7'], ['IN2', 'IN2', 'uno:D8'], ['VCC1', 'VCC1 (logic)', '5v'], ['GND1', 'GND', 'gnd']];
      const h = rows.length * 34 + 22, rx = bx + 170;
      body += `<g class="sch-part" data-part="l293d"><rect x="${bx}" y="${top}" width="170" height="${h}" rx="6" fill="#f8fafb"/>${text(bx + 85, top - 8, 'L293D', {size: 12, weight: 700})}</g>`;
      rows.forEach(([pin, label, to], i) => {
        const py = top + 28 + i * 34;
        body += text(bx + 10, py + 4, label, {anchor: 'start', size: 11, weight: 600});
        if (to === '5v') body += net(line(bx - 40, py, bx, py) + power5v(bx - 40, py));
        else if (to === 'gnd') body += net(line(bx - 40, py, bx, py) + ground(bx - 40, py));
        else { unoPin(to.split(':')[1], py); body += net(line(UNO_R, py, bx, py)); }
      });
      const o1 = top + 28, o2 = top + 28 + 68, vc = top + 28 + 136, mx = rx + 90;
      for (const [py, label] of [[o1, 'OUT1'], [o2, 'OUT2'], [vc, 'VCC2 (motor)']]) body += text(rx - 10, py + 4, label, {anchor: 'end', size: 11, weight: 600});
      body += net(`${line(rx, o1, mx, o1)}${line(mx, o1, mx, (o1 + o2) / 2 - 15)}`);
      body += net(`${line(rx, o2, mx, o2)}${line(mx, o2, mx, (o1 + o2) / 2 + 15)}`);
      body += `<g class="sch-part" data-part="motor" transform="translate(${mx} ${(o1 + o2) / 2}) rotate(90)">${symbol('motor').replace('>M<', ' transform="rotate(-90)">M<')}</g>`;
      // Battery: + to VCC2, − to ground.
      const bxx = rx + 90, by = vc;
      body += net(`${line(rx, vc, bxx, vc)}${line(bxx, vc, bxx, by + 12)}`);
      body += `<g class="sch-part" data-part="battery">${line(bxx - 14, by + 12, bxx + 14, by + 12)}${line(bxx - 8, by + 18, bxx + 8, by + 18)}${line(bxx - 14, by + 24, bxx + 14, by + 24)}${line(bxx - 8, by + 30, bxx + 8, by + 30)}${text(bxx + 20, by + 24, '6 V', {anchor: 'start', size: 12, weight: 600})}</g>`;
      body += net(line(bxx, by + 30, bxx, by + 40) + ground(bxx, by + 40));
      width = Math.max(width, bxx + 80);
      y += h + 90;
    }
  }
  // Uno block with only the pins this circuit uses.
  const unoTop = 40, unoBottom = Math.max(y - 20, unoTop + 120);
  let uno = `<g class="sch-part" data-part="uno"><rect x="40" y="${unoTop}" width="${UNO_R - 40}" height="${unoBottom - unoTop}" rx="8" fill="#eef5f6"/>${text(120, unoTop + 22, 'Arduino Uno', {size: 13, weight: 700})}</g>`;
  for (const [pin, py] of unoPins) uno += `${line(UNO_R - 8, py, UNO_R, py)}${text(UNO_R - 12, py + 4, unoLabel(pin), {anchor: 'end', size: 12, weight: 600})}`;
  const height = unoBottom + 50;
  const notes = (def.notes || []).map((n, i) => text(40, height - 24 + i * 16, n, {anchor: 'start', size: 11, color: MUTED})).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height + (def.notes?.length ?? 0) * 16}" role="img" aria-label="${esc(title || 'Circuit schematic')}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif"><rect width="100%" height="100%" fill="#fff"/><g stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${uno}${body}</g>${notes}</svg>`;
  return {svg, connections: conns};
}

// Lessons whose final circuit includes learner-made changes (challenge rewiring or a checklist).
export const FINAL_CHANGES = {
  led: [{unplug: ['uno:D13', 'breadboard:a10']}, {wire: ['uno:D8', 'breadboard:a10']}],
  parking: [['ultrasonic:VCC', 'uno:5V'], ['ultrasonic:GND', 'uno:GND'], ['ultrasonic:TRIG', 'uno:D9'], ['ultrasonic:ECHO', 'uno:D10'], ['uno:D13', 'breadboard:a10'], ['breadboard:a21', 'uno:GND2'], ['uno:D8', 'breadboard:a25'], ['breadboard:a28', 'uno:GND3']].map(wire => ({wire})),
};
