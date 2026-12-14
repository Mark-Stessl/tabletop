# Accounts setup (once)

The "Mit Google anmelden" button appears by itself as soon as Google is switched on. Nothing secret goes into
this repository or the site; the Google client secret is only typed into the Supabase dashboard.

1. **Database:** Supabase -> SQL Editor -> paste [accounts.sql](accounts.sql) -> Run.
2. **Only Google:** Supabase -> Authentication -> Sign In / Providers -> switch **Email** off (otherwise accounts
   with passwords could be created through the API) and leave anonymous sign-ins off.
3. **Redirects:** Authentication -> URL Configuration -> Site URL `https://mark-stessl.github.io/tabletop/`,
   Redirect URLs `https://mark-stessl.github.io/tabletop/**`.
4. **Google:** console.cloud.google.com -> new project -> Google Auth Platform: fill in Branding, Audience
   "External", publish the app. Clients -> create a "Web application" client with authorized JavaScript origin
   `https://mark-stessl.github.io` and the redirect URI shown in Supabase's Google panel
   (`https://<project>.supabase.co/auth/v1/callback`).
5. Supabase -> Authentication -> Sign In / Providers -> **Google**: switch on, paste client ID and secret, save.

## How it is protected

- No passwords, so no password reset to abuse.
- Sign-in uses PKCE: the code in the return address works once, only in the browser that started it.
- Refresh tokens rotate (keep "Detect and revoke potentially compromised refresh tokens" on).
- "Abmelden" ends the session on the server for all devices. An access token already handed out stays valid until it
  expires (one hour by default; Authentication -> Sessions / JWT settings can shorten it).
- Row level security: a player reads and renames only their own row. New tables need the same before they ship.
