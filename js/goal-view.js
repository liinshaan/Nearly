/**
 * Goal tab: numbers, chart against the plan and logged results.
 */
let dateTouched = false;

function drawGoal() {
  const goal = selectedGoal();
  if (!dateTouched && !editedResultId) byId('resultDate').value = today();
  byId('goalTabs').innerHTML =
    listGoals()
      .map(
        (goal) =>
          `<button data-g="${escapeHtml(goal.id)}" aria-pressed="${goal.id == goal.id}">${escapeHtml(goal.title)} <b>${Math.round(progressOf(goal) * 100)} %</b></button>`,
      )
      .join('') + `<button data-g="">${translate('Añadir propósito')}</button>`;
  byId('editGoal').hidden = !goal;
  byId('s-objetivo')
    .querySelectorAll('#goalSceneView,.nums,.og,#goalMonths,#resultList,h3')
    .forEach((e) => (e.hidden = !goal));
  if (!goal) {
    byId('goalHeading').textContent = isReady ? translate('Todavía no tienes propósitos') : '';
    return;
  }
  const current = currentValue(goal),
    perMonth = monthlyTarget(goal),
    firstDay = MONTH_STARTS[firstMonthOf(goal)],
    logged = resultsOf(goal),
    todayIndex = dayIndex(today()),
    expected =
      goal.start +
      (goal.target - goal.start) *
        clamp((todayIndex + 1 - firstDay) / (DAYS_IN_YEAR - firstDay), 0, 1),
    ahead = (current - expected) * Math.sign(perMonth);
  byId('goalHeading').textContent = goal.title;
  animateScene(byId('goalSceneView'), {
    ...sceneInfo([goal], sceneOf(goal), progressOf(goal)),
    ...(todayIndex < 0
      ? {}
      : {
          sub: isResting()
            ? translate('En pausa. Todo sigue aquí para cuando vuelvas.')
            : progressOf(goal) >= 1
              ? translate('Has llegado.')
              : '',
        }),
  });
  byId('goalStartValue').textContent = formatNumber(goal.start);
  byId('goalCurrentValue').textContent = formatNumber(current);
  byId('goalTargetValue').textContent = formatNumber(goal.target);
  byId('resultValueLabel').textContent = goal.total
    ? translate('Tu número total ahora ({0})', goal.unit)
    : translate('{0} que sumas', capitalize(goal.unit));
  byId('goalMonthsTitle').textContent = translate(
    'Cada mes: {0} {1}',
    formatNumber(perMonth),
    goal.unit,
  );
  byId('paceTitle').textContent =
    todayIndex < 0
      ? translate('El plan empieza el 1 de enero')
      : Math.abs(ahead) < Math.abs(perMonth) / 30
        ? translate('Vas al ritmo del plan')
        : ahead > 0
          ? translate('Vas {0} por delante del plan', formatNumber(ahead))
          : translate('Vas {0} por detrás del plan', formatNumber(-ahead));
  byId('goalMonths').innerHTML = MONTHS.map((m, i) => {
    if (i < firstMonthOf(goal)) return '';
    const v = progressInMonth(goal, i);
    return `<div title="${translate('{0}: {1} de {2}', m, formatNumber(v), formatNumber(perMonth))}"><div class="c"><i style="height:${perMonth ? clamp((v / perMonth) * 100, 0, 100) : 0}%"></i></div><b>${formatNumber(v)}/${formatNumber(perMonth)}</b>${capitalize(m.slice(0, 3))}</div>`;
  }).join('');
  byId('resultList').innerHTML =
    logged
      .slice()
      .reverse()
      .map(
        (result) =>
          `<div><span><b>${!goal.total && result.value > 0 ? '+' : ''}${formatNumber(result.value)}</b> ${escapeHtml(goal.unit)}, ${formatDate(result.date)}${result.note ? '<br><span class="soft">' + escapeHtml(result.note) + '</span>' : ''}</span><span class="sp"></span><button data-e="${escapeHtml(result.id)}">${translate('Editar')}</button><button data-r="${escapeHtml(result.id)}">${translate('Borrar')}</button></div>`,
      )
      .join('') ||
    `<p class="soft">${translate('Todavía no hay ninguno. Con el primero empieza el camino.')}</p>`;
  drawChart(goal, logged, todayIndex, firstDay);
}

