// Units are centimetres. The bench surface sits at BENCH_Y; component roots are placed at y = 0
// so parts that seat into a breadboard (top surface at y ≈ 0.28) line up with existing projects.
export const BENCH_Y = -0.57;
export const COMPONENTS = {
  uno: {name: 'Arduino Uno R3', description: 'ATmega328P · 16 MHz · 5 V'},
  breadboard: {name: 'Breadboard', description: '30 rows · connected groups of five · continuous rails'},
  resistor: {name: 'Resistor', description: 'Editable resistance · four color bands'},
  led: {name: 'LED (red, 5 mm)', description: 'Long leg + (anode) · short leg − (cathode)'},
  button: {name: 'Push button', description: '6 mm tactile switch · straddles the channel'},
  potentiometer: {name: 'Potentiometer', description: '10 kΩ knob · voltage divider'},
  ldr: {name: 'Light dependent resistor', description: 'Resistance falls as illumination rises'},
  tmp36: {name: 'TMP36 temperature sensor', description: '10 mV per °C · 500 mV at 0 °C'},
  ultrasonic: {name: 'HC-SR04 ultrasonic sensor', description: '5 V · Trig / Echo · 2–400 cm'},
  servo: {name: 'SG90 micro servo', description: '0–180° · brown GND · red 5 V · orange signal'},
  l293d: {name: 'L293D motor driver', description: 'Dual H-bridge · 16-pin chip'},
  motor: {name: 'DC motor (130)', description: 'Hobby motor · 3–6 V'},
  battery: {name: '4 × AA battery pack', description: '6 V motor supply'},
  buzzer: {name: 'Piezo buzzer', description: 'Passive · plays tone() frequencies'},
  pir: {name: 'PIR motion sensor (HC-SR501)', description: 'OUT goes HIGH (3.3 V) when something warm moves'},
  tilt: {name: 'Tilt switch (SW-520D)', description: 'Closed when upright · opens when tilted'},
  irsensor: {name: 'IR obstacle sensor (FC-51)', description: 'OUT goes LOW when something is close'},
  hall: {name: 'Hall magnet sensor (KY-003)', description: 'S goes LOW when a magnet is near'},
};
export const COMPONENT_TYPES = Object.keys(COMPONENTS);

// Uno R3 header positions follow the board's real 0.1" grid (mils from the lower-left corner),
// including the 0.16" offset between D7 and D8.
const MIL = 0.00254;
export const unoX = X => (X - 1350) * MIL;
export const unoZ = Y => (1050 - Y) * MIL;
export const UNO_PIN_Y = 0.49;
export const UNO_DIGITAL = [
  ...Array.from({length: 8}, (_, i) => ['D' + i, 2600 - i * 100]),
  ...Array.from({length: 6}, (_, i) => ['D' + (8 + i), 1740 - i * 100]),
  ['GND3', 1140], ['AREF', 1040], ['SDA', 940], ['SCL', 840],
];
export const UNO_POWER = [['NC', 1040], ['IOREF', 1140], ['RESET', 1240], ['3V3', 1340], ['5V', 1440], ['GND', 1540], ['GND2', 1640], ['VIN', 1740]];
export const UNO_ANALOG = Array.from({length: 6}, (_, i) => ['A' + i, 2040 + i * 100]);

