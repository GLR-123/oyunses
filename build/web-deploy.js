// Web / telefon sürümünü yayınlar: dist-web/ içeriğini depodaki gh-pages dalına gönderir.
// GitHub Pages bu dalı https://glr-123.github.io/oyunses/ adresinde yayınlar (birkaç dakika sürebilir).
// Kullanım: node build/web-deploy.js
const { execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const root = path.join(__dirname, '..');
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });
const out = (cmd, cwd) => execSync(cmd, { cwd }).toString().trim();

run('node build/web.js', root);
const remote = out('git remote get-url origin', root);
const version = require(path.join(root, 'package.json')).version;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oyunses-web-'));
fs.cpSync(path.join(root, 'dist-web'), tmp, { recursive: true });
run('git init -q -b gh-pages', tmp);
run('git add -A', tmp);
const name = out('git config user.name', root) || 'OyunSes';
const email = out('git config user.email', root) || 'oyunses@users.noreply.github.com';
run(`git -c user.name="${name}" -c user.email="${email}" commit -q -m "Web sürümü ${version}"`, tmp);
run(`git push -q -f "${remote}" gh-pages`, tmp);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`Web sürümü ${version} gh-pages dalına gönderildi → https://glr-123.github.io/oyunses/`);
