// Runs a compiled Uno sketch on avr8js and couples its pins to the circuit model.
import {CPU, avrInstruction, AVRIOPort, portBConfig, portCConfig, portDConfig, AVRTimer, timer0Config, timer1Config, timer2Config, AVRUSART, usart0Config, AVRADC, adcConfig} from './vendor/avr8js.js';
import {createCircuit, nodeKey, BATTERY_VOLTS, moduleDetects} from './arduino-circuit.js';

const CLOCK = 16000000;
// analogWrite pins: data-space addresses of the timer control register, compare-output enable bit and duty register.
const PWM = {
  D6: [0x44, 7, 0x47], D5: [0x44, 5, 0x48],   // Timer0 OC0A / OC0B
  D9: [0x80, 7, 0x88], D10: [0x80, 5, 0x8a],  // Timer1 OC1A / OC1B (8-bit PWM in the Arduino core)
  D11: [0xb0, 7, 0xb3], D3: [0xb0, 5, 0xb4],  // Timer2 OC2A / OC2B
};
const SERVO_MIN_US = 544, SERVO_MAX_US = 2400;

export function parseHex(hex) {
  const bytes = new Uint8Array(32768);
  let base = 0;
  for (const line of hex.trim().split(/\r?\n/)) {
    if (!/^:[\da-f]+$/i.test(line) || line.length % 2 !== 1) throw Error('Invalid compiler HEX output.');
    const data = Uint8Array.from(line.slice(1).match(/../g).map(x => parseInt(x, 16)));
    if (data.length !== data[0] + 5 || data.reduce((s, x) => s + x, 0) % 256) throw Error('Invalid HEX checksum.');
    const n = data[0], address = (data[1] << 8) | data[2], type = data[3];
    if (type === 0) { if (base + address + n > bytes.length) throw Error('Sketch exceeds Uno flash.'); bytes.set(data.slice(4, 4 + n), base + address); }
    else if (type === 4) base = ((data[4] << 8) | data[5]) * 65536;
    else if (type === 1) break;
  }
  return new Uint16Array(bytes.buffer);
}

export class UnoRuntime {
  constructor(hex, getProject, {serial = () => {}, update = () => {}} = {}) {
    this.cpu = new CPU(parseHex(hex));
    this.ports = {B: new AVRIOPort(this.cpu, portBConfig), C: new AVRIOPort(this.cpu, portCConfig), D: new AVRIOPort(this.cpu, portDConfig)};
    this.timers = [new AVRTimer(this.cpu, timer0Config), new AVRTimer(this.cpu, timer1Config), new AVRTimer(this.cpu, timer2Config)];
    this.adc = new AVRADC(this.cpu, adcConfig);
    this.usart = new AVRUSART(this.cpu, usart0Config, CLOCK);
    this.usart.onByteTransmit = b => serial(String.fromCharCode(b));
    this.getProject = getProject;
    this.update = update;
    this.echoes = new Map();
    this.triggerState = new Map();
    this.edges = {};          // per digital pin: last level, rise time, pulse width, period
    this.signature = '';
    this.parts = {};
    this.running = false;
    this.pinMap = {};
    for (let i = 0; i < 14; i++) this.pinMap['D' + i] = [this.ports[i < 8 ? 'D' : 'B'], i < 8 ? i : i - 8];
    for (let i = 0; i < 6; i++) this.pinMap['A' + i] = [this.ports.C, i];
    for (const port of Object.values(this.ports)) port.addListener(() => this.sync(false));
    for (const c of getProject().components) if (c.type === 'pir') c.motion = false;
    this.sync();
  }

  pwmDuty(name) {
    const reg = PWM[name];
    if (!reg || !(this.cpu.data[reg[0]] & (1 << reg[1]))) return null;
    return this.cpu.data[reg[2]] / 255;
  }
  // A pin toggling faster than ~80 Hz (tone(), fast software PWM) is treated as an average, not re-solved per edge.
  oscillating(name) {
    const e = this.edges[name];
    return !!e?.period && e.period < CLOCK * 0.012 && this.cpu.cycles - e.last < e.period * 3;
  }
  trackEdges(name, high) {
    const e = this.edges[name] ??= {high, rise: null, width: 0, period: 0, last: 0};
    if (e.high === high) return;
    const now = this.cpu.cycles;
    if (high) { if (e.rise !== null) e.period = now - e.rise; e.rise = now; }
    else if (e.rise !== null) e.width = now - e.rise;
    e.high = high;
    e.last = now;
  }

