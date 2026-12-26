/**
 * Minimal Supabase client: sign-in, tables and photo storage.
 */
const codedError = (c) => Object.assign(new Error(c), { code: c });

function createApi() {
  let ses = null,
    refreshing = null;
  try {
    ses = JSON.parse(prefs.get('nearly-session') || 'null');
  } catch {}
  const keep = (v) => {
    ses = v;
    prefs.set('nearly-session', JSON.stringify(v));
  };
  const auth = async (path, body, tok) => {
    const r = await fetch(SUPABASE.url + '/auth/v1/' + path, {
        method: 'POST',
        headers: {
          apikey: SUPABASE.key,
          'Content-Type': 'application/json',
          ...(tok ? { Authorization: 'Bearer ' + tok } : {}),
        },
        body: JSON.stringify(body),
      }),
      j = await r.json().catch(() => ({}));
    if (!r.ok)
      throw Object.assign(codedError(j.error_code || j.code || j.error || 'http_' + r.status), {
        http: r.status,
      });
    return j;
  };
  const open = (j) =>
    keep({
      a: j.access_token,
      r: j.refresh_token,
      x: Date.now() + (j.expires_in - 60) * 1000,
      id: j.user.id,
    });
  const token = async () => {
    if (!ses) throw codedError('sin_sesion');
    if (Date.now() > ses.x)
      await (refreshing ??= auth('token?grant_type=refresh_token', { refresh_token: ses.r })
        .then(open, (e) => {
          if (e.http >= 400 && e.http < 500) {
            keep(null);
            throw codedError('sin_sesion');
          }
          throw e;
        })
        .finally(() => (refreshing = null)));
    return ses.a;
  };
  const call = async (path, o = {}) => {
    const r = await fetch(SUPABASE.url + path, {
      ...o,
      headers: {
        apikey: SUPABASE.key,
        Authorization: 'Bearer ' + (await token()),
        ...(o.json ? { 'Content-Type': 'application/json' } : {}),
        ...o.headers,
      },
      body: o.json ? JSON.stringify(o.json) : o.body,
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      throw codedError(j.message || 'http_' + r.status);
    }
    return r;
  };
  const rest = async (p, o) => {
      const t = await (await call('/rest/v1/' + p, o)).text();
      return t ? JSON.parse(t) : null;
    },
    ph = (p) => 'photos/' + p.split('/').map(encodeURIComponent).join('/');
  return {
    signedIn: () => !!ses,
    me: () => ses?.id,
    records: true,
    getRecords: (y, s) =>
      rest(`records?select=path,data,ts,seq&year=eq.${y}&seq=gt.${s}&order=seq&limit=1000`),
    putRecords: async (l) => {
      await token();
      await rest('records?on_conflict=user_id,year,path', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        json: l.map((x) => ({ user_id: ses.id, ...x })),
      });
    },
    signIn: async (email, password) =>
      open(await auth('token?grant_type=password', { email, password })),
    signUp: async (name, email, password) => {
      const j = await auth('signup', { email, password, data: { name } });
      if (!j.access_token) throw codedError('confirma_correo');
      open(j);
    },
    signOut: async () => {
      const t = ses?.a;
      keep(null);
      if (t) await auth('logout?scope=local', {}, t).catch(() => {});
    },
    all: async () => {
      const me = (await token(), ses.id),
        [pr, co, fr, sn, po, ch] = await Promise.all(
          [
            'profiles?select=id,name',
            'invites?select=code',
            'friendships?select=*',
            'snapshots?select=user_id,data',
            'posts?select=*&order=created_at.desc&limit=50',
            'cheers?select=*&to_id=eq.' + me + '&order=created_at.desc&limit=30',
          ].map((p) => rest(p)),
        );
      const nm = Object.fromEntries(pr.map((p) => [p.id, p.name])),
        sd = Object.fromEntries(sn.map((x) => [x.user_id, x.data]));
      return {
        me: { id: me, name: nm[me], code: co[0]?.code },
        people: fr.map((f) => {
          const id = f.from_id == me ? f.to_id : f.from_id;
          return {
            id,
            name: nm[id],
            state: f.accepted ? 'friend' : f.to_id == me ? 'in' : 'out',
            snap: f.accepted ? sd[id] : null,
          };
        }),
        posts: po.map((p) => ({
          id: p.id,
          uid: p.user_id,
          name: nm[p.user_id],
          body: p.body,
          habit: p.habit,
          photo: p.photo,
          at: p.created_at,
        })),
        cheers: ch.map((c) => ({
          name: nm[c.from_id] || 'Alguien',
          body: c.body,
          post: c.post_id,
          at: c.created_at,
        })),
      };
    },
    request: (code) => rest('rpc/request_friend', { method: 'POST', json: { invite: code } }),
    renew: () => rest('rpc/renew_code', { method: 'POST', json: {} }),
    accept: (id) =>
      rest('friendships?from_id=eq.' + id, { method: 'PATCH', json: { accepted: true } }),
    remove: (id) => rest(`friendships?or=(from_id.eq.${id},to_id.eq.${id})`, { method: 'DELETE' }),
    photo: async (p) =>
      URL.createObjectURL(await (await call('/storage/v1/object/authenticated/' + ph(p))).blob()),
    post: async (body, habit, blob) => {
      await token();
      let photo = null;
      if (blob) {
        photo = ses.id + '/' + newId() + '.jpg';
        await call('/storage/v1/object/' + ph(photo), {
          method: 'POST',
          body: blob,
          headers: { 'Content-Type': 'image/jpeg' },
        });
      }
      try {
        await rest('posts', { method: 'POST', json: { body, habit: habit || null, photo } });
      } catch (error) {
        if (photo)
          await call('/storage/v1/object/' + ph(photo), { method: 'DELETE' }).catch(() => {});
        throw error;
      }
    },
    unpost: async (p) => {
      if (p.photo) await call('/storage/v1/object/' + ph(p.photo), { method: 'DELETE' });
      await rest('posts?id=eq.' + p.id, { method: 'DELETE' });
    },
    cheer: (to_id, post_id, body) =>
      rest('cheers', { method: 'POST', json: { to_id, post_id, body } }),
    push: (data) =>
      token().then(() =>
        rest('snapshots?on_conflict=user_id', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          json: { user_id: ses.id, data, updated_at: new Date().toISOString() },
        }),
      ),
    destroy: async () => {
      await token();
      for (;;) {
        const l = await rest(
          'posts?select=id,photo&photo=not.is.null&limit=100&user_id=eq.' + ses.id,
        );
        if (!l.length) break;
        for (const p of l) {
          await call('/storage/v1/object/' + ph(p.photo), { method: 'DELETE' });
          await rest('posts?id=eq.' + p.id, { method: 'DELETE' });
        }
      }
      await rest('rpc/delete_account', { method: 'POST', json: {} });
      keep(null);
    },
  };
}
