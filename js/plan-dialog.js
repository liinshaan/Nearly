/**
 * Form to create or edit a plan, including weekly repeats.
 */
let editedPlanId = null;

let planWeekdays = [],
  planOccurrence = '';

const drawWeekdayButtons = () =>
  (byId('planDays').innerHTML = DAY_LETTERS.map(
    (n, i) =>
      `<button type="button" data-i="${i}" aria-label="${WEEKDAYS[i]}" aria-pressed="${planWeekdays.includes(i)}">${n}</button>`,
  ).join(''));

byId('planDays').onclick = (event) => {
  const b = event.target.closest('button');
  if (!b) return;
  const i = +b.dataset.i,
    first = !planWeekdays.length;
  planWeekdays = planWeekdays.includes(i)
    ? planWeekdays.filter((x) => x != i)
    : [...planWeekdays, i];
  if (first && byId('planStart').value == byId('planEnd').value)
    byId('planEnd').value = YEAR + '-12-31';
  drawWeekdayButtons();
  byId('planDays').children[i].focus();
};

byId('skipPlanDay').onclick = () => {
  const plan = getRecord('plans/' + editedPlanId);
  writeRecord(
    'plans/' + editedPlanId,
    { skip: [...(plan.skip || []), planOccurrence] },
    { patch: true, undo: translate('Día quitado del plan') },
  );
  byId('planDialog').close();
};

function openPlanDialog(id, from, to, occurrence) {
  if (!isReady) return;
  const plan = id && getRecord('plans/' + id),
    fallbackDay = isoDate(clamp(dayIndex(today()), 0, DAYS_IN_YEAR - 1));
  editedPlanId = plan ? id : null;
  byId('planDialogTitle').textContent = plan ? translate('Editar plan') : translate('Plan nuevo');
  byId('planTitle').value = plan?.title || '';
  byId('planStart').value = plan?.start || from || fallbackDay;
  byId('planEnd').value = plan?.end || to || from || fallbackDay;
  byId('planGoal').innerHTML =
    `<option value="">${translate('Ninguno')}</option>` +
    listGoals()
      .map((goal) => `<option value="${escapeHtml(goal.id)}">${escapeHtml(goal.title)}</option>`)
      .join('');
  byId('planGoal').value = plan?.goal || '';
  if (byId('planGoal').selectedIndex < 0) byId('planGoal').value = '';
  byId('planHidden').checked = !!plan?.hide;
  byId('deletePlan').hidden = !plan;
  planWeekdays = plan && isWeekly(plan) ? [...plan.days] : [];
  drawWeekdayButtons();
  planOccurrence = occurrence || '';
  byId('skipPlanDay').hidden = !(plan && isWeekly(plan) && occurrence);
  byId('planDialog').showModal();
  byId('planTitle').focus();
}

byId('planForm').onsubmit = (event) => {
  event.preventDefault();
  let a = byId('planStart').value,
    z = byId('planEnd').value,
    t = byId('planTitle').value.trim();
  if (!t) return;
  if (z < a) [a, z] = [z, a];
  if (
    planWeekdays.length &&
    !expandWeekly({ days: planWeekdays, a: dayIndex(a), z: dayIndex(z) }).length
  )
    return showToast(translate('Entre esas fechas no cae ninguno de los días elegidos.'));
  writeRecord(
    'plans/' + (editedPlanId || newId()),
    {
      title: t,
      start: a,
      end: z,
      goal: byId('planGoal').value,
      hide: byId('planHidden').checked,
      ...(planWeekdays.length
        ? {
            days: [...planWeekdays].sort(),
            skip: (editedPlanId && getRecord('plans/' + editedPlanId)?.skip) || [],
          }
        : {}),
    },
    { undo: editedPlanId ? translate('Plan guardado') : translate('Plan añadido') },
  );
  byId('planDialog').close();
};

byId('deletePlan').onclick = () => {
  writeRecord('plans/' + editedPlanId, null, { undo: translate('Plan borrado') });
  byId('planDialog').close();
};

document
  .querySelectorAll('[data-x]')
  .forEach((b) => (b.onclick = () => b.closest('dialog').close()));

document
  .querySelectorAll('[data-new]')
  .forEach(
    (b) =>
      (b.onclick = () =>
        openPlanDialog(null, currentTab == 'mes' ? isoDate(MONTH_STARTS[shownMonth]) : null)),
  );
