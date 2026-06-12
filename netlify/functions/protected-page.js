/**
 * JamAuth server-side protected page.
 *
 * This function is the real enforcement point for private content. It checks
 * the first-party JamAuth session with JamAuth before returning protected HTML.
 */

const JAMAUTH_HOST = process.env.JAMAUTH_HOST || 'https://api.jamauth.com';
const COOKIE_NAME = process.env.JAMAUTH_COOKIE_NAME || '__Host-jam_session';

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return html(405, 'Method not allowed', `
      <p>This protected page only supports GET requests.</p>
      <p><a class="button" href="/">Back to home</a></p>
    `);
  }

  const cookieHeader = event.headers.cookie || event.headers.Cookie || '';
  const sessionCookie = getCookie(cookieHeader, COOKIE_NAME);

  if (!sessionCookie) {
    return redirect('/login.html?next=%2Fprotected');
  }

  let validation;
  try {
    validation = await checkJamAuthSession(cookieHeader);
  } catch (error) {
    console.error('[protected-page] JamAuth check failed:', error.message);
    return html(503, 'Access check unavailable', `
      <p>JamAuth could not verify access right now. Please try again shortly.</p>
      <p><a class="button" href="/login.html">Back to login</a></p>
    `);
  }

  if (validation.statusCode === 401) {
    return redirect('/login.html?next=%2Fprotected');
  }

  if (!validation.allowed) {
    return html(403, 'Access denied', `
      <p>You're signed in, but this email does not have access to this site yet.</p>
      <p>The site owner may need to approve your email, allow all signed-in users, connect Stripe, or configure a custom access rule.</p>
      <p><a class="button" href="/login.html">Back to login</a></p>
    `);
  }

  return html(200, 'Login works ✅', `
    <p>You just proved:</p>
    <ul>
      <li>Your JamAuth client ID is configured.</li>
      <li>Your callback URL works.</li>
      <li>Magic-link login works.</li>
      <li>This Netlify Function can protect content.</li>
    </ul>
    <div class="success-box">
      <h2>Current access mode</h2>
      <p>This starter begins in login-only/test mode so you can confirm the wiring.</p>
      <p><strong>Signed in as:</strong> ${escapeHtml(validation.email || 'unknown')}</p>
    </div>
    <h2>Next step</h2>
    <p>Choose who gets access:</p>
    <ul>
      <li>Anyone who logs in</li>
      <li>Approved emails</li>
      <li>Stripe customers</li>
      <li>Custom access</li>
    </ul>
    <p>To protect real content, replace this demo HTML with your private page content.</p>
    <p><a class="button" href="/">Back to home</a></p>
  `);
};

async function checkJamAuthSession(cookieHeader) {
  const response = await fetch(`${JAMAUTH_HOST}/.netlify/functions/refresh-session`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Cookie': cookieHeader
    }
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 200) {
    return {
      statusCode: 200,
      allowed: data.allowed !== false,
      email: data.email,
      clientId: data.client_id
    };
  }

  if (response.status === 401) {
    return {
      statusCode: 401,
      allowed: false
    };
  }

  return {
    statusCode: response.status,
    allowed: false,
    reason: data.error || data.reason || 'access_denied'
  };
}

function getCookie(cookieHeader, name) {
  const cookies = cookieHeader.split(';');
  for (const cookie of cookies) {
    const [key, ...valueParts] = cookie.trim().split('=');
    if (key === name) {
      return decodeURIComponent(valueParts.join('='));
    }
  }
  return null;
}

function redirect(location) {
  return {
    statusCode: 302,
    headers: {
      'Location': location,
      'Cache-Control': 'no-store'
    },
    body: ''
  };
}

function html(statusCode, title, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    },
    body: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      background: #f8f9fa;
      color: #212529;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      line-height: 1.6;
      margin: 0;
      padding: 1rem;
    }
    main {
      max-width: 760px;
      margin: 4rem auto;
      background: #fff;
      border: 1px solid #dee2e6;
      border-radius: 12px;
      padding: 2rem;
      box-shadow: 0 2px 8px rgba(0,0,0,0.05);
    }
    h1, h2 { color: #111; }
    ul { padding-left: 1.25rem; }
    li { margin-bottom: 0.4rem; }
    .button {
      display: inline-block;
      margin-top: 1rem;
      padding: 0.75rem 1.5rem;
      background: #111;
      color: #fff;
      border-radius: 8px;
      font-weight: 600;
      text-decoration: none;
    }
    .success-box {
      background: #d4edda;
      border: 1px solid #c3e6cb;
      border-left: 4px solid #28a745;
      border-radius: 8px;
      margin: 1.5rem 0;
      padding: 1.25rem;
    }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(title)}</h1>
    ${body}
  </main>
</body>
</html>`
  };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
