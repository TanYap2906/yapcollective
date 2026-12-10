const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');
const ts = require('typescript');
const React = require('react');
const ReactDOMServer = require('react-dom/server');
const native = require('react-native-web');
const root = path.resolve(__dirname, '..');
const cache = new Map();
const fixtureWidth = Number(process.env.UI_CHECK_WIDTH) || 390;
let fixture;
let lessonFixture;
let lessonStateIndex = 0;
function load(file) {
  file = path.resolve(root, file);
  if (cache.has(file)) return cache.get(file).exports;
  const module = { exports: {} }; cache.set(file, module);
  const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const moduleFile = file;
  function localRequire(id) {
    if (id === 'expo-file-system') return { File: class {} };
    if (id === 'expo-audio') return { AudioQuality: { HIGH: 1 }, IOSOutputFormat: { LINEARPCM: 'lpcm' }, useAudioRecorder: () => ({}), useAudioRecorderState: () => ({ isRecording: false }) };
    if (id === 'expo-constants') return { __esModule: true, default: {} };
    if (id === '@react-native-async-storage/async-storage') return { getItem: async () => null, setItem: async () => {} };
    if (id === 'react' && file.endsWith('home.tsx')) {
      return { ...React, useState(initial) { if (initial === null) return [fixture, () => {}]; return React.useState(initial); } };
    }
    if (id === 'react' && file.endsWith('lesson.tsx')) {
      return { ...React, useState(initial) { return [lessonFixture.states[lessonStateIndex++], () => {}]; } };
    }
    if (id === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
    if (id === 'react-native') return { ...native, Platform: { ...native.Platform, OS: process.env.UI_CHECK_NATIVE && file.endsWith('Comic.tsx') ? 'ios' : native.Platform.OS }, useWindowDimensions: () => ({ width: fixtureWidth, height: 844, scale: 1, fontScale: 1 }) };
    if (id === 'expo-router') return { useRouter: () => ({ push() {}, replace() {} }), useFocusEffect() {}, useLocalSearchParams: () => lessonFixture.params };
    if (id === 'expo-image') return { Image: ({ contentFit, ...props }) => React.createElement(native.Image, { ...props, resizeMode: contentFit === 'fill' ? 'stretch' : contentFit }) };
    if (id === '@expo/vector-icons') return { Ionicons: ({ name, color, size }) => React.createElement(native.Text, { style: { color, fontSize: size } }, ({ menu: '☰', 'arrow-forward': '→', 'checkmark-circle': '✓', 'close-circle': '✕' })[name] ?? '›') };
    if (id.startsWith('@/storage/')) return {};
    if (id.endsWith('.png')) {
      const file = path.resolve(path.dirname(moduleFile), id);
      return { uri: 'data:image/png;base64,' + fs.readFileSync(file).toString('base64') };
    }
    if (id.startsWith('.') || id.startsWith('@/')) {
      let target = id.startsWith('@/') ? path.join(root, id.slice(2)) : path.resolve(path.dirname(file), id);
      if (target.endsWith('.json')) return require(target);
      for (const ext of ['.ts', '.tsx']) if (fs.existsSync(target + ext)) return load(target + ext);
    }
    return require(id);
  }
  vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename: file })(localRequire, module, module.exports);
  return module.exports;
}
const { unitData, units } = load('data/units.ts');
const { assessPage } = load('data/assessment.ts');
const { choiceStatus, orderingStatuses, matchingStatus } = load('data/quizFeedback.ts');
let cases = 0;
for (const unit of Object.values(unitData)) for (const lesson of unit.lessons ?? []) for (const page of lesson.pages) {
  const options = page.options ?? [];
  if (page.type === 'mcq' || page.type === 'multi-select') {
    const expected = options.filter(o => o['correct or not']).map(o => o['option number']);
    assert.equal(assessPage(page, { selected: expected }).correct, true);
    for (const option of options) {
      const correct = !!option['correct or not'];
      assert.equal(choiceStatus(correct, true), correct ? 'correct' : 'incorrect');
      assert.equal(choiceStatus(correct, false), correct ? 'missed' : undefined);
      cases += 2;
    }
    assert.equal(assessPage(page, { selected: [] }).correct, false); cases++;
  }
  if (page.type === 'ordering') {
    const order = [...options].sort((a,b) => a['correct order'] - b['correct order']).map(o => o['option number']);
    assert.equal(assessPage(page, { order }).correct, true);
    assert.ok(Object.values(orderingStatuses(page, { order })).every(s => s === 'correct'));
    if (order.length > 1) { const wrong = [...order]; [wrong[0],wrong[1]]=[wrong[1],wrong[0]];
      assert.equal(assessPage(page, { order: wrong }).correct, false);
      assert.equal(orderingStatuses(page, { order: wrong })[wrong[0]], 'incorrect');
      assert.equal(orderingStatuses(page, { order: wrong })[wrong[1]], 'incorrect');
    } cases += 5;
  }
  if (page.type === 'matching') {
    const matches = Object.fromEntries(options.map(o => [o['option number'],o['correct match']]));
    assert.equal(assessPage(page, { matches }).correct, true);
    for (const option of options) {
      assert.equal(matchingStatus(page, { matches }, option['option number']), 'correct');
      assert.equal(matchingStatus(page, { matches: {} }, option['option number']), 'incorrect'); cases += 2;
    }
  }
}
const feature = units.find(u => u.number === 2) ?? units[0];
fixture = { user: { uid: 'fixture', fullName: 'Yapper', xp: 60 }, learning: { recentUnitId: feature.id, summaries: Object.fromEntries(units.map(u => [u.id, { progress: 7, completedPages: 5, totalPages: 67 }])) } };
fixture.learning.access = { units: Object.fromEntries(units.map(unit => [unit.id, { unlocked: unit.id === feature.id }])), lessons: {} };
const Home = load('app/(tabs)/home.tsx').default;
native.AppRegistry.registerComponent('ComicFixture', () => Home);
const { element, getStyleElement } = native.AppRegistry.getApplication('ComicFixture');
const html = ReactDOMServer.renderToStaticMarkup(element);
const css = ReactDOMServer.renderToStaticMarkup(getStyleElement());
assert.ok(html.includes(load('data/contentTypes.ts').featuredContent(load('data/bundledContent.ts').bundledContent.gk).title)); assert.ok(html.includes('7% completed'));
const { AnswerIndicator } = load('components/AnswerFeedback.tsx');
for (const status of ['correct','incorrect','missed']) {
  const markup = ReactDOMServer.renderToStaticMarkup(React.createElement(AnswerIndicator, { status }));
  assert.ok(markup.includes(status === 'correct' ? 'Correct' : status === 'incorrect' ? 'Incorrect' : 'select this')); cases++;
}
const custom = fs.readFileSync(path.join(root, 'app/global.css'), 'utf8') + ['OffYerTrolley-Regular.otf','BubbleSans.otf','Bangers-Regular.ttf','BalsamiqSans-Regular.ttf','BalsamiqSans-Bold.ttf'].map((file,index) => '@font-face{font-family:'+(['OffYerTrolley','BubbleSans','Bangers','BalsamiqSans','BalsamiqSansBold'][index])+';src:url(data:font/otf;base64,'+fs.readFileSync(path.join(root,'assets/fonts',file)).toString('base64')+')}').join('');
const output = path.join(root, '.expo', `comic-home-fixture-${process.env.UI_CHECK_NATIVE ? 'native-' : ''}${fixtureWidth}.html`);
fs.writeFileSync(output, `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${css}<style>${custom}html,body,#root{height:100%;}body{overflow:auto;width:${fixtureWidth}px;}#root{display:flex;width:${fixtureWidth}px;}</style></head><body><div id="root">${html}</div></body></html>`);
console.log(`Passed ${cases} answer-feedback cases across all lesson quizzes; rendered home and feedback labels.`);
console.log(`Fixture: ${output}`);

