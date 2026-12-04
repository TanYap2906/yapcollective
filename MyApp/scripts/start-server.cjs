const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { createRequestHandler } = require('expo-server/adapter/http');

const build = path.resolve(__dirname, '../dist/server');
if (!fs.existsSync(build)) throw new Error('Run npm run build:server before starting the API server.');
const handler = createRequestHandler({ build, isDevelopment: false });
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid port number.');

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ status: 'ok' }));
  }
  if (!pathname.startsWith('/api/')) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Not found' }));
  }
  handler(req, res, error => {
    if (error) console.error('API request failed:', error.name || 'Error');
    if (!res.headersSent) {
      res.writeHead(error ? 500 : 404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: error ? 'The server could not complete this request.' : 'Not found' }));
    } else res.destroy();
  });
});
server.listen(port, '0.0.0.0', () => console.log(`API server listening on port ${port}`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
