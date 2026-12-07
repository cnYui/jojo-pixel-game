// pixelfx（Patch 像素特效库，MIT）的游戏内适配：spawn → update(dt) → draw(ctx)。
// 依赖先加载的 pixelfx-jojo.js（window.PixelFX）。一个特效一块离屏画布，按原点对齐，最近邻放大，支持左右镜像与换色。
(function () {
  'use strict';
  const PF = window.PixelFX, active = [];
  function spawn(id, o) {
    try {
    o = o || {};
    const mod = PF && PF.effects[id];
    if (!mod) return null;
    const meta = Object.assign({ fps: 30, duration: 1, loop: false }, mod.meta), W = meta.size[0], H = meta.size[1];
    const flip = !!o.flip, OX = flip ? W - meta.origin[0] : meta.origin[0], OY = meta.origin[1];
    const opt = Object.assign({ x: OX, y: OY, flip }, o.seed !== undefined ? { seed: o.seed } : {}, o.palette ? { palette: o.palette } : {}, o.angle !== undefined ? { angle: o.angle } : {}, o.options || {});
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const cx = cv.getContext('2d');
    const h = { id, x: o.x || 0, y: o.y || 0, scale: o.scale || 1, alpha: o.alpha === undefined ? 1 : o.alpha, delay: o.delay || 0, t: 0, dead: false, loop: !!meta.loop, duration: meta.duration,
      W, H, OX, OY, frame: PF.createFrame(W, H, 0, 0), inst: PF.createFx(mod, opt), cv, cx, img: cx.createImageData(W, H), layer: o.layer || 'front', ttl: o.ttl };
    active.push(h);
    return h;
    } catch (_) { return null; } // 可选库或画布不可用时保留原演出。
  }
  function update(dt, layer) {
    if (!(dt > 0)) return; // 冻结时连随机粒子模拟也不推进。
    for (const h of active) {
      if (h.dead || (layer !== undefined && h.layer !== layer)) continue;
      try {
      if (h.delay > 0) { h.delay -= dt; continue; }
      h.inst.update(dt); h.t += dt;
      if (h.ttl !== undefined ? h.t >= h.ttl : (!h.loop && h.t > h.duration + 0.15)) h.dead = true;
      } catch (_) { h.dead = true; }
    }
    for (let i = active.length - 1; i >= 0; i--) if (active[i].dead) active.splice(i, 1);
  }
  // 位置保留世界像素坐标；接收角色 draw 的同一相机偏移，不再乘 UI 的两倍倍率。
  function draw(ctx, layer, cameraX = 0, cameraY = 0) {
    for (const h of active) {
      if (h.dead || h.delay > 0 || (layer !== undefined && h.layer !== layer)) continue;
      try {
      PF.clearFrame(h.frame); h.inst.draw(h.frame); PF.composite(h.frame, h.img.data, null); h.cx.putImageData(h.img, 0, 0);
      ctx.save();
      try {
        ctx.imageSmoothingEnabled = false; ctx.globalAlpha *= h.alpha;
        ctx.drawImage(h.cv, Math.round(h.x - cameraX - h.OX * h.scale), Math.round(h.y - cameraY - h.OY * h.scale), Math.round(h.W * h.scale), Math.round(h.H * h.scale));
      } finally { ctx.restore(); }
      } catch (_) { h.dead = true; }
    }
  }
  // 每次出手用独立 layer 作作用域，清理和推进均不会串到其他演出。
  function clear(layer) {
    for (let i = active.length - 1; i >= 0; i--) if (layer === undefined || active[i].layer === layer) {
      active[i].dead = true; active.splice(i, 1);
    }
  }
  window.JojoFx = { spawn, update, draw, clear, has: (id) => !!(PF && PF.effects[id]), list: () => Object.keys(PF ? PF.effects : {}), count: layer => active.filter(h => !h.dead && (layer === undefined || h.layer === layer)).length };
})();
