const CATEGORY_ALIASES = {
  fashion: ['clothing'],
  clothing: ['fashion'],
  home: ['home-&-living', 'home-living', 'home-and-garden'],
  'home-&-garden': ['home-&-living', 'home-living', 'home'],
  'home-and-garden': ['home-&-living', 'home-living', 'home'],
  'beauty-&-health': ['beauty']
};

const getCategoryCandidates = (category) => [
  ...new Set([category, ...(CATEGORY_ALIASES[category.toLowerCase()] || [])])
];

module.exports = { getCategoryCandidates };
