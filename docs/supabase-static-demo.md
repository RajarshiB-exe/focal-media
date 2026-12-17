# Focal Media static portfolio demo

This adds an optional hosted portfolio mode to the existing project. The React/Vite app talks directly to Supabase Auth, Postgres, and Realtime using the **public anon key**. The existing Spring Boot + MySQL app, Docker Compose setup, STOMP chat, invitations, snaps, games, and payment code remain in place and continue to be the default mode.

The hosted community demo is intentionally a different product scope: signup is open, every authenticated account can read the same chat and member profiles, and there are no invitations, private-friends boundaries, payments, or server-side app API. Treat it as a demo, not a private community or a production security claim. The database RLS policies are the access boundary for this demo.

Unlike the Spring app's HttpOnly cookie session, the Supabase browser SDK persists its session in browser storage by default so it survives reloads. The frontend therefore must be protected against script injection; never render user-provided content as HTML. This is an intentional static-only architecture trade-off.

## Architecture

- Static React/Vite PWA: Cloudflare Pages is a straightforward free static host. Configure the project root as `frontend`, build command as `npm run build`, and output directory as `dist`.
- Supabase Auth: email and password signup/login, with the Supabase browser client restoring/refreshing sessions.
- Supabase Postgres: `profiles` and `chat_messages` tables, created by [`../supabase/schema.sql`](../supabase/schema.sql).
- Supabase Realtime: Postgres `INSERT` events update chat, while game and music room change subscriptions run only on those active screens.
- Daily puzzles are deterministic, bundled number sequences. Completion and streak are stored per account on that device only; no puzzle progress table or score endpoint is added.
- Tic-Tac-Toe uses two-player code rooms. Postgres RPC functions create/join rooms and validate turn, cell, membership, board, and outcome; clients cannot directly write game rows or scores. Rooms expire after six hours and expired rows are pruned only when a new room is created (no cleanup worker).
- Music room stores one shared Spotify link, play/pause intent, and position cue. It does not load or control audio; members open the official link and start playback themselves.
- No Spring backend, Docker service, MySQL, custom SMTP, or payment provider is used by this mode.

