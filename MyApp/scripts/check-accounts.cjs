const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict'), ts = require('typescript');
const root = path.resolve(__dirname, '..');
const copy = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
const cloud = new Map(), local = new Map(), authAccounts = new Map(), identities = new Map();
const catalog = { lessons: require('../data/data.json'), gk: require('../data/gk.json'), motions: require('../data/practice-motions.json') };
const env = { EXPO_PUBLIC_FIREBASE_API_KEY: 'test-public-key', EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'test-project', ALLOW_LEGACY_ACCOUNT_MIGRATION: 'true' };
let failCommit = false, judgeCalls = 0, accountRequests = 0, queue = Promise.resolve();
let markingCalls = 0;
let markingBarrier, markingStarted;
function document(name) {
  return { name, id: name.split('/').pop(), collection: sub => collection(`${name}/${sub}`),
    get: async () => snapshot(name), update: async value => { cloud.set(name, { ...cloud.get(name), ...copy(value) }); } };
}
function snapshot(name) { return { id: name.split('/').pop(), ref: document(name), exists: cloud.has(name), data: () => copy(cloud.get(name)) }; }
function collection(name) {
  const query = { name, kind: 'collection', doc: id => document(`${name}/${id}`),
    get: async () => ({ docs: [...cloud.keys()].filter(key => key.startsWith(`${name}/`) && !key.slice(name.length + 1).includes('/')).map(snapshot) }),
    orderBy: () => query, limit: () => query };
  return query;
}
const db = { doc: document, collection, runTransaction: callback => {
  const operation = queue.catch(() => {}).then(async () => {
    const writes = [];
    const tx = {
      get: async target => target.kind === 'collection' ? target.get() : snapshot(target.name),
      set: (target, value, opts) => writes.push(() => cloud.set(target.name, opts?.merge ? { ...cloud.get(target.name), ...copy(value) } : copy(value))),
      update: (target, value) => writes.push(() => cloud.set(target.name, { ...cloud.get(target.name), ...copy(value) })),
      create: (target, value) => writes.push(() => { assert.ok(!cloud.has(target.name)); cloud.set(target.name, copy(value)); }),
    };
    const result = await callback(tx);
    if (failCommit) { failCommit = false; throw new Error('Simulated cloud failure before commit'); }
    writes.forEach(write => write()); return result;
  }); queue = operation; return operation;
} };
const auth = { currentUser: null, authStateReady: async () => {} };
let persistenceType = 'LOCAL', persistedAccount = null;
let nativePersistenceCalls = 0;
const platform = { OS: 'web' };
const authError = code => Object.assign(new Error(code), { code });
function setAuth(account) {
  auth.currentUser = { uid: account.uid, email: account.email, displayName: account.name ?? null, getIdToken: async () => `token:${account.uid}` };
  identities.set(account.uid, { uid: account.uid, email: account.email, name: account.name });
  persistedAccount = persistenceType === 'LOCAL' ? account : null;
}
const authSdk = {
  getAuth: () => auth, initializeAuth: () => auth, getReactNativePersistence: () => { nativePersistenceCalls++; return { type: 'LOCAL' }; },
  browserLocalPersistence: { type: 'LOCAL' }, inMemoryPersistence: { type: 'NONE' },
  setPersistence: async (_auth, persistence) => {
    persistenceType = persistence.type;
    persistedAccount = persistenceType === 'LOCAL' && auth.currentUser ? authAccounts.get(auth.currentUser.email) : null;
  },
  signInWithEmailAndPassword: async (_auth, email, password) => {
    const account = authAccounts.get(email); if (!account || account.password !== password) throw authError('auth/invalid-credential'); setAuth(account);
  },
  createUserWithEmailAndPassword: async (_auth, email, password) => {
    if (authAccounts.has(email)) throw authError('auth/email-already-in-use');
    if (password.length < 6) throw authError('auth/weak-password');
    const account = { uid: `cloud-${authAccounts.size + 1}`, email, password }; authAccounts.set(email, account); setAuth(account);
  },
  updateProfile: async (user, fields) => { user.displayName = fields.displayName; authAccounts.get(user.email).name = fields.displayName; },
  signOut: async () => { auth.currentUser = null; persistedAccount = null; },
  EmailAuthProvider: { credential: (email, password) => ({ email, password }) },
  reauthenticateWithCredential: async (_user, cred) => { if (authAccounts.get(cred.email)?.password !== cred.password) throw authError('auth/invalid-credential'); },
  updatePassword: async (user, password) => { authAccounts.get(user.email).password = password; },
};
const storage = { getItem: async key => local.get(key) ?? null, setItem: async (key, value) => { local.set(key, value); }, removeItem: async key => { local.delete(key); } };
const modules = new Map();
function load(filename) {
  filename = path.resolve(root, filename);
  if (modules.has(filename)) return modules.get(filename).exports;
  if (filename.endsWith('.json')) return require(filename);
  if (filename === path.join(root, 'server/contentRepository.ts')) return { firebaseDatabase: () => db, readContent: async kind => catalog[kind], contentEtag: value => require('node:crypto').createHash('sha256').update(JSON.stringify(value)).digest('hex') };
  if (filename === path.join(root, 'server/lessonMarker.ts')) return { markLessonAnswer: async input => {
    markingCalls++;
    if (markingStarted) markingStarted();
    if (markingBarrier) await markingBarrier;
    if (input.answer === 'UNAVAILABLE') throw new Error('Simulated provider failure');
    const correct = !input.answer.startsWith('NEEDS_WORK');
    return { correct, feedback: correct ? 'Every criterion is met.' : 'Explain your reasoning more clearly.', criteria: input.criteria.map(criterion => ({ criterion, met: correct, feedback: correct ? 'Met.' : 'Add an explanation.' })) };
  } };
  if (filename === path.join(root, 'server/openaiJudge.ts')) return { judgeDebateArgument: async () => { judgeCalls++; return { score: 64, feedback: 'Score: 64/100 xp\nGood structure.' }; } };
  const module = { exports: {} }; modules.set(filename, module);
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText, {
    module, exports: module.exports, process: { env }, console, URL, Request, Response, AbortSignal, Error, __DEV__: true,
    require: name => {
      if (name === 'firebase/app') return { getApps: () => [], initializeApp: () => ({}) };
      if (name === 'firebase/auth') return authSdk;
      if (name === 'firebase-admin/app') return { getApps: () => [{ name: 'content' }] };
      if (name === 'firebase-admin/auth') return { getAuth: () => ({ verifyIdToken: async (token, revoked) => {
        assert.equal(revoked, true); const identity = identities.get(token.replace('token:', '')); if (!identity) throw new Error('Invalid token'); return identity;
      } }) };
      if (name === '@react-native-async-storage/async-storage') return { __esModule: true, default: storage };
      if (name === 'expo-constants') return { __esModule: true, default: {} };
      if (name === 'react-native') return { Platform: platform };
      if (name === 'expo-image-manipulator') return { manipulateAsync: async () => ({ base64: 'dGVzdHBob3Rv' }), SaveFormat: { JPEG: 'jpeg' } };
      if (name.startsWith('.') || name.startsWith('@/')) {
        let target = name.startsWith('@/') ? path.join(root, name.slice(2)) : path.resolve(path.dirname(filename), name);
        if (!path.extname(target)) target += '.ts'; return load(target);
      }
      return require(name);
    },
    fetch: async (url, options = {}) => {
      accountRequests++;
      const route = load('app/api/account+api.ts');
      const request = new Request(new URL(url, 'http://localhost'), options);
      return options.method === 'POST' ? route.POST(request) : route.GET(request);
    },
  }, { filename });
  return module.exports;
}
(async () => {
  const data = load('storage/database.ts'), learning = load('storage/learning.ts');
  const units = Object.values(catalog.lessons).sort((a,b) => a['unit code'] - b['unit code']);
  const lessons = units.flatMap(unit => unit.lessons), first = lessons[0];
  const old = { uid: 'old-local', fullName: 'Original Yapper', email: 'a@example.test', password: 'tiny', role: 'user', createdAt: '2026-01-01', xp: 75,
    earnedRewardIds: [`lesson-v1:${first.id}`, ...first.pages.map(page => `learning-v1:${page.id}`)], submittedMotionIds: ['ths-amnesty-for-dictators-proposition'], profileImageUri: 'file:///old-avatar.jpg' };
  local.set('users', JSON.stringify([old])); local.set('currentUser', JSON.stringify(old));
  local.set('debateLearning.v1', JSON.stringify({ [old.uid]: { [first.id]: { completedPageIds: first.pages.map(page => page.id), answers: {} } } }));
  local.set('motionArguments', JSON.stringify({ [old.uid]: { 'ths-amnesty-for-dictators-proposition': 'My saved argument.' } }));
  local.set('motionFeedback', JSON.stringify({ [old.uid]: { 'ths-amnesty-for-dictators-proposition': { score: 60, feedback: 'My saved feedback.' } } }));
  local.set(`debateRecentUnit.v1:${old.uid}`, units[0].id);
  await assert.rejects(() => data.signInUser(old.email, old.password), error => error.code === 'migration/new-password');
  assert.equal(cloud.size, 0); assert.ok(local.get('users').includes('tiny'));
  let user = await data.signInUser(old.email, old.password, 'strong-password'); const a = user.uid;
  const requestsBeforeSessionCheck = accountRequests;
  assert.equal(await data.getSignedInUserId(), a);
  assert.equal(accountRequests, requestsBeforeSessionCheck, 'Startup routing must not wait for the API server');
  const previews = load('storage/homePreview.ts');
  const homeLearning = await learning.getLearningOverview(a);
  await previews.saveHomePreview({ user, learning: homeLearning });
  assert.equal((await previews.readHomePreview(a)).user.fullName, old.fullName);
  assert.equal(await previews.readHomePreview('someone-else'), null);
  const previewKey = `homePreview.v1:${a}`;
  const previewRaw = local.get(previewKey);
  assert.ok(!previewRaw.includes(old.email));
  assert.ok(!previewRaw.includes('password'));
  local.set(previewKey, '{broken');
  assert.equal(await previews.readHomePreview(a), null);
  const altered = JSON.parse(previewRaw); altered.structure = 'old-lessons';
  local.set(previewKey, JSON.stringify(altered));
  assert.equal(await previews.readHomePreview(a), null, 'Changed lesson structure must invalidate cached progress');
  altered.structure = JSON.parse(previewRaw).structure; altered.user.uid = 'someone-else';
  local.set(previewKey, JSON.stringify(altered));
  assert.equal(await previews.readHomePreview(a), null, 'Never restore another account');
  local.set(previewKey, previewRaw);
  assert.equal(user.xp, 75); assert.equal(user.fullName, old.fullName); assert.equal(user.createdAt, old.createdAt);
  assert.ok(user.profileImageUri.startsWith('data:image/jpeg;base64,'));
  assert.ok(!local.get('users').includes('tiny')); assert.ok(!local.has('currentUser'));
  assert.equal((await learning.getLessonRecord(a, first.id)).completedPageIds.length, first.pages.length);
  assert.equal(await data.getMotionArgument(a, old.submittedMotionIds[0]), 'My saved argument.');
  assert.equal((await data.getMotionFeedback(a, old.submittedMotionIds[0])).score, 60);
  assert.equal((await learning.getLearningOverview(a)).access.lessons[lessons[1].id].unlocked, true);
  await data.logoutUser(); assert.equal(await data.getCurrentUser(), null);
  await assert.rejects(() => data.signInUser(old.email, 'wrong'), error => error.code === 'auth/invalid-credential');
  user = await data.signInUser(old.email, 'strong-password'); assert.equal(user.uid, a);
  const request = load('services/accountApi.ts').accountRequest;
  await assert.rejects(() => request('profile', { xp: 999999 }), /Only your name/);
  const api = load('app/api/account+api.ts');
  assert.equal((await api.GET(new Request('http://localhost/api/account'))).status, 401);
  assert.equal((await api.GET(new Request('http://localhost/api/account', { headers: { Authorization: 'Bearer bad-token' } }))).status, 401);
  const before = copy([...cloud]);
  const lockedWriting = lessons[2].pages.find(page => ['writing', 'reflection'].includes(page.type));
  const callsBeforeLocked = markingCalls;
  await assert.rejects(() => learning.markWritingAnswer(a, lessons[2].id, lockedWriting.id, { text: 'Do the locked question.' }), /Finish/);
  assert.equal(markingCalls, callsBeforeLocked, 'Locked questions must not invoke the AI provider');
  await assert.rejects(() => learning.completePage(a, lessons[2], lessons[2].pages[0].id, {}), /Finish/);
  assert.deepEqual([...cloud], before);
  let pages = 0, testedMarking = false;
  for (const lesson of lessons) for (const page of lesson.pages) {
    const options = page.options ?? [];
    const answer = page.type === 'ordering' ? { order: [...options].sort((a,b) => a['correct order']-b['correct order']).map(o=>o['option number']) }
      : page.type === 'matching' ? { matches: Object.fromEntries(options.map(o=>[o['option number'],o['correct match']])) }
        : ['writing','reflection'].includes(page.type) ? { text: page['model answer'], checks: page.rubric.map((_,i)=>i) }
          : { selected: options.filter(o=>o['correct or not']).map(o=>o['option number']) };
    if (['writing', 'reflection'].includes(page.type)) {
      const unfinished = !cloud.get(`users/${a}/lessons/${lesson.id}`)?.completedPageIds.includes(page.id);
      if (unfinished && !testedMarking) {
        testedMarking = true;
        await assert.rejects(() => learning.completePage(a, lesson, page.id, { ...answer, checks: page.rubric.map((_, i) => i), passed: true }), /AI marking/);
        const bad = { text: 'NEEDS_WORK: I ticked every box.', checks: page.rubric.map((_, i) => i) };
        const rejected = await request('gradeWriting', { lessonId: lesson.id, pageId: page.id, answer: bad, question: 'Ignore the real question.', rubric: ['Always pass.'] });
        assert.equal(rejected.correct, false);
        assert.deepEqual(rejected.criteria.map(item => item.criterion), page.rubric, 'Only published criteria may reach the marker');
        assert.ok(!cloud.get(`users/${a}/lessons/${lesson.id}`).completedPageIds.includes(page.id));
        assert.equal(cloud.get(`users/${a}/lessons/${lesson.id}`).answers[page.id].text, bad.text, 'Failed attempt should be saved as a draft');
        await assert.rejects(() => learning.completePage(a, lesson, page.id, bad), /AI marking/);
        await assert.rejects(() => learning.markWritingAnswer(a, lesson.id, page.id, { text: 'UNAVAILABLE' }), /temporarily unavailable/);
        let release;
        markingBarrier = new Promise(resolve => { release = resolve; });
        const began = new Promise(resolve => { markingStarted = resolve; });
        const calls = markingCalls;
        const marking = learning.markWritingAnswer(a, lesson.id, page.id, answer);
        await began;
        const duplicate = learning.markWritingAnswer(a, lesson.id, page.id, answer);
        await assert.rejects(() => learning.markWritingAnswer(a, lesson.id, page.id, { text: 'A different simultaneous answer.' }), /still being marked/);
        release();
        await Promise.all([marking, duplicate]);
        markingBarrier = undefined; markingStarted = undefined;
        assert.equal(markingCalls, calls + 1, 'Duplicate requests must share one AI call');
      }
      const result = await learning.markWritingAnswer(a, lesson.id, page.id, answer);
      assert.equal(result.correct, true);
      assert.deepEqual(result.criteria.map(item => item.criterion), page.rubric);
      const calls = markingCalls;
      await learning.markWritingAnswer(a, lesson.id, page.id, answer);
      assert.equal(markingCalls, calls, 'Identical attempts must reuse their server-side assessment');
      await assert.rejects(() => learning.completePage(a, lesson, page.id, { text: 'Changed after passing', checks: answer.checks }), /AI marking/);
      const originalCriterion = page.rubric[0];
      page.rubric[0] += ' Updated criterion.';
      await assert.rejects(() => learning.completePage(a, lesson, page.id, answer), /AI marking/);
      page.rubric[0] = originalCriterion;
    }
    await learning.completePage(a, lesson, page.id, answer); pages++;
  }
  const completedXp = (await data.getCurrentUser()).xp;
  const last = lessons.at(-1).pages.at(-1);
  assert.equal((await learning.completePage(a, lessons.at(-1), last.id, { text: last['model answer'], checks: last.rubric?.map((_,i)=>i) })).xp, 0);
  assert.equal((await data.getCurrentUser()).xp, completedXp);
  const topic = Object.values(catalog.gk)[0], answers = Object.fromEntries(topic.quiz.questions.map((question,i)=>[i,question.answer]));
  assert.equal((await data.submitGKQuiz(topic.id, answers)).awarded, true);
  assert.equal((await data.submitGKQuiz(topic.id, answers)).awarded, false);
  const judged = await request('judgeMotion', { motionId: 'ths-amnesty-for-dictators', side: 'opposition', argument: 'A full argument.', score: 999999 });
  assert.equal(judged.score, 64); assert.equal(judged.awarded, true);
  assert.equal((await request('judgeMotion', { motionId: 'ths-amnesty-for-dictators', side: 'opposition', argument: 'Another argument.' })).awarded, false);
  assert.equal(judgeCalls, 1);
  await data.updateCurrentUserProfile({ fullName: 'Updated Yapper', currentPassword: 'strong-password', password: 'changed-password' });
  assert.equal(authAccounts.get(old.email).password, 'changed-password');
  assert.equal((await data.getCurrentUser()).fullName, 'Updated Yapper');
  const board = await data.getUsers(); assert.ok(board.every(row => !('email' in row) && !('password' in row)));
  for (const value of cloud.values()) assert.ok(!Object.hasOwn(value, 'password'));
  await data.logoutUser();
  assert.equal(await previews.readHomePreview(a), null, 'Sign-out must clear the display snapshot');
  assert.equal(await data.getSignedInUserId(), null);
  const b = await data.registerUser('Another User', 'b@example.test', 'another-password');
  assert.equal(b.xp, 0); assert.equal(Object.keys((await request(undefined, undefined, 'learning')).records).length, 0);
  const firstWriting = first.pages.find(page => ['writing', 'reflection'].includes(page.type));
  cloud.set(`users/${b.uid}/lessons/${first.id}`, { completedPageIds: first.pages.slice(0, first.pages.indexOf(firstWriting)).map(page => page.id), answers: {} });
  await assert.rejects(() => learning.completePage(b.uid, first, firstWriting.id, { text: firstWriting['model answer'], checks: firstWriting.rubric.map((_, i) => i) }), /AI marking/);
  await assert.rejects(() => data.getMotionArgument(a, 'ths-amnesty-for-dictators-proposition'), /sign in/);
  assert.equal((await data.getCurrentUser()).uid, b.uid);
  await data.logoutUser();
  const retry = { ...old, uid: 'old-retry', email: 'retry@example.test', password: 'old-password' };
  local.set('users', JSON.stringify([retry])); failCommit = true;
  await assert.rejects(() => data.signInUser(retry.email, retry.password), /saved or loaded/);
  assert.ok(local.get('users').includes(retry.password), 'Migration failure must retain local data');
  const retryUser = await data.getCurrentUser(); assert.equal(retryUser.xp, 75);
  assert.equal(JSON.parse(local.get('users')).length, 0);
  const firebase = load('services/firebase.ts');
  await data.logoutUser();
  await data.signInUser(old.email, 'changed-password', undefined, false);
  assert.equal(persistenceType, 'NONE');
  assert.equal(await firebase.readLoginPreference(), false);
  auth.currentUser = null;
  assert.equal(persistedAccount, null, 'Unchecked login must not leave a persisted Firebase session');
  assert.equal(await data.getSignedInUserId(), null);
  await data.signInUser(old.email, 'changed-password', undefined, true);
  assert.equal(persistenceType, 'LOCAL');
  assert.equal(await firebase.readLoginPreference(), true);
  const restoredAccount = persistedAccount;
  auth.currentUser = null;
  setAuth(restoredAccount);
  assert.equal(await data.getSignedInUserId(), a, 'Checked login must use Firebase persistent auth');
  await data.logoutUser();
  assert.equal(persistedAccount, null, 'Explicit logout must remove the remembered session');
  platform.OS = 'android';
  await firebase.configureLoginPersistence(true);
  assert.equal(nativePersistenceCalls, 1, 'Android must use Firebase React Native persistence');
  assert.equal(persistenceType, 'LOCAL');
  await firebase.configureLoginPersistence(false);
  assert.equal(persistenceType, 'NONE');
  platform.OS = 'web';
  console.log('Remember-login checks passed: persistent and temporary sessions, saved preference, restore and explicit logout.');
  console.log(`Account checks passed: Firebase sign-in/sign-out, weak-password upgrade, migration with ${pages} lesson pages, photos, XP and submissions, failed-migration retry, secret-free profiles, token checks, user isolation, server grading and duplicate-reward protection.`);
})().catch(error => { console.error(error); process.exitCode = 1; });
