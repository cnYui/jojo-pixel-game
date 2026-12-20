// 把日文战斗表现集中在独立模块，避免改动各章伤害表和剧情分支。
'use strict';
(() => {
  const G = window.G;
  const words = () => G.D.jpWords || {};
  const translate = text => {
    if (!text) return text;
    const map = words().translations || {};
    if (map[text]) return map[text];
    for (const key of Object.keys(map).sort((a,b) => b.length-a.length)) text = text.split(key).join(map[key]);
    return text;
  };
  const PART = Number(typeof document !== 'undefined' && document.documentElement?.dataset?.part) || 3;
  const label = (special, actor) => {
    if (!special) return '';
    const skills = words().skills || {}, heroes = words().heroes || {};
    if (PART === 4) {
      const title = special.title === 'jotaro' ? 'p4_jotaro' :
        actor?.cid === 'joseph_old' && special.title === 'joseph' ? 'p4_joseph_old' : special.title;
      return translate(special.skillText || skills[title] || special.name || heroes[actor?.cid] || '');
    }
    if (PART === 3) {
      return translate(special.skillText || skills[special.title] || skills[special.prompt + ':' + actor?.cid] ||
        skills[special.prompt] || skills[special.name] || special.name || heroes[actor?.cid] || '');
    }
    const stand = actor?.standId || actor?.stand?.id || actor?.cid;
    return translate(skills[special.jpSkill] || skills['p5_' + stand] || skills[special.title] ||
      special.skillText || special.name || heroes[actor?.cid] || '');
  };
  const boxed = actor => !!actor?.stand?.atlas?.has('box_rush');
  const fonts = new WeakMap();
  if (PART === 4 && G.D?.ui?.sfx) {
    for (const text of ['呜……', '……呜', '躲开了', '\u55b5——！', '呜呜……', '我讨厌你', '扯！', '啊', '吸', '抓住了', '挣开了！']) {
      if (!G.D.ui.sfx[text]) G.D.ui.sfx[text] = {text, size:16};
    }
  }
  G.jpFx = {
    text: translate,
    skill: label,
    // 无切入的剧情演出也复用同一条名条；只读 UI 时钟，不改动作和战斗时间轴。
    currentSkill: null,
    showSkill(special, actor, dur = .92) {
      const skillText = label(special, actor);
      if (!skillText) return;
      this.currentSkill = {o:{skillText}, t:0, t0:G.clk.ui, dur, edge:'#e8c070',
        run:G.runId, fight:G.world.fight};
    },
    drawCurrentSkill(g) {
      const c = this.currentSkill;
      if (!c) return;
      c.t = G.clk.ui - c.t0;
      if (c.run !== G.runId || c.fight !== G.world.fight || c.t >= c.dur) { this.currentSkill = null; return; }
      if (!G.uifx.cut && !G.uifx.ecut) this.drawSkill(g, c);
    },
    drawSkill(g, c) {
      if (!c.o.skillText || c.t < .12) return;
      const font = this.font(G.f16, c.o.skillText);
      const word = font.bake(c.o.skillText, '#fff2cb', {outline:'#25132c'});
      const scale = Math.min(2, 600 / word.width);
      g.save(); g.globalAlpha *= Math.max(0, Math.min(1, (c.dur-c.t)/.12));
      g.fillStyle = '#231428'; g.fillRect(0,273,640,60);
      g.fillStyle = c.edge || '#e8c070'; g.fillRect(0,273,640,2);
      g.drawImage(word, Math.round(320-word.width*scale/2), Math.round(303-word.height*scale/2), word.width*scale, word.height*scale);
      g.restore();
    },
    font(base, text) {
      const meta = words().font?.[base.size];
      if (!meta || !/[\u30a0-\u30ff]/.test(text)) return base;
      if (!fonts.has(base)) {
        const font = new G.Font(base.size, meta);
        // 日文、拉丁字母和数字全部走独立黑体，中文按键说明仍沿用原字库。
        font.extra = base;
        fonts.set(base, font);
      }
      return fonts.get(base);
    },
    prompt(special, actor) {
      const name = label(special, actor);
      const prompt = translate(special?.prompt || '按 U！');
      return prompt === '按 U！' && name ? '按 U：' + name : prompt;
    },
    rush(spec, actor) {
      return {...spec, word:translate(spec.word), wordInterval:.32,
        ...(boxed(actor) && (!spec.pose || spec.pose === 'rush') ? {pose:'box_rush'} : {})};
    },
    beginRush() {
      // J3 的喊字还没消失时就能进入连打，先收掉旧战斗字，避免两段文字叠在脸上。
      if(G.uifx) G.uifx.words=G.uifx.words.filter(w=>!w.m?.image?.startsWith('ui/jp/'));
    },
    placed(word, actor, options, list) {
      // 第五部的显示时长大于出字间隔；同一来源的新字接替旧字，仍保留单次命中的完整上飘。
      const group=options.rot===-11&&options.scale===.7?'hit':options.rot===-8&&options.scale===.8?'rush':null;
      if(!group) {
        // 终结重击和 J3 喊字接替先前的小字，避免重击定格时两层文字相压。
        if(word.m?.image?.startsWith('ui/jp/'))for(let i=list.length-2;i>=0;i--)if(list[i].jpGroup)list.splice(i,1);
        return;
      }
      word.jpGroup=group;word.jpActor=actor;
      if(group==='rush' && words().rushSfx?.[word.word])word.m=words().rushSfx[word.word];
      for(let i=list.length-2;i>=0;i--)if(list[i].jpGroup===group&&(group==='hit'||list[i].jpActor===actor))list.splice(i,1);
    },
    hitWord(c, att, target, move) {
      if (!c?.data || !att || move.airBomb) return;
      const finisher = move.fxHit === 'finisher';
      if (finisher && G.uifx) {
        // 终结命中也要收掉剧情手动喊字；有自带终结字时只保留本次刚生成的那张。
        const current = move.word && G.uifx.words.slice().reverse().find(w => w.word === translate(move.word) && w.t === 0);
        G.uifx.words = G.uifx.words.filter(w => !w.m?.image?.startsWith('ui/jp/') || w === current);
      }
      if (move.word) return;
      const time = G.clk.ui;
      if (!finisher && time < (c.data.jpNextWord || 0)) return;
      c.data.jpNextWord = time + .29;
      const sid = att.standId || att.stand?.id;
      const key = (sid || '').includes('thehand') && (move.stand === 'erase' || move.slot === 'fin' || move.slot === 'special') ? 'ガオン' :
        sid === 'magred' || move.fire ? 'ゴオッ' : sid === 'hermit' || sid === 'hiero' && move.root ? 'ギュルッ' :
        sid === 'chariot' || /slash|rapier/.test(move.sfxHit || '') ? 'ズバッ' :
        sid === 'heavensdoor' || sid === 'echoes2' ? 'シュバッ' :
        sid === 'fool' || sid === 'hiero' || sid === 'echoes1' || move.slot === 'shot' || move.melee === false || /^(gem|bullet)$/.test(move.kind || '') ? 'ズガッ' : 'バキィ';
      G.uifx.sfx(key, target, {dx:target.facing*-12,dy:6,rot:-11,drift:[7,-14],scale:.7,dur:.5});
    },
  };
})();