Reference: [Supabase Auth sessions](https://supabase.com/docs/reference/javascript/auth), [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security), [Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes), and [Cloudflare Pages build settings](https://developers.cloudflare.com/pages/configuration/build-configuration/).

The hosted PWA can sleep offline as a static shell, but authenticated actions and live chat require network access and an active Supabase project. Supabase Free projects can pause after a week of inactivity. The built-in Auth email sender is best-effort, currently limited to 2 messages/hour and only sends to addresses on the Supabase organization team. It is useful for initial testing, not general portfolio signup. For external email confirmation, configure an SMTP provider later; no SMTP server is part of this setup. You may disable email confirmation for a tightly controlled demo, but then email ownership is not verified.

## Supabase project setup

1. Create a Supabase project and choose a region. Save the project URL and the **publishable key** (or legacy anon public key) from the project API settings. Do not use a `service_role` or secret key in the frontend.
2. In **SQL Editor**, run the full contents of `supabase/schema.sql`. It is written to be re-runnable: it creates `game_rooms` and the singleton `music_room_state`, adds their RLS policies, grants only reads, and provides narrow authenticated RPC functions for writes. It also adds the tables to Realtime. No existing rows are deleted by the schema update.
3. In **Authentication → Sign In / Providers**, enable Email. Choose whether to require email confirmation. Hosted projects enable confirmation by default. With the default sender, test only with an organization team email; for public confirmation, configure custom SMTP.
4. Under **Authentication → URL Configuration**, set the Site URL to the eventual HTTPS Pages URL. Add that URL to the allowed redirect URLs. For local dev add `http://localhost:5173/**` and `http://localhost:5174/**`; for Vite preview add `http://localhost:4173/**`. Password recovery redirects to the current app origin, then Supabase Auth delivers the recovery session to the frontend, where the user chooses a new password.
5. Do not disable RLS or add broad `anon` policies. Chat/profile reads require `authenticated`; chat inserts are limited to the caller’s user ID and database rate-limited to one message per second. Game room reads are limited to host/guest; direct writes are revoked and all room operations use authenticated, validating RPCs. Music state is authenticated-readable and RPC-write-only, URL-validated, and rate-limited. Profile update grants exclude account IDs/timestamps.

No credentials are committed. Copy `frontend/.env.example` to `frontend/.env.local`, then fill in:

```dotenv
VITE_COMMUNITY_MODE=supabase
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<public-publishable-key>
# Dev/test only; keep false or unset by default.
VITE_ENABLE_TEST_SMS_AUTH=false
# Required only for the local test-number flow, and must match Supabase Auth's mapped test number.
VITE_SMS_TEST_PHONE=
```

The `VITE_` values are embedded in the static bundle by design. The publishable key is intended for frontend use only because the schema's RLS policies enforce data access. Never put a service-role or secret key into a `VITE_` variable, a Pages build variable, or source control.

## Run and build locally

```sh
cd frontend
cp .env.example .env.local
# Edit .env.local with your Supabase URL and publishable key
npm ci
npm run dev
```

Vite prints the local URL, normally `http://localhost:5173`. To check the production bundle:

```sh
npm run build
npm run preview -- --host 0.0.0.0
```

Set the local URL (and preview URL if needed) in Supabase Auth's allowed redirect URLs. Installability requires HTTPS in hosted environments; localhost is treated as a secure development origin by browsers.

### Password recovery

The login form sends `resetPasswordForEmail()` with the current origin as `redirectTo`. Add both local Vite origins above and the production HTTPS host to **Authentication → URL Configuration → Redirect URLs**. Recovery links open the app and Supabase emits the password-recovery auth event; the user then sets and confirms a new password. The frontend does not reveal whether an email address exists.

### SMS test numbers (never production SMS)

There is no reliable free production SMS sender included. Supabase requires an SMS provider for normal phone OTP and sends through a configured provider; this demo does not configure one. Supabase supports mapped test phone numbers with a fixed OTP, and those mappings skip SMS delivery. The UI is hidden in production builds and unless both local flags are set:

```dotenv
VITE_ENABLE_TEST_SMS_AUTH=true
VITE_SMS_TEST_PHONE=<one exact test phone number, digits with country code>
```

In **Authentication → Sign In / Providers → Phone**, enable phone login and configure the same number with a fixed test OTP and a short expiry. Supabase requires the Phone provider and an SMS-provider configuration even for test mappings; use only its documented test-number mechanism, do not add a paid provider/trial or real provider credentials for this demo, and leave the feature disabled if the dashboard requires real billing credentials. The frontend refuses to request a code for any number other than the configured one. Test-number authentication is intentionally not available in a production build; anyone with that number and fixed OTP can access that test account, so remove the mapping before public use. Verify provider settings and billing in Supabase before enabling the local flag.

Supabase Free currently includes 2 million Realtime messages and 200 peak connections. Keep the friend group small, use no polling, and avoid leaving room screens open. The demo loads at most the latest 100 chat messages per visit, but chat rows are not automatically deleted; review/clear demo data manually if it grows. Free projects can pause after a week with too little database activity.

### Music room behavior

Spotify’s Web Playback SDK requires Spotify Premium, and embed playback can depend on user interaction/browser policy. Focal Media therefore does not use the playback SDK, embed or proxy audio, or attempt cross-device seek/play control. The shared state is only an official Spotify URL plus a play/pause cue and position number; each member opens Spotify and controls their own player. This state sync is not audio sync.

## Static deployment steps (Cloudflare Pages)

These steps create a deployable configuration only when you perform them; nothing has been deployed from this repository.

1. Push the project to a Git provider accessible to Cloudflare Pages.
2. In Cloudflare Dashboard, open **Workers & Pages → Create application → Pages → Connect to Git** and select the repository.
3. Set the project root directory to `frontend`, framework preset to **Vite**, build command to `npm run build`, and build output directory to `dist`.
4. Add these build environment variables for both Preview and Production:
   - `VITE_COMMUNITY_MODE` = `supabase`
   - `VITE_SUPABASE_URL` = your Supabase project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = the public publishable key
5. Start the Pages build. The default `pages.dev` HTTPS URL can be used for the resume demo. Add the actual production URL to Supabase Auth's Site URL and allowed redirect URL list.
6. For a later config change, update the Pages environment variables and rebuild because Vite injects `VITE_` values at build time.

For another static host, use the same build command (`npm run build` from `frontend`), publish `frontend/dist`, and set the same three build variables. Configure SPA fallback to `index.html` if that host does not provide it automatically.

## Smoke-check the demo

1. Open the HTTPS static site and create an account. With email confirmation on, use a confirmed account/team email as described above, follow the confirmation link, then log in. To test without email, you can turn confirmation off in Supabase Auth; that leaves email ownership unverified.
2. Create a second account in another browser/private window. Send a message from each session and verify both views update without refreshing.
3. Edit the first user's profile and verify the member list/chat display updates. Attempting to update another user through the browser API must be rejected/affect zero rows by RLS.
4. Sign out, refresh, and confirm the signed-out screen appears; sign in again and refresh to confirm the Supabase session is restored.
5. On an HTTPS mobile browser, use the browser's install/add-to-home-screen control. Check that the PWA opens standalone and that mobile navigation/chat input remain usable.

The frontend project URL and publishable key are configured locally, but this repository has no Supabase CLI/database connection and the updated SQL/auth/realtime flows have not been run against the live project. Run the SQL, configure Auth redirects, and complete the smoke checks above before treating the hosted feature set as verified.
