const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const compile = path => ts.transpileModule(fs.readFileSync(path, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText;

// Exercise the installed SDK encoder, including its rejection of the old URI descriptor.
const encoder = {};
vm.runInNewContext(compile('node_modules/expo/src/winter/fetch/convertFormData.ts'), {
  exports: encoder, Blob, Uint8Array, TextEncoder, Math,
  require: () => ({ blobToArrayBufferAsync: blob => blob.arrayBuffer() }),
});
class NativeFormData {
  parts = [];
  append(name, value) { this.parts.push([name, value]); }
  entries() { return this.parts[Symbol.iterator](); }
}
function load({ platform = 'android', host = '192.168.1.20:8081', override, dev = true, origin, exists = true, size = 10 } = {}) {
  const exports = {};
  const calls = [];
  class File {
    constructor(uri) { this.uri = uri; this.name = uri.split('/').pop(); }
    exists = exists;
    size = size;
    type = platform === 'android' ? 'audio/mp4' : 'audio/wav';
    async bytes() { return new TextEncoder().encode('audio bytes'); }
  }
  const context = {
    exports, __DEV__: dev, process: { env: { EXPO_PUBLIC_SPEECH_SERVER_URL: override } },
    Blob, URL, AbortSignal, Error, FormData: platform === 'web' ? FormData : NativeFormData,
    require: name => name === 'react-native' ? { Platform: { OS: platform } }
      : name === 'expo-constants' ? { __esModule: true, default: { expoConfig: { hostUri: host, extra: { router: { origin } } } } }
        : { File },
    fetch: async (url, options) => {
      if (url === 'blob:recording') return new Response(new Blob(['audio bytes'], { type: 'audio/webm' }));
      calls.push({ url, options });
      if (platform !== 'web') {
        const encoded = await encoder.convertFormDataAsync(options.body, 'test-boundary');
        const body = new TextDecoder().decode(encoded.body);
        assert.match(body, /audio bytes/);
        assert.match(body, platform === 'android' ? /filename="recording.m4a"/ : /filename="recording.wav"/);
      }
      return Response.json({ text: 'Test argument.' });
    },
  };
  const apiExports = {};
  vm.runInNewContext(compile('services/api.ts'), { ...context, exports: apiExports });
  const originalRequire = context.require;
  context.require = name => name === './api' ? apiExports : name === './firebase'
    ? { firebaseAuth: () => ({ authStateReady: async () => {}, currentUser: { getIdToken: async () => 'test-user-token' } }) }
    : originalRequire(name);
  vm.runInNewContext(compile('services/speech.ts'), context);
  return { ...exports, calls };
}
(async () => {
  const old = new NativeFormData();
  old.append('file', { uri: 'file:///recording.m4a', name: 'recording.m4a', type: 'audio/mp4' });
  await assert.rejects(() => encoder.convertFormDataAsync(old), /Unsupported FormDataPart/);
  for (const platform of ['android', 'ios', 'web']) {
    const client = load({ platform });
    const uri = platform === 'web' ? 'blob:recording' : `file:///recording.${platform === 'android' ? 'm4a' : 'wav'}`;
    assert.equal(await client.transcribeSpeech(uri), 'Test argument.');
    assert.equal(client.calls[0].url, platform === 'web' ? '/api/transcribe' : 'http://192.168.1.20:8081/api/transcribe');
    assert.equal(client.calls[0].options.headers.Authorization, 'Bearer test-user-token');
  }
  for (const [config, expected] of [
    [{ host: '192.168.1.20:8090' }, 'http://192.168.1.20:8090/api/transcribe'],
    [{ host: 'abc.exp.direct' }, 'https://abc.exp.direct/api/transcribe'],
    [{ host: 'exps://abc.exp.direct' }, 'https://abc.exp.direct/api/transcribe'],
    [{ override: 'https://speech.example/base', dev: false }, 'https://speech.example/api/transcribe'],
    [{ dev: false, origin: 'https://app.example' }, 'https://app.example/api/transcribe'],
  ]) assert.equal(load(config).getSpeechEndpoint(), expected);
  assert.throws(() => load({ dev: false }).getSpeechEndpoint(), /No API server configured/);
  const missing = load({ exists: false });
  await assert.rejects(() => missing.transcribeSpeech('file:///missing.m4a'), /Could not read/);
  assert.equal(missing.calls.length, 0);
  console.log('Speech upload checks passed: reproduced old SDK failure; native File multipart bytes, filenames, web blobs, LAN ports, tunnel URLs, production origins and missing files.');
})().catch(error => { console.error(error); process.exitCode = 1; });
