/**
 * Keeps the planner equal on every device of an account.
 * Each goal, plan, result or habit day travels on its own with the time of its last change, and the newest wins.
 */
const emptySyncState = () => ({ ts: {}, q: new Set(), seq: 0, owner: null });

let syncState = emptySyncState(),
  cloudStatus = '',
  syncInProgress = null,
  syncAgain = false,
  syncTimer = 0;

const packSyncState = () => ({ ...syncState, q: [...syncState.q] }),
  unpackSyncState = (z) => {
    syncState = z?.ts ? { ...emptySyncState(), ...z, q: new Set(z.q || []) } : emptySyncState();
  };

const isSyncEnabled = () => prefs.get('nearly-sync') != 'off',
  isLinked = () => !!api?.records && !isDemo && api.signedIn() && isSyncEnabled();

const markChanged = (path) => {
  syncState.ts[path] = Math.max(Date.now(), (syncState.ts[path] || 0) + 1);
  syncState.q.add(path);
};

const listPaths = () =>
  COLLECTIONS.flatMap((c) =>
    [...records[c]].flatMap(([i, v]) =>
      c == 'log' ? Object.keys(v).map((d) => c + '/' + i + '/' + d) : [c + '/' + i],
    ),
  );

const valueAt = (path) => {
  const [collection, id, day] = path.split('/'),
    record = records[collection]?.get(id);
  return collection == 'log'
    ? record && day in record
      ? { v: !!record[day] }
      : null
    : (record ?? null);
};

function applyRemoteRow(row) {
  const [collection, id, day, extra] = String(row.path).split('/');
  if (
    !COLLECTIONS.includes(collection) ||
    !/^[\w-]{1,80}$/.test(id || '') ||
    extra !== undefined ||
    (collection == 'log') != (day !== undefined) ||
    (syncState.ts[row.path] || 0) >= row.ts
  )
    return false;
  if (collection == 'log') {
    if (!/^\d\d$/.test(day)) return false;
    records.log.set(id, { ...records.log.get(id), [day]: !!row.data?.v });
  } else if (row.data == null) records[collection].delete(id);
  else {
    if (typeof row.data != 'object' || !VALIDATORS[collection](row.data)) return false;
    records[collection].set(id, row.data);
  }
  syncState.ts[row.path] = row.ts;
  syncState.q.delete(row.path);
  return true;
}

const persist = () =>
  request(yearStore('readwrite').put({ ...exportRecords(), _s: packSyncState() }, YEAR)).then(() =>
    tabsChannel?.postMessage(YEAR),
  );

function syncSoon(ms = 1200) {
  if (!isLinked()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, ms);
}

function syncNow() {
  if (!isLinked() || !isReady || !database || syncState.owner != api.me()) return Promise.resolve();
  if (syncInProgress) {
    syncAgain = true;
    return syncInProgress;
  }
  syncInProgress = (async () => {
    try {
      for (;;) {
        const l = [];
        for (const p of syncState.q) {
          const v = valueAt(p);
          if (v?.type == 'image' || JSON.stringify(v).length > 15000) {
            syncState.q.delete(p);
            continue;
          }
          l.push({ year: YEAR, path: p, data: v, ts: syncState.ts[p] });
          if (l.length == 200) break;
        }
        if (!l.length) break;
        cloudStatus = 'busy';
        renderStatus();
        await api.putRecords(l);
        l.forEach((r) => {
          if (syncState.ts[r.path] == r.ts) syncState.q.delete(r.path);
        });
      }
      let from = Math.max(0, syncState.seq - 200),
        changed = false;
      for (;;) {
        const rows = await api.getRecords(YEAR, from);
        rows.forEach((r) => {
          if (applyRemoteRow(r)) changed = true;
          from = Math.max(from, r.seq);
        });
        if (rows.length < 1000) break;
      }
      syncState.seq = Math.max(syncState.seq, from);
      await persist();
      cloudStatus = 'ok';
      if (changed) {
        schedulePaint();
        shareSoon();
      }
    } catch (error) {
      console.error(error);
      cloudStatus = error.code == 'sin_sesion' ? 'out' : 'off';
    }
    syncInProgress = null;
    renderStatus();
    if (syncAgain) {
      syncAgain = false;
      syncSoon(200);
    }
  })();
  return syncInProgress;
}

// Links this browser to the account. Data that belongs to somebody else is set aside, never mixed.
async function bindAccount() {
  const me = api?.me?.();
  if (!me || !database || isDemo) return;
  if (syncState.owner == me) return;
  if (syncState.owner) {
    await request(
      yearStore('readwrite').put(
        { ...exportRecords(), _s: packSyncState() },
        'stash:' + syncState.owner + ':' + YEAR,
      ),
    );
    const d = await request(yearStore('readonly').get('stash:' + me + ':' + YEAR));
    loadRecords(d);
    unpackSyncState(d?._s);
    undoStack.length = 0;
    selectedGoalId = '';
  }
  syncState.owner = me;
  listPaths().forEach((p) => {
    if (!syncState.ts[p]) {
      syncState.ts[p] = 1;
      syncState.q.add(p);
    }
  });
  await persist();
  schedulePaint();
}

async function unbindAccount() {
  for (const k of await request(yearStore('readonly').getAllKeys())) {
    const d = await request(yearStore('readonly').get(k));
    if (d?._s) await request(yearStore('readwrite').put({ ...d, _s: undefined }, k));
  }
  syncState = emptySyncState();
}

const cloudText = () =>
  !isSyncEnabled()
    ? translate('Sincronización desactivada')
    : cloudStatus == 'out'
      ? translate('Vuelve a entrar para sincronizar')
      : cloudStatus == 'off'
        ? translate('Sin conexión. Se sincronizará después.')
        : cloudStatus == 'ok' && !syncState.q.size
          ? translate('Sincronizado')
          : translate('Sincronizando…');

function drawAccount() {
  const signedIn = !!api?.records && !isDemo && api.signedIn();
  byId('accountTitle').hidden = byId('accountSection').hidden = !SUPABASE.url;
  byId('accountText').textContent = signedIn
    ? cloudText()
    : translate('Entra en tu cuenta para tener lo mismo en el móvil y en el ordenador.');
  byId('goToSignIn').hidden = signedIn;
  byId('syncToggleField').hidden = !signedIn;
  byId('syncToggle').checked = isSyncEnabled();
}

byId('goToSignIn').onclick = () => {
  byId('settingsDialog').close();
  location.hash = 'amigos';
};

byId('syncToggle').onchange = (event) => {
  prefs.set('nearly-sync', event.target.checked ? 'on' : 'off');
  renderStatus();
  drawAccount();
  syncSoon(0);
};

byId('haveAccount').onclick = () => {
  prefs.set('nearly-skip-' + YEAR, 1);
  byId('questionsDialog').close();
  location.hash = 'amigos';
};

setInterval(() => {
  if (!document.hidden) syncSoon(0);
}, 30000);

document.addEventListener('visibilitychange', () => syncSoon(document.hidden ? 0 : 300));

addEventListener('online', () => syncSoon(0));
