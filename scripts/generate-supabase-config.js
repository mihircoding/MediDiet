const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const root = process.cwd();
const envPath = path.join(root, '.env');
const outPath = path.join(root, 'supabase-config.js');

let parsed = {};
if (fs.existsSync(envPath)) {
  const raw = fs.readFileSync(envPath, 'utf8');
  parsed = dotenv.parse(raw);
}

const url = (parsed.SUPABASE_URL || '').trim();
const anon = (parsed.SUPABASE_ANON_KEY || '').trim();

const js = [
  '// Auto-generated from .env by scripts/generate-supabase-config.js',
  "window.MEDDIET_SUPABASE_URL = " + JSON.stringify(url) + ';',
  "window.MEDDIET_SUPABASE_ANON_KEY = " + JSON.stringify(anon) + ';',
  ''
].join('\n');

fs.writeFileSync(outPath, js, 'utf8');
console.log('Wrote supabase-config.js (URL set:', url ? 'yes' : 'no', ', key set:', anon ? 'yes' : 'no', ')');