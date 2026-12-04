// Usage: node --env-file=.env scripts/publish-content.cjs [--initial] [lessons|gk|motions] [file.json]
const fs = require('node:fs');
const path = require('node:path');
const initial = process.argv.includes('--initial');
const args = process.argv.slice(2).filter(arg => arg !== '--initial');
const files = { lessons: 'data/data.json', gk: 'data/gk.json', motions: 'data/practice-motions.json' };
const base = process.env.CONTENT_API_URL || 'http://localhost:8081';
const token = process.env.CONTENT_ADMIN_TOKEN;
(async () => {
  if (!token) throw new Error('Set CONTENT_ADMIN_TOKEN in .env before publishing.');
  const kinds = args[0] ? [args[0]] : Object.keys(files);
  for (const kind of kinds) {
    if (!files[kind]) throw new Error('Choose lessons, gk or motions.');
    const data = JSON.parse(fs.readFileSync(path.resolve(args[1] || files[kind]), 'utf8'));
    const url = new URL(`/api/content/${kind}`, base);
    let etag = '*';
    if (!initial) {
      const current = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } });
      if (!current.ok) throw new Error(`Cannot fetch ${kind}: HTTP ${current.status}. Use --initial only for your first upload.`);
      etag = current.headers.get('etag');
      if (!etag) throw new Error('Server did not provide a content revision.');
    }
    const response = await fetch(url, {
      method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'If-Match': etag },
      body: JSON.stringify(data), signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(`${kind} upload failed (HTTP ${response.status}): ${result.error || 'Check server configuration.'}`);
    }
    console.log(`Published ${kind}: ${Object.keys(data).length} items.`);
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
