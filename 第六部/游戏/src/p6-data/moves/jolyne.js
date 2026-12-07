// 徐伦（石之自由）和 F・F 助攻的数值；连招帧数在 art/characters/jolyne-motion/stand/ora-combat.js。
window.P6_JOLYNE_MOVES = Object.freeze({
  punchDamage: Object.freeze({ j1: 9, j2: 10, j3: 11, rush: 3, fin: 15, uRush: 4, uFin: 12 }),
  thread: Object.freeze({ damage: 18, depth: 29, cooldown: .76 }),
  special: Object.freeze({ cooldown: 2.2, invulnerable: .48 }),
  // 助攻各时间点是毫秒。
  assist: Object.freeze({ damage: 12, depth: 23, aim: 145, fire: 180, hit: 340, leave: 460, end: 640 }),
});
