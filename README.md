# Shared Status

A small two-person status app. One person (the **sender**) chooses what to share; the other
(the **viewer**) sees the current status and a timeline.

It collects nothing on its own: no location, no polling of LINE, TikTok or Roblox accounts,
no reading of another phone's notifications. Every update is something the sender sent.

## How privacy is enforced

The rules live in the database, using
[Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security),
so changing the browser code cannot get around them.

- Sharing is off until the sender turns it on.
- Only the sender can add, delete or share updates. The viewer can only read.
- Pausing hides everything from the viewer and sends no alert.
- Updates expire after 7 days. "Stop sharing and delete all" erases them at once.

**Limit:** whoever manages the Supabase project can read the database directly, including
paused entries. Tell the sender this before they join.

## Set up

Needs Node 22.18 or newer and a [Supabase](https://supabase.com/docs) project.

1. **Create the tables.** Either paste `supabase/migrations/*.sql` into the dashboard's SQL
   Editor, or use the [CLI](https://supabase.com/docs/guides/local-development):

   ```bash
   npx supabase link --project-ref YOUR_PROJECT_REF
   ```

   ```bash
   npx supabase db push
   ```

2. **Close registration.** Under Authentication settings, turn off new user sign-ups and
   anonymous sign-ins, and set the minimum password length to 12 or more.

3. **Add the two accounts** under Authentication > Users. Each person should type their own
   password.

4. **Give each account its role** in the SQL Editor:

   ```sql
   insert into public.profiles (user_id, role)
   select id, 'viewer' from auth.users where email = 'viewer@example.com';

   insert into public.profiles (user_id, role)
   select id, 'sender' from auth.users where email = 'sender@example.com';
   ```

5. **Configure the app:**

   ```bash
   cp .env.example .env
   ```

   Fill in the project URL and the **publishable** key. The build refuses a secret key.

6. **Run it:**

   ```bash
   npm install
   ```

   ```bash
   npm run dev
   ```

## Deploy

On [Cloudflare Pages](https://developers.cloudflare.com/pages/), use build command
`npm run build` and output directory `build`, and set `SUPABASE_URL`,
`SUPABASE_PUBLISHABLE_KEY` and `NODE_VERSION=22`. Security headers are in `static/_headers`.

## Try it without any accounts

The demo is the real screens running on invented data, with a scripted partner. It has no
backend and builds to a single file, `build-demo/index.html`.

```bash
npm run build:demo
```

LINE, Place, TikTok and Roblox cards appear there as previews only. In the app itself, the only
connected source is the status the sender taps.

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
- An optional [Shortcuts](https://support.apple.com/guide/shortcuts/welcome/ios) automation on
  the sender's own phone.
