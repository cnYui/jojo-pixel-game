// 使用正式训练场和原始剧情套件取样，避免把手写假大招误当成实际覆盖。
'use strict';
window.jpNamesTest = (() => {
  const G = window.G, cases = [];
  const channel = new MessageChannel();
  const yieldTask = () => new Promise(resolve => { channel.port1.onmessage = resolve; channel.port2.postMessage(0); });
  async function tick(n) {
    G.dbg.hold = true;
    for (let i = 0; i < n; i++) { G.dbg.tick(1); await yieldTask(); }
    G.render();
  }
  async function practice(cid = 'josuke', act = 3) {
    G.progress.finish(); G.P4.modes.practiceAct = act;
    G.startPractice(cid);
    const deadline = performance.now() + 60000;
    while (performance.now() < deadline) {
      await tick(2);
      if (G.world.fight?.spec.practice === cid && G.world.combat && !G.world.cine) return;
      // 路由取样时须给真实资源请求让出时间，不能只靠逻辑帧数判加载超时。
      await new Promise(resolve => setTimeout(resolve,10));
    }
    throw Error('训练场未就绪：' + cid + JSON.stringify(G.dbg.snapshot()));
  }
  async function inventory() {
    await practice();
    for (const [cid, kit] of Object.entries(G.KITS)) {
      if (kit.special) cases.push({id:'kit-' + cid, cid, kit, special:kit.special, kind:'kit'});
    }
    for (const [cid, act] of [['koichi',1],['koichi',2],['koichi',3],
      [G.P4CH10.cid.yuya(),3],[G.P4CH10.cid.mikitaka(),3]]) {
      await practice(cid, act);
      const p = G.world.player;
      if (p.kit.special) cases.push({id:'practice-' + cid + '-' + act, cid, kit:p.kit, special:p.kit.special, act, kind:'practice'});
    }
    await practice();
    for (const [owner, key] of [['P4PRO','fightJotaro'],['P4CH3','loveDeluxe'],['P4CH7','fightB'],['P4CH8','fightAtomHeart']]) {
      let captured;
      const stop = {};
      const S = new Proxy(G.S, {get(target, key) {
        if (key === 'fight') return spec => { captured = spec; throw stop; };
        const value = target[key]; return typeof value === 'function' ? value.bind(target) : value;
      }});
      try { await G[owner][key](S); } catch (e) { if (e !== stop) throw e; }
      if (!captured) throw Error('未取得剧情套件：' + key);
      for (const [cid, kit] of Object.entries(captured.kitOverride || {})) if (kit.special) {
        cases.push({id:'story-' + captured.id, cid, kit, special:kit.special, kind:'story'});
      }
    }
    for (const [id,cid,title] of [
      ['ora-module','jotaro','jotaro'], ['yuya-story',G.P4CH10.cid.yuya(),'yuya'],
      ['magnet-story',G.P4CH10.cid.mikitaka(),'mikitaka'],
      ['cable-story',G.P4CH10.cid.mikitaka(),'mikitaka'],
      ['final-act3','koichi','koichi_act3'], ['final-timestop','jotaro4','jotaro_ts'],
      ['final-repair','josuke','josuke'], ['kira-coin','jotaro4','p4_killerqueen'],
      ['kira-touch','josuke','p4_killerqueen'], ['kira-bubble','josuke','p4_killerqueen'],
      ['sha-blast','jotaro4','p4_sha'], ['bites-dust','josuke','p4_bites_dust'],
      ['rohan-story','rohan','rohan'], ['enemy-w6','jotaro4','w6_hg_splash'],
    ]) cases.push({id:'direct-'+id,cid,special:{title},kind:'direct'});
    return cases.map(({id,cid,special,kind}) => ({id,cid,kind,title:special.title || null,name:special.name || null,
      label:G.jpFx.skill(special,{cid})}));
  }
  async function prepare(id) {
    const entry = cases.find(c => c.id === id);
    await practice();
    const c = G.world.fight;
    G.party.add(entry.cid); c.setLead(entry.cid);
    const p = G.world.player;
    p.kit = entry.kind === 'story' ? G.KITS[entry.cid] : {...G.KITS[entry.cid], ...entry.kit};
    if (entry.kind === 'direct') p.kit = {...p.kit,special:null};
    p.setStand(entry.kit?.standId || p.kit.standId || p.standId);
    if (entry.kind === 'story') c.spec.kitOverride = {[entry.cid]:entry.kit};
    Object.assign(c.data,{full:true,tether:true,downT:3,step:6,hitAll:0});
    Object.assign(p,{x:115,y:160,facing:1,energy:100,state:'idle',atk:null,_specialCd:0,hp:p.maxHp});
    const e = c.boss;
    Object.assign(e,{x:150,y:160,hp:99999,maxHp:99999,stunT:0,rootT:0});
    for (const a of G.party.members) if (a !== p) { a.team = 'npc'; a.hold = true; }
    G.ui.dlg = null; G.ui.hints = []; G.dbg.missingGlyph.clear();
    window.__jpSeen = []; window.__jpDrawn = []; window.__jpPoses = [];
    window.__jpPending = 0;
    return {cid:p.cid,title:entry.special.title || null,name:entry.special.name || null};
  }
  function fire(id) {
    const p = G.world.player, c = G.world.fight, S = G.S, F = window.__jpPrivate;
    const spawn = (cid,id) => S.spawn(cid,155,160,{id,team:'npc'});
    const run = promise => {
      if (!promise?.catch) return;
      window.__jpPending++;
      promise.catch(G.cancelIgnore).finally(() => { window.__jpPending--; });
    };
    if (id === 'direct-ora-module') run(G.KITS.jotaro.special.run(p,G.combat.createC(p)));
    if (id === 'direct-yuya-story') run(G.P4CH10.yuyaHeal(S,c,p));
    if (id === 'direct-magnet-story') {
      spawn('toyohiro','toyohiro');
      Object.assign(c.data,{phase:'C',lpU:G.input.lastPress('special')-1});
      F.superflyTick(S,c,1/60);
    }
    if (id === 'direct-cable-story') { spawn('toyohiro','toyohiro'); run(F.cableSwing(S,c)); }
    if (id === 'direct-final-timestop') run(S.timestop(p,{tint:'blue',sfx:'timestop_sp',dur:2.4,words:false}));
    if (id === 'direct-final-act3' || id === 'direct-final-repair') {
      G.party.add('koichi'); G.party.add('jotaro4'); G.party.add('okuyasu');
      for (const a of G.party.members) { a.visible = true; a.x = 120; a.y = 160; }
      spawn('fin_kira','kira'); spawn('hayato','hayato');
      run(id === 'direct-final-act3' ? F.segE(S) : F.beatHayatoBomb(S));
    }
    if (id === 'direct-kira-coin') F.coinBomb(S,c,spawn('kira','kira'));
    if (id === 'direct-kira-touch') F.bombs(S,c,spawn('fin_kira','kira')) && c.data.addBomb(160,160);
    if (id === 'direct-kira-bubble') F.bubbles(S,c,{style:'sun',owner:spawn('fin_kira','kira')}).spawn(170,160,18);
    if (id === 'direct-sha-blast') F.armBlast(S,c,spawn('sha','sha'),p);
    if (id === 'direct-bites-dust') { G.world.stage.id = 'corner_ch11'; run(F.whiteOut(S,c.boss)); }
    if (id === 'direct-rohan-story') S.sfxText('天堂之门',c.boss,{dur:1});
    if (id === 'direct-enemy-w6') {
      const e = spawn('kakyoin','s04_kak_evil');
      G.AI.tele(e,'HG_SPLASH_W6');
    }
  }
  const drawCutUI = G.uifx.drawCutUI;
  G.uifx.drawCutUI = function(g,c) {
    if (c.t >= .12 && c.t < c.dur) window.__jpDrawn?.push(c.o.skillText || '');
    return drawCutUI.call(this,g,c);
  };
  function sample() {
    const p = G.world.player;
    const cut = G.uifx.cut || G.uifx.ecut || G.jpFx.nameStrip;
    const row = {t:G.clk.ui,cut:!!cut,text:cut?.o.skillText || '',cutT:cut?.t,
      state:p?.state,pose:p?.stand?.pose,cine:!!G.world.cine};
    window.__jpSeen.push(row);
    if (row.pose) window.__jpPoses.push(row.pose);
    return row;
  }
  async function record() {
    const frames = [], samples = [];
    let lastCut = -1;
    for (let frame = 0; frame < 1200; frame++) {
      await tick(1);
      const row = sample(); samples.push(row);
      if (row.cut) lastCut = frame;
      if (frame < 90 || row.cut) frames.push({frame,data:G.screen.toDataURL(),...row});
      if (frame % 8 === 0) { G.input.press('ok'); await tick(1); G.input.release('ok'); }
      if (frame % 4 === 0 && G.ui.qte) { G.input.press('special'); G.input.press('attack'); await tick(1); G.input.release('special'); G.input.release('attack'); }
      if (frame > 100 && !window.__jpPending && !G.time.active && !row.cine && !G.ui.dlg && !G.ui.qte && !row.cut && ['idle','walk'].includes(row.state) && (lastCut >= 0 || frame > 400)) break;
    }
    return {frames,samples};
  }
  async function lifecycle() {
    await practice();
    const p = G.world.player, fx = G.jpFx;
    for (const mode of ['换战斗','换章节','清界面']) {
      fx.showSkill({title:'josuke'},p);
      if (!fx.nameStrip) throw Error('名条未开始：' + mode);
      if (mode === '换战斗') { const c = G.world.fight; G.world.fight = null; G.uifx.update(0); G.world.fight = c; }
      if (mode === '换章节') { G.runId++; G.uifx.update(0); G.runId--; }
      if (mode === '清界面') G.uifx.clear();
      if (fx.nameStrip) throw Error('旧名条未取消：' + mode);
    }
    return ['换战斗','换章节','清界面'];
  }
  return {tick,practice,inventory,prepare,sample,record,fire,lifecycle,cases};
})();
