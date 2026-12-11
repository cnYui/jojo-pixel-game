// 机器人只读快照，经正式输入队列或真实键盘操作，不改血量、坐标、剧情标志或胜负。
'use strict';
class P5Bot {
  constructor(page, options = {}) {
    this.page = page; this.held = new Set(); this.spots = [104, 180, 255, 318, 378];
    this.spot = 0; this.hallWait = 0; this.arrowSeen = false; this.failed = false;
    this.dodged = false; this.usedU = false; this.retry = false;
    this.options = options; this.losses = new Set(); this.wins = new Set(); this.streetSpot = 0;
    this.started = false; this.finished = false; this.readUntil = 0; this.text = null;
  }
  async keyEvent(key, down) {
    if (this.options.keyboard || this.options.record) return this.page.keyboard[down ? 'down' : 'up'](key);
    return this.page.evaluate(({ key, down }) => {
      const code = key.length === 1 ? 'Key' + key.toUpperCase() : key;
      const action = G.input.KEYMAP[code];
      if (!action) throw new Error('机器人没有键位映射：' + key);
      G.input[down ? 'press' : 'release'](action, 'p5-bot:' + code);
    }, { key, down });
  }
  async keys(keys = []) {
    const want = new Set(keys.map(k=>this.reversed?(k==='ArrowLeft'?'ArrowRight':k==='ArrowRight'?'ArrowLeft':k):k));
    for (const k of this.held) if (!want.has(k)) await this.keyEvent(k, false);
    for (const k of want) if (!this.held.has(k)) await this.keyEvent(k, true);
    this.held = want;
  }
  async tap(key) {
    if(this.reversed)key=key==='ArrowLeft'?'ArrowRight':key==='ArrowRight'?'ArrowLeft':key;
    await this.keyEvent(key, true); await this.step(2);
    await this.keyEvent(key, false); await this.step(2);
  }
  async step(frames = 8) {
    if (this.options.record) return this.page.waitForTimeout(frames * 1000 / 60);
    return this.page.evaluate(n => window.__p5step(n), frames);
  }
  async choose(s, label) {
    const idx = s.menuItems.indexOf(label);
    if (idx < 0) throw new Error('菜单没有选项：' + label);
    if (s.menuIdx !== idx) await this.tap(s.menuIdx < idx ? 'ArrowDown' : 'ArrowUp');
    else await this.tap('Enter');
  }
  async act(s) {
    this.reversed=!!(s.combat&&s.fightHint?.reversed&&!s.qteState&&!s.dlg&&!s.narr&&!s.menuItems);
    if(s.choiceState){
      await this.keys();
      const choices={questions:[1,0,2],replayChoice:[1,2,1],mirrors:[1,0,2]};
      const h=s.gameHint, target=h?.type==='orders'?{'向左':0,'向右':1,'开火':2,'停下':3}[h.gesture]:
        h?.type==='fragmentChoice'?{'下颌右缘':3,'左侧眉骨':0,'鼻梁左缘':2,'右侧眉骨':1}[h.label]:
        h?.type==='light'?{'左':1,'右':0,'前':3,'后':2}[h.shadow]:choices[h?.type]?.[(h.round||1)-1]||0;
      if(s.choiceState.idx!==target)await this.tap(s.choiceState.idx<target?'ArrowDown':'ArrowUp');else await this.tap('Enter');
      return false;
    }
    if(s.qteState){
      await this.keys(); const q=s.qteState;
      if(q.result!=null)return false;
      if(q.type==='aim'){
        const keys=[];if(Math.abs(q.m[0])>3)keys.push(q.m[0]>0?'ArrowLeft':'ArrowRight');
        if(Math.abs(q.m[1])>3)keys.push(q.m[1]>0?'ArrowUp':'ArrowDown');await this.keys(keys);
      }
      else if(q.type==='timing'){if(q.m>=q.zone[0]+.01&&q.m<=q.zone[1]-.01)await this.tap('j');}
      else if(q.type==='rhythm'){const next=q.notes?.find((n,i)=>q.notesState[i]===0&&n>=q.t-.08);if(next!=null&&Math.abs(next-q.t)<.09)await this.tap('j');}
      else await this.tap('j');
      return false;
    }
    if(s.gameHint&&!s.dlg&&!s.narr&&!s.menuItems){
      const h=s.gameHint;
      if(h.type==='iceDelivery'){
        const target=h.carried?h.friends.find(q=>!q.done)?.x:h.binX;
        if(target!=null&&Math.abs(s.px-target)>12)await this.keys([s.px<target?'ArrowRight':'ArrowLeft']);else{await this.keys();await this.tap('e');}return false;
      }
      if(h.type==='restore'){
        await this.keys();this.memory||={};
        const seq=this.memory[h.round]||=[];
        if(h.mode==='show'&&h.showIndex>=0&&h.lit>=0)seq[h.showIndex]=h.lit;
        if(h.mode==='input'&&seq[h.entered]!=null)await this.tap(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'][seq[h.entered]]);
        return false;
      }
      if(h.type==='flame'){await this.keys(h.guard?['l']:['l','ArrowRight']);return false;}
      if(['mirrorInspect','phone','fragment'].includes(h.type)){if(Math.abs(s.px-h.targetX)>10)await this.keys([s.px<h.targetX?'ArrowRight':'ArrowLeft']);else{await this.keys();await this.tap('e');}return false;}
      if(h.type==='lightHunt'){
        const dx=h.orbX-s.px,dy=h.orbY-s.py,keys=[];
        if(Math.hypot(dx,dy*1.5)<25){await this.keys();await this.tap('e');return false;}
        if(Math.abs(dx)>10)keys.push(dx>0?'ArrowRight':'ArrowLeft');
        const targetY=h.auraR>8&&Math.abs(s.px-h.reqX)<h.auraR+18?(h.orbY<160?145:173):h.orbY;
        if(Math.abs(targetY-s.py)>4)keys.push(s.py<targetY?'ArrowDown':'ArrowUp');
        await this.keys(keys);
        return false;
      }
      if(h.type==='arrowRace'){
        const keys=['ArrowRight'];
        const ob=h.hazards?.find(o=>!o.done&&o.dist>h.pDist-6&&o.dist<h.pDist+68);
        const dangerLane=h.crimson?h.crimson.lane:ob?ob.lane:-1;
        let targetLane=1;
        if(dangerLane>=0){
          const cand=[0,1,2].filter(l=>l!==dangerLane);
          targetLane=cand.sort((a,b)=>Math.abs(h.laneY[a]-s.py)-Math.abs(h.laneY[b]-s.py))[0];
        }else{
          const bo=h.boosts?.find(b=>!b.done&&b.dist>h.pDist&&b.dist<h.pDist+75);
          if(bo)targetLane=bo.lane;
        }
        const ty=h.laneY[targetLane];
        if(Math.abs(s.py-ty)>3)keys.push(s.py<ty?'ArrowDown':'ArrowUp');
        await this.keys(keys);
        if(h.crimson&&Math.abs(s.py-h.laneY[h.crimson.lane])<9)await this.tap('k');
        else if(h.boost>=24)await this.tap('j');
        return false;
      }
      if(h.type==='radar'){
        const keys=[];if(Math.abs(h.x-h.targetX)>3)keys.push(h.x<h.targetX?'ArrowRight':'ArrowLeft');
        if(Math.abs(h.y-h.targetY)>3)keys.push(h.y<h.targetY?'ArrowDown':'ArrowUp');
        await this.keys(keys);if(Math.hypot(h.x-h.targetX,h.y-h.targetY)<10)await this.tap('j');return false;
      }
      if(h.type==='runner'){
        const obs=h.obstacles?.find(o=>o.x>s.px-8&&o.x<s.px+40);
        const mid=h.mode==='boat'?131:h.mode==='roof'?152:160, lane=obs?(obs.y>mid?(h.mode==='boat'?120:h.mode==='roof'?146:147):(h.mode==='boat'?141:h.mode==='roof'?158:172)):(h.mode==='roof'?146:mid);
        const keys=s.px<(h.camX||0)+100?['ArrowRight']:[];if(Math.abs(s.py-lane)>2)keys.push(s.py<lane?'ArrowDown':'ArrowUp');
        await this.keys(keys);return false;
      }
    }

    if (s.menuItems) {
      await this.keys();
      if (s.scene === 'title' && this.started) { this.finished = true; return true; }
      if (s.menuItems.includes('再来一次')) {
        this.failed = true; this.retry = true; this.losses.add(s.fightId);
        if (s.attempt >= 3) throw new Error('同一战斗连续失败，需定位原因：' + s.fightId);
        await this.choose(s, '再来一次'); return false;
      }
      if (s.menuItems.includes('继续下一章')) {
        if (this.options.chapter === 'prologue' || this.options.chapter === s.currentChapter) await this.choose(s, '返回标题');
        else await this.choose(s, '继续下一章');
        return false;
      }
      if (s.menuItems.includes('返回标题') && s.scene !== 'title') { await this.choose(s, '返回标题'); return false; }
      if (s.scene === 'title') {
        if (this.options.chapter && this.options.chapter !== 'prologue') {
          const labels={ch1:'第1章　街头干部',ch2:'第2章　监狱面试',ch3:'第3章　卡普里岛',ch4:'第4章　庞贝',ch5:'第5章　特快列车',ch6:'第6章　娃娃脸与白色相簿',ch7:'第7章　威尼斯',ch8:'第8章　撒丁岛',final:'终章　罗马'};
          if (s.menu?.startsWith('选择章节')) { if(!s.menuItems.includes(labels[this.options.chapter])){await this.choose(s,'下一页');return false;} await this.choose(s, labels[this.options.chapter]); this.started = s.menuItems[s.menuIdx] === labels[this.options.chapter]; }
          else await this.choose(s, '选择章节');
        } else { await this.choose(s, '从序章开始'); this.started = true; }
        return false;
      }
      await this.tap('Enter'); return false;
    }
    if (s.dlg || s.narr || s.notice) {
      await this.keys();
      const text = s.dlg || s.narr || s.notice;
      if (text !== this.text) { this.text = text; this.readUntil = s.clk + (this.options.read || .08) + (this.options.record ? text.length * .045 : 0); }
      if (s.clk >= this.readUntil && (!this.options.record || !s.dlg || s.ddone)) await this.tap('Enter');
      return false;
    }
    this.text = null;
    if (s.combat && !s.cine && s.fightId === 'b_pro1_taxi') {
      if (!this.options.record && !this.losses.has(s.fightId)) { await this.keys(); return false; }
      const q = s.taxi;
      if (!q) return false;
      if (!this.dodged && q.warnLeft > 0 && q.warnLeft <= .23) {
        await this.keys(['ArrowDown']); await this.tap('k'); this.dodged = true;
        return false;
      }
      if (!this.dodged) { await this.keys(); return false; }
      if (q.active && s.py > 170) { await this.keys(); return false; }
      if (!this.usedU) {
        await this.keys(); await this.tap('u'); this.usedU = true; return false;
      }
      const keys = [];
      if (s.py > 162) keys.push('ArrowUp');
      else if (s.py < 158) keys.push('ArrowDown');
      const dx = q.x - s.px;
      if (dx > 38) keys.push('ArrowRight');
      else if (dx < 16) keys.push('ArrowLeft');
      await this.keys(keys);
      if (Math.abs(dx) < 58 && Math.abs(s.py - 160) < 8) await this.tap('j');
      return false;
    }
    if (s.stage === 'airin_pro' && s.free && !s.busy) {
      // 等完整45秒后读回箭头，随后逐一调查，最后走出口。
      if (this.hallStart == null) this.hallStart = s.clk;
      this.hallWait = s.clk - this.hallStart;
      if (!this.options.record && this.hallWait < 46) {
        await this.keys();
        if (s.hint?.includes('出租车在右边')) this.arrowSeen = true;
        return false;
      }
      const x = this.spots[this.spot];
      if (x != null) {
        if (Math.abs(s.px - x) > 6) await this.keys([s.px < x ? 'ArrowRight' : 'ArrowLeft']);
        else { await this.keys(); await this.tap('e'); this.spot++; }
      } else await this.keys(['ArrowRight']);
      return false;
    }
    if (s.stage === 'street_ch1' && s.free && !s.busy) {
      // 从调查半径内的左侧施放，截图能同时看清人物和变化前后的道具。
      const route = [[48, 'u'], [84, 'u', 'vine'], [168, 'e'], [204, 'u', 'frog'], [324, 'u', 'butterfly'], [404, 'e']];
      const target = route[this.streetSpot];
      if (!target) await this.keys(['ArrowRight']);
      else if (Math.abs(s.px - target[0]) > 4) await this.keys([s.px < target[0] ? 'ArrowRight' : 'ArrowLeft']);
      else {
        await this.keys();
        const life = target[2];
        if (life && this.options.streetLife) await this.options.streetLife(life, 'before');
        await this.tap(target[1]);
        if (life && this.options.streetLife) {
          await this.step(60);
          await this.options.streetLife(life, 'after');
        }
        this.streetSpot++;
      }
      return false;
    }
    if (s.combat && !s.cine && /^b_ch1_/.test(s.fightId)) {
      if (!this.options.trial && !this.options.record && !this.losses.has(s.fightId)) { await this.keys(); return false; }
      const q = s.fightHint;
      if (!q || q.bossHp == null) return false;
      // 每种招先实际经过一次，随后近身连打；预警末段用K离开车道。
      const ready = q.phase === 1 ? q.dives > 0 && q.jabs > 0 : q.holes > 0 && q.ankles > 0;
      const danger = q.hazards.find(h => h.phase === 'warn' && h.left < .26 && s.px >= h.x0 - 3 && s.px <= h.x1 + 3 && s.py >= h.y0 - 3 && s.py <= h.y1 + 3);
      if (danger) { await this.keys([s.py < 160 ? 'ArrowUp' : 'ArrowDown']); await this.tap('k'); return false; }
      if (!ready) { await this.keys(['l']); return false; }
      if (q.phase === 2 && !q.specials && s.energy >= 100) { await this.keys(); await this.tap('u'); return false; }
      if (q.sense > 0) { await this.keys(['l']); return false; }
      const keys = [], dx = q.bossX - s.px, dy = q.bossY - s.py;
      if (Math.abs(dx) > 22) keys.push(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
      else if (Math.abs(dx) < 10) keys.push(dx > 0 ? 'ArrowLeft' : 'ArrowRight');
      if (Math.abs(dy) > 3) keys.push(dy > 0 ? 'ArrowDown' : 'ArrowUp');
      await this.keys(keys);
      if (Math.abs(dx) < 36 && Math.abs(dy) < 8 && q.hidden <= 0) {
        if (s.facing !== (dx >= 0 ? 1 : -1)) await this.tap(dx >= 0 ? 'ArrowRight' : 'ArrowLeft');
        await this.tap('j');
      }
      return false;
    }
    if (s.exploreHint && s.free && !s.busy) {
      this.inspected ||= new Set();const spot=s.exploreHint.spots.find(h=>!this.inspected.has(h.id));
      if(!spot){await this.keys(['ArrowRight']);return false;}
      if(Math.abs(s.px-spot.x)>5)await this.keys([s.px<spot.x?'ArrowRight':'ArrowLeft']);
      else{await this.keys();await this.tap('e');this.inspected.add(spot.id);}return false;
    }
    if (s.combat && !s.cine && /^b_p5_/.test(s.fightId)) {
      const q = s.fightHint;
      if (q?.bossHp == null || q.bossHp <= 0) return false;
      // 在一场新增战斗故意失败，验证新机制走同一个重试合同。
      if (!this.options.record && !this.campaignRetry && s.fightId.startsWith('b_p5_ch2_')) {
        if (!this.losses.has(s.fightId)) { await this.keys(); return false; }
        this.campaignRetry = true;
      }
      if(q.poison&&s.hp<85&&Math.hypot(s.px-q.poison.x,s.py-q.poison.y)<44){
        const away=s.px<45?'ArrowRight':s.px>s.x1-45?'ArrowLeft':s.px<q.poison.x?'ArrowLeft':'ArrowRight';
        await this.keys([away]);await this.tap('k');return false;
      }
      if(q.countering){
        const away=q.bossX>s.px?'ArrowLeft':'ArrowRight';
        if(Math.abs(q.bossX-s.px)<55){await this.keys([away]);await this.tap('k');}
        else await this.keys();return false;
      }
      if(q.mechanism==='secco'&&q.hidden){await this.keys();return false;}
      if(q.mechanism==='cioccolata'&&q.mold>50&&s.py>145){await this.keys(['ArrowUp']);return false;}
      let targetX=q.bossX,targetY=q.bossY;
      const ranged=['mista','narancia'].includes(s.hero);
      if(q.mechanism==='blacksabbath'&&q.phase>0&&q.tree<3){
        if(Math.abs(s.px-261)>12)await this.keys([s.px<261?'ArrowRight':'ArrowLeft']);
        else {await this.keys();await this.tap('e');}return false;
      }
      if(q.mechanism==='blacksabbath'&&(q.bossX<q.sunX||q.bossX>q.sunX+q.sunW)){
        targetX=q.sunX+q.sunW/2;await this.keys([s.px<targetX?'ArrowRight':'ArrowLeft']);return false;
      }
      if(q.hidden){targetX=q.targetX;targetY=q.targetY;}
      if(q.mechanism==='prosciutto'&&q.age>55&&q.ice?.length){
        const ice=q.ice.reduce((a,b)=>Math.abs(a.x-s.px)<Math.abs(b.x-s.px)?a:b);
        if(Math.abs(s.px-ice.x)>16)await this.keys([s.px<ice.x?'ArrowRight':'ArrowLeft']);else{await this.keys();await this.tap('e');}return false;
      }
      if(q.mechanism==='ghiaccio'&&!q.ventLeft){
        const wall=s.px<(s.x0+s.x1)/2?s.x0+18:s.x1-18;
        const danger=q.hazards.find(h=>h.phase==='warn'&&h.left<.35&&s.px>=h.x0&&s.px<=h.x1&&s.py>=h.y0&&s.py<=h.y1);
        if(danger){await this.keys([s.py<160?'ArrowDown':'ArrowUp']);await this.tap('k');}
        else if(Math.abs(s.px-wall)>6)await this.keys([s.px<wall?'ArrowRight':'ArrowLeft']);else await this.keys();return false;
      }
      const dx=targetX-s.px,dy=targetY-s.py;
      if(ranged&&!q.hidden&&Math.abs(dx)<40){const away=s.px<35?'ArrowRight':s.px>s.x1-30?'ArrowLeft':dx>0?'ArrowLeft':'ArrowRight';await this.keys([away]);await this.tap('k');return false;}
      const bullet=s.shots?.find(q=>Math.abs(q.x-s.px)<45&&Math.abs(q.y-s.py)<9&&Math.sign(q.vx)===Math.sign(s.px-q.x));
      if(bullet){await this.keys([bullet.x>s.px?'ArrowRight':'ArrowLeft']);await this.tap('l');return false;}
      const danger=q.hazards.find(h=>(h.phase==='warn'&&h.left<.4||h.phase==='active')&&
        s.px>=h.x0-3&&s.px<=h.x1+3&&s.py>=h.y0-3&&s.py<=h.y1+3);
      if(danger){
        const narrow= danger.y1-danger.y0 > 28;
        await this.keys([narrow?(s.px<(danger.x0+danger.x1)/2?'ArrowLeft':'ArrowRight'):(s.py<159?'ArrowDown':'ArrowUp')]);
        await this.tap('k');return false;
      }
      if(q.mechanism==='risotto'&&q.hidden){await this.keys();return false;}
      if(s.energy>=100&&!q.hidden){await this.keys();await this.tap('u');return false;}
      const keys=[],reach=q.hidden&&!ranged?18*(s.scale||1):ranged?65:18*(s.scale||1);
      if(Math.abs(dx)>reach)keys.push(dx>=0?'ArrowRight':'ArrowLeft');
      if(Math.abs(dy)>3)keys.push(dy>=0?'ArrowDown':'ArrowUp');
      await this.keys(keys);
      if(Math.abs(dx)<(q.hidden&&!ranged?18*(s.scale||1):ranged?180:32*(s.scale||1))&&Math.abs(dy)<8){
        if(s.facing!==(dx>=0?1:-1))await this.tap(dx>=0?'ArrowRight':'ArrowLeft');
        await this.tap('j');
      }
      return false;
    }
    await this.keys(); return false;
  }
}
module.exports = { P5Bot };
