/**
 * Splits DIETS + GROCERY_DATA out of medidiet_app.html into medidiet-clinical-data.js
 * (smaller HTML + separate parse → fewer WebView renderer OOMs).
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const htmlPath = path.join(root, 'medidiet_app.html');
const outPath = path.join(root, 'medidiet-clinical-data.js');

let s = fs.readFileSync(htmlPath, 'utf8');
const dietsIdx = s.indexOf('const DIETS = [');
if (dietsIdx === -1) {
  console.error('const DIETS not found — already extracted?');
  process.exit(1);
}
const dataScriptStart = s.lastIndexOf('<script>', dietsIdx);
const innerStart = dataScriptStart + '<script>'.length;
let i = innerStart;
while (i < s.length && (s[i] === '\r' || s[i] === '\n' || s[i] === ' ' || s[i] === '\t')) i++;

const kcalComment = '/** Rough kcal per illustrative grocery';
const innerEnd = s.indexOf(kcalComment, i);
if (innerEnd === -1) {
  console.error('GROCERY kcal marker not found');
  process.exit(1);
}

const extracted = s.slice(i, innerEnd).replace(/\s+$/, '');
const out = [
  '// Clinical tables + grocery list (loaded before main app script).',
  '// Split from medidiet_app.html to reduce inline HTML size / WebView OOM risk.',
  '',
  extracted,
  '',
].join('\n');
fs.writeFileSync(outPath, out, 'utf8');
console.log('Wrote', outPath, '(' + Math.round(out.length / 1024) + ' KB)');

const before = s.slice(0, dataScriptStart);
const after = s.slice(innerEnd);
const bridge =
  '<script src="medidiet-clinical-data.js"></script>\n<script>\n';
const newHtml = before + bridge + after;
fs.writeFileSync(htmlPath, newHtml, 'utf8');
console.log('Updated medidiet_app.html');
