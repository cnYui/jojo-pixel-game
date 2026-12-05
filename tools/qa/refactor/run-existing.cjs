// 用同一批现有脚本比较改动前后；构建生成文件逐字节还原，防止把资源重烘混入重构。
'use strict';
const { spawn, execFileSync } = require('node:child_process');
const C = require('./common.cjs');
const out = C.inside(process.argv[2] || C.path.join(C.root, 'tools/dev/refactor/_out/existing'));
const selected = process.argv.slice(3);
const dependencyPath = C.nodePath();
const specs = [
  ['p3-build', 'python', ['-B', 'tools/dev/full/locked_build.py', 'data', 'check'], true],
  ['p3-assets', 'python', ['-B', 'tools/dev/full/test_asset_contract.py', '--out', C.path.join(out, 'p3-assets.json')]],
  ['p3-title', 'node', ['tools/dev/full/test_title_a.cjs']],
  ['p3-combat', 'python', ['-B', 'tools/dev/p5/test_combat.py', '--out', C.path.join(out, 'p3-combat')]],
  ['p3-specials', 'python', ['-B', 'tools/dev/p5/test_specials.py', '--out', C.path.join(out, 'p3-specials')]],
  ['p3-rush', 'python', ['-B', 'tools/dev/full/test_rush_loop.py', '--out', C.path.join(out, 'p3-rush')]],
  ['p3-save', 'python', ['-B', 'tools/dev/full/test_save.py', '--out', C.path.join(out, 'p3-save')]],
  ['p4-build', 'python', ['-B', '第四部/tools/build_p4.py', '--no-font'], true],
  ['p4-title', 'node', ['第四部/tools/dev/p4_title_a_smoke.js', C.path.join(out, 'p4-title')]],
  ['p4-kits', 'node', ['第四部/tools/dev/p4_kit_smoke.js', '--out', C.path.join(out, 'p4-kits')]],
  ['p5-build', 'python', ['-B', '第五部/tools/dev/locked_build.py', 'data', 'check'], true],
  ['p5-smoke', 'node', ['第五部/tools/dev/p5_smoke.js']],
  ['p5-regression', 'node', ['第五部/tools/dev/p5_regression.js']],
];
function run(command, args) {
  return new Promise(resolve => {
    const start = Date.now(), child = spawn(command, args, { cwd: C.root, windowsHide: true,
      env: { ...process.env, ...(dependencyPath ? { NODE_PATH: dependencyPath } : {}), PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1' } });
    let stdout = '', stderr = '', timedOut = false;
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    const timer = setTimeout(() => {
      timedOut = true;
      if (process.platform === 'win32') spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true });
      else child.kill('SIGKILL');
    }, 240000);
    child.on('error', e => { stderr += String(e); });
    child.on('close', code => { clearTimeout(timer); resolve({ code, timedOut, seconds: (Date.now() - start) / 1000, stdout, stderr }); });
  });
}
async function main() {
  C.fs.mkdirSync(out, { recursive: true });
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: C.root }).toString().split('\0').filter(Boolean);
  const generated = /^(engine\/|data\/|tools\/_meta\/|assets\/|第四部\/(游戏\/(data|engine)\/|assets\/)|第五部\/(游戏\/(data|engine)\/|assets\/))/;
  const report = { revision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: C.root }).toString().trim(), checks: [] };
  for (const [name, command, args, build] of specs) {
    if (selected.length && !selected.includes(name)) continue;
    const originals = build ? tracked.filter(f => generated.test(f)).map(f => [f, C.fs.readFileSync(C.path.join(C.root, f))]) : [];
    console.log('运行 ' + name);
    const result = await run(command, args);
    const restored = [];
    for (const [file, bytes] of originals) {
      const target = C.path.join(C.root, file);
      if (!C.fs.existsSync(target) || !bytes.equals(C.fs.readFileSync(target))) {
        C.fs.writeFileSync(target, bytes); restored.push(file);
      }
    }
    C.fs.writeFileSync(C.path.join(out, name + '.log'), result.stdout + '\n' + result.stderr);
    const fixedReports = { 'p3-title': 'tools/_playtest/title_a/title_report.json',
      'p5-smoke': '第五部/tools/dev/_out/report.json', 'p5-regression': '第五部/tools/dev/_out/regression/report.json' };
    if (fixedReports[name]) {
      const source = C.path.join(C.root, fixedReports[name]);
      if (C.fs.existsSync(source)) C.fs.copyFileSync(source, C.path.join(out, name + '-evidence.json'));
    }
    const row = { name, command: [command, ...args], code: result.code, timedOut: result.timedOut,
      seconds: result.seconds, restoredGeneratedFiles: restored,
      tail: (result.stdout + '\n' + result.stderr).trim().split(/\r?\n/).slice(-12) };
    report.checks.push(row);
    C.write(C.path.join(out, 'report.json'), report);
    console.log(name + '：退出码 ' + result.code + '，' + result.seconds.toFixed(1) + ' 秒');
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
