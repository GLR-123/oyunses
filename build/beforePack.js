// GitHub'da yayın yapılırken sürüm kaydını önceden bir kez oluşturur.
// (electron-builder dosyaları aynı anda yüklerken kaydı iki kez açmaya çalışıp hata verebiliyor.)
const https = require('https');

function api(method, path, token, body) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      host: 'api.github.com', path, method,
      headers: { 'User-Agent': 'oyunses-build', Authorization: `token ${token}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
    }, (res) => { let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve({ status: res.statusCode, body: d ? JSON.parse(d) : null })); });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

exports.default = async function (ctx) {
  const token = process.env.GH_TOKEN;
  if (!token || !process.env.GITHUB_ACTIONS) return;
  const pub = ctx.packager.config.publish[0];
  const tag = 'v' + ctx.packager.appInfo.version;
  const base = `/repos/${pub.owner}/${pub.repo}/releases`;
  const list = await api('GET', base, token);
  if (Array.isArray(list.body) && list.body.some((r) => r.tag_name === tag)) return;
  const r = await api('POST', base, token, { tag_name: tag, name: tag, target_commitish: process.env.GITHUB_SHA, draft: false });
  console.log('  • sürüm kaydı oluşturuldu', tag, r.status);
};
