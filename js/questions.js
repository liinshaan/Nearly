/**
 * First-run questions, asked one at a time. Nothing is saved until the end.
 */
const GOAL_IDEAS = [
    [translate('Leer más'), translate('libros')],
    [translate('Aprender un idioma'), translate('horas')],
    [translate('Ahorrar'), translate('euros')],
    [translate('Correr'), translate('kilómetros')],
    [translate('Escribir un libro'), translate('páginas')],
    [translate('Preparar un examen'), translate('horas')],
    [translate('Meditar'), translate('días')],
  ],
  HABIT_FOR_GOAL = {
    [translate('Leer más')]: translate('Leer'),
    [translate('Aprender un idioma')]: translate('Estudiar'),
    [translate('Ahorrar')]: translate('Ahorrar'),
    [translate('Correr')]: translate('Correr'),
    [translate('Escribir un libro')]: translate('Escribir'),
    [translate('Preparar un examen')]: translate('Estudiar'),
    [translate('Meditar')]: translate('Meditar'),
  },
  HABIT_IDEAS = [
    translate('Leer'),
    translate('Hacer ejercicio'),
    translate('Estudiar'),
    translate('Dormir 8 horas'),
    translate('Meditar'),
    translate('Beber agua'),
  ];

// laterGoals holds the goals left ahead when going back
let stepIndex = 0,
  goalAnswers = {},
  finalAnswers = {},
  completedGoals = [],
  laterGoals = [],
  singleGoal = 0;

const STEPS = [
  {
    k: 'title',
    q: translate('¿Qué te propones para {0}?', YEAR),
    d: translate('Empieza por uno. Después podrás añadir más, y tu escena avanzará con todos.'),
    c: () => GOAL_IDEAS.map((i) => i[0]),
  },
  {
    k: 'unit',
    q: translate('¿En qué lo cuentas?'),
    d: translate('Algo que puedas medir y anotar.'),
    c: () => [
      ...new Set(
        [
          GOAL_IDEAS.find((i) => i[0] == goalAnswers.title)?.[1],
          translate('horas'),
          translate('libros'),
          translate('páginas'),
          translate('kilómetros'),
          translate('euros'),
          translate('días'),
        ].filter(Boolean),
      ),
    ],
  },
  {
    k: 'start',
    n: 1,
    q: translate('¿En qué número estás hoy?'),
    d: translate('Si empiezas de cero, pon 0.'),
    c: () => ['0'],
  },
  {
    k: 'target',
    n: 1,
    q: translate('¿A qué número quieres llegar el 31 de diciembre?'),
    d: translate('La diferencia se reparte a partes iguales entre los meses.'),
    c: () => [12, 50, 100, 200].map((x) => numberForInput(parseNumber(goalAnswers.start) + x)),
  },
  {
    k: 'mode',
    q: translate('¿Qué anotarás cada vez?'),
    d: translate('Elige lo que te resulte más natural.'),
    c: () => [translate('Lo que he sumado'), translate('Mi número total')],
    only: 1,
  },
  {
    k: 'habit',
    q: translate('¿Qué harás a menudo para conseguirlo?'),
    d: translate('Será un hábito. Cada vez que lo marques, este propósito avanzará solo.'),
    c: () => [
      ...new Set(
        [
          HABIT_FOR_GOAL[goalAnswers.title],
          ...listHabits().map((habit) => habit.name),
          ...(HABIT_FOR_GOAL[goalAnswers.title] ? [] : habitIdeasFor(goalAnswers.title)),
          translate('Ninguno'),
        ].filter(Boolean),
      ),
    ],
  },
  {
    k: 'rate',
    q: translate('¿Cuánto suma cada vez?'),
    d: () =>
      translate(
        'Lo cuentas en {0}. Si hacen falta varias veces, escríbelo así: 1 cada 20 veces.',
        goalAnswers.unit,
      ),
    c: () => rateIdeas(goalAnswers.unit),
    skip: () => !goalAnswers.habit || goalAnswers.habit == translate('Ninguno'),
  },
  {
    k: 'more',
    q: translate('¿Quieres añadir otro propósito?'),
    d: translate('También puedes hacerlo más tarde en Objetivo.'),
    c: () => [translate('Añadir otro'), translate('Seguir')],
    only: 1,
  },
  {
    k: 'scene',
    q: translate('¿Cómo quieres ver tu avance?'),
    d: translate('Puedes cambiarlo cuando quieras en Ajustes.'),
    c: () => SCENE_KINDS.map((k) => SCENE_NAMES[k]),
    only: 1,
  },
  {
    k: 'hab',
    q: translate('¿Qué hábitos quieres marcar cada día?'),
    d: translate(
      'Elige los que quieras o escribe otros separados por comas. Puedes cambiarlos en Ajustes.',
    ),
    c: () => {
      const chosen = [...completedGoals, goalAnswers].map((a) => a.habit);
      return HABIT_IDEAS.filter((x) => !chosen.includes(x));
    },
    many: 1,
  },
];

