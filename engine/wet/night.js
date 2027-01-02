// 夜景的路灯光照、下雨和积水倒影，只用 2D 画布合成，每帧不读回像素，也不需要 Godot。
// 灯光衰减、雨道（同一条雨道决定雨丝、落点和水圈）、倒影与路面的混合方式改写自 Wet Pixels 的着色器
//（MIT，Copyright (c) 2026 Dead Internet Studios，许可全文见 engine/wet/WET-PIXELS-LICENSE.txt）。
// 每部在自己的数据文件里用 G.wetNight.add(背景名, 参数) 登记场景，参数说明见 tools/art/wetpx/说明.md。
// 登记时写 on: true 的场景默认开；网址带 wet=1 强制全开（试效果用），wet=0 全关，rain=0 只留灯光和湿路面。
'use strict';
(() => {
  const G = window.G;
  const q = new URLSearchParams(location.search);
  const force = q.get('wet'), noRain = q.get('rain') === '0';
  const DEFAULTS = {
    wall: 147,                          // 墙脚线：这一行以上按墙面受光，以下按地面
    road: 154, bottom: 180,             // 会反光的路面起止行
    ambient: [0.44, 0.45, 0.68],        // 没有灯的地方剩多少亮度（红、绿、蓝）
    lamp: [1.0, 0.74, 0.40],            // 灯光颜色
    lamps: [],                          // 每盏灯 { x, y, r }，底图坐标和照亮半径
    rain: 0.62, pools: 1,               // 雨量 0–1；深水洼多少 0–1，0 只剩一层薄薄的湿光
    hide: [],                           // 开着时不画的原有图层（填图层的 key，例如第四部的 'rain'）
    tints: ['#8f9ad8', '#d8c4b8', '#ffe0a0'],   // 雨丝颜色：暗处、灯边、灯下
  };
  const SCENES = {};
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const fract = (v) => v - Math.floor(v);
  const mix = (a, b, t) => a + (b - a) * t;
  const reach = (d, r) => { const k = d / r, e = Math.max(0, 1 - k * k); return e * e / (1 + 4 * k * k); };
  const canvas = (w, h) => G.mkCanvas(w, h);
  const ctxOf = (c) => c.g || c.getContext('2d');

  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), s = (v) => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j);
    return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
  }

  // 光照图：环境光 + 每盏灯在墙上和地面的光池，分 10 级加抖动；自己发光的窗户、灯头保持原亮度
  function lightMap(scene, pix) {
    const { w, h, u32 } = pix, WALL = scene.wall, AMBIENT = scene.ambient, LAMP = scene.lamp, c = canvas(w, h), g = ctxOf(c), id = g.createImageData(w, h), out = id.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = u32[y * w + x], R = p & 255, GR = (p >>> 8) & 255, B = (p >>> 16) & 255, i = (y * w + x) * 4;
      let e = 0;
      for (const l of scene.lamps) {
        // 地面按俯视压扁：同样的像素距离在纵深上更远
        const dy = y < WALL ? (y - l.y) * 0.95 : (WALL - l.y) * 0.62 + (y - WALL) * 1.35;
        e += reach(Math.hypot(x - l.x, dy), l.r * 1.25);
      }
      e = Math.min(1, e * 1.35);
      e = Math.min(1, Math.floor(e * 10 + BAY[((y & 3) << 2) | (x & 3)] * 0.8) / 10);
      const warm = Math.max(0, Math.min(1, (R - B - 50) / 90)), self = y < WALL + 6 ? warm * Math.max(0, Math.min(1, (R - 110) / 90)) : 0;
      const wet = y >= scene.road ? 0.86 : 1;
      for (let k = 0; k < 3; k++) out[i + k] = 255 * mix(Math.min(1, AMBIENT[k] * wet + LAMP[k] * e * 0.78), 1, self);
      out[i + 3] = 255;
    }
    g.putImageData(id, 0, 0);
    return c;
  }

  // 积水遮罩：大块水洼映得清楚，其余湿路面只有淡淡一层
  function puddles(scene, w, pools) {
    const h = scene.bottom - scene.road, line = mix(0.8, 0.52, pools), c = canvas(w, h), g = ctxOf(c), id = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = noise(x * 0.030 + 3.1, y * 0.17 + 7.7) * 0.7 + noise(x * 0.085 + 11, y * 0.36) * 0.3;
      const deep = !pools ? 0 : n > line ? 1 : n > line - 0.03 ? 0.55 : 0;
      const a = deep ? 0.80 * deep : 0.22 + 0.06 * BAY[((y & 3) << 2) | (x & 3)];
      id.data[(y * w + x) * 4 + 3] = 255 * a;
    }
    g.putImageData(id, 0, 0);
    return c;
  }

  // 空中的灯光亮度，每 4 像素一格预先算好
  function glowMap(scene, w) {
    const gw = Math.ceil(w / 4) + 1, out = new Float32Array(gw * 46);
    for (let j = 0; j < 46; j++) for (let i = 0; i < gw; i++) {
      let e = 0;
      for (const l of scene.lamps) e += reach(Math.hypot(i * 4 - l.x, j * 4 - l.y), l.r * 0.9);
      out[j * gw + i] = Math.min(1, e * 1.6);
    }
    return { gw, out };
  }
  const glowAt = (x, y) => {
    const { gw, out } = cur.glow, i = Math.round((x - cur.shift) / 4), j = Math.round(y / 4);
    return i < 0 || j < 0 || i >= gw || j >= 46 ? 0 : out[j * gw + i];
  };

  const ready = new Map();
  const active = (scene) => !!scene && force !== '0' && (force === '1' || !!scene.on);
  function prepare(st) {
    const key = st.def?.bg, scene = SCENES[key];
    if (!active(scene)) return null;
    let s = ready.get(key);
    if (!s) {
      const pix = G.pix && G.pix(scene.image);
      if (!pix) return null;
      s = { scene, light: lightMap(scene, pix), wet: puddles(scene, pix.w, scene.pools), flat: puddles(scene, pix.w, 0), glow: glowMap(scene, pix.w), shift: 0 };
      ready.set(key, s);
    }
    return s;
  }
  // 墙和地面移动速度不同的场景（stageDepth 把一张底图拆成两截），灯跟着墙走
  function wallOffset(st, camX) {
    const p = st.bg.depth, l = st.bg.layers[0];
    if (!p || p.layerK == null || st.bg.layers.length !== 1 || (l.type !== 'pano' && l.type !== 'wrap')) return camX;
    return camX >= 0 && camX <= p.end ? G.stageDepth.offsets(p, camX, st).wall : camX;
  }

  // 人物先单独画进小画布，再派生剪影、受光边、倒影和影子；任何角色、任何动作都通用
  const CW = 176, CH = 128, CX = 88, CY = 104;
  let body, sil, rim, mirrorA, mirrorB, cur = null;
  function buffers() {
    if (body) return;
    body = canvas(CW, CH); sil = canvas(CW, CH); rim = canvas(CW, CH);
    mirrorA = canvas(G.W, 64); mirrorB = canvas(G.W, 64);
  }
  const clear = (c) => { const g = ctxOf(c); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height); return g; };
  function stampBody(a, camX, camY, pose) {
    const sx = Math.round(a.x - camX), sy = Math.round(a.y - (a.z || 0) - camY);
    a.draw(clear(body), camX + sx - CX, camY + sy - CY, pose);
    return [sx, sy];
  }
  function silhouette(color) {
    const g = clear(sil);
    g.drawImage(body, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color; g.fillRect(0, 0, CW, CH);
    return sil;
  }
  // 人物站的地方有多亮，最近的灯在哪边
  function lampAt(a) {
    let sum = 0, best = null, top = 0;
    for (const l of cur.scene.lamps) {
      const e = reach(Math.hypot(a.x - l.x - cur.shift, (a.y - cur.scene.wall) * 1.1 + 14), l.r * 1.25);
      sum += e;
      if (e > top) { top = e; best = l; }
    }
    return { level: Math.min(1, sum * 1.5), x: best ? best.x + cur.shift : null, e: top };
  }
  const visible = (a) => a.visible && !a.remove && a.alpha > 0.3;

  const LANES = 9, WIDTH = 11, FALL = 47, WIND = 0.16;
  const laneZ = (k, f) => (k < 6 ? mix(cur.scene.wall, 180, (k + f) / 6) : 180 + (k - 6 + f) * 9);
  const lanes = new Map();
  function stream(i, k) {
    const key = i * 16 + k;
    let d = lanes.get(key);
    if (!d) lanes.set(key, d = makeStream(i, k));
    return d;
  }
  function makeStream(i, k) {
    return { x: (i + 0.15 + 0.7 * hash(i + 91.4, k + 91.4)) * WIDTH, z: laneZ(k, 0.09 + 0.82 * hash(i + 33.1, k + 33.1)),
      s: hash(i + 71.9, k + 71.9), w: hash(i + 5.3, k + 5.3) };
  }
  const falls = (flight, d) => hash((flight + d.s) * 1.773, d.w * 177.3) < cur.scene.rain;

  G.wetNight = {
    // 许可全文随代码进包：打包会删注释，所以写成字符串
    license: 'Wet Pixels (rain, light and reflection shaders) - MIT License Copyright (c) 2026 Dead Internet Studios Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.',
    add(bg, cfg) { SCENES[bg] = { ...DEFAULTS, ...cfg }; ready.delete(bg); lanes.clear(); },
    for(st) {
      const next = prepare(st);
      if (next && next !== cur) lanes.clear();
      cur = next;
      return cur ? this : null;
    },
    // 背景里原有的雨、水花换成这里的，避免下两场雨
    hides: (st, key) => { const s = SCENES[st?.def?.bg]; return active(s) && s.hide.includes(key); },

    // 背景画完、人物画之前：压暗 + 路灯、倒影、灯影
    under(g, st, camX, camY, t) {
      buffers();
      const { wall: WALL, road: ROAD, bottom } = cur.scene, W = G.W, H = bottom - ROAD, wallX = wallOffset(st, camX);
      cur.shift = camX - wallX;
      g.save();
      g.globalCompositeOperation = 'multiply';
      g.drawImage(cur.light, wallX, 0, W, 180, 0, 0, W, 180);
      g.restore();

      const A = clear(mirrorA);
      for (let r = 0; r < H; r++) {                      // 路面往下一行，对应墙面往上两行
        const sy = WALL - 1 - 2 * (ROAD + r - WALL) + 8;
        if (sy >= 0) A.drawImage(g.canvas, 0, sy, W, 1, 0, r, W, 1);
      }
      for (const a of st.actors) {
        if (!visible(a) || a.rot) continue;
        const pose = { ghosts: false };
        const [sx] = stampBody(a, camX, camY, pose), foot = Math.round(a.y - camY) - ROAD, lit = lampAt(a);
        A.save();
        A.translate(sx, foot + Math.round((a.z || 0) * 0.6));
        A.scale(1, -0.72);
        A.drawImage(body, -CX, -CY);
        A.globalAlpha = 0.42 * (1 - lit.level);
        A.drawImage(silhouette('#0a0a22'), -CX, -CY);
        A.restore();
      }
      const B = clear(mirrorB);
      for (let r = 0; r < H; r++) {                      // 水面轻晃，越靠近镜头晃得越宽
        const dx = Math.round(1.35 * Math.sin(r * 1.25 + t * 3.1) * (0.35 + r / H) + 0.5 * Math.sin(r * 0.6 - t * 5.3));
        B.drawImage(mirrorA, 0, r, W, 1, dx, r, W, 1);
      }
      B.globalCompositeOperation = 'lighter';              // 水面带一层天光，深色衣服的人站上去才分得清
      B.fillStyle = '#1a2048'; B.fillRect(0, 0, W, H);
      B.globalCompositeOperation = 'destination-in';
      B.drawImage(st.state?.wetNoPools ? cur.flat : cur.wet, camX, 0, W, H, 0, 0, W, H);   // 拿水洼做提示的战斗把 stage.state.wetNoPools 设为真
      g.drawImage(mirrorB, 0, 0, W, H, 0, ROAD, W, H);

      // 路灯在人身后，影子朝镜头这边拉长，并往远离灯的一侧歪
      for (const a of st.actors) {
        if (!visible(a) || a.rot || (a.z || 0) > 12) continue;
        const lit = lampAt(a);
        if (lit.x == null || lit.e < 0.05) continue;
        const [sx] = stampBody(a, camX, camY, { ghosts: false });
        g.save();
        g.beginPath(); g.rect(0, WALL, W, 180 - WALL); g.clip();
        g.globalAlpha = Math.min(0.34, 0.1 + lit.e * 0.5);
        g.transform(1, 0, -Math.max(-0.9, Math.min(0.9, (a.x - lit.x) / 62)), -0.46, sx, Math.round(a.y - camY));
        g.drawImage(silhouette('#0b0820'), -CX, -CY);
        g.restore();
      }
      this.rain(g, camX, t, false);
    },

    // 人物：离灯越远越沉进夜色，朝灯的一侧有一道暖边
    actor(g, a, camX, camY, pose) {
      if (!visible(a) || a.flash > 0) { a.draw(g, camX, camY, pose); return; }
      const [sx, sy] = stampBody(a, camX, camY, pose), lit = lampAt(a), x = sx - CX, y = sy - CY;
      g.drawImage(body, x, y);
      g.save();
      g.globalAlpha = 0.46 * (1 - lit.level);
      g.drawImage(silhouette('#0d0c2a'), x, y);
      if (lit.x != null && lit.e > 0.04) {
        const side = lit.x >= a.x ? 1 : -1, R = clear(rim);
        R.drawImage(body, 0, 0);
        R.globalCompositeOperation = 'destination-out';
        R.drawImage(body, -side, 0);
        R.globalCompositeOperation = 'source-in';
        R.fillStyle = 'rgb(' + cur.scene.lamp.map((v) => Math.round(v * 250)).join(',') + ')'; R.fillRect(0, 0, CW, CH);
        g.globalAlpha = Math.min(0.62, 0.12 + lit.e * 1.1);
        const cut = CY - 8;                              // 腿脚太细，描边会变成乱点，只给上身
        g.drawImage(rim, 0, 0, CW, cut, x, y, CW, cut);
      }
      g.restore();
    },

    over(g, camX, t) { this.rain(g, camX, t, true); },
    // 雨丝、落点和水圈共用一条雨道；经过灯光的雨变暖色。落在人身后的雨先画，不盖住人
    rain(g, camX, t, front) {
      if (noRain || !cur.scene.rain) return;
      const W = G.W, WALL = cur.scene.wall, [cool, mid, hot] = cur.scene.tints;
      g.save();
      for (let k = 0; k < LANES; k++) {
        const depth = (k + 1) / LANES, lo = Math.floor((camX - 40) / WIDTH), hi = Math.ceil((camX + W + 40) / WIDTH);
        for (let i = lo; i <= hi; i++) {
          const d = stream(i, k);
          if ((d.z >= 166) !== front) continue;
          const speed = (150 + 70 * d.w) * (0.75 + 0.5 * depth);
          const phase = d.s * FALL + t * speed, tail = 2 + Math.round(4 * depth);
          // 雨丝
          const head = FALL - (phase % FALL);
          for (let m = 0; m * FALL + head < d.z + tail; m++) {
            const up = m * FALL + head, flight = Math.floor(phase / FALL) + m;
            if (!falls(flight + 1, d)) continue;
            const y = Math.round(d.z - up), wx = d.x + WIND * up, x = Math.round(wx - camX);
            if (x < 0 || x >= W) continue;
            const e = glowAt(wx, y);
            g.globalAlpha = (0.2 + 0.34 * depth) * (1 + 0.5 * e);
            g.fillStyle = e > 0.5 ? hot : e > 0.18 ? mid : cool;
            g.fillRect(x, y - tail, 1, tail);
          }
          // 落点与水圈（只在看得见的路面上）
          if (k < 6 && d.z < 179) {
            const age = (phase % FALL) / FALL, x = Math.round(d.x - camX), y = Math.round(d.z);
            if (!falls(Math.floor(phase / FALL), d) || x < -6 || x > W + 6) continue;
            const e = glowAt(d.x, WALL - 22 + (y - WALL));
            g.fillStyle = e > 0.3 ? hot : cool;
            if (age < 0.14) { g.globalAlpha = 0.5; g.fillRect(x - 1, y - 1, 1, 1); g.fillRect(x + 1, y - 2, 1, 1); }
            if (age > 0.1 && age < 0.8) {
              const r = 2 + Math.round(3 * age);
              g.globalAlpha = 0.34 * (1 - age);
              g.fillRect(x - r, y, 1, 1); g.fillRect(x + r, y, 1, 1);
              g.fillRect(x - r + 1, y + 1, 2 * r - 1, 1);
              if (r > 3) g.fillRect(x - r + 2, y - 1, 2 * r - 3, 1);
            }
          }
        }
      }
      g.restore();
    },
  };
})();
