/**
 * Floating window for computers. It uses the page's own data, so both always match.
 */
let widget = null,
  widgetTimer = 0,
  widgetMessageTimer = 0;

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

// Two squares per row, or three when there are more habits
const widgetColumns = (count) => (count < 3 || count == 4 ? 2 : 3);

function widgetSize() {
  const count = listHabits().length || 1,
    columns = widgetColumns(count),
    square = (340 - 32 - (columns - 1) * 10) / columns,
    rows = Math.ceil(count / columns);
  return { width: 340, height: Math.min(680, Math.round(236 + rows * (square + 10))) };
}

async function openWidget() {
  if (widget && !widget.closed) {
    widget.focus();
    return;
  }
  const size = widgetSize();
  widget = null;
  if (HAS_PIP)
    try {
      widget = await documentPictureInPicture.requestWindow(size);
    } catch (error) {
      console.error(error);
    }
  widget ??= open('', 'nearly-widget', `popup,width=${size.width},height=${size.height}`);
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
  document.querySelectorAll('link[rel=stylesheet],style').forEach((sheet) => {
    const copy = doc.importNode(sheet, true);
    if (sheet.href) copy.href = sheet.href;
    copy.onload = refreshWidgetSoon;
    doc.head.append(copy);
  });
  doc.body.className = 'widget';
  doc.body.innerHTML = `<div class="widget-scene"><svg id="widgetScene" class="scene" role="img"></svg><p id="widgetMessage" role="status"></p></div><div id="widgetHabits" aria-label="${translate('Hábitos de hoy')}"></div><div id="widgetPlans"></div>`;
  doc.getElementById('widgetHabits').onclick = (event) => {
    const b = event.target.closest('button');
    if (!b) return;
    const message = setHabitDone(b.dataset.h, today(), !isHabitDone(b.dataset.h, today()));
    if (message) showWidgetMessage(message);
    drawWidget();
  };
  widget.addEventListener('pagehide', () => {
    widget = null;
  });
  widget.addEventListener('resize', refreshWidgetSoon);
  drawWidget();
}

function showWidgetMessage(text) {
  const message = widget?.document.getElementById('widgetMessage');
  if (!message) return;
  message.textContent = text;
  message.classList.add('on');
  clearTimeout(widgetMessageTimer);
  widgetMessageTimer = setTimeout(() => message.classList.remove('on'), 2600);
}

function drawWidget() {
  if (!widget || widget.closed) {
    widget = null;
    return;
  }
  const doc = widget.document;
  if (!doc.getElementById('widgetScene')) return;
  doc.documentElement.style.cssText = document.documentElement.style.cssText;
  doc.documentElement.style.colorScheme = 'dark';
  drawWidgetScene(doc.getElementById('widgetScene'));
  drawWidgetHabits(doc.getElementById('widgetHabits'));
  const todayIndex = dayIndex(today());
  doc.getElementById('widgetPlans').innerHTML = listPlans()
    .filter((plan) => plan.a <= todayIndex && plan.z >= todayIndex)
    .map((plan) => `<p><i class="dot${plan.goal ? ' k' : ''}"></i>${escapeHtml(plan.title)}</p>`)
    .join('');
}

// The scene chosen in Settings, or the one of the goal when there is only one
function drawWidgetScene(svg) {
  const goals = listGoals(),
    progress = overallProgress(goals),
    kind = goals.length == 1 ? sceneOf(goals[0]) : appearance().scene,
    options = { ...sceneInfo(goals, kind, progress), marks: [] },
    key = JSON.stringify(options) + svg.clientWidth + '|' + svg.clientHeight;
  if (!svg.clientWidth || svg._key == key) return;
  svg._key = key;
  const spot = drawScene(svg, options, progress);
  if (progress > svg._p)
    svg.insertAdjacentHTML(
      'beforeend',
      `<circle class="pu" cx="${spot.x}" cy="${spot.y}" r="26" fill="none" stroke="#ffe2ae" stroke-width="4"/>`,
    );
  svg._p = progress;
  svg.setAttribute('aria-label', SCENE_NAMES[kind] + ': ' + Math.round(progress * 100) + ' %');
}

// The squares are only rebuilt when the habits change, so that ticking one can be animated
function drawWidgetHabits(box) {
  const habits = listHabits(),
    html =
      habits
        .map((habit) => {
          const goal = goalOfHabit(habit);
          return `<button data-h="${escapeHtml(habit.id)}">${TICK_ICON}<strong>${escapeHtml(habit.name)}</strong>${goal ? `<span>${escapeHtml(signedAmount(amountPerTick(habit, goal), goal))}</span>` : ''}</button>`;
        })
        .join('') || `<p>${translate('Añade tus hábitos en Ajustes.')}</p>`;
  if (box._html != html) {
    box._html = html;
    box.innerHTML = html;
    box.style.setProperty('--columns', habits.length ? widgetColumns(habits.length) : 1);
  }
  box
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-pressed', isHabitDone(b.dataset.h, today())));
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