const LessonScreen = load('app/lesson.tsx').default;
let rendered = 0;
for (const type of ['mcq','multi-select','ordering','matching']) {
 let found;
 for (const unit of Object.values(unitData)) for (const lesson of unit.lessons ?? []) {
  const index = lesson.pages.findIndex(p => p.type === type);
  if (index >= 0 && !found) found = {unit,lesson,index,page:lesson.pages[index]};
 }
 assert.ok(found, type + ' fixture missing');
 const {unit,lesson,index,page} = found;
 const options = page.options;
 const correctAnswer = type === 'ordering' ? { order: [...options].sort((a,b)=>a['correct order']-b['correct order']).map(o=>o['option number']) } : type === 'matching' ? { matches: Object.fromEntries(options.map(o=>[o['option number'],o['correct match']])) } : { selected: options.filter(o=>o['correct or not']).map(o=>o['option number']) };
 const wrongAnswer = type === 'ordering' ? { order: [...correctAnswer.order.slice(1),correctAnswer.order[0]] } : {};
 for (const answer of [wrongAnswer,correctAnswer]) {
  const checked = assessPage(page,answer);
  lessonFixture = { params: {unitId:unit.id,lessonId:lesson.id}, states: [fixture.user,{completedPageIds:[],answers:{}},index,answer,checked,false,false,false,{pageId:page.id,index:0},lesson.id] };
  lessonStateIndex = 0;
  const markup = ReactDOMServer.renderToStaticMarkup(React.createElement(LessonScreen));
  assert.ok(markup.includes(checked.correct ? 'Correct — well done!' : 'review the corrections below'));
  if (!checked.correct) assert.ok(markup.includes('Answer guidance:'));
  if (!checked.correct && (type === 'mcq' || type === 'multi-select')) assert.ok(markup.includes('Correct answer — select this'));
  if (checked.correct && (type === 'mcq' || type === 'multi-select')) assert.ok(markup.includes('checkmark') || markup.includes('✓'));
  fs.writeFileSync(path.join(root,'.expo',`comic-lesson-${type}-${checked.correct}.html`), `<!doctype html><html><head><meta charset="utf-8">${ReactDOMServer.renderToStaticMarkup(getStyleElement())}<style>${custom}html,body,#root{height:100%;}body{margin:0;width:${fixtureWidth}px;}#root{display:flex;width:${fixtureWidth}px;}</style></head><body><div id="root">${markup}</div></body></html>`);
  rendered++;
 }
}
console.log('Rendered ' + rendered + ' real lesson screens covering correct and incorrect states for every quiz type.');

