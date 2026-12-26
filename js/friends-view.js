/**
 * Friends tab: shared progress, posts, photos and cheers.
 */
let api = null,
  network = null,
  isDemo = false,
  isSigningUp = false,
  chosenPhoto = null,
  lastSharedSnapshot = '',
  shareTimer = 0;

const photoCache = new Map();

const ERROR_MESSAGES = {
  email_not_confirmed: translate('Falta confirmar tu correo. Busca el enlace en tu bandeja.'),
  invalid_credentials: translate('El correo o la contraseña no son correctos.'),
  user_already_exists: translate('Ya hay una cuenta con ese correo.'),
  email_exists: translate('Ya hay una cuenta con ese correo.'),
  weak_password: translate('Elige una contraseña más larga o menos común.'),
  confirma_correo: translate(
    'Cuenta creada. Confirma tu correo con el enlace que te hemos enviado y luego entra.',
  ),
  codigo_no_encontrado: translate('No hay nadie con ese código.'),
  es_tu_codigo: translate('Ese es tu propio código.'),
  over_email_send_rate_limit: translate('Se han enviado demasiados correos. Prueba más tarde.'),
  sin_sesion: translate('Tu sesión ha caducado. Vuelve a entrar.'),
};

const attempt = async (f, ok) => {
  try {
    await f();
    if (ok) showToast(ok);
    return true;
  } catch (error) {
    console.error(error);
    showToast(
      ERROR_MESSAGES[error.code] ||
        translate('No se pudo hacer. Comprueba la conexión y vuelve a intentarlo.'),
    );
    if (error.code == 'sin_sesion') {
      network = null;
      schedulePaint();
    }
    return false;
  }
};

const shareSettings = () => ({
  goals: true,
  habits: true,
  plans: false,
  ...getRecord('meta/share'),
});

function buildSnapshot() {
  const sharing = shareSettings(),
    todayIndex = dayIndex(today()),
    sharedGoals = sharing.goals ? listGoals().filter((goal) => !goal.hide) : [];
  return {
    year: YEAR,
    scene: appearance().scene,
    pct: sharedGoals.length ? overallProgress(sharedGoals) : null,
    goals: sharedGoals.map((goal) => ({
      title: goal.title,
      unit: goal.unit,
      start: goal.start,
      target: goal.target,
      now: currentValue(goal),
    })),
    habits: sharing.habits
      ? listHabits()
          .filter((habit) => !habit.hide)
          .map((habit) => ({
            name: habit.name,
            done: [...Array(7)]
              .map((_, i) => isoDate(todayIndex - i))
              .filter((d) => isHabitDone(habit.id, d)),
          }))
      : [],
    plans: sharing.plans
      ? listPlans()
          .filter((plan) => !plan.hide && plan.z >= todayIndex)
          .filter((plan, i, all) => all.findIndex((x) => x.id == plan.id) == i)
          .slice(0, 30)
          .map((plan) => ({
            title: plan.title,
            start: isoDate(plan.a),
            end: isoDate(plan.z),
            work: !!plan.goal,
            ...(isWeekly(plan) ? { days: plan.days } : {}),
          }))
      : [],
  };
}

// Uploads only what is shared, and only if it changed
function shareSoon() {
  if (!api?.signedIn() || YEAR < startedAt.getFullYear()) return;
  clearTimeout(shareTimer);
  shareTimer = setTimeout(async () => {
    const d = buildSnapshot(),
      j = JSON.stringify(d);
    if (j == lastSharedSnapshot) return;
    try {
      await api.push(d);
      lastSharedSnapshot = j;
    } catch (error) {
      console.error(error);
      showToast(
        translate('Tus amigos todavía no ven el último cambio. Se enviará con el siguiente.'),
      );
    }
  }, 1500);
}

async function refreshFriends(quiet) {
  if (!api?.signedIn()) return;
  const f = async () => {
    network = await api.all();
  };
  if (quiet) await f().catch(console.error);
  else await attempt(f);
  if (currentTab == 'amigos') schedulePaint();
}

function initFriends() {
  if (SUPABASE.url) {
    api = createApi();
    refreshFriends(true);
    shareSoon();
  }
  byId('demoNotice').hidden = !!SUPABASE.url;
  renderStatus();
  schedulePaint();
}

setInterval(() => {
  if (currentTab == 'amigos' && !document.hidden && !isDemo) refreshFriends(true);
}, 60000);

addEventListener('hashchange', () => {
  if (currentTab == 'amigos') refreshFriends(true);
});

