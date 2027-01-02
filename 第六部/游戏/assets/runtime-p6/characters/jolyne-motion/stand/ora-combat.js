// 第三部 jojo_p3_sync/engine/moves.js 的 SP_J1–3、SP_FIN、spJotaro，
// 以及 engine/combat.js 的接续与连打规则。预览只推进原动作的逻辑时序。
(function () {
  'use strict';

  const frameMs = 1000 / 60;
  const inputKeepFrames = 18;
  const idleBufferFrames = 7.2;
  const linkBufferFrames = 12;
  const linkStartAfterActive = 2;
  const rushEntryAfterActive = 15;

  function move(durationFrames, activeFrames, strikeFrames, cancelFrames, linkFrames) {
    return Object.freeze({
      durationFrames,
      durationMs: durationFrames * frameMs,
      activeFrames: Object.freeze(activeFrames),
      strikeFrames: Object.freeze(strikeFrames),
      cancelFrames,
      linkFrames
    });
  }

  const rush = Object.freeze({
    firstStrikeFrame: 1,
    tickFrames: 4,
    sustainFrames: 12,
    maxFrames: 90,
    cooldownFrames: 30
  });
  const ultimate = Object.freeze({
    introFrames: 56,
    dashFrames: 8,
    rushFrames: 60,
    finFrames: 27,
    tickFrames: 12
  });
  const ultimateRushStrikes = [];
  for (let frame = 0; frame < ultimate.rushFrames; frame += ultimate.tickFrames) {
    ultimateRushStrikes.push(frame);
  }
  const moves = Object.freeze({
    j1: move(20, [6, 10], [6], 10, 10),
    j2: move(20, [6, 10], [6], 10, 10),
    j3: move(29, [9, 13], [9], 13),
    fin: move(34, [6, 10], [6], 10),
    uIntro: move(ultimate.introFrames, [], []),
    uDash: move(ultimate.dashFrames, [], []),
    uRush: move(ultimate.rushFrames, [0, ultimate.rushFrames], ultimateRushStrikes),
    uFin: move(ultimate.finFrames, [0, 1], [0])
  });
  const links = { j1: 'j2', j2: 'j3' };
  const specialNext = { uIntro: 'uDash', uDash: 'uRush', uRush: 'uFin', uFin: 'idle' };
  // 不用 Object.hasOwn：Chrome 93 才有，233 和小红书的旧版内核上徐伦一连打就会报错
  const isSpecial = s => Object.prototype.hasOwnProperty.call(specialNext, s);
  const stages = { j1: 1, j2: 2, j3: 3, rush: 3, fin: 3 };

  function create({ onStrike = () => {} } = {}) {
    let state;
    let worldFrame;
    let elapsedFrames;
    let phaseStart;
    let strikeIndex;
    let attacks;
    let lastAttack;
    let specialPressed;
    let rushRequested;
    let rushUntil;
    let rushReady;
    let revision = 0;

    function reset() {
      revision++;
      state = 'idle';
      worldFrame = 0;
      elapsedFrames = 0;
      phaseStart = 0;
      strikeIndex = 0;
      attacks = [];
      lastAttack = -Infinity;
      specialPressed = -Infinity;
      rushRequested = false;
      rushUntil = 0;
      rushReady = 0;
    }

    function strike() {
      onStrike({ id: state, atMs: worldFrame * frameMs, index: strikeIndex++ });
    }

    function enter(id) {
      state = id;
      phaseStart = worldFrame;
      strikeIndex = 0;
      rushRequested = false;
      if (id === 'rush') rushUntil = rush.sustainFrames;
      if (moves[id]?.strikeFrames[0] === 0) strike();
    }

    function takeAttack(windowFrames) {
      const index = attacks.findIndex(frame => worldFrame - frame <= windowFrames);
      if (index < 0) return false;
      attacks.splice(index, 1);
      return true;
    }

    function press() {
      lastAttack = worldFrame;
      attacks.push(worldFrame);
      if (state === 'idle' && takeAttack(idleBufferFrames)) enter('j1');
    }

    function canSpecial() {
      if (isSpecial(state)) return false;
      const cancel = moves[state]?.cancelFrames ?? 0;
      return worldFrame - phaseStart >= cancel;
    }

    function beginSpecial() {
      specialPressed = -Infinity;
      if (state === 'rush') rushReady = worldFrame + rush.cooldownFrames;
      enter('uIntro');
    }

    function special() {
      if (isSpecial(state)) return;
      if (canSpecial()) beginSpecial();
      else specialPressed = worldFrame;
    }

    function tick() {
      const started = revision;
      attacks = attacks.filter(frame => worldFrame - frame <= inputKeepFrames);
      if (worldFrame - specialPressed <= idleBufferFrames && canSpecial()) {
        beginSpecial();
        return;
      }
      if (state === 'idle') {
        if (takeAttack(idleBufferFrames)) enter('j1');
        return;
      }

      const time = worldFrame - phaseStart;
      if (state === 'rush') {
        if (takeAttack(linkBufferFrames)) rushUntil = time + rush.sustainFrames;
        if (time === rush.firstStrikeFrame || time % rush.tickFrames === 0) strike();
        // 命中回调可能已经结束战斗并 reset；旧连击不能再进入收尾或补打下一帧。
        if (revision !== started) return;
        if (time >= Math.min(rushUntil, rush.maxFrames)) {
          rushReady = worldFrame + rush.cooldownFrames;
          enter('fin');
        }
        return;
      }

      const motion = moves[state];
      if (motion.strikeFrames.includes(time)) strike();
      if (revision !== started) return;
      if (isSpecial(state)) {
        if (time >= motion.durationFrames) enter(specialNext[state]);
        return;
      }
      if (links[state] && time >= motion.linkFrames &&
          lastAttack >= phaseStart + motion.activeFrames[0] + linkStartAfterActive &&
          takeAttack(linkBufferFrames)) {
        enter(links[state]);
        return;
      }
      if (state === 'j3') {
        const pressAge = lastAttack - phaseStart;
        if (pressAge >= motion.activeFrames[0] && pressAge <= motion.activeFrames[1] + rushEntryAfterActive &&
            attacks.length) rushRequested = true;
        if (time >= motion.durationFrames && rushRequested && worldFrame >= rushReady) {
          takeAttack(inputKeepFrames);
          enter('rush');
          return;
        }
      }
      if (time >= motion.durationFrames) enter('idle');
    }

    function advance(elapsedMs) {
      if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return;
      elapsedFrames += elapsedMs / frameMs;
      const end = Math.floor(elapsedFrames + 1e-8);
      const started = revision;
      while (worldFrame < end && revision === started) {
        if (state === 'idle' && !attacks.length) {
          worldFrame = end;
          break;
        }
        worldFrame++;
        tick();
      }
    }

    function read() {
      return {
        id: state,
        timeMs: state === 'idle' ? 0 : (worldFrame - phaseStart) * frameMs,
        stage: stages[state] ?? 0
      };
    }

    reset();
    return Object.freeze({ press, special, advance, read, reset });
  }

  window.P6_ORA_COMBAT = Object.freeze({ create, frameMs, moves, rush, ultimate });
}());
