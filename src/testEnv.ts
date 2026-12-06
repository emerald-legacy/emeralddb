// Import first in tests that load handlers or gateways: env.ts, the middlewares and the API
// read these variables at load time and throw if they're missing
process.env.DISCORD_CONFIG =
  process.env.DISCORD_CONFIG || JSON.stringify({ clientId: '', botToken: '', isBotEnabled: false })
process.env.AUTH0_DOMAIN = process.env.AUTH0_DOMAIN || 'test.auth0.com'
process.env.AUTH0_CLIENT_ID = process.env.AUTH0_CLIENT_ID || 'test-client-id'
