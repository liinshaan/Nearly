/**
 * Habits tab: today's tiles and the monthly calendar.
 */
const TICK_ICON =
  '<svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12"/><path d="M8 14.500l4 4 8-9"/></svg>';

function drawHabits() {
  const allHabits = listHabits(),
    shownIndex = dayIndex(shownHabitDay),
    todayIndex = dayIndex(today());
  byId('habitDayTitle').textContent =
    (shownIndex == todayIndex ? translate('Hoy') + ', ' : '') +
    WEEKDAYS[weekdayOf(shownIndex)] +
    ' ' +
    formatDate(shownHabitDay);
  byId('habitDayTitle').textContent = capitalize(byId('habitDayTitle').textContent);
  byId('habitNextDay').disabled = shownIndex >= todayIndex;
  byId('habitToday').disabled = shownIndex == todayIndex;
  const monday = shownIndex - weekdayOf(shownIndex);
  byId('habitTiles').innerHTML =
    allHabits
      .map((habit) => {
        let w = 0;
        for (let i = 0; i < 7; i++) w += isHabitDone(habit.id, isoDate(monday + i));
        const goal = goalOfHabit(habit),
          m = habit.min
            ? habit.max && habit.max != habit.min
              ? habit.min + '-' + habit.max
              : habit.min
            : '';
        return `<button class="hb" data-h="${escapeHtml(habit.id)}" aria-pressed="${isHabitDone(habit.id, shownHabitDay)}">${TICK_ICON}<strong>${escapeHtml(habit.name)}</strong><span>${m ? translate('{0} de {1} esta semana', w, m) : translate('{0} esta semana', w)}</span>${goal ? `<em>${escapeHtml(habitRate(habit, goal))}</em>` : ''}</button>`;
      })
      .join('') ||
    (isReady ? `<p class="soft">${translate('Añade tus hábitos en Ajustes.')}</p>` : '');
  drawHabitLinks(allHabits);
  const [year, month] = shownHabitMonth.split('-').map(Number),
    days = new Date(year, month, 0).getDate(),
    firstDay = dayIndex(shownHabitMonth + '-01');
  byId('habitMonthTitle').textContent = formatMonth(month - 1, year);
  byId('habitPrevMonth').disabled = shownHabitMonth <= PREVIOUS_DECEMBER;
  byId('habitNextMonth').disabled = shownHabitMonth >= YEAR + '-12';
  if (habitFilter && !allHabits.some((h) => h.id == habitFilter)) habitFilter = '';
  const countDone = (h) => {
    let c = 0;
    for (let i = 0; i < days; i++) c += isHabitDone(h, isoDate(firstDay + i));
    return c;
  };
  byId('habitFilters').innerHTML =
    `<button data-f="" aria-pressed="${!habitFilter}">${translate('Todos')}</button>` +
    allHabits
      .map(
        (habit) =>
          `<button data-f="${escapeHtml(habit.id)}" aria-pressed="${habitFilter == habit.id}">${escapeHtml(habit.name)} <b>${countDone(habit.id)}</b></button>`,
      )
      .join('');
  byId('habitCalendar').innerHTML =
    weekdayHeader +
    [...Array(days)]
      .map((_, i) => {
        const d = isoDate(firstDay + i),
          k = allHabits.filter((h) => isHabitDone(h.id, d));
        return `<button data-d="${d}" ${firstDay + i > todayIndex ? 'disabled' : ''} class="${firstDay + i == todayIndex ? 't ' : ''}${d == shownHabitDay ? 'on ' : ''}${habitFilter && isHabitDone(habitFilter, d) ? 'f' : ''}" aria-label="${formatDate(d)}: ${escapeHtml(k.map((habit) => habit.name).join(', ') || translate('nada marcado'))}" ${i ? '' : `style="grid-column:${weekdayOf(firstDay) + 1}"`}><span>${i + 1}</span>${habitFilter ? '' : `<span class="m">${allHabits.map((habit) => `<i class="${isHabitDone(habit.id, d) ? 'd' : ''}" title="${escapeHtml(habit.name)}"></i>`).join('')}</span>`}</button>`;
      })
      .join('');
}

byId('habitTiles').onclick = (event) => {
  const b = event.target.closest('[data-h]');
  if (!b) return;
  setHabitDone(b.dataset.h, shownHabitDay, !isHabitDone(b.dataset.h, shownHabitDay));
  navigator.vibrate?.(15);
};

const showHabitDay = (d) => {
  shownHabitDay = d;
  shownHabitMonth = d.slice(0, 7);
  shownHabitMonth =
    shownHabitMonth < PREVIOUS_DECEMBER
      ? PREVIOUS_DECEMBER
      : shownHabitMonth > YEAR + '-12'
        ? YEAR + '-12'
        : shownHabitMonth;
  drawCurrentTab();
};

byId('habitPrevDay').onclick = () => showHabitDay(isoDate(dayIndex(shownHabitDay) - 1));

byId('habitNextDay').onclick = () => showHabitDay(isoDate(dayIndex(shownHabitDay) + 1));

byId('habitToday').onclick = () => showHabitDay(today());

const stepHabitMonth = (k) => {
  let [y, m] = shownHabitMonth.split('-').map(Number);
  m += k;
  if (m < 1) {
    m = 12;
    y--;
  }
  if (m > 12) {
    m = 1;
    y++;
  }
  shownHabitMonth = y + '-' + pad2(m);
  drawCurrentTab();
};

byId('habitPrevMonth').onclick = () => stepHabitMonth(-1);

byId('habitNextMonth').onclick = () => stepHabitMonth(1);

byId('habitFilters').onclick = (event) => {
  const b = event.target.closest('[data-f]');
  if (b) {
    habitFilter = b.dataset.f;
    drawCurrentTab();
  }
};

byId('habitCalendar').onclick = (event) => {
  const b = event.target.closest('[data-d]');
  if (b) {
    shownHabitDay = b.dataset.d;
    drawCurrentTab();
    scrollTo({ top: 0, behavior: 'smooth' });
  }
};
