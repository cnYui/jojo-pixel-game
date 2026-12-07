// 用正式页面和战斗管线验收白金之星；逐帧记录出招时钟，防止只换图而未接上动作。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
process.env.NODE_PATH ||= process.env.PLAYWRIGHT_PATH;
require('node:module').Module._initPaths();
const { chromium } = require('playwright');
const { serve } = require('./serve');
const root = path.resolve(__dirname, '../../..');

async function run(part = 4) {
  const game = path.join(root, part === 4 ? '第四部/游戏' : '第五部/游戏');
  const arg = process.argv.indexOf('--out');
  const out = path.resolve(arg < 0 ? `D:/CodeWorkSpace/jojo-stands-port-1207/out/spmod/p${part}-module` : process.argv[arg + 1]);
  fs.mkdirSync(out, { recursive: true });
  const report = { part, checks: [], errors: [], requests: [], clips: {}, samples: [] };
  const check = (name, fn) => { fn(); report.checks.push(name); console.log('通过', name); };
  const { srv, url } = await serve(game);
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  let page;
  try {
    page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    page.on('pageerror', error => report.errors.push(error.stack || error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    page.on('response', response => { if (response.status() >= 400) report.requests.push(`${response.status()} ${response.url()}`); });
    page.on('requestfailed', request => report.requests.push(request.url() + ' ' + request.failure()?.errorText));
    // 固定迁移前的配置作为数值基线；提交之后重跑也不能把新配置误当作基线。
    const prefix = part === 4 ? '第四部/游戏/' : '第五部/游戏/';
    const files = execFileSync('git', ['ls-tree', '-r', '--name-only', '456d152', '--', prefix + 'src'], { cwd: root }).toString('utf8').trim().split('\n');
    const old = new Map(files.map(file => [file.slice(prefix.length), execFileSync('git', ['show', '456d152:' + file], { cwd: root, maxBuffer: 8e6 }).toString('utf8')]));
    await page.route('**/src/**', route => {
      const file = decodeURIComponent(new URL(route.request().url()).pathname).slice(1);
      return old.has(file) ? route.fulfill({ body: old.get(file), contentType: 'text/javascript; charset=utf-8' }) : route.continue();
    });
    await page.goto(url);
    await page.waitForFunction(() => G.booted && G.ui.menu?.t > .3);
    const before = await page.evaluate(() => JSON.parse(JSON.stringify({ moves: G.MOVES, kits: G.KITS })));
    await page.unroute('**/src/**');
    await page.goto(url);
    await page.waitForFunction(() => G.booted && G.ui.menu?.t > .3);
    const after = await page.evaluate(() => JSON.parse(JSON.stringify({ moves: G.MOVES, kits: G.KITS })));
    check('所有原伤害、冷却、判定距离、预警不变；其他替身完整配置不变', () => {
      const visual = new Set(['stand', 'standSeq', 'standDx', 'starplatCombo', 'starplatRush']);
      const strip = move => Object.fromEntries(Object.entries(move).filter(([key]) => !visual.has(key)));
      assert.deepEqual(Object.keys(after.moves), Object.keys(before.moves));
      for (const key of Object.keys(before.moves)) {
        const own = /^(SP_|JT_)/.test(key);
        assert.deepEqual(own ? strip(after.moves[key]) : after.moves[key], own ? strip(before.moves[key]) : before.moves[key], key);
      }
      assert.deepEqual(after.kits, before.kits);
    });
    report.atlas = await page.evaluate(() => {
      const atlas = G.atlas('starplat'), meta = G.D.chars.starplat;
      return { ck: G.D.ck, cell: meta.cell, pivot: meta.pivot,
        rows: Object.fromEntries(['punch', 'punch2', 'punch_heavy', 'upper', 'fin', 'intro', 'dash', 'rush', ...Object.keys(meta.amap)].map(name => {
          const r = atlas.resolve(name); return [name, { name: r.name, frames: r.a.frames, row: r.a.row, fell: !!r.fell }];
        })) };
    });
    check('新版动作与旧别名可解析，第二拳必须命中独立 punch2 行', () => {
      for (const [name, row] of Object.entries(report.atlas.rows)) assert(!row.fell && row.frames > 0, name);
      assert.equal(report.atlas.rows.punch2.name, 'punch2');
      assert.equal(report.atlas.rows.punch_heavy.name, 'upper');
    });
    await page.evaluate(() => {
      G.dbg.hold = true;
      const channel = new MessageChannel();
      window.__spAdvance = async n => {
        for (let i = 0; i < n; i++) {
          G.dbg.tick(1);
          await new Promise(resolve => { channel.port1.onmessage = resolve; channel.port2.postMessage(0); });
          window.__spSample?.();
        }
      };
    });
    if (part === 4) {
      // 先由标题走真实键盘路线，记录校门敌人的自然出拳和连打，再做可重复的分段断言。
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.evaluate(() => { window.__botCfg = { read: .1, keyboard: true, titleWait: .1 }; });
      await page.addScriptTag({ path: path.join(__dirname, 'p4_bot.js') });
      const keys = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', attack: 'j', dodge: 'k', guard: 'l', special: 'u', swap: 'q', technique: 'i', ok: 'Enter', pause: 'Escape' };
      const held = new Map(), shots = new Set();
      for (let i = 0; i < 22000; i++) {
        const state = await page.evaluate(() => {
          __bot.decide();
          const e = G.world.fight?.id === 'b_pro1_jotaro' ? G.world.fight.boss : null;
          return { keys: __bot.keys?.splice(0) || [], step: G.world.fight?.data.step,
            pose: e?.stand?.visible && e.stand.pose, error: __bot.err, fight: G.world.fight?.id };
        });
        if (state.error) throw Error(state.error);
        for (const [kind, action, source] of state.keys) {
          const key = source === 'botp' && action === 'guard' ? 'c' : keys[action];
          assert(key, action);
          const id = action + ':' + source;
          if (kind === 'tap') await page.keyboard.press(key);
          else if (kind === 'press' && !held.has(id)) { held.set(id, key); await page.keyboard.down(key); }
          else if (kind === 'release' && held.delete(id)) await page.keyboard.up(key);
        }
        if (state.fight === 'b_pro1_jotaro' && state.pose && !shots.has(state.pose)) {
          shots.add(state.pose);
          await page.screenshot({ path: path.join(out, 'keyboard-gate-' + state.pose + '.png') });
        }
        if (state.fight === 'b_pro1_jotaro' && state.step >= 5 && shots.has('rush')) break;
        if (i === 21999) throw Error('真实键盘路线未到校门连打段');
        await page.evaluate(() => __spAdvance(3));
      }
      for (const key of new Set(held.values())) await page.keyboard.up(key);
      report.keyboard = { fight: 'b_pro1_jotaro', poses: [...shots] };
      check('真实键盘到校门，敌方白金之星召唤、冲拳和慢速欧拉均出现', () => {
        assert(shots.has('rush')); assert([...shots].some(p => p === 'punch' || p === 'punch2' || p === 'punch_heavy'));
      });
      await page.evaluate(() => { __bot.manual = true; G.world.fight.data.demoHold = true; window.__spActor = G.world.fight.boss; });
      await page.setViewportSize({ width: 1920, height: 1080 });
    } else {
      // 第五部承太郎仅电话出场，借正式训练管线设置同一承太郎套件，不增加剧情入口。
      await page.evaluate(() => { G.startPractice('giorno'); });
      for (let i = 0; i < 250; i++) {
        if (await page.evaluate(() => G.world.fight?.id === 'training_giorno' && G.world.combat && !G.world.cine)) break;
        await page.evaluate(() => __spAdvance(3));
      }
      await page.evaluate(() => {
        if (G.world.fight?.id !== 'training_giorno') throw Error('训练场未启动');
        G.party.add('jotaro'); G.world.fight.setLead('jotaro');
        window.__spActor = G.world.player;
        for (const a of G.party.members) if (a !== __spActor) { a.team = 'npc'; a.hold = true; }
      });
      report.entry = 'training_giorno；正式训练场换承太郎套件';
    }
    await page.evaluate(() => {
      const a = __spActor, c = G.world.fight;
      // 敌人原 AI 没有欧拉大招；仅在验收中借同一个演员执行共享玩家套件，不扩充正式招式表。
      a.kit = { ...G.KITS.jotaro }; a.brain = () => true; a.moves = []; a.hold = false;
      window.__spTarget = a === G.world.player ? c.boss : G.world.player;
      window.__spFrames = [];
      window.__spSample = () => {
        const s = a.stand, m = a.atk;
        if (!s || s.mode !== 'act') return;
        const pose = s.artPose || s.pose, row = s.atlas.resolve(pose), frame = s.frame();
        if (frame < 0 || frame >= row.a.frames) throw Error(`${pose} 越界帧 ${frame}`);
        const pix = s.atlas.pix(pose, frame, false);
        let right = -Infinity;
        for (let y = 0; y < pix.h; y++) for (let x = 0; x < pix.w; x++) if (pix.u32[y * pix.w + x] >>> 24) right = Math.max(right, x - pix.ox);
        __spFrames.push({ pose: row.name, logical: s.pose, frame, t: s.poseT, atkT: a.atkT,
          slot: m?.slot, active: !!m && a.atkT >= m.active[0] && a.atkT < m.active[1],
          dx: s.dx, fist: (s.x - a.x) * a.facing + right * G.D.ck * a.scale,
          reach: m?.reach?.map(v => v * G.D.ck * a.scale), bodyW: __spTarget.bodyW,
          rushFx: G.fx.list?.some(e => !e.dead && e.name === 'rush') });
      };
      window.__spReset = () => {
        for (const b of [a, __spTarget]) { G.combat.resetActor(b); b.hp = b.maxHp; b.minHp = 1; b.visible = true; b.hold = false; b.armor = true; }
        a.x = 240; a.y = 158; a.facing = 1; __spTarget.x = 270; __spTarget.y = 158;
        __spTarget.hold = true; c.data.demoHold = true;
        a.stand.hide(); a.stand.summon({ sfx: false });
      };
    });
    const clip = async (name, frames, onStep) => {
      const folder = path.join(out, name); fs.mkdirSync(folder, { recursive: true });
      let n = 0;
      await page.screenshot({ path: path.join(folder, String(n++).padStart(3, '0') + '.png') });
      for (let i = 0; i < frames; i += 5) {
        if (onStep) await onStep(i);
        await page.evaluate(n => __spAdvance(n), Math.min(5, frames - i));
        await page.screenshot({ path: path.join(folder, String(n++).padStart(3, '0') + '.png') });
      }
      const samples = await page.evaluate(() => __spFrames.splice(0));
      report.clips[name] = { frames: n, fps: 12, scale: 3, folder };
      report.samples.push(...samples.map(s => ({ clip: name, ...s })));
      return samples;
    };
    for (const [move, pose, dx] of [['SP_J1', 'punch', 14], ['SP_J2', 'punch2', 18], ['SP_J3', 'upper', 24], ['SP_FIN', 'fin', 24]]) {
      await page.evaluate(() => __spReset()); await page.evaluate(() => __spAdvance(24));
      await page.evaluate(id => { __spFrames.length = 0; G.combat.startMove(__spActor, id); }, move);
      const frames = await clip(move, move === 'SP_FIN' ? 75 : 60);
      check(move + ' 行、帧数、前冲与命中窗口对齐', () => {
        assert(frames.length); assert(frames.some(s => s.pose === pose));
        const active = frames.filter(s => s.active);
        assert(active.length, '未经过判定窗口');
        for (const s of active) {
          assert.equal(s.pose, pose); assert.equal(s.frame, 1);
          assert(Math.abs(s.dx - dx * report.atlas.ck) < .001);
          // 第三部已认可的同一套前冲距离和判定数据，拳头最远处允许比判定边缘多出 8 px（含对方半个身宽）。
          assert(s.fist >= s.reach[0] && s.fist <= s.reach[1] + s.bodyW + 8, JSON.stringify(s));
        }
      });
    }
    // 连打必须经由真实玩家按键进入，不能把替身单独摆成 rush 便当作通过。
    if (part === 5) {
      await page.evaluate(() => __spReset()); await page.evaluate(() => __spAdvance(24));
      // 游戏的连段只认新按下的 J（按住不会重复触发），所以每隔 5 个逻辑步点一次，点够三段普攻再停手，连打由 J3 的缓冲按键接上。
      const frames = await clip('keyboard-combo-rush-fin', 220, async i => { if (i < 90 && i % 10 === 0) await page.keyboard.press('j'); });
      const order = frames.map(s => s.pose).filter((s, i, all) => !i || s !== all[i - 1]);
      check('真实键盘三段普攻后进入连打，左右拳循环', () => {
        assert.deepEqual(order.slice(0, 3), ['punch', 'punch2', 'upper']);
        assert(frames.some(s => s.pose === 'rush' && s.frame === 0));
        assert(frames.some(s => s.pose === 'rush' && s.frame === 1));
      });
    }
    await page.evaluate(() => { __spReset(); __spActor.energy = 100; });
    await page.evaluate(() => __spAdvance(24));
    await page.evaluate(() => {
      __spFrames.length = 0; window.__spSpecialDone = false;
      G.combat.special(__spActor).then(result => { window.__spSpecialDone = result; });
    });
    const special = await clip('special-intro-dash-rush-fin', 285);
    const stages = special.map(s => s.pose).filter((s, i, all) => !i || s !== all[i - 1]);
    report.special = { stages, done: await page.evaluate(() => __spSpecialDone), offsets: [8, 14, 16, 20] };
    check('欧拉大招 intro 0.5秒→dash→rush→fin，连打两帧轮换且演出释放', () => {
      assert.deepEqual(stages, ['intro', 'dash', 'rush', 'fin']); assert(report.special.done);
      const intro = special.filter(s => s.pose === 'intro');
      assert(intro.length >= 28); assert(special.some(s => s.pose === 'rush' && s.frame === 0));
      assert(special.some(s => s.pose === 'rush' && s.frame === 1));
      for (const [pose, dx] of [['intro', 8], ['dash', 14], ['rush', 16], ['fin', 20]]) {
        assert(special.some(s => s.pose === pose && Math.abs(s.dx - dx * report.atlas.ck) < .001), pose);
      }
    });
    report.fallbacks = await page.evaluate(() => [...G.dbg.animFallbacks]);
    check('页面零报错、零失败请求，白金之星无动作回退', () => {
      assert.deepEqual(report.errors, []); assert.deepEqual(report.requests, []);
      assert(!report.fallbacks.some(s => s.startsWith('starplat:')));
    });
    report.ok = true;
  } catch (error) {
    report.failure = error.stack; throw error;
  } finally {
    if (page && !report.ok) await page.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {});
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
    await browser.close(); srv.close();
  }
}
module.exports = { run };
if (require.main === module) run(4).catch(error => { console.error(error); process.exitCode = 1; });
