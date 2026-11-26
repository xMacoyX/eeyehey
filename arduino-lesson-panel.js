// Guided Arduino lessons. Instructions live in the workspace (the shared movable panel plus
// callouts on the 3D model); the left index shows the lesson outline and roadmap.
// Progress is stored on this device only.
import {bindControlPanel} from './control-panel.js';
import {SCHEMATICS, renderSchematic, checkConnections} from './arduino-schematics.js';
import {COMPONENTS} from './arduino-definitions.js';
const COMPONENT_NAMES = Object.fromEntries(Object.entries(COMPONENTS).map(([k, v]) => [k, v.name]));
import {ROADMAP, LESSONS, PLAYABLE, isUnlocked, newEvents, recordEvent, lessonContext, checkStep, codeFrom, projectAtStep, DEFAULT_PLACE} from './arduino-lessons.js';

const STORE = 'assembl-arduino-lessons-v1';
const $ = id => document.getElementById(id);
function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false && k.startsWith('aria')) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n[k] = v;
    else if (typeof v === 'boolean') n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return n;
}

export function initLessons(api) {
  const outline = $('lesson-outline'), body = $('lesson-body'), freeHost = $('free-lessons');
  const panel = bindControlPanel({panel: $('lesson-controls'), body, handle: $('drag-lesson'), collapse: $('lesson-collapse'), home: $('lesson-home'), viewer: $('viewer')});
  let state = load(), events = newEvents(), runCode = '', scheduled = false, lastPass = null, statusNode = null, nextButton = null;
  // Solution viewer for challenge steps: open = shown in the panel; savedCode = learner's code before using it (for Undo).
  let solution = {open: false, savedCode: null};
  let focused = false;

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (s && typeof s === 'object') return {mode: s.mode === 'free' ? 'free' : 'lesson', current: LESSONS[s.current] ? s.current : 'blink', completed: s.completed || {}, progress: s.progress || {}};
    } catch {}
    return {mode: 'lesson', current: 'blink', completed: {}, progress: {}};
  }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch {} };
  const progress = id => (state.progress[id] ??= {step: 0, passed: {}, codeShown: {}, project: null});
  const lesson = () => LESSONS[state.current];
  const entry = id => ROADMAP.find(r => r.id === id);
  const stepIndex = () => progress(state.current).step;
  const finished = () => stepIndex() >= lesson().steps.length;
  const step = () => lesson().steps[stepIndex()];
  const ctx = () => lessonContext(api.getProject(), {events, runCode});
  const componentOf = type => api.getProject().components.find(c => c.type === type);
  const keyOf = ref => { const [type, pin] = ref.split(':'); const c = componentOf(type); return c ? `${c.id}:${pin}` : null; };

  api.setPersist(project => {
    if (state.mode !== 'lesson') return false;
    progress(state.current).project = structuredClone(project);
    save();
    return true;
  });
  api.setPlacement(type => (state.mode === 'lesson' ? lesson().placement?.[type] ?? DEFAULT_PLACE[type] : undefined));

  function applyLayout() {
    const lessonMode = state.mode === 'lesson';
    const showCode = !lessonMode || finished() || stepIndex() >= codeFrom(state.current);
    api.setLayout({lesson: lessonMode, code: showCode, serial: !lessonMode || (showCode && !!lesson().serial)});
  }

  // ---------- navigation ----------
  function enterStep({focus = false} = {}) {
    events = newEvents();
    solution = {open: false, savedCode: null};
    lastPass = null;
    const s = step(), p = progress(state.current);
    if (s?.code && !p.codeShown[stepIndex()]) {
      p.codeShown[stepIndex()] = true;
      if (api.getCode().trim() !== s.code.trim()) api.setCode(s.code);
    }
    if (s?.wireColor) api.setWireColor(s.wireColor);
    api.status('');
    // Small parts: zoom onto them for this step, then back to the whole bench.
    requestAnimationFrame(() => {
      const ids = (s?.focus || []).map(t => componentOf(t)?.id).filter(Boolean);
      if (ids.length) { api.focus(ids); focused = true; } else if (focused) { api.fit(); focused = false; }
    });
    save();
    applyLayout();
    render();
    panel.reveal();
    if (focus) body.querySelector('h2')?.focus({preventScroll: true});
  }

  function enterLesson(id, {restart = false} = {}) {
    closeSummary({quiet: true});
    if (!LESSONS[id] || !isUnlocked(id, state.completed)) return;
    api.stop();
    state.mode = 'lesson';
    state.current = id;
    if (restart) delete state.progress[id];
    const p = progress(id);
    if ('snapshots' in p) {
      // Progress saved by an earlier build could hold wrong step snapshots; rebuild the bench for the current step.
      delete p.snapshots;
      p.project = projectAtStep(id, p.step);
      p.stepStart = {};
    }
    p.project ??= LESSONS[id].start();
    api.restore(structuredClone(p.project));
    save();
    enterStep();
  }

  function enterFree() {
    closeSummary({quiet: true});
    api.stop();
    state.mode = 'free';
    save();
    api.highlight([]);
    api.setCallouts([]);
    applyLayout();
    api.restoreFree();
    render();
    api.status('Free build: every part is available. Your lesson progress is saved.');
  }

  // The workbench (parts, wires, sketch) as it is right now, before a step changes anything.
  const snapshot = () => structuredClone({...api.getProject(), code: api.getCode()});
  // Saved only when a step is entered with Next, so it is always the bench as that step began.
  function remember(i) { (progress(state.current).stepStart ??= {})[i] = snapshot(); }

  function goto(i) {
    closeSummary({quiet: true});
    api.stop();
    const p = progress(state.current), from = p.step;
    i = Math.max(0, Math.min(lesson().steps.length, i));
    if (i < from) {
      // Going back rewinds the bench to how it was when that step began, and later steps must be redone.
      const snap = (i > 0 && p.stepStart?.[i]) || projectAtStep(state.current, i);
      api.restore(structuredClone(snap));
      p.project = structuredClone(snap);
      for (const k of Object.keys(p.passed)) if (+k >= i) delete p.passed[k];
      for (const k of Object.keys(p.codeShown)) if (+k >= i) delete p.codeShown[k];
      for (const k of Object.keys(p.stepStart || {})) if (+k > i) delete p.stepStart[k];
    } else if (i < lesson().steps.length) remember(i);
    p.step = i;
    if (finished()) state.completed[state.current] = true;
    enterStep({focus: true});
  }

  // ---------- live checking ----------
  function evaluate() {
    scheduled = false;
    if (summary) return;
    if (state.mode !== 'lesson' || finished()) { api.highlight([]); api.setCallouts([]); return; }
    const c = ctx(), s = step();
    let pins = [];
    try {
      if (s.checklist) {
        const states = s.checklist.map(item => { try { return !!item.check(c); } catch { return false; } });
        states.forEach((ok, i) => checklistNodes[i]?.classList.toggle('is-done', ok));
        const next = s.checklist[states.indexOf(false)];
        pins = (next?.pins?.(c) || []).filter(Boolean);
      } else pins = (s.pins?.(c) || []).filter(Boolean);
    } catch {}
    for (const [node, value] of readouts) { try { node.textContent = value(c); } catch {} }
    api.highlight(pins);
    api.setCallouts((s.callouts || []).flatMap(o => {
      const [type, feature] = o.at.split('.'), comp = componentOf(type);
      return comp ? [{id: comp.id, feature, label: o.label, note: o.note}] : [];
    }));
    const pass = checkStep(state.current, stepIndex(), c);
    if (pass) progress(state.current).passed[stepIndex()] = true;
    if (pass !== lastPass) { lastPass = pass; if (pass) save(); renderStatus(); }
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(evaluate);
  }

  // ---------- rendering ----------
  function roadmap() {
    const list = el('ol', {class: 'roadmap-list'});
    let unit = '';
    for (const r of ROADMAP) {
      if (r.unit !== unit) { unit = r.unit; list.append(el('li', {class: 'roadmap-unit', 'aria-hidden': 'true'}, unit)); }
      const done = !!state.completed[r.id], open = !r.soon && isUnlocked(r.id, state.completed);
      const current = state.mode === 'lesson' && state.current === r.id;
      const badge = r.soon ? 'Soon' : done ? 'Done' : open ? '' : 'Locked';
      list.append(el('li', {class: done ? 'is-done' : ''},
        el('button', {class: 'outline-item', disabled: !open, 'aria-current': current ? 'step' : null, title: r.soon ? 'This lesson is being built.' : open ? null : 'Finish the previous lesson to unlock.', onclick: () => enterLesson(r.id)},
          el('span', {class: 'outline-mark', 'aria-hidden': 'true'}, done ? '✓' : ''),
          el('span', {}, `${r.number}. ${r.title}`, el('small', {}, r.summary)),
          badge && el('span', {class: 'outline-badge'}, badge))));
    }
    return list;
  }

  function renderOutline() {
    $('aside-subtitle').textContent = state.mode === 'lesson' ? `Lesson ${entry(state.current).number} · ${lesson().title}` : 'Free build';
    freeHost.replaceChildren(el('button', {class: 'primary', onclick: () => enterLesson(state.current)}, '← Back to lessons'));
    if (state.mode !== 'lesson') return;
    const steps = el('ol', {class: 'lesson-outline-steps'});
    lesson().steps.forEach((s, i) => {
      const done = i < stepIndex() || !!progress(state.current).passed[i], current = i === stepIndex();
      const reachable = i <= stepIndex() || L_allPassedBefore(i);
      steps.append(el('li', {class: done && !current ? 'is-done' : ''},
        el('button', {class: 'outline-item', disabled: !reachable, 'aria-current': current ? 'step' : null, onclick: () => goto(i)},
          el('span', {class: 'outline-mark', 'aria-hidden': 'true'}, done && !current ? '✓' : ''), el('span', {}, s.title))));
    });
    outline.replaceChildren(
      el('h2', {class: 'list-heading'}, 'Lesson steps'), steps,
      el('h2', {class: 'list-heading'}, 'Learning roadmap'), roadmap(),
      finished() && SCHEMATICS[state.current] ? el('button', {class: 'outline-summary', onclick: openSummary}, 'Circuit summary') : null,
      restartButton(),
      el('button', {class: 'outline-free', onclick: enterFree}, 'Free build (all parts)'));
  }
  // Two-click confirm (native confirm() dialogs are blocked in some embedded browsers).
  function restartButton() {
    const b = el('button', {class: 'outline-restart'}, 'Restart this lesson');
    let armed = null;
    b.onclick = () => {
      if (armed) { clearTimeout(armed); enterLesson(state.current, {restart: true}); return; }
      b.textContent = 'Click again to clear this lesson';
      b.classList.add('is-armed');
      armed = setTimeout(() => { armed = null; b.textContent = 'Restart this lesson'; b.classList.remove('is-armed'); }, 4000);
    };
    return b;
  }
  const L_allPassedBefore = i => Array.from({length: i}, (_, k) => k).every(k => progress(state.current).passed[k] || lesson().steps[k].check.length === 0);

  function renderStatus() {
    if (!statusNode || finished()) return;
    const s = step(), info = s.check.length === 0;
    const ok = info || checkStep(state.current, stepIndex(), ctx()) || !!progress(state.current).passed[stepIndex()];
    statusNode.hidden = info;
    statusNode.className = 'lesson-check' + (ok ? ' is-done' : '');
    statusNode.textContent = ok ? '✓ Done. Press Next.' : (s.waiting || 'Complete this step to continue.');
    if (nextButton) { nextButton.disabled = !ok; nextButton.classList.toggle('primary', ok); }
    renderOutline();
  }

  function action(a, s) {
    const doOne = a => {
      if (a.steps) a.steps.forEach(doOne);
      else if (a.add) { if (!componentOf(a.add)) api.addPart(a.add); api.fit(); }
      else if (a.insert) { api.autoInsert(a.insert.type, a.insert.row, a.insert.col ?? 0, a.insert.props); api.fit(); }
      else if (a.wire) { const [x, y] = a.wire.map(keyOf); if (x && y) api.connect(x, y, a.color || s.wireColor || '#c54f3d'); }
      else if (a.unplug) { const [x, y] = a.unplug.map(keyOf); if (x && y) api.unplug(x, y); }
    };
    const onclick = () => {
      if (a.run) api.run();
      else if (a.steps) doOne(a);
      else if (a.add) { if (!componentOf(a.add)) api.addPart(a.add); api.fit(); }
      else if (a.insert) doOne(a);
      else if (a.wire) { const [x, y] = a.wire.map(keyOf); if (x && y) api.connect(x, y, s.wireColor || '#c54f3d'); }
      else if (a.unplug) { const [x, y] = a.unplug.map(keyOf); if (x && y) api.unplug(x, y); }
      else if (a.solution) { solution.open = !solution.open; render(); body.querySelector('.lesson-solution')?.scrollIntoView({block: 'nearest'}); return; }
      schedule();
    };
    if (a.solution) return el('button', {'aria-expanded': String(solution.open), 'aria-controls': 'lesson-solution', onclick}, solution.open ? 'Hide solution' : a.label);
    return el('button', {class: a.run || a.add || a.insert || a.steps ? 'primary' : '', onclick}, a.label);
  }

  function solutionBlock(s) {
    if (solution.savedCode !== null) {
      return el('div', {class: 'lesson-solution is-applied', id: 'lesson-solution', role: 'status'},
        el('p', {}, 'The solution is now in the sketch. Press ▶ Run to try it.'),
        el('button', {onclick: () => { api.setCode(solution.savedCode); api.flashCode(); solution = {open: false, savedCode: null}; render(); }}, 'Undo: bring back my code'));
    }
    if (!solution.open) return null;
    return el('div', {class: 'lesson-solution', id: 'lesson-solution'},
      el('p', {}, 'One way to solve it. Read it first, then use it if you want to.'),
      el('pre', {tabindex: '0', 'aria-label': 'Solution code'}, s.solution),
      el('button', {class: 'primary', onclick: () => { solution.savedCode = api.getCode(); api.setCode(s.solution); api.flashCode(); render(); }}, 'Use this code'));
  }

  let readouts = [], checklistNodes = [];
  function control(ctl) {
    if (ctl.kind === 'readout') {
      const out = el('output', {}, '');
      readouts.push([out, ctl.value]);
      return el('p', {class: 'lesson-readout'}, el('span', {}, ctl.label), out);
    }
    const comp = componentOf(ctl.type);
    if (!comp) return null;
    if (ctl.kind === 'press') {
      const b = el('button', {class: 'lesson-press'}, ctl.label);
      b.onpointerdown = e => { e.preventDefault(); api.press(comp.id, true); b.classList.add('is-down'); };
      const up = () => { if (b.classList.contains('is-down')) { api.press(comp.id, false); b.classList.remove('is-down'); } };
      b.onpointerup = up; b.onpointerleave = up; b.onpointercancel = up;
      b.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !b.classList.contains('is-down')) { e.preventDefault(); api.press(comp.id, true); b.classList.add('is-down'); } };
      b.onkeyup = e => { if (e.key === ' ' || e.key === 'Enter') up(); };
      return el('div', {class: 'lesson-actions'}, b);
    }
    if (ctl.kind === 'trigger') {
      const b = el('button', {class: 'lesson-press', onclick: () => { api.trigger(comp.id); schedule(); }}, ctl.label);
      return el('div', {class: 'lesson-actions'}, b);
    }
    if (ctl.kind === 'toggle') {
      const b = el('button', {class: 'lesson-press', 'aria-pressed': String(!!comp[ctl.key])}, comp[ctl.key] ? ctl.labelOn : ctl.label);
      b.onclick = () => { api.toggle(comp.id, ctl.key); setTimeout(() => { const now = !!comp[ctl.key]; b.textContent = now ? ctl.labelOn : ctl.label; b.setAttribute('aria-pressed', String(now)); }, 50); schedule(); };
      return el('div', {class: 'lesson-actions'}, b);
    }
    if (ctl.kind === 'select') {
      const sel = el('select', {'aria-label': ctl.label});
      for (const [v, label] of ctl.options) sel.add(new Option(label, String(v)));
      sel.value = String(comp[ctl.key] ?? ctl.options[0][0]);
      sel.onchange = () => { api.setProp(comp.id, ctl.key, +sel.value); schedule(); };
      return el('label', {class: 'lesson-control'}, ctl.label, sel);
    }
    return slider(ctl, comp);
  }
  function slider(ctl, comp) {
    const defaults = {light: 50, position: 50, temperature: 25, magnet: 5, threshold: 10, distance: ctl.type === 'irsensor' ? 30 : 100};
    const value = comp[ctl.key] ?? defaults[ctl.key] ?? ctl.min;
    const out = el('output', {}, `${value}${ctl.unit}`);
    const input = el('input', {type: 'range', min: String(ctl.min), max: String(ctl.max), step: String(ctl.step ?? 1), value: String(value)});
    input.oninput = () => { api.setProp(comp.id, ctl.key, +input.value); out.textContent = `${input.value}${ctl.unit}`; };
    return el('label', {class: 'lesson-control'}, ctl.label, out, input);
  }

  function render() {
    renderOutline();
    statusNode = nextButton = null;
    if (state.mode !== 'lesson') { body.replaceChildren(); return; }
    const r = entry(state.current), L = lesson(), total = L.steps.length;
    $('lesson-panel-title').textContent = `Lesson ${r.number} · ${L.title}`;
    const bar = el('ol', {class: 'lesson-steps', 'aria-hidden': 'true'}, L.steps.map((s, i) => el('li', {class: i < stepIndex() ? 'is-done' : i === stepIndex() ? 'is-current' : ''})));
    if (finished()) {
      const nextId = PLAYABLE[PLAYABLE.indexOf(state.current) + 1];
      body.replaceChildren(
        el('p', {class: 'lesson-step-count'}, 'Lesson complete'), bar,
        el('h2', {tabindex: '-1'}, `${L.title}: done`), el('p', {class: 'lesson-why'}, L.done),
        SCHEMATICS[state.current] ? el('div', {class: 'lesson-actions'}, el('button', {class: 'lesson-summary-button', onclick: openSummary}, 'View circuit summary', el('small', {}, 'schematic · 3D · connections'))) : null,
        el('div', {class: 'lesson-nav'},
          el('button', {onclick: () => goto(total - 1)}, '← Back'),
          nextId ? el('button', {class: 'primary', onclick: () => enterLesson(nextId)}, `Next lesson: ${LESSONS[nextId].title}`) : el('button', {class: 'primary', onclick: enterFree}, 'Open free build')));
      return;
    }
    const s = step();
    readouts = []; checklistNodes = [];
    statusNode = el('p', {class: 'lesson-check', role: 'status', 'aria-live': 'polite'});
    nextButton = el('button', {onclick: () => goto(stepIndex() + 1)}, stepIndex() === total - 1 ? 'Finish' : 'Next →');
    body.replaceChildren(...[
      el('p', {class: 'lesson-step-count'}, `Step ${stepIndex() + 1}`, el('span', {}, `of ${total}`)), bar,
      stepIndex() === 0 ? el('p', {class: 'lesson-goal'}, L.goal) : null,
      el('h2', {tabindex: '-1'}, s.title),
      el('p', {class: 'lesson-why'}, s.why),
      s.do?.length ? el('ol', {class: 'lesson-do'}, s.do.map(d => el('li', {}, d))) : null,
      ...(s.controls || (s.control ? [s.control] : [])).map(control),
      s.checklist ? el('ul', {class: 'lesson-checklist'}, (checklistNodes = s.checklist.map(item => el('li', {}, el('span', {class: 'outline-mark', 'aria-hidden': 'true'}), item.label)))) : null,
      s.actions?.length ? el('div', {class: 'lesson-actions'}, s.actions.map(a => action(a, s))) : null,
      s.solution ? solutionBlock(s) : null,
      statusNode,
      s.hint ? el('details', {class: 'lesson-hint'}, el('summary', {}, 'Need a hint?'), el('p', {}, s.hint)) : null,
      el('div', {class: 'lesson-nav'}, el('button', {disabled: stepIndex() === 0, onclick: () => goto(stepIndex() - 1)}, '← Back'), nextButton)].filter(Boolean));
    lastPass = null;
    renderStatus();
    schedule();
  }

  // ---------- circuit summary: schematic + 3D + connections ----------
  let summary = null;
  function openSummary() {
    const def = SCHEMATICS[state.current];
    if (!def) return;
    closeSummary({quiet: true});
    api.stop();
    const r = entry(state.current), L = lesson(), project = api.getProject();
    const c = lessonContext(project), rows = checkConnections(def, project, c.circuit);
    const {svg} = renderSchematic(def, {title: `Lesson ${r.number}: ${L.title} schematic`});
    const wireColor = keys => project.wires.find(w => !w.inserted && keys.some(k => c.circuit.connected(k, w.a)))?.color;
    const netKeys = keys => {
      if (!keys.length) return [];
      const out = new Set();
      for (const w of project.wires) for (const end of [w.a, w.b]) if (keys.some(k => c.circuit.connected(k, end))) out.add(end);
      for (const comp of project.components) if (comp.type !== 'breadboard') for (const k of keys) if (k.startsWith(comp.id + ':')) out.add(k);
      return [...out];
    };
    const host = el('section', {class: 'circuit-summary', 'aria-label': 'Circuit summary'});
    const okCount = rows.filter(x => x.ok).length;
    const table = el('ol', {class: 'summary-connections'});
    const hot = i => {
      host.querySelectorAll('.is-hot').forEach(n => n.classList.remove('is-hot'));
      if (i === null) { api.highlight([]); api.setCallouts([]); return; }
      host.querySelectorAll(`.sch-net[data-conn="${i}"]`).forEach(n => n.classList.add('is-hot'));
      table.children[i]?.classList.add('is-hot');
      api.highlight(netKeys(rows[i].keys));
      api.setCallouts([]);
    };
    const hotPart = type => {
      host.querySelectorAll('.is-hot').forEach(n => n.classList.remove('is-hot'));
      host.querySelectorAll(`.sch-part[data-part="${type}"]`).forEach(n => n.classList.add('is-hot'));
      const comp = project.components.find(x => x.type === type);
      if (!comp) return;
      api.highlight([]);
      api.setCallouts([{id: comp.id, feature: '*', label: type === 'uno' ? 'Arduino Uno' : (COMPONENT_NAMES[type] || type)}]);
    };
    rows.forEach((row, i) => {
      const swatch = row.builtIn ? null : wireColor(row.keys);
      table.append(el('li', {tabindex: '0', class: row.ok ? 'is-ok' : 'is-missing', onmouseenter: () => hot(i), onfocus: () => hot(i)},
        el('span', {class: 'summary-status', 'aria-label': row.ok ? 'connected' : 'missing'}, row.ok ? '✓' : '!'),
        swatch ? el('span', {class: 'summary-swatch', style: `background:${swatch}`}) : el('span', {class: 'summary-swatch is-none'}),
        el('span', {class: 'summary-label'}, row.label, row.builtIn ? el('small', {}, 'built into the board') : !row.ok ? el('small', {}, 'not found on your bench') : null)));
    });
    table.onmouseleave = () => hot(null);
    const figure = el('figure', {class: 'summary-schematic'});
    figure.innerHTML = svg;
    figure.querySelectorAll('.sch-net').forEach(g => { g.setAttribute('tabindex', '0'); g.addEventListener('mouseenter', () => hot(+g.dataset.conn)); g.addEventListener('focus', () => hot(+g.dataset.conn)); });
    figure.querySelectorAll('.sch-part').forEach(g => g.addEventListener('mouseenter', () => hotPart(g.dataset.part)));
    figure.addEventListener('mouseleave', () => hot(null));
    const download = (kind) => {
      const name = `arduino-lesson-${r.number}-${L.title.toLowerCase().replace(/\W+/g, '-')}`;
      const blob = new Blob([svg], {type: 'image/svg+xml'});
      const save = (b, ext) => { const a = el('a', {href: URL.createObjectURL(b), download: `${name}.${ext}`}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
      if (kind === 'svg') return save(blob, 'svg');
      const img = new Image(), url = URL.createObjectURL(blob);
      img.onload = () => { const cv = document.createElement('canvas'); cv.width = img.width * 2; cv.height = img.height * 2; const ctx = cv.getContext('2d'); ctx.scale(2, 2); ctx.drawImage(img, 0, 0); URL.revokeObjectURL(url); cv.toBlob(b => save(b, 'png')); };
      img.src = url;
    };
    host.append(
      el('header', {class: 'summary-head'},
        el('div', {}, el('p', {class: 'lesson-step-count'}, `Lesson ${r.number} · ${L.title}`), el('h2', {}, 'Circuit summary')),
        el('button', {onclick: () => closeSummary()}, '← Back to lesson')),
      el('p', {class: 'lesson-why'}, 'Your 3D build on the left is this schematic. Point at a part or a wire in either to see it in the other.'),
      figure,
      el('div', {class: 'summary-table-head'}, el('h3', {}, 'Connections'), el('span', {}, `${okCount} of ${rows.length} found on your bench`)),
      table,
      el('div', {class: 'summary-downloads'}, el('button', {onclick: () => download('svg')}, 'Download SVG'), el('button', {onclick: () => download('png')}, 'Download PNG')));
    $('viewer').append(host);
    api.setSummary(true);
    summary = {host, pick: key => {
      const i = rows.findIndex(x => x.keys.some(k => c.circuit.connected(k, key)));
      if (i >= 0) { hot(i); table.children[i].scrollIntoView({block: 'nearest'}); }
    }};
    host.querySelector('h2').setAttribute('tabindex', '-1');
    host.querySelector('h2').focus({preventScroll: true});
  }
  function closeSummary({quiet = false} = {}) {
    if (!summary) return;
    summary.host.remove();
    summary = null;
    api.setSummary(false);
    api.highlight([]); api.setCallouts([]);
    if (!quiet) { applyLayout(); render(); }
  }

  function notify(e) {
    if (e.type === 'pin' && summary) return summary.pick(e.key);
    if (state.mode !== 'lesson') return;
    if (e.type === 'run') runCode = e.code ?? api.getCode();
    // A slider appears once its part exists on the bench.
    if (e.type === 'changed' && step()?.control && !body.querySelector('.lesson-control')) render();
    recordEvent(events, e);
    schedule();
  }

  if (state.mode === 'lesson') enterLesson(isUnlocked(state.current, state.completed) ? state.current : 'blink');
  else { applyLayout(); render(); }
  return {notify, get mode() { return state.mode; }, enterFree, enterLesson};
}
