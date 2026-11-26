// Guided Arduino lessons. Pure data + checks so they can be tested without a browser.
// A check receives a context built from the live workbench (see lessonContext) and returns true when the step is done.
import {createCircuit, moduleDetects} from './arduino-circuit.js';
import {seatOnBreadboard} from './arduino-definitions.js';

const BLINK_CODE = `void setup() {
  // pin 13 drives the L LED
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  // LED on, wait half a second
  digitalWrite(LED_BUILTIN, HIGH);
  delay(500);
  // LED off, wait half a second
  digitalWrite(LED_BUILTIN, LOW);
  delay(500);
}
`;
const BLINK_SOLUTION = `void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);
  delay(150);
  digitalWrite(LED_BUILTIN, LOW);
  delay(150);
  digitalWrite(LED_BUILTIN, HIGH);
  delay(150);
  digitalWrite(LED_BUILTIN, LOW);
  // the pause
  delay(1000);
}
`;
const LDR_CODE = `void setup() {
  // open the Serial Monitor link
  Serial.begin(9600);
}

void loop() {
  // 0 (0 V) ... 1023 (5 V)
  int light = analogRead(A0);
  Serial.println(light);
  delay(200);
}
`;
const LDR_SOLUTION = `void setup() {
  Serial.begin(9600);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  int light = analogRead(A0);
  Serial.println(light);
  if (light < 300) {
    // dark: night light on
    digitalWrite(LED_BUILTIN, HIGH);
  } else {
    digitalWrite(LED_BUILTIN, LOW);
  }
  delay(200);
}
`;
const ULTRASONIC_CODE = `const int trigPin = 9;
const int echoPin = 10;

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  Serial.begin(9600);
}

void loop() {
  // a 10 µs pulse sends one ping
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  // echo time in microseconds
  unsigned long duration =
    pulseIn(echoPin, HIGH, 30000);
  // µs to cm (there and back)
  Serial.print(duration / 58.0);
  Serial.println(" cm");
  delay(100);
}
`;
const ULTRASONIC_SOLUTION = ULTRASONIC_CODE
  .replace('Serial.begin(9600);\n}', 'Serial.begin(9600);\n  pinMode(LED_BUILTIN, OUTPUT);\n}')
  .replace('  Serial.println(" cm");\n', '  Serial.println(" cm");\n  float cm = duration / 58.0;\n  // too close: warning LED on\n  if (cm > 0 && cm < 20) {\n    digitalWrite(LED_BUILTIN, HIGH);\n  } else {\n    digitalWrite(LED_BUILTIN, LOW);\n  }\n');

const LED_CODE = `const int ledPin = 13;

void setup() {
  pinMode(ledPin, OUTPUT);
}

void loop() {
  digitalWrite(ledPin, HIGH);
  delay(500);
  digitalWrite(ledPin, LOW);
  delay(500);
}
`;
const BUTTON_CODE = `const int buttonPin = 2;
const int ledPin = 13;

void setup() {
  // HIGH when released, LOW when pressed
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(ledPin, OUTPUT);
}

void loop() {
  if (digitalRead(buttonPin) == LOW) {
    digitalWrite(ledPin, HIGH);
  } else {
    digitalWrite(ledPin, LOW);
  }
}
`;
const BUTTON_SOLUTION = `const int buttonPin = 2;
const int ledPin = 13;
bool ledOn = false;
int lastState = HIGH;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(ledPin, OUTPUT);
}

void loop() {
  int state = digitalRead(buttonPin);
  if (state != lastState) {
    // pressed: flip the LED
    if (state == LOW) {
      ledOn = !ledOn;
      digitalWrite(ledPin, ledOn ? HIGH : LOW);
    }
    // ignore the bounce
    delay(50);
  }
  lastState = state;
}
`;
const FADE_CODE = `const int ledPin = 9;

void setup() {
  pinMode(ledPin, OUTPUT);
}

void loop() {
  // brighter: 0 up to 255
  for (int b = 0; b <= 255; b += 5) {
    analogWrite(ledPin, b);
    delay(30);
  }
  // dimmer: 255 down to 0
  for (int b = 255; b >= 0; b -= 5) {
    analogWrite(ledPin, b);
    delay(30);
  }
}
`;
const FADE_SOLUTION = `const int ledPin = 9;

void setup() {
  pinMode(ledPin, OUTPUT);
  // 64 of 255 = 25 %
  analogWrite(ledPin, 64);
}

void loop() {
}
`;
const KNOB_CODE = `const int ledPin = 9;

void setup() {
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  // 0 ... 1023
  int knob = analogRead(A0);
  // 0–1023 becomes 0–255
  int brightness = map(knob, 0, 1023, 0, 255);
  analogWrite(ledPin, brightness);
  Serial.println(knob);
  delay(50);
}
`;
const TEMP_CODE = `void setup() {
  Serial.begin(9600);
}

void loop() {
  int reading = analogRead(A0);
  // 0–1023 back to 0–5 V
  float volts = reading * 5.0 / 1023.0;
  // 0.5 V at 0 °C, 10 mV per °C
  float celsius = (volts - 0.5) * 100.0;
  Serial.print(celsius);
  Serial.println(" C");
  delay(300);
}
`;
const TEMP_SOLUTION = TEMP_CODE
  .replace('Serial.begin(9600);\n}', 'Serial.begin(9600);\n  pinMode(LED_BUILTIN, OUTPUT);\n}')
  .replace('  Serial.println(" C");\n', '  Serial.println(" C");\n  if (celsius > 30) {\n    digitalWrite(LED_BUILTIN, HIGH);\n  } else {\n    digitalWrite(LED_BUILTIN, LOW);\n  }\n');
