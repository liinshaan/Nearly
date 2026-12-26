/**
 * Records kept in IndexedDB, one entry per year, with undo.
 */
const COLLECTIONS = ['goals', 'meta', 'habits', 'log', 'plans', 'results', 'board'],
  records = {},
  undoStack = [];

COLLECTIONS.forEach((c) => (records[c] = new Map()));

let database = null,
  isReady = false,
  pendingSaves = 0;

const splitPath = (p) => p.split('/');

const getRecord = (p) => {
  const [c, i] = splitPath(p);
  return records[c].get(i);
};

function setRecord(path, value) {
  const [collection, id] = splitPath(path);
  value == null ? records[collection].delete(id) : records[collection].set(id, value);
  schedulePaint();
}

const yearStore = (m) => database.transaction('years', m).objectStore('years'),
  request = (q) =>
    new Promise((r, j) => {
      q.onsuccess = () => r(q.result);
      q.onerror = () => j(q.error);
    });

const tabsChannel = self.BroadcastChannel ? new BroadcastChannel('nearly') : null;

const exportRecords = () => Object.fromEntries(COLLECTIONS.map((c) => [c, [...records[c]]])),
  loadRecords = (d) => COLLECTIONS.forEach((c) => (records[c] = new Map(d?.[c] || [])));

async function saveRecords() {
  if (!database) return;
  pendingSaves++;
  renderStatus();
  try {
    await persist();
  } catch (error) {
    console.error(error);
    showToast(
      error?.name == 'QuotaExceededError'
        ? translate('No queda espacio en este navegador. Quita alguna imagen.')
        : translate('No se pudo guardar el último cambio.'),
    );
  }
  pendingSaves--;
  renderStatus();
  shareSoon();
  syncSoon();
}

function writeRecord(path, value, options = {}) {
  // options.patch merges fields; options.undo is the text of the undo message
  if (!isReady) return showToast(translate('Tus datos todavía se están abriendo.'));
  const previous = getRecord(path);
  if (options.undo !== undefined) {
    undoStack.push([path, previous]);
    if (options.undo) showToast(options.undo, true);
  }
  const patch = options.patch && previous;
  if (path.startsWith('log/')) Object.keys(value || {}).forEach((d) => markChanged(path + '/' + d));
  else markChanged(path);
  setRecord(path, patch ? { ...previous, ...value } : value);
  saveRecords();
}

function undoLast() {
  const entry = undoStack.pop();
  if (entry) {
    if (typeof entry == 'function') entry();
    else writeRecord(entry[0], entry[1] ?? null);
    byId('toast').hidden = true;
  }
}

function renderStatus() {
  byId('syncStatus').textContent = !isReady
    ? translate('Abriendo…')
    : !database
      ? translate('Sin guardar')
      : pendingSaves
        ? translate('Guardando…')
        : isLinked()
          ? cloudText()
          : translate('Guardado aquí');
  if (byId('settingsDialog').open) drawAccount();
}

let toastTimer;

function showToast(message, canUndo) {
  const t = byId('toast');
  t.firstChild.textContent = message;
  t.lastChild.hidden = !canUndo;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 6000);
}

byId('toast').lastChild.onclick = undoLast;

addEventListener('keydown', (event) => {
  if (
    (event.ctrlKey || event.metaKey) &&
    event.key == 'z' &&
    !event.shiftKey &&
    !/INPUT|TEXTAREA/.test(event.target.tagName) &&
    undoStack.length
  ) {
    event.preventDefault();
    undoLast();
  }
});

function showNotice(message) {
  byId('note').textContent = message || '';
  byId('note').hidden = !message;
}

async function boot() {
  byId('yearTitle').textContent = YEAR;
  document.title = 'Nearly ' + YEAR;
  byId('planStart').min = byId('planEnd').min = YEAR + '-01-01';
  byId('planStart').max = byId('planEnd').max = YEAR + '-12-31';
  try {
    const q = indexedDB.open('nearly', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('years');
    database = await request(q);
    const d = await request(yearStore('readonly').get(YEAR));
    loadRecords(d);
    unpackSyncState(d?._s);
    if (d?._s?.imp) listPaths().forEach(markChanged);
    navigator.storage?.persist?.();
  } catch (error) {
    console.error(error);
    database = null;
    showNotice(
      translate(
        'Este navegador no deja guardar datos (¿ventana privada?). Lo que hagas se perderá al cerrar.',
      ),
    );
  }
  isReady = true;
  renderStatus();
  schedulePaint();
  initFriends();
  if (isLinked()) {
    await bindAccount();
    await syncNow();
  }
  if (!selectedGoal() && !prefs.get('nearly-skip-' + YEAR)) startQuestions();
}

// Another tab saved changes: load them
if (tabsChannel)
  tabsChannel.onmessage = async (event) => {
    if (event.data == YEAR && database && !pendingSaves && !syncInProgress) {
      const d = await request(yearStore('readonly').get(YEAR));
      loadRecords(d);
      unpackSyncState(d?._s);
      schedulePaint();
    }
  };
