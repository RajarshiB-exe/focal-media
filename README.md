# Focal Media

Focal Media includes a full-stack private friends community built as separate React/Vite and Spring Boot applications with MySQL persistence. The frontend also has an opt-in Supabase static portfolio demo mode for hosted authentication, profiles, live chat, dashboard, daily puzzles, validated Tic-Tac-Toe rooms, and shared music-room cues. These are separate configurations: the static demo is open-signup and is not invite-only or a private friends group.

## Run locally

1. Copy `.env.example` to `.env` and update the local database passwords.
2. Run `docker compose up --build` from the repository root.
3. Open [http://localhost:5173](http://localhost:5173). The API is on port 8080 and OpenAPI UI is at `/swagger-ui/index.html`.

The compose development configuration exposes email verification links in the registration response when SMTP is unavailable. Set `EXPOSE_VERIFICATION_LINK=false` and configure SMTP for deployments. Never expose verification links in production.

For frontend work, use `cd frontend && npm install && npm run dev`. For backend work, start MySQL then run `cd backend && mvn spring-boot:run`.

## Implemented flows

- Session authentication uses BCrypt password hashes, HttpOnly SameSite cookies, CSRF tokens, invite validation/redemption, email verification, resend verification, password reset, and in-memory attempt limits for login/registration/reset requests.
- Administrators can create single-use expiring invitations from the profile screen. Admin REST endpoints also list/revoke invitations, inspect members/payments, and suspend/reactivate non-admin accounts.
- Dashboard and profile information comes from REST APIs. Members can update their display name and bio.
- Group chat persists messages in MySQL and uses the configured STOMP/WebSocket broker for live delivery. The backend derives sender identity and limits message frequency.
- Snap uploads are decoded, dimension/size checked, re-encoded as JPEG, and stored through a provider abstraction. Local storage remains the default; private S3-compatible buckets such as Cloudflare R2 can be enabled with environment variables. Authenticated media routes proxy bytes from storage, and MySQL stores each snap’s object key, provider, MIME type, size, dimensions, status, and optional expiration time. Multiple daily snaps are allowed; one per-member participation record drives the group streak in the configured timezone.
- Number Guess and Reaction Time persist server-created sessions and server-validated scores. Tic-Tac-Toe validates turns and moves on the server, syncs the active match by polling, and records both players' results. Scores feed history and the filtered leaderboard.
- Optional paid registration creates Razorpay test-mode orders, verifies the checkout HMAC and captured payment with Razorpay's API, and handles signed webhooks idempotently. Accounts remain pending until server verification activates them.

## Configuration

See `.env.example`. Core options include the MySQL credentials, `GROUP_TIMEZONE`, `COOKIE_SECURE`, optional mail configuration, and optional `PAYMENT_REQUIRED` plus a registration fee and Razorpay test credentials. Razorpay payment mode rejects live key IDs; use test credentials only. Payment is disabled by default for local development.

Set `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_USERNAME`, and a 16+ character `BOOTSTRAP_ADMIN_PASSWORD` to create the first administrator. The bootstrap runs only when that email does not already exist.

## Data and deployment notes

- For the Northflank first-host deployment steps and service configuration, see [docs/northflank.md](docs/northflank.md). The prior OCI/Compose hosting option remains documented in [docs/deployment.md](docs/deployment.md). Local `docker-compose.yml` remains the development workflow.

- Cloudflare R2 integration uses the S3 API and keeps the bucket private. The application does not return permanent object URLs or storage credentials; media is streamed through an authenticated API endpoint. Snap expiration is disabled when `SNAP_EXPIRATION_DAYS=0`; positive values enable scheduled deletion.
- The chat broker is Spring's simple in-process broker. It supports a single backend instance; use a shared broker before horizontally scaling.
- Email verification and reset delivery require a working SMTP server. If delivery fails, local development can expose verification links; production should keep that option disabled and configure SMTP.
- Tests cover invite-only registration and password reset; snap upload, authenticated retrieval, owner-only deletion, inactive-member denial; local adapter upload/read/delete; and S3 API adapter roundtrip and failure handling against a local protocol test server. Cloudflare R2 itself has not been tested with live credentials.
- Payment code is present but should be enabled only after configuring Razorpay test credentials, registering the webhook URL, and verifying the full test-mode flow.

## Configure Cloudflare R2 for private snaps

1. In the Cloudflare dashboard, open **R2 Object Storage** and create a bucket (for example, `focal-media-snaps`). Leave public access disabled; no custom domain is needed because Focal Media streams images through its authenticated API.
2. Create an R2 API token scoped to that bucket with object read/write permissions. Copy the access key ID and secret once; do not put them in frontend settings or source control.
3. Set these values in the backend environment (or local `.env` used by Compose):

   ```dotenv
   STORAGE_PROVIDER=s3
   STORAGE_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
   STORAGE_BUCKET=focal-media-snaps
   STORAGE_ACCESS_KEY=<R2 access key ID>
   STORAGE_SECRET_KEY=<R2 secret access key>
   STORAGE_REGION=auto
   SNAP_EXPIRATION_DAYS=0
   ```

   `PUBLIC_APP_URL` is not needed: clients use the authenticated `/api/v1/snaps/media/{key}` endpoint. The endpoint and credentials are consumed only by Spring Boot. Keep `.env` private and restart the backend after changing values.
4. Log in as an active member, open **Daily Snaps**, select or capture a JPEG/PNG, preview it, and upload. The existing upload progress UI remains in place. The snap should appear in the feed; opening its image fetches the authenticated media endpoint, which retrieves the private object from R2.
5. To check deletion, delete your own snap; the API marks it pending, deletes the object, and then removes its row. If storage is temporarily unavailable, the row remains pending and the scheduled worker retries. To enable automatic expiration, set `SNAP_EXPIRATION_DAYS` to a positive number; zero disables expiration.

The S3 adapter is exercised against a local S3-protocol server in tests. This repo has not been configured with a real R2 bucket or credentials, so verify a test upload, retrieval, and deletion against your R2 test bucket before calling the integration production-ready.

## Mobile and PWA

The app retains its five-item mobile bottom navigation, desktop sidebar, safe-area and keyboard-aware layouts, mobile camera/gallery selection, compressed snap uploads, touch game controls, install prompt, manifest, icons, and production service worker. Installability requires HTTPS outside localhost.

## Static hosted portfolio demo

See [docs/supabase-static-demo.md](docs/supabase-static-demo.md) for the opt-in Supabase Auth/Postgres/Realtime setup, Cloudflare Pages build settings, password recovery redirect config, development-only mapped phone OTP, room RLS/RPC setup, and known limits. The music room synchronizes intent/position cues only and does not control audio. The default frontend mode remains the existing Spring Boot app; set `VITE_COMMUNITY_MODE=supabase` to use the static demo.
