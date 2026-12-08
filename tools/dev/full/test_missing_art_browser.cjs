// 复用本机已有 Node 驱动与浏览器，全程拦截外网；验证四部正式入口的缺图接口。
const assert = require('node:assert/strict');
const C = require('../../qa/refactor/common.cjs');

async function main() {
  const browser = await C.playwright().chromium.launch({headless: true});
  const {server, base} = await C.serve();
  const report = {};
  try {
    for (const [part, folder] of Object.entries({...C.parts, p6: C.path.join(C.root, '第六部/游戏')})) {
      const context = await browser.newContext(), errors = [], blocked = [];
      await context.route('**/*', route => {
        const url = route.request().url();
        if (url.startsWith(base + '/') || /^(data|blob):/.test(url)) return route.continue();
        blocked.push(url); return route.abort();
      });
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(C.url(base, folder) + '?autotest=1');
      await page.waitForFunction(() => window.G?.booted && G.ui.menu, null, {timeout: 60000});
      const result = await page.evaluate(async () => {
        const result = {keys: 0, atlases: 0, heads: 0, checks: [], unknown: false};
        const c = G.mkCanvas(320, 180, true), g = c.g;
        for (const [key, entry] of Object.entries(G.D.missingArt)) {
          if (G.D.img[key]) throw new Error('旧图仍在包内：' + key);
          const image = G.image(key); await image.decode();
          if (!G.ready(image) || image.naturalWidth !== entry.oldSize[0] || image.naturalHeight !== entry.oldSize[1]) throw new Error('原尺寸错误：' + key);
          if (G.image(key) !== image || !G.dbg.missingArt.has(key) || G.dbg.missingImg.has(key)) throw new Error('缓存/诊断错误：' + key);
          g.drawImage(image, 0, 0);
          const sheet = G.pix(key);
          if (!sheet || !sheet.u32.some(p => p === 0xffff00ff) || !sheet.u32.some(p => p === 0xff000000)) throw new Error('棋盘格像素错误：' + key);
          if (key.startsWith('chars/')) {
            const cid = key.split('/')[1], atlas = G.atlas(cid);
            await atlas.img()?.decode();
            for (const [action, animation] of Object.entries(G.D.chars[cid]?.animations || {})) {
              const pixels = atlas.pix(action, animation.frames - 1);
              if (!pixels || pixels.u32.length !== pixels.w * pixels.h) throw new Error('图集末帧错误：' + key + '/' + action);
              atlas.draw(g, action, animation.frames - 1, 160, 170, {flip: true});
            }
            result.atlases++;
          }
          if (key.startsWith('heads/')) {
            const cid = key.split('/')[1], heads = G.head(cid);
            if (heads) for (const im of heads) if (im) await im.decode();
            result.heads++;
          }
          result.keys++;
        }
        const unknown = 'ui/__unregistered_missing_art_test__';
        result.unknown = G.image(unknown) === null && G.dbg.missingImg.has(unknown);
        if (!result.unknown) throw new Error('未登记缺图没有保持 null');
        result.checks = ['正式入口启动', '原尺寸解码', '棋盘格真实像素', '图集末帧与镜像', '头像', '缺图诊断'];
        return result;
      });
      assert.equal(errors.length, 0, part + ' 页面异常：' + errors.join('\n'));
      report[part] = {...result, errors, blocked};
      await context.close();
      console.log('PASS ' + part + ' 入口与真实像素：' + JSON.stringify(result));
    }
    C.write('tools/_playtest/missing-art-browser.json', report);
  } finally {
    await browser.close(); await new Promise(resolve => server.close(resolve));
  }
}
main().catch(e => {console.error(e); process.exitCode = 1;});
