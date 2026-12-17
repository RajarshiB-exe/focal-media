# Focal Media deployment preparation

This is a deployment configuration, not a deployment. No cloud services or credentials have been provisioned, and Cloudflare R2 has not been tested with a live bucket in this task.

## Recommended $0 architecture for an initial private-group trial

Use one Oracle Cloud Infrastructure (OCI) Always Free Ampere A1 VM for the existing Docker Compose production stack. It runs the React/Vite static site, Spring Boot 3 API and STOMP endpoint, and MySQL 8.4 with a persistent Docker volume. Caddy terminates HTTPS and serves the site on the same hostname. Keep snap files in a private Cloudflare R2 bucket. Use a free DuckDNS hostname such as `focal-friends.duckdns.org` and Caddy's automatic HTTPS certificate.

This is the best free fit for the existing topology because it keeps the browser, session cookie, CSRF cookie, REST API, and `/ws` chat endpoint on one origin. The reverse proxy forwards HTTP and WebSocket traffic to the same backend. It avoids third-party cookie blocking and does not require an API CORS exception in normal production use. The Compose network does not publish MySQL or Spring Boot ports to the internet.

OCI currently lists Always Free A1 compute equivalent to 2 OCPUs and 12 GB memory, and an Always Free MySQL HeatWave database with 50 GB storage is available. This prepared Compose stack instead runs the project's pinned MySQL 8.4 container on the VM's persistent boot volume, avoiding managed-DB network/TLS setup and keeping the DB version aligned with local development. Oracle Always Free capacity can be unavailable in some regions; idle free VMs may be reclaimed, and free MySQL has no SLA, no HA, and limited backup recovery. Treat this as a trial host, back up MySQL off-host, and keep R2 objects and database backups separate from the VM. Sources: [OCI Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), [Oracle MySQL HeatWave Always Free](https://docs.oracle.com/en-us/iaas/mysql-database/doc/features-mysql-heatwave-service.html).

Cloudflare Pages or Render Static Sites are free options for the frontend, and Render supports WebSockets on free web services. They are not selected for this configuration: splitting the frontend and API across provider hostnames introduces cross-origin session/CORS settings, and Render's free backend sleeps after 15 minutes without inbound HTTP/WebSocket messages and has an ephemeral filesystem. Render does not offer MySQL as a free managed database; its free database is Postgres and expires after 30 days. Aiven stopped accepting new free MySQL instances on November 6, 2026, so it is not a current $0 route. Sources: [Render free limits](https://render.com/docs/free), [Render WebSockets](https://render.com/docs/websocket), [Aiven MySQL free tier retirement](https://aiven.io/free-mysql-database-retired).

If the OCI free VM is unavailable or an always-on service with managed MySQL is needed, a more practical managed starting point is a Render paid web service at 1 CPU/2 GB ($25/month at the current listed rate) plus Aiven MySQL Developer ($5/month), with a free Render static frontend and Render-provided `.onrender.com` hostnames. Budget about $30/month before tax/overages. Render's $7 512 MB service exists but is a tight memory fit for this Spring Boot stack and is not the configuration I recommend without heap measurements. This setup still has a single-node database without an uptime SLA. Check prices before provisioning: [Render pricing](https://render.com/pricing), [Aiven MySQL pricing](https://aiven.io/pricing/mysql). A paid domain is recommended if you want a hostname you control.

## Files prepared

- `docker-compose.production.yml`: production-only Compose stack; the local `docker-compose.yml` remains the development workflow.
- `backend/src/main/resources/application-production.yml`: strict production DB/R2 configuration, Flyway validation/migrations, secure HttpOnly cookies, disabled payments, disabled verification-link exposure, and disabled Swagger/OpenAPI UI.
- `frontend/nginx.conf`: same-origin `/api` proxy and `/ws` WebSocket upgrade proxy.
- `frontend/src/lib/api.ts` and `frontend/src/lib/images.ts`: optional build-time `VITE_API_BASE_URL`; blank means same-origin. Chat, image requests, and upload requests honor it.
- `deploy/Caddyfile`: automatic HTTPS reverse proxy.
- `.env.production.example`: placeholders only. Copy to `.env.production` on the host; that file is git-ignored.

The frontend API base URL is compiled into the static bundle. For this same-origin deployment, leave it blank. If you override it, point it to the backend origin and configure matching exact `FRONTEND_ORIGIN` CORS/WebSocket origin settings. Separate provider hostnames must be verified in target browsers: authentication cookies are host-bound and cross-site cookie policies can block them. Do not use a cross-site frontend/API pair as the default deployment.

## Environment variables to supply

All values are secrets or deployment-specific values that you must create. The example contains no real credentials.

| Variable | Purpose |
| --- | --- |
| `PUBLIC_HOSTNAME` | DuckDNS hostname pointed at the VM's public IP; used by Caddy and backend origin config. |
| `VITE_API_BASE_URL` | Optional public API base URL at frontend build time; blank for same-origin. |
| `DB_USER`, `DB_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `DB_URL` | MySQL application/root credentials and JDBC URL. The example URL points to the private Compose MySQL service; change it for an external MySQL 8-compatible endpoint and enable verified TLS there. Use separate unique generated secrets. |
| `GROUP_TIMEZONE` | Timezone used by the group day/streak calculation. |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` | SMTP delivery for verification and password reset. |
| `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `STORAGE_REGION` | Private Cloudflare R2 S3-compatible endpoint/bucket credentials. |
| `SNAP_EXPIRATION_DAYS` | `0` disables expiry; positive integer enables deletion after that many days. |
| `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_PASSWORD` | One-time secure initial administrator bootstrap; password must be at least 16 characters. |

Payments are explicitly disabled by the production profile and Compose file. No Razorpay keys should be added for this first deployment. When payments are later enabled, configure the production key pair and webhook secret, register the exact HTTPS webhook URL with Razorpay, and verify test-mode callbacks before turning on required payment.

## Provision and deploy

1. Create an OCI account and an Always Free VM in your home region. Choose an Ampere A1 shape within the current Always Free allocation, attach persistent boot storage, and use a supported ARM Linux image. If the free shape has no capacity, retry another availability domain or wait. Create network security rules allowing TCP 22 only from your own IP and TCP 80/443 publicly. Do not open 3306 or 8080.
2. Install Docker Engine and the Docker Compose plugin on the VM. Confirm the VM has at least 4 GB RAM available to containers; the Compose file caps application services and leaves headroom for the OS.
3. Create a DuckDNS hostname at [DuckDNS](https://www.duckdns.org/), set it to the VM's public IPv4 address, and install a scheduled updater on the VM if that address may change. Caddy needs inbound ports 80 and 443 reachable for certificate issuance/renewal. Use the exact hostname in `PUBLIC_HOSTNAME`.
4. In the Cloudflare dashboard, create a private R2 bucket. Keep public access disabled. Create a bucket-scoped API token with object read/write access, and copy its access key and secret to the host environment file. Focal serves snap bytes through the authenticated API; it does not expose permanent R2 URLs. Cloudflare currently includes 10 GB-month Standard storage, 1 million Class A operations, and 10 million Class B operations per month; usage above those allowances is billed. See [R2 pricing](https://developers.cloudflare.com/r2/pricing/).
5. Configure an SMTP sender and obtain its host, port, username, and password. Verification and reset emails are necessary in production; verification links are never returned in API responses.
6. Copy the project files to a private source repository or directly to the VM. On the VM, copy `.env.production.example` to `.env.production`, fill the values listed above with unique secrets, and restrict file permissions (`chmod 600 .env.production`). Never paste the filled file into source control, chat, build logs, or client settings.
7. Before first startup, set the three bootstrap admin variables. Start the production stack from the project root:

   ```sh
   docker compose --env-file .env.production -f docker-compose.production.yml config --quiet
   docker compose --env-file .env.production -f docker-compose.production.yml up -d --build
   docker compose --env-file .env.production -f docker-compose.production.yml logs -f backend
   ```

   Wait for MySQL health and backend startup. On a new database volume, Spring Boot runs the checked-in Flyway migrations; Hibernate is set to `validate`. The migrations create schema only and do not insert development accounts or sample data. Admin bootstrap creates an active, email-verified admin only when the configured email does not exist. After the first successful startup, remove `BOOTSTRAP_ADMIN_PASSWORD` from `.env.production` and restart the backend. Keep the admin password in your password manager.
8. Caddy obtains a TLS certificate after DNS and ports are correct. Open `https://<PUBLIC_HOSTNAME>`. Use the admin login to create a single-use invite, then complete registration with the invitation and verify through the configured email. No public registration path is added.
9. Back up MySQL regularly to storage outside the VM. For example, create an encrypted `mysqldump --single-transaction` backup and copy it off-host; verify a restore before relying on it. The named Compose volume survives container replacement, but it does not protect against VM loss. Keep a separate inventory/backup plan for R2 data as well.

## Production behavior and security notes

- `JSESSIONID` is HttpOnly, Secure, and SameSite=Lax. The frontend and API share the HTTPS hostname. Requests include credentials and retain CSRF token checks. Forwarded HTTPS headers pass through Caddy and Nginx to Spring.
- The backend is private on the Docker bridge; the frontend Nginx proxy forwards `/api/` and `/ws` including WebSocket upgrades. The database has no published host port. The exact frontend origin is allowed for CORS and STOMP.
- MySQL uses a persistent Docker volume. Flyway runs at backend startup, and Hibernate schema mutation is disabled. Production uses Spring Session JDBC tables from migration V5, so login sessions survive backend restarts as long as the MySQL volume remains intact. The local development and test profiles retain their in-memory servlet sessions. Test database restore and migration behavior before updating the only public copy.
- Snap objects are stored in R2; the bucket stays private. Reads flow through the authenticated backend endpoint after active-member authorization. Snap expiration remains disabled by default.
- The initial admin bootstrap is environment-based and BCrypt-hashed. Remove its password after first boot. Do not configure seed/demo accounts or copy a development database volume to the host.
- The app uses Spring's in-process simple STOMP broker and should run as a single backend replica. HTTP sessions are persisted in MySQL, but live WebSocket connections and broker subscriptions disconnect on deploy/restart and reconnect from clients.
- Production has `PAYMENT_REQUIRED=false`, `EXPOSE_VERIFICATION_LINK=false`, OpenAPI/Swagger disabled, SQL DDL disabled, and no Actuator dependency/endpoints. Do not enable payments before adding real production credentials and configuring/validating the Razorpay webhook.
- This configuration has not been deployed or tested against OCI, DuckDNS, SMTP, or live R2. It is prepared for review, not a production-readiness certification.

## Post-deploy smoke checks

1. **HTTPS and PWA:** open the hostname on desktop and phone, check the browser reports a valid TLS certificate, load `/manifest.webmanifest` and `/sw.js`, then install from the browser menu. The service worker should cache the app shell; authenticated API data still requires network access.
2. **Authentication:** sign in as the bootstrap admin, refresh and open a new tab to confirm the session persists. Inspect cookies in browser developer tools: `JSESSIONID` must be Secure and HttpOnly. Generate an invite, register a separate member, verify the emailed link, and sign in. Confirm a non-invited registration is rejected.
3. **Chat:** sign in from two member browsers/devices, open Group Chat, exchange messages, reload to confirm history persisted, and verify the connection status reconnects after a page reload. Browser Network tools should show a `wss://<hostname>/ws` upgrade.
4. **Snaps:** upload a phone photo; verify preview/progress/success, and view it from a second active member. Check the bucket remains private and the browser request uses `/api/v1/snaps/media/...`, not an R2 URL. Sign out and request that media URL; it must be denied. Delete the snap and confirm the object is removed from R2.
5. **PWA/mobile:** test install and launch in standalone mode on iOS Safari and Android Chrome over HTTPS. Verify bottom navigation, notch spacing, camera/gallery selection, chat input, and game touch controls at narrow widths.

Do these checks with actual accounts before inviting the group. The provided local tests and builds do not substitute for cloud-provider verification.
