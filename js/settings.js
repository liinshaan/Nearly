/**
 * Appearance, habits, year, backup and restore.
 */
const EYE_ICON =
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="no" d="M4 20L20 4"/></svg>';

let removedHabits = [],
  eraseClicks = 0;

const habitRow = (habit = {}) =>
  `<div class="hr" data-i="${escapeHtml(habit.id || '')}"><input aria-label="${translate('Hábito')}" maxlength="40" value="${escapeHtml(habit.name)}"><input aria-label="${translate('Mínimo por semana')}" inputmode="numeric" value="${escapeHtml(habit.min)}"><input aria-label="${translate('Máximo por semana')}" inputmode="numeric" value="${escapeHtml(habit.max)}"><button type="button" class="eye" aria-pressed="${!habit.hide}" aria-label="${translate('Lo ven mis amigos')}">${EYE_ICON}</button><button type="button" class="del" aria-label="${translate('Quitar hábito')}">×</button></div>`;

byId('openSettings').onclick = () => {
  drawAccount();
  removedHabits = [];
  eraseClicks = 0;
  byId('eraseYear').textContent = translate('Borrar todo este año');
  byId('settingsYear').value = YEAR;
  byId('habitRows').innerHTML = listHabits().map(habitRow).join('');
  const l = appearance();
  byId('scenePicker').innerHTML = SCENE_KINDS.map(
    (k) =>
      `<button type="button" data-k="${k}" aria-pressed="${k == l.scene}"><svg class="scene" aria-hidden="true"></svg>${SCENE_NAMES[k]}</button>`,
  ).join('');
  byId('accentSelect').innerHTML = [
    ['red', 'Rojo'],
    ['blue', 'Azul'],
    ['violet', 'Violeta'],
    ['green', 'Verde'],
    ['pink', 'Rosa'],
  ]
    .map(([v, n]) => `<option value="${v}">${translate(n)}</option>`)
    .join('');
  byId('accentSelect').value = ACCENTS[l.color] ? l.color : 'red';
  byId('modeSelect').innerHTML = [
    ['', 'Automático'],
    ['light', 'Claro'],
    ['dark', 'Oscuro'],
  ]
    .map(([v, n]) => `<option value="${v}">${translate(n)}</option>`)
    .join('');
  byId('modeSelect').value = ['light', 'dark'].includes(l.mode) ? l.mode : '';
  byId('settingsDialog').showModal();
  byId('scenePicker')
    .querySelectorAll('svg')
    .forEach((s, i) => drawScene(s, { kind: SCENE_KINDS[i], bare: 1, marks: [] }, 0.72));
};

byId('scenePicker').onclick = (event) => {
  const b = event.target.closest('button');
  if (!b) return;
  byId('scenePicker')
    .querySelectorAll('button')
    .forEach((x) => x.setAttribute('aria-pressed', x == b));
  writeRecord('meta/look', { ...appearance(), scene: b.dataset.k });
};

byId('accentSelect').onchange = byId('modeSelect').onchange = () =>
  writeRecord('meta/look', {
    ...appearance(),
    color: byId('accentSelect').value,
    mode: byId('modeSelect').value,
  });

byId('addHabit').onclick = () => {
  byId('habitRows').insertAdjacentHTML('beforeend', habitRow());
  byId('habitRows').lastChild.firstChild.focus();
};

byId('habitRows').onclick = (event) => {
  const b = event.target.closest('button');
  if (b?.className == 'eye')
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') != 'true');
  else if (b) {
    const r = b.parentNode;
    if (r.dataset.i) removedHabits.push(r.dataset.i);
    r.remove();
  }
};

