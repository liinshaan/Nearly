/**
 * Year tab: 365 days in one grid, with drag to create, move and stretch plans.
 */
let selection = null;

function drawYear(ghost) {
  drawYearScene();
  const todayIndex = dayIndex(today()),
    visiblePlans = listPlans().map((plan) =>
      ghost && ghost.id == plan.id ? { ...plan, ...ghost } : plan,
    );
  byId('yearGrid').innerHTML =
    `<div class="yr"><span></span><div class="days yh" style="height:18px;cursor:default">${[...Array(31)].map((_, i) => `<span class="${i % 5 == 0 ? 'm' : ''}">${i + 1}</span>`).join('')}</div></div>` +
    MONTHS.map((m, k) => {
      const lanes = [],
        segs = [];
      visiblePlans.forEach((plan) => {
        const a = Math.max(plan.a, MONTH_STARTS[k]),
          z = Math.min(plan.z, MONTH_STARTS[k + 1] - 1);
        if (a > z) return;
        let l = lanes.findIndex((e) => e < a);
        if (l < 0) l = lanes.length;
        lanes[l] = z;
        segs.push({ p: plan, a, z, l });
      });
      const n = lanes.length || 1;
      return `<div class="yr"><span>${capitalize(m.slice(0, 3))}</span><div class="days" data-m="${k}">${[
        ...Array(monthLength(k)),
      ]
        .map((_, i) => {
          const d = MONTH_STARTS[k] + i;
          return `<i class="${weekdayOf(d) > 4 ? 'w ' : ''}${d == todayIndex ? 't ' : ''}${selection && d >= selection[0] && d <= selection[1] ? 'sel' : ''}"></i>`;
        })
        .join(
          '',
        )}${segs.map(({ p: plan, a, z, l }) => `<button class="pl${plan.goal ? ' k' : ''}${isWeekly(plan) ? ' rp' : ''}${ghost?.id == plan.id ? ' drag' : ''}" data-p="${escapeHtml(plan.id)}" title="${escapeHtml(plan.title)}" aria-label="${escapeHtml(translate('{0}, del {1} al {2}', plan.title, formatDate(isoDate(plan.a)), formatDate(isoDate(plan.z))))}" style="left:${((a - MONTH_STARTS[k]) / 31) * 100}%;width:calc(${((z - a + 1) / 31) * 100}% - 2px);top:calc(3px + ${l}*(100% - 6px)/${n});height:calc((100% - 6px)/${n} - ${n > 1 ? 1 : 0}px)">${n < 3 ? escapeHtml(plan.title) : ''}${z == plan.z && !isWeekly(plan) ? '<b></b>' : ''}</button>`).join('')}</div></div>`;
    }).join('');
}

const yearGrid = byId('yearGrid');

function dayFromPointer(event) {
  const rows = [...yearGrid.querySelectorAll('[data-m]')];
  let row = rows[0],
    nearest = 1e9;
  rows.forEach((x) => {
    const b = x.getBoundingClientRect(),
      d = Math.abs(event.clientY - (b.top + b.height / 2));
    if (d < nearest) {
      nearest = d;
      row = x;
    }
  });
  const box = row.getBoundingClientRect(),
    month = +row.dataset.m;
  return (
    MONTH_STARTS[month] +
    clamp(Math.floor(((event.clientX - box.left) / box.width) * 31), 0, monthLength(month) - 1)
  );
}

yearGrid.addEventListener('pointerdown', (event) => {
  if (event.button || !isReady || !event.target.closest('[data-m]')) return;
  const el = event.target.closest('.pl'),
    d0 = dayFromPointer(event),
    plan = el && listPlans().find((plan) => plan.id == el.dataset.p),
    grow = event.target.tagName == 'B';
  if (!plan) event.preventDefault();
  isDragging = true;
  let g = null,
    last = d0;
  if (!plan) {
    selection = [d0, d0];
    drawYear();
  }
  const mv = (v) => {
    const d = dayFromPointer(v);
    if (d == last || (plan && isWeekly(plan))) return;
    last = d;
    if (!plan) {
      selection = [Math.min(d0, d), Math.max(d0, d)];
      drawYear();
    } else {
      if (grow) g = { id: plan.id, a: plan.a, z: Math.max(plan.a, d) };
      else {
        const s = clamp(d - d0, -plan.a, DAYS_IN_YEAR - 1 - plan.z);
        g = { id: plan.id, a: plan.a + s, z: plan.z + s };
      }
      drawYear(g);
    }
  };
  const up = (v) => {
    removeEventListener('pointermove', mv);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    isDragging = false;
    const s = selection;
    selection = null;
    if (v.type == 'pointercancel') return drawYear();
    if (!plan) {
      drawYear();
      openPlanDialog(null, isoDate(s[0]), isoDate(s[1]));
    } else if (g && (g.a != plan.a || g.z != plan.z)) {
      writeRecord(
        'plans/' + plan.id,
        { start: isoDate(g.a), end: isoDate(g.z) },
        {
          patch: true,
          undo: grow
            ? translate('Plan alargado hasta el {0}', formatDate(isoDate(g.z)))
            : translate('Plan movido al {0}', formatDate(isoDate(g.a))),
        },
      );
    } else {
      drawYear();
      openPlanDialog(plan.id, null, null, isoDate(d0));
    }
  };
  addEventListener('pointermove', mv);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
});

yearGrid.addEventListener('click', (event) => {
  if (event.detail == 0 && event.target.closest('.pl'))
    openPlanDialog(event.target.closest('.pl').dataset.p);
});
