# Admin and content platform setup

The public website remains accessible without an account. The private control centre is available at `/admin` and requires a provisioned administrator account.

## Required service configuration

Set these variables in the hosting provider's private environment settings:

- `DATABASE_URL`: PostgreSQL connection string.
- `PGSSL=true` when the database provider requires TLS.
- `SESSION_SECRET`: unique, random value with at least 32 characters. Keep it private.
- `FOUNDER_EMAIL`: the founder's exact administrator email; only this account can authorize or revoke Super Admin status.
- `NODE_ENV=production`.
- `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` and `AWS_S3_BUCKET=uploads` for private Neon Object Storage.
- `NEON_AI_GATEWAY_TOKEN` and `NEON_AI_GATEWAY_BASE_URL` are provisioned for future server-side AI features.
- `NEON_REALTIME_URL` and `NEON_REALTIME_SECRET` are provisioned for future authenticated live-query features.

Do not place credentials in source files, README content, client-side JavaScript or commits.

## Initialise the database

Run `npm run db:migrate` once after setting `DATABASE_URL`. This creates the admin users, content items, audit log and indexes. The session store creates its own session table when the application starts. The schema also adds `cover_image_key` for private Object Storage assets. The CMS upload endpoint accepts JPG, PNG, WebP and AVIF images up to 10 MB and issues a signed public-read URL only when a published item is requested.

## Provision the first Super Admin

Use the one-time founder setup page at `/admin/setup`. Before opening it, set a unique `FOUNDER_SETUP_TOKEN` of at least 32 characters in the hosting provider's private environment settings. The founder email must match `FOUNDER_EMAIL` exactly. Submit the token, display name and a unique password of at least 14 characters through the HTTPS setup page. The server creates the first Super Admin only when the admin table is empty, uses a database advisory lock to prevent concurrent first-account creation, hashes the password with bcrypt and records a bootstrap audit event. The setup endpoint becomes permanently unavailable once any administrator account exists.

After successful setup, remove `FOUNDER_SETUP_TOKEN` from the hosting environment. Keep `FOUNDER_EMAIL` configured. Do not send the setup token or password through chat, email or source control.

## Publishing workflow

Content types: pages, products, events, courses, projects and insights.

Statuses: Draft, Review, Scheduled, Published and Archived. Scheduled items become publicly visible after their publish time. Public APIs expose published content only. Admin endpoints require an authenticated session and CSRF token. Each protected request re-checks the account's active state and current role in PostgreSQL so disabled or demoted users lose access even when an older session cookie remains.

## Roles

- Admin: create, edit, publish and archive content.
- Super Admin: all Admin permissions, ordinary Admin account management and audit history. Super Admins cannot grant or revoke Super Admin status.
- Founder-authorized Super Admin: the Super Admin account whose email matches `FOUNDER_EMAIL`. Only this account can explicitly authorize or revoke another Super Admin. Each authorization change requires typed confirmation and a recorded reason; all changes are written to the audit log.

## Security notes

Passwords are hashed with bcrypt. Admin sessions are stored in PostgreSQL and use HttpOnly, SameSite cookies; production cookies are Secure. Login attempts are rate limited. Admin pages are marked no-index. Keep the database and session secret private, use HTTPS, and rotate credentials if access is suspected to be compromised.

The CMS cannot authenticate administrators or persist content until a PostgreSQL database and session secret have been configured on the hosting service.

## Neon service configuration

`neon.ts` declares the private `uploads` bucket, AI Gateway and approved Realtime browser origins. The existing Express login remains authoritative; Neon Auth is provisioned but intentionally not used by the current admin UI. Keep `DATABASE_URL`, storage keys, AI Gateway credentials, Realtime secrets and `SESSION_SECRET` in the hosting provider secret settings only. Never commit `.env.local`.
