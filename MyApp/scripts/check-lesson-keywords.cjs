const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const exportsObject = {};
const sentences = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('data/readingSentences.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: sentences });
vm.runInNewContext(ts.transpileModule(fs.readFileSync('data/lessonKeywords.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: exportsObject, require: () => sentences });
const split = exportsObject.lessonKeywordSegments;
const highlighted = text => split(text).filter(part => part.emphasized).map(part => part.text);
assert.deepEqual(Array.from(highlighted('policy debate, policy, policies')), ['policy debate']);
assert.deepEqual(Array.from(highlighted('showcase motionless counterpolicy.')), ['counterpolicy']);
assert.deepEqual(Array.from(highlighted('Not true; Even if; So what?')), ['Not true', 'Even if', 'So what']);
assert.deepEqual(Array.from(highlighted('1st Prop → 1st Opp → Prop Reply.')), ['1st Prop', '1st Opp', 'Prop Reply']);
assert.equal(highlighted('motion policy rebuttal impact magnitude scope severity probability').length, 5);
assert.deepEqual(Array.from(highlighted('Proposition supports the motion. Opposition opposes the motion.')),
  ['Proposition', 'supports', 'motion', 'Opposition', 'opposes', 'motion']);
for (const [input, count] of [
  ['Explain the claim. Compare the impacts. Justify your choice.', 3],
  ['For example, e.g. uniforms can help. Explain why.', 2],
  ['Lesson 2.1 introduces claims. Lesson 2.2 covers reasoning.', 2],
  ['1. Explain your reason. Compare the impact.', 2],
  ['Motion: "This House would ban homework." Explain the harms.', 2],
]) {
  assert.equal(sentences.readingSentences(input).length, count, input);
  assert.equal(sentences.readingSentences(input).join(''), input);
}
let strings = 0, lessons = 0, highlightedBlocks = 0;
function check(value) {
  if (typeof value === 'string') {
    strings++;
    const parts = split(value);
    assert.equal(parts.map(part => part.text).join(''), value, 'Lesson wording or whitespace changed');
    assert.equal(sentences.readingSentences(value).join(''), value);
    assert.equal(Array.from(sentences.readingPoints(value)).join(' ').replace(/\s+/g, ' ').trim(), value.replace(/\s+/g, ' ').trim());
    for (const sentence of sentences.readingSentences(value)) assert.ok(split(sentence).filter(part => part.emphasized).length <= 5);
    if (parts.some(part => part.emphasized)) highlightedBlocks++;
  } else if (Array.isArray(value)) value.forEach(check);
  else if (value && typeof value === 'object') Object.values(value).forEach(check);
}
for (const unit of Object.values(require('../data/data.json'))) for (const lesson of unit.lessons) {
  const before = highlightedBlocks;
  check(lesson); lessons++;
  assert.ok(highlightedBlocks > before, `No keywords covered in ${lesson.id}`);
}
console.log(`Keyword checks passed: ${lessons} lessons, ${strings} unchanged strings, ${highlightedBlocks} emphasized text fields; phrase matching, word boundaries and repeated-term limits verified.`);
