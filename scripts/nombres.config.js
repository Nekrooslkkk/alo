// ALÓ! · la configuración de scripts/nombres.sh: nombres que no existen, constantes que se cambian y claves repetidas.
const fs = require('fs'), path = require('path'), g = require(process.env.ALO_ESLINT + '/node_modules/globals'), R = path.join(__dirname, '..', 'js');
/* lo que cada archivo le ofrece a los demás: const/let/function/class de primer nivel, y raiz.X = … o window.x = … */
const mios = {}, mirar = d => fs.readdirSync(d, { withFileTypes: true }).forEach(f => {
  const p = path.join(d, f.name); if (f.isDirectory()) return mirar(p); if (!/\.js$/.test(f.name)) return; const t = fs.readFileSync(p, 'utf8');
  for (const m of t.matchAll(/^(?:async function|function|class)\s+([A-Za-z_$][\w$]*)/gm)) mios[m[1]] = 'readonly';
  for (const m of t.matchAll(/^(?:const|let|var)\s+(.*)$/gm)) for (const x of ('=0,' + m[1]).matchAll(/,\s*([A-Za-z_$][\w$]*)\s*=(?!=)/g)) mios[x[1]] = 'readonly';
  for (const m of t.matchAll(/\b(?:raiz|window|self|globalThis)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) mios[m[1]] = 'readonly';
});
mirar(R);
module.exports = [{ ignores: ['**/lib/**', '**/tono.js'] }, { files: ['**/*.js'],  linterOptions: { reportUnusedDisableDirectives: 'off' },
  languageOptions: { ecmaVersion: 2024, sourceType: 'script', globals: { ...g.browser, ...g.worker, ...mios, maplibregl: 'readonly', pmtiles: 'readonly', basemaps: 'readonly', scheduler: 'readonly', module: 'readonly', ALO_CONFIG: 'readonly', aloAnotar: 'readonly' } },
  rules: { 'no-undef': 'error', 'no-const-assign': 'error', 'no-dupe-keys': 'error', 'no-unreachable': 'error', 'no-dupe-else-if': 'error', 'no-func-assign': 'error' } }];
