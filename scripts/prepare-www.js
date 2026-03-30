/**
 * Copies static assets into www/ for Capacitor (never sync node_modules).
 * If `.env` exists, regenerates supabase-config.js first so FDC + Supabase keys land in www/.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const www = path.join(root, 'www');

const envPath = path.join(root, '.env');
if (fs.existsSync(envPath)) {
  try {
    execFileSync(process.execPath, [path.join(__dirname, 'generate-supabase-config.js')], {
      cwd: root,
      stdio: 'inherit',
    });
  } catch (e) {
    console.warn('[prepare-www] generate-supabase-config failed:', e.message);
  }
}

const indexHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>MediDiet</title>
  <script>
    (function () {
      var target = 'medidiet_app.html';
      var q = window.location.search || '';
      var h = window.location.hash || '';
      window.location.replace(target + q + h);
    })();
  </script>
</head>
<body></body>
</html>
`;

function copyFile(name) {
  const from = path.join(root, name);
  const to = path.join(www, name);
  if (!fs.existsSync(from)) {
    console.error('Missing:', from);
    process.exit(1);
  }
  fs.copyFileSync(from, to);
  console.log('Copied', name);
}

fs.mkdirSync(www, { recursive: true });

copyFile('medidiet_app.html');
copyFile('medidiet-clinical-data.js');
copyFile('medidiet-food-catalog.js');
copyFile('medidiet-intake-api.js');

const cfgReal = path.join(root, 'supabase-config.js');
const cfgExample = path.join(root, 'supabase-config.example.js');
if (fs.existsSync(cfgReal)) {
  fs.copyFileSync(cfgReal, path.join(www, 'supabase-config.js'));
  console.log('Copied supabase-config.js');
} else if (fs.existsSync(cfgExample)) {
  fs.copyFileSync(cfgExample, path.join(www, 'supabase-config.js'));
  console.warn('Using supabase-config.example.js — run npm run build:config for real keys.');
} else {
  console.error('No supabase-config.js or supabase-config.example.js');
  process.exit(1);
}

fs.writeFileSync(path.join(www, 'index.html'), indexHtml, 'utf8');
console.log('Wrote www/index.html');
