const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync('app/api/transcribe+api.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;

function loadRoute(key, fetchImpl, authorized = true) {
  const exports = {};
  class UserDataError extends Error { constructor(message, status) { super(message); this.status = status; } }
  vm.runInNewContext(compiled, { exports, process: { env: { GROQ_API_KEY: key } }, fetch: fetchImpl,
    require: () => ({ UserDataError, verifiedUser: async () => { if (!authorized) throw new UserDataError('Please sign in.', 401); return { uid: 'test-user' }; } }),
    Request, Response, FormData, AbortSignal });
  return exports.POST;
}
function request(bytes = 'audio', name = 'test.wav') {
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: 'audio/wav' }), name);
  return new Request('http://localhost/api/transcribe', { method: 'POST', body: form });
}
(async () => {
  let calls = 0;
  const never = () => { calls++; throw new Error('Unexpected upstream request'); };
  assert.equal((await loadRoute('fake-key', never, false)(request())).status, 401);
  assert.equal((await loadRoute('', never)(request())).status, 503);
  assert.equal((await loadRoute('fake-key', never)(request(''))).status, 400);
  assert.equal((await loadRoute('fake-key', never)(request('audio', 'test.3gp'))).status, 400);
  assert.equal((await loadRoute('fake-key', never)(new Request('http://localhost', {
    method: 'POST', headers: { 'content-length': String(26 * 1024 * 1024) }, body: 'audio',
  }))).status, 413);
  assert.equal(calls, 0);
  for (const code of [401, 403, 429, 500, 400]) {
    const response = await loadRoute('fake-key', async () => Response.json({ error: 'fake-key secret' }, { status: code }))(request());
    assert.equal(response.status, code === 429 ? 429 : 502);
    assert.ok(!(await response.text()).includes('fake-key'));
  }
  const success = await loadRoute('fake-key', async (url, options) => {
    assert.equal(url, 'https://api.groq.com/openai/v1/audio/transcriptions');
    assert.equal(options.headers.Authorization, 'Bearer fake-key');
    assert.equal(options.body.get('model'), 'whisper-large-v3-turbo');
    assert.equal(await options.body.get('file').text(), 'audio');
    return Response.json({ text: ' A clear debate argument. ' });
  })(request());
  assert.deepEqual(await success.json(), { text: 'A clear debate argument.' });
  assert.equal(success.headers.get('cache-control'), 'no-store');
  assert.equal((await loadRoute('fake-key', async () => Response.json({ text: '' }))(request())).status, 422);
  assert.equal((await loadRoute('fake-key', async () => { throw new Error('network'); })(request())).status, 504);
  console.log('Groq route checks passed: uploads, validation, model, credentials, redaction, limits, empty speech and network errors.');
})().catch(error => { console.error(error); process.exitCode = 1; });
