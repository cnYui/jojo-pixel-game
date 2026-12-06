// 从第三部真实 Atlas 入口逐帧画出人物，避免只检查离线 PNG 而漏掉运行时替图。
const assert = require('node:assert/strict');
const C = require('../../qa/refactor/common.cjs');
const out = C.inside(process.argv[2] || C.path.join(C.root, 'tools/_playtest/integ34/p3-browser'));

async function main() {
  C.fs.mkdirSync(out, { recursive: true });
  const manifest = JSON.parse(C.fs.readFileSync(C.path.join(C.root, 'tools/art/q34_sources.json')));
  const ids = manifest.filter(r => r.part === 3).map(r => r.id === 'midler' ? 'midler_back' : r.id);
  ids.push('fake_jotaro', 'polnareff_possessed');
  const { server, base } = await C.serve();
  const browser = await C.playwright().chromium.launch();
  const errors = [], results = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto(C.url(base, C.root) + '?autotest=1');
    await page.waitForFunction(() => G.booted);
    for (const id of ids) {
      await page.waitForFunction(id => JOJO_BODY_PREVIEW.ready(id), id);
      const result = await page.evaluate(async id => {
        const G = window.G, atlas = G.atlas(id);
        await G.res.loadBg('hongkong_night');
        const background = G.mkCanvas(320, 180);
        new G.Background(G.D.bg.hongkong_night).draw(background.g, 0, 0, { t: 0, actors: [], props: [] });
        const entries = Object.entries(atlas.anims).filter(([name]) => !name.startsWith('portrait'));
        const columns = Math.max(...entries.map(([, row]) => row.frames));
        const canvas = G.mkCanvas(115 + columns * 240, 30 + entries.length * 103), ctx = canvas.g;
        ctx.fillStyle = '#202522'; ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.font = '12px monospace'; ctx.fillStyle = '#ffffff'; ctx.fillText(id + ' / runtime / R-L', 8, 18);
        let frames = 0;
        for (const [rowIndex, [name, row]] of entries.entries()) {
          const y = 30 + rowIndex * 103;
          ctx.fillText(name, 4, y + 36);
          for (let frame = 0; frame < row.frames; frame++) {
            const tile = G.mkCanvas(120, 48);
            tile.g.drawImage(background, 94, 112, 120, 48, 0, 0, 120, 48);
            tile.g.fillStyle = '#d5b374'; tile.g.fillRect(0, 42, 120, 1);
            for (const flip of [false, true]) {
              const probe = G.mkCanvas(120, 80);
              atlas.draw(probe.g, name, frame, 60, 65, { flip });
              if (!probe.g.getImageData(0, 0, 120, 80).data.some(Boolean)) throw new Error(`${id}/${name}/${frame}/${flip} 空帧`);
              atlas.draw(tile.g, name, frame, flip ? 95 : 25, 42, { flip });
            }
            ctx.drawImage(tile, 115 + frame * 240, y, 240, 96);
            frames++;
          }
        }
        const calls = Object.entries(JOJO_BODY_PREVIEW.calls()).filter(([key]) => key.startsWith(id + ':'));
        if (!calls.length) throw new Error(id + ' 未使用新版绘制入口');
        return { id, frames, calls: Object.fromEntries(calls), image: canvas.toDataURL() };
      }, id);
      C.fs.writeFileSync(C.path.join(out, id + '-frames.png'), Buffer.from(result.image.split(',')[1], 'base64'));
      delete result.image;
      results.push(result);
    }
    assert.deepEqual(errors, []);
    C.write(C.path.join(out, 'report.json'), { ok: true, results, errors });
    console.log(JSON.stringify({ ok: true, characters: results.length, frames: results.reduce((n, r) => n + r.frames, 0), errors }));
  } finally { await browser.close(); server.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