const travellerIcon = (k) =>
    `<svg viewBox="-22 -26 44 48" aria-hidden="true">${SCENE_ICONS[SCENE_KINDS.includes(k) ? k : 'rocket']}</svg>`,
  timeAgo = (a) => {
    const m = Math.max(0, (Date.now() - new Date(a)) / 6e4);
    return m < 60
      ? translate('hace {0} min', Math.max(1, Math.round(m)))
      : m < 1440
        ? translate('hace {0} h', Math.round(m / 60))
        : new Date(a).toLocaleDateString(locale, { day: 'numeric', month: 'long' });
  };

const percent = (v) => Math.round(clamp(+v || 0, 0, 1) * 100),
  raceLane = (id, name, p, k) =>
    `<button class="ln" ${id ? `data-f="${escapeHtml(id)}"` : 'disabled'}><span>${escapeHtml(name)}</span><span class="trk"><i style="width:${percent(p)}%"></i><span style="position:absolute;top:0;left:${percent(p)}%">${travellerIcon(k)}</span></span><b>${p == null ? '–' : percent(p) + ' %'}</b></button>`;

const CHEERS = [translate('¡Vamos!'), translate('¡Qué crack!'), translate('Sigue así')],
  cheerButtons = (u, p) =>
    `<div class="row">${CHEERS.map((c) => `<button data-c="${c}" data-u="${escapeHtml(u)}" data-p="${escapeHtml(p || '')}">${c}</button>`).join('')}</div>`;

function drawFriends() {
  const inn = api?.signedIn() && network;
  byId('friendsSignedOut').hidden = !!inn;
  byId('friendsSignedIn').hidden = !inn;
  if (!inn) return;
  const sharing = shareSettings(),
    friendList = network.people.filter((p) => p.state == 'friend');
  byId('sampleNotice').hidden = !isDemo;
  byId('raceTrack').innerHTML =
    `<h2 style="margin-bottom:8px">${translate('Así vais')}</h2>` +
    raceLane('', translate('Tú'), overallProgress(), appearance().scene) +
    friendList.map((f) => raceLane(f.id, f.name, f.snap?.pct, f.snap?.scene)).join('');
  byId('inviteCode').textContent = network.me.code || '';
  document.querySelectorAll('[data-sh]').forEach((c) => (c.checked = sharing[c.dataset.sh]));
  if (document.activeElement != byId('postHabit')) {
    const v = byId('postHabit').value;
    byId('postHabit').innerHTML =
      `<option value="">${translate('Ninguno')}</option>` +
      listHabits()
        .map((habit) => `<option>${escapeHtml(habit.name)}</option>`)
        .join('');
    byId('postHabit').value = v;
    if (byId('postHabit').selectedIndex < 0) byId('postHabit').value = '';
  }
  byId('friendsList').innerHTML =
    network.people
      .map(
        (p) =>
          `<div><span>${escapeHtml(p.name)}${p.state == 'friend' ? '' : `<br><span class="soft">${translate(p.state == 'in' ? 'Quiere ser tu amigo' : 'Pendiente de aceptar')}</span>`}</span><span class="sp"></span>${p.state == 'friend' ? `<button data-f="${escapeHtml(p.id)}">${translate('Ver')}</button>` : p.state == 'in' ? `<button data-ok="${escapeHtml(p.id)}">${translate('Aceptar')}</button><button data-no="${escapeHtml(p.id)}">${translate('Rechazar')}</button>` : `<button data-no="${escapeHtml(p.id)}">${translate('Cancelar')}</button>`}</div>`,
      )
      .join('') || `<p class="soft">${translate('Comparte tu código para empezar.')}</p>`;
  byId('cheersInbox').innerHTML =
    network.cheers
      .map(
        (c) =>
          `<div><span><b>${escapeHtml(c.name)}</b>: ${escapeHtml(c.body)}<br><span class="soft">${timeAgo(c.at)}${c.post ? translate(', en una publicación') : ''}</span></span></div>`,
      )
      .join('') || `<p class="soft">${translate('Todavía ninguno.')}</p>`;
  byId('feed').innerHTML =
    network.posts
      .map(
        (p) =>
          `<article class="po"><div class="row"><div><b>${escapeHtml(p.name)}</b><br><span class="soft">${timeAgo(p.at)}${p.habit ? ', ' + escapeHtml(p.habit) : ''}</span></div><span class="sp"></span>${p.uid == network.me.id ? `<button data-del="${escapeHtml(p.id)}">${translate('Borrar')}</button>` : ''}</div>${p.body ? `<p>${escapeHtml(p.body)}</p>` : ''}${p.photo ? `<img data-ph="${escapeHtml(p.photo)}" alt="${translate('Foto de {0}', escapeHtml(p.name))}" style="aspect-ratio:4/3">` : ''}${p.uid == network.me.id ? '' : cheerButtons(p.uid, p.id)}</article>`,
      )
      .join('') || `<p class="soft">${translate('Aún no hay publicaciones. Sube la primera.')}</p>`;
  byId('feed')
    .querySelectorAll('[data-ph]')
    .forEach(async (m) => {
      const k = m.dataset.ph;
      try {
        if (!photoCache.has(k)) photoCache.set(k, api.photo(k));
        m.src = await photoCache.get(k);
      } catch {
        photoCache.delete(k);
        m.alt = translate('No se pudo cargar la foto');
      }
    });
}

