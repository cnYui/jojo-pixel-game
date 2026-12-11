// 雾团三帧用同一套 16×12 像素格和冷色调，实际浓雾范围由战斗配置传入。
'use strict';
(function () {
  const G = window.G;
  const palette = { S: '#46636e', T: '#73949f', L: '#b2cbd1', H: '#ebf4ef' };
  const frames = [
  [
    "................",
    ".........SS.....",
    ".......SSTTS....",
    "....SSSTTLLTS...",
    "..SSTTLLLTTTSS..",
    ".STTLLTTTLLTTS..",
    "STTLTTTLLLLTTS..",
    ".SSTTLLLTTHHS...",
    "...SSTTTTTTS....",
    ".....SSSSS......",
    "................",
    "................"
  ],
  [
    "................",
    "......SS....S...",
    ".....STTS..STS..",
    "...SSTLLTSSSTTS.",
    "..STLLTTTLTTLLTS",
    ".STTLTTLLLTLLTS.",
    "STTLLLTTTLLLLTSS",
    ".SSTTTTLLTHHTTS.",
    "...SSTTTTTTSS...",
    "......SSSS......",
    "................",
    "................"
  ],
  [
    "........S.......",
    ".......STS......",
    ".....SSTTS..SS..",
    "...SSTLLTSSSTTS.",
    "..STTLTTLTTLLTS.",
    ".STTLLTLLTTLLTSS",
    "STTLLTTTLLLHTTS.",
    ".SSTTTTLLHHTSS..",
    "...SSTTTTTSS....",
    ".....SSSSS......",
    "................",
    "................"
  ]
];
  function puff(P, x, y, i, alpha, scale = 1) {
    const px = G.px;
    const cells = frames[i % frames.length];
    cells.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const color = palette[row[dx]];
        if (color) px.rect(P, x + dx * scale, y + dy * scale, scale, scale, color, alpha);
      }
    });
  }
  function draw(P, c, banks, skull) {
    const px = G.px, cx = G.cam.x || 0, cy = G.cam.y || 0;
    const frame = Math.floor(c.t * 9);
    for (const h of banks) {
      const x = Math.round(h.x - cx), y = Math.round(h.y - cy);
      px.ellipse(P, x - h.rx, y - h.ry, x + h.rx, y + h.ry,
        '#789aab', '#bad3d9', 1, .32);
      [1, 2, 1, 2, 1].forEach((scale, i) => {
        puff(P, x - 44 + i * 18 + Math.round(Math.sin(c.t * 4 + i) * 4),
          y - 4 - (i % 2) * 11, (frame + i) % 3, .38, scale);
      });
    }
    const grab = c.data.justiceGrab;
    const p = c.player, x = p.x - cx, feet = p.y - cy, y = feet - (p.z || 0);
    const exposure = c.data.justiceExposure / 1.65;
    if (exposure > .1) {
      px.rect(P, x - 12, feet - 44, 24, 4, '#172832');
      px.rect(P, x - 11, feet - 43, Math.round(22 * exposure), 2,
        exposure > .72 ? '#f7f1dc' : '#aacdd6');
    }
    if (grab) {
      const tx = skull[0] + 10 - cx, ty = skull[1] + 14 - cy;
      const open = grab.t < .51 ? 11 : 6;
      [-1, 1].forEach(side => {
        const hand = x + open * side;
        px.lines(P, [[tx + side * 8, ty], [hand - 16 * side, ty + 18], [hand, y - 21]],
          '#e2f1ed', .9, 2);
        puff(P, hand - 8, y - 27, frame % 3, .9);
      });
    }
    const impact = c.t - c.data.justiceSlamAt;
    if (impact >= 0 && impact < .29) {
      const width = 9 + Math.round(impact * 92);
      px.ellipse(P, x - width, feet - 4, x + width, feet + 5, null, '#e7ebe0', 2, 1 - impact * 3);
      [-1, 1].forEach(side => puff(P, x + side * width - 8, feet - 10, frame % 3, 1 - impact * 3));
    }
  }
  G.justiceMist = { draw };
})();