const stepNumber = (key) => STEPS.findIndex((s) => s.k == key);

const currentAnswers = () =>
  ['scene', 'hab'].includes(STEPS[stepIndex].k) ? finalAnswers : goalAnswers;

function startQuestions(single) {
  singleGoal = single === 1;
  stepIndex = 0;
  goalAnswers = {};
  finalAnswers = {};
  completedGoals = [];
  laterGoals = [];
  if (!byId('questionsDialog').open) byId('questionsDialog').showModal();
  drawStep();
}

function drawStep() {
  const question = STEPS[stepIndex];
  byId('questionCounter').textContent = singleGoal
    ? translate('Propósito nuevo')
    : translate('Pregunta {0} de {1}', stepIndex + 1, STEPS.length);
  byId('questionTitle').textContent = question.q;
  byId('questionHint').textContent = typeof question.d == 'function' ? question.d() : question.d;
  byId('questionInput').hidden = !!question.only;
  byId('questionInput').value = currentAnswers()[question.k] || '';
  byId('questionInput').inputMode = question.n ? 'decimal' : 'text';
  byId('questionInput').maxLength = question.many ? 300 : question.k == 'unit' ? 24 : 80;
  byId('questionBack').hidden = !stepIndex && !completedGoals.length;
  byId('haveAccount').hidden =
    !!(stepIndex || completedGoals.length || singleGoal) || !SUPABASE.url || !!api?.signedIn();
  byId('questionNext').hidden = !!question.only && !byId('questionInput').value;
  byId('questionNext').textContent =
    question.many || (singleGoal && question.k == 'rate')
      ? translate('Empezar')
      : translate('Siguiente');
  drawChoices();
  if (!question.only) byId('questionInput').focus();
}

const typedHabits = () =>
  byId('questionInput')
    .value.split(',')
    .map((x) => x.trim())
    .filter(Boolean);

function drawChoices() {
  const question = STEPS[stepIndex],
    chosen = question.many ? typedHabits() : [byId('questionInput').value.trim()];
  byId('questionChoices').innerHTML = question
    .c()
    .map(
      (x) => `<button type="button" aria-pressed="${chosen.includes(x)}">${escapeHtml(x)}</button>`,
    )
    .join('');
}

// Nothing is saved until the end, so every answer can be corrected
function saveGoals(answers) {
  const todayIndex = dayIndex(today());
  answers.forEach((a, k) => {
    const i = newId();
    writeRecord('goals/' + i, {
      title: a.title,
      unit: a.unit,
      start: parseNumber(a.start),
      target: parseNumber(a.target),
      total: a.mode == translate('Mi número total'),
      month: todayIndex > 0 && todayIndex < DAYS_IN_YEAR ? monthOf(todayIndex) : 0,
      order: Date.now() + k,
    });
    selectedGoalId = i;
    const rate = parseRate(a.rate);
    if (rate && a.habit && a.habit != translate('Ninguno'))
      connectHabitByName(a.habit, i, a.title, rate);
  });
}

