/**
 * Floating window for computers. It uses the page's own data, so both always match.
 */
let widget = null,
  widgetTimer = 0;

const HAS_PIP = 'documentPictureInPicture' in window,
  IS_PHONE =
    /iPhone|iPad|Android/.test(navigator.userAgent) ||
    (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);

// Animation frames stop while the main tab is hidden, so a timer is used
function refreshWidgetSoon() {
  if (!widget || widgetTimer) return;
  widgetTimer = setTimeout(() => {
    widgetTimer = 0;
    drawWidget();
  }, 30);
}

async function openWidget() {
  if (widget && !widget.closed) {
    widget.focus();
    return;
  }
  try {
    widget = HAS_PIP
      ? await documentPictureInPicture.requestWindow({ width: 350, height: 560 })
      : open('', 'nearly-widget', 'popup,width=350,height=560');
  } catch (error) {
    console.error(error);
    widget = null;
  }
  if (!widget)
    return showToast(
      translate(
        'El navegador ha bloqueado la ventana. Permite las ventanas emergentes para Nearly.',
      ),
    );
  const doc = widget.document;
  doc.title = 'Nearly';
  doc.documentElement.lang = language;
  doc.head.innerHTML = '<meta name="viewport" content="width=device-width">';
  document.querySelectorAll('link[rel=stylesheet]').forEach((l) => {
    const c = doc.createElement('link');
    c.rel = 'stylesheet';
    c.href = l.href;
    c.onload = refreshWidgetSoon;
    doc.head.append(c);
  });
  doc.body.className = 'widget';
  doc.body.innerHTML = `<svg id="widgetScene" class="scene" role="img"></svg><div class="wb"><h2>${translate('Hábitos de hoy')}</h2><div class="wh" id="widgetHabits"></div><h2>${translate('Registrar avance')}</h2><form id="widgetForm"><select id="widgetGoal" aria-label="${translate('Propósito')}"></select><input id="widgetValue" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="${translate('Cantidad')}"><button class="go">+</button></form><p class="soft" id="widgetMessage" role="status" hidden></p><h2>${translate('Planes de hoy')}</h2><div id="widgetPlans"></div></div>`;
  const inWidget = (i) => doc.getElementById(i);
  inWidget('widgetHabits').onclick = (event) => {
    const b = event.target.closest('button');
    if (!b) return;
    const t = today(),
      h = b.dataset.h;
    writeRecord(
      'log/' + t.slice(0, 7) + '_' + h,
      { [t.slice(8)]: !isHabitDone(h, t) },
      { patch: true },
    );
  };
  inWidget('widgetGoal').onchange = () => drawWidget();
  inWidget('widgetForm').onsubmit = (event) => {
    event.preventDefault();
    const goal = listGoals().find((goal) => goal.id == inWidget('widgetGoal').value),
      v = parseNumber(inWidget('widgetValue').value),
      m = (t) => {
        inWidget('widgetMessage').textContent = t;
        inWidget('widgetMessage').hidden = false;
        setTimeout(() => {
          if (widget) inWidget('widgetMessage').hidden = true;
        }, 3000);
      };
    if (!goal) return;
    if (isNaN(v) || (!v && !goal.total)) return m(translate('Escribe un número.'));
    writeRecord(
      'results/' + newId(),
      { goal: goal.id, value: v, date: today(), note: '', ts: Date.now() },
      { undo: '' },
    );
    inWidget('widgetValue').value = '';
    m(translate('Guardado.'));
  };
  widget.addEventListener('pagehide', () => {
    widget = null;
  });
  widget.addEventListener('resize', refreshWidgetSoon);
  drawWidget();
}

function drawWidget() {
  if (!widget || widget.closed) {
    widget = null;
    return;
  }
  const doc = widget.document,
    inWidget = (i) => doc.getElementById(i);
  if (!inWidget('widgetScene')) return;
  doc.documentElement.style.cssText = document.documentElement.style.cssText;
  const goalList = listGoals(),
    progress = overallProgress(goalList),
    todayDate = today(),
    todayIndex = dayIndex(todayDate);
  drawScene(
    inWidget('widgetScene'),
    {
      ...sceneInfo(
        goalList,
        goalList.length == 1 ? sceneOf(goalList[0]) : appearance().scene,
        progress,
      ),
      marks: [],
    },
    progress,
  );
  inWidget('widgetScene').setAttribute('aria-label', Math.round(progress * 100) + ' %');
  const focusedHabit = doc.activeElement?.dataset?.h;
  inWidget('widgetHabits').innerHTML =
    listHabits()
      .map(
        (habit) =>
          `<button data-h="${escapeHtml(habit.id)}" aria-pressed="${isHabitDone(habit.id, todayDate)}">${isHabitDone(habit.id, todayDate) ? '✓ ' : ''}${escapeHtml(habit.name)}</button>`,
      )
      .join('') || `<p class="soft">${translate('Añade tus hábitos en Ajustes.')}</p>`;
  if (focusedHabit)
    inWidget('widgetHabits')
      .querySelector(`[data-h="${CSS.escape(focusedHabit)}"]`)
      ?.focus();
  const chosenGoal = inWidget('widgetGoal').value;
  inWidget('widgetGoal').innerHTML = goalList
    .map(
      (goal) =>
        `<option value="${escapeHtml(goal.id)}">${escapeHtml(goal.title)} (${escapeHtml(goal.unit)})</option>`,
    )
    .join('');
  if (goalList.some((g) => g.id == chosenGoal)) inWidget('widgetGoal').value = chosenGoal;
  inWidget('widgetForm').hidden = !goalList.length;
  inWidget('widgetForm').previousElementSibling.hidden = !goalList.length;
  inWidget('widgetPlans').innerHTML =
    listPlans()
      .filter((plan) => plan.a <= todayIndex && plan.z >= todayIndex)
      .map((plan) => `<p><i class="dot${plan.goal ? ' k' : ''}"></i>${escapeHtml(plan.title)}</p>`)
      .join('') || `<p class="soft">${translate('Nada previsto para hoy.')}</p>`;
}

if (IS_PHONE) byId('widgetSectionTitle').textContent = translate('En este móvil');

document.querySelectorAll('[data-w]').forEach((b) => {
  b.onclick = () => {
    if (byId('settingsDialog').open) byId('settingsDialog').close();
    openWidget();
  };
  b.hidden = IS_PHONE;
});

byId('widgetHelp').textContent = IS_PHONE
  ? /Android/.test(navigator.userAgent)
    ? translate(
        'En Android: abre el menú de Chrome y elige «Añadir a pantalla de inicio» o «Instalar aplicación». Mantén pulsado el icono para ir directamente a Hábitos u Objetivo.',
      )
    : translate(
        'En iPhone: abre Nearly en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio». Se abrirá como una app.',
      )
  : HAS_PIP
    ? translate(
        'Una ventana pequeña que se queda encima de las demás, con tu escena, los hábitos de hoy y tus planes. Deja Nearly abierta mientras la uses.',
      )
    : translate(
        'Una ventana pequeña con tu escena, los hábitos de hoy y tus planes. En este navegador no se queda encima de las demás; en Chrome y Edge sí. Deja Nearly abierta mientras la uses.',
      );
