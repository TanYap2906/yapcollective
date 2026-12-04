const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict'), ts = require('typescript');
const e = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('data/progression.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: e });
const access = e.learningAccess, catalog = require('../data/data.json');
const units = Object.values(catalog).sort((a,b) => a['unit code'] - b['unit code']), lessons = units.flatMap(unit => unit.lessons), records = {};
assert.equal(Object.values(access(catalog, records).lessons).filter(rule => rule.unlocked).length, 1);
assert.equal(access(Object.fromEntries(Object.entries(catalog).reverse()), {}).lessons[lessons[0].id].unlocked, true);
for (let i = 0; i < lessons.length; i++) {
 const lesson = lessons[i]; assert.equal(access(catalog, records).lessons[lesson.id].unlocked, true);
 if (lessons[i+1]) assert.equal(access(catalog, records).lessons[lessons[i+1].id].unlocked, false);
 records[lesson.id] = { completedPageIds: lesson.pages.map(page => page.id) };
 assert.equal(access(catalog, records).lessons[lesson.id].unlocked, true);
}
for (const unit of units.filter(unit => unit.status === 'coming-soon')) assert.equal(access(catalog,records).units[unit.id].unlocked,false);
assert.equal(access(catalog,{ [lessons[1].id]: records[lessons[1].id] }).lessons[lessons[1].id].unlocked,false);
console.log('Progression checks passed: sequential unlocks across all ' + lessons.length + ' lessons, numeric unit order, review access, coming-soon locks and incomplete prerequisites. Server persistence and migration are covered by check-accounts.cjs.');
