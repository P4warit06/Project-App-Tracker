# Put the app online

Everything here is done in a browser. You need a free [Supabase](https://supabase.com/dashboard)
account and a free [Cloudflare](https://dash.cloudflare.com/) account.

**Never paste a password, access token or secret key into a chat, an issue or a file in this
repository.** Menu names can change slightly over time.

Before you start, show the person who will share [their guide](partner-setup.md), so they know
what you will see.

## 1. Create the Supabase project

1. In the Supabase dashboard, create a new project. Choose a region near you.
2. Generate a strong database password and save it in a password manager.
3. When the project is ready, note the **Project ID** under **Project Settings > General**. It is
   the short code that is also in your project's address.

## 2. Close registration

1. Open **Authentication > Sign In / Providers**.
2. Turn off **Allow new users to sign up**, and make sure anonymous sign-ins are off.
3. Open the **Email** provider and set the minimum password length to **12**.

If registration stayed open, strangers could create accounts. They still could not see any data,
because the database only answers accounts you give a role in step 5.

## 3. Give GitHub access to the project

1. In Supabase, open [Access Tokens](https://supabase.com/dashboard/account/tokens) and generate
   a token. Limit it to **this project only**, with these
   [permissions](https://supabase.com/docs/guides/platform/personal-access-tokens):

   | Permission | Access |
   |---|---|
   | Project settings | Read only |
   | API keys | Read only |
   | API key secrets | Read only |
   | Edge Functions | Read and write |

2. In this GitHub repository, open **Settings > Secrets and variables > Actions** and add three
   [repository secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions):

   | Name | Value |
   |---|---|
   | `SUPABASE_ACCESS_TOKEN` | The token you just created |
   | `SUPABASE_DB_PASSWORD` | The database password from step 1 |
   | `SUPABASE_PROJECT_ID` | The Project ID from step 1 |

## 4. Create the tables and the Shortcut receiver

1. In GitHub, open **Actions > Deploy Supabase** and choose **Run workflow** on `main`.
2. Leave the LINE box empty for now.
3. Wait for the green check. If it is red, open the run to see which step failed.

Run it again whenever `supabase/` changes. It applies only what is new.

## 5. Add the two accounts

1. In Supabase, open **Authentication > Users** and add two users, each with an email and a
   first password. Choose the option that confirms the email automatically.
2. Open the **SQL Editor**, put in the two real email addresses, and run:

   ```sql
   insert into public.profiles (user_id, role)
   select id, 'viewer' from auth.users where email = 'YOUR_EMAIL';

   insert into public.profiles (user_id, role)
   select id, 'sender' from auth.users where email = 'PARTNER_EMAIL';
   ```

3. Check the result. It must show two rows, one `viewer` and one `sender`:

   ```sql
   select role, email from public.profiles join auth.users on id = user_id;
   ```

## 6. Put the page online

1. In Supabase, under **Project Settings > API Keys**, copy the **publishable** key. Never use a
   secret key here; the build refuses one.
2. In Cloudflare, open **Workers & Pages**, select **Create application**, then **GitHub**, and
   choose this repository.
3. Use these settings:

   | Setting | Value |
   |---|---|
   | Worker name | `shared-status` |
   | Production branch | `main` |
   | Build command | `npm run check && npm test && npm run build` |
   | Deploy command | `npx wrangler deploy` |

4. Add two **build** variables:

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | `https://YOUR_PROJECT_ID.supabase.co` |
   | `SUPABASE_PUBLISHABLE_KEY` | The publishable key |

5. Select **Save and Deploy**. Your address ends in `.workers.dev`.

The Worker name must match `name` in `wrangler.jsonc`, or the build fails. Later changes to `main`
go online automatically.

## 7. First sign-in

1. Open the address on your iPhone and sign in. You should see "No status to show."
2. The sender opens it on their own iPhone, signs in, changes the password, and chooses what to
   share. [Their guide](partner-setup.md) covers the rest.
3. When they tap a status, it should appear on your screen within seconds while the app is open.

## 8. LINE (optional)

1. Create a LINE Official Account, enable the
   [Messaging API](https://developers.line.biz/en/docs/messaging-api/getting-started/), and allow
   the bot to [join group chats](https://developers.line.biz/en/docs/messaging-api/group-chats/).
2. Copy its **Channel secret**. In Supabase, open **Edge Functions > Secrets** and add it as
   `LINE_CHANNEL_SECRET`.
3. Run **Deploy Supabase** again in GitHub, this time with the LINE box ticked.
4. In the LINE Developers console, set the webhook URL to
   `https://YOUR_PROJECT_ID.supabase.co/functions/v1/line-webhook` and turn on webhooks.
5. Add the bot to a group with both of you. The sender then links it from their own page.

## If something goes wrong

| You see | Likely cause |
|---|---|
| "This account has not been set up for the app." | Step 5: the email in the SQL did not match |
| "Could not sign in." | Wrong password, or the user's email was not confirmed in step 5 |
| Build error "SUPABASE_URL is not set" | Step 6: the variables were added as runtime variables, not build variables |
| The app stopped loading data after a quiet week | Supabase [paused the free project](https://supabase.com/docs/guides/platform/free-project-pausing). Restore it in the dashboard |
| The workflow fails at "Connect to the project" | A wrong Project ID, or the token is missing a permission |
| The workflow fails at "Create or update the tables" | A wrong database password |
