# Northflank first-host deployment

This guide deploys the existing React/Nginx frontend and Spring Boot backend as two Northflank services, with a Northflank MySQL addon. Oracle is not part of this path. The existing local Docker Compose workflow and the separate OCI preparation remain available.

## Layout

Create one Northflank project with exactly these runtime resources:

| Resource | Northflank setup | Public access |
| --- | --- | --- |
| `backend` | Deployment from `backend/Dockerfile`, build context `backend`, internal HTTP port `8080` | Private to the project |
| `frontend` | Deployment from `frontend/Dockerfile`, build context `frontend`, HTTP port `80` | Public, generated `code.run` hostname |
| MySQL addon | MySQL `8.4.11`, TLS enabled, standard single node, private to project | Private to the project |

Northflank documents service-name DNS for private project traffic, so the frontend Nginx config can reach `backend:8080`. The browser uses the frontend's one HTTPS origin for REST, media, and `/ws`; leave `VITE_API_BASE_URL` blank. The `/ws` Nginx location already forwards WebSocket upgrades. Set Spring's `FRONTEND_ORIGIN` to the frontend's exact generated HTTPS origin for CORS and STOMP origin validation.

Northflank currently offers a Sandbox plan with 2 services, 1 database, up to $20/month of included cloud resources, and no service sleeping. The account requires a valid payment method; resource use above the included amount can be billed. Start with the smallest workable resource plans, check the live estimate and billing page, and set a spend alert before leaving the services running. Northflank describes Sandbox as suitable for hobby/testing, not production, and it has no production SLA. Its managed MySQL supports 8.4.11, persistent storage/backups, and TLS. Sources: [Sandbox pricing and limits](https://northflank.com/pricing), [MySQL addon setup](https://northflank.com/docs/v1/application/databases-and-persistence/deploy-databases-on-northflank/deploy-mysql-on-northflank), [WebSocket-capable ports](https://northflank.com/docs/v1/application/network/configure-ports).

## Create the resources

1. Create a Northflank account and project. Choose the region closest to the friends who will test Focal Media. Review the Northflank Sandbox resource estimate and billing settings before creating always-on services.
2. Create a MySQL addon. Select version `8.4.11`, enable TLS at creation, keep it private to the project, and select a small single-node resource plan. Do not enable public database access or HA for this first hosted build.
3. Link the MySQL addon connection details to a secret group used by the backend service. Create a `DB_URL` environment variable from the addon's private JDBC/connection details and set `DB_USER` and `DB_PASSWORD` from the corresponding application-user secrets. Use the addon's exact database name and connection information. Keep TLS enabled; if the generated JDBC URL does not include TLS options, use the Northflank-provided CA/connection instructions and a verified Connector/J SSL mode. Do not use the local Compose URL with `useSSL=false`.
4. Create the backend deployment from the project's Git repository. Set its build context to `backend` and Dockerfile to `Dockerfile`. Name the service exactly `backend`; set port `8080` to private HTTP. Use the production profile and environment variables listed below. Do not expose port 8080 publicly.
5. Create the frontend deployment from the same repository. Set build context to `frontend` and Dockerfile to `Dockerfile`. Set the build argument `VITE_API_BASE_URL` to an empty value (or leave it unset). Expose port `80` publicly over HTTP; Northflank terminates HTTPS and provides the `code.run` address. Keep the frontend service in the same project as `backend` so Nginx can resolve `backend:8080`.
6. Copy the frontend's generated HTTPS origin into the backend's `FRONTEND_ORIGIN` environment variable, then redeploy the backend. Keep the origin exact, with no trailing slash or wildcard.

This repository directory currently has no Git remote. Northflank's Git deployment requires a repository connection; create/select a private repository and connect it to Northflank, or use Northflank's supported image workflow. Do not make the source repository public just to get a live app URL. Both Dockerfiles are already present and are the intended independent build contexts.

## Backend environment

Set these as Northflank runtime variables or linked secrets. Do not put real values in this repository.

```dotenv
SPRING_PROFILES_ACTIVE=production
PORT=8080
DB_URL=<private-TLS-MySQL-JDBC-URL>
DB_USER=<MySQL-application-user>
DB_PASSWORD=<MySQL-application-password>
FRONTEND_ORIGIN=https://<frontend-generated-host>.code.run
GROUP_TIMEZONE=Asia/Kolkata

PAYMENT_REQUIRED=false
EXPOSE_VERIFICATION_LINK=false

STORAGE_PROVIDER=s3
STORAGE_ENDPOINT=https://<Cloudflare-account-id>.r2.cloudflarestorage.com
STORAGE_BUCKET=<private-bucket-name>
STORAGE_ACCESS_KEY=<bucket-scoped-R2-access-key>
STORAGE_SECRET_KEY=<bucket-scoped-R2-secret>
STORAGE_REGION=auto
SNAP_EXPIRATION_DAYS=0

MAIL_HOST=<SMTP-host>
MAIL_PORT=587
MAIL_USERNAME=<SMTP-user>
MAIL_PASSWORD=<SMTP-password>
MAIL_FROM=<verified-sender-address>

BOOTSTRAP_ADMIN_EMAIL=<your-admin-email>
BOOTSTRAP_ADMIN_USERNAME=<unique-admin-username>
BOOTSTRAP_ADMIN_PASSWORD=<unique-16-plus-character-secret>
```

Do not configure Razorpay keys for this first deployment. Payment-dependent registration remains disabled. Use a private R2 bucket with bucket-scoped object read/write credentials. Set `STORAGE_ENDPOINT` and the SMTP values only in the backend's runtime secrets. Northflank's environment/secret groups are documented at [Inject secrets](https://northflank.com/docs/v1/application/secure/inject-secrets).

On first backend start, Flyway initializes the empty MySQL addon schema (including V5's JDBC session tables); Hibernate validates rather than changing schema. The bootstrap runner creates the initial active admin if that email does not exist. Once the backend has started successfully and the admin can log in, remove `BOOTSTRAP_ADMIN_PASSWORD` and redeploy. Use the admin to create a short-lived invitation; registrations remain invite-only.

## Verify the hosted build

1. Open the generated frontend HTTPS URL. Confirm `manifest.webmanifest` and `sw.js` load over HTTPS and check that the browser offers PWA installation. The production URL is the resume link; since the product is invite-only, a reviewer will see the sign-in/registration surface without a valid invitation.
2. Sign in as the bootstrap admin, refresh the page, and confirm the secure session remains. Generate an invite, register a second account, and verify the email link through the configured SMTP provider.
3. Sign in from two browsers and exchange group chat messages. In browser Network tools, confirm `/ws` receives an HTTP WebSocket upgrade through the frontend proxy.
4. Upload a snap, view it from the second active member, then sign out and confirm the authenticated media endpoint denies access. Confirm R2 remains private and no permanent R2 URL is shown.
5. Play a Number Guess or Reaction Time round and a Tic-Tac-Toe match; check that scores/history remain after refreshing. Test the mobile/PWA layout from an installed browser app.
6. Check Northflank service health, logs, MySQL backup settings, current usage, and billing alerts. Avoid sharing admin credentials or creating a public demo account in the shared private group.

The app has not been deployed to Northflank, tested against Northflank's MySQL addon, or verified against live R2/SMTP services by writing this guide. Do not list it as hosted until those end-to-end checks pass.