function openFriend(id) {
  const person = network.people.find((p) => p.id == id),
    shared = person?.snap || {},
    asList = (v) => (Array.isArray(v) ? v : []),
    todayIndex = dayIndex(today());
  if (!person) return;
  byId('friendBody').innerHTML =
    `<h2 id="friendName">${escapeHtml(person.name)}</h2>` +
    (asList(shared.goals)
      .map((goal) => {
        const p = (goal.now - goal.start) / (goal.target - goal.start);
        return `<div><p>${escapeHtml(goal.title)}</p><p class="soft">${translate('{0} de {1} {2}', formatNumber(+goal.now || 0), formatNumber(+goal.target || 0), escapeHtml(goal.unit))}</p><div class="pb"><i style="width:${percent(p)}%"></i></div></div>`;
      })
      .join('') || `<p class="soft">${translate('No comparte propósitos.')}</p>`) +
    (asList(shared.habits).length
      ? `<h3>${translate('Hábitos, últimos 7 días')}</h3>` +
        asList(shared.habits)
          .map(
            (habit) =>
              `<div class="wk"><span>${escapeHtml(habit.name)}</span>${[6, 5, 4, 3, 2, 1, 0].map((i) => `<i class="${asList(habit.done).includes(isoDate(todayIndex - i)) ? 'd' : ''}"></i>`).join('')}</div>`,
          )
          .join('')
      : '') +
    (asList(shared.plans).filter((plan) => isDate(plan.start) && isDate(plan.end)).length
      ? `<h3>${translate('Próximos planes')}</h3><div class="list">` +
        asList(shared.plans)
          .filter((plan) => isDate(plan.start) && isDate(plan.end))
          .map(
            (p) =>
              `<div><i class="dot${p.work ? ' k' : ''}"></i><span>${escapeHtml(p.title)}<br><span class="soft">${escapeHtml(describeSpan(p))}</span></span></div>`,
          )
          .join('') +
        '</div>'
      : '') +
    `<h3>${translate('Mándale ánimos')}</h3>${cheerButtons(id)}<form id="cheerForm" class="row" style="flex-wrap:nowrap"><input id="cheerText" maxlength="140" aria-label="${translate('Mensaje de ánimo')}" placeholder="${translate('O escríbele algo')}" required><button>${translate('Enviar')}</button></form><div class="row"><button data-close>${translate('Cerrar')}</button><span class="sp"></span><button data-no="${escapeHtml(id)}">${translate('Dejar de ser amigos')}</button></div>`;
  byId('cheerForm').onsubmit = async (event) => {
    event.preventDefault();
    if (
      await attempt(
        () => api.cheer(id, null, byId('cheerText').value.trim()),
        translate('Ánimo enviado a {0}.', person.name),
      )
    )
      byId('friendDialog').close();
  };
  if (!byId('friendDialog').open) byId('friendDialog').showModal();
}

let confirmKey = '';

async function handleFriendsClick(e) {
  const button = e.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if ('close' in data) byId('friendDialog').close();
  else if (data.f) openFriend(data.f);
  else if (data.c) {
    button.disabled = true;
    const ok = await attempt(
      () => api.cheer(data.u, data.p || null, data.c),
      translate('Ánimo enviado.'),
    );
    button.disabled = ok;
  } else if (data.ok) {
    await attempt(() => api.accept(data.ok), translate('Ya sois amigos.'));
    refreshFriends();
  } else if (data.no) {
    if (button.closest('#friendDialog') && confirmKey != data.no) {
      confirmKey = data.no;
      button.textContent = translate('Pulsa otra vez para confirmar');
      return;
    }
    confirmKey = '';
    await attempt(() => api.remove(data.no));
    byId('friendDialog').close();
    refreshFriends();
  } else if (data.del) {
    if (confirmKey != data.del) {
      confirmKey = data.del;
      button.textContent = translate('Pulsa otra vez para borrar');
      return;
    }
    confirmKey = '';
    await attempt(
      () => api.unpost(network.posts.find((p) => p.id == data.del)),
      translate('Publicación borrada.'),
    );
    refreshFriends();
  }
}

byId('raceTrack').onclick =
  byId('friendsList').onclick =
  byId('feed').onclick =
  byId('friendBody').onclick =
    handleFriendsClick;

