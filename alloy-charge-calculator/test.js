// Quick check of the engine:  node test.js
const E = require('./engine.js'), assert = require('assert');
const pick = names => E.DATA.masters.Al.filter(m => names.includes(m.name));

// Hand check from the help text: 2000 g A356 with 7 % Si from Al-50Si (pure base) -> 280 g
let r = E.handleCalculate({ base: 'Al', purity: 100, targets: { Si: 7 }, masters: pick(['Al-50Si  (50Al-50Si)']),
  melt_mode: 'custom', casting_weight: 2000, allowance: 0 });
assert.ok(r.ok, r.errors);
assert.ok(Math.abs(r.charge[1].grams - 280) < 1e-6);

// Full A356 with impurities: every target element is hit
r = E.handleCalculate({ base: 'Al', purity: 99.7, impurities: { Fe: 0.2, Si: 0.1 }, targets: { Si: 7, Mg: 0.35, Sr: 0.03, Ti: 0.2 },
  masters: pick(['Al-50Si  (50Al-50Si)', 'Al-25Mg  (75Al-25Mg)', 'Al-10Sr  (90Al-10Sr modifier)', 'Al-10Ti']), melt_mode: 'std' });
assert.ok(r.ok, r.errors);
for (const e in r.targets) assert.ok(Math.abs(r.final[e] - r.targets[e]) < 1e-9, e);
assert.ok(Math.abs(r.total_charge - 1000) < 1e-9);

// Suggestion and error paths
assert.deepStrictEqual(E.handleSuggest({ base: 'Cu', targets: { Zn: 35.5, Pb: 3 } }).picks.map(p => p.name), ['Pure Zn (99.99%)', 'Pure Pb (99.9%)']);
assert.strictEqual(E.handleCalculate({ base: 'Xx' }).ok, false);
assert.strictEqual(E.handleCalculate({ base: 'Al', masters: [] }).ok, false);
console.log('All engine checks passed.');
