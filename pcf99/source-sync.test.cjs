const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'Workshop_099.html'), 'utf8');
const modules = [
  'material.js',
  'assets.js',
  'draw.js',
  'parser.js',
  'sheet.js',
  'zip98.js',
  'ui97.js',
];

for (const name of modules) {
  const source = fs.readFileSync(path.join(__dirname, name), 'utf8').trim();
  assert(source.length > 0, name + ' must not be empty');
  assert(html.includes(source), name + ' is missing or differs in Workshop_099.html');
  assert.equal(
    html.split(source).length - 1,
    1,
    name + ' must appear exactly once in Workshop_099.html',
  );
}

console.log('PASS PCF99 source modules match the Workshop_099.html release bundle');
