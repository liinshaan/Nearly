/**
 * Goals, results, plans and habits, and the progress worked out from them.
 */
let selectedGoalId = '';

// A weekly plan is one record with its weekdays (0 is Monday); here it is spread over the calendar
const isWeekly = (plan) => Array.isArray(plan.days) && plan.days.length > 0;

function expandWeekly(plan) {
  if (!isWeekly(plan)) return [plan];
  const spans = [],
    skipped = new Set(plan.skip || []);
  for (let d = Math.max(0, plan.a); d <= Math.min(DAYS_IN_YEAR - 1, plan.z); d++) {
    if (!plan.days.includes(weekdayOf(d)) || skipped.has(isoDate(d))) continue;
    const l = spans.at(-1);
    if (l && l.z == d - 1) l.z = d;
    else spans.push({ ...plan, a: d, z: d });
  }
  return spans;
}

const describeWeekdays = (days) => {
  const dayNames = [...days]
    .sort()
    .map((i) => WEEKDAYS[i])
    .filter(Boolean);
  return dayNames.length == 7
    ? translate('Cada día')
    : translate(
        'Cada {0}',
        dayNames.length > 1
          ? dayNames.slice(0, -1).join(', ') + (isEnglish ? ' and ' : ' y ') + dayNames.at(-1)
          : dayNames[0],
      );
};

const describeSpan = (plan) =>
  (isWeekly(plan) ? describeWeekdays(plan.days) + ', ' : '') +
  (plan.start == plan.end
    ? formatDate(plan.start)
    : translate('{0} al {1}', formatDate(plan.start), formatDate(plan.end)));

const listGoals = () =>
    [...records.goals].map(([id, g]) => ({ id, ...g })).sort((a, b) => a.order - b.order),
  selectedGoal = () => {
    const l = listGoals();
    return l.find((g) => g.id == selectedGoalId) || l[0];
  },
  listPlans = () =>
    [...records.plans]
      .flatMap(([id, plan]) =>
        expandWeekly({ id, ...plan, a: dayIndex(plan.start), z: dayIndex(plan.end) }),
      )
      .sort((x, y) => x.a - y.a || y.z - x.z || (x.id < y.id ? -1 : 1));

const resultsOf = (g) =>
  [...records.results]
    .map(([id, r]) => ({ id, ...r }))
    .filter((r) => r.goal == g.id)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0)));

// So that 30 times a third is exactly 10
const withoutFloatNoise = (n) => Math.round(n * 1e6) / 1e6;

const addResult = (goal, sum, result) =>
  goal.total && !result.habit ? result.value : sum + result.value;

// With goal.total each result is the total so far (a balance, for example); otherwise results add up
const valueOn = (goal, d) =>
    withoutFloatNoise(
      resultsOf(goal)
        .filter((result) => result.date <= d)
        .reduce((sum, result) => addResult(goal, sum, result), goal.start),
    ),
  currentValue = (g) => valueOn(g, '9999');

// the plan is split equally between the months left
const firstMonthOf = (goal) => goal.month || 0,
  monthlyTarget = (goal) => (goal.target - goal.start) / (12 - firstMonthOf(goal));

const progressOf = (goal) =>
    clamp((currentValue(goal) - goal.start) / (goal.target - goal.start), 0, 1),
  average = (l, f) => (l.length ? l.reduce((s, x) => s + f(x), 0) / l.length : 0);

// the general scene follows the average of all goals
const overallProgress = (l = listGoals()) => average(l, progressOf);

const listHabits = () =>
  [...records.habits].map(([id, h]) => ({ id, ...h })).sort((a, b) => a.order - b.order);

const isHabitDone = (h, d) => !!records.log.get(d.slice(0, 7) + '_' + h)?.[d.slice(8)];

// A habit can move a goal: it adds habit.add every habit.every times it is ticked
const goalOfHabit = (habit) => {
    const goal = habit?.goal && records.goals.get(habit.goal);
    return goal && habit.add > 0 && habit.every > 0 ? { id: habit.goal, ...goal } : null;
  },
  habitsOfGoal = (goalId) => listHabits().filter((habit) => goalOfHabit(habit)?.id == goalId),
  amountPerTick = (habit, goal) =>
    (habit.add / habit.every) * Math.sign(goal.target - goal.start || 1);

// Each ticked day is one result with a fixed id, so two devices never count it twice
const habitResultPath = (habitId, day) => 'results/h-' + habitId + '-' + day,
  isDayOfYear = (day) => day >= PREVIOUS_DECEMBER + '-01' && day <= YEAR + '-12-31';

const tickHabit = (habitId, day, done) =>
  writeRecord('log/' + day.slice(0, 7) + '_' + habitId, { [day.slice(8)]: done }, { patch: true });