const SERVO_CODE = `const int servoPin = 9;

// One pulse: 544 µs = 0°, 2400 µs = 180°
void servoWrite(int angle) {
  int pulse = map(angle, 0, 180, 544, 2400);
  digitalWrite(servoPin, HIGH);
  delayMicroseconds(pulse);
  digitalWrite(servoPin, LOW);
  delay(20);
}

void setup() {
  pinMode(servoPin, OUTPUT);
}

void loop() {
  // about half a second at each angle
  for (int i = 0; i < 25; i++) servoWrite(0);
  for (int i = 0; i < 25; i++) servoWrite(90);
  for (int i = 0; i < 25; i++) servoWrite(180);
}
`;
const SERVO_SOLUTION = SERVO_CODE.replace(/void loop\(\) \{[\s\S]*$/, 'void loop() {\n  servoWrite(45);\n}\n');
const MOTOR_CODE = `const int enPin = 9;
const int in1 = 7;
const int in2 = 8;

void setup() {
  pinMode(enPin, OUTPUT);
  pinMode(in1, OUTPUT);
  pinMode(in2, OUTPUT);
}

void loop() {
  // forward, full speed
  digitalWrite(in1, HIGH);
  digitalWrite(in2, LOW);
  analogWrite(enPin, 255);
  delay(1500);
  // stop
  analogWrite(enPin, 0);
  delay(500);
  // reverse, half speed
  digitalWrite(in1, LOW);
  digitalWrite(in2, HIGH);
  analogWrite(enPin, 128);
  delay(1500);
  analogWrite(enPin, 0);
  delay(500);
}
`;
const MOTOR_SOLUTION = MOTOR_CODE.replace(/void loop\(\) \{[\s\S]*$/, `void loop() {
  digitalWrite(in1, HIGH);
  digitalWrite(in2, LOW);
  // 0 up to full speed
  for (int s = 0; s <= 255; s += 15) {
    analogWrite(enPin, s);
    delay(100);
  }
  analogWrite(enPin, 0);
  delay(500);
}
`);
const BUZZER_CODE = `const int buzzer = 8;

void setup() {
}

void loop() {
  tone(buzzer, 440);
  delay(500);
  noTone(buzzer);
  delay(500);
}
`;
const BUZZER_SOLUTION = `const int buzzer = 8;
int notes[] = {262, 294, 330, 349, 392};

void setup() {
}

void loop() {
  for (int i = 0; i < 5; i++) {
    tone(buzzer, notes[i]);
    delay(250);
  }
  noTone(buzzer);
  delay(500);
}
`;
const PARKING_CODE = `const int trigPin = 9;
const int echoPin = 10;
const int ledPin = 13;
const int buzzerPin = 8;

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  pinMode(ledPin, OUTPUT);
  Serial.begin(9600);
}

float readCm() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  return pulseIn(echoPin, HIGH, 30000) / 58.0;
}

void loop() {
  float cm = readCm();
  Serial.println(cm);
  if (cm > 0 && cm < 20) {
    // TODO: LED on and start a tone
  } else {
    // TODO: LED off and stop the tone
  }
  delay(100);
}
`;
const PARKING_SOLUTION = PARKING_CODE
  .replace('    // TODO: LED on and start a tone\n', '    digitalWrite(ledPin, HIGH);\n    tone(buzzerPin, 1000);\n')
  .replace('    // TODO: LED off and stop the tone\n', '    digitalWrite(ledPin, LOW);\n    noTone(buzzerPin);\n');
const LED_ON = pin => [{add: 'breadboard'}, {insert: {type: 'led', row: 10, col: 2}}, {insert: {type: 'resistor', row: 11, col: 4, props: {resistance: 220}}}, {wire: [`uno:${pin}`, 'breadboard:a10'], color: '#c54f3d'}, {wire: ['breadboard:a21', 'uno:GND'], color: '#263c49'}];

const PIR_CODE = `const int pirPin = 2;
int last = LOW;

void setup() {
  pinMode(pirPin, INPUT);
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int motion = digitalRead(pirPin);
  digitalWrite(LED_BUILTIN, motion);
  // print only when it changes
  if (motion != last) {
    if (motion == HIGH) {
      Serial.println("Motion detected");
    } else {
      Serial.println("All clear");
    }
    last = motion;
  }
}
`;
const PIR_SOLUTION = `const int pirPin = 2;
int visitors = 0;
int last = LOW;

void setup() {
  pinMode(pirPin, INPUT);
  Serial.begin(9600);
}

void loop() {
  int motion = digitalRead(pirPin);
  // count when motion starts
  if (motion == HIGH && last == LOW) {
    visitors++;
    Serial.print("Visitor ");
    Serial.println(visitors);
  }
  last = motion;
}
`;
const TILT_CODE = `const int tiltPin = 2;

void setup() {
  pinMode(tiltPin, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  // upright: closed = LOW
  // tilted: open = HIGH
  if (digitalRead(tiltPin) == HIGH) {
    digitalWrite(LED_BUILTIN, HIGH);
  } else {
    digitalWrite(LED_BUILTIN, LOW);
  }
}
`;
const TILT_SOLUTION = `const int tiltPin = 2;
bool alarm = false;

void setup() {
  pinMode(tiltPin, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  // once tilted, stay on
  if (digitalRead(tiltPin) == HIGH) {
    alarm = true;
  }
  digitalWrite(LED_BUILTIN, alarm ? HIGH : LOW);
}
`;
const IR_CODE = `const int irPin = 7;

void setup() {
  pinMode(irPin, INPUT);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  // LOW means something is in front
  if (digitalRead(irPin) == LOW) {
    digitalWrite(LED_BUILTIN, HIGH);
  } else {
    digitalWrite(LED_BUILTIN, LOW);
  }
}
`;
const IR_SOLUTION = `const int irPin = 7;
int last = HIGH;

void setup() {
  pinMode(irPin, INPUT);
  Serial.begin(9600);
}

void loop() {
  int s = digitalRead(irPin);
  // print only when it changes
  if (s != last) {
    if (s == LOW) {
      Serial.println("Blocked");
    } else {
      Serial.println("Clear");
    }
    last = s;
  }
}
`;
const HALL_CODE = `const int hallPin = 2;
int passes = 0;
int last = HIGH;

void setup() {
  pinMode(hallPin, INPUT);
  Serial.begin(9600);
}

void loop() {
  int s = digitalRead(hallPin);
  // LOW = magnet close
  if (s == LOW && last == HIGH) {
    passes++;
    Serial.print("Magnet passes: ");
    Serial.println(passes);
  }
  last = s;
}
`;
const HALL_SOLUTION = `const int hallPin = 2;

void setup() {
  pinMode(hallPin, INPUT);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  // magnet away = door open = alarm
  if (digitalRead(hallPin) == HIGH) {
    digitalWrite(LED_BUILTIN, HIGH);
  } else {
    digitalWrite(LED_BUILTIN, LOW);
  }
}
`;

// ---------- helpers used by checks ----------
const delays = code => [...code.replace(/\/\/.*$/gm, '').matchAll(/\bdelay\s*\(\s*(\d+)\s*\)/g)].map(m => +m[1]);
const count = (code, re) => (code.replace(/\/\/.*$/gm, '').match(re) || []).length;
const uncommented = code => code.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
const GND = ['GND', 'GND2', 'GND3'];

// ---------- the roadmap ----------
export const ROADMAP = [
  {id: 'blink', number: 1, unit: 'Outputs & inputs', title: 'Blink', summary: 'Code controls a pin'},
  {id: 'led', number: 2, unit: 'Outputs & inputs', title: 'Your own LED', summary: 'Current limiting'},
  {id: 'button', number: 3, unit: 'Outputs & inputs', title: 'Push button', summary: 'Digital input'},
  {id: 'fade', number: 4, unit: 'Outputs & inputs', title: 'Fade (PWM)', summary: 'analogWrite'},
  {id: 'knob', number: 5, unit: 'Outputs & inputs', title: 'Knob control', summary: 'Analog input'},
  {id: 'ldr', number: 6, unit: 'Sensors', title: 'Light sensor', summary: 'Voltage divider'},
  {id: 'temperature', number: 7, unit: 'Sensors', title: 'Temperature sensor', summary: 'Volts to °C'},
  {id: 'ultrasonic', number: 8, unit: 'Sensors', title: 'Ultrasonic distance', summary: 'Timing a pulse'},
  {id: 'servo', number: 9, unit: 'Making things move', title: 'Servo motor', summary: 'Angle control'},
  {id: 'motor', number: 10, unit: 'Making things move', title: 'DC motor + H-bridge', summary: 'Direction & speed'},
  {id: 'buzzer', number: 11, unit: 'Sound & capstone', title: 'Buzzer', summary: 'tone()'},
  {id: 'parking', number: 12, unit: 'Sound & capstone', title: 'Parking sensor', summary: 'Capstone project'},
  {id: 'pir', number: 13, unit: 'Sensor lab', title: 'PIR motion sensor', summary: 'Motion → HIGH', after: 'ultrasonic'},
  {id: 'tilt', number: 14, unit: 'Sensor lab', title: 'Tilt switch', summary: 'A switch with a ball', after: 'ultrasonic'},
  {id: 'irsensor', number: 15, unit: 'Sensor lab', title: 'IR obstacle sensor', summary: 'Active LOW', after: 'ultrasonic'},
  {id: 'hall', number: 16, unit: 'Sensor lab', title: 'Hall magnet sensor', summary: 'Magnets as switches', after: 'ultrasonic'},
];

const unoOnly = () => ({version: 1, components: [{id: 'uno-1', type: 'uno', x: -4, z: 0, rotation: 0}], wires: [], code: ''});
const pinsOf = (c, type, ids) => ids.map(p => c.key(type, p));

// Step fields
//   title, why (one or two sentences), do (numbered actions shown in the workspace card),
//   callouts [{at:'type.feature', label, note}], pins (ctx → pin keys to ring),
//   actions [{label, add|insert|wire|unplug|run|solution}], control (slider), code, check, waiting.
export const LESSONS = {
  blink: {
    title: 'Blink',
    goal: 'Get to know the Arduino Uno, then make its LED blink from code.',
    start: () => ({...unoOnly(), code: BLINK_CODE}),
    serial: false,
    steps: [
      {
        title: 'Meet the Arduino Uno',
        why: 'The Uno is a small computer on a board. It runs one program — a “sketch” — and uses its pins to sense and control things.',
        do: ['Drag on the 3D view to turn the board. Scroll to zoom.', 'Press Next for a short tour of its parts.'],
        callouts: [{at: 'uno.atmega', label: 'Microcontroller'}, {at: 'uno.usb', label: 'USB port'}, {at: 'uno.digital', label: 'Digital pins'}, {at: 'uno.analog', label: 'Analog pins'}],
        check: () => true,
      },
      {
        title: 'Power supply',
        why: 'The board needs power before anything works. It can come from two places, and a regulator keeps it at a steady 5 V.',
        callouts: [
          {at: 'uno.usb', label: 'USB port', note: '5 V from your computer + uploads code'},
          {at: 'uno.jack', label: 'DC barrel jack', note: '7–12 V from a battery or adapter'},
          {at: 'uno.regulator', label: 'Voltage regulator', note: 'turns jack voltage into 5 V'},
          {at: 'uno.capacitors', label: 'Capacitors', note: 'smooth the supply'},
          {at: 'uno.ledOn', label: 'ON LED', note: 'lit when powered'},
        ],
        check: () => true,
      },
      {
        title: 'The brain: ATmega328P',
        why: 'The long black chip is the microcontroller. Your sketch is stored and runs inside it, 16 million steps per second.',
        callouts: [
          {at: 'uno.atmega', label: 'ATmega328P', note: 'runs your sketch'},
          {at: 'uno.resonator', label: '16 MHz clock', note: 'sets the speed'},
          {at: 'uno.usbChip', label: 'USB chip (16U2)', note: 'talks to your computer'},
        ],
        check: () => true,
      },
      {
        title: 'Digital pins 0–13',
        why: 'Digital pins are either ON (5 V, HIGH) or OFF (0 V, LOW). Use them to switch LEDs and motors, or to read buttons.',
        do: ['Pins marked ~ (3, 5, 6, 9, 10, 11) can also fade with PWM.', 'Pins 0 and 1 (RX/TX) are used for USB serial — avoid them for now.'],
        callouts: [{at: 'uno.digital', label: 'Digital pins 8–13'}, {at: 'uno.digitalLow', label: 'Digital pins 0–7'}],
        pins: c => Array.from({length: 14}, (_, i) => c.key('uno', 'D' + i)),
        check: () => true,
      },
      {
        title: 'Analog pins A0–A5',
        why: 'Analog pins measure a voltage between 0 V and 5 V and turn it into a number from 0 to 1023. Sensors connect here.',
        callouts: [{at: 'uno.analog', label: 'Analog inputs A0–A5'}],
        pins: c => Array.from({length: 6}, (_, i) => c.key('uno', 'A' + i)),
        check: () => true,
      },
      {
        title: 'Power pins',
        why: 'These pins share the board’s power with your parts.',
        do: ['5V and 3.3V: supply power to sensors.', 'GND: ground, the 0 V return path. Every circuit needs it.', 'VIN: the raw voltage from the barrel jack.'],
        callouts: [{at: 'uno.power', label: 'Power pins'}],
        pins: c => pinsOf(c, 'uno', ['3V3', '5V', 'GND', 'GND2', 'VIN']),
        check: () => true,
      },
      {
        title: 'Reset button and built-in LEDs',
        why: 'A few helpers are already on the board.',
        callouts: [
          {at: 'uno.reset', label: 'Reset button', note: 'restarts your sketch'},
          {at: 'uno.ledL', label: 'L LED', note: 'wired to pin 13'},
          {at: 'uno.ledTxRx', label: 'TX / RX LEDs', note: 'flash during serial'},
          {at: 'uno.icsp', label: 'ICSP header', note: 'programs the chip directly'},
        ],
        check: () => true,
      },
      {
        title: 'Read the sketch',
        why: 'Every sketch has two parts: setup() runs once at start, then loop() repeats forever.',
        do: ['pinMode(LED_BUILTIN, OUTPUT) makes pin 13 an output.', 'digitalWrite(…, HIGH) turns it on; LOW turns it off.', 'delay(500) waits 500 milliseconds.'],
        code: BLINK_CODE,
        callouts: [{at: 'uno.ledL', label: 'L LED (pin 13)'}],
        check: () => true,
      },
      {
        title: 'Run it',
        why: 'Running compiles the sketch and starts it on the simulated chip.',
        do: ['Press ▶ Run.', 'Watch the L LED blink.'],
        callouts: [{at: 'uno.ledL', label: 'Watch this LED'}],
        actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for the L LED to blink…',
        check: c => c.events.ledToggles >= 2,
      },
      {
        title: 'Make it faster',
        why: 'A smaller delay means less waiting, so the LED blinks faster.',
        do: ['In the sketch, change both delay(500) to delay(100).', 'Press ▶ Run.'],
        callouts: [{at: 'uno.ledL', label: 'L LED'}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}],
        solution: BLINK_CODE.replaceAll('delay(500)', 'delay(100)'),
        hint: 'Every delay(…) must be 200 or less.',
        waiting: 'Waiting for a fast blink (all delays ≤ 200 ms)…',
        check: c => {const d = delays(c.runCode); return d.length >= 2 && d.every(v => v <= 200) && c.events.ledToggles >= 3;},
      },
      {
        title: 'Challenge: blink twice, then pause',
        why: 'Put it together: two quick blinks, then one second off, again and again.',
        do: ['Write four digitalWrite lines and four delay lines in loop().', 'Make the last delay 1000.', 'Press ▶ Run.'],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}],
        solution: BLINK_SOLUTION,
        waiting: 'Waiting for a double blink with a pause of at least 800 ms…',
        check: c => {const d = delays(c.runCode); return count(c.runCode, /digitalWrite\s*\(/g) >= 4 && d.length >= 4 && Math.max(...d) >= 800 && d.filter(v => v <= 400).length >= 2 && c.events.ledToggles >= 3;},
      },
    ],
    done: 'You know the parts of the Uno and wrote code that controls a pin. Every Arduino project starts here.',
  },

  ldr: {
    title: 'Light sensor',
    goal: 'Read light with a light dependent resistor (LDR) and show the numbers.',
    start: () => ({...unoOnly(), code: ''}),
    serial: true,
    placement: {breadboard: {x: 4.5, z: 0}},
    steps: [
      {
        title: 'Add a breadboard',
        why: 'A breadboard lets you connect parts without soldering — just push them into the holes.',
        actions: [{label: '+ Add a breadboard', add: 'breadboard'}],
        waiting: 'Waiting for a breadboard…',
        check: c => c.has('breadboard'),
      },
      {
        title: 'How a breadboard connects',
        why: 'Hidden metal strips join some holes together. Parts in the same strip are connected.',
        do: ['Each numbered row: holes a–e are joined, and f–j are joined.', 'The channel in the middle separates the two halves.', 'The long + and − rails run the full length.'],
        callouts: [{at: 'breadboard.rows', label: 'Row 5: a–e joined'}, {at: 'breadboard.channel', label: 'Centre channel'}, {at: 'breadboard.rails', label: 'Power rails'}],
        pins: c => 'abcde'.split('').map(l => c.key('breadboard', l + 5)),
        check: () => true,
      },
      {
        title: 'Place the light sensor',
        why: 'The LDR’s resistance falls when more light hits it.',
        do: ['Press the button to push its two legs into rows 5 and 15.'],
        pins: c => [c.key('breadboard', 'a5'), c.key('breadboard', 'a15')],
        actions: [{label: 'Place the LDR', insert: {type: 'ldr', row: 5, col: 0}}],
        waiting: 'Waiting for the LDR in rows 5 and 15…',
        check: c => c.leadsIn('ldr', 5, 15),
      },
      {
        title: 'Place the 10 kΩ resistor',
        why: 'The resistor and the LDR share row 15. Together they make a voltage divider: the voltage in row 15 rises and falls with light.',
        do: ['Press the button to place it in rows 15 and 25 (column c).'],
        callouts: [{at: 'breadboard.row15', label: 'Row 15: the middle point'}],
        pins: c => [c.key('breadboard', 'c15'), c.key('breadboard', 'c25')],
        actions: [{label: 'Place the resistor', insert: {type: 'resistor', row: 15, col: 2}}],
        waiting: 'Waiting for the resistor in rows 15 and 25…',
        check: c => c.leadsIn('resistor', 15, 25) && Math.abs((c.first('resistor')?.resistance ?? 10000) - 10000) < 1,
      },
      {
        title: 'Wire 1: 5V → row 5',
        why: 'This feeds 5 V into the top of the LDR.',
        do: ['Click the glowing 5V pin on the Uno.', 'Then click the glowing hole e5.'],
        wireColor: '#c54f3d',
        pins: c => [c.key('uno', '5V'), c.key('breadboard', 'e5')],
        actions: [{label: 'Connect it for me', wire: ['uno:5V', 'breadboard:e5']}],
        waiting: 'Waiting for 5V → row 5…',
        check: c => c.connected(c.key('uno', '5V'), c.key('breadboard', 'a5')),
      },
      {
        title: 'Wire 2: row 15 → A0',
        why: 'A0 measures the voltage at the middle of the divider.',
        do: ['Click the glowing hole d15.', 'Then click the glowing A0 pin.'],
        wireColor: '#d39623',
        pins: c => [c.key('breadboard', 'd15'), c.key('uno', 'A0')],
        actions: [{label: 'Connect it for me', wire: ['breadboard:d15', 'uno:A0']}],
        waiting: 'Waiting for row 15 → A0…',
        check: c => c.connected(c.key('uno', 'A0'), c.key('breadboard', 'a15')),
      },
      {
        title: 'Wire 3: row 25 → GND',
        why: 'Ground completes the path: 5 V → LDR → resistor → GND.',
        do: ['Click the glowing hole e25.', 'Then click the glowing GND pin.'],
        wireColor: '#263c49',
        pins: c => [c.key('breadboard', 'e25'), c.key('uno', 'GND')],
        actions: [{label: 'Connect it for me', wire: ['breadboard:e25', 'uno:GND']}],
        waiting: 'Waiting for row 25 → GND…',
        check: c => GND.some(g => c.connected(c.key('uno', g), c.key('breadboard', 'a25'))) && !c.warnings.length,
      },
      {
        title: 'Read the sketch',
        why: 'analogRead(A0) turns 0–5 V into a number from 0 to 1023.',
        do: ['Serial.begin(9600) opens a link to the Serial Monitor.', 'Serial.println(light) prints each reading.'],
        code: LDR_CODE,
        check: () => true,
      },
      {
        title: 'Run it and change the light',
        why: 'More light → lower LDR resistance → higher voltage on A0 → bigger number.',
        do: ['Press ▶ Run.', 'Move the light slider and watch the Serial Monitor.'],
        actions: [{label: '▶ Run', run: true}],
        control: {type: 'ldr', key: 'light', label: 'Light', min: 0, max: 100, unit: '%'},
        callouts: [{at: 'ldr.face', label: 'Light sensor'}],
        waiting: 'Waiting for readings that change by at least 300…',
        check: c => c.serialRange() >= 300,
      },
      {
        title: 'Challenge: a night light',
        why: 'Use the reading to make a decision.',
        do: ['Add pinMode(LED_BUILTIN, OUTPUT) to setup().', 'In loop(): if (light < 300) turn the LED on, else turn it off.', 'Run, then move the slider dark and bright.'],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}],
        control: {type: 'ldr', key: 'light', label: 'Light', min: 0, max: 100, unit: '%'},
        callouts: [{at: 'uno.ledL', label: 'Night light'}],
        solution: LDR_SOLUTION,
        waiting: 'Waiting for the LED to turn on in the dark and off in the light…',
        check: c => /\bif\s*\(/.test(uncommented(c.runCode)) && /analogRead/.test(c.runCode) && c.events.ledOnSeen && c.events.ledOffAfterOn,
      },
    ],
    done: 'You built a voltage divider and read a real sensor. Knobs, temperature and pressure sensors all work the same way.',
  },

  ultrasonic: {
    title: 'Ultrasonic distance',
    goal: 'Measure distance by timing a sound echo.',
    start: () => ({...unoOnly(), code: ''}),
    serial: true,
    placement: {ultrasonic: {x: 3, z: 0}},
    steps: [
      {
        title: 'Add the HC-SR04',
        why: 'No breadboard this time — wires go straight to the sensor’s pins.',
        actions: [{label: '+ Add the HC-SR04 sensor', add: 'ultrasonic'}],
        waiting: 'Waiting for the sensor…',
        check: c => c.has('ultrasonic'),
      },
      {
        title: 'Meet the sensor',
        why: 'One can sends a short burst of ultrasound (40 kHz — too high to hear). The other listens for the echo.',
        do: ['VCC: 5 V power · Trig: start a ping', 'Echo: HIGH for as long as the sound took · GND'],
        callouts: [{at: 'ultrasonic.transmitter', label: 'T: transmitter'}, {at: 'ultrasonic.receiver', label: 'R: receiver'}, {at: 'ultrasonic.pins', label: 'VCC · Trig · Echo · GND'}],
        pins: c => pinsOf(c, 'ultrasonic', ['VCC', 'TRIG', 'ECHO', 'GND']),
        check: () => true,
      },
      {
        title: 'Wire 1: VCC → 5V', why: 'Power for the sensor.',
        do: ['Click the glowing VCC pin, then the glowing 5V pin.'], wireColor: '#c54f3d',
        pins: c => [c.key('ultrasonic', 'VCC'), c.key('uno', '5V')],
        actions: [{label: 'Connect it for me', wire: ['ultrasonic:VCC', 'uno:5V']}],
        waiting: 'Waiting for VCC → 5V…',
        check: c => c.connected(c.key('ultrasonic', 'VCC'), c.key('uno', '5V')),
      },
      {
        title: 'Wire 2: GND → GND', why: 'The shared 0 V return path.',
        do: ['Click the glowing sensor GND, then the glowing Uno GND.'], wireColor: '#263c49',
        pins: c => [c.key('ultrasonic', 'GND'), c.key('uno', 'GND')],
        actions: [{label: 'Connect it for me', wire: ['ultrasonic:GND', 'uno:GND']}],
        waiting: 'Waiting for GND → GND…',
        check: c => GND.some(g => c.connected(c.key('ultrasonic', 'GND'), c.key('uno', g))),
      },
      {
        title: 'Wire 3: Trig → pin 9', why: 'The Uno sends the “ping” command on this pin.',
        do: ['Click the glowing Trig pin, then the glowing pin 9.'], wireColor: '#35805b',
        pins: c => [c.key('ultrasonic', 'TRIG'), c.key('uno', 'D9')],
        actions: [{label: 'Connect it for me', wire: ['ultrasonic:TRIG', 'uno:D9']}],
        waiting: 'Waiting for Trig → D9…',
        check: c => c.connected(c.key('ultrasonic', 'TRIG'), c.key('uno', 'D9')),
      },
      {
        title: 'Wire 4: Echo → pin 10', why: 'The Uno times the echo on this pin.',
        do: ['Click the glowing Echo pin, then the glowing pin 10.'], wireColor: '#d39623',
        pins: c => [c.key('ultrasonic', 'ECHO'), c.key('uno', 'D10')],
        actions: [{label: 'Connect it for me', wire: ['ultrasonic:ECHO', 'uno:D10']}],
        waiting: 'Waiting for Echo → D10…',
        check: c => c.connected(c.key('ultrasonic', 'ECHO'), c.key('uno', 'D10')) && !c.warnings.length,
      },
      {
        title: 'Read the sketch',
        why: 'Sound travels about 1 cm every 29 µs. It goes there and back, so distance in cm = time ÷ 58.',
        do: ['A 10 µs pulse on Trig sends one ping.', 'pulseIn(echoPin, HIGH) measures the echo time in µs.'],
        code: ULTRASONIC_CODE,
        check: () => true,
      },
      {
        title: 'Run it and move the target',
        why: 'The reading follows the distance to the object in front of the sensor.',
        do: ['Press ▶ Run.', 'Move the distance slider and watch the Serial Monitor.'],
        actions: [{label: '▶ Run', run: true}],
        control: {type: 'ultrasonic', key: 'distance', label: 'Distance', min: 2, max: 400, unit: ' cm'},
        waiting: 'Waiting for distances that change by at least 50 cm…',
        check: c => c.serialRange() >= 50,
      },
      {
        title: 'Find a fault: no power',
        why: 'Good debugging habit: check power first.',
        do: ['Unplug the VCC wire.', 'Press ▶ Run. The reading drops to 0.00 cm — the sensor is silent.'],
        pins: c => [c.key('ultrasonic', 'VCC')],
        actions: [{label: 'Unplug the VCC wire', unplug: ['ultrasonic:VCC', 'uno:5V']}, {label: '▶ Run', run: true}],
        waiting: 'Waiting for 0.00 cm with VCC unplugged…',
        check: c => !c.connected(c.key('ultrasonic', 'VCC'), c.key('uno', '5V')) && c.events.serial.some(l => /^0\.00 cm/.test(l)),
      },
      {
        title: 'Fix it: reconnect VCC',
        why: 'Power back on, real readings return.',
        do: ['Click the glowing VCC pin, then the glowing 5V pin.', 'Press ▶ Run.'],
        wireColor: '#c54f3d',
        pins: c => [c.key('ultrasonic', 'VCC'), c.key('uno', '5V')],
        actions: [{label: 'Connect it for me', wire: ['ultrasonic:VCC', 'uno:5V']}, {label: '▶ Run', run: true}],
        waiting: 'Waiting for VCC → 5V and a real reading…',
        check: c => c.connected(c.key('ultrasonic', 'VCC'), c.key('uno', '5V')) && c.events.serial.some(l => parseFloat(l) > 1),
      },
      {
        title: 'Challenge: too-close warning',
        why: 'Turn the L LED on when something is closer than 20 cm.',
        do: ['Add pinMode(LED_BUILTIN, OUTPUT) to setup().', 'Store duration / 58.0 in a float, then turn the LED on if it is below 20.', 'Run, then move the target near and far.'],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}],
        control: {type: 'ultrasonic', key: 'distance', label: 'Distance', min: 2, max: 400, unit: ' cm'},
        callouts: [{at: 'uno.ledL', label: 'Warning LED'}],
        solution: ULTRASONIC_SOLUTION,
        waiting: 'Waiting for the LED to turn on when close and off when far…',
        check: c => /\b20\b/.test(uncommented(c.runCode)) && c.events.ledOnSeen && c.events.ledOffAfterOn,
      },
    ],
    done: 'You measured distance by timing an echo — like parking sensors, robots and bats. Free build is open.',
  },
  // ======================= Unit 1: outputs & inputs =======================
  led: {
    title: 'Your own LED',
    goal: 'Build your first real circuit: an LED and a resistor on a breadboard.',
    start: () => bench([]),
    serial: false,
    steps: [
      {title: 'Add a breadboard', why: 'Every circuit from now on lives on the breadboard.', actions: [{label: '+ Add a breadboard', add: 'breadboard'}], waiting: 'Waiting for a breadboard…', check: c => c.has('breadboard')},
      {
        title: 'Place the LED',
        why: 'LED means light-emitting diode. A diode only lets current flow one way, so an LED has a + leg and a − leg.',
        do: ['Press the button to push it into rows 10 and 11.'],
        pins: c => [c.key('breadboard', 'c10'), c.key('breadboard', 'c11')],
        actions: [{label: 'Place the LED', insert: {type: 'led', row: 10, col: 2}}],
        waiting: 'Waiting for the LED in rows 10 and 11…',
        check: c => c.connected(c.key('led', 'A'), c.key('breadboard', 'a10')) && c.connected(c.key('led', 'K'), c.key('breadboard', 'a11')),
      },
      {
        focus: ['led'], title: 'Which leg is which',
        why: 'Put it in backwards and it stays dark (no harm done).',
        do: ['The longer leg is + (the anode). Here it has a small bend.', 'The − leg (cathode) is on the side with the flat edge.'],
        callouts: [{at: 'led.anode', label: 'Long leg: + anode', note: 'row 10'}, {at: 'led.flat', label: 'Flat edge: − cathode', note: 'row 11'}],
        check: () => true,
      },
      {
        title: 'Why a resistor?',
        why: 'An LED on its own would let far too much current through and burn out — and could damage the Arduino pin.',
        do: ['The LED uses about 1.9 V. The resistor takes the rest: 5 V − 1.9 V = 3.1 V.', 'Ohm’s law: current = 3.1 V ÷ 220 Ω ≈ 14 mA. Safe and bright.'],
        check: () => true,
      },
      {
        title: 'Place the 220 Ω resistor',
        why: 'Red-red-brown bands mean 220 Ω. It joins the LED’s − leg in row 11.',
        do: ['Press the button to place it from row 11 to row 21 (column e).'],
        pins: c => [c.key('breadboard', 'e11'), c.key('breadboard', 'e21')],
        actions: [{label: 'Place the resistor', insert: {type: 'resistor', row: 11, col: 4, props: {resistance: 220}}}],
        waiting: 'Waiting for a 220 Ω resistor in rows 11 and 21…',
        check: c => c.leadsIn('resistor', 11, 21) && c.first('resistor')?.resistance === 220,
      },
      {
        title: 'Wire 1: pin 13 → row 10', why: 'Pin 13 will switch the LED’s + leg on and off.', do: ['Click the glowing pin 13, then the glowing hole a10.'], wireColor: '#c54f3d',
        pins: c => [c.key('uno', 'D13'), c.key('breadboard', 'a10')], actions: [{label: 'Connect it for me', wire: ['uno:D13', 'breadboard:a10']}],
        waiting: 'Waiting for pin 13 → row 10…', check: c => c.connected(c.key('uno', 'D13'), c.key('breadboard', 'a10')),
      },
      {
        title: 'Wire 2: row 21 → GND', why: 'The current returns to the Arduino through GND.', do: ['Click the glowing hole a21, then the glowing GND pin.'], wireColor: '#263c49',
        pins: c => [c.key('breadboard', 'a21'), c.key('uno', 'GND')], actions: [{label: 'Connect it for me', wire: ['breadboard:a21', 'uno:GND']}],
        waiting: 'Waiting for row 21 → GND…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('breadboard', 'a21'))) && !c.warnings.length,
      },
      {title: 'Read the sketch', why: 'Same idea as Blink — but now the pin drives your own LED.', do: ['const int ledPin = 13; gives the pin a name, so it’s easy to change later.'], code: LED_CODE, check: () => true},
      {
        title: 'Run it', why: 'Your LED and the board’s L LED blink together — both are on pin 13.', do: ['Press ▶ Run.'],
        callouts: [{at: 'led.lens', label: 'Your LED'}], actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for your LED to blink…', check: c => c.stat('led').on && c.stat('led').offAfterOn,
      },
      {
        title: 'Try other resistors',
        why: 'Bigger resistor → less current → dimmer LED. Too small lets far too much through.',
        do: ['Press ▶ Run.', 'Try 10 Ω, 1 kΩ and 10 kΩ. Watch the current and the brightness.', 'Put 220 Ω back when you’re done.'],
        controls: [
          {kind: 'select', type: 'resistor', key: 'resistance', label: 'Resistor', options: [[10, '10 Ω (too small!)'], [220, '220 Ω'], [1000, '1 kΩ'], [10000, '10 kΩ']]},
          {kind: 'readout', label: 'LED current', value: c => { const i = c.live('led').current; return i === undefined ? 'Run to measure' : `${(i * 1000).toFixed(1)} mA`; }},
        ],
        actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for three different resistors, then 220 Ω again…',
        check: c => c.events.resistances.size >= 3 && c.first('resistor')?.resistance === 220,
      },
      {
        title: 'Challenge: move to pin 8',
        why: 'Any digital pin can drive an LED. Move yours to pin 8.',
        do: ['Unplug the pin 13 wire.', 'Wire pin 8 → row 10.', 'Change ledPin to 8 and Run. Only your LED should blink now.'],
        wireColor: '#c54f3d', pins: c => [c.key('uno', 'D8'), c.key('breadboard', 'a10')],
        actions: [{label: 'Unplug the pin 13 wire', unplug: ['uno:D13', 'breadboard:a10']}, {label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}],
        solution: LED_CODE.replace('ledPin = 13', 'ledPin = 8'),
        waiting: 'Waiting for your LED blinking from pin 8…',
        check: c => c.connected(c.key('uno', 'D8'), c.key('breadboard', 'a10')) && !c.connected(c.key('uno', 'D13'), c.key('breadboard', 'a10')) && /\b8\b/.test(uncommented(c.runCode)) && c.stat('led').on && c.stat('led').offAfterOn,
      },
    ],
    done: 'You built a real circuit and used Ohm’s law to keep the LED safe. Every LED you ever wire needs that resistor.',
  },

  button: {
    title: 'Push button',
    goal: 'Read a push button and use it to control your LED.',
    start: () => bench(LED_ON('D13')),
    serial: false,
    steps: [
      {title: 'Your LED circuit', why: 'This is your circuit from Lesson 2: pin 13 → LED → 220 Ω → GND. Now you’ll control it by hand.', callouts: [{at: 'led.lens', label: 'LED'}, {at: 'resistor.body', label: '220 Ω'}], check: () => true},
      {
        title: 'Place the push button',
        why: 'A push button connects its two sides only while you hold it down.',
        do: ['Press the button to place it across the middle channel, in rows 3 and 5.'],
        pins: c => ['e3', 'f3', 'e5', 'f5'].map(h => c.key('breadboard', h)),
        actions: [{label: 'Place the button', insert: {type: 'button', row: 3}}],
        waiting: 'Waiting for the button in rows 3 and 5…',
        check: c => c.connected(c.key('button', '1'), c.key('breadboard', 'a3')) && c.connected(c.key('button', '3'), c.key('breadboard', 'a5')),
      },
      {
        focus: ['button'], title: 'How the button connects',
        why: 'Legs on the same side are always joined. Pressing joins row 3 to row 5.',
        callouts: [{at: 'button.cap', label: 'Press here'}, {at: 'button.legs', label: 'Legs straddle the channel'}],
        pins: c => [c.key('breadboard', 'a3'), c.key('breadboard', 'a5')],
        check: () => true,
      },
      {
        title: 'Wire 1: pin 2 → row 3', why: 'Pin 2 will read the button.', do: ['Click the glowing pin 2, then the glowing hole a3.'], wireColor: '#35805b',
        pins: c => [c.key('uno', 'D2'), c.key('breadboard', 'a3')], actions: [{label: 'Connect it for me', wire: ['uno:D2', 'breadboard:a3']}],
        waiting: 'Waiting for pin 2 → row 3…', check: c => c.connected(c.key('uno', 'D2'), c.key('breadboard', 'a3')),
      },
      {
        title: 'Wire 2: row 5 → GND', why: 'Pressing will connect pin 2 to GND.', do: ['Click the glowing hole a5, then the glowing GND pin.'], wireColor: '#263c49',
        pins: c => [c.key('breadboard', 'a5'), c.key('uno', 'GND2')], actions: [{label: 'Connect it for me', wire: ['breadboard:a5', 'uno:GND2']}],
        waiting: 'Waiting for row 5 → GND…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('breadboard', 'a5'))) && !c.warnings.length,
      },
      {
        title: 'Read the sketch', why: 'INPUT_PULLUP connects the pin to 5 V through a built-in resistor, so it reads HIGH when released. Pressing pulls it to GND: LOW.',
        do: ['digitalRead(buttonPin) gives HIGH or LOW.', 'if … else chooses what the LED does.'], code: BUTTON_CODE, check: () => true,
      },
      {
        title: 'Run it and press the button', why: 'The LED is on only while you hold the button.', do: ['Press ▶ Run.', 'Hold the button — here or on the 3D button — then let go.'],
        controls: [{kind: 'press', type: 'button', label: 'Hold to press'}], actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for the LED to follow the button…', check: c => c.events.presses >= 1 && c.stat('led').on && c.stat('led').offAfterOn,
      },
      {
        title: 'Challenge: press to toggle',
        why: 'Make each press switch the LED on or off — and keep it that way.',
        do: ['Remember the last button state. When it changes to LOW, flip the LED.', 'Real buttons “bounce”: one press flickers a few times. Wait 50 ms after every change.', 'Run, then press three times.'],
        controls: [{kind: 'press', type: 'button', label: 'Hold to press'}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: BUTTON_SOLUTION,
        hint: 'If one press sometimes counts twice, that’s bounce — add delay(50) whenever the state changes.',
        waiting: 'Waiting for three presses that toggle the LED…',
        check: c => { const s = c.events.pressStates; let flips = 0; for (let i = 1; i < s.length; i++) if (s[i] !== s[i - 1]) flips++; return s.length >= 3 && flips >= 2; },
      },
    ],
    done: 'You read an input, used a pull-up and dealt with contact bounce — the same tricks every keyboard and remote uses.',
  },

  fade: {
    title: 'Fade (PWM)',
    goal: 'Make your LED fade smoothly with analogWrite.',
    start: () => bench(LED_ON('D13')),
    serial: false,
    steps: [
      {
        title: 'What is PWM?', why: 'A digital pin can only be ON or OFF. PWM switches it on and off about 500 times a second — the longer it’s on, the brighter the LED looks.',
        do: ['Pins marked ~ can do this: 3, 5, 6, 9, 10 and 11.', 'analogWrite(pin, 0–255) sets how much of the time the pin is on.'],
        pins: c => ['D3', 'D5', 'D6', 'D9', 'D10', 'D11'].map(p => c.key('uno', p)), check: () => true,
      },
      {
        title: 'Move the LED to pin 9', why: 'Pin 13 has no ~, so it can’t fade.', do: ['Unplug the pin 13 wire and wire pin 9 → row 10 — or press the button.'], wireColor: '#c54f3d',
        pins: c => [c.key('uno', 'D9'), c.key('breadboard', 'a10')],
        actions: [{label: 'Move it for me', steps: [{unplug: ['uno:D13', 'breadboard:a10']}, {wire: ['uno:D9', 'breadboard:a10']}]}],
        waiting: 'Waiting for pin 9 → row 10 (and no pin 13 wire)…',
        check: c => c.connected(c.key('uno', 'D9'), c.key('breadboard', 'a10')) && !c.connected(c.key('uno', 'D13'), c.key('breadboard', 'a10')),
      },
      {title: 'Read the sketch', why: 'Two for loops count the brightness up from 0 to 255, then back down.', do: ['b += 5 adds 5 each time round the loop.'], code: FADE_CODE, check: () => true},
      {
        title: 'Run it', why: 'Watch the LED breathe in and out.', do: ['Press ▶ Run.'], callouts: [{at: 'led.lens', label: 'Fading LED'}],
        controls: [{kind: 'readout', label: 'Duty (time on)', value: c => { const d = c.live('led').duty; return d === undefined ? 'Run to measure' : `${Math.round(d * 100)} %`; }}],
        actions: [{label: '▶ Run', run: true}], waiting: 'Waiting for several brightness levels…',
        check: c => [...c.stat('led').duties].filter(d => d > 0.1 && d < 0.9).length >= 4,
      },
      {
        title: 'Challenge: a quarter brightness', why: 'Hold the LED steady at 25 % — about 64 out of 255.',
        do: ['Call analogWrite(ledPin, 64) once in setup().', 'Leave loop() empty, then Run.'],
        controls: [{kind: 'readout', label: 'Duty (time on)', value: c => { const d = c.live('led').duty; return d === undefined ? 'Run to measure' : `${Math.round(d * 100)} %`; }}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: FADE_SOLUTION,
        waiting: 'Waiting for a steady 25 %…',
        check: c => { const d = c.sampled('led', s => s.duty !== undefined).slice(-10); return d.length >= 10 && d.every(s => s.duty > 0.2 && s.duty < 0.3); },
      },
    ],
    done: 'You faked an analog output with fast switching. Motors, servos and dimmers all use PWM.',
  },

  knob: {
    title: 'Knob control',
    goal: 'Use a potentiometer to set the LED’s brightness.',
    start: () => bench(LED_ON('D9')),
    serial: true,
    steps: [
      {
        title: 'Place the potentiometer', why: 'A potentiometer is a resistor with a sliding middle contact, the wiper. Turning the knob moves the wiper.',
        do: ['Press the button to place it in rows 20, 22 and 24 (column h).'],
        pins: c => ['h20', 'h22', 'h24'].map(h => c.key('breadboard', h)),
        actions: [{label: 'Place the potentiometer', insert: {type: 'potentiometer', row: 20, col: 7}}],
        waiting: 'Waiting for the potentiometer…',
        check: c => c.connected(c.key('potentiometer', '1'), c.key('breadboard', 'j20')) && c.connected(c.key('potentiometer', 'W'), c.key('breadboard', 'j22')) && c.connected(c.key('potentiometer', '2'), c.key('breadboard', 'j24')),
      },
      {
        focus: ['potentiometer'], title: 'How it divides voltage', why: 'Put GND on one end and 5 V on the other. The wiper then gives any voltage from 0 to 5 V, depending on the knob.',
        callouts: [{at: 'potentiometer.end1', label: 'End → GND'}, {at: 'potentiometer.wiper', label: 'Wiper → A0'}, {at: 'potentiometer.end2', label: 'End → 5 V'}, {at: 'potentiometer.knob', label: 'Knob'}],
        check: () => true,
      },
      {
        title: 'Wire 1: 5V → row 24', why: 'Power on one end.', do: ['Click the glowing 5V pin, then the glowing hole j24.'], wireColor: '#c54f3d',
        pins: c => [c.key('uno', '5V'), c.key('breadboard', 'j24')], actions: [{label: 'Connect it for me', wire: ['uno:5V', 'breadboard:j24']}],
        waiting: 'Waiting for 5V → row 24…', check: c => c.connected(c.key('uno', '5V'), c.key('breadboard', 'j24')),
      },
      {
        title: 'Wire 2: row 20 → GND', why: 'Ground on the other end.', do: ['Click the glowing hole j20, then the glowing GND pin.'], wireColor: '#263c49',
        pins: c => [c.key('breadboard', 'j20'), c.key('uno', 'GND2')], actions: [{label: 'Connect it for me', wire: ['breadboard:j20', 'uno:GND2']}],
        waiting: 'Waiting for row 20 → GND…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('breadboard', 'j20'))),
      },
      {
        title: 'Wire 3: wiper → A0', why: 'A0 measures the wiper voltage.', do: ['Click the glowing hole j22, then the glowing A0 pin.'], wireColor: '#d39623',
        pins: c => [c.key('breadboard', 'j22'), c.key('uno', 'A0')], actions: [{label: 'Connect it for me', wire: ['breadboard:j22', 'uno:A0']}],
        waiting: 'Waiting for row 22 → A0…', check: c => c.connected(c.key('uno', 'A0'), c.key('breadboard', 'j22')) && !c.warnings.length,
      },
      {title: 'Read the sketch', why: 'analogRead gives 0–1023. map() rescales it to the 0–255 that analogWrite wants.', do: ['map(value, fromLow, fromHigh, toLow, toHigh)'], code: KNOB_CODE, check: () => true},
      {
        title: 'Run it and turn the knob', why: 'Input controls output: this is the heart of most Arduino projects.', do: ['Press ▶ Run.', 'Turn the knob all the way both ways.'],
        controls: [{type: 'potentiometer', key: 'position', label: 'Knob', min: 0, max: 100, unit: '%'}], actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for the LED to go from dim to bright…',
        check: c => { const d = c.sampled('led', s => s.duty !== undefined).map(s => s.duty); return d.length > 1 && Math.max(...d) - Math.min(...d) >= 0.6; },
      },
      {
        title: 'Challenge: a backwards knob', why: 'Make the LED get dimmer as you turn the knob up.',
        do: ['Swap the last two numbers in map(): 255, 0.', 'Run, then turn the knob all the way both ways.'],
        controls: [{type: 'potentiometer', key: 'position', label: 'Knob', min: 0, max: 100, unit: '%'}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: KNOB_CODE.replace('map(knob, 0, 1023, 0, 255)', 'map(knob, 0, 1023, 255, 0)'),
        waiting: 'Waiting for: knob low → bright, knob high → dark…',
        check: c => { const pot = c.first('potentiometer')?.id, led = c.first('led')?.id, s = c.events.samples; if (!pot || !led) return false;
          return s.some(x => (x.props[pot]?.position ?? 50) < 15 && (x.parts[led]?.duty ?? 0) > 0.8) && s.some(x => (x.props[pot]?.position ?? 50) > 85 && (x.parts[led]?.duty ?? 1) < 0.2); },
      },
    ],
    done: 'You read an analog input and turned it into an output. A temperature sensor or a light sensor works exactly like that knob.',
  },

  // ======================= Unit 2: sensors =======================
  temperature: {
    title: 'Temperature sensor',
    goal: 'Measure temperature with a TMP36 and print it in °C.',
    start: () => bench([{add: 'breadboard'}]),
    serial: true,
    steps: [
      {
        title: 'Place the TMP36', why: 'The TMP36 turns temperature into a voltage: 0.5 V at 0 °C, plus 0.01 V for every degree.',
        do: ['Press the button to place it in rows 5, 6 and 7.'], pins: c => ['c5', 'c6', 'c7'].map(h => c.key('breadboard', h)),
        actions: [{label: 'Place the TMP36', insert: {type: 'tmp36', row: 5, col: 2}}], waiting: 'Waiting for the TMP36…',
        check: c => c.connected(c.key('tmp36', 'VS'), c.key('breadboard', 'a5')) && c.connected(c.key('tmp36', 'GND'), c.key('breadboard', 'a7')),
      },
      {
        focus: ['tmp36'], title: 'Which leg is which', why: 'With the flat face towards you: power on the left, the signal in the middle, ground on the right. Backwards, it gets hot!',
        callouts: [{at: 'tmp36.vs', label: '+Vs → 5 V', note: 'row 5'}, {at: 'tmp36.vout', label: 'Vout → A0', note: 'row 6'}, {at: 'tmp36.gnd', label: 'GND', note: 'row 7'}], check: () => true,
      },
      {title: 'Wire 1: 5V → row 5', why: 'Power for the sensor.', do: ['Click the glowing 5V pin, then hole a5.'], wireColor: '#c54f3d', pins: c => [c.key('uno', '5V'), c.key('breadboard', 'a5')], actions: [{label: 'Connect it for me', wire: ['uno:5V', 'breadboard:a5']}], waiting: 'Waiting for 5V → row 5…', check: c => c.connected(c.key('uno', '5V'), c.key('breadboard', 'a5'))},
      {title: 'Wire 2: row 6 → A0', why: 'A0 reads the temperature voltage.', do: ['Click hole a6, then the glowing A0 pin.'], wireColor: '#d39623', pins: c => [c.key('breadboard', 'a6'), c.key('uno', 'A0')], actions: [{label: 'Connect it for me', wire: ['breadboard:a6', 'uno:A0']}], waiting: 'Waiting for row 6 → A0…', check: c => c.connected(c.key('uno', 'A0'), c.key('breadboard', 'a6'))},
      {title: 'Wire 3: row 7 → GND', why: 'Ground completes it.', do: ['Click hole a7, then the glowing GND pin.'], wireColor: '#263c49', pins: c => [c.key('breadboard', 'a7'), c.key('uno', 'GND')], actions: [{label: 'Connect it for me', wire: ['breadboard:a7', 'uno:GND']}], waiting: 'Waiting for row 7 → GND…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('breadboard', 'a7'))) && !c.warnings.length},
      {title: 'Read the sketch', why: 'Two steps: turn the 0–1023 reading back into volts, then volts into °C.', do: ['volts = reading × 5.0 ÷ 1023', '°C = (volts − 0.5) × 100'], code: TEMP_CODE, check: () => true},
      {
        title: 'Run it and change the temperature', why: 'Warm the sensor and watch the readings rise.', do: ['Press ▶ Run.', 'Move the temperature slider and watch the Serial Monitor.'],
        controls: [{type: 'tmp36', key: 'temperature', label: 'Temperature', min: -10, max: 50, unit: ' °C'}], actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for readings that change by at least 15 °C…', check: c => c.serialRange() >= 15,
      },
      {
        title: 'Challenge: overheat alarm', why: 'Turn the L LED on above 30 °C.',
        do: ['Add pinMode(LED_BUILTIN, OUTPUT) to setup().', 'if (celsius > 30) turn it on, else off.', 'Run, then move the temperature above and below 30 °C.'],
        controls: [{type: 'tmp36', key: 'temperature', label: 'Temperature', min: -10, max: 50, unit: ' °C'}],
        callouts: [{at: 'uno.ledL', label: 'Alarm LED'}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: TEMP_SOLUTION,
        waiting: 'Waiting for the LED to turn on when hot and off when cool…',
        check: c => /\b30\b/.test(uncommented(c.runCode)) && c.events.ledOnSeen && c.events.ledOffAfterOn,
      },
    ],
    done: 'You turned a voltage into a real-world measurement. Thermostats, weather stations and 3D printers do exactly this.',
  },

  // ======================= Unit 3: making things move =======================
  servo: {
    title: 'Servo motor',
    goal: 'Turn a servo to exact angles by sending it pulses.',
    start: () => bench([]),
    serial: false,
    steps: [
      {title: 'Add the servo', why: 'A servo turns to an angle and holds it there.', actions: [{label: '+ Add the servo', add: 'servo'}], waiting: 'Waiting for the servo…', check: c => c.has('servo')},
      {
        title: 'Meet the servo', why: 'Inside are a small motor, gears and a sensor that tells a little circuit where the horn is.',
        callouts: [{at: 'servo.horn', label: 'Horn: turns 0–180°'}, {at: 'servo.wires', label: 'Brown GND · Red 5 V · Orange signal'}, {at: 'servo.body', label: 'Motor + gears inside'}], check: () => true,
      },
      {title: 'Wire 1: brown → GND', why: 'Ground.', do: ['Click the glowing GND hole on the servo plug, then a GND pin.'], wireColor: '#263c49', pins: c => [c.key('servo', 'GND'), c.key('uno', 'GND')], actions: [{label: 'Connect it for me', wire: ['servo:GND', 'uno:GND']}], waiting: 'Waiting for servo GND → GND…', check: c => GND.some(g => c.connected(c.key('servo', 'GND'), c.key('uno', g)))},
      {title: 'Wire 2: red → 5V', why: 'Power.', do: ['Click the glowing middle hole, then 5V.'], wireColor: '#c54f3d', pins: c => [c.key('servo', 'VCC'), c.key('uno', '5V')], actions: [{label: 'Connect it for me', wire: ['servo:VCC', 'uno:5V']}], waiting: 'Waiting for servo + → 5V…', check: c => c.connected(c.key('servo', 'VCC'), c.key('uno', '5V'))},
      {title: 'Wire 3: orange → pin 9', why: 'The signal: which angle to go to.', do: ['Click the glowing signal hole, then pin 9.'], wireColor: '#e48a22', pins: c => [c.key('servo', 'SIG'), c.key('uno', 'D9')], actions: [{label: 'Connect it for me', wire: ['servo:SIG', 'uno:D9']}], waiting: 'Waiting for signal → pin 9…', check: c => c.connected(c.key('servo', 'SIG'), c.key('uno', 'D9')) && !c.warnings.length},
      {
        title: 'Read the sketch', why: 'Every 20 ms the servo reads the width of one pulse: about 0.5 ms means 0°, 2.4 ms means 180°.',
        do: ['servoWrite() sends one pulse of the right width.', 'Real projects use the Servo library to do this; here you see exactly what the servo receives.'], code: SERVO_CODE, check: () => true,
      },
      {
        title: 'Run it', why: 'The horn steps between 0°, 90° and 180°.', do: ['Press ▶ Run.'],
        controls: [{kind: 'readout', label: 'Angle', value: c => { const a = c.live('servo').angle; return a === undefined ? 'Run to measure' : `${Math.round(a)}°`; }}],
        actions: [{label: '▶ Run', run: true}], waiting: 'Waiting for the horn at 0°, 90° and 180°…',
        check: c => { const a = c.stat('servo').angles; return [0, 90, 180].every(t => a.some(x => Math.abs(x - t) < 8)); },
      },
      {
        title: 'Challenge: point to 45°', why: 'Make the horn go to 45° and stay there.', do: ['Call servoWrite(45) again and again in loop().', 'Run it.'],
        controls: [{kind: 'readout', label: 'Angle', value: c => { const a = c.live('servo').angle; return a === undefined ? 'Run to measure' : `${Math.round(a)}°`; }}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: SERVO_SOLUTION,
        waiting: 'Waiting for the horn to hold 45°…', check: c => { const a = c.stat('servo').angles.slice(-10); return a.length >= 10 && a.every(x => Math.abs(x - 45) < 3); },
      },
    ],
    done: 'You controlled position with pulse width. Robot arms, RC planes and camera gimbals use the same signal.',
  },

  motor: {
    title: 'DC motor + H-bridge',
    goal: 'Drive a DC motor both ways at any speed with an L293D chip.',
    start: () => bench([{add: 'breadboard'}]),
    serial: false,
    steps: [
      {title: 'Why not a pin?', why: 'A small motor needs 100–500 mA. A pin can give about 20 mA (40 mA at most), and a spinning motor sends voltage spikes back.', do: ['A driver chip does the heavy lifting.', 'The Arduino only tells it what to do.'], check: () => true},
      {
        title: 'Place the L293D', why: 'It sits across the middle channel like the button did.', do: ['Press the button to place it in rows 10–17. The notch points to row 10.'],
        actions: [{label: 'Place the L293D', insert: {type: 'l293d', row: 10}}], waiting: 'Waiting for the L293D…',
        check: c => c.connected(c.key('l293d', 'EN12'), c.key('breadboard', 'a10')) && c.connected(c.key('l293d', 'VCC1'), c.key('breadboard', 'j10')),
      },
      {
        focus: ['l293d'], title: 'Meet the L293D', why: 'Inside are two H-bridges: four switches each that can connect the motor to the battery either way round.',
        callouts: [{at: 'l293d.notch', label: 'Notch: pin 1 end'}, {at: 'l293d.inputs', label: 'IN1: from the Arduino'}, {at: 'l293d.outputs', label: 'OUT1: to the motor'}, {at: 'l293d.ground', label: 'GND'}, {at: 'l293d.motorPower', label: 'Pin 8: motor power'}, {at: 'l293d.logicPower', label: 'Pin 16: 5 V logic'}],
        check: () => true,
      },
      {title: 'Logic power: 5V → pin 16', why: 'The chip’s own brain runs on 5 V.', do: ['Click 5V, then the glowing hole j10.'], wireColor: '#c54f3d', pins: c => [c.key('uno', '5V'), c.key('breadboard', 'j10')], actions: [{label: 'Connect it for me', wire: ['uno:5V', 'breadboard:j10']}], waiting: 'Waiting for 5V → pin 16…', check: c => c.connected(c.key('uno', '5V'), c.key('l293d', 'VCC1'))},
      {title: 'Ground the chip', why: 'Pins 4, 5, 12 and 13 are all GND.', do: ['Click GND, then the glowing hole a13.'], wireColor: '#263c49', pins: c => [c.key('uno', 'GND'), c.key('breadboard', 'a13')], actions: [{label: 'Connect it for me', wire: ['uno:GND', 'breadboard:a13']}], waiting: 'Waiting for GND → pin 4…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('l293d', 'GND1')))},
      {title: 'Add the battery pack', why: 'The motor gets its own 6 V supply so it can’t starve the Arduino.', actions: [{label: '+ Add the battery pack', add: 'battery'}], waiting: 'Waiting for the battery pack…', check: c => c.has('battery')},
      {title: 'Battery + → pin 8', why: 'Pin 8 is the motor’s power input.', do: ['Click the red lead’s end, then hole a17.'], wireColor: '#c54f3d', pins: c => [c.key('battery', '+'), c.key('breadboard', 'a17')], actions: [{label: 'Connect it for me', wire: ['battery:+', 'breadboard:a17']}], waiting: 'Waiting for battery + → pin 8…', check: c => c.connected(c.key('battery', '+'), c.key('l293d', 'VCC2'))},
      {
        title: 'Battery − → GND (common ground)', why: 'Both supplies must share GND. Without it, the chip can’t tell the Arduino’s HIGH from LOW.', do: ['Click the black lead’s end, then hole a14 (another GND pin).'], wireColor: '#263c49',
        pins: c => [c.key('battery', '-'), c.key('breadboard', 'a14')], actions: [{label: 'Connect it for me', wire: ['battery:-', 'breadboard:a14']}],
        waiting: 'Waiting for battery − → GND…', check: c => GND.some(g => c.connected(c.key('battery', '-'), c.key('uno', g))),
      },
      {title: 'Add the motor', why: 'A hobby motor: it spins one way or the other depending on which terminal is +.', actions: [{label: '+ Add the motor', add: 'motor'}], waiting: 'Waiting for the motor…', check: c => c.has('motor')},
      {title: 'Motor ← OUT1 (pin 3)', why: 'One motor terminal.', do: ['Click hole a12, then a motor terminal.'], wireColor: '#2f6fb8', pins: c => [c.key('breadboard', 'a12'), c.key('motor', '1')], actions: [{label: 'Connect it for me', wire: ['breadboard:a12', 'motor:1']}], waiting: 'Waiting for OUT1 → motor…', check: c => c.connected(c.key('l293d', 'OUT1'), c.key('motor', '1')) || c.connected(c.key('l293d', 'OUT1'), c.key('motor', '2'))},
      {title: 'Motor ← OUT2 (pin 6)', why: 'The other terminal.', do: ['Click hole a15, then the other motor terminal.'], wireColor: '#2f6fb8', pins: c => [c.key('breadboard', 'a15'), c.key('motor', '2')], actions: [{label: 'Connect it for me', wire: ['breadboard:a15', 'motor:2']}], waiting: 'Waiting for OUT2 → motor…', check: c => [['1', '2'], ['2', '1']].some(([x, y]) => c.connected(c.key('l293d', 'OUT1'), c.key('motor', x)) && c.connected(c.key('l293d', 'OUT2'), c.key('motor', y)))},
      {title: 'Direction 1: pin 7 → IN1', why: 'IN1 and IN2 choose the direction.', do: ['Click pin 7, then hole a11.'], wireColor: '#35805b', pins: c => [c.key('uno', 'D7'), c.key('breadboard', 'a11')], actions: [{label: 'Connect it for me', wire: ['uno:D7', 'breadboard:a11']}], waiting: 'Waiting for pin 7 → IN1…', check: c => c.connected(c.key('uno', 'D7'), c.key('l293d', 'IN1'))},
      {title: 'Direction 2: pin 8 → IN2', why: 'HIGH/LOW one way, LOW/HIGH the other.', do: ['Click pin 8, then hole a16.'], wireColor: '#d39623', pins: c => [c.key('uno', 'D8'), c.key('breadboard', 'a16')], actions: [{label: 'Connect it for me', wire: ['uno:D8', 'breadboard:a16']}], waiting: 'Waiting for pin 8 → IN2…', check: c => c.connected(c.key('uno', 'D8'), c.key('l293d', 'IN2'))},
      {title: 'Speed: pin 9 → enable', why: 'PWM on the enable pin sets the speed.', do: ['Click pin 9 (~), then hole a10.'], wireColor: '#e48a22', pins: c => [c.key('uno', 'D9'), c.key('breadboard', 'a10')], actions: [{label: 'Connect it for me', wire: ['uno:D9', 'breadboard:a10']}], waiting: 'Waiting for pin 9 → enable…', check: c => c.connected(c.key('uno', 'D9'), c.key('l293d', 'EN12')) && !c.warnings.length},
      {title: 'Read the sketch', why: 'IN1/IN2 pick the direction; analogWrite on the enable pin picks the speed.', do: ['Forward at full speed, stop, reverse at half speed, stop.'], code: MOTOR_CODE, check: () => true},
      {
        title: 'Run it', why: 'Watch the propeller change direction and speed.', do: ['Press ▶ Run.'],
        controls: [{kind: 'readout', label: 'Motor speed', value: c => { const s = c.live('motor').speed; return s === undefined ? 'Run to measure' : `${s >= 0 ? 'forward' : 'reverse'} ${Math.round(Math.abs(s) * 100)} %`; }}],
        actions: [{label: '▶ Run', run: true}], waiting: 'Waiting for full speed forward and half speed in reverse…',
        check: c => c.stat('motor').maxSpeed > 0.8 && c.stat('motor').minSpeed < -0.35,
      },
      {
        title: 'Challenge: speed ramp', why: 'Speed the motor up smoothly from stopped to full.', do: ['Set the direction once.', 'Use a for loop to analogWrite the enable pin from 0 up to 255.'],
        controls: [{kind: 'readout', label: 'Motor speed', value: c => { const s = c.live('motor').speed; return s === undefined ? 'Run to measure' : `${s >= 0 ? 'forward' : 'reverse'} ${Math.round(Math.abs(s) * 100)} %`; }}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: MOTOR_SOLUTION,
        waiting: 'Waiting for at least four speeds on the way up…', check: c => [...c.stat('motor').speeds].filter(s => s > 0.1 && s < 0.9).length >= 4,
      },
    ],
    done: 'You drove a motor safely with an H-bridge, a separate supply and a common ground — exactly how robot cars are built.',
  },

  // ======================= Unit 4: sound & final project =======================
  buzzer: {
    title: 'Buzzer',
    goal: 'Play notes and a tune with tone().',
    start: () => bench([{add: 'breadboard'}]),
    serial: false,
    steps: [
      {
        focus: ['buzzer', 'breadboard'], title: 'Place the buzzer', why: 'A piezo buzzer clicks every time its voltage changes. Hundreds of clicks a second make a note.', do: ['Press the button to place it in rows 5 and 8.'],
        pins: c => [c.key('breadboard', 'c5'), c.key('breadboard', 'c8')], actions: [{label: 'Place the buzzer', insert: {type: 'buzzer', row: 5, col: 2}}],
        callouts: [{at: 'buzzer.plus', label: '+ leg'}], waiting: 'Waiting for the buzzer…',
        check: c => c.connected(c.key('buzzer', '+'), c.key('breadboard', 'a5')) && c.connected(c.key('buzzer', '-'), c.key('breadboard', 'a8')),
      },
      {title: 'Wire 1: pin 8 → +', why: 'Pin 8 will play the notes.', do: ['Click pin 8, then hole a5.'], wireColor: '#d39623', pins: c => [c.key('uno', 'D8'), c.key('breadboard', 'a5')], actions: [{label: 'Connect it for me', wire: ['uno:D8', 'breadboard:a5']}], waiting: 'Waiting for pin 8 → +…', check: c => c.connected(c.key('uno', 'D8'), c.key('buzzer', '+'))},
      {title: 'Wire 2: − → GND', why: 'Ground.', do: ['Click hole a8, then GND.'], wireColor: '#263c49', pins: c => [c.key('breadboard', 'a8'), c.key('uno', 'GND')], actions: [{label: 'Connect it for me', wire: ['breadboard:a8', 'uno:GND']}], waiting: 'Waiting for − → GND…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('buzzer', '-'))) && !c.warnings.length},
      {title: 'Read the sketch', why: 'tone(pin, frequency) switches the pin that many times per second. 440 Hz is the note A.', do: ['noTone(pin) stops the sound.'], code: BUZZER_CODE, check: () => true},
      {
        title: 'Run it', why: 'Turn your sound on to hear it.', do: ['Press ▶ Run.'],
        controls: [{kind: 'readout', label: 'Pitch', value: c => { const f = c.live('buzzer').frequency; return f === undefined ? 'Run to measure' : f ? `${f} Hz` : 'silent'; }}],
        actions: [{label: '▶ Run', run: true}], waiting: 'Waiting for 440 Hz…', check: c => [...c.stat('buzzer').freqs].some(f => Math.abs(f - 440) <= 15),
      },
      {
        title: 'Change the pitch', why: 'Double the frequency = one octave higher.', do: ['Change 440 to 880 and Run again.'],
        controls: [{kind: 'readout', label: 'Pitch', value: c => { const f = c.live('buzzer').frequency; return f === undefined ? 'Run to measure' : f ? `${f} Hz` : 'silent'; }}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: BUZZER_CODE.replace('440', '880'), waiting: 'Waiting for 880 Hz…', check: c => /880/.test(c.runCode) && [...c.stat('buzzer').freqs].some(f => Math.abs(f - 880) <= 25),
      },
      {
        title: 'Challenge: play a tune', why: 'Play at least four different notes.', do: ['Put the notes in an array: int notes[] = {262, 294, 330, 349, 392};', 'Use a for loop to play each one with a short delay.'],
        controls: [{kind: 'readout', label: 'Pitch', value: c => { const f = c.live('buzzer').frequency; return f === undefined ? 'Run to measure' : f ? `${f} Hz` : 'silent'; }}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: BUZZER_SOLUTION,
        waiting: 'Waiting for four different notes…',
        check: c => { const f = [...c.stat('buzzer').freqs].sort((a, b) => a - b), distinct = f.filter((x, i) => i === 0 || x - f[i - 1] > 10); return distinct.length >= 4; },
      },
    ],
    done: 'You made sound from timing alone. Alarms, music boxes and game consoles started exactly here.',
  },

  parking: {
    title: 'Parking sensor',
    goal: 'Final project: put it all together without step-by-step help.',
    start: () => bench([{add: 'breadboard'}, {insert: {type: 'led', row: 10, col: 2}}, {insert: {type: 'resistor', row: 11, col: 4, props: {resistance: 220}}}, {insert: {type: 'buzzer', row: 25, col: 2}}, {add: 'ultrasonic'}]),
    serial: true,
    steps: [
      {
        title: 'Your mission', why: 'Build a parking sensor: when something is closer than 20 cm, the LED lights and the buzzer sounds.',
        do: ['Everything is already on the bench.', 'This time you wire it from a checklist — use what you learned in Lessons 2, 8 and 11.'],
        callouts: [{at: 'ultrasonic.transmitter', label: 'Distance sensor'}, {at: 'led.lens', label: 'Warning LED'}, {at: 'buzzer.top', label: 'Buzzer'}], check: () => true,
      },
      {
        title: 'Wire it up', why: 'Each line turns green when that connection exists. The glowing pins show the next one.',
        checklist: [
          {label: 'Sensor VCC → 5V', pins: c => [c.key('ultrasonic', 'VCC'), c.key('uno', '5V')], check: c => c.connected(c.key('ultrasonic', 'VCC'), c.key('uno', '5V'))},
          {label: 'Sensor GND → GND', pins: c => [c.key('ultrasonic', 'GND'), c.key('uno', 'GND')], check: c => GND.some(g => c.connected(c.key('ultrasonic', 'GND'), c.key('uno', g)))},
          {label: 'Sensor Trig → pin 9', pins: c => [c.key('ultrasonic', 'TRIG'), c.key('uno', 'D9')], check: c => c.connected(c.key('ultrasonic', 'TRIG'), c.key('uno', 'D9'))},
          {label: 'Sensor Echo → pin 10', pins: c => [c.key('ultrasonic', 'ECHO'), c.key('uno', 'D10')], check: c => c.connected(c.key('ultrasonic', 'ECHO'), c.key('uno', 'D10'))},
          {label: 'LED: pin 13 → row 10', pins: c => [c.key('uno', 'D13'), c.key('breadboard', 'a10')], check: c => c.connected(c.key('uno', 'D13'), c.key('breadboard', 'a10'))},
          {label: 'Resistor: row 21 → GND', pins: c => [c.key('breadboard', 'a21'), c.key('uno', 'GND2')], check: c => GND.some(g => c.connected(c.key('uno', g), c.key('breadboard', 'a21')))},
          {label: 'Buzzer +: pin 8 → row 25', pins: c => [c.key('uno', 'D8'), c.key('breadboard', 'a25')], check: c => c.connected(c.key('uno', 'D8'), c.key('breadboard', 'a25'))},
          {label: 'Buzzer −: row 28 → GND', pins: c => [c.key('breadboard', 'a28'), c.key('uno', 'GND3')], check: c => GND.some(g => c.connected(c.key('uno', g), c.key('breadboard', 'a28')))},
        ],
        hint: 'Click a glowing pin, then its destination. Any GND pin works for the ground wires.',
        waiting: 'Finish every line of the checklist…',
        check: c => !c.warnings.length,
      },
      {
        title: 'Write the sketch', why: 'The sketch already measures the distance. Fill in the two TODOs to warn when something is closer than 20 cm.',
        do: ['Close: digitalWrite(ledPin, HIGH) and tone(buzzerPin, 1000).', 'Otherwise: LED LOW and noTone(buzzerPin).', 'Run, then move the target near and far.'],
        code: PARKING_CODE,
        controls: [{type: 'ultrasonic', key: 'distance', label: 'Distance', min: 2, max: 200, unit: ' cm'}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: PARKING_SOLUTION,
        waiting: 'Waiting for: close → LED + sound, far → quiet and dark…',
        check: c => { const u = c.first('ultrasonic')?.id, led = c.first('led')?.id, bz = c.first('buzzer')?.id, s = c.events.samples; if (!u || !led || !bz) return false;
          const at = x => ({d: x.props[u]?.distance ?? 100, on: (x.parts[led]?.brightness ?? 0) > 0.2, f: x.parts[bz]?.frequency ?? 0});
          return s.some(x => { const v = at(x); return v.d < 20 && v.on && v.f > 0; }) && s.some(x => { const v = at(x); return v.d > 60 && !v.on && !v.f; }); },
      },
    ],
    done: 'You designed, wired and programmed a complete device on your own. That’s what being an Arduino maker is. Free build is open — what will you make next?',
  },

  // ======================= Sensor lab (after Lesson 8, any order) =======================
  pir: {
    title: 'PIR motion sensor',
    goal: 'Detect people walking past with an HC-SR501 PIR sensor.',
    start: () => bench([{add: 'breadboard'}]),
    serial: true,
    steps: [
      {
        title: 'Place the PIR sensor', why: 'PIR means passive infrared: it notices warm bodies — people, pets — moving in front of it.',
        do: ['Press the button to plug its three pins into rows 5, 6 and 7.'], pins: c => ['c5', 'c6', 'c7'].map(h => c.key('breadboard', h)),
        actions: [{label: 'Place the PIR sensor', insert: {type: 'pir', row: 5, col: 2}}], waiting: 'Waiting for the PIR sensor…',
        check: c => c.connected(c.key('pir', 'VCC'), c.key('breadboard', 'a5')) && c.connected(c.key('pir', 'GND'), c.key('breadboard', 'a7')),
      },
      {
        focus: ['pir'], title: 'Meet the PIR', why: 'When something warm moves, OUT goes HIGH (3.3 V) for a few seconds. 3.3 V still counts as HIGH on the Uno.',
        callouts: [{at: 'pir.lens', label: 'Fresnel lens', note: 'gathers infrared'}, {at: 'pir.knobs', label: 'Knobs underneath', note: 'hold time + sensitivity'}, {at: 'pir.pins', label: 'VCC · OUT · GND'}], check: () => true,
      },
      {title: 'Wire 1: VCC → 5V', why: 'The PIR needs 5 V.', do: ['Click 5V, then hole a5.'], wireColor: '#c54f3d', pins: c => [c.key('uno', '5V'), c.key('breadboard', 'a5')], actions: [{label: 'Connect it for me', wire: ['uno:5V', 'breadboard:a5']}], waiting: 'Waiting for 5V → VCC…', check: c => c.connected(c.key('uno', '5V'), c.key('pir', 'VCC'))},
      {title: 'Wire 2: OUT → pin 2', why: 'Pin 2 reads the motion signal.', do: ['Click hole a6, then pin 2.'], wireColor: '#35805b', pins: c => [c.key('breadboard', 'a6'), c.key('uno', 'D2')], actions: [{label: 'Connect it for me', wire: ['breadboard:a6', 'uno:D2']}], waiting: 'Waiting for OUT → pin 2…', check: c => c.connected(c.key('uno', 'D2'), c.key('pir', 'OUT'))},
      {title: 'Wire 3: GND → GND', why: 'Ground.', do: ['Click hole a7, then GND.'], wireColor: '#263c49', pins: c => [c.key('breadboard', 'a7'), c.key('uno', 'GND')], actions: [{label: 'Connect it for me', wire: ['breadboard:a7', 'uno:GND']}], waiting: 'Waiting for GND…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('pir', 'GND'))) && !c.warnings.length},
      {title: 'Read the sketch', why: 'The L LED copies the PIR output, and the Serial Monitor reports each change.', do: ['digitalWrite(LED_BUILTIN, motion) copies HIGH/LOW straight to the LED.', 'Printing only when the value changes keeps the monitor readable.'], code: PIR_CODE, check: () => true},
      {
        title: 'Run it and walk past', why: 'After the hold time, OUT drops back to LOW: “All clear”.', do: ['Press ▶ Run.', 'Press Walk past, then wait a few seconds.'],
        controls: [{kind: 'trigger', type: 'pir', label: 'Walk past the sensor'}], actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for motion, then all clear…', check: c => c.events.triggers >= 1 && c.events.ledOnSeen && c.events.ledOffAfterOn && c.events.serial.some(l => /Motion detected/.test(l)),
      },
      {
        title: 'Challenge: count visitors', why: 'Print “Visitor 1”, “Visitor 2”… each time someone new walks past.',
        do: ['Count only when motion starts: HIGH now, LOW last time.', 'Run, then walk past twice — waiting for “all clear” in between.'],
        controls: [{kind: 'trigger', type: 'pir', label: 'Walk past the sensor'}], actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: PIR_SOLUTION,
        waiting: 'Waiting for “Visitor 2”…', check: c => c.events.serial.some(l => /Visitor\s*2\b/.test(l)),
      },
    ],
    done: 'You built the heart of an automatic light or burglar alarm.',
  },

  tilt: {
    title: 'Tilt switch',
    goal: 'Notice when something is tipped over.',
    start: () => bench([{add: 'breadboard'}]),
    serial: false,
    steps: [
      {
        title: 'Place the tilt switch', why: 'Inside the can a metal ball rolls. Upright, it touches both contacts; tilted, it rolls away and the circuit opens.',
        do: ['Press the button to place it in rows 5 and 6.'], pins: c => ['c5', 'c6'].map(h => c.key('breadboard', h)),
        actions: [{label: 'Place the tilt switch', insert: {type: 'tilt', row: 5, col: 2}}], callouts: [{at: 'tilt.body', label: 'Ball inside'}],
        waiting: 'Waiting for the tilt switch…', check: c => c.connected(c.key('tilt', '1'), c.key('breadboard', 'a5')) && c.connected(c.key('tilt', '2'), c.key('breadboard', 'a6')),
      },
      {title: 'Wire 1: row 5 → pin 2', why: 'Pin 2 reads the switch.', do: ['Click hole a5, then pin 2.'], wireColor: '#35805b', pins: c => [c.key('breadboard', 'a5'), c.key('uno', 'D2')], actions: [{label: 'Connect it for me', wire: ['breadboard:a5', 'uno:D2']}], waiting: 'Waiting for row 5 → pin 2…', check: c => c.connected(c.key('uno', 'D2'), c.key('breadboard', 'a5'))},
      {title: 'Wire 2: row 6 → GND', why: 'Just like the push button.', do: ['Click hole a6, then GND.'], wireColor: '#263c49', pins: c => [c.key('breadboard', 'a6'), c.key('uno', 'GND')], actions: [{label: 'Connect it for me', wire: ['breadboard:a6', 'uno:GND']}], waiting: 'Waiting for row 6 → GND…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('breadboard', 'a6'))) && !c.warnings.length},
      {title: 'Read the sketch', why: 'With INPUT_PULLUP, a closed switch reads LOW and an open one reads HIGH.', do: ['Upright → LOW → LED off.', 'Tilted → HIGH → LED on.'], code: TILT_CODE, check: () => true},
      {
        title: 'Run it and tip it over', why: 'Tilt it, then stand it up again.', do: ['Press ▶ Run.', 'Press Tilt, then Set upright.'],
        controls: [{kind: 'toggle', type: 'tilt', key: 'tilted', label: 'Tilt it', labelOn: 'Set it upright'}], actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for the LED to follow the tilt…', check: c => c.events.contacts.includes(true) && c.events.contacts.includes(false) && c.events.ledOnSeen && c.events.ledOffAfterOn,
      },
      {
        title: 'Challenge: an alarm that stays on', why: 'Once tipped, the alarm should stay on even after it’s set upright again.',
        do: ['Use a bool alarm = false; set it true when the pin reads HIGH.', 'Run, tilt it, then set it upright.'],
        controls: [{kind: 'toggle', type: 'tilt', key: 'tilted', label: 'Tilt it', labelOn: 'Set it upright'}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: TILT_SOLUTION,
        waiting: 'Waiting for: tilt → LED on, upright → LED still on…',
        check: c => { const k = c.events.contacts, up = k.lastIndexOf(false), tilted = k.indexOf(true); return tilted >= 0 && up > tilted && c.events.ledOnSeen && !c.events.ledOffAfterOn && c.first('tilt')?.tilted === false; },
      },
    ],
    done: 'You made a tamper alarm. Phones, pinball machines and washing machines all sense tilt.',
  },

  irsensor: {
    title: 'IR obstacle sensor',
    goal: 'Detect nearby objects with an FC-51 infrared module.',
    start: () => bench([{add: 'breadboard'}]),
    serial: true,
    steps: [
      {
        title: 'Place the IR sensor', why: 'It shines invisible infrared light forward and watches for it to bounce back off something close.',
        do: ['Press the button to plug its pins into rows 5, 6 and 7.'], pins: c => ['c5', 'c6', 'c7'].map(h => c.key('breadboard', h)),
        actions: [{label: 'Place the IR sensor', insert: {type: 'irsensor', row: 5, col: 2}}], waiting: 'Waiting for the IR sensor…',
        check: c => c.connected(c.key('irsensor', 'VCC'), c.key('breadboard', 'a5')) && c.connected(c.key('irsensor', 'OUT'), c.key('breadboard', 'a7')),
      },
      {
        focus: ['irsensor'], title: 'Meet the IR sensor', why: 'OUT is LOW when something is close (“active LOW”) and HIGH when the way is clear.',
        callouts: [{at: 'irsensor.emitter', label: 'IR LED + receiver'}, {at: 'irsensor.knob', label: 'Sensitivity knob'}, {at: 'irsensor.leds', label: 'Power + obstacle LEDs'}], check: () => true,
      },
      {title: 'Wire 1: VCC → 5V', why: 'Power.', do: ['Click 5V, then hole a5.'], wireColor: '#c54f3d', pins: c => [c.key('uno', '5V'), c.key('breadboard', 'a5')], actions: [{label: 'Connect it for me', wire: ['uno:5V', 'breadboard:a5']}], waiting: 'Waiting for 5V → VCC…', check: c => c.connected(c.key('uno', '5V'), c.key('irsensor', 'VCC'))},
      {title: 'Wire 2: GND → GND', why: 'Ground.', do: ['Click hole a6, then GND.'], wireColor: '#263c49', pins: c => [c.key('breadboard', 'a6'), c.key('uno', 'GND')], actions: [{label: 'Connect it for me', wire: ['breadboard:a6', 'uno:GND']}], waiting: 'Waiting for GND…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('irsensor', 'GND')))},
      {title: 'Wire 3: OUT → pin 7', why: 'Pin 7 reads it.', do: ['Click hole a7, then pin 7.'], wireColor: '#35805b', pins: c => [c.key('breadboard', 'a7'), c.key('uno', 'D7')], actions: [{label: 'Connect it for me', wire: ['breadboard:a7', 'uno:D7']}], waiting: 'Waiting for OUT → pin 7…', check: c => c.connected(c.key('uno', 'D7'), c.key('irsensor', 'OUT')) && !c.warnings.length},
      {title: 'Read the sketch', why: 'Notice the test is == LOW: this sensor is active LOW.', code: IR_CODE, check: () => true},
      {
        title: 'Run it and move the obstacle', why: 'Bring the white card closer until the sensor sees it.', do: ['Press ▶ Run.', 'Slide the obstacle close, then far.'],
        controls: [{type: 'irsensor', key: 'distance', label: 'Obstacle distance', min: 1, max: 30, unit: ' cm'}], actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for the LED to turn on and off…', check: c => c.events.ledOnSeen && c.events.ledOffAfterOn,
      },
      {
        title: 'Turn the sensitivity knob', why: 'The knob sets how close counts as “close”.', do: ['Set the obstacle to 20 cm or more.', 'Turn the knob up until the obstacle LED lights.'],
        controls: [{type: 'irsensor', key: 'distance', label: 'Obstacle distance', min: 1, max: 30, unit: ' cm'}, {type: 'irsensor', key: 'threshold', label: 'Sensitivity knob (detect within)', min: 2, max: 30, unit: ' cm'}],
        waiting: 'Waiting for a detection at 20 cm or more…', check: c => { const m = c.first('irsensor'); return !!m && (m.distance ?? 30) >= 20 && moduleDetects(m); },
      },
      {
        title: 'Challenge: Blocked / Clear', why: 'Print “Blocked” or “Clear” in the Serial Monitor — only when it changes.',
        do: ['Remember the last reading; print when the new one is different.', 'Run, then move the obstacle in and out.'],
        controls: [{type: 'irsensor', key: 'distance', label: 'Obstacle distance', min: 1, max: 30, unit: ' cm'}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: IR_SOLUTION,
        waiting: 'Waiting for “Blocked” and “Clear”…', check: c => c.events.serial.some(l => /Blocked/.test(l)) && c.events.serial.some(l => /Clear/.test(l)),
      },
    ],
    done: 'You built the eyes of a line-following or obstacle-avoiding robot.',
  },

  hall: {
    title: 'Hall magnet sensor',
    goal: 'Sense a magnet with a KY-003 Hall-effect module.',
    start: () => bench([{add: 'breadboard'}]),
    serial: true,
    steps: [
      {
        title: 'Place the Hall sensor', why: 'A Hall sensor feels magnetic fields. Bring a magnet close and its output switches.',
        do: ['Press the button to plug its pins into rows 5, 6 and 7.'], pins: c => ['c5', 'c6', 'c7'].map(h => c.key('breadboard', h)),
        actions: [{label: 'Place the Hall sensor', insert: {type: 'hall', row: 5, col: 2}}], waiting: 'Waiting for the Hall sensor…',
        check: c => c.connected(c.key('hall', 'OUT'), c.key('breadboard', 'a5')) && c.connected(c.key('hall', 'GND'), c.key('breadboard', 'a7')),
      },
      {
        focus: ['hall'], title: 'Meet the Hall sensor', why: 'S (signal) goes LOW when a magnet is within about 1 cm. The red LED shows it too.',
        callouts: [{at: 'hall.sensor', label: 'Hall element (3144)'}, {at: 'hall.led', label: 'Magnet LED'}, {at: 'hall.pins', label: 'S · + · −'}], check: () => true,
      },
      {title: 'Wire 1: S → pin 2', why: 'The signal.', do: ['Click hole a5, then pin 2.'], wireColor: '#35805b', pins: c => [c.key('breadboard', 'a5'), c.key('uno', 'D2')], actions: [{label: 'Connect it for me', wire: ['breadboard:a5', 'uno:D2']}], waiting: 'Waiting for S → pin 2…', check: c => c.connected(c.key('uno', 'D2'), c.key('hall', 'OUT'))},
      {title: 'Wire 2: + → 5V', why: 'Power.', do: ['Click hole a6, then 5V.'], wireColor: '#c54f3d', pins: c => [c.key('breadboard', 'a6'), c.key('uno', '5V')], actions: [{label: 'Connect it for me', wire: ['breadboard:a6', 'uno:5V']}], waiting: 'Waiting for + → 5V…', check: c => c.connected(c.key('uno', '5V'), c.key('hall', 'VCC'))},
      {title: 'Wire 3: − → GND', why: 'Ground.', do: ['Click hole a7, then GND.'], wireColor: '#263c49', pins: c => [c.key('breadboard', 'a7'), c.key('uno', 'GND')], actions: [{label: 'Connect it for me', wire: ['breadboard:a7', 'uno:GND']}], waiting: 'Waiting for − → GND…', check: c => GND.some(g => c.connected(c.key('uno', g), c.key('hall', 'GND'))) && !c.warnings.length},
      {title: 'Read the sketch', why: 'Count every time the magnet arrives: HIGH last time, LOW now.', do: ['Bike speedometers count wheel turns exactly like this.'], code: HALL_CODE, check: () => true},
      {
        title: 'Run it and pass the magnet', why: 'Each time the magnet comes close, the count goes up.', do: ['Press ▶ Run.', 'Move the magnet close and away twice.'],
        controls: [{type: 'hall', key: 'magnet', label: 'Magnet distance', min: 0.2, max: 6, step: 0.1, unit: ' cm'}], actions: [{label: '▶ Run', run: true}],
        waiting: 'Waiting for “Magnet passes: 2”…', check: c => c.events.serial.some(l => /Magnet passes:\s*2\b/.test(l)),
      },
      {
        title: 'Challenge: door alarm', why: 'A magnet on the door, the sensor on the frame: when the door opens (magnet away), turn the L LED on.',
        do: ['Magnet away → pin HIGH → LED on.', 'Run, then move the magnet near and far.'],
        controls: [{type: 'hall', key: 'magnet', label: 'Magnet distance', min: 0.2, max: 6, step: 0.1, unit: ' cm'}],
        callouts: [{at: 'uno.ledL', label: 'Door alarm LED'}],
        actions: [{label: '▶ Run', run: true}, {label: 'Show a solution', solution: true}], solution: HALL_SOLUTION,
        waiting: 'Waiting for: magnet away → LED on, magnet near → LED off…',
        check: c => { const id = c.first('hall')?.id, s = c.events.samples; return !!id && s.some(x => (x.props[id]?.magnet ?? 5) > 2 && x.led) && s.some(x => (x.props[id]?.magnet ?? 5) < 0.8 && x.led === false); },
      },
    ],
    done: 'You sensed a magnet. Door alarms, laptop lids and bike computers all use Hall sensors.',
  },

};

// First step that shows the sketch (the sketch pane stays hidden before it).
export const codeFrom = id => LESSONS[id].steps.findIndex(s => s.code);

// Remove the jumper wire(s) from pin `from` that lead into the node of `to` — whichever hole of
// that breadboard row the learner used. A wire counts if, without it, its far end still reaches `to`.
export function unplugWires(project, from, to) {
  return project.wires.filter((w, i) => {
    if (w.inserted) return true;
    const far = w.a === from ? w.b : w.b === from ? w.a : null;
    if (!far) return true;
    if (far === to) return false;
    const others = project.wires.filter((_, j) => j !== i);
    return !createCircuit(project.components, others).connected(far, to);
  });
}

// Where lessons put parts that don't go into the breadboard.
export const DEFAULT_PLACE = {breadboard: {x: 4.5, z: 0}, ultrasonic: {x: 3, z: 5.2}, servo: {x: 3, z: 3}, motor: {x: -2.5, z: 6.4}, battery: {x: 6.5, z: 8.2}};

// Apply one lesson action (add / insert / wire / unplug) to a project, the same way the workbench does.
export function applyAction(p, a, {placement = {}, wireColor = '#c54f3d'} = {}) {
  const first = type => p.components.find(c => c.type === type);
  const ensure = type => {
    let c = first(type);
    if (c) return c;
    let n = 1;
    while (p.components.some(x => x.id === `${type}-${n}`)) n++;
    const at = placement[type] ?? DEFAULT_PLACE[type] ?? {x: 3 + (p.components.length % 3) * 3, z: 4 + Math.floor(p.components.length / 3) * 2};
    c = {id: `${type}-${n}`, type, x: at.x, z: at.z, rotation: 0};
    p.components.push(c);
    return c;
  };
  const key = ref => { const [type, pin] = ref.split(':'); const c = first(type); return c ? `${c.id}:${pin}` : null; };
  if (a.steps) for (const sub of a.steps) applyAction(p, sub, {placement, wireColor});
  else if (a.add) ensure(a.add);
  else if (a.insert) {
    const board = ensure('breadboard'), c = ensure(a.insert.type), seat = seatOnBreadboard(c.type, a.insert.row, a.insert.col ?? 0);
    Object.assign(c, a.insert.props || {});
    c.x = board.x + seat.x; c.z = board.z + seat.z; c.y = 0.14; c.rotation = board.rotation;
    p.wires = p.wires.filter(w => !w.inserted || !w.a.startsWith(c.id + ':'));
    for (const [pin, hole] of seat.holes) p.wires.push({a: `${c.id}:${pin}`, b: `${board.id}:${hole}`, color: '#8c969c', inserted: true});
  } else if (a.wire) {
    const [x, y] = a.wire.map(key);
    if (x && y && !p.wires.some(w => (w.a === x && w.b === y) || (w.a === y && w.b === x))) p.wires.push({a: x, b: y, color: a.color || wireColor});
  } else if (a.unplug) {
    const [x, y] = a.unplug.map(key);
    if (x && y) p.wires = unplugWires(p, x, y);
  }
  return p;
}
const bench = (actions, code = '') => { const p = {...unoOnly(), code}; for (const a of actions) applyAction(p, a); return p; };

// The workbench as it should look when step `index` begins: the lesson's starting bench with every
// earlier step's actions applied (add, place, wire, unplug, sketch). Used when no snapshot was saved.
export function projectAtStep(id, index) {
  const L = LESSONS[id], p = L.start();
  for (let i = 0; i < Math.min(index, L.steps.length); i++) {
    const s = L.steps[i];
    if (s.code) p.code = s.code;
    for (const a of s.actions || []) applyAction(p, a, {placement: L.placement, wireColor: s.wireColor});
  }
  return p;
}

export const PLAYABLE = ROADMAP.filter(l => !l.soon && LESSONS[l.id]).map(l => l.id);
export function isUnlocked(id, completed) {
  const i = PLAYABLE.indexOf(id);
  // A finished lesson stays open even if lessons were added before it later.
  const after = ROADMAP.find(r => r.id === id)?.after;
  if (after) return !!completed[id] || !!completed[after];
  return i === 0 || !!completed[id] || (i > 0 && !!completed[PLAYABLE[i - 1]]);
}

export function newEvents() {
  return {runs: 0, ledToggles: 0, lastLed: null, ledOnSeen: false, ledOffAfterOn: false, serial: [], partial: '', stats: {}, latest: {}, samples: [], presses: 0, pressStates: [], resistances: new Set(), triggers: 0, contacts: []};
}
const bucket = (x, step) => Math.round(x / step) * step;
export function recordEvent(events, e) {
  if (e.type === 'run') { Object.assign(events, newEvents(), {runs: events.runs + 1}); }
  else if (e.type === 'led') {
    if (events.lastLed !== null && e.on !== events.lastLed) events.ledToggles++;
    if (e.on) events.ledOnSeen = true;
    else if (events.ledOnSeen) events.ledOffAfterOn = true;
    events.lastLed = e.on;
  } else if (e.type === 'serial') {
    const text = events.partial + e.text, lines = text.split(/\r?\n/);
    events.partial = lines.pop();
    events.serial.push(...lines.map(l => l.trim()).filter(Boolean));
    if (events.serial.length > 400) events.serial.splice(0, events.serial.length - 400);
  } else if (e.type === 'parts') {
    events.latest = e.parts || {};
    const props = {};
    for (const c of e.project?.components || []) props[c.id] = {position: c.position, distance: c.distance, temperature: c.temperature, resistance: c.resistance, threshold: c.threshold, magnet: c.magnet, tilted: c.tilted};
    for (const [id, st] of Object.entries(events.latest)) {
      const s = events.stats[id] ??= {on: false, offAfterOn: false, levels: new Set(), duties: new Set(), angles: [], speeds: new Set(), minSpeed: 0, maxSpeed: 0, freqs: new Set()};
      if (st.brightness !== undefined) {
        if (st.brightness > 0.05) s.on = true; else if (s.on) s.offAfterOn = true;
        s.levels.add(bucket(st.brightness, 0.05));
        if (st.duty !== undefined) s.duties.add(bucket(st.duty, 0.05));
        if (st.current > 0) for (const c of e.project?.components || []) if (c.type === 'resistor') events.resistances.add(c.resistance ?? 10000);
      }
      if (st.angle !== undefined && st.active) { s.angles.push(st.angle); if (s.angles.length > 300) s.angles.shift(); }
      if (st.speed !== undefined) { s.speeds.add(bucket(st.speed, 0.05)); s.minSpeed = Math.min(s.minSpeed, st.speed); s.maxSpeed = Math.max(s.maxSpeed, st.speed); }
      if (st.frequency) s.freqs.add(Math.round(st.frequency / 5) * 5);
    }
    events.samples.push({parts: events.latest, props, led: e.led});
    if (events.samples.length > 600) events.samples.shift();
  } else if (e.type === 'trigger') events.triggers++;
  else if (e.type === 'contact') events.contacts.push(e.value);
  else if (e.type === 'press' && e.down) {
    events.presses++;
    const led = Object.values(events.latest).find(st => st.brightness !== undefined);
    events.pressStates.push(!!led && led.brightness > 0.2);
  }
  return events;
}

// Context handed to checks and pin-highlight functions.
export function lessonContext(project, {events = newEvents(), runCode = ''} = {}) {
  const circuit = createCircuit(project.components, project.wires);
  const first = type => project.components.find(c => c.type === type);
  const key = (type, pin) => { const c = first(type); return c ? `${c.id}:${pin}` : null; };
  const connected = (a, b) => !!a && !!b && circuit.connected(a, b);
  const rowNode = row => key('breadboard', 'a' + row);
  return {
    project, circuit, events, runCode, first, key, connected,
    warnings: circuit.warnings,
    has: type => !!first(type),
    // Both leads of the part are electrically in the two given breadboard rows (either orientation).
    leadsIn(type, r1, r2) {
      const c = first(type); if (!c || !first('breadboard')) return false;
      const p1 = `${c.id}:1`, p2 = `${c.id}:2`;
      return (connected(p1, rowNode(r1)) && connected(p2, rowNode(r2))) || (connected(p1, rowNode(r2)) && connected(p2, rowNode(r1)));
    },
    stat: type => { const c = first(type); return (c && events.stats[c.id]) || {levels: new Set(), duties: new Set(), angles: [], speeds: new Set(), freqs: new Set(), minSpeed: 0, maxSpeed: 0}; },
    live: type => { const c = first(type); return (c && events.latest[c.id]) || {}; },
    sampled: (type, pick) => { const c = first(type); return c ? events.samples.map(s => ({...(s.props[c.id] || {}), ...(s.parts[c.id] || {}), all: s})).filter(pick) : []; },
    serialRange() {
      const v = events.serial.map(parseFloat).filter(Number.isFinite);
      return v.length >= 2 ? Math.max(...v) - Math.min(...v) : 0;
    },
  };
}

export function checkStep(lessonId, stepIndex, ctx) {
  const step = LESSONS[lessonId]?.steps[stepIndex];
  try { return !!step && (!step.checklist || step.checklist.every(item => item.check(ctx))) && !!step.check(ctx); } catch { return false; }
}
