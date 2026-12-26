/**
 * Connects habits with goals: ticking the habit adds to the goal, with nothing else to type.
 */

// What one tick usually adds, by unit: [amount, every how many times]
const USUAL_RATES = {
  [translate('horas')]: [
    [1, 1],
    [0.5, 1],
    [2, 1],
  ],
  [translate('libros')]: [
    [1, 20],
    [1, 10],
    [1, 30],
  ],
  [translate('páginas')]: [
    [20, 1],
    [10, 1],
    [30, 1],
  ],
  [translate('kilómetros')]: [
    [5, 1],
    [3, 1],
    [10, 1],
  ],
  [translate('euros')]: [
    [10, 1],
    [5, 1],
    [20, 1],
  ],
};

const usualRates = (unit) => USUAL_RATES[unit] || [[1, 1]],
  rateIdeas = (unit) =>
    usualRates(unit).map(([add, every]) =>
      every == 1
        ? numberForInput(add)
        : translate('{0} cada {1} veces', numberForInput(add), numberForInput(every)),
    );

// Understands "1", "1,5" and "1 cada 20 veces"
function parseRate(text) {
  const parts = String(text ?? '').split(/cada|every|\//i),
    add = parseNumber(parts[0]),
    every = parts.length > 1 ? parseNumber(parts[1]) : 1;
  return add > 0 && every > 0 && parts.length < 3 ? { add, every } : null;
}

// Words that usually belong together, so that a connection can be suggested
const RELATED_WORDS = [
  ['leer', 'lect', 'libr', 'read', 'book'],
  ['estu', 'exam', 'idio', 'ingl', 'curs', 'cert', 'apre', 'stud', 'lang', 'lear', 'engl', 'cour'],
  ['corr', 'ejer', 'gimn', 'gym', 'entr', 'depo', 'run', 'runn', 'exer', 'work'],
  ['ahor', 'dine', 'euro', 'save', 'savi', 'mone'],
  ['medi'],
  ['escr', 'writ'],
];

const wordRoots = (text) =>
  (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .match(/[a-z]{3,}/g) || []
  ).map((word) => word.slice(0, 4));

function areRelated(textA, textB) {
  const [a, b] = [wordRoots(textA), wordRoots(textB)],
    share = (group, roots) => group.some((root) => roots.includes(root));
  return RELATED_WORDS.some((group) => share(group, a) && share(group, b));
}

const suggestedGoal = (habit) =>
  listGoals().find((goal) => areRelated(habit.name, goal.title + ' ' + goal.unit));

// Usual habits, with the ones that fit this goal first
const habitIdeasFor = (goalTitle) =>
  [...HABIT_IDEAS].sort((x, y) => areRelated(y, goalTitle) - areRelated(x, goalTitle));

function connectHabitByName(name, goalId, goalTitle, rate) {
  const same = listHabits().find((habit) => habit.name.toLowerCase() == name.toLowerCase()),
    isTaken = same && goalOfHabit(same);
  if (same && !isTaken) {
    const { id, ...habit } = same;
    return writeRecord('habits/' + id, { ...habit, goal: goalId, ...rate });
  }
  writeRecord('habits/' + newId(), {
    name: (isTaken ? name + ': ' + goalTitle : name).slice(0, 40),
    min: 0,
    max: 0,
    order: listHabits().length,
    goal: goalId,
    ...rate,
  });
}

function drawHabitLinks(allHabits) {
  const box = byId('habitLinks');
  box.hidden = !allHabits.length || !listGoals().length;
  if (box.hidden || box.contains(document.activeElement?.closest('input'))) return;
  box.innerHTML =
    `<h3>${translate('Lo que suma cada hábito')}</h3>` +
    allHabits
      .map((habit) => {
        const goal = goalOfHabit(habit),
          suggestion = !goal && suggestedGoal(habit),
          result = getRecord(habitResultPath(habit.id, shownHabitDay)),
          resultGoal = result && getRecord('goals/' + result.goal),
          about = goal
            ? translate('Avanza «{0}»: {1}', goal.title, habitRate(habit, goal))
            : suggestion
              ? translate('Parece parte de «{0}».', suggestion.title)
              : translate('No suma a ningún propósito.');
        return `<div class="link-row"><p><b>${escapeHtml(habit.name)}</b><br><span class="soft">${escapeHtml(about)}</span></p>${
          resultGoal
            ? `<label><input data-amount="${escapeHtml(habit.id)}" inputmode="decimal" autocomplete="off" value="${escapeHtml(numberForInput(Math.round(result.value * 1000) / 1000))}" aria-label="${escapeHtml(translate('Lo que ha sumado {0} ese día', habit.name))}">${escapeHtml(resultGoal.unit)}</label>`
            : ''
        }<button data-link="${escapeHtml(habit.id)}"${suggestion ? ` data-goal="${escapeHtml(suggestion.id)}"` : ''}>${goal ? translate('Cambiar') : translate('Conectar')}</button></div>`;
      })
      .join('');
}

byId('habitLinks').onclick = (event) => {
  const b = event.target.closest('[data-link]');
  if (b) openLinkDialog(b.dataset.link, b.dataset.goal);
};

// The amount of one day can be corrected without changing the habit
byId('habitLinks').onchange = (event) => {
  const input = event.target,
    path = habitResultPath(input.dataset.amount, shownHabitDay),
    result = getRecord(path),
    value = parseNumber(input.value);
  input.blur();
  if (!result) return;
  if (!value) showToast(translate('Escribe un número, por ejemplo 1,5.'));
  else writeRecord(path, { ...result, value }, { undo: translate('Resultado corregido') });
  schedulePaint();
};

function drawGoalHabits(goal) {
  const day = today();
  byId('goalHabits').innerHTML =
    `<h3>${translate('Hábitos que lo hacen avanzar')}</h3>` +
    (habitsOfGoal(goal.id)
      .map((habit) => {
        const done = isHabitDone(habit.id, day);
        return `<div class="link-row"><p><b>${escapeHtml(habit.name)}</b><br><span class="soft">${escapeHtml(habitRate(habit, goal))}</span></p><button class="tick" data-tick="${escapeHtml(habit.id)}" aria-pressed="${done}">${done ? '✓ ' : ''}${escapeHtml(translate('{0} de hoy', habit.name))}</button><button data-link="${escapeHtml(habit.id)}">${translate('Cambiar')}</button></div>`;
      })
      .join('') ||
      `<p class="soft" style="margin:6px 0 12px">${translate('Conecta un hábito y no tendrás que anotar cada resultado a mano.')}</p>`) +
    `<button data-link="">${translate('Conectar un hábito')}</button>`;
}

byId('goalHabits').onclick = (event) => {
  const b = event.target.closest('button');
  if (!b) return;
  if (b.dataset.tick)
    return setHabitDone(b.dataset.tick, today(), !isHabitDone(b.dataset.tick, today()));
  openLinkDialog(b.dataset.link, selectedGoal().id);
};

// Ticked days that have not added anything yet
function uncountedDays(habitId) {
  const days = [];
  for (const [key, month] of records.log)
    if (key.slice(8) == habitId)
      for (const day in month) {
        const date = key.slice(0, 7) + '-' + day;
        if (month[day] && isDayOfYear(date) && !getRecord(habitResultPath(habitId, date)))
          days.push(date);
      }
  return days;
}

function openLinkDialog(habitId, goalId) {
  const allHabits = listHabits(),
    linkedGoal = goalOfHabit(getRecord('habits/' + habitId));
  if (!habitId) {
    const free = allHabits.filter((habit) => !goalOfHabit(habit));
    habitId = free.find((habit) => suggestedGoal(habit)?.id == goalId)?.id || '';
  }
  byId('linkHabit').innerHTML =
    allHabits
      .map((habit) => `<option value="${escapeHtml(habit.id)}">${escapeHtml(habit.name)}</option>`)
      .join('') + `<option value="">${translate('Hábito nuevo')}</option>`;
  byId('linkHabit').value = habitId;
  byId('linkName').value = '';
  byId('linkGoal').innerHTML = listGoals()
    .map((goal) => `<option value="${escapeHtml(goal.id)}">${escapeHtml(goal.title)}</option>`)
    .join('');
  byId('linkGoal').value = linkedGoal?.id || goalId || listGoals()[0].id;
  byId('linkPast').checked = false;
  fillRate();
  byId('linkDialog').showModal();
}

// Starts from the rate of the habit, or from the usual one for that unit
function fillRate() {
  const habit = getRecord('habits/' + byId('linkHabit').value),
    goal = getRecord('goals/' + byId('linkGoal').value),
    [add, every] =
      goalOfHabit(habit)?.id == byId('linkGoal').value
        ? [habit.add, habit.every]
        : usualRates(goal.unit)[0];
  byId('linkAdd').value = numberForInput(add);
  byId('linkEvery').value = numberForInput(every);
  drawLinkPreview();
}

function linkFormValues() {
  const add = parseNumber(byId('linkAdd').value),
    every = parseNumber(byId('linkEvery').value);
  return add > 0 && every > 0 ? { add, every } : null;
}

function drawLinkPreview() {
  const habitId = byId('linkHabit').value,
    goalId = byId('linkGoal').value,
    goal = getRecord('goals/' + goalId),
    rate = linkFormValues(),
    past = habitId ? uncountedDays(habitId).length : 0;
  byId('linkNameField').hidden = !!habitId;
  byId('linkAddLabel').textContent = translate(
    goal.target > goal.start ? 'Suma ({0})' : 'Resta ({0})',
    goal.unit,
  );
  byId('unlinkHabit').hidden = !goalOfHabit(getRecord('habits/' + habitId));
  byId('linkPastField').hidden = !past;
  byId('linkPastText').textContent = translate(
    'Sumar también los días que ya marqué ({0}). Déjalo vacío si ya los anotaste a mano.',
    past,
  );
  byId('linkPreview').hidden = !rate;
  if (!rate) return;
  const perTick = amountPerTick(rate, goal),
    left = (goal.target - currentValue({ id: goalId, ...goal })) / perTick,
    daysLeft = DAYS_IN_YEAR - clamp(dayIndex(today()), 0, DAYS_IN_YEAR - 1),
    perWeek = Math.ceil(((left / daysLeft) * 7).toFixed(4));
  byId('linkPreview').textContent = [
    translate('Cada vez que lo marques: {0}.', signedAmount(perTick, goal)),
    rate.every > 1 && translate('Es un cálculo aproximado; puedes corregirlo en Objetivo.'),
    left > 0 &&
      (perWeek > 7
        ? translate('Aunque lo marques todos los días, no basta para llegar a tu meta.')
        : perWeek == 1
          ? translate('Para llegar a tu meta: más o menos una vez por semana.')
          : translate('Para llegar a tu meta: unas {0} veces por semana.', perWeek)),
  ]
    .filter(Boolean)
    .join(' ');
}

byId('linkHabit').onchange = byId('linkGoal').onchange = fillRate;

byId('linkAdd').oninput = byId('linkEvery').oninput = drawLinkPreview;

byId('linkForm').onsubmit = (event) => {
  event.preventDefault();
  const rate = linkFormValues(),
    goalId = byId('linkGoal').value,
    habitId = byId('linkHabit').value || newId(),
    previous = getRecord('habits/' + habitId),
    name = previous?.name || byId('linkName').value.trim();
  if (!name) return showToast(translate('Escribe un nombre para el hábito.'));
  if (!rate) return showToast(translate('Las dos cantidades tienen que ser mayores que cero.'));
  const habit = {
      min: 0,
      max: 0,
      order: listHabits().length,
      ...previous,
      name,
      goal: goalId,
      ...rate,
    },
    goal = { id: goalId, ...getRecord('goals/' + goalId) },
    past = byId('linkPast').checked && previous ? uncountedDays(habitId) : [];
  writeRecord('habits/' + habitId, habit);
  past.forEach((day) =>
    writeRecord(
      habitResultPath(habitId, day),
      habitResult(habitId, goal, amountPerTick(rate, goal), day),
    ),
  );
  undoStack.push(() => {
    past.forEach((day) => writeRecord(habitResultPath(habitId, day), null));
    writeRecord('habits/' + habitId, previous ?? null);
  });
  showToast(translate('Conectado. Al marcar «{0}» avanza «{1}».', name, goal.title), true);
  byId('linkDialog').close();
};

byId('unlinkHabit').onclick = () => {
  const path = 'habits/' + byId('linkHabit').value,
    { goal, add, every, ...habit } = getRecord(path);
  writeRecord(path, habit, { undo: translate('Desconectado. Lo que ya sumó se queda.') });
  byId('linkDialog').close();
};
