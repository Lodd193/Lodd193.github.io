import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['vendor/', 'node_modules/', '.venv/'] },
  js.configs.recommended,
  {
    // What runs on the pages
    files: ['*.js', 'explainers/*.js', 'calculator/*.js'],
    ignores: ['eslint.config.js', '**/*.test.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    // Pages load these with a plain script tag, so they can't import or export
    files: ['castles.js', 'forecast.js', 'post.js', 'script.js', 'share.js', 'visits.js', 'explainers/explainers.js'],
    languageOptions: { sourceType: 'script' },
  },
  {
    // What runs in Node
    files: ['scripts/*.js', '**/*.test.js', 'eslint.config.js'],
    languageOptions: { globals: globals.node },
  },
];
