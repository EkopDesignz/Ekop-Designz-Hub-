# Ekop Designz Hub authentication setup

## Member accounts
- Members can register with email and password at `/signup`.
- Members can sign in at `/login`.
- Google sign-in uses the same member identity table and can link an existing account only when the verified Google email matches.
- The member role is separate from the administrator role table.

## Admin and Super Admin access
- Administrators use `/admin`.
- Email/password sign-in remains available.
- Google sign-in is available only when the verified Google email already belongs to an active row in `admin_users`.
- Google sign-in never creates an Admin or Super Admin account and never changes roles.
- Super Admin privileges continue to come only from the existing database authorization process.

## Database
The member table is included in `database/schema.sql`. Run the normal migration command during deployment:

```bash
npm run db:migrate
```

## Google OAuth configuration
Create a Google OAuth 2.0 Web application client in Google Cloud Console. Configure these Render environment variables:

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_REDIRECT_URI`

For the current Render production host, the authorized redirect URI must be:

```
https://ekop-designz-hub.onrender.com/auth/google/callback
```

Add the same URI to the OAuth client's Authorized redirect URIs. Do not commit credentials to GitHub or expose them in browser code. Until the three variables are configured, the email/password flows remain available and Google sign-in displays a configuration message.

## Required production checks
1. Confirm the member migration completed.
2. Test member registration, logout, and email/password login.
3. Test Google member sign-in and account linking after OAuth credentials are configured.
4. Test Google sign-in for an existing Admin and existing Super Admin.
5. Confirm an unknown Google account is denied at `/admin` and cannot gain elevated access.
