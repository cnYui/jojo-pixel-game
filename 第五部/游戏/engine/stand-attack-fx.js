// 三部正义和五部冲击的公共攻击演出。各部传入画笔、坐标和原招式进度。
(() => {
  'use strict';

  function mistClaw({ ellipse, stroke }, {
    fromX, fromY, x, y, side, opacity, extension, vertical = 1, colors,
  }) {
    for (let i = 0; i < 6; i++) {
      const t = i / 6, radius = 6 - t * 3;
      const trailX = fromX + (x - fromX) * t + Math.sin(t * 4.6) * side * 8;
      const trailY = fromY + (y - fromY) * t;
      ellipse(trailX - radius, trailY - 3, trailX + radius, trailY + 3, colors[0], opacity * .25);
    }
    ellipse(x - 5, y - 3, x + 5, y + 4, colors[1], opacity * .78);
    for (let i = 0; i < 4; i++) {
      const off = (i - 1.5) * 3;
      const tip = 7 - Math.abs(off) * .35 + extension * (5 - Math.abs(off) * .65);
      stroke([[x + off, y], [x + off + side * 3, y + vertical * 4],
        [x + off + side * 1.5, y + vertical * tip]], colors[2], opacity);
    }
  }

  function waterSpray(dot, { x, y, progress, direction, colors, count = 12, spread = 1 }) {
    const lift = Math.sin(progress * Math.PI);
    for (let i = 0; i < count; i++) {
      const dx = (i / (count - 1) - .5) * (10 + progress * 44) + progress * 9;
      const height = lift * (4 + i % 5 * 2);
      dot(colors[i % 3], x + direction * dx * spread, y - height - i % 4,
        i % 4 ? 1 : 2, i % 3 ? 1 : 2);
    }
  }

  window.JojoStandAttackFx = Object.freeze({ mistClaw, waterSpray });
})();
