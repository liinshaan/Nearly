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

// With goal.total each result is the total so far (a balance, for example); otherwise results add up
const valueOn = (goal, d) =>
    resultsOf(goal)
      .filter((result) => result.date <= d)
      .reduce((s, result) => (goal.total ? result.value : s + result.value), goal.start),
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
