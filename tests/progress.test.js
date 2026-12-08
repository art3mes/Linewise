// Run with: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const { computeProgress, displayPercent } = require('../scripts/progress.js');

const twoFiles = [
    { path: 'small.js', additions: 20, deletions: 0 },
    { path: 'big.js', additions: 980, deletions: 0 }
];

test('the README example: 20-line file viewed out of 1000 lines is 2%, not 50%', () => {
    const p = computeProgress(twoFiles, new Set(['small.js']), 'changes');
    assert.equal(p.percent, 2);
    assert.equal(p.done, 20);
    assert.equal(p.total, 1000);
    assert.equal(p.filesViewed, 1);
    assert.equal(p.complete, false);
});

test('everything viewed is 100% and complete', () => {
    const p = computeProgress(twoFiles, new Set(['small.js', 'big.js']), 'changes');
    assert.equal(p.percent, 100);
    assert.equal(p.complete, true);
});

test('changes mode counts additions + deletions; additions mode ignores deletions', () => {
    const files = [
        { path: 'a', additions: 10, deletions: 90 },
        { path: 'b', additions: 90, deletions: 10 }
    ];
    const viewed = new Set(['a']);
    assert.equal(computeProgress(files, viewed, 'changes').percent, 50);
    assert.equal(computeProgress(files, viewed, 'additions').percent, 10);
    const p = computeProgress(files, viewed, 'additions');
    assert.deepEqual(p.changed, { done: 100, total: 200 });
    assert.deepEqual(p.added, { done: 10, total: 100 });
});

test('a PR with no line changes falls back to counting files', () => {
    const files = [
        { path: 'renamed.js', additions: 0, deletions: 0 },
        { path: 'logo.png', additions: 0, deletions: 0 }
    ];
    const p = computeProgress(files, new Set(['logo.png']), 'changes');
    assert.equal(p.byFiles, true);
    assert.equal(p.percent, 50);
});

test('additions mode with a deletion-only PR falls back to files', () => {
    const files = [{ path: 'gone.js', additions: 0, deletions: 50 }];
    const p = computeProgress(files, new Set(), 'additions');
    assert.equal(p.byFiles, true);
    assert.equal(p.percent, 0);
});

test('empty PR is 0% and not complete', () => {
    const p = computeProgress([], new Set(), 'changes');
    assert.equal(p.percent, 0);
    assert.equal(p.complete, false);
});

test('viewed paths not in the file list are ignored', () => {
    const p = computeProgress(twoFiles, new Set(['other.js']), 'changes');
    assert.equal(p.percent, 0);
    assert.equal(p.filesViewed, 0);
});

test('displayPercent never rounds to 0 or 100 when partially done', () => {
    assert.equal(displayPercent(0), 0);
    assert.equal(displayPercent(0.001), 1);
    assert.equal(displayPercent(0.996), 99);
    assert.equal(displayPercent(1), 100);
    assert.equal(displayPercent(0.5), 50);
});
