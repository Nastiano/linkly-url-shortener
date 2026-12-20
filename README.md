# Linkly

URL shortener with custom aliases and click counts. An independent portfolio project: a small, working demo, not a commercial product.

**Live demo:** not published yet. After deployment it will be at https://nastiano.github.io/linkly-url-shortener/ (GitHub Pages).

## Purpose

Shows careful handling of untrusted input (what may be shortened and what may not), a database where visitors can resolve a link but can never read anyone's data, and an honest account of what a static host can and cannot do for redirects.

## Key features

- **Shorten** an http(s) address, with an optional alias (3 to 32 letters, numbers, `-` or `_`) or a random 6-character code that avoids look-alike characters (no `0`, `o`, `1`, `l`, `i`).
- **Short link format:** `<site>#/r/<code>`. Opening it looks the code up, counts one click and sends the visitor to the destination. The page shows the destination's host while it does so.
- **Panel:** each link shows its short address, its destination, total clicks and a 7-day bar chart. You can copy the short link, switch it off and on (a switched-off link leads nowhere and counts nothing), change its destination, and delete it after a confirmation.
- **Refused on purpose:** any scheme other than `http`/`https` (`javascript:`, `data:`, `file:`…), addresses with a user name or password, addresses with spaces or control characters, addresses over 2048 characters, links to the site that serves the app (they would loop), and reserved aliases (`admin`, `api`, `r`, `new`, `links`, `login`, `logout`, `help`, `about`, `stats`, `static`, `assets`, `index`).
- **Limit:** 20 links per user, to keep a public demo bounded.
- **Privacy:** a click is stored only as a count per link and day. No IP address, user agent or referrer is recorded.
- Light, dark and system theme; English and Spanish; labelled controls, visible focus, reduced motion respected.
- No invented data: the panel starts empty. Three clearly labelled example links (pointing at `example.com` and `example.org`) are added only when you press "Add example links".

## Screenshots

![Linkly panel on desktop](docs/screenshot.webp)

![Linkly link list on a phone](docs/screenshot-phone.webp)

The screenshots are of the production build with the three example links plus one link created by hand (`q-summary`). All counts are zero because nothing had been followed.

## Technology stack

React 19, TypeScript, Vite, Tailwind CSS 4. Two storage options behind one interface:

- **Local mode** (default, no configuration): links in the browser's `localStorage`. Short links work only in that browser, and clicks count only visits made from it.
- **Live mode:** [Supabase](https://supabase.com) (PostgreSQL + Row Level Security + anonymous sign-in), enabled by setting `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` at build time. Short links then work for anyone.

No Spring Boot, no Redis, no server code of its own.

## How the redirect works (and what it is not)

GitHub Pages serves static files and cannot answer a request with an HTTP 301/302. The redirect is therefore **client-side**: the page behind `#/r/<code>` loads, asks the database for the destination (the `linkly_resolve` function, callable without signing in) and then calls `location.replace`. That means:

- it is not a real 301: crawlers and tools that do not run JavaScript will not follow it;
- the fragment (`#/r/...`) is never sent to the server, which is what lets it work on a static host without any rewrite rules;
- the visitor briefly sees a page that says where they are being sent.

A production shortener would put this behind a server or edge function that answers with a real redirect.

## Architecture

```
src/lib/rules.ts       URL and alias validation, code generation, last-7-days helper
src/lib/repository.ts  the Repository interface, LocalRepository and SupabaseRepository
src/lib/route.ts       hash routing: #/ is the panel, #/r/<code> is the redirect
src/hooks/useLinks.ts  loading and actions, with readable error messages
src/components/        Admin, LinkCard, Redirect, frame bar, theme toggle, modal
supabase/migrations/   tables, constraints, limit trigger, RLS policies, linkly_resolve()
supabase/test/         RLS tests, run on a throwaway local PostgreSQL
```

Data model: `linkly_links` (owner, code, url, active) and `linkly_clicks` (link, day, clicks).

Design choices:

- **The same rules in two places.** `rules.ts` validates in the browser for fast, readable messages; the table's `CHECK` constraints enforce the same rules in the database, so a modified client cannot store `javascript:` links or reserved codes.
- **Row Level Security.** Owners can read and change only their own links and read only their own click counts. Nobody can insert clicks directly.
- **`linkly_resolve(code)`** is `SECURITY DEFINER`: for an active link it adds one to today's count and returns the destination, otherwise it returns nothing. It is the only thing a signed-out visitor can call, and it reveals nothing else.
- Following a short link does not trigger an anonymous sign-in, so a visit does not create a user.

## Installation

```bash
npm install
npm run dev
```

To use Supabase instead of the browser's storage, create a project, apply `supabase/migrations/*.sql`, enable anonymous sign-ins, and copy `.env.example` to `.env` with the project URL and the **publishable** key. Never put a secret or service-role key in this app.

| Command | What it does |
| --- | --- |
| `npm run build` | type-check and production build |
| `npm run lint` | oxlint |
| `npm run typecheck` | `tsc -b` |
| `npm test` | Vitest: rules, repositories, UI |
| `npm run test:e2e` | Playwright, desktop and phone, on the production build |
| `npm run test:rls` | applies the migration to a throwaway local PostgreSQL and runs the RLS tests |

## Tests

Run on 2026-12-19: lint, type-check and build clean; 39 unit and component tests; 8 Playwright tests (4 scenarios on desktop and on a phone viewport; the destination sites are answered by the test itself, not contacted); the RLS suite passes on PostgreSQL 16 with a minimal stand-in for Supabase's roles and `auth.uid()`.

**Not verified:** a real Supabase project. `SupabaseRepository` is covered only by its row-mapping tests and by the SQL tests; sign-in and the calls through the Supabase client have not been run against a live project.

## Deployment

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages (Settings → Pages → Source: GitHub Actions). Without Supabase variables the published demo runs in local mode. To publish in live mode, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as repository variables.

## Limitations

- Client-side redirect only (see above); no 301, no link previews.
- No accounts: in live mode the owner is an anonymous session in one browser. Clearing the browser's data loses access to the panel, although the short links keep working.
- Local mode counts only visits made from the same browser.
- A destination is not checked for safety or availability; Linkly does not fetch it. Anyone can shorten any http(s) address, so a public deployment can be used to disguise links. A real service would add abuse reporting and scanning.
- Click counts are per day in UTC and kept for the last 30 days in local mode.

## Licence

MIT (see `LICENSE`). Third-party packages: `THIRD_PARTY_NOTICES.md`.
