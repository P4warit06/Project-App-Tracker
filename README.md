# Shared Status

A small two-person status app. One person (the **sender**) chooses what to share; the other
(the **viewer**) sees the current status and a timeline.

Every update comes from the sender: a status they tap, a Shortcut they set up on their own iPhone
(Roblox, TikTok, places), or their messages in a LINE group they link. The app never polls anyone's
accounts, stores no coordinates and cannot read another phone's notifications.

Give the sender [their own setup guide](docs/partner-setup.md).

## How privacy is enforced

The rules live in the database, using
[Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security),
so changing the browser code cannot get around them.

- Every source is off until the sender turns it on.
- Only the sender can add, delete or share updates. The viewer can only read.
- Switching a source off hides it from the viewer and sends no alert.
- Updates expire after 7 days. "Delete all" erases them at once.
- Shortcut tokens are stored only as a hash and stop after 30 days unless the sender renews them.
- The LINE bot stores messages only from the sender, only in the group they linked with a code
  created on their own page.

**Limit:** whoever manages the Supabase project can read the database directly, including
paused entries. Tell the sender this before they join.

## Put it online

Follow [docs/deploy.md](docs/deploy.md). It uses Supabase for the database and
[Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/) for the
page, and needs only a browser.

## Work on it locally

Needs Node 22.18 or newer, and Docker for the local
[Supabase stack](https://supabase.com/docs/guides/local-development).

```bash
npm install
```

```bash
npx supabase start
```

```bash
cp .env.example .env
```

Put the local URL and **publishable** key that Supabase prints into `.env`. The build refuses a
secret key. Then:

```bash
npm run dev
```

To try the LINE and Shortcut functions, copy `supabase/functions/.env.example` to `.env` beside it
and run:

```bash
npx supabase functions serve
```

Build the real app last if you use `npm run preview`: the preview shows whichever of the app and the
demo was built most recently.

## Try it without any accounts

The demo is the real screens running on invented data, with a scripted partner. It has no
backend and builds to a single file, `build-demo/index.html`.

```bash
npm run build:demo
```

## Test

```bash
npm test
```

```bash
npm run check
```

The access-rule tests need a local Postgres server:

```bash
npm run test:rls
```

## Not built yet

- Installing to the Home Screen and
  [push alerts on iOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
  Until then the viewer updates while the app is open.
- Filtering the timeline by source.

These are not possible: private LINE chats, TikTok repost times, anything inside Love8, and
detecting the Roblox game automatically.
