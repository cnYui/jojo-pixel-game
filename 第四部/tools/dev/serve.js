// 第四部开发用的静态服务器：录屏要 http://（file:// 下画布会算跨域），测试器也从这里开游戏。
//   用法：const { serve } = require('./serve'); const srv = await serve(); srv.url → http://127.0.0.1:端口/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..', '游戏');
const REPO = path.resolve(ROOT, '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.json': 'application/json' };

function serve(root = ROOT, port = 0) {
  const htmlPath = path.join(root, 'index.html');
  const shared = new Map();
  if (fs.existsSync(htmlPath)) {
    const html = fs.readFileSync(htmlPath, 'utf8');
    for (const m of html.matchAll(/<script\b[^>]*\bsrc="\.\.\/\.\.\/((?:data|engine|src|story)\/[\w/-]+\.js)"/g)) {
      const target = path.resolve(REPO, m[1]);
      if (target.startsWith(REPO + path.sep)) shared.set(m[1], target);
    }
  }
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      let fp = shared.get(rel) || path.resolve(root, rel);
      if (!shared.has(rel) && !fp.startsWith(root)) { res.writeHead(403); res.end(); return; }
      fs.readFile(fp, (err, buf) => {
        if (err) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(buf);
      });
    });
    srv.listen(port, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}
module.exports = { serve, ROOT };
