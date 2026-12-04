const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require('typescript');
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('data/lessonKeywords.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports: exportsObject });
const split = exportsObject.lessonKeywordSegments;
const highlighted = text => split(text).filter(part => part.emphasized).map(part => part.text);
assert.deepEqual(Array.from(highlighted('policy debate, policy, policies')), ['policy debate']);
assert.deepEqual(Array.from(highlighted('showcase motionless counterpolicy.')), ['counterpolicy']);
assert.deepEqual(Array.from(highlighted('Not true; Even if; So what?')), ['Not true', 'Even if', 'So what']);
assert.deepEqual(Array.from(highlighted('1st Prop → 1st Opp → Prop Reply.')), ['1st Prop', '1st Opp', 'Prop Reply']);
assert.equal(highlighted('motion policy rebuttal impact magnitude scope severity probability').length, 5);
let strings = 0, lessons = 0, highlightedBlocks = 0;
function check(value) {
  if (typeof value === 'string') {
    strings++;
    const parts = split(value);
    assert.equal(parts.map(part => part.text).join(''), value, 'Lesson wording or whitespace changed');
    assert.ok(parts.filter(part => part.emphasized).length <= 5);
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
