# Nearly

A yearly planner that turns real progress into a living scene. You set a goal with a number, log what you actually do, and a rocket, a lighthouse, a bonsai, a climber, a reef or an origami crane moves with you.

[Leer en español](README.es.md)

![Year view: a lighthouse scene above a grid with every day of the year](docs/year.png)

## What it does

- **Year**: every day of the year on one screen. Drag to create a plan, move it or stretch it. Plans can repeat on chosen weekdays.
- **Month**: a calendar with the target for that month.
- **Goal**: as many goals as you want, each with its own number, chart and scene. The gap is split equally between the months.
- **Habits**: tap a tile when it is done and see the month at a glance. Connect a habit to a goal and each tick adds to it: one hour studied, or one book every 20 times.
- **Board**: notes and images you can move around.
- **Friends**: see how your friends are doing, cheer them on and share photos. People only see each other after accepting a request.
- **Sync**: the same planner on your phone and computer when you log in. It also works offline.
- **Widget**: a small floating window for computers, with your scene and one square per habit. It stays on top in Chrome and Edge.
- English and Spanish, light and dark, five accent colours.

Only results move the scene: the ones you log and the ones your connected habits add. Plans and unconnected habits do not.

![Goal view: a bonsai scene, the numbers and a chart of plan against results](docs/goal.png)

<img src="docs/widget.png" width="340" alt="Desktop widget: a lighthouse scene above one square per habit">

## Install it on your phone

Nearly is a web app, so it is not in the App Store or Google Play. Open **https://liinshaan.github.io/Nearly/** on your phone and add it to your home screen.

**iPhone or iPad**

1. Open the address in Safari.
2. Tap **Share**, then **Add to Home Screen**.
3. Open Nearly from its new icon.

**Android**

1. Open the address in Chrome.
2. Open the **⋮** menu and tap **Add to Home screen** or **Install app**.
3. Open Nearly from its new icon.

To see the same planner on your phone and computer, create an account in **Friends** and log in on both. On iPhone, log in from the icon, because the installed app may not share data with Safari.

## Run it

There is no build step. Open `index.html` in a browser, or serve the folder:

```sh
npm start
```

Installing it as an app needs HTTPS.

## Set up your own server

Everything except Friends and sync works without a server. For those two, create a free [Supabase](https://supabase.com) project:

1. Run `supabase/schema.sql` in the SQL Editor.
2. Put the project URL and the **publishable** key in `js/config.js`. Never use the secret key.
3. Before opening sign-up to the public, turn on email confirmation and set up an email provider.

## How it is built

Plain HTML, CSS and JavaScript, with no framework and no runtime dependencies. The scenes are SVG drawn in code. Data lives in IndexedDB, and Supabase stores accounts, friendships, photos and the synced copy.

| File                                                            | What it holds                              |
| --------------------------------------------------------------- | ------------------------------------------ |
| `js/core.js`, `calendar.js`, `i18n.js`, `translations.js`       | Helpers, dates and languages               |
| `js/storage.js`, `model.js`                                     | Records, undo, goals and progress          |
| `js/scenes.js`                                                  | The six scenes                             |
| `js/habit-links.js`                                             | Connection between habits and goals        |
| `js/*-view.js`, `plan-dialog.js`, `questions.js`, `settings.js` | One file per screen                        |
| `js/api.js`, `sync.js`, `config.js`, `demo-api.js`              | Server connection and sync                 |
| `js/widget.js`, `install.js`, `main.js`                         | Floating window, installation and start-up |
| `supabase/schema.sql`                                           | Tables and access rules                    |

Two decisions worth knowing:

- **Sync by record.** Each goal, plan, result or habit day travels separately with the time of its last change, and the newest wins. Two devices can change different things offline without overwriting each other.
- **Access rules in the database.** Row level security decides who can read what, so privacy does not depend on the page. `npm install && npm test` checks those rules in an in-memory Postgres.

## Known limits

- There is no password recovery yet, because it needs an email provider.
- Board images stay on the device where they were added.
- A web page cannot create home screen widgets, so phones get an icon.

## Author

Linshan Yang Liu · linshanyang8@gmail.com
