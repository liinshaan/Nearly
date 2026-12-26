/**
 * Language selection and translation of the static page.
 */
const language =
    prefs.get('nearly-lang') || (/^(es|ca|gl|eu)/.test(navigator.language) ? 'es' : 'en'),
  isEnglish = language == 'en',
  locale = isEnglish ? 'en-GB' : 'es-ES';

const translate = (k, ...a) =>
  (isEnglish ? (TRANSLATIONS[k] ?? k) : k).replace(/\{(\d)\}/g, (_, i) => a[i]);

document.documentElement.lang = language;

if (isEnglish) {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT),
    l = [];
  while (w.nextNode()) l.push(w.currentNode);
  l.forEach((n) => {
    const k = n.data.trim().replace(/\s+/g, ' ');
    if (k && !n.parentNode.closest('script,style') && TRANSLATIONS[k])
      n.data = n.data.replace(n.data.trim(), () => TRANSLATIONS[k]);
  });
  document.querySelectorAll('[aria-label],[placeholder],[alt]').forEach((e) =>
    ['aria-label', 'placeholder', 'alt'].forEach((a) => {
      const v = e.getAttribute(a);
      if (TRANSLATIONS[v]) e.setAttribute(a, TRANSLATIONS[v]);
    }),
  );
  document.querySelectorAll('[data-en]').forEach((a) => (a.href = a.dataset.en));
  byId('resultValue').placeholder = '1.5';
}

document.querySelectorAll('.lang').forEach((b) => {
  b.textContent = b.closest('header')
    ? isEnglish
      ? 'ES'
      : 'EN'
    : isEnglish
      ? 'Español'
      : 'English';
  b.setAttribute('aria-label', isEnglish ? 'Cambiar a español' : 'Switch to English');
  b.lang = isEnglish ? 'es' : 'en';
  b.onclick = async () => {
    prefs.set('nearly-lang', isEnglish ? 'es' : 'en');
    location.reload();
  };
});

const MONTHS = isEnglish
    ? [
        'January',
        'February',
        'March',
        'April',
        'May',
        'June',
        'July',
        'August',
        'September',
        'October',
        'November',
        'December',
      ]
    : [
        'enero',
        'febrero',
        'marzo',
        'abril',
        'mayo',
        'junio',
        'julio',
        'agosto',
        'septiembre',
        'octubre',
        'noviembre',
        'diciembre',
      ],
  DAY_LETTERS = isEnglish
    ? ['M', 'T', 'W', 'T', 'F', 'S', 'S']
    : ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const WEEKDAYS = isEnglish
  ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  : ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
