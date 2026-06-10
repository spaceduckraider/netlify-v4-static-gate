/**
 * JamAuth Session Validator - Netlify Functions
 * 
 * This server-side function validates JamAuth sessions by forwarding
 * the session cookie to JamAuth's refresh-session endpoint.
 * 
 * CRITICAL: This must be same-origin with your site so the browser
 * sends the first-party session cookie automatically.
 * 
 * Installation:
 * 
 * 1. Place in: netlify/functions/jamauth-session.js
 * 2. Set environment variables in Netlify dashboard:
 *    - JAMAUTH_HOST (default: https://app.jamauth.com)
 *    - JAMAUTH_CLIENT_ID (your client ID)
 * 
 * 3. Widget will call: /.netlify/functions/jamauth-session
 * 
 * Returns:
 * - 200 { authenticated: true, email, client_id }
 * - 401 { authenticated: false }
 * - 503 { authenticated: false, error: "unavailable" }
 */

exports.handler = async (event) => {
  // Only allow GET requests
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  const JAMAUTH_HOST = process.env.JAMAUTH_HOST || 'https://app.jamauth.com';
  
  // Get cookie header (case-insensitive)
  const cookieHeader = event.headers.cookie || event.headers.Cookie;
  
  if (!cookieHeader) {
    return {
      statusCode: 401,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authenticated: false })
    };
  }

  try {
    // Call JamAuth refresh-session (server-to-server validation)
    const response = await fetch(`${JAMAUTH_HOST}/.netlify/functions/refresh-session`, {
      method: 'POST',
      headers: {
        'Cookie': cookieHeader,
        'Content-Type': 'application/json'
      }
    });

    if (response.status === 200) {
      const data = await response.json();
      
      return {
        statusCode: 200,
        headers: { 
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store'
        },
        body: JSON.stringify({
          authenticated: true,
          email: data.email,
          client_id: data.client_id
        })
      };
    }

    // Session invalid or expired
    return {
      statusCode: 401,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authenticated: false })
    };

  } catch (error) {
    // Fail closed: deny access on errors
    console.error('[JamAuth Session] Validation error:', error.message);
    
    return {
      statusCode: 503,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        authenticated: false, 
        error: 'unavailable' 
      })
    };
  }
};
