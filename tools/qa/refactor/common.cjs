// 统一只读快照与静态服务，避免基线依赖个人路径或浏览器旧存档。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../../..');
const parts = { p3: root, p4: path.join(root, '第四部/游戏'), p5: path.join(root, '第五部/游戏') };
const contractFiles = ['registry-validators.js', 'registry.js', 'legacy-g-adapter.js'];
function playwright() {
  // Python 的 Playwright 自带同一份 Node 驱动，可只读复用而不安装新依赖。
  try { return require('playwright'); } catch (error) {
    return require(pythonDriver());
  }
}
function pythonDriver() {
  return execFileSync(process.env.PYTHON || 'python', ['-B', '-c',
    "import playwright; from pathlib import Path; print(Path(playwright.__file__).parent / 'driver/package')"],
  { windowsHide: true }).toString().trim();
}
function nodePath() {
  try { require('playwright'); return process.env.NODE_PATH; } catch (error) {
    const directory = inside(path.join(root, 'tools/dev/refactor/_out/node_modules'));
    const target = path.join(directory, 'playwright'), driver = pythonDriver();
    fs.mkdirSync(directory, { recursive: true });
    if (!fs.existsSync(target)) fs.symlinkSync(driver, target, process.platform === 'win32' ? 'junction' : 'dir');
    if (fs.realpathSync(target) !== fs.realpathSync(driver)) throw new Error('本地驱动链接指向不同版本：' + target);
    return [directory, process.env.NODE_PATH].filter(Boolean).join(path.delimiter);
  }
}
function inside(file) {
  const resolved = path.resolve(file);
  if (!resolved.startsWith(root + path.sep)) throw new Error('输出必须位于当前 worktree：' + resolved);
  return resolved;
}
function write(file, value) {
  inside(file); fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}
function sha(value) { return crypto.createHash('sha256').update(value).digest('hex'); }
function compact(value) {
  if (!value || typeof value !== 'object') return value;
  if (Object.hasOwn(value, '$function')) return { $functionSha256: sha(value.$function) };
  if (Array.isArray(value)) return value.map(compact);
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, compact(value[key])]));
}
function snapshotInPage(tables) {
  const active = new Map();
  function visit(value, at) {
    if (typeof value === 'function') return { $function: Function.prototype.toString.call(value) };
    if (value === undefined) return { $undefined: true };
    if (typeof value === 'number' && !Number.isFinite(value)) return { $number: String(value) };
    if (!value || typeof value !== 'object') return value;
    if (active.has(value)) return { $ref: active.get(value) };
    active.set(value, at);
    const result = Array.isArray(value) ? value.map((v, i) => visit(v, at + '/' + i)) :
      Object.fromEntries(Object.keys(value).sort().map(key => [key, visit(value[key], at + '/' + key)]));
    active.delete(value); return result;
  }
  return visit(tables || { KITS: G.KITS, MOVES: G.MOVES, STAGES: G.STAGES, STORY: G.STORY,
    CHAPTERS: G.CHAPTERS, P5_EPISODES: G.P5_EPISODES }, '$');
}
async function serve() {
  const server = http.createServer((req, res) => {
    const relative = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (relative === '/favicon.ico') { res.writeHead(204).end(); return; }
    let file = path.resolve(root, '.' + relative);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    fs.readFile(file, (error, bytes) => {
      if (error) { res.writeHead(404).end(); return; }
      res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript; charset=utf-8' :
        file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream');
      res.end(bytes);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { server, base: 'http://127.0.0.1:' + server.address().port };
}
function url(base, folder) {
  const prefix = path.relative(root, folder).split(path.sep).filter(Boolean).map(encodeURIComponent);
  return base + '/' + [...prefix, 'index.html'].join('/');
}
module.exports = { fs, path, root, parts, contractFiles, playwright, nodePath, inside, write, sha, compact, snapshotInPage, serve, url };
