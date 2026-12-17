const test = require('node:test');
const assert = require('node:assert/strict');
const { getCategoryCandidates } = require('../utils/categoryAliases');

test('category links resolve common storefront labels to seeded category slugs', () => {
  assert.deepEqual(getCategoryCandidates('fashion'), ['fashion', 'clothing']);
  assert.deepEqual(getCategoryCandidates('home'), ['home', 'home-&-living', 'home-living', 'home-and-garden']);
  assert.deepEqual(getCategoryCandidates('beauty'), ['beauty']);
});

test('category matching keeps the requested value and supports display labels', () => {
  assert.deepEqual(getCategoryCandidates('home-&-garden'), [
    'home-&-garden',
    'home-&-living',
    'home-living',
    'home'
  ]);
  assert.deepEqual(getCategoryCandidates('custom-category'), ['custom-category']);
});
