const assert = require('node:assert/strict');
// Exercise the installed Expo stack router without loading React Native in Node.
const { StackRouter, StackActions } = require('../node_modules/expo-router/build/react-navigation/routers/StackRouter');
const router = StackRouter({});
const options = {
  routeNames: ['(tabs)', 'unit-dashboard', 'unit', 'lesson', 'login', 'signup'],
  routeParamList: {},
  routeGetIdList: { unit: ({ params }) => params?.unitId },
};
function stack(names) {
  return { stale: false, type: 'stack', key: 'root', index: names.length - 1, routeNames: options.routeNames,
    routes: names.map((entry, i) => ({ key: `screen-${i}`, name: typeof entry === 'string' ? entry : entry.name, params: typeof entry === 'string' ? undefined : entry.params })) };
}
function dispatch(state, action) {
  const result = router.getStateForAction(state, action, options);
  assert.ok(result.state, 'navigation action must be handled');
  return result;
}
const unit = { name: 'unit', params: { unitId: 'unit-2' } };
const lesson = { name: 'lesson', params: { unitId: 'unit-2', lessonId: 'lesson-2.1' } };
const journey = stack(['(tabs)', 'unit-dashboard', unit, lesson]);

// Returning from a lesson reuses its unit, with no duplicate screens.
const toUnit = dispatch(journey, StackActions.popTo('unit', unit.params));
assert.equal(toUnit.state.index, 2);
assert.equal(toUnit.state.routes.length, 3);
assert.equal(toUnit.state.routes[2].key, journey.routes[2].key);
assert.deepEqual(toUnit.state.routes[2].params, unit.params);
assert.equal(toUnit.browserHistory.type, 'pop');

const toUnits = dispatch(toUnit.state, { type: 'GO_BACK' });
assert.deepEqual(toUnits.state.routes.map(r => r.name), ['(tabs)', 'unit-dashboard']);
assert.equal(toUnits.browserHistory.type, 'pop');

const home = dispatch(journey, StackActions.popTo('(tabs)'));
assert.equal(home.state.routes.length, 1);
assert.equal(home.state.routes[0].key, journey.routes[0].key);
assert.equal(home.browserHistory.type, 'pop');
assert.equal(home.browserHistory.count, 3);

// Home's direct Enter Unit shortcut has no dashboard in history.
const shortcut = dispatch(stack(['(tabs)', unit]), { type: 'GO_BACK' });
assert.deepEqual(shortcut.state.routes.map(r => r.name), ['(tabs)']);
assert.equal(shortcut.browserHistory.type, 'pop');

// Visiting or completing a lesson must not change the unit's original return page.
const homeLesson = dispatch(stack(['(tabs)', unit, lesson]), StackActions.popTo('unit', unit.params));
const afterLesson = dispatch(homeLesson.state, { type: 'GO_BACK' });
assert.deepEqual(afterLesson.state.routes.map(r => r.name), ['(tabs)']);

// Deep links still have a valid destination when there is no previous screen.
const deepLink = dispatch(stack([lesson]), StackActions.popTo('unit', unit.params));
assert.equal(deepLink.state.routes.length, 1);
assert.equal(deepLink.state.routes[0].name, 'unit');
assert.deepEqual(deepLink.state.routes[0].params, unit.params);

// A different unit in the stack must not be mistaken for the requested unit.
const twoUnits = stack(['(tabs)', { name: 'unit', params: { unitId: 'unit-1' } }, unit, lesson]);
const matchingUnit = dispatch(twoUnits, StackActions.popTo('unit', unit.params));
assert.equal(matchingUnit.state.routes.at(-1).key, twoUnits.routes[2].key);

// Forward navigation and successful authentication retain their existing semantics.
const forward = dispatch(home.state, StackActions.push('unit', unit.params));
assert.equal(forward.browserHistory.type, 'push');
assert.equal(forward.state.routes.length, 2);
const login = dispatch(stack(['login', 'signup']), StackActions.popTo('login'));
assert.equal(login.browserHistory.type, 'pop');
const authenticated = dispatch(stack(['login']), StackActions.replace('(tabs)'));
assert.deepEqual(authenticated.state.routes.map(r => r.name), ['(tabs)']);
console.log('Navigation checks passed: back history, Home shortcuts, deep links, unit parameters, forward navigation and authentication.');
