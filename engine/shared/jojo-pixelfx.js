// pixelfx（Patch 像素特效库，MIT）的游戏内适配：spawn → update(dt) → draw(ctx) 及 syncAndBlit(P, ...)。
// 依赖先加载的 pixelfx-jojo.js（window.PixelFX）。支持 2D 画布叠加，以及直接按原点光栅合入 G.px 像素缓冲（零闪烁/同步时停）。
(function () {
  'use strict';
  const PF = window.PixelFX, active = [], pool = new Map();
  let poolSeq = 0;

  function makeInst(id, o) {
    o = o || {};
    const mod = PF && PF.effects[id];
    if (!mod) return null;
    const meta = Object.assign({ fps: 30, duration: 1, loop: false }, mod.meta), W = meta.size[0], H = meta.size[1];
    const flip = !!o.flip, OX = flip ? W - meta.origin[0] : meta.origin[0], OY = meta.origin[1];
    const opt = Object.assign({ x: OX, y: OY, flip }, o.seed !== undefined ? { seed: o.seed } : {},
      o.palette ? { palette: o.palette } : {}, o.angle !== undefined ? { angle: o.angle } : {}, o.options || {});
    return {
      id, mod, meta, W, H, OX, OY, flip,
      x: o.x || 0, y: o.y || 0, scale: o.scale || 1,
      alpha: o.alpha === undefined ? 1 : o.alpha, light: o.light === undefined ? 1 : o.light,
      delay: o.delay || 0, t: 0, simT: 0, dead: false, loop: !!meta.loop, duration: meta.duration,
      frame: PF.createFrame(W, H, 0, 0), inst: PF.createFx(mod, opt), layer: o.layer || 'front', ttl: o.ttl,
    };
  }

  function spawn(id, o) {
    try {
      const h = makeInst(id, o);
      if (!h) return null;
      const cv = document.createElement('canvas'); cv.width = h.W; cv.height = h.H;
      const cx = cv.getContext('2d');
      h.cv = cv; h.cx = cx; h.img = cx.createImageData(h.W, h.H);
      active.push(h);
      return h;
    } catch (_) { return null; }
  }

  function update(dt, layer) {
    if (!(dt > 0)) return;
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

  function blitFrame(P, h, cameraX = 0, cameraY = 0, clip) {
    const scale = h.scale || 1, alpha = h.alpha === undefined ? 1 : h.alpha;
    if (alpha <= 0.01 || scale <= 0) return;
    const W = h.W, H = h.H, PW = P.w, PH = P.h;
    const dstX0 = Math.round(h.x - cameraX - h.OX * scale), dstY0 = Math.round(h.y - cameraY - h.OY * scale);
    const dstW = Math.max(1, Math.round(W * scale)), dstH = Math.max(1, Math.round(H * scale));
    let x0 = Math.max(0, dstX0), y0 = Math.max(0, dstY0);
    let x1 = Math.min(PW, dstX0 + dstW), y1 = Math.min(PH, dstY0 + dstH);
    if (clip) {
      if (clip.x0 != null) x0 = Math.max(x0, Math.round(clip.x0));
      if (clip.y0 != null) y0 = Math.max(y0, Math.round(clip.y0));
      if (clip.x1 != null) x1 = Math.min(x1, Math.round(clip.x1));
      if (clip.y1 != null) y1 = Math.min(y1, Math.round(clip.y1));
    }
    if (x0 >= x1 || y0 >= y1) return;
    PF.clearFrame(h.frame);
    h.inst.draw(h.frame);
    const C = h.frame.color, L = h.frame.light, dst = P.u32;
    const lightA = alpha * (h.light === undefined ? 1 : h.light), invW = W / dstW, invH = H / dstH;
    for (let py = y0; py < y1; py++) {
      const sy = ((py - dstY0) * invH) | 0;
      const srcRow = sy * W, dstRow = py * PW;
      for (let px = x0; px < x1; px++) {
        const sx = ((px - dstX0) * invW) | 0;
        const si = srcRow + sx;
        const c = C[si], l = L[si] & 0xffffff;
        if ((c | l) === 0) continue;
        const di = dstRow + px, d = dst[di];
        let r = d & 255, g = (d >>> 8) & 255, b = (d >>> 16) & 255;
        if (c) {
          const ca = (c >>> 24) * alpha;
          if (ca >= 254.5) {
            r = c & 255; g = (c >>> 8) & 255; b = (c >>> 16) & 255;
          } else if (ca > 0.5) {
            const f = ca / 255, inf = 1 - f;
            r = r * inf + (c & 255) * f;
            g = g * inf + ((c >>> 8) & 255) * f;
            b = b * inf + ((c >>> 16) & 255) * f;
          }
        }
        if (l) {
          r += (l & 255) * lightA;
          g += ((l >>> 8) & 255) * lightA;
          b += ((l >>> 16) & 255) * lightA;
          if (r > 255) r = 255;
          if (g > 255) g = 255;
          if (b > 255) b = 255;
        }
        dst[di] = (0xff000000 | ((b | 0) << 16) | ((g | 0) << 8) | (r | 0)) >>> 0;
      }
    }
  }

  function sweepPool() {
    if (pool.size <= 32 && (poolSeq & 63) !== 0) return;
    for (const [k, v] of pool) if (poolSeq - v.seen > 180) pool.delete(k);
    while (pool.size > 72) pool.delete(pool.keys().next().value);
  }

  function syncAndBlit(P, key, id, targetT, o, cameraX = 0, cameraY = 0) {
    try {
      if (!P || !PF || !PF.effects[id]) return false;
      poolSeq++;
      sweepPool();
      o = o || {};
      const keyStr = String(key);
      let entry = pool.get(keyStr);
      const tReq = Math.max(0, Number(targetT) || 0);
      if (!entry || entry.id !== id || entry.seed !== (o.seed ?? 0) || tReq + 0.02 < entry.simT) {
        entry = makeInst(id, o);
        if (!entry) return false;
        entry.seed = o.seed ?? 0;
        entry.simT = 0;
        pool.set(keyStr, entry);
      }
      entry.seen = poolSeq;
      entry.x = o.x || 0;
      entry.y = o.y || 0;
      if (o.scale != null) entry.scale = o.scale;
      if (o.alpha != null) entry.alpha = o.alpha;
      if (o.light != null) entry.light = o.light;

      const dur = entry.duration || 1;
      const goal = !entry.loop && tReq > dur ? dur : tReq;
      let delta = goal - entry.simT;
      if (entry.loop && delta > dur * 2) {
        const skip = Math.floor((delta - dur) / dur) * dur;
        entry.simT += skip;
        delta = goal - entry.simT;
      }
      // 限制单帧粒子追帧步数上限，防止移动设备偶发慢帧引发雪崩式补步卡顿。
      const maxSteps = 12;
      if (delta > 1e-4) {
        const step = delta > maxSteps / 30 ? delta / maxSteps : 1 / 30;
        let guard = 0;
        while (entry.simT + 1e-4 < goal && guard++ < maxSteps + 2) {
          const dt = Math.min(step, goal - entry.simT);
          entry.inst.update(dt);
          entry.simT += dt;
        }
      }
      if (!entry.loop && tReq > dur + 0.2 && !o.holdEnd) return false;
      blitFrame(P, entry, cameraX, cameraY, o.clip);
      return true;
    } catch (_) { return false; }
  }

  function clear(layer) {
    for (let i = active.length - 1; i >= 0; i--) if (layer === undefined || active[i].layer === layer) {
      active[i].dead = true; active.splice(i, 1);
    }
  }

  function clearPool(prefix) {
    if (!prefix) { pool.clear(); return; }
    for (const k of pool.keys()) if (k.startsWith(prefix)) pool.delete(k);
  }

  window.JojoFx = {
    spawn, update, draw, syncAndBlit, clear, clearPool,
    has: (id) => !!(PF && PF.effects[id]),
    list: () => Object.keys(PF ? PF.effects : {}),
    count: layer => active.filter(h => !h.dead && (layer === undefined || h.layer === layer)).length,
  };
})();