function drawChart(goal, logged, todayIndex, firstDay) {
  const svg = byId('chart'),
    width = svg.clientWidth,
    height = svg.clientHeight;
  if (!width) return;
  let total = goal.start,
    points = [[firstDay, total]];
  logged.forEach((result) => {
    total = goal.total ? result.value : total + result.value;
    points.push([clamp(dayIndex(result.date) + 1, firstDay, DAYS_IN_YEAR), total]);
  });
  const highest = Math.max(goal.start, goal.target, ...points.map((p) => p[1])),
    lowest = Math.min(
      goal.start,
      goal.target,
      ...(goal.total ? [] : [0]),
      ...points.map((p) => p[1]),
    ),
    toX = (d) => 40 + (d / DAYS_IN_YEAR) * (width - 56),
    toY = (v) => height - 28 - ((v - lowest) / (highest - lowest || 1)) * (height - 50);
  const tickStep =
      [
        0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000, 1e4, 2e4, 5e4, 1e5,
      ].find((x) => (highest - lowest) / x <= 5) || (highest - lowest) / 4,
    ticks = [];
  for (let v = Math.ceil(lowest / tickStep) * tickStep; v <= highest; v += tickStep) ticks.push(v);
  if (todayIndex >= 0 && logged.length)
    points.push([clamp(Math.max(todayIndex + 1, points.at(-1)[0]), 0, DAYS_IN_YEAR), total]);
  const last = points.at(-1);
  let path = 'M' + toX(firstDay) + ' ' + toY(points[0][1]);
  points.slice(1).forEach((p) => (path += `H${toX(p[0])}V${toY(p[1])}`));
  svg.innerHTML =
    ticks
      .map(
        (v) =>
          `<path d="M40 ${toY(v)}H${width - 16}" stroke="var(--line)"/><text x="34" y="${toY(v) + 4}" text-anchor="end">${formatNumber(v)}</text>`,
      )
      .join('') +
    MONTHS.map(
      (m, i) =>
        `<text x="${toX((MONTH_STARTS[i] + MONTH_STARTS[i + 1]) / 2)}" y="${height - 8}" text-anchor="middle">${width < 560 ? m[0].toUpperCase() : capitalize(m.slice(0, 3))}</text>`,
    ).join('') +
    `<path d="M${toX(firstDay)} ${toY(goal.start)}L${toX(DAYS_IN_YEAR)} ${toY(goal.target)}" stroke="var(--grey)" stroke-width="2.500" stroke-dasharray="6 5" fill="none"/><text x="${toX((firstDay + DAYS_IN_YEAR) / 2)}" y="${toY((goal.start + goal.target) / 2) - 14}" text-anchor="${goal.target > goal.start ? 'end' : 'start'}" style="fill:var(--ink)">Plan</text>` +
    (logged.length
      ? `<path d="${path}" stroke="var(--acc)" stroke-width="3" fill="none" stroke-linejoin="round"/>`
      : '') +
    `<circle cx="${toX(last[0])}" cy="${toY(last[1])}" r="6" fill="var(--acc)"/>` +
    (logged.length
      ? `<text x="${clamp(toX(last[0]) + 10, 0, width - 80)}" y="${toY(last[1]) + 20}" style="fill:var(--acctext);font-weight:700">${translate('Real: {0}', formatNumber(total))}</text>`
      : '');
}

byId('resultDate').oninput = () => (dateTouched = true);

byId('goalTabs').onclick = (event) => {
  const b = event.target.closest('button');
  if (!b) return;
  if (!b.dataset.g) return startQuestions(1);
  selectedGoalId = b.dataset.g;
  resetResultForm();
  drawCurrentTab();
};

