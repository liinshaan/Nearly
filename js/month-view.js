/**
 * Month tab: calendar, targets and plans of one month.
 */
const weekdayHeader = DAY_LETTERS.map((d) => `<span>${d}</span>`).join('');

const progressInMonth = (g, m) =>
  valueOn(g, isoDate(MONTH_STARTS[m + 1] - 1)) - valueOn(g, isoDate(MONTH_STARTS[m] - 1));

function drawMonth() {
  byId('monthTitle').textContent = formatMonth(shownMonth, YEAR);
  byId('prevMonth').disabled = shownMonth == 0;
  byId('nextMonth').disabled = shownMonth == 11;
  const allPlans = listPlans(),
    todayIndex = dayIndex(today());
  byId('monthCalendar').innerHTML =
    weekdayHeader +
    [...Array(monthLength(shownMonth))]
      .map((_, i) => {
        const d = MONTH_STARTS[shownMonth] + i,
          l = allPlans.filter((plan) => plan.a <= d && plan.z >= d);
        return `<button data-d="${isoDate(d)}" class="${weekdayOf(d) > 4 ? 'w ' : ''}${d == todayIndex ? 't' : ''}" aria-label="${translate('{0}, {1} planes. Añadir plan', formatDate(isoDate(d)), l.length)}" ${i ? '' : `style="grid-column:${weekdayOf(d) + 1}"`}><span>${i + 1}</span>${l
          .slice(0, 3)
          .map(
            (p) =>
              `<span class="chip${p.goal ? ' k' : ''}" data-p="${escapeHtml(p.id)}">${escapeHtml(p.title)}</span>`,
          )
          .join('')}${l.length > 3 ? `<small>+${l.length - 3}</small>` : ''}</button>`;
      })
      .join('');
  byId('monthTargets').innerHTML =
    listGoals()
      .map((goal) => {
        const s = monthlyTarget(goal),
          k = shownMonth - firstMonthOf(goal);
        return `<div class="mg"><p>${escapeHtml(goal.title)}</p><p class="big">${k < 0 ? '–' : formatNumber(s)}</p><p class="soft">${k < 0 ? translate('Empieza en {0}.', MONTHS[firstMonthOf(goal)]) : translate('{0} este mes. Llevas {1}. Al acabar el mes deberías ir por {2}.', escapeHtml(goal.unit), formatNumber(progressInMonth(goal, shownMonth)), formatNumber(goal.start + s * (k + 1)))}</p></div>`;
      })
      .join('') || `<p class="soft">${translate('Añade un propósito en Objetivo.')}</p>`;
  const monthPlans = allPlans
    .filter((plan) => plan.a < MONTH_STARTS[shownMonth + 1] && plan.z >= MONTH_STARTS[shownMonth])
    .filter((p, i, all) => all.findIndex((x) => x.id == p.id) == i);
  byId('monthPlans').innerHTML =
    monthPlans
      .map(
        (p) =>
          `<button data-p="${escapeHtml(p.id)}"><i class="dot${p.goal ? ' k' : ''}"></i><span>${escapeHtml(p.title)}<br><span class="soft">${describeSpan(p)}</span></span></button>`,
      )
      .join('') ||
    `<p class="soft">${translate('Sin planes todavía. Toca un día para añadir uno.')}</p>`;
}

byId('prevMonth').onclick = () => {
  shownMonth--;
  drawCurrentTab();
};

byId('nextMonth').onclick = () => {
  shownMonth++;
  drawCurrentTab();
};

byId('monthCalendar').onclick = (event) => {
  const c = event.target.closest('[data-p]'),
    b = event.target.closest('[data-d]');
  c
    ? openPlanDialog(c.dataset.p, null, null, b?.dataset.d)
    : b && openPlanDialog(null, b.dataset.d);
};

byId('monthPlans').onclick = (event) => {
  const c = event.target.closest('[data-p]');
  c && openPlanDialog(c.dataset.p);
};
