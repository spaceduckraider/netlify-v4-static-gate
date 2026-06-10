# JamAuth Netlify Static Site Starter

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/jamauth/netlify-v4-static-gate)

Protect a Netlify static site with JamAuth.

This starter follows the focused `/setup/netlify` onboarding flow:

1. User visits `/login.html`
2. User enters an email and starts JamAuth magic-link login
3. JamAuth redirects to `/.netlify/functions/jamauth-callback`
4. The callback creates a first-party session cookie
5. User visits `/.netlify/functions/protected-page`
6. The protected page function checks JamAuth before returning private HTML

## What JamAuth Separates

JamAuth separates login from enforcement.

- Login answers: "Who is this user?"
- Enforcement answers: "Is this user allowed in?"

You can test magic-link login first. To protect real content, activate JamAuth enforcement.

JamAuth enforcement requires an active JamAuth subscription.

## Quickstart

### 1. Deploy the Starter

Deploy this starter to Netlify. After deploy, Netlify gives you a URL like:

```text
https://your-site-name.netlify.app
```

### 2. Create a JamAuth Tenant

Use these settings in JamAuth:

- Platform: `Netlify Static Site`
- Mode: `Login first`
- Site URL: `https://your-site-name.netlify.app`
- Callback URL: `https://your-site-name.netlify.app/.netlify/functions/jamauth-callback`

Copy the Client ID.

### 3. Add Netlify Environment Variables

In Netlify, open Site settings -> Environment variables and add:

```env
JAMAUTH_HOST=https://your-jamauth-domain.com
JAMAUTH_CLIENT_ID=your_client_id_here
```

Redeploy after saving.

### 4. Test Magic-Link Login

Open:

```text
https://your-site-name.netlify.app/login.html
```

Enter your email, click the magic link, and confirm the callback creates a first-party session.

At this point JamAuth has proven identity. You know who the user is. You have not necessarily turned on access enforcement yet.

### 5. Activate JamAuth Enforcement

To protect real content, activate JamAuth enforcement in JamAuth.

The simplest enforcement rule is a private beta allowlist. Add your own email first:

```text
you@example.com
```

Then add testers later:

```text
you@example.com
alice@example.com
bob@example.com
```

### 6. Test the Server-Protected Page

Open:

```text
https://your-site-name.netlify.app/.netlify/functions/protected-page
```

The function checks:

1. Is the user logged in?
2. Does JamAuth allow access under the current enforcement rule?

Expected results:

- Not logged in -> redirect to `/login.html`
- Logged in + allowed -> protected HTML loads
- Logged in + denied -> clear `403 Access denied` page

## Why JavaScript Alone Is Not Enough

JavaScript gates are good UX. They can hide buttons, redirect logged-out users, and make the app feel smooth. But they are not the lock.

If a protected HTML file is publicly available, a technical user can disable JavaScript or request the file directly.

Server-side functions protect the content because they check JamAuth before returning private HTML.

## Included Files

```text
public/
  index.html       # Starter landing page
  login.html       # Magic-link login page
  protected.html   # Client-side UX demo only
  styles.css

netlify/functions/
  jamauth-config.js      # Public config endpoint for the widget
  jamauth-callback.js    # PKCE callback, sets first-party session cookie
  jamauth-session.js     # JSON session-status endpoint for client-side UX
  protected-page.js      # Real server-side protected content route
```

## Function Responsibilities

### `jamauth-config.js`

Returns public widget config from Netlify environment variables:

- `JAMAUTH_HOST`
- `JAMAUTH_CLIENT_ID`
- `callback_path: "/.netlify/functions/jamauth-callback"`
- `session_endpoint: "/.netlify/functions/jamauth-session"`

### `jamauth-callback.js`

Receives JamAuth's magic-link callback, exchanges the PKCE grant code, sets a first-party HttpOnly session cookie, and redirects to:

```text
/.netlify/functions/protected-page
```

Use this callback URL in JamAuth:

```text
https://your-site-name.netlify.app/.netlify/functions/jamauth-callback
```

### `jamauth-session.js`

Returns JSON session status for client-side UX checks.

Use this for smooth interface behavior, such as showing logged-in state or hiding a login form after authentication.

This endpoint is not the protected content route.

### `protected-page.js`

This is the real protected content route.

It reads the first-party session cookie, asks JamAuth to validate the session/access state, and only then returns protected HTML.

Do not put truly protected content in `public/protected.html`; that file is only a client-side UX demo.

## Optional Stripe Path

The private beta allowlist is the fastest way to prove protected access.

When you are ready to sell access, connect Stripe Checkout. Stripe is the default paid-access path, but JamAuth does not require Stripe. You can keep using an allowlist, use manual approval, connect Stripe, or use your own access system.

## Local Development

Install dependencies and run Netlify Dev:

```bash
npm install
npm run dev
```

For real magic-link callbacks, your JamAuth tenant callback URL must match the deployed Netlify URL:

```text
https://your-site-name.netlify.app/.netlify/functions/jamauth-callback
```

## Troubleshooting

### Login page shows a configuration error

Set `JAMAUTH_HOST` and `JAMAUTH_CLIENT_ID` in Netlify environment variables, then redeploy.

### Magic link does not complete login

Confirm the JamAuth callback URL is exactly:

```text
https://your-site-name.netlify.app/.netlify/functions/jamauth-callback
```

### Protected page redirects to login

The session cookie is missing or expired. Visit `/login.html` and complete the magic-link flow again.

### Protected page shows 403

You are logged in, but JamAuth enforcement denied access. If you are testing the private beta allowlist, add your email to the allowlist in JamAuth.

### Protected page shows 503

The Netlify Function could not reach JamAuth for the access check. Check `JAMAUTH_HOST` and Netlify function logs.