byId('authSwitch').onclick = () => {
  isSigningUp = !isSigningUp;
  byId('authNameField').hidden = byId('ageField').hidden = !isSigningUp;
  byId('ageCheck').required = isSigningUp;
  byId('authName').required = isSigningUp;
  byId('authTitle').textContent = byId('authSubmit').textContent = isSigningUp
    ? translate('Crear cuenta')
    : translate('Entrar');
  byId('authSwitch').textContent = isSigningUp
    ? translate('Ya tengo cuenta')
    : translate('Crear una cuenta');
  byId('authPassword').autocomplete = isSigningUp ? 'new-password' : 'current-password';
};

byId('authForm').onsubmit = async (event) => {
  event.preventDefault();
  if (!api)
    return showToast(
      translate('El servidor aún no está conectado. Prueba con los datos de ejemplo.'),
    );
  byId('authSubmit').disabled = true;
  const em = byId('authEmail').value.trim(),
    pw = byId('authPassword').value;
  if (
    await attempt(() =>
      isSigningUp ? api.signUp(byId('authName').value.trim(), em, pw) : api.signIn(em, pw),
    )
  ) {
    byId('authForm').reset();
    lastSharedSnapshot = '';
    cloudStatus = '';
    await bindAccount();
    await syncNow();
    await refreshFriends();
    shareSoon();
  }
  byId('authSubmit').disabled = false;
};

byId('tryDemo').onclick = () => {
  api = createDemoApi();
  isDemo = true;
  refreshFriends();
};

byId('signOut').onclick = async () => {
  await syncNow();
  await api.signOut();
  network = null;
  photoCache.clear();
  if (isDemo) {
    api = null;
    isDemo = false;
  }
  schedulePaint();
};

byId('deleteAccount').onclick = async () => {
  if (confirmKey != 'cuenta') {
    confirmKey = 'cuenta';
    byId('deleteAccount').textContent = translate('Pulsa otra vez: se borran tus fotos y amigos');
    return;
  }
  confirmKey = '';
  byId('deleteAccount').textContent = translate('Borrar mi cuenta');
  if (
    await attempt(
      () => api.destroy(),
      translate('Cuenta borrada. Tus datos de este navegador siguen aquí.'),
    )
  ) {
    if (!isDemo) {
      await unbindAccount();
      await persist();
    }
    network = null;
    if (isDemo) {
      api = null;
      isDemo = false;
    }
    schedulePaint();
  }
};

byId('copyCode').onclick = () =>
  navigator.clipboard.writeText(network.me.code).then(
    () => showToast(translate('Código copiado.')),
    () => showToast(translate('No se pudo copiar. Selecciónalo a mano.')),
  );

byId('renewCode').onclick = async () => {
  await attempt(() => api.renew(), translate('Código nuevo. El anterior ya no sirve.'));
  refreshFriends();
};

byId('addFriendForm').onsubmit = async (event) => {
  event.preventDefault();
  if (
    await attempt(
      () => api.request(byId('friendCode').value.trim()),
      translate('Solicitud enviada.'),
    )
  ) {
    byId('friendCode').value = '';
    refreshFriends();
  }
};

document
  .querySelectorAll('[data-sh]')
  .forEach(
    (c) =>
      (c.onchange = () =>
        writeRecord('meta/share', { ...shareSettings(), [c.dataset.sh]: c.checked })),
  );

byId('choosePhoto').onclick = () => byId('photoFile').click();

// Redrawing the photo makes it smaller and removes its location
byId('photoFile').onchange = async (event) => {
  const f = event.target.files[0];
  event.target.value = '';
  if (!f) return;
  try {
    const u = URL.createObjectURL(f),
      im = new Image();
    im.src = u;
    await im.decode();
    const k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)),
      c = document.createElement('canvas');
    c.width = im.naturalWidth * k;
    c.height = im.naturalHeight * k;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(u);
    chosenPhoto = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
    byId('photoPreview').src = URL.createObjectURL(chosenPhoto);
    byId('photoPreview').hidden = false;
    byId('choosePhoto').textContent = translate('Cambiar foto');
  } catch {
    showToast(translate('No se pudo abrir esa foto.'));
  }
};

byId('postForm').onsubmit = async (event) => {
  event.preventDefault();
  const b = byId('postText').value.trim();
  if (!b && !chosenPhoto) return showToast(translate('Añade una foto o un texto.'));
  byId('publishPost').disabled = true;
  if (
    await attempt(() => api.post(b, byId('postHabit').value, chosenPhoto), translate('Publicado.'))
  ) {
    byId('postForm').reset();
    chosenPhoto = null;
    byId('photoPreview').hidden = true;
    byId('choosePhoto').textContent = translate('Elegir foto');
    await refreshFriends();
  }
  byId('publishPost').disabled = false;
};

byId('shareHabitPhoto').onclick = () => {
  location.hash = 'amigos';
  if (network) setTimeout(() => byId('postForm').scrollIntoView({ block: 'center' }), 100);
};
