/**
 * Invented friends, to try the screen without a server. Lives in memory only.
 */

function createDemoApi() {
  const t = today(),
    n = dayIndex(t),
    ago = (h) => new Date(Date.now() - h * 36e5).toISOString(),
    pic = (a) =>
      'data:image/svg+xml,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 360">' + a + '</svg>',
      );
  const D = {
    me: { id: 'yo', name: translate('Tú'), code: '7F3A9C21BE' },
    people: [
      {
        id: 'n',
        name: 'Nora',
        state: 'friend',
        snap: {
          scene: 'reef',
          pct: 0.38,
          goals: [
            {
              title: translate('Correr'),
              unit: translate('kilómetros'),
              start: 0,
              target: 500,
              now: 230,
            },
            {
              title: translate('Leer más'),
              unit: translate('libros'),
              start: 0,
              target: 20,
              now: 6,
            },
          ],
          habits: [
            { name: translate('Hacer ejercicio'), done: [n, n - 1, n - 3].map(isoDate) },
            { name: translate('Leer'), done: [n - 1, n - 2, n - 4].map(isoDate) },
          ],
          plans: [
            {
              title: translate('Carrera de 10 km'),
              start: isoDate(n + 9),
              end: isoDate(n + 9),
              work: true,
            },
          ],
        },
      },
      {
        id: 'm',
        name: 'Marc',
        state: 'friend',
        snap: {
          scene: 'climb',
          pct: 0.17,
          goals: [
            {
              title: translate('Preparar un examen'),
              unit: translate('horas'),
              start: 0,
              target: 120,
              now: 20,
            },
          ],
          habits: [{ name: translate('Estudiar'), done: [n, n - 2].map(isoDate) }],
          plans: [],
        },
      },
      { id: 'j', name: 'Júlia', state: 'in' },
    ],
    posts: [
      {
        id: '1',
        uid: 'n',
        name: 'Nora',
        body: translate('8 km antes de clase. Hoy ha costado.'),
        habit: translate('Hacer ejercicio'),
        at: ago(3),
        photo: pic(
          '<rect width="520" height="360" fill="#f3b49a"/><circle cx="370" cy="150" r="52" fill="#fff3df"/><path d="M0 220Q130 120 270 210T520 180V360H0Z" fill="#8d5a6b"/><path d="M0 270Q200 210 520 260V360H0Z" fill="#4c3346"/><path d="M190 360L262 252H276L350 360Z" fill="#d9c8c4"/>',
        ),
      },
      {
        id: '2',
        uid: 'm',
        name: 'Marc',
        body: translate('Tema 4 terminado.'),
        habit: translate('Estudiar'),
        at: ago(20),
      },
    ],
    cheers: [{ name: 'Nora', body: translate('¡Vamos!'), at: ago(5) }],
  };
  const ok = async (f) => f?.();
  return {
    signedIn: () => true,
    signOut: () => ok(),
    all: async () => D,
    request: (c) =>
      ok(() => {
        D.people.push({ id: newId(), name: translate('Código {0}', c.slice(0, 10)), state: 'out' });
      }),
    renew: () =>
      ok(() => {
        D.me.code = Math.random().toString(16).slice(2, 12).toUpperCase();
      }),
    accept: (i) =>
      ok(() => {
        const p = D.people.find((p) => p.id == i);
        p.state = 'friend';
        p.snap = { pct: 0, goals: [], habits: [], plans: [] };
      }),
    remove: (i) =>
      ok(() => {
        D.people = D.people.filter((p) => p.id != i);
        D.posts = D.posts.filter((p) => p.uid != i);
      }),
    photo: async (p) => p,
    post: (body, habit, blob) =>
      ok(() =>
        D.posts.unshift({
          id: newId(),
          uid: 'yo',
          name: translate('Tú'),
          body,
          habit,
          photo: blob && URL.createObjectURL(blob),
          at: ago(0),
        }),
      ),
    unpost: (p) =>
      ok(() => {
        D.posts = D.posts.filter((x) => x.id != p.id);
      }),
    cheer: () => ok(),
    push: () => ok(),
    destroy: () => ok(),
  };
}