// ---------- breadboard footprints ----------
// Parts that push into a breadboard: each lead is [pin, rows from the first lead, column].
// Column null = the column chosen when inserting; 4/5 = columns e/f (the part straddles the centre channel).
export const PITCH = 0.254;
export const columnZ = col => (col < 5 ? -1.45 + col * PITCH : 0.43 + (col - 5) * PITCH);
const L293D_PINS = ['EN12', 'IN1', 'OUT1', 'GND1', 'GND2', 'OUT2', 'IN2', 'VCC2', 'EN34', 'IN3', 'OUT3', 'GND3', 'GND4', 'OUT4', 'IN4', 'VCC1'];
export const L293D_PIN_NAMES = L293D_PINS; // index + 1 = physical pin number
export const FOOTPRINTS = {
  resistor: [['1', 0, null], ['2', 10, null]],
  ldr: [['1', 0, null], ['2', 10, null]],
  led: [['A', 0, null], ['K', 1, null]],
  potentiometer: [['1', 0, null], ['W', 2, null], ['2', 4, null]],
  tmp36: [['VS', 0, null], ['VOUT', 1, null], ['GND', 2, null]],
  buzzer: [['+', 0, null], ['-', 3, null]],
  pir: [['VCC', 0, null], ['OUT', 1, null], ['GND', 2, null]],
  tilt: [['1', 0, null], ['2', 1, null]],
  irsensor: [['VCC', 0, null], ['GND', 1, null], ['OUT', 2, null]],
  hall: [['OUT', 0, null], ['VCC', 1, null], ['GND', 2, null]],
  button: [['1', 0, 4], ['2', 0, 5], ['3', 2, 4], ['4', 2, 5]],
  l293d: [...L293D_PINS.slice(0, 8).map((p, i) => [p, i, 4]), ...L293D_PINS.slice(8).map((p, i) => [p, 7 - i, 5])],
};
export const footprintSpan = type => Math.max(...FOOTPRINTS[type].map(l => l[1]));
export const straddles = type => FOOTPRINTS[type]?.some(l => l[2] !== null);
const STRADDLE_Z = (columnZ(4) + columnZ(5)) / 2;

// Where a part sits on a breadboard (board-local x/z of its origin) and which hole each lead uses.
export function seatOnBreadboard(type, row, col = 0) {
  const leads = FOOTPRINTS[type], span = footprintSpan(type);
  return {
    x: (row + span / 2 - 15.5) * PITCH,
    z: straddles(type) ? STRADDLE_Z : columnZ(col),
    holes: leads.map(([pin, dRow, c]) => [pin, 'abcdefghij'[c ?? col] + (row + dRow)]),
  };
}

export function pinDefinitions(type) {
  const p = [];
  const pin = (id, x, z, y = 0.35) => p.push({id, x, y, z});
  if (type === 'uno') {
    for (const [id, X] of UNO_DIGITAL) pin(id, unoX(X), unoZ(2000), UNO_PIN_Y);
    for (const [id, X] of [...UNO_POWER, ...UNO_ANALOG]) if (id !== 'NC') pin(id, unoX(X), unoZ(100), UNO_PIN_Y);
  } else if (type === 'breadboard') {
    for (let row = 1; row <= 30; row++) for (let col = 0; col < 10; col++) pin('abcdefghij'[col] + row, (row - 15.5) * PITCH, columnZ(col), 0.29);
    for (const side of ['t', 'b']) for (const sign of ['+', '-']) for (let i = 1; i <= 30; i++) pin(side + sign + i, (i - 15.5) * PITCH, (side === 't' ? -1 : 1) * (sign === '+' ? 2.3 : 2.6), 0.29);
  } else if (type === 'ultrasonic') {
    ['VCC', 'TRIG', 'ECHO', 'GND'].forEach((n, i) => pin(n, (i - 1.5) * PITCH, -0.45, -0.3));
  } else if (type === 'servo') {
    // Pins of the 3-way female connector at the end of the servo cable (openings face up).
    ['GND', 'VCC', 'SIG'].forEach((n, i) => pin(n, -3.4 + (i - 1) * PITCH, 1.6, BENCH_Y + 0.58));
  } else if (type === 'motor') {
    pin('1', -1.58, -0.42, BENCH_Y + 0.75);
    pin('2', -1.58, 0.42, BENCH_Y + 0.75);
  } else if (type === 'battery') {
    pin('+', 3.9, -0.55, BENCH_Y + 0.06);
    pin('-', 3.9, 0.55, BENCH_Y + 0.06);
  } else if (FOOTPRINTS[type]) {
    const span = footprintSpan(type);
    for (const [id, dRow, col] of FOOTPRINTS[type]) pin(id, (dRow - span / 2) * PITCH, col === null ? 0 : columnZ(col) - STRADDLE_Z, 0.15);
  }
  return p;
}
