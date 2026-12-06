// p4_ch7.js 按顺序拆成 3 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).p4_ch7 || (window.JOJO_PARTS.p4_ch7 = { links: [] });
  const {
    G, T, P4, F, now, NAME_TOP, cid, anc, focus, snapTo, lieDown, getUp,
  } = P;

  // ================================================================ 节拍 7–8 几天后，裁缝店：纽扣、登记簿、白光、枯萎穿心攻击
  async function beatTailor(S) {
    const p = S.player;
    S.party(['jotaro4', 'koichi'], { leader: 'jotaro4' });
    S.leadable('koichi', false, { msg: '康一：「承太郎先生，拜托了……」' });
    const cf = anc('tailor_shop', 'counter_front', [272, 160]), led = anc('tailor_shop', 'ledger', [240, 98]);
    const doorIn = anc('tailor_shop', 'door_in', [25, 140]), blast = anc('tailor_shop', 'blast', [250, 154]);
    await S.setStage('tailor_ch7', { x: cf[0] - 40, y: 160, facing: 1, music: 'tension', fade: false });
    S.state('after', 0);
    const ko = S.actor('koichi');
    if (ko) { ko.follow = null; Object.assign(ko, { x: cf[0] - 70, y: 164, facing: 1 }); }
    const tl = S.spawn('tailor', anc('tailor_shop', 'counter', [272, 146])[0] + 10, 148, { id: 'tailor', facing: -1 });
    snapTo({ x: cf[0] - 30 });
    await S.title('days_later', { y: 110 });
    await S.fadeIn(0.5);
    S.location('tailor', { y: NAME_TOP });
    const btn = T().prop(S, 'button', p.x + 8, p.y + 0.5, { id: 'button', z: 28 });
    await S.say('jotaro4', '重清最后抓在手里的，就是这颗纽扣。……是从西装袖口上扯下来的。');
    S.mark('ch7_tailor');
    await S.say('koichi', '这种纽扣很少见吧？做西装的店……杜王町就这一家。');
    await S.say('tailor', '这个牌子的纽扣啊……前几天还有位客人拿来让我缝。我这就翻登记簿。');
    S.nameCard('tailor', { y: NAME_TOP });
    if (btn) btn.remove = true;
    await S.narrate('只要看到那个名字，杀死重清的人……就有名字了。', { pos: 'top' });
    // 门口滚进来一个带履带的小东西
    const sha = S.spawn('sha', doorIn[0], doorIn[1] + 18, { id: 'sha_in', facing: 1 });
    S.sfx('skid', 0.5);
    await S.walk(sha, led[0] - 20, 160, { speed: 46 });
    S.sfxText('看这边！', sha, { dur: 0.9 });
    await S.say('sha', '看这边！', { name: '尖细的声音', portrait: false });
    S.face(p, -1);
    await S.say('jotaro4', '……康一，趴下！', { expr: 'rage' });
    sha.play('boom');
    S.sfx('explosion', 1);
    S.flash(0.8, 1, '#ffffff');
    S.shake(6, 0.6);
    S.mark('ch7_blast');
    await S.wait(0.3);
    S.state('after', 1);
    sha.remove = true;
    tl.x = blast[0] + 40; lieDown(S, tl);
    S.fx('smoke', { x: blast[0], y: blast[1], n: 10, rise: 20, life: 1.2 }, { life: 1.6 });
    await S.wait(1.0);
    await S.say('koichi', '店、店老板……登记簿被炸没了！', { expr: 'shock' });
    await S.say('jotaro4', '他只是昏过去了。……那东西还在外面。是个自己会动的炸弹。');
    await S.fadeOut(0.4);
    // 马路上：蓝色的小坦克慢慢转过来
    await S.setStage('street_ch7', { x: 300, y: 160, facing: -1, music: 'tension', fade: false });
    S.state('after', 1); S.state('closed', 0);
    const ko2 = S.actor('koichi');
    if (ko2) { ko2.follow = null; Object.assign(ko2, { x: 250, y: 152, facing: 1 }); }
    Object.assign(S.player, { x: 300, y: 160, facing: 1 });
    const s2 = S.spawn('sha', 470, 158, { id: 'sha_card', facing: -1 });
    snapTo({ x: 380 });
    await S.fadeIn(0.4);
    S.standCard('sha', { y: NAME_TOP });
    S.cue('sting_reveal');
    S.mark('ch7_sha_card');
    await S.wait(1.0);
    await S.say('jotaro4', '本体不在附近。……这东西是冲着“热”来的。');
    await S.say('koichi', '它、它朝我过来了！', { expr: 'shock' });
    S.music('battle', 0.3);
    await S.vs({ key: 'sha', hero: 'jotaro4', enemy: { cid: 'sha', anim: 'idle' } });
    G.uifx.vsTag('sha');
    s2.remove = true;
  }

  // ================================================================ 段 A 之后：坦克绕到康一背后，承太郎扑过去挡住
  async function beatShield(S) {
    const p = S.player, ko = S.actor('koichi');
    const sha = S.spawn('sha', ko.x + 60, ko.y, { id: 'sha_cut', facing: -1 });
    snapTo({ x: ko.x + 40 });
    await S.walk(sha, ko.x - 16, ko.y + 4, { speed: 70 });
    S.face(sha, 1);
    await S.say('sha', '看这边！', { name: '枯萎穿心攻击', portrait: false });
    S.walk(p, ko.x - 6, ko.y + 6, { speed: 160, anim: 'run' }).catch(G.cancelIgnore);
    await S.wait(0.25);
    sha.play('boom');
    S.sfx('explosion', 1);
    S.flash(0.8, 1, '#ffffff');
    S.shake(6, 0.6);
    S.mark('b11a_shield');
    await S.wait(0.4);
    sha.remove = true;
  }

  // ================================================================ 节拍 10 康一一个人：回音 ACT3
  async function beatAct3(S) {
    const jd = anc('morioh_avenue', 'jotaro_down', [620, 168]);
    const jt = S.actor('jotaro4'), ko = S.actor('koichi');
    // 镜头切到马路中间：承太郎倒在地上，大衣烧破了
    S.setLeader('koichi', { force: true, silent: true });
    const p = S.player;
    if (jt) { jt.follow = null; jt.x = jd[0]; jt.y = jd[1]; jt.facing = -1; lieDown(S, jt); }
    Object.assign(p, { x: jd[0] + 90, y: 160, facing: -1 });
    const sha = S.spawn('sha', jd[0] - 100, 156, { id: 'sha_cut', facing: 1 });
    S.fx('smoke', { x: jd[0], y: jd[1], n: 8, rise: 18, life: 1.2 }, { life: 1.6 });
    snapTo({ x: jd[0] });
    await S.wait(0.8);
    await S.say('koichi', '承太郎先生！！', { expr: 'shock' });
    await S.say('sha', '看这边！', { name: '枯萎穿心攻击', portrait: false });
    await S.narrate('我好怕。腿在抖。……可是承太郎先生，是为了护住我才倒下的。', { pos: 'top' });
    await S.say('koichi', '我……不逃了！', { expr: 'rage' });
    // 一个小小的人形站起来：灰白的身体、绿色的头冠
    const e3 = S.spawn('echoes3', p.x - 14, p.y - 1, { id: 'echoes3_cut', facing: -1, alpha: 0, shadow: false });
    e3.z = 6;
    S.sfx('stand_summon_star', 0.7);
    S.fx('sparkles', { x: e3.x, y: e3.y - 24, n: 8 }, { life: 0.6 });
    await S.animate(0.6, (k) => { e3.alpha = k; e3.z = 6 + 8 * k; });
    S.standCard('echoes3', { y: NAME_TOP });
    S.cue('sting_reveal');
    S.mark('ch7_act3');
    await S.wait(1.0);
    await S.say('echoes3', 'Let\'s ki……不对。主人，请下命令。', { actor: e3 });
    await S.say('koichi', '它、它说话了？！', { expr: 'shock' });
    await S.say('koichi', '……把那个坦克，按在地上！', { expr: 'rage' });
    await S.animate(0.3, (k) => { e3.alpha = 1 - k; });
    e3.remove = true; sha.remove = true;
    S.hint('回音 ACT3：J 近身拳（第三下最重）　重量满了按 U：3 FREEZE', 6);
  }

  // ================================================================ 节拍 12 本体被拖出小巷、「我拒绝」
  async function beatKiraPulled(S) {
    const p = S.player, alley = anc('morioh_avenue', 'alley', [307, 146]), jd = anc('morioh_avenue', 'jotaro_down', [620, 168]);
    const jt = S.actor('jotaro4');
    const stuck = S.spawn('sha', 560, 150, { id: 'sha_stuck', facing: -1 });
    S.pose(stuck, 'stuck');
    const e3 = S.spawn('echoes3', 548, 150, { id: 'echoes3_hold', facing: 1, shadow: false });
    e3.z = 4;
    Object.assign(p, { x: 520, y: 162, facing: -1 });
    focus({ x: 440 });
    await S.narrate('3 FREEZE 压住的是那个坦克……可是，有人“跟着”变重了。', { pos: 'top' });
    // 小巷里一个穿西装的男人，被一股看不见的重量拖着，一步一步走出来
    const kira = S.spawn(cid('kira'), alley[0], alley[1], { id: 'kira_cut', facing: 1, name: '吉良吉影' });
    S.sfx('metal_scrape', 0.5);
    await S.walk(kira, 470, 158, { speed: 14 });
    S.mark('ch7_kira_pulled');
    await S.say(cid('kira'), '……真是个让人不愉快的小鬼。', { expr: 'rage', actor: kira, name: '吉良' });
    // 吉良的名牌归第6章：合进来了才放（占位人物没有名牌）
    if (((G.D.ui && G.D.ui.namecards) || {})[cid('kira')]) S.nameCard(cid('kira'), { y: NAME_TOP });
    S.standCard(cid('killerqueen'), { y: NAME_TOP });
    S.cue('sting_reveal');
    await S.wait(1.0);
    await S.say(cid('kira'), '我只想安安静静地生活。……为什么你们非要来打扰？', { actor: kira, name: '吉良' });
    await S.walk(kira, p.x - 18, p.y, { speed: 30 });
    kira.play('punch');
    S.sfx('punch_heavy', 0.8);
    S.shake(3, 0.25);
    await S.arc(p, p.x + 26, p.y + 4, 10, 0.35, { anim: 'hurt' });
    lieDown(S, p);
    await S.wait(0.4);
    await S.say('koichi', '你、你就是……杀了重清的人……', { expr: 'shock' });
    await S.say(cid('kira'), '把这个替身解除。我数到三。', { actor: kira, name: '吉良' });
    await S.say('koichi', '……我拒绝。', { expr: 'smile' });
    S.mark('ch7_refuse');
    await S.say(cid('kira'), '那就——', { expr: 'rage', actor: kira, name: '吉良' });
    // 他身后，承太郎慢慢站起来
    if (jt) { getUp(S, jt); jt.x = jd[0] - 40; jt.y = 160; S.face(jt, -1); }
    focus({ x: (kira.x + jd[0]) / 2 });
    S.sfx('footstep0', 0.6);
    await S.wait(0.5);
    await S.say('jotaro4', '……你的对手，是我。', { expr: 'rage' });
    S.face(kira, 1);
    await S.say(cid('kira'), '……！', { expr: 'shock', actor: kira, name: '吉良' });
    e3.remove = true;
    kira.remove = true;
    S.music('battle', 0.3);
    await S.vs({ key: 'kira', hero: 'jotaro4', enemy: { cid: cid('kira'), anim: 'pose' } });
    G.uifx.vsTag('kira');
    getUp(S, p);
    focus(null);
  }

  // ================================================================ 节拍 14 段 C 之后：他看得见替身 → 黑屏
  async function beatSeesStand(S) {
    const p = S.player, kira = S.actor('kira'), ko = S.actor('koichi');
    const vend = anc('morioh_avenue', 'vending', [407, 146]);
    // 收尾的一记欧拉：吉良飞出去撞上售货机
    S.face(p, kira);
    await S.summon(p, { dur: 0.08, rise: 4 });
    S.standAct(p, 'punch', { dx: 22, z: 4, dur: 0.5 });
    S.sfx('punch_heavy', 1);
    S.sfxText('ORA!!', kira, { dur: 0.9 });
    S.impact('invert', 1 / 30);
    S.shake(5, 0.35);
    S.mark('b11c_ora');
    if (kira) { await S.arc(kira, vend[0] + 10, 150, 18, 0.45, { anim: 'hurt' }); S.pose(kira, 'hurt'); }
    S.sfx('metal_crunch', 0.8);
    S.recall(p);
    await S.wait(0.5);
    await S.say('jotaro4', '……呀嘞呀嘞。');
    lieDown(S, p);
    await S.wait(0.6);
    // 仗助和亿泰从右边跑过来
    const js = S.spawn('josuke', 980, 158, { id: 'josuke_run', facing: -1 });
    const ok = S.spawn(cid('okuyasu'), 1000, 166, { id: 'okuyasu', facing: -1, name: '虹村亿泰' });
    focus({ x: (p.x + 600) / 2 });
    S.walk(ok, p.x + 60, 166, { speed: 120, anim: 'run' }).catch(G.cancelIgnore);
    await S.walk(js, p.x + 30, 158, { speed: 120, anim: 'run' });
    await S.say('josuke', '承太郎先生！康一！', { expr: 'shock', actor: js });
    // 两道金光：承太郎、康一坐起来
    await S.summon(js, { dur: 0.1, rise: 4 });
    S.standAct(js, 'reach', { dx: 18, z: 2, dur: 0.8 });
    P4().fixGlow(S, p.x, p.y - 10);
    if (ko) P4().fixGlow(S, ko.x, ko.y - 10);
    await S.wait(0.6);
    S.recall(js);
    getUp(S, p); if (ko) getUp(S, ko);
    await S.say(cid('okuyasu'), '这个穿西装的就是杀人魔？看着挺普通的嘛。', { actor: ok, name: '亿泰' });
    if (kira) { S.unpose(kira); S.face(kira, js); }
    await S.say(cid('kira'), '救、救命……我只是路过……你能把我也治好吗？', { expr: 'shock', actor: kira, name: '吉良' });
    await S.say('josuke', '……行吧，伤成这样也没法跑。', { actor: js });
    await S.walk(js, kira.x + 34, kira.y, { speed: 50 });
    S.face(js, kira);
    await S.summon(js, { dur: 0.1, rise: 4 });
    S.standAct(js, 'reach', { dx: 14, z: 2, dur: 1.2 });
    await S.wait(0.5);
    // 吉良的视线跟着疯狂钻石的手移了一下
    S.emote(kira, '……', 1.2);
    await S.wait(0.6);
    S.recall(js);
    await S.say(cid('okuyasu'), '喂。……你刚才在看什么？', { actor: ok, name: '亿泰', expr: 'rage' });
    await S.say(cid('kira'), '……！', { expr: 'shock', actor: kira, name: '吉良' });
    await S.say('koichi', '他看得见替身！他就是本体！', { expr: 'shock' });
    S.mark('ch7_sees_stand');
    await S.say(cid('kira'), '……啧。', { expr: 'rage', actor: kira, name: '吉良' });
    // 黑屏。一声闷响，压着嗓子喘一口气。坦克从柏油里猛地跳出来
    await S.fadeOut(0.15);
    S.stopMusic(0.1);
    await S.wait(0.5);
    S.sfx('thud', 0.9);
    S.shake(2, 0.2);
    await S.wait(0.6);
    S.sfx('grunt_enemy', 0.4);
    await S.wait(0.8);
    S.mark('ch7_hand');
    if (kira) kira.remove = true;
    const stuck = S.actor('sha_stuck');
    if (stuck) { S.unpose(stuck); stuck.x = 560; stuck.y = 158; }
    await S.fadeIn(0.3);
    S.sfx('skid', 0.7);
    await S.say('koichi', '3 FREEZE 的重量……断掉了！他把连着替身的那只手——', { expr: 'shock' });
    await S.say('jotaro4', '……别看。追！', { expr: 'rage' });
    js.remove = true; ok.remove = true;
  }

  // ================================================================ 节拍 15 修复光自由走动：金线追到美容院门口
  async function trailIn(S) {
    const door = anc('morioh_avenue', 'salon_door', [919, 146]);
    S.party(['josuke', 'koichi'], { leader: 'josuke' });
    S.leadable('koichi', false, { msg: '康一：「仗助君，跟着光走！」' });
    const p = S.player;
    Object.assign(p, { x: 360, y: 160, facing: 1, visible: true });
    const ko = S.actor('koichi');
    if (ko) Object.assign(ko, { x: 330, y: 164 });
    const ok = S.spawn(cid('okuyasu'), 336, 156, { id: 'okuyasu', facing: 1, name: '虹村亿泰' });
    S.follow(ok, 'player');
    const st = S.actor('sha_stuck');
    if (st) { st.x = 520; st.y = 150; S.pose(st, 'stuck'); }
    // 亿泰削掉了它脚下的地面，坦克卡在坑里（只在台词里交代）
    snapTo({ x: 420 });
    await S.say('josuke', '跑不掉的。……他掉在地上的东西，我来“修”。', { expr: 'rage' });
    await S.summon(p, { dur: 0.1, rise: 4 });
    S.standAct(p, 'reach', { dx: 18, z: 0, dur: 0.8 });
    P4().fixGlow(S, p.x + 20, p.y);
    const tr = T().prop(S, 'gold_trail', p.x + 24, p.y, { id: 'trail', z: 20 });
    if (tr) { tr.frozen = null; tr.hold = false; tr.play('idle'); }
    S.recall(p);
    S.mark('ch7_trail');
    await S.say('josuke', '修好的东西，会自己回到原来的地方！跟着那道光！');
    await S.say(cid('okuyasu'), '坦克我来——削！……好，它卡在坑里出不来了！', { actor: ok, name: '亿泰', expr: 'smile' });
    // 金线：始终在仗助前面 60–90 px，到美容院门口停住
    const trail = { tr, x: p.x + 24, done: false };
    T().tick((dt) => {
      if (!tr || tr.remove) return true;
      const pl = G.world.player;
      const want = Math.min(door[0], Math.max(trail.x, pl.x + 70));
      trail.x += Math.sign(want - trail.x) * Math.min(Math.abs(want - trail.x), 90 * dt);
      tr.x = trail.x; tr.y = 158; tr.z = 18 + Math.round(Math.sin(now() * 6) * 3);
      if (Math.random() < 0.2) S.fx('sparkles', { x: tr.x, y: tr.y - tr.z, n: 1 }, { life: 0.3 });
      return false;
    });
    G.world.stage.triggers.push({ x0: door[0] - 40, x1: 980, run: async () => { F().trailEnd = true; } });
    T().goal(S, { x: door[0], y: 158, label: '金线', delay: 25, every: 15, done: () => !!F().trailEnd, text: '跟着金线往右走' });
    S.hint('跟着金线往右走（方向键）', 6);
  }
  async function trailEnd(S) {
    const p = S.player, door = anc('morioh_avenue', 'salon_door', [919, 146]);
    const tr = S.actor('trail');
    S.hint(null);
    G.world.stage.triggers.length = 0;
    if (tr) { S.fx('sparkles', { x: tr.x, y: tr.y - 18, n: 8 }, { life: 0.5 }); S.sfx('glass_break', 0.4); tr.remove = true; }
    S.mark('ch7_trail_end');
    S.face(p, 1);
    await S.say('josuke', '光……断了？！', { expr: 'shock' });
    await S.say(cid('okuyasu'), '怎么回事？这家是美容院吧？', { actor: 'okuyasu', name: '亿泰' });
    await S.narrate('美容院里，一点声音也没有。', { pos: 'top' });
    await S.fadeOut(0.6);
    void door;
  }

  // ================================================================ 节拍 16 吉良视角：辻彩（只在旁白里交代）
  async function beatKiraPov(S) {
    const p = S.player;
    await S.setStage('salon_ch7', { x: 60, y: 160, music: null, fade: false });
    p.visible = false;
    for (const a of (G.party && G.party.members) || []) a.visible = false;
    S.state('night', 1);
    S.filter('tint', 0.25, { color: '#1a2a5a' });
    S.filter('vignette', 0.6, { colour: '#000000', inner: 0.5 });
    const aya = S.spawn('aya', 300, 154, { id: 'aya', facing: 1 });
    const kira = S.spawn(cid('kira'), 40, 158, { id: 'kira_pov', facing: 1, name: '吉良吉影' });
    snapTo({ x: 200 });
    await S.title('same_time', { y: 110 });
    await S.fadeIn(0.6);
    S.music('tension', 0.6);
    S.sfx('ding', 0.5);
    await S.walk(kira, 230, 158, { speed: 34 });
    S.face(aya, -1);
    await S.say(cid('kira'), '我需要一张新的脸。……还有指纹。', { actor: kira, name: '吉良' });
    await S.say('aya', '你……你是谁？我不给不认识的人——', { expr: 'shock' });
    const kq = S.spawn(cid('killerqueen'), kira.x - 10, kira.y - 1, { id: 'kq_pov', facing: 1, alpha: 0, shadow: false });
    kq.z = 8;
    S.sfx('menacing', 0.6);
    await S.animate(0.5, (k) => { kq.alpha = 0.8 * k; });
    await S.say(cid('kira'), '你没得选。', { expr: 'rage', actor: kira, name: '吉良' });
    await S.say('aya', '……要换成谁的脸？', { expr: 'shock' });
    // 橱窗外，一个下班的上班族正好路过（只给剪影）
    const ks = S.spawn('kawajiri', -20, 146, { id: 'kosaku_sil', facing: 1, shadow: false });
    ks.tint = { color: '#04020a', k: 1 };
    S.face(kira, -1);
    await S.walk(ks, 70, 146, { speed: 30 });
    await S.say(cid('kira'), '……那个人就行。', { actor: kira, name: '吉良' });
    S.mark('ch7_new_face');
    S.sfx('sparkle', 0.8);
    S.flash(1.0, 1, '#ffffff');
    await S.wait(0.5);
    ks.remove = true; kq.remove = true;
    await S.narrate('那天夜里，灰姑娘美容院的辻彩，再也没有醒来。', { pos: 'top' });
    await S.fadeOut(0.8);
    aya.remove = true; kira.remove = true;
    S.filter(null);
  }

  // ================================================================ 节拍 17 走出美容院的人 → 第二天 → To Be Continued
  async function beatWalkout(S) {
    const p = S.player, door = anc('morioh_avenue', 'salon_door', [919, 146]);
    await S.setStage('street_ch7', { x: 860, y: 162, facing: 1, music: null, fade: false });
    S.state('after', 1); S.state('pm', 1);
    for (const a of (G.party && G.party.members) || []) a.visible = true;
    p.visible = true;
    const ko = S.actor('koichi');
    if (ko) { ko.follow = null; Object.assign(ko, { x: 830, y: 166, facing: 1 }); }
    const ok = S.spawn(cid('okuyasu'), 846, 154, { id: 'okuyasu', facing: 1, name: '虹村亿泰' });
    snapTo({ x: 840 });
    await S.fadeIn(0.6);
    // 美容院门开了：黑色刺头短发、穿西装的男人，礼貌地点一下头，往左走远
    S.sfx('ding', 0.5);
    const kw = S.spawn('kawajiri', door[0], door[1], { id: 'kawajiri', facing: -1, name: '穿西装的男人' });
    await S.walk(kw, 890, 150, { speed: 30 });
    kw.play('pose');
    await S.wait(0.5);
    S.mark('ch7_walkout');
    S.walk(kw, 560, 148, { speed: 30 }).catch(G.cancelIgnore);
    await S.wait(0.8);
    S.face(ok, -1);
    await S.say(cid('okuyasu'), '……刚才出来的是谁？', { actor: ok, name: '亿泰' });
    await S.say('josuke', '普通的上班族吧。……光断在这儿，那家伙肯定还在里面！', { expr: 'rage' });
    S.face(p, 1);
    S.walk(p, door[0], door[1], { speed: 80, anim: 'run' }).then(() => { p.visible = false; }, G.cancelIgnore);
    if (ko) S.walk(ko, door[0], door[1], { speed: 80, anim: 'run' }).then(() => { ko.visible = false; }, G.cancelIgnore);
    S.walk(ok, door[0], door[1], { speed: 80, anim: 'run' }).then(() => { ok.remove = true; }, G.cancelIgnore);
    // 镜头留在那个人的背影上
    focus(kw);
    await S.wait(1.8);
    await S.fadeOut(0.8);
    kw.remove = true;
    // 第二天：美容院拉下了百叶
    focus(null);
    S.state('pm', 0); S.state('closed', 1);
    p.visible = false; if (ko) ko.visible = false;
    snapTo({ x: 840 });
    await S.title('next_day', { y: 110 });
    await S.fadeIn(0.6);
    S.music('sad', 1.0);
    await S.narrate('第二天，美容院没有再开门。辻彩小姐不见了。', { pos: 'top' });
    await S.narrate('我们知道了他的名字——吉良吉影。可是那张脸，已经没有人认得出来了。', { pos: 'top' });
    S.stopMusic(0.8);
    await S.tbc({ hold: 2.0 });
    S.mark('ch7_tbc');
  }

  Object.assign(P, {
    beatTailor, beatShield, beatAct3, beatKiraPulled, beatSeesStand, trailIn, trailEnd, beatKiraPov,
    beatWalkout,
  });
})();