byId('editGoal').onclick = () => {
  const goal = selectedGoal();
  byId('goalTitle').value = goal.title;
  byId('goalStart').value = numberForInput(goal.start);
  byId('goalTarget').value = numberForInput(goal.target);
  byId('goalUnit').value = goal.unit;
  byId('goalLogsTotal').checked = !!goal.total;
  byId('goalHidden').checked = !!goal.hide;
  byId('goalScene').innerHTML = [
    ['', translate('La misma que la general')],
    ...SCENE_KINDS.map((k) => [k, SCENE_NAMES[k]]),
  ]
    .map(([v, n]) => `<option value="${v}">${n}</option>`)
    .join('');
  byId('goalScene').value = SCENE_KINDS.includes(goal.scene) ? goal.scene : '';
  byId('goalDialog').showModal();
};

byId('goalForm').onsubmit = (event) => {
  event.preventDefault();
  const s = parseNumber(byId('goalStart').value),
    t = parseNumber(byId('goalTarget').value),
    { id, ...g } = selectedGoal();
  if (isNaN(s) || isNaN(t) || s == t)
    return showToast(translate('La partida y la meta tienen que ser dos números distintos.'));
  writeRecord(
    'goals/' + id,
    {
      ...g,
      title: byId('goalTitle').value.trim(),
      unit: byId('goalUnit').value.trim(),
      start: s,
      target: t,
      total: byId('goalLogsTotal').checked,
      hide: byId('goalHidden').checked,
      scene: byId('goalScene').value,
    },
    { undo: translate('Propósito guardado') },
  );
  byId('goalDialog').close();
};

byId('deleteGoal').onclick = () => {
  writeRecord('goals/' + selectedGoal().id, null, { undo: translate('Propósito borrado') });
  selectedGoalId = '';
  byId('goalDialog').close();
};

function resetResultForm() {
  editedResultId = null;
  dateTouched = false;
  byId('resultForm').reset();
  byId('resultDate').value = today();
  byId('resultFormTitle').textContent = translate('Registrar un resultado');
  byId('cancelResult').hidden = true;
}

byId('cancelResult').onclick = resetResultForm;

byId('resultForm').onsubmit = (event) => {
  event.preventDefault();
  const v = parseNumber(byId('resultValue').value);
  if (isNaN(v) || (!v && !selectedGoal()?.total))
    return showToast(translate('Escribe un número, por ejemplo 1,5.'));
  if (!selectedGoal()) return startQuestions(1);
  const d = dateTouched || editedResultId ? byId('resultDate').value : today();
  if (d > today()) return showToast(translate('Un resultado real no puede tener fecha futura.'));
  if (d < PREVIOUS_DECEMBER + '-01' || d > YEAR + '-12-31')
    return showToast(translate('La fecha tiene que ser de {0}.', YEAR));
  const o = editedResultId && getRecord('results/' + editedResultId);
  writeRecord(
    'results/' + (editedResultId || newId()),
    {
      goal: o?.goal || selectedGoal().id,
      value: v,
      date: d,
      note: byId('resultNote').value.trim(),
      ts: o?.ts || Date.now(),
    },
    {
      undo: editedResultId
        ? translate('Resultado corregido')
        : translate('Registrado. Ya estás más cerca.'),
    },
  );
  navigator.vibrate?.(25);
  resetResultForm();
};

byId('resultList').onclick = (event) => {
  const b = event.target.closest('button');
  if (!b) return;
  if (b.dataset.r)
    return writeRecord('results/' + b.dataset.r, null, { undo: translate('Resultado borrado') });
  const result = getRecord('results/' + b.dataset.e);
  editedResultId = b.dataset.e;
  byId('resultValue').value = numberForInput(result.value);
  byId('resultDate').value = result.date;
  byId('resultNote').value = result.note || '';
  byId('resultFormTitle').textContent = translate('Corregir resultado');
  byId('cancelResult').hidden = false;
  byId('resultValue').focus();
};