  sync(force = true) {
    if (this.syncing) return;
    this.syncing = true;
    try { this.doSync(force); } finally { this.syncing = false; }
  }

  doSync(force) {
    const p = this.getProject(), uno = p.components.find(c => c.type === 'uno');
    if (!uno) return;
    const outputs = {};
    let signature = '';
    for (const [name, [port, bit]] of Object.entries(this.pinMap)) {
      const s = port.pinState(bit), duty = s < 2 ? this.pwmDuty(name) : null;
      if (duty !== null) { outputs[name] = {mode: 'pwm', duty}; signature += name + 'p' + duty.toFixed(3); continue; }
      if (s < 2) this.trackEdges(name, s === 1);
      if (s < 2 && this.oscillating(name)) { outputs[name] = {mode: 'pwm', duty: 0.5}; signature += name + 'o'; continue; }
      outputs[name] = {mode: s < 2 ? 'output' : s === 3 ? 'pullup' : 'input', high: s === 1};
      signature += name + s;
    }
    // Nothing electrical changed (e.g. another edge of a running tone): skip the circuit solve.
    if (!force && signature === this.signature && this.circuit) return this.readParts(p, uno);
    this.signature = signature;

    const circuit = createCircuit(p.components, p.wires, {[uno.id]: outputs});
    const sensorSources = {};
    for (const sensor of p.components.filter(c => c.type === 'ultrasonic')) {
      const k = pin => nodeKey(sensor.id, pin), power = circuit.voltage(k('VCC')), ground = circuit.voltage(k('GND'));
      const powered = power !== undefined && ground !== undefined && power - ground >= 4.5;
      const trig = powered && (circuit.voltage(k('TRIG')) ?? 0) > 2.5, old = this.triggerState.get(sensor.id);
      if (trig && !old?.high) this.triggerState.set(sensor.id, {high: true, start: this.cpu.cycles});
      else if (!trig && old?.high) {
        this.triggerState.set(sensor.id, {high: false});
        if (powered && this.cpu.cycles - old.start >= 160) {
          const state = {start: this.cpu.cycles + 3200, end: this.cpu.cycles + 3200 + Math.max(2, Math.min(400, sensor.distance ?? 100)) * 58 * 16};
          this.echoes.set(sensor.id, state);
          this.cpu.addClockEvent(() => this.sync(), 3200);
          this.cpu.addClockEvent(() => this.sync(), state.end - this.cpu.cycles);
        }
      }
      if (!powered) this.echoes.delete(sensor.id);
      else { const echo = this.echoes.get(sensor.id); sensorSources[k('ECHO')] = echo && this.cpu.cycles >= echo.start && this.cpu.cycles < echo.end ? power : ground; }
    }
    const solved = Object.keys(sensorSources).length ? createCircuit(p.components, p.wires, {[uno.id]: outputs}, sensorSources) : circuit;
    this.circuit = solved;
    for (let i = 0; i < 6; i++) this.adc.channelValues[i] = solved.voltage(nodeKey(uno.id, 'A' + i)) ?? 0;
    for (const [name, [port, bit]] of Object.entries(this.pinMap)) {
      if (port.pinState(bit) < 2) continue;
      port.setPin(bit, (solved.voltage(nodeKey(uno.id, name)) ?? 0) >= 2.5);
    }
    this.led = this.ports.B.pinState(5) === 1;
    // Which Uno pin drives each servo signal / buzzer: needed to time their pulses between solves.
    const pinOf = key => Object.keys(this.pinMap).find(name => solved.connected(key, nodeKey(uno.id, name)));
    this.drivers = {};
    for (const c of p.components) {
      if (c.type === 'servo') this.drivers[c.id] = pinOf(nodeKey(c.id, 'SIG'));
      if (c.type === 'buzzer') this.drivers[c.id] = pinOf(nodeKey(c.id, '+'));
    }
    this.readParts(p, uno);
  }