let markedWritingScreens = 0;
for (const unit of Object.values(unitData)) for (const lesson of unit.lessons) for (let index = 0; index < lesson.pages.length; index++) {
  const page = lesson.pages[index];
  if (!['writing', 'reflection'].includes(page.type)) continue;
  for (const outcome of ['unmarked', 'failed', 'passed']) {
    const checked = outcome === 'unmarked' ? null : { correct: outcome === 'passed', feedback: 'Explain the link more clearly.',
      criteria: page.rubric.map((criterion, i) => ({ criterion, met: outcome === 'passed' || i > 0, feedback: 'Explain your reasoning.' })) };
    lessonFixture = { params: { unitId: unit.id, lessonId: lesson.id }, states: [fixture.user,
      { completedPageIds: [], answers: {} }, index, { text: 'A draft answer.' }, checked, outcome === 'failed', false, false, { pageId: page.id, index: 0 }, lesson.id] };
    lessonStateIndex = 0;
    const markup = ReactDOMServer.renderToStaticMarkup(React.createElement(LessonScreen));
    assert.ok(markup.includes('AI-marked practice'));
    assert.ok(!markup.includes('self-assessment task'));
    assert.ok(!markup.includes('role="checkbox"'), 'Students cannot self-certify criteria');
    assert.equal(/>Next<|>Finish lesson</.test(markup), outcome === 'passed', 'Only a passing assessment may expose Next');
    if (outcome === 'failed') assert.ok(markup.includes('Needs work:'));
    if (outcome === 'passed') assert.ok(markup.includes('Passed'));
    markedWritingScreens++;
  }
}
console.log(`Verified ${markedWritingScreens} unmarked, failed and passed screens across all 32 AI-marked tasks; Next stays locked until passing.`);

lessonFixture = { params: {unitId:feature.id} };
const UnitScreen = load('app/unit.tsx').default;
const unitMarkup = ReactDOMServer.renderToStaticMarkup(React.createElement(UnitScreen));
fs.writeFileSync(path.join(root,'.expo',`comic-unit-fixture-${fixtureWidth}.html`), `<!doctype html><html><head><meta charset="utf-8">${ReactDOMServer.renderToStaticMarkup(getStyleElement())}<style>${custom}html,body,#root{height:100%;}body{margin:0;width:${fixtureWidth}px;}#root{display:flex;width:${fixtureWidth}px;}</style></head><body><div id="root">${unitMarkup}</div></body></html>`);
console.log('Rendered unit lesson list for visual checking.');

const { LessonReading } = load('components/LessonReading.tsx');
const { readingPoints } = load('data/readingSentences.ts');
const readingSample = Object.values(unitData)[0].lessons[0].pages.find(page => page.header1 === 'Explanation').content1;
const readingMarkup = ReactDOMServer.renderToStaticMarkup(React.createElement(LessonReading, { text: readingSample }));
assert.equal((readingMarkup.match(/data-testid="lesson-reading-point"/g) ?? []).length, readingPoints(readingSample).length);
assert.ok(readingMarkup.includes('data-testid="lesson-keyword"'));
assert.ok(readingPoints(readingSample).length > 5, 'Long explanation should be broken into short points');
fs.writeFileSync(path.join(root, '.expo', `comic-reading-fixture-${fixtureWidth}.html`), `<!doctype html><html><head><meta charset="utf-8">${ReactDOMServer.renderToStaticMarkup(getStyleElement())}<style>${custom}body{margin:0;padding:24px;box-sizing:border-box;width:${fixtureWidth}px;background:#f2f0da;}</style></head><body>${readingMarkup}</body></html>`);
console.log('Rendered a full lesson explanation as individually spaced, underlined reading points.');