// Goes to the next question, or saves when there are none left
function advance() {
  stepIndex++;
  if (STEPS[stepIndex]?.skip?.()) stepIndex++;
  if (singleGoal && STEPS[stepIndex].k == 'more') {
    saveGoals([goalAnswers]);
    byId('questionsDialog').close();
  } else if (stepIndex < STEPS.length) drawStep();
  else finishQuestions();
}

function choose(choice) {
  const key = STEPS[stepIndex].k;
  if (key == 'more') {
    if (choice == translate('Seguir')) {
      goalAnswers.more = choice;
      stepIndex++;
    } else {
      goalAnswers.more = choice;
      completedGoals.push(goalAnswers);
      goalAnswers = laterGoals.pop() || {};
      stepIndex = 0;
    }
    return drawStep();
  }
  currentAnswers()[key] = choice;
  advance();
}

function leaveQuestions() {
  const finished =
    stepIndex > stepNumber('mode') ? [...completedGoals, goalAnswers] : completedGoals;
  if (finished.length) {
    saveGoals(finished);
    showToast(translate('He guardado los propósitos que ya habías completado.'));
  }
  if (!singleGoal) prefs.set('nearly-skip-' + YEAR, 1);
  byId('questionsDialog').close();
}

byId('closeQuestions').textContent = '×';

byId('closeQuestions').setAttribute('aria-label', translate('Cerrar'));

byId('closeQuestions').onclick = leaveQuestions;

byId('questionsDialog').addEventListener('cancel', (event) => {
  event.preventDefault();
  leaveQuestions();
});

byId('questionInput').oninput = drawChoices;

byId('questionChoices').onclick = (event) => {
  const b = event.target.closest('button');
  if (!b) return;
  const s = STEPS[stepIndex],
    x = b.textContent;
  if (s.only || x == translate('Ninguno')) return choose(x);
  if (s.many) {
    const l = typedHabits();
    byId('questionInput').value = (l.includes(x) ? l.filter((y) => y != x) : [...l, x]).join(', ');
  } else byId('questionInput').value = x;
  drawChoices();
};

byId('questionBack').onclick = () => {
  if (!STEPS[stepIndex].only)
    currentAnswers()[STEPS[stepIndex].k] = byId('questionInput').value.trim();
  if (stepIndex) {
    stepIndex--;
    if (STEPS[stepIndex].skip?.()) stepIndex--;
  } else {
    laterGoals.push(goalAnswers);
    goalAnswers = completedGoals.pop();
    stepIndex = stepNumber('more');
  }
  drawStep();
};

byId('questionsForm').onsubmit = (event) => {
  event.preventDefault();
  const s = STEPS[stepIndex],
    v = byId('questionInput').value.trim();
  if (s.only) return v && choose(v);
  if (!s.many && !v) return showToast(translate('Escribe algo o elige una idea.'));
  if (s.n && isNaN(parseNumber(v))) return showToast(translate('Tiene que ser un número.'));
  if (s.k == 'target' && parseNumber(v) == parseNumber(goalAnswers.start))
    return showToast(translate('La meta tiene que ser distinta de tu número de hoy.'));
  if (s.k == 'rate' && !parseRate(v))
    return showToast(translate('Escribe cuánto suma. Por ejemplo: 1, o 1 cada 20 veces.'));
  currentAnswers()[s.k] = v;
  advance();
};

function finishQuestions() {
  saveGoals([...completedGoals, goalAnswers]);
  const k = SCENE_KINDS.find((k) => SCENE_NAMES[k] == finalAnswers.scene);
  if (k) writeRecord('meta/look', { ...appearance(), scene: k });
  const names = listHabits().map((habit) => habit.name);
  [...new Set(typedHabits())]
    .filter((n) => !names.includes(n))
    .slice(0, 12)
    .forEach((n, k) =>
      writeRecord('habits/' + newId(), {
        name: n.slice(0, 40),
        min: 0,
        max: 0,
        order: names.length + k,
      }),
    );
  byId('questionsDialog').close();
}