const habitResult = (habitId, goal, value, day, note = '') => ({
  goal: goal.id,
  value,
  date: day,
  note,
  habit: habitId,
  ts: Date.now(),
});

function setHabitDone(habitId, day, done) {
  if (!isReady) return showToast(translate('Tus datos todavía se están abriendo.'));
  const path = habitResultPath(habitId, day),
    previous = getRecord(path),
    habit = getRecord('habits/' + habitId),
    goal = goalOfHabit(habit);
  tickHabit(habitId, day, done);
  let message = '';
  if (done && goal && !previous && isDayOfYear(day)) {
    const value = amountPerTick(habit, goal);
    writeRecord(path, habitResult(habitId, goal, value, day));
    message = translate('{0} en «{1}»', signedAmount(value, goal), goal.title);
  } else if (!done && previous) {
    writeRecord(path, null);
    message = translate('Desmarcado. Ya no suma.');
  }
  if (!message) return '';
  undoStack.push(() => {
    tickHabit(habitId, day, !done);
    writeRecord(path, previous ?? null);
  });
  showToast(message, true);
  return message;
}

// A result typed by hand also ticks the habit, when the goal has exactly one and that day was empty
function logResult(goal, value, day, note = '') {
  const linked = habitsOfGoal(goal.id),
    habit = linked.length == 1 && !goal.total ? linked[0] : null,
    path = habit && habitResultPath(habit.id, day);
  if (!habit || isHabitDone(habit.id, day) || getRecord(path))
    return writeRecord(
      'results/' + newId(),
      { goal: goal.id, value, date: day, note, ts: Date.now() },
      { undo: translate('Registrado. Ya estás más cerca.') },
    );
  tickHabit(habit.id, day, true);
  writeRecord(path, habitResult(habit.id, goal, value, day, note));
  undoStack.push(() => {
    tickHabit(habit.id, day, false);
    writeRecord(path, null);
  });
  showToast(translate('Registrado, y «{0}» marcado.', habit.name), true);
}

const SINGULAR = {
  [translate('horas')]: translate('hora'),
  [translate('libros')]: translate('libro'),
  [translate('páginas')]: translate('página'),
  [translate('kilómetros')]: translate('kilómetro'),
  [translate('euros')]: translate('euro'),
  [translate('días')]: translate('día'),
};

const withUnit = (n, goal) =>
    formatNumber(n) + ' ' + (Math.abs(n) == 1 ? SINGULAR[goal.unit] || goal.unit : goal.unit),
  signedAmount = (n, goal) => (n > 0 ? '+' : '') + withUnit(n, goal),
  habitRate = (habit, goal) => {
    const amount = signedAmount(habit.add * Math.sign(goal.target - goal.start || 1), goal);
    return habit.every == 1
      ? translate('{0} cada vez', amount)
      : translate('{0} cada {1} veces', amount, formatNumber(habit.every));
  };

let currentTab = 'ano',
  shownMonth = monthOf(clamp(dayIndex(today()), 0, DAYS_IN_YEAR - 1)),
  shownHabitDay = today(),
  shownHabitMonth =
    shownHabitDay < PREVIOUS_DECEMBER
      ? PREVIOUS_DECEMBER
      : shownHabitDay > YEAR + '-12-31'
        ? YEAR + '-12'
        : shownHabitDay.slice(0, 7),
  habitFilter = '',
  paintFrame = 0,
  isDragging = false,
  editedResultId = null;

function schedulePaint() {
  refreshWidgetSoon();
  if (isDragging || paintFrame) return;
  paintFrame = requestAnimationFrame(() => {
    paintFrame = 0;
    drawCurrentTab();
  });
}

function drawCurrentTab() {
  applyAppearance();
  ({
    ano: drawYear,
    mes: drawMonth,
    objetivo: drawGoal,
    tablero: drawBoard,
    habitos: drawHabits,
    amigos: drawFriends,
  })[currentTab]();
  document
    .querySelectorAll('main button.go,[data-new],#openSettings,#addImage')
    .forEach((b) => (b.disabled = !isReady));
}

function applyRoute() {
  const h = location.hash.slice(1);
  currentTab = ['ano', 'mes', 'objetivo', 'tablero', 'habitos', 'amigos'].includes(h) ? h : 'ano';
  document.querySelectorAll('main>section').forEach((s) => (s.hidden = s.id != 's-' + currentTab));
  document
    .querySelectorAll('nav a')
    .forEach((a) =>
      a.hash == '#' + currentTab
        ? a.setAttribute('aria-current', 'page')
        : a.removeAttribute('aria-current'),
    );
  drawCurrentTab();
}

addEventListener('hashchange', applyRoute);
