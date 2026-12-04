const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const fakeKey = 'test-key-never-a-real-credential';
const source = ts.transpileModule(fs.readFileSync('services/googleSpeech.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
function client(platform = 'ios', key = fakeKey) {
  const state = { audio: 'AQIDBA==', readError: false, calls: [], response: { ok: true, status: 200, payload: { results: [{ alternatives: [{ transcript: 'Hello debate.' }] }] } } };
  const module = { exports: {} };
  vm.runInNewContext(source, {
    module, exports: module.exports,
    process: { env: { EXPO_PUBLIC_GOOGLE_SPEECH_API_KEY: key } },
    require(name) {
      if (name === 'react-native') return { Platform: { OS: platform } };
      if (name === 'expo-file-system') return { File: class { async base64() { if (state.readError) throw Error('Read denied'); return state.audio; } } };
      throw Error(`Unexpected dependency: ${name}`);
    },
    fetch: async (url, request) => {
      state.calls.push({ url, request });
      return { ok: state.response.ok, status: state.response.status, json: async () => state.response.payload };
    },
  });
  return { ...module.exports, state };
}
(async () => {
  const unconfigured = client('ios', '');
  await assert.rejects(() => unconfigured.transcribeWithGoogleSpeech('test.wav'), /Missing EXPO_PUBLIC_GOOGLE_SPEECH_API_KEY/);
  assert.equal(unconfigured.state.calls.length, 0);

  const unreadable = client(); unreadable.state.readError = true;
  await assert.rejects(() => unreadable.transcribeWithGoogleSpeech('test.wav'), /before contacting Google/);
  assert.equal(unreadable.state.calls.length, 0);
  const empty = client(); empty.state.audio = '';
  await assert.rejects(() => empty.transcribeWithGoogleSpeech('test.wav'), /recording is empty/);
  assert.equal(empty.state.calls.length, 0);

  const denied = client();
  denied.state.response = { ok: false, status: 403, payload: { error: { status: 'PERMISSION_DENIED', message: 'Permission denied on the service.', details: [{ reason: 'ACCESS_DENIED' }] } } };
  await assert.rejects(() => denied.transcribeWithGoogleSpeech('test.wav'), error => {
    assert.match(error.message, /HTTP 403, PERMISSION_DENIED, ACCESS_DENIED/);
    assert.match(error.message, /recording was read successfully/);
    assert.match(error.message, /Google service or credential issue/);
    return true;
  });
  const badAudio = client();
  badAudio.state.response = { ok: false, status: 400, payload: { error: { status: 'INVALID_ARGUMENT', message: 'Bad encoding ' + fakeKey } } };
  await assert.rejects(() => badAudio.transcribeWithGoogleSpeech('test.wav'), error => {
    assert.match(error.message, /HTTP 400, INVALID_ARGUMENT/);
    assert.match(error.message, /Bad encoding/);
    assert.ok(!error.message.includes(fakeKey));
    return true;
  });
  for (const [platform, encoding, sampleRate] of [['ios', 'LINEAR16', 16000], ['android', 'AMR', 8000], ['web', 'WEBM_OPUS', 48000]]) {
    const speech = client(platform);
    assert.equal(await speech.transcribeWithGoogleSpeech('test.wav'), 'Hello debate.');
    const body = JSON.parse(speech.state.calls[0].request.body);
    assert.equal(body.audio.content, speech.state.audio);
    assert.equal(body.config.encoding, encoding);
    assert.equal(body.config.sampleRateHertz, sampleRate);
  }
  const silence = client(); silence.state.response.payload = {};
  await assert.rejects(() => silence.transcribeWithGoogleSpeech('test.wav'), /did not return any transcript/);
  console.log('Speech checks passed: key configuration, file reading, empty audio, service denial, audio rejection, key redaction and all platform request formats.');
})().catch(error => { console.error(error); process.exitCode = 1; });