const { RememberLogin } = load('components/RememberLogin.tsx');
let rememberedChoice;
const rememberControl = RememberLogin({ checked: true, onChange: value => { rememberedChoice = value; } });
assert.equal(rememberControl.props.accessibilityRole, 'checkbox');
assert.equal(rememberControl.props.accessibilityState.checked, true);
rememberControl.props.onPress();
assert.equal(rememberedChoice, false);
assert.equal(RememberLogin({ checked: false, onChange() {}, disabled: true }).props.disabled, true);
for (const screen of ['login', 'signup']) {
  const AuthScreen = load(`app/${screen}.tsx`).default;
  const authMarkup = ReactDOMServer.renderToStaticMarkup(React.createElement(AuthScreen));
  assert.ok(authMarkup.includes('Keep me signed in'));
  assert.ok(authMarkup.includes('aria-checked="true"'));
}
const ParentsScreen = load('app/parents.tsx').default;
const parentMarkup = ReactDOMServer.renderToStaticMarkup(React.createElement(ParentsScreen));
assert.ok(parentMarkup.includes('A note to parents'));
assert.ok(parentMarkup.includes('Lorem ipsum dolor sit amet'));
assert.ok(parentMarkup.includes('Go back'));
fs.writeFileSync(path.join(root, '.expo', `comic-parents-fixture-${fixtureWidth}.html`), `<!doctype html><html><head><meta charset="utf-8">${ReactDOMServer.renderToStaticMarkup(getStyleElement())}<style>${custom}html,body,#root{height:100%;}body{margin:0;width:${fixtureWidth}px;}#root{display:flex;width:${fixtureWidth}px;}</style></head><body><div id="root">${parentMarkup}</div></body></html>`);
console.log('Verified remember-login control on both auth screens and rendered the parent note without sign-in.');

const contentModule = load('services/content.ts');
const originalCatalog = load('data/bundledContent.ts').bundledContent;
const remoteCatalog = JSON.parse(JSON.stringify(originalCatalog));
remoteCatalog.gk['historical-dictatorships'].title = 'Updated topic from the API';
remoteCatalog.gk['historical-dictatorships'].quiz.questions = remoteCatalog.gk['historical-dictatorships'].quiz.questions.slice(0,2);
remoteCatalog.gk['historical-dictatorships'].quiz.questions[0].question = 'A new question supplied through the API?';
remoteCatalog.motions['ths-amnesty-for-dictators'].title = 'Updated practice motion from the API';
remoteCatalog.motions['ths-amnesty-for-dictators'].infoSlide = 'Updated contextual material supplied by the API.';
contentModule.useContent = () => remoteCatalog;
const remoteHome = ReactDOMServer.renderToStaticMarkup(React.createElement(Home));
assert.ok(remoteHome.includes('Updated topic from the API'));
assert.ok(remoteHome.includes('Updated practice motion from the API'));
const GK = load('app/gk.tsx').default;
const gkMarkup = ReactDOMServer.renderToStaticMarkup(React.createElement(GK));
assert.ok(gkMarkup.includes('Updated topic from the API'));
assert.ok(gkMarkup.includes('Read GK topics for extra rewards!'));
assert.ok(gkMarkup.includes('data-comic-outline="strong"'));
const GKQuiz = load('app/gk-quiz.tsx').default;
const quizMarkup = ReactDOMServer.renderToStaticMarkup(React.createElement(GKQuiz));
assert.ok(quizMarkup.includes('A new question supplied through the API?'));
assert.ok(!quizMarkup.includes(originalCatalog.gk['historical-dictatorships'].quiz.questions[2].question));
const Motion = load('app/motion.tsx').default;
const motionMarkup = ReactDOMServer.renderToStaticMarkup(React.createElement(Motion));
assert.ok(motionMarkup.includes('Updated practice motion from the API'));
assert.ok(motionMarkup.includes('Updated contextual material supplied by the API.'));
console.log('Rendered API-driven home, GK article, variable-length GK quiz and practice motion; shared outlined footer verified.');
