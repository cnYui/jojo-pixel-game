// 纯展示：时钟、去留和吸收值都由战斗快照决定，不保存上帧对象或推断技能。
(function (root) {
  'use strict';
  const finite = Number.isFinite;
  const TILE = 12, GAP = 2, STEP = TILE + GAP, BOB = 2, CLEAR = 6;
  const rect = r => r && [r.x, r.y, r.w, r.h].every(finite) && r.w > 0 && r.h > 0;
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y;

  function opacity(ageMs) {
    return finite(ageMs) && ageMs >= 0 && ageMs < 3000
      ? 0.60 * Math.min(1, (3000 - ageMs) / 400) : 0;
  }

  // 只在启动处调用一次。图像尚未解码时画面可跳过提示，白条永远不等它。
  function loadSheet() {
    const src = root.JOJO_STATUS_ICONS?.src;
    if (!src || !root.Image) return null;
    const im = new root.Image();
    im.src = src;
    return im;
  }

  // 用整组浮动包络而不是当帧像素判交，避免碰到头顶小血条或文字时来回跳边。
  function locate(head, count) {
    const { x, y, width = 320, height = 180 } = head;
    if (![x, y, width, height].every(finite) || x < 0 || x > width || y < 0 || y > height) return;
    const blocks = Array.isArray(head.avoid) ? head.avoid.filter(rect) : [];
    blocks.push(rect(head.body) ? head.body : { x: x - 10, y, w: 20, h: 38 });
    for (let cols = Math.min(3, count); cols > 0; --cols) {
      const rows = Math.ceil(count / cols);
      const w = cols * STEP - GAP, h = rows * STEP - GAP + 2 * BOB;
      const maxX = Math.floor(width - w), maxY = Math.floor(height - h);
      if (maxX < 0 || maxY < 0) continue;
      const cx = Math.round(x) - w / 2;
      const top = Math.round(y) - CLEAR + BOB - h;
      const xs = new Set(), ys = new Set();
      const addX = v => xs.add(Math.max(0, Math.min(maxX, v)));
      const addY = v => ys.add(Math.max(0, Math.min(maxY, v)));
      addX(cx);
      addY(top);
      // 外框按半开区间；只枚举障碍边缘附近的位置，不扫描整张屏幕。
      for (const b of blocks) {
        addX(Math.floor(b.x) - w - GAP);
        addX(Math.ceil(b.x + b.w) + GAP);
        addY(Math.floor(b.y) - h - GAP);
        addY(Math.ceil(b.y + b.h) + GAP);
      }
      let best, score = Infinity;
      for (const left of xs) for (const up of ys) {
        const dx = left - cx, dy = up - top;
        // 太远时宁可略过，不把提示放到别的单位头上。
        if (Math.abs(dx) > w / 2 + 44 || Math.abs(dy) > h + 28) continue;
        const wrongSide = head.flank === 'left' ? dx > 0 : dx < 0;
        const cost = dx * dx + dy * dy + (wrongSide ? 0.1 : 0);
        if (cost >= score) continue;
        const box = { x: left, y: up, w, h };
        if (blocks.some(b => hit(box, b))) continue;
        score = cost;
        best = { cols, box };
      }
      if (best) return best;
    }
  }

  function layout(snapshot, head) {
    const ids = root.JOJO_STATUS_ICONS?.ids;
    if (!head || !Array.isArray(ids) || !Array.isArray(snapshot?.icons)) return null;
    const live = new Map();
    for (const icon of snapshot.icons) {
      if (!icon || !finite(icon.ageMs) || icon.ageMs < 0 || !ids.includes(icon.id)) continue;
      if (icon.id === 'shield' && !(snapshot.shieldHp > 0)) continue;
      // 正常快照已合并；意外的重复来源也不允许把较早的展示时钟刷新。
      live.set(icon.id, Math.max(live.get(icon.id) ?? 0, icon.ageMs));
    }
    const items = Array.from(live).filter(([, age]) => opacity(age) > 0);
    if (!items.length) return null;
    const pos = locate(head, items.length);
    if (!pos) return null;
    const { cols, box } = pos;
    const icons = [];
    for (let i = 0; i < items.length; ++i) {
      const [id, age] = items[i];
      const row = Math.floor(i / cols), col = i % cols;
      const n = Math.min(cols, items.length - row * cols);
      const x = box.x + (cols - n) * STEP / 2 + col * STEP;
      const bob = Math.round(Math.sin(age * Math.PI * 2 / 1100 + i * 0.9) * 1.5);
      let y = box.y + box.h - BOB - TILE - row * STEP + bob;
      // 末排居中，可能跨下排两列；浮动振幅不能吃掉 2px 行距。
      for (let j = Math.max(0, (row - 1) * cols); j < row * cols; ++j) {
        if (Math.abs(x - icons[j].x) < STEP) y = Math.min(y, icons[j].y - STEP);
      }
      icons.push({ id, sx: ids.indexOf(id) * TILE, x, y, alpha: opacity(age) });
    }
    return { box, icons };
  }

  // head/avoid 用 320 层的屏幕逻辑像素；若目标为 640 层，仅在最后一步放大。
  function drawIcons(g, snapshot, head, sheet) {
    if (!sheet || sheet.complete === false ||
        (sheet.naturalWidth ?? sheet.width) !== 120 || (sheet.naturalHeight ?? sheet.height) !== 12) return null;
    const plan = layout(snapshot, head);
    if (!plan) return null;
    const u = head.unit === 2 ? 2 : 1;
    g.save();
    try {
      g.globalCompositeOperation = 'source-over';
      g.imageSmoothingEnabled = false;
      for (const icon of plan.icons) {
        g.globalAlpha = icon.alpha;
        g.drawImage(sheet, icon.sx, 0, TILE, TILE, icon.x * u, icon.y * u, TILE * u, TILE * u);
      }
    } finally {
      g.restore();
    }
    return plan;
  }

  // 血槽输入按原 HUD 的实际像素；沿上框单独铺白，不裁入剩余 HP 或白色掉血残条。
  function shieldRect(snapshot, bar) {
    if (!rect(bar) || !finite(snapshot?.shieldHp) || !finite(snapshot.maxHp) ||
        snapshot.shieldHp <= 0 || snapshot.maxHp <= 0) return null;
    const width = Math.round(bar.w);
    if (width < 1) return null;
    const w = Math.max(1, Math.round(width * Math.min(1, snapshot.shieldHp / snapshot.maxHp)));
    const h = bar.h >= 6 ? 2 : 1;
    return { x: Math.round(bar.x) + (bar.rtl ? width - w : 0),
      y: Math.max(0, Math.round(bar.y) - h), w, h };
  }

  function drawShield(g, snapshot, bar) {
    const r = shieldRect(snapshot, bar);
    if (!r) return null;
    g.save();
    try {
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
      g.fillStyle = '#fff';
      g.fillRect(r.x, r.y, r.w, r.h);
    } finally {
      g.restore();
    }
    return r;
  }

  root.StatusView = Object.freeze({ loadSheet, opacity, layout, drawIcons, shieldRect, drawShield });
})(globalThis);
