// 第三到第六部共用。各作独立发包，四份运行时文件保持一致。
(() => {
  'use strict';

  // 时间、骨盆后移和下沉、胸背角、颈部角、大腿角、小腿角、离地高度。
  // 位移用第三部承太郎 54 像素的身高为基准，实际长度取本角色的待机贴图。
  const clips = {
    hurt: [
      [0, 0, 0, 0, 0, 0, 0, 0],
      [34, -.8, 1.1, -11, -7, 0, 0, 0],
      [82, -2.3, 1.9, -24, -3, 0, 0, 0],
      [150, -1.3, 1.1, -11, 3, 0, 0, 0],
      [240, 0, 0, 0, 0, 0, 0, 0],
    ],
    down: [
      [0, 0, 0, 0, 0, 0, 0, 0],
      [40, -2.3, -.4, -23, -7, -23, 18, 0],
      [110, -6.3, -.7, -45, -4, -58, -24, 5],
      [185, -9.1, 3.7, -60, 3, -79, -39, 2],
      [255, -11.2, 11, -68, 3, -106, -53, 0],
      [410, -12, 8.2, -88, 3, -106, -75, 0],
    ],
  };
  const landing = 255;
  const duration = action => clips[action].at(-1)[0];
  const clamp = (number, min, max) => Math.min(max, Math.max(min, number));
  const radians = angle => angle * Math.PI / 180;

  function sample(action, ms) {
    const keys = clips[action];
    const index = keys.findIndex(key => ms < key[0]);
    if (index < 0) return keys.at(-1).slice(1);
    const a = keys[index - 1], b = keys[index];
    const ratio = (ms - a[0]) / (b[0] - a[0]);
    const t = action === 'hurt' ? ratio * ratio * (3 - 2 * ratio) : ratio;
    return a.slice(1).map((v, i) => v + (b[i + 1] - v) * t);
  }

  function canvas(width, height, read = false) {
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    const ctx = image.getContext('2d', { willReadFrequently: read });
    ctx.imageSmoothingEnabled = false;
    return ctx;
  }

  const sheets = new WeakMap();
  function bind(image, { sx, sy, width, height, px, py, flip, grain = 1 }, compact) {
    let bindings = sheets.get(image);
    if (!bindings) sheets.set(image, bindings = new Map());
    const key = [sx, sy, width, height, px, py, !!flip, compact, grain].join('/');
    if (bindings.has(key)) return bindings.get(key);

    const source = canvas(width, height, true);
    if (flip) {
      source.translate(width, 0);
      source.scale(-1, 1);
      px = width - px;
    }
    source.drawImage(image, sx, sy, width, height, 0, 0, width, height);
    const pixels = new Uint32Array(source.getImageData(0, 0, width, height).data.buffer);
    let left = width, right = 0, top = height, bottom = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!(pixels[y * width + x] >>> 24)) continue;
        left = Math.min(left, x); right = Math.max(right, x + 1);
        top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
      }
    }
    if (top >= bottom) {
      bindings.set(key, null);
      return null;
    }

    const size = bottom - top;
    const cx = clamp(px, left + (right - left) * .38, right - (right - left) * .38);
    const rig = { grain, pixels, width, height, px, py, cx, cy: top + size * .67, size, bottom,
      left, right, top, compact: compact || right - left > size * .82 || size < 18 * grain, frames: new Map() };
    bindings.set(key, rig);
    return rig;
  }

  function turn(x, y, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [x * c - y * s, x * s + y * c];
  }

  function transfer([x, y], [ox, oy], [tx, ty], angle) {
    const [dx, dy] = turn(x - ox, y - oy, angle);
    return [tx + dx, ty + dy];
  }

  function mesh(rig, action, ms) {
    const { cx, cy, top, bottom, left, right, size, compact } = rig;
    const [retreat, sink, back, neck, thigh, shin, lift] = sample(action, ms);
    const factor = size / 54, tilt = radians(back), nod = radians(back + neck);
    const hip = [cx, cy], moved = [cx + retreat * factor, cy + sink * factor];
    const collar = [cx, top + .40 * size];
    const movedCollar = transfer(collar, hip, moved, tilt);
    if (compact) {
      // 动物、小型与宽体角色有整体重心和中轴，沿用回摆、腾空和着地的时点。
      const origin = [cx, top + .58 * size];
      const target = [cx + retreat * factor, origin[1] + sink * factor];
      return { bands: [top, bottom].map(y => ({
        y, left: transfer([left, y], origin, target, tilt),
        right: transfer([right, y], origin, target, tilt),
      })), lift: lift * factor };
    }

    const kneeY = top + .81 * size, ankleY = top + .94 * size;
    const thighLength = kneeY - cy, shinLength = ankleY - kneeY;
    let knee, ankle;
    if (action === 'hurt') {
      // 普通受击的踝和鞋底留在原位。解算膝点吸收躯干下沉。
      ankle = [cx, ankleY];
      const dx = ankle[0] - moved[0], dy = ankle[1] - moved[1];
      const d = Math.max(.01, Math.hypot(dx, dy));
      const along = clamp((thighLength ** 2 - shinLength ** 2 + d ** 2) / (2 * d), 0, thighLength);
      const kneeForward = Math.sqrt(Math.max(0, thighLength ** 2 - along ** 2));
      knee = [moved[0] + (dx * along + dy * kneeForward) / d, moved[1] + (dy * along - dx * kneeForward) / d];
    } else {
      const [kx, ky] = turn(0, thighLength, radians(thigh));
      knee = [moved[0] + kx, moved[1] + ky];
      const [ax, ay] = turn(0, shinLength, radians(shin));
      ankle = [knee[0] + ax, knee[1] + ay];
    }
    const thighAngle = Math.atan2(moved[0] - knee[0], knee[1] - moved[1]);
    const shinAngle = Math.atan2(knee[0] - ankle[0], ankle[1] - knee[1]);
    const footAngle = action === 'hurt' ? 0 : radians(shin * .84);
    const sole = transfer([cx, bottom], [cx, ankleY], ankle, footAngle);
    const band = (y, center, angle) => {
      const points = [[left, y], [right, y]].map(p => transfer(p, [cx, y], center, angle));
      return { y, left: points[0], right: points[1] };
    };
    return { bands: [
      band(top, transfer([cx, top], collar, movedCollar, nod), nod),
      band(collar[1], movedCollar, tilt),
      band(cy, moved, (tilt + thighAngle) / 2),
      band(kneeY, knee, (thighAngle + shinAngle) / 2),
      band(ankleY, ankle, footAngle),
      band(bottom, sole, footAngle),
    ], lift: lift * factor };
  }

  // 逐像素反查三角形，旋转后仍取原画的最近邻色，关节接缝不会被 Canvas 抗锯齿冲淡。
  function triangle(out, width, height, rig, start, end, alternate, ox, oy) {
    const target = alternate ? [start.right, end.left, end.right] : [start.left, start.right, end.left];
    const [a, b, c] = target;
    const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - a[0], vy = c[1] - a[1];
    const area = ux * vy - uy * vx;
    if (Math.abs(area) < .0001) return;
    const lx = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) - ox));
    const rx = Math.min(width, Math.ceil(Math.max(a[0], b[0], c[0]) - ox));
    const ty = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) - oy));
    const by = Math.min(height, Math.ceil(Math.max(a[1], b[1], c[1]) - oy));
    for (let y = ty; y < by; y++) {
      const dy = y + .5 + oy - a[1];
      for (let x = lx; x < rx; x++) {
        const dx = x + .5 + ox - a[0];
        const u = (dx * vy - dy * vx) / area, v = (ux * dy - uy * dx) / area;
        if (u < -.0001 || v < -.0001 || u + v > 1.0001) continue;
        const sx = Math.floor(rig.left + (rig.right - rig.left) * (alternate ? 1 - u : u));
        const sy = Math.floor(start.y + (end.y - start.y) * (alternate ? u + v : v));
        if (sx < rig.left || sx >= rig.right || sy < start.y || sy >= end.y) continue;
        const pixel = rig.pixels[sy * rig.width + sx];
        if (pixel >>> 24) out[y * width + x] = pixel;
      }
    }
  }

  function frameFor(rig, action, ms) {
    const key = action + ':' + ms;
    if (rig.frames.has(key)) return rig.frames.get(key);
    const { bands, lift } = mesh(rig, action, ms);
    const vertices = bands.flatMap(band => [band.left, band.right]);
    const x = Math.floor(Math.min(...vertices.map(v => v[0])));
    const y = Math.floor(Math.min(...vertices.map(v => v[1])));
    const w = Math.ceil(Math.max(...vertices.map(v => v[0]))) - x;
    const h = Math.ceil(Math.max(...vertices.map(v => v[1]))) - y;
    const ctx = canvas(w, h);
    const data = ctx.createImageData(w, h), pixels = new Uint32Array(data.data.buffer);
    // 倒地后腿在躯干前，头和躯干覆盖被投到后侧的衣摆。
    for (let i = bands.length - 2; i >= 0; i--) {
      triangle(pixels, w, h, rig, bands[i], bands[i + 1], false, x, y);
      triangle(pixels, w, h, rig, bands[i], bands[i + 1], true, x, y);
    }
    // 手绘图只有二十几行，关节弯折处容易裂开一行，用旁边的像素补上；放倒以后裂缝是竖的
    if (rig.grain < 1) for (let i = w; i < w * (h - 1); i++) {
      if (pixels[i] >>> 24) continue;
      if (pixels[i - w] >>> 24 && pixels[i + w] >>> 24) pixels[i] = pixels[i - w];
      else if (action === 'down' && i % w && pixels[i - 1] >>> 24 && pixels[i + 1] >>> 24) pixels[i] = pixels[i - 1];
    }
    ctx.putImageData(data, 0, 0);
    let sole = h;
    while (sole > 0 && !pixels.subarray((sole - 1) * w, sole * w).some(pixel => pixel >>> 24)) sole--;
    const result = { data: ctx.canvas, x: x - rig.px,
      y: action === 'hurt' ? y - rig.py : rig.bottom - rig.py - sole, lift };
    rig.frames.set(key, result);
    return result;
  }

  let effect;
  function colored(image, color) {
    effect ||= canvas(1, 1);
    effect.canvas.width = image.width;
    effect.canvas.height = image.height;
    effect.drawImage(image, 0, 0);
    effect.globalCompositeOperation = 'source-in';
    effect.fillStyle = color;
    effect.fillRect(0, 0, image.width, image.height);
    return effect.canvas;
  }

  function draw(ctx, image, cell, pose) {
    if (!image || !clips[pose.action]) return false;
    const rig = bind(image, cell, !!pose.compact);
    if (!rig) return false;
    const end = duration(pose.action);
    const age = clamp(pose.ms || 0, 0, end);
    // 命中和落地关键帧单独保留；中间帧以 60 Hz 存图，避免同时受击时每次重算。
    const ms = age === end || age === landing ? age : Math.floor(age * .06) / .06;
    const frame = frameFor(rig, pose.action, ms);
    const { scale = 1, facing = 1, alpha = 1, rot = 0 } = pose;
    const dy = frame.y - (pose.airborne ? 0 : Math.round(frame.lift));
    ctx.save();
    ctx.globalAlpha *= clamp(alpha * (pose.dither ?? 1), 0, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(pose.x), Math.round(pose.y));
    if (rot) ctx.rotate(rot);
    ctx.scale((facing < 0 ? -1 : 1) * scale, scale);
    const stroke = pose.outline || pose.rim;
    if (stroke) {
      const ring = colored(frame.data, stroke);
      for (const [dx, dy2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.drawImage(ring, frame.x + dx, dy + dy2);
    }
    ctx.drawImage(pose.sil ? colored(frame.data, pose.sil) : frame.data, frame.x, dy);
    if (!pose.sil) {
      const opacity = ctx.globalAlpha;
      const overlays = [[pose.backlit?.dark || '#221830', pose.backlit && (pose.backlit.k ?? .45)],
        [pose.tint?.color, pose.tint?.k], ['#ffffff', pose.flash]];
      for (const [color, strength] of overlays) if (color && strength > 0) {
        ctx.globalAlpha = opacity * Math.min(1, strength);
        ctx.drawImage(colored(frame.data, color), frame.x, dy);
      }
    }
    ctx.restore();
    return true;
  }

  const compactActors = new Set(['iggy', 'petshop', 'coco', 'cocojumbo', 'rat', 'rat_a', 'rat_b', 'bug-eaten', 'towergray',
    'thefool', 'fool', 'harvest', 'aqua', 'aqua_necklace', 'dg-yo-yo-ma', 'ff-wetland', 'bohemian-shadow']);
  // 经现有图集选择器取当前造型和显示倍率，支持剧情皮肤与新旧本体。
  function drawCombatActor(context, actor, x, y, options) {
    const atlas = actor.atlasFor(actor.idleAnim);
    if (actor.team === 'object' || atlas.type !== 'char' || actor.frozen != null) return false;
    let action = actor.anim;
    let ms;
    let airborne = actor.z > .5;
    if (action === 'hurt' && actor._hitFlight != null) {
      action = 'down';
      ms = 40 + (landing - 40) * actor._hitFlight;
      airborne = true;
    } else if (action === 'hurt' && actor.state === 'launched' && actor._launch) {
      const { t, dur } = actor._launch;
      action = 'down';
      ms = 40 + (landing - 40) * Math.min(1, t / dur);
      airborne = true;
    } else if (action === 'hurt' && actor.state === 'hurt' && actor._heavyDown) {
      action = 'down';
      ms = 40 + (landing - 40) * Math.min(1, actor.stateT / actor._hurtDur);
    } else if (action === 'hurt' && (actor.state === 'hurt' || actor.state === 'broken' || actor.dead)) {
      const seconds = Math.min(.24, Math.max(.10, actor._hurtDur || .24));
      ms = 34 + (duration(action) - 34) * actor.animT / seconds;
    } else if (action === 'down' && (actor.state === 'down' || actor.dead)) {
      ms = (actor._hitLanded ? landing : 25) + actor.animT * 1000;
    } else return false;

    let drawn = false;
    // 手绘图已经是屏幕上的实际大小，按它相对原图的比例换算“太矮就整体后仰”的门槛
    const art = window.G.gait?.hitSource?.(actor);
    (art ? art.atlas : atlas).draw({
      captureHitSource(image, cell, offsetX, offsetY, scale) {
        drawn = draw(context, image, art ? { ...cell, grain: .52 } : cell, {
          ...options, action, ms, airborne, x: x + (options.flip ? -offsetX : offsetX), y: y + offsetY,
          scale, facing: options.flip ? -1 : 1, compact: compactActors.has(actor.cid) || (actor.fly && actor.pivotMode === 'center'),
        });
      },
    }, art ? 'stand' : actor.idleAnim, 0, 0, 0, art ? { scale: options.scale / art.spec.scale } : { scale: options.scale, skin: options.skin });
    return drawn;
  }

  window.JOJO_HIT_REACTIONS = Object.freeze({
    draw, drawCombatActor, duration, compact: id => compactActors.has(id),
  });
})();
