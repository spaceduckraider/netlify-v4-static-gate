/**
 * JamAuth Config Endpoint (Public, Non-Secret)
 * 
 * Returns client configuration for widget initialization.
 * Reads from Netlify environment variables.
 * 
 * Environment Variables Required:
 * - JAMAUTH_HOST: JamAuth instance URL
 * - JAMAUTH_CLIENT_ID: Tenant client ID
 */

exports.handler = async (event) => {
  // Only allow GET requests
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: {
        'Allow': 'GET',
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store'
      },
      body: JSON.stringify({ error: 'method_not_allowed' })
    };
  }

  // Read required environment variables
  const host = process.env.JAMAUTH_HOST;
  const clientId = process.env.JAMAUTH_CLIENT_ID;

  // Fail closed if config missing
  if (!host || !clientId) {
    const missing = [];
    if (!host) missing.push('JAMAUTH_HOST');
    if (!clientId) missing.push('JAMAUTH_CLIENT_ID');

    console.error('[jamauth-config] Missing required environment variables:', missing);

    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store'
      },
      body: JSON.stringify({ 
        error: 'missing_env',
        message: 'Server configuration incomplete. Contact site administrator.',
        // Don't expose which vars are missing to end users (security)
        // Admins can check server logs
      })
    };
  }

  // Return public configuration (no secrets)
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    },
    body: JSON.stringify({
      host,
      client_id: clientId,
      session_endpoint: '/.netlify/functions/jamauth-session',
      callback_path: '/.netlify/functions/jamauth-callback',
      widget_src: 'https://app.jamauth.com/jamauth.js'
    })
  };
};
