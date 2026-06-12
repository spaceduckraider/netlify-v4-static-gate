# JamAuth Netlify Starter

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/spaceduckraider/netlify-v4-static-gate)

Protects `/protected` using JamAuth and a Netlify Function.

Static files are public. For true gating, protected content must be served through a Netlify Function route. This starter uses `/protected` as a clean URL that routes to a protected Netlify Function.

## Quickstart

### 1. Deploy to Netlify

Deploy this starter to Netlify. Your site URL will look like:

```text
https://YOUR-SITE.netlify.app
```

### 2. Configure JamAuth

Use this callback URL in JamAuth:

```text
https://YOUR-SITE.netlify.app/.netlify/functions/jamauth-callback
```

Copy your JamAuth client ID.

### 3. Add Netlify Environment Variables

In Netlify, open Site settings -> Environment variables and add:

```env
JAMAUTH_HOST=https://api.jamauth.com
JAMAUTH_CLIENT_ID=client_...
```

Optional:

```env
# JAMAUTH_COOKIE_NAME=__Host-jam_session
```

No client secret is required.

### 4. Test the Protected Route

Open:

```text
https://YOUR-SITE.netlify.app/protected
```

Expected behavior:

- Not signed in -> redirects to `/login.html`
- Signed in and allowed -> shows `Login works ✅`
- Signed in but denied -> shows provider-neutral access-denied copy

## Existing Sites

If your site already has a `netlify.toml`, add the `/protected` redirect block to your existing file instead of replacing the file:

```toml
[[redirects]]
  from = "/protected"
  to = "/.netlify/functions/protected-page"
  status = 200
```

Keep your existing `[build]` settings.

## Included Files

```text
public/
  index.html       # Starter home
  login.html       # Magic-link login page
  styles.css

netlify/functions/
  jamauth-config.js      # Public widget config
  jamauth-callback.js    # PKCE callback, sets first-party session cookie
  jamauth-session.js     # JSON session endpoint for client-side UX
  protected-page.js      # Real server-side protected content route
```

## Local Development

```bash
npm install
npm run dev
```

For deployed magic-link tests, your JamAuth callback URL must match your Netlify URL exactly:

```text
https://YOUR-SITE.netlify.app/.netlify/functions/jamauth-callback
```

Then test:

```text
https://YOUR-SITE.netlify.app/protected
```

To protect real content, replace the demo HTML in `netlify/functions/protected-page.js` with your private page content.