  readParts(p, uno) {
    const c = this.circuit, parts = {}, now = this.cpu.cycles;
    for (const part of p.components) {
      const k = pin => nodeKey(part.id, pin), v = pin => c.voltage(k(pin));
      if (part.type === 'led') {
        const current = c.ledCurrent(part.id), duty = current > 0 ? c.dutyAt(k('A')) : 0;
        parts[part.id] = {current, duty, brightness: Math.min(1, current / 0.02) * duty};
      } else if (part.type === 'servo') {
        const powered = (v('VCC') ?? 0) - (v('GND') ?? 0) >= 4, e = this.edges[this.drivers?.[part.id]];
        const us = e?.width ? e.width / 16 : 0, fresh = e && now - e.last < CLOCK * 0.1;
        const angle = powered && us > 400 && us < 2700 ? Math.max(0, Math.min(180, (us - SERVO_MIN_US) / (SERVO_MAX_US - SERVO_MIN_US) * 180)) : null;
        parts[part.id] = {powered, angle: angle ?? this.parts[part.id]?.angle ?? 90, active: powered && angle !== null && !!fresh};
      } else if (part.type === 'motor') {
        let duty = 1;
        const driver = p.components.find(d => d.type === 'l293d' && ['OUT1', 'OUT2', 'OUT3', 'OUT4'].some(o => c.connected(nodeKey(d.id, o), k('1')) || c.connected(nodeKey(d.id, o), k('2'))));
        if (driver) {
          const pair = ['OUT1', 'OUT2'].some(o => c.connected(nodeKey(driver.id, o), k('1')) || c.connected(nodeKey(driver.id, o), k('2'))) ? 'EN12' : 'EN34';
          duty = c.dutyAt(nodeKey(driver.id, pair));
        }
        parts[part.id] = {speed: Math.max(-1, Math.min(1, c.motorVoltage(part.id) / BATTERY_VOLTS)) * duty};
      } else if (part.type === 'buzzer') {
        const name = this.drivers?.[part.id], grounded = (v('-') ?? 1) === 0;
        parts[part.id] = {frequency: grounded && name && this.oscillating(name) ? Math.round(CLOCK / this.edges[name].period) : 0};
      } else if (['pir', 'irsensor', 'hall'].includes(part.type)) {
        const vcc = v('VCC'), g = v('GND'), powered = vcc !== undefined && g !== undefined && vcc - g >= (part.type === 'pir' ? 4.5 : 3);
        parts[part.id] = {powered, detect: powered && moduleDetects(part)};
      } else if (part.type === 'tmp36') {
        parts[part.id] = {volts: v('VOUT') ?? null};
      }
    }
    this.parts = parts;
  }

  // Change a mechanical contact (button press, tilt) with realistic contact bounce (~0.3 ms of chatter).
  setContact(id, key, value) {
    const part = this.getProject().components.find(c => c.id === id);
    if (!part) return;
    if (!this.running) { part[key] = value; this.sync(); return; }
    [1, 700, 1500, 2600, 4800].forEach((t, i) => this.cpu.addClockEvent(() => { part[key] = i % 2 === 0 ? value : !value; this.sync(); }, t));
  }
  setButton(id, down) { this.setContact(id, 'pressed', down); }
  // Someone walks past a PIR: OUT stays HIGH for the hold time (re-triggering extends it).
  trigger(id) {
    const part = this.getProject().components.find(c => c.id === id && c.type === 'pir');
    if (!part) return;
    const hold = Math.round((part.hold ?? 3) * CLOCK), until = this.cpu.cycles + hold;
    this.pirUntil = {...this.pirUntil, [id]: until};
    part.motion = true;
    this.sync();
    this.cpu.addClockEvent(() => { if (this.cpu.cycles >= (this.pirUntil?.[id] ?? 0)) { part.motion = false; this.sync(); } }, hold);
  }

  step(cycles = 160000) {
    const end = this.cpu.cycles + cycles;
    while (this.cpu.cycles < end) { avrInstruction(this.cpu); this.cpu.tick(); }
    this.sync();
    this.update({led: this.led, seconds: this.cpu.cycles / CLOCK, warnings: this.circuit?.warnings ?? [], notes: this.circuit?.notes ?? [], analog: this.adc.channelValues.slice(0, 6), parts: this.parts});
  }
  start() {
    if (this.running) return;
    this.running = true;
    const tick = () => { if (!this.running) return; this.step(); this.handle = setTimeout(tick, 0); };
    tick();
  }
  stop() { this.running = false; clearTimeout(this.handle); }
  send(text) {
    const chars = [...text + '\n'];
    const next = () => { if (!this.running || !chars.length) return; this.usart.writeByte(chars.shift().charCodeAt(0)); this.cpu.addClockEvent(next, 20000); };
    next();
  }
}
