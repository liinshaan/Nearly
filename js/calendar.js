/**
 * Numbers, dates and the active year. Dates are handled as day indexes: 0 is 1 January.
 */
const capitalize = (s) => s[0].toUpperCase() + s.slice(1),
  pad2 = (n) => String(n).padStart(2, '0');

const formatNumber = (n) => (Math.round(n * 100) / 100).toLocaleString(locale),
  parseNumber = (s) => {
    const v = parseFloat(
      (isEnglish ? String(s).replace(/,(?=\d{3}\b)/g, '') : String(s).replace(/\.(?=\d{3}\b)/g, ''))
        .trim()
        .replace(',', '.'),
    );
    return isFinite(v) ? v : NaN;
  };

// The active year. From December on, the next one is offered.
const startedAt = new Date(),
  YEAR =
    +prefs.get('nearly-year') || startedAt.getFullYear() + (startedAt.getMonth() == 11 ? 1 : 0),
  PREVIOUS_DECEMBER = YEAR - 1 + '-12';

const YEAR_START = Date.UTC(YEAR, 0, 1),
  DAY_MS = 864e5,
  dayIndex = (s) =>
    Math.round(
      (Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10)) - YEAR_START) / DAY_MS,
    );

const isoDate = (n) => new Date(YEAR_START + n * DAY_MS).toISOString().slice(0, 10),
  today = () => {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  };

// 0 is Monday
const FIRST_WEEKDAY = (new Date(YEAR_START).getUTCDay() + 6) % 7,
  weekdayOf = (n) => (((n + FIRST_WEEKDAY) % 7) + 7) % 7;

const MONTH_STARTS = [...Array(13)].map((_, m) =>
    Math.round((Date.UTC(YEAR, m, 1) - YEAR_START) / DAY_MS),
  ),
  DAYS_IN_YEAR = MONTH_STARTS[12],
  monthLength = (m) => MONTH_STARTS[m + 1] - MONTH_STARTS[m],
  monthOf = (n) => {
    let m = 0;
    while (m < 11 && n >= MONTH_STARTS[m + 1]) m++;
    return m;
  };

const formatDate = (s) =>
    +s.slice(8, 10) +
    (isEnglish ? ' ' : ' de ') +
    MONTHS[s.slice(5, 7) - 1] +
    (s.slice(0, 4) == YEAR ? '' : (isEnglish ? ' ' : ' de ') + s.slice(0, 4)),
  formatMonth = (m, y) => capitalize(MONTHS[m]) + (isEnglish ? ' ' : ' de ') + y,
  numberForInput = (n) => (isEnglish ? String(n) : String(n).replace('.', ','));

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
