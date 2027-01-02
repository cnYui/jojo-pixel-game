// 走路按“走过的像素”换图：支撑脚在地面上一像素都不动，头和上身每张相同，不再闪烁。
// 哪个角色有图（data/gait.js 的 JOJO_GAIT）就对哪个角色生效，其余角色照旧；网址带 gait=0 可以整体关掉作对比。
// 图由 tools/art/wetpx 生成，用法见 tools/art/wetpx/说明.md。
'use strict';
(() => {
  const G = window.G;
  const on = new URLSearchParams(location.search).get('gait') !== '0';
  const specs = window.JOJO_GAIT || {};
  const sheets = new Map();
  const WALK = new Set(['walk', 'run']), STAND = new Set(['idle', 'talk', 'wait']);
  // 移动速度决定步态：步子随速度变大，步频才不会快得像小碎步。进出两档各留 4 像素/秒的余量，免得来回跳
  const GEARS = [['walk', 0, 48], ['stride', 44, 88], ['jog', 84, Infinity]];
  const MAX_STEPS = 4.2;        // 每秒最多几步；再快（只有剧情里的飞奔）就让脚滑一点，不把腿甩成风车。腿短的孩子和动物用图里自带的 steps

  function sheet(id) {
    if (!on || !specs[id]) return null;
    let s = sheets.get(id);
    if (!s) {
      const spec = specs[id], key = 'gait/' + id, animations = {};
      for (const [name, c] of Object.entries(spec.clips)) animations[name] = { row: c.row, frames: c.frames, fps: 0, kind: 'static' };
      G.D.img[key] = spec.image;
      const atlas = new G.Atlas(key, { image: key, cell: spec.cell, pivot: spec.pivot, top: spec.top, animations }, 'char');
      atlas.img();
      s = { spec, atlas };
      sheets.set(id, s);
    }
    return s;
  }

  // 换了皮肤的角色（印度警察）单独登记成「角色@皮肤」；没登记的用默认那份，由 skins 决定能不能用
  const sheetOf = (a) => sheet(a.skin && specs[a.cid + '@' + a.skin] ? a.cid + '@' + a.skin : a.cid);

  // 有的部把别的动作名也当走路或站立画（第三部的逃跑、跛行），由那一部给 G.gait.alias 一个函数
  const nameOf = (a) => (G.gait.alias ? G.gait.alias(a) : a.anim);

  function gear(a, v) {
    const now = GEARS.find((g) => g[0] === a._gear);
    if (now && v >= now[1] && v <= now[2]) return now[0];
    return (GEARS.find((g) => v <= g[2] - 2) || GEARS[2])[0];
  }

  G.gait = {
    on,
    sheet,
    // 每个逻辑步、位置更新以后调用。横向按画面上实际移动的整数像素累计，脚才能和地面逐像素对齐。
    advance(a, dt) {
      const s = sheetOf(a);
      if (!s || s.spec.float) return;                             // 漂着、游着走的不迈步
      const rx = Math.round(a.x), px = a._gaitRX ?? rx, dx = rx - px;
      const mx = a.x - (a._gaitX ?? a.x), dy = Math.abs(a.y - (a._gaitY ?? a.y));
      a._gaitRX = rx; a._gaitX = a.x; a._gaitY = a.y;
      if (!WALK.has(nameOf(a))) { a.gaitD = null; a._gear = null; return; }
      const v = dt > 0 ? Math.hypot(mx, dy) / dt : 0;
      if (a.gaitD == null) { a._gaitV = v || a.speed || 60; a._gaitStill = 0; }
      if (Math.abs(dx) > 12) return;                              // 瞬移不算走路
      if (v > 1) a._gaitV += (v - a._gaitV) * Math.min(1, dt * 12);
      const next = gear(a, a._gaitV), clips = s.spec.clips;
      if (a.gaitD == null) a.gaitD = Math.round(clips[next].stance * 0.42);   // 从双腿并拢的一张起步
      else if (next !== a._gear) a.gaitD = Math.round(a.gaitD / clips[a._gear].frames * clips[next].frames);   // 换步态时保持迈到一半的腿
      a._gear = next;
      const most = (s.spec.steps || MAX_STEPS) * clips[next].frames / 2;
      if (dx) { a.gaitD += dx * a.facing * Math.min(1, most / Math.max(1, a._gaitV)); a._gaitStill = 0; return; }
      a._gaitStill += dt;
      if (dy > 1e-3) a.gaitD += dy;                               // 上下换道
      else if (a._gaitStill > 0.1) a.gaitD += Math.min(most, a.speed || 60) * dt;   // 原地走（卷动背景、顶着墙）按原速度迈步
    },
    draw(g, a, x, y, options, as) {
      const s = sheetOf(a);
      if (!s || (s.spec.skins && !s.spec.skins.includes(a.skin || '')) || !s.atlas.ready()) return false;
      const name = as === 'stand' ? 'idle' : nameOf(a), float = s.spec.float, moving = WALK.has(name);
      const walking = !float && moving && a.gaitD != null && a.frozen == null;
      if (!walking && !STAND.has(name) && !(float && moving)) return false;
      const clip = float ? 'float' : walking ? a._gear : 'stand', n = s.spec.clips[clip]?.frames;
      if (!n) return false;
      // 漂浮的按自己的时钟循环：站着和移动接得上，时停时跟着停
      const at = float ? Math.floor((a.ownT || 0) * (float.fps || 6)) : walking ? Math.floor(a.gaitD) : 0, f = ((at % n) + n) % n;
      s.atlas.draw(g, clip, f, x, y, { ...options, skin: null, scale: (options.scale || 1) / s.spec.scale });
      return true;
    },
    // 受击、倒地由公共骨架弯曲站立图；hitArt 为真的部改用手绘的那张，脸上才有眼睛
    hitSource(a) {
      const s = this.hitArt ? sheetOf(a) : null;
      if (!s || !s.spec.clips.stand || (s.spec.skins && !s.spec.skins.includes(a.skin || '')) || !s.atlas.ready()) return null;
      return s;
    },
    // 主角和镜头各自四舍五入会拍频出 1 像素来回抖；改成镜头 = 主角整数位置 − 带迟滞的整数间距
    camera(p, cam, lo, hi) {
      if (!p || !sheetOf(p) || cam <= lo || cam >= hi) { this._off = null; return Math.round(cam); }
      const gap = p.x - cam;
      if (this._off == null || Math.abs(gap - this._off) > 0.8) this._off = Math.round(gap);
      return Math.max(Math.round(lo), Math.min(Math.round(hi), Math.round(p.x) - this._off));
    },
  };
})();
