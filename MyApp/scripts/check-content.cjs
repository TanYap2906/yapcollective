const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const copy = value => JSON.parse(JSON.stringify(value));
const tables = new Map();
const ref = name => ({ name });
const snapshot = name => ({ id: name.split('/').pop(), ref: ref(name), exists: tables.has(name), data: () => copy(tables.get(name)) });
const db = {
  collection: name => ({ collection: name, doc: id => ref(`${name}/${id}`) }),
  doc: ref,
  runTransaction: async callback => {
    const changes = [];
    const transaction = {
      get: async target => target.collection ? {
        empty: ![...tables.keys()].some(key => key.startsWith(`${target.collection}/`)),
        docs: [...tables.keys()].filter(key => key.startsWith(`${target.collection}/`)).sort().map(snapshot),
      } : { ...snapshot(target.name), data: () => tables.has(target.name) ? copy(tables.get(target.name)) : undefined },
      set: (target, value) => changes.push(() => tables.set(target.name, copy(value))),
      delete: target => changes.push(() => tables.delete(target.name)),
    };
    const value = await callback(transaction);
    changes.forEach(change => change());
    return value;
  },
};
function loader({ env = {}, fetchImpl = fetch, storage, overrides = {} } = {}) {
  const modules = new Map();
  function load(filename) {
    filename = path.resolve(root, filename);
    if (Object.hasOwn(overrides, filename)) return overrides[filename];
    if (modules.has(filename)) return modules.get(filename).exports;
    if (filename.endsWith('.json')) return JSON.parse(fs.readFileSync(filename, 'utf8'));
    const module = { exports: {} }; modules.set(filename, module);
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
    const requireLocal = name => {
      if (name === 'firebase-admin/app') return { cert: value => value, applicationDefault: () => ({}), getApps: () => [], initializeApp: () => ({}) };
      if (name === 'firebase-admin/firestore') return { getFirestore: () => db };
      if (name === '@react-native-async-storage/async-storage') return { __esModule: true, default: storage };
      if (name === 'react') return { useEffect: () => {}, useSyncExternalStore: () => {} };
      if (name === 'react-native') return { AppState: {}, Platform: { OS: 'web' } };
      if (name === 'expo-constants') return { __esModule: true, default: {} };
      if (name.startsWith('.')) {
        let target = path.resolve(path.dirname(filename), name);
        if (!path.extname(target)) target += '.ts';
        return load(target);
      }
      return require(name);
    };
    vm.runInNewContext(code, {
      exports: module.exports, module, require: requireLocal, process: { env }, console,
      Buffer, URL, Request, Response, FormData, AbortSignal, Error, setTimeout, clearTimeout, __DEV__: true,
      fetch: (...args) => fetchImpl(...args),
    }, { filename });
    return module.exports;
  }
  return load;
}
(async () => {
  const env = { CONTENT_ADMIN_TOKEN: 'test-publisher-only' };
  const load = loader({ env });
  const { bundledContent: bundled } = load('data/bundledContent.ts');
  const validator = load('data/validateContent.ts');
  validator.validateCatalog(bundled);
  const invalid = copy(bundled); invalid.gk['historical-dictatorships'].quiz.questions[0].answer = 'not an option';
  assert.throws(() => validator.validateCatalog(invalid), /Invalid quiz answer/);
  const duplicate = copy(bundled);
  const pages = duplicate.lessons['introduction-to-debate'].lessons[0].pages;
  pages[1].id = pages[0].id;
  assert.throws(() => validator.validateCatalog(duplicate), /Duplicate page IDs/);
  const repo = load('server/contentRepository.ts');
  assert.equal(await repo.readContent('lessons'), bundled.lessons);
  assert.equal(repo.contentEtag({ a: 1, b: 2 }), repo.contentEtag({ b: 2, a: 1 }));
  const endpoint = load('app/api/content/[kind]+api.ts');
  const url = 'http://localhost/api/content/gk';
  const get = await endpoint.GET(new Request(url));
  assert.equal(get.status, 200);
  assert.equal((await endpoint.GET(new Request(url, { headers: { 'if-none-match': get.headers.get('etag') } }))).status, 304);
  assert.equal((await endpoint.GET(new Request('http://localhost/api/content/missing'))).status, 404);
  assert.equal((await endpoint.PUT(new Request(url, { method: 'PUT', body: '{}' }))).status, 401);
  const put = (value, etag) => new Request(url, { method: 'PUT', body: JSON.stringify(value), headers: { Authorization: 'Bearer test-publisher-only', ...(etag ? { 'If-Match': etag } : {}) } });
  assert.equal((await endpoint.PUT(put(bundled.gk))).status, 428);
  assert.equal((await endpoint.PUT(put({}, '*'))).status, 400);
  env.FIREBASE_SERVICE_ACCOUNT_JSON = '{}';
  for (const kind of ['lessons', 'gk', 'motions']) await repo.writeContent(kind, bundled[kind], '*');
  assert.ok(tables.has('lessons/introduction-to-debate-0-1'));
  assert.ok(!tables.get('units/introduction-to-debate').lessons);
  assert.equal(repo.contentEtag(await repo.readCatalog()), repo.contentEtag(bundled));
  const current = await endpoint.GET(new Request(url));
  const changed = copy(bundled.gk); changed['historical-dictatorships'].title = 'A newly published topic';
  assert.equal((await endpoint.PUT(put(changed, current.headers.get('etag')))).status, 200);
  assert.equal((await endpoint.PUT(put(bundled.gk, current.headers.get('etag')))).status, 412);
  assert.equal((await endpoint.PUT(put(bundled.gk, '*'))).status, 412);
  const removed = copy(bundled.lessons);
  const oldId = removed['introduction-to-debate'].lessons.pop().id;
  await repo.writeContent('lessons', removed, repo.contentEtag(bundled.lessons));
  assert.ok(!tables.has(`lessons/${oldId}`));
  const alias = await load('app/api/data.json+api.ts').GET(new Request('http://localhost/api/data.json'));
  assert.equal(alias.status, 200);
  assert.equal(repo.contentEtag(await alias.json()), repo.contentEtag(removed));
  let remote = copy(bundled), fail = false, requests = 0;
  const memory = new Map();
  const storage = { getItem: async key => memory.get(key) ?? null, setItem: async (key, value) => { memory.set(key, value); } };
  const clientLoad = loader({ storage, fetchImpl: async () => {
    requests++; if (fail) throw new Error('offline');
    return Response.json(remote, { headers: { ETag: repo.contentEtag(remote) } });
  } });
  const client = clientLoad('services/content.ts');
  await Promise.all([client.refreshContent(true), client.refreshContent(true)]);
  assert.equal(requests, 1);
  assert.ok(memory.has('publishedContent.v1'));
  remote = copy(bundled); remote.lessons.substantives.name = 'Updated substantive lessons';
  await client.refreshContent(true);
  assert.equal(clientLoad('data/units.ts').unitData.substantives.name, 'Updated substantive lessons');
  fail = true; await client.refreshContent(true);
  assert.equal(clientLoad('data/units.ts').unitData.substantives.name, 'Updated substantive lessons');
  fail = false; remote = { schemaVersion: 99 }; await client.refreshContent(true);
  assert.equal(clientLoad('data/units.ts').unitData.substantives.name, 'Updated substantive lessons');
  const restored = loader({ storage, fetchImpl: async () => { throw new Error('offline'); } });
  await restored('services/content.ts').refreshContent(true);
  assert.equal(restored('data/units.ts').unitData.substantives.name, 'Updated substantive lessons');
  console.log('Content checks passed: existing catalog, validation, API auth/ETags, Firestore document mapping and transactions, deletion, conflict protection, single-flight loading, updates, offline restore and invalid remote rejection.');
})().catch(error => { console.error(error); process.exitCode = 1; });
