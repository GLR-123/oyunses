// Paketten oyunda/sesli sohbette kullanılmayan büyük dosyaları çıkarır (boyutu küçültmek için).
const fs = require('fs');
const path = require('path');
const DROP = ['dxcompiler.dll', 'dxil.dll', 'vk_swiftshader.dll', 'vk_swiftshader_icd.json', 'LICENSES.chromium.html'];
exports.default = async function (ctx) {
  for (const f of DROP) {
    const p = path.join(ctx.appOutDir, f);
    if (fs.existsSync(p)) fs.rmSync(p);
  }
};
