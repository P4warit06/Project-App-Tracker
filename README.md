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

3. **Add the two accounts** under Authentication > Users. The sender should then change their
   password in the app, so that only they know it.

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

## Connect Shortcuts and LINE

Only needed if the sender wants the automatic sources.

1. **LINE only:** create a LINE Official Account, enable the
   [Messaging API](https://developers.line.biz/en/docs/messaging-api/getting-started/), and allow
   the bot to [join group chats](https://developers.line.biz/en/docs/messaging-api/group-chats/).
   Copy the channel secret into `supabase/functions/.env` (see `.env.example` there), then:

   ```bash
   npx supabase secrets set --env-file supabase/functions/.env
   ```

2. **Deploy the [functions](https://supabase.com/docs/guides/functions).** Leave out
   `line-webhook` if you do not use LINE.

   ```bash
   npx supabase functions deploy ingest line-webhook
   ```

3. **LINE only:** in the LINE Developers console, set the webhook URL to
   `https://YOUR_PROJECT_REF.supabase.co/functions/v1/line-webhook` and turn webhooks on. Then add
   the bot to a group with both of you.

The sender does the rest from their own page.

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
