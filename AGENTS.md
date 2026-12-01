# Lapwing Studio

This project is a dependency-free, static browser course. Run `npm run dev` from the repository root and open http://localhost:4173. Run `npm test` for the Node tests. Desktop browser coverage lives in `test/browser_smoke.py` and uses Python Playwright with Chromium. Run it with the dev server already running, or set `APP_URL` to test a deployment.

## Sources of truth

- [Lapwing for Beginners](https://lapwing.aerick.ca/) determines the teaching rules and sequence. Each lesson links to a source chapter. Keep lesson prose original, and do not copy the GPL-3.0 book's text or graphics into the app.
- [Lapwing AIO](https://github.com/aerickt/plover-lapwing-aio) determines accepted dictionary outlines and QWERTY key bindings. The current extract comes from base blob `b405cd6d7b61cc50a96ca4af8d4ad79023a71aa2`, numbers blob `e7a3f622cb9fb4a3d7c9be7f2517956c994b94e2`, and commands blob `32faacb3dabd1520a62ffab84d03034aebc4cfa7`. Keyboard bindings were checked against system.py blob `85ae3c91f49cc590abd9c698c667d94be76fd3ea`. Use Lapwing's number key behavior. Q is # and A is S-.
- [Plover documentation](https://plover.readthedocs.io/en/latest/api/machine_keymap.html) describes physical-to-logical key mapping and the format of a stroke. Plover's stock dictionary belongs to a different theory.
- The shuffle in `public/src/jig-shuffle.js` comes from Steno Jig. Keep both upstream MIT notices in `public/LICENSES` and keep them reachable from the credits page.

## Architecture

| File | Responsibility |
| --- | --- |
| `keyboard.js` | QWERTY positions, logical steno keys, canonical notation, event-to-chord collection, and release and arpeggiation modes |
| `dictionary.js`, `translation.js` | Curated Lapwing entries, multi-stroke matching, and simple punctuation, prefix, suffix, and number formatting |
| `curriculum.js` | Ordered modules, explicit lesson prerequisites, target outlines, referenced chapters, and mastery thresholds |
| `exercises.js` | Imitate, practice, and recall queues, mastery checks, and adaptive review ranking |
| `progress.js` | Versioned progress, accuracy and timing aggregates, spaced review, history, and a replaceable persistence interface |
| `view.js`, `app.js`, `style.css` | Keyboard rendering, beginner lesson flow, diagnostics, preferences, and presentation |

## Extending the course

Teach each new target in its demonstration before it appears in an exercise. Keep prior targets restricted to prerequisites, and separate raw sound prompts from English translation prompts. A stroke like S can represent the initial S sound inside a word and translate to a brief when entered on its own. Treat capitalization and punctuation as formatting in the curated translator.

Keep lesson and target IDs stable once published. Migrate the versioned progress schema when storage changes. Schedule review using mastered targets, due dates, and past accuracy. The course uses an 80% first-try recall threshold by default, with an unlimited-length attempt and zero speed requirements.

Keep device-specific APIs outside the lesson runner. A future steno device adapter can emit the same canonical stroke payload as the browser keyboard. A future cloud adapter can implement persistence against the versioned state and define cross-device conflict resolution. The app can sync progress through Google sign-in. It has no telemetry or server-side keyboard input.

## Deployment

The Vercel project root is this directory and its static output directory is `public`. Keep ordinary browser modules served over HTTP. The separate credits page and license files are part of the static deployment. If applying this work to the upstream fork, retain the original Steno Jig pages and serve Lapwing Studio through Vercel's public output directory.

## Cloud progress

The static course stays usable without an account. The Vercel function at `api/lapwing.js` uses Supabase Auth with Google and a server-side PKCE exchange. Supabase tokens are kept in scoped HTTP-only cookies and are not sent to frontend JavaScript. Keep the production callback in Supabase's redirect allowlist. The publishable key is safe to include in the code. Never use a service-role key for this flow.

The LifeOS project hosts `lapwing_sync_devices`. Its row-level security restricts authenticated clients to their own user ID. The endpoint only accesses this table. `public/src/cloud-progress.js` imports local progress on first sign-in and combines distinct device contributions so retries do not double-count attempts. Input settings stay device-local. Sign-out keeps the local copy, and a browser linked to one account must use a separate browser profile to sync a different account. Sync transfers mastered lessons and recorded practice, while the current exercise position is session-only.

Lapwing is also mounted at `https://nattie.co/steno/`. The personal site rewrites the subpath to this Vercel project and forwards `/steno/api/lapwing` to `api/steno-lapwing.js`. The public API wrapper defines the mounted origin and scoped cookie path. Keep both exact Supabase callback URLs enabled. The static Python dev server works without the sync endpoint. Run `npm test` for sync and authorization checks.
