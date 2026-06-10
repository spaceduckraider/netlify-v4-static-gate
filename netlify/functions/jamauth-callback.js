/**
 * JamAuth Netlify Callback (PKCE Flow - No Client Secret Required)
 * 
 * This function completes the magic link authentication flow for static sites:
 * 1. Receives code + state from JamAuth redirect
 * 2. Reads PKCE verifier from short-lived cookie (set by widget)
 * 3. Calls resolve-grant with code_verifier (PKCE mode)
 * 4. Sets first-party session cookie on tenant domain
 * 5. Redirects user to the server-protected page
 * 
 * Environment Variables:
 * - JAMAUTH_HOST: Your JamAuth instance URL (e.g., https://app.jamauth.com)
 * - JAMAUTH_CLIENT_ID: Your tenant client ID
 * - JAMAUTH_COOKIE_NAME: Session cookie name (optional, default: __Host-jam_session)
 * 
 * Callback URL: /.netlify/functions/jamauth-callback
 */

exports.handler = async (event) => {
  // Only allow GET
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: {
        'Allow': 'GET',
        'Content-Type': 'text/plain'
      },
      body: 'Method not allowed'
    };
  }

  const JAMAUTH_HOST = process.env.JAMAUTH_HOST || 'https://app.jamauth.com';
  const JAMAUTH_CLIENT_ID = process.env.JAMAUTH_CLIENT_ID;
  const COOKIE_NAME = process.env.JAMAUTH_COOKIE_NAME || '__Host-jam_session';

  if (!JAMAUTH_CLIENT_ID) {
    console.error('[JamAuth Callback] Missing JAMAUTH_CLIENT_ID environment variable');
    return errorResponse('Server configuration error');
  }

  // Read query parameters
  const params = event.queryStringParameters || {};
  const code = params.code;
  const state = params.state;

  if (!code) {
    return errorResponse('Missing authorization code');
  }

  // Read PKCE verifier from cookie
  const cookieHeader = event.headers.cookie || event.headers.Cookie || '';
  const pkceCookie = parseCookie(cookieHeader, '__jamauth_pkce');

  if (!pkceCookie) {
    return errorResponse('Missing PKCE verifier cookie. Please restart the login flow.');
  }

  // Decode PKCE cookie (base64url JSON)
  let pkceData;
  try {
    const decoded = base64UrlDecode(pkceCookie);
    pkceData = JSON.parse(decoded);
  } catch (err) {
    console.error('[JamAuth Callback] Failed to decode PKCE cookie');
    return errorResponse('Invalid PKCE cookie');
  }

  const codeVerifier = pkceData.v;
  const expectedState = pkceData.s;

  if (!codeVerifier) {
    return errorResponse('Invalid PKCE data');
  }

  // Optional: Verify state matches (CSRF protection)
  if (state && expectedState && state !== expectedState) {
    console.error('[JamAuth Callback] State mismatch');
    return errorResponse('State validation failed');
  }

  // Call JamAuth resolve-grant with PKCE verifier
  try {
    const response = await fetch(`${JAMAUTH_HOST}/.netlify/functions/resolve-grant`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        code: code,
        client_id: JAMAUTH_CLIENT_ID,
        code_verifier: codeVerifier
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('[JamAuth Callback] Grant resolution failed:', response.status, errorData.error);
      return errorResponse('Authentication failed. Please try again.');
    }

    const data = await response.json();
    const sessionToken = data.token || data.session_token;

    if (!sessionToken) {
      console.error('[JamAuth Callback] No session token in response');
      return errorResponse('Invalid response from authentication service');
    }

    // Determine if we're on HTTPS (always use Secure in production)
    const isSecure = !event.headers.host?.includes('localhost') && 
                     event.headers['x-forwarded-proto'] === 'https';

    // Set session cookie + clear PKCE cookie
    const cookies = [
      // Session cookie (first-party, HttpOnly, long-lived)
      `${COOKIE_NAME}=${sessionToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${isSecure ? '; Secure' : ''}`,
      
      // Clear PKCE cookie
      `__jamauth_pkce=; Path=/; SameSite=Lax; Max-Age=0${isSecure ? '; Secure' : ''}`
    ];

    // Redirect to the server-protected page unless the login flow supplied a next URL.
    const redirectTo = params.redirect || params.next || '/.netlify/functions/protected-page';

    return {
      statusCode: 302,
      headers: {
        'Location': redirectTo,
        'Cache-Control': 'no-store'
      },
      multiValueHeaders: {
        'set-cookie': cookies
      },
      body: ''
    };

  } catch (error) {
    console.error('[JamAuth Callback] Unexpected error:', error.message);
    return errorResponse('Authentication service unavailable');
  }
};

/**
 * Parse a specific cookie from cookie header
 */
function parseCookie(cookieHeader, name) {
  const cookies = cookieHeader.split(';');
  for (const cookie of cookies) {
    const [key, value] = cookie.trim().split('=');
    if (decodeURIComponent(key) === name) {
      return decodeURIComponent(value);
    }
  }
  return null;
}

/**
 * Base64URL decode
 */
function base64UrlDecode(str) {
  // Convert base64url to base64
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  
  // Add padding if needed
  while (base64.length % 4) {
    base64 += '=';
  }
  
  // Decode base64 to string
  const decoded = Buffer.from(base64, 'base64').toString('utf-8');
  return decoded;
}

/**
 * Return error response (HTML for user-friendly display)
 */
function errorResponse(message) {
  return {
    statusCode: 401,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    },
    body: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Authentication Error</title>
  <style>
    body {
      font-family: system-ui, -apple-system, sans-serif;
      max-width: 500px;
      margin: 100px auto;
      padding: 2rem;
      text-align: center;
    }
    .error-box {
      padding: 2rem;
      border: 2px solid #dc3545;
      border-radius: 12px;
      background: #f8d7da;
      color: #721c24;
    }
    h1 { margin: 0 0 1rem; font-size: 1.5rem; }
    p { margin: 0; }
    a {
      display: inline-block;
      margin-top: 1.5rem;
      padding: 0.75rem 1.5rem;
      background: #111;
      color: #fff;
      text-decoration: none;
      border-radius: 8px;
    }
  </style>
</head>
<body>
  <div class="error-box">
    <h1>⚠️ Authentication Failed</h1>
    <p>${message}</p>
    <a href="/">← Back to Home</a>
  </div>
</body>
</html>
    `
  };
}