byId('settingsForm').onsubmit = (event) => {
  event.preventDefault();
  const y = +byId('settingsYear').value;
  if (!(y >= 2000 && y <= 2100)) return showToast(translate('Escribe un año entre 2000 y 2100.'));
  removedHabits.forEach((i) =>
    writeRecord('habits/' + i, null, { undo: translate('Hábito quitado') }),
  );
  [...byId('habitRows').children].forEach((r, k) => {
    const [n, a, b] = [...r.querySelectorAll('input')].map((x) => x.value.trim());
    if (n) {
      const lo = clamp(parseInt(a) || 0, 0, 7),
        hi = clamp(parseInt(b) || 0, 0, 7);
      writeRecord('habits/' + (r.dataset.i || newId()), {
        ...getRecord('habits/' + r.dataset.i),
        name: n,
        min: lo || hi,
        max: Math.max(lo, hi),
        order: k,
        hide: r.querySelector('.eye').getAttribute('aria-pressed') == 'false',
      });
    }
  });
  byId('settingsDialog').close();
  if (y != YEAR) switchYear(y);
};

// Each year has its own data
const switchYear = async (y) => {
  await saveRecords();
  prefs.set('nearly-year', y);
  location.reload();
};

byId('eraseYear').onclick = () => {
  if (!eraseClicks++) {
    byId('eraseYear').textContent = translate('Pulsa otra vez para borrar {0}', YEAR);
    return;
  }
  listPaths().forEach((p) => {
    if (p.startsWith('log/')) {
      const [, i, d] = p.split('/');
      records.log.set(i, { ...records.log.get(i), [d]: false });
    } else {
      const [c, i] = splitPath(p);
      records[c].delete(i);
    }
    markChanged(p);
  });
  undoStack.length = 0;
  saveRecords();
  byId('settingsDialog').close();
  schedulePaint();
  startQuestions();
};

byId('exportData').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ app: 'nearly', year: YEAR, data: exportRecords() })], {
      type: 'application/json',
    }),
  );
  a.download = 'nearly-' + YEAR + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

const isNumber = (v) => typeof v == 'number' && isFinite(v),
  isText = (v) => typeof v == 'string',
  isDate = (v) => isText(v) && /^\d{4}-\d\d-\d\d$/.test(v);

const VALIDATORS = {
  goals: (v) =>
    isText(v.title) &&
    isText(v.unit) &&
    isNumber(v.start) &&
    isNumber(v.target) &&
    v.start != v.target,
  meta: (v) => true,
  habits: (v) => isText(v.name),
  log: (v) => true,
  plans: (v) => isText(v.title) && isDate(v.start) && isDate(v.end),
  results: (v) => isNumber(v.value) && isDate(v.date),
  board: (v) => isNumber(v.x) && isNumber(v.y) && isNumber(v.w),
};

byId('importData').onclick = () => byId('importFile').click();

byId('importFile').onchange = async (event) => {
  const f = event.target.files[0];
  event.target.value = '';
  try {
    const j = JSON.parse(await f.text());
    if (!['nearly', 'despegue'].includes(j.app) || !(j.year >= 2000 && j.year <= 2100)) throw 0;
    const d = Object.fromEntries(
      COLLECTIONS.map((c) => [
        c,
        (Array.isArray(j.data[c]) ? j.data[c] : []).filter(
          (x) =>
            Array.isArray(x) &&
            /^[\w-]{1,80}$/.test(x[0]) &&
            x[1] &&
            typeof x[1] == 'object' &&
            VALIDATORS[c](x[1]),
        ),
      ]),
    );
    if (j.year != YEAR) {
      await request(
        yearStore('readwrite').put({ ...d, _s: { ...emptySyncState(), q: [], imp: 1 } }, j.year),
      );
      prefs.set('nearly-year', j.year);
      return location.reload();
    }
    const was = listPaths();
    loadRecords(d);
    new Set([...was, ...listPaths()]).forEach(markChanged);
    undoStack.length = 0;
    await saveRecords();
    byId('settingsDialog').close();
    schedulePaint();
    showToast(translate('Copia recuperada.'));
  } catch {
    showToast(translate('Ese archivo no es una copia de Nearly.'));
  }
};
