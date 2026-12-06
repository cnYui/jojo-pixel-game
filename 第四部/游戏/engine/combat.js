// combat.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_combat || (window.JOJO_PARTS.engine_combat = { links: [] });
  const {
    G, f, CFG, W, now, ctx, clamp, midY, cancelled, guardedWait, background, actors, enemySide,
    alive, targets, nearestTarget, emit, snd, word, fxAt, standFront, shotOrigin, hittableZ, rushFx,
    chaseNeed, trimFx, play, state, idle, getMove, kitOf, ckv, ckReach, normMove, gainEnergy,
    resetActor, hitCheck, PUSH_DUR, pushPos, hit, startMove, makeMoveHazards, moveTick,
  } = P;

  function startRush(a) {
    const k=kitOf(a),r=k.rush;if(!r)return false;
    // 身上还挂着没收掉的连打就先收：直接覆盖 a.rush 会把旧拳声循环的句柄丢掉，那条声音就再也停不掉了
    if(a.rush)cancelRush(a);
    // 本体在连打期间摆 kit.rush.body（乔瑟夫 = cmd_hold 伸臂拽藤的循环帧）；不写还是 cmd。以前写死 cmd：二乔的甩藤 vine_atk 是一次性动作，
    //   放完停在“收势”那一帧，整段连打都定在往回拽的姿势上
    G.jpFx?.beginRush();a.atk=null;state(a,'rush');play(a,r.body||'cmd');a.rush={t:0,tick:0,n:0,end:CFG.rushSustain,wordT:0,loop:r.loop && G.audio.loop?G.audio.loop(r.loop):null};if(a.stand)a.stand.act(r.pose||'rush',{dx:r.standDx==null?16:r.standDx,z:r.standZ,depth:r.standDepth,hold:true,jitter:r.jitter==null?1:r.jitter,len:r.vineLen});
    emit('rushStart',{who:a,n:0});if(G.dbg&&G.dbg.ev)G.dbg.ev('rush',{who:a});a.rush.fx=rushFx(a,r);
    // 进连打先一步冲到跟前（最多 32 px，带残影）：J3 打退的人硬直还剩 4f，第一拳必须当场够得着，否则人倒地无敌、整段连打落空
    {const need=chaseNeed(a,r),st=Math.min(need,32);if(st>0){ghostBurst(a,2);a.ghostOn=false;W().move(a,(a.facing||1)*st,0);if(a.stand)a.stand.x+=(a.facing||1)*st;}a.rush.chase=need-st;}
    return true;
  }
  function cancelRush(a){const r=a.rush;if(!r)return;if(r.loop&&r.loop.stop)r.loop.stop(.05);trimFx(r.fx);emit('rushEnd',{who:a,n:r.n});a.rush=null;a.rushCdT=CFG.rushCd;}
  function endRush(a) {if(!a.rush)return;cancelRush(a);startMove(a,kitOf(a).rush.finisher);}
  // 连打推进不下去时用：收掉连打（停拳声、收拳影）。换人、暂停、回标题、演出插进来都走这里
  //   人和替身还是连打的样子才放回站立：演出 / 剧情可能在这一帧之前已经给人摆了别的姿势，不能盖掉
  function stopRush(a) {
    if(!a || !a.rush)return;const k=kitOf(a).rush || {};cancelRush(a);if(a.state!=='rush')return;
    a.atk=null;a.ghostOn=false;state(a,'idle');if(a.anim===(k.body || 'cmd'))play(a,a.idleAnim || 'idle');
    if(a.stand && a.stand.mode==='act' && a.stand.pose===(k.pose || 'rush'))a.stand.idle();
  }
  function rushTick(a,dt,auto) {
    const r=a.rush,k=kitOf(a).rush;if(!r || !k)return;r.t+=dt;r.tick-=dt;r.wordT-=dt;
    if(!auto && G.input.take('attack',CFG.comboBuf))r.end=r.t+CFG.rushSustain;
    if(r.chase>0){const st=Math.min(r.chase,4);W().move(a,(a.facing||1)*st,0);r.chase-=st;}
    if(r.tick<=0){r.tick+=k.tick || f(4);r.chase=Math.max(r.chase||0,chaseNeed(a,k));const m=Object.assign({slot:'rush',from:'body',energy:1,stop:f(1),sfxHit:k.hitSfx || 'punch',fxHit:'light',poiseDmg:3},k);
      if(k.pose==='box_rush'){G.boxing.rushHit(a.stand,r.boxingBeat||0);r.boxingBeat=(r.boxingBeat||0)+1;}
      let n=0,tgt=null;if(k.shot){const sh=Object.assign({slot:'rush'},k.shot),org=shotOrigin(a,{from:'stand',shotAhead:k.shotAhead,shotZ:k.shotZ});org.z=hittableZ(sh,org.z);shoot(a,sh,org);}else for(const t of hitCheck(a,m)){hit(a,t,m,{first:true});n++;if(!tgt)tgt=t;}
      // 没有连打帧的替身每一跳重新出手（规划 §3.3：隐者之紫两根藤上下交替抽、愚者沙爪一下一下抓）
      if(k.relash && a.stand){r.lash=(r.lash||0)+1;a.stand.act(k.pose||'rush',{dx:k.standDx==null?16:k.standDx,hold:true,jitter:0,len:k.vineLen,vineHold:(k.tick||f(4))*.5,vineDy:r.lash%2?-8:4,seq:k.lashSeq});}
      // 波纹顺着藤蔓打进去：从乔瑟夫手上到被抽中的人，金色电光闪 0.15 s
      if(tgt && k.hamon){const hx=a.x+(a.facing||1)*12,hy=a.y-(a.z||0)-30;fxAt('hamon',{x0:hx,y0:hy,x1:tgt.x,y1:midY(tgt),strands:2,colour:'#ffd83c'},a,.15);}
      if(k.tickSfx)snd(k.tickSfx,{rate:k.tickSfxRate,vol:k.tickSfxVol});
      if(k.voice && (G.settings==null || G.settings.voices!==false) && r.n%2===0 && G.audio.voice)G.audio.voice(k.voice);
      // 打中了才在替身拳头前面冒对拳火花（clash_sparks 认 cx / cy，以前传 x / y 一直画不出来）
      if(n){const sp=standFront(a,30);fxAt('clash_sparks',{cx:sp.x,cy:sp.y-sp.z,accent:k.accent},a,.16);}G.shake(1,.05);
    }
    if(r.wordT<=0){r.wordT=.32;word(k.word,a,{scale:.8,rot:-8,dur:.42});}
    if(!auto && (r.t>=r.end-1e-9 || r.t>=CFG.rushMax-1e-9))endRush(a);
  }
  function dodge(a) {
    const d=Object.assign({},CFG.dodge,kitOf(a).dodge),i=G.input;let x=(i.isDown('right')?1:0)-(i.isDown('left')?1:0),y=(i.isDown('down')?1:0)-(i.isDown('up')?1:0);if(!x&&!y)x=-a.facing;
    if(a.controlReverseUntil>now())x=-x;
    const len=Math.hypot(x,y)||1;a._dodge={x:x/len*d.dist,y:y/len*d.dist*d.yMul,dur:d.dur,t:0,u:0};a.atk=null;cancelRush(a);a.iframe=d.iframe;a.dodgeCd=d.cd;a.dodgeT0=now();a.grazed=false;a.ghostOn=true;state(a,'dodge');play(a,'dodge');snd('dodge');if(G.fx)G.fx.dustAt(a.x,a.y,-x,4);
    // 第四部：kit.dodge.onStart（亿泰的“削步”在起点和落点各留一道黑缝、不拖残影）
    if(d.onStart)d.onStart(a,a._dodge);emit('dodge',{who:a});
  }
  function motionTick(a,dt) {
    if(a._push){const p=a._push,before=a.x;p.t+=dt;const u=Math.min(1,p.t/PUSH_DUR),want=p.d*(pushPos(u)-pushPos(p.u));p.u=u;W().move(a,want,0);p.lost+=Math.max(0,Math.abs(want)-Math.abs(a.x-before));if(p.lost>p.mag*.028 && p.mag>=40 && now()>=(a._wallNext || 0)){a._wallNext=now()+1;W().move(a,-Math.sign(p.d)*8,0);snd('wall_slam');fxAt('crack',{x:a.x,y:a.y-20,size:12},a,.4);G.shake(3,.2);a.stunT=Math.max(a.stunT,f(12));p.u=1;}if(p.u>=1)a._push=null;}
    a.rushCdT=Math.max(0,(a.rushCdT || 0)-dt);a.guardRelT=Math.max(0,(a.guardRelT || 0)-dt);a._specialCd=Math.max(0,(a._specialCd || 0)-dt);a.cool=Math.max(0,(a.cool || 0)-dt);
    for(const id in a.moveCd)a.moveCd[id]=Math.max(0,a.moveCd[id]-dt);
    if(a.poiseMax){if(a.breakT<=1e-9)a.breakT=0;a.poiseIdleT+=dt;if(a.breakT<=0 && (a.state==='broken'||a.poiseIdleT>=2)){a.poise=a.poiseMax;a.mem.breakMul=null;if(a.state==='broken')idle(a);}}
    if(a.state==='dodge'){const d=a._dodge;d.t+=dt;const u=1-Math.pow(1-clamp(d.t/d.dur,0,1),3);W().move(a,d.x*(u-d.u),d.y*(u-d.u));d.u=u;if(d.t>=d.dur)idle(a);return true;}
    if(a.state==='launched'){const l=a._launch;if(l){l.t+=dt;a.z=l.h*Math.sin(Math.PI*clamp(l.t/l.dur,0,1));if(l.t>=l.dur){a.z=0;a._launch=null;state(a,'down');a.downT=f(30);play(a,'down');}}return true;}
    if(a.state==='hurt'){if(!a.fly && a.z>0)a.z=Math.max(0,a.z-150*dt);if(a.stateT>=a._hurtDur && a.stunT<=0){if(a._heavyDown){a._heavyDown=false;state(a,'down');a.downT=f(30);a.iframe=Math.max(a.iframe,f(30));play(a,'down');}else idle(a);}return true;}
    if(a.state==='broken')return true;
    if(a.state==='down'){
      if(a.hp<=0 && a!==W().player && a.team==='ally' && a.stateT>=2.2){a.hp=Math.round(a.maxHp*.6);a.iframe=1;idle(a);}
      else if(a.hp>0 && a.stateT>=(a.downT || .5)){a.iframe=Math.max(a.iframe,.5);idle(a);}return true;
    }
    if(a.stunT>0)return true;return false;
  }
  function guardPress(a) {const lp=G.input.lastPress('guard');if(lp===a.lastGuardPressT)return;a.lastGuardPressT=lp;if(lp>=a.parryLockUntil){a.parryUntil=lp+(kitOf(a).parryWin || CFG.parry.win);}else a.parryUntil=-Infinity;a.parryLockUntil=lp+CFG.parry.lockout;}
  // 第四部加的 a.noGuard：仗助“发型暴走”时不会格挡（序1 教学的前两步），按住 L 也不进格挡
  function updatePlayer(a,dt) {
    const w=W(),i=G.input,k=kitOf(a);guardPress(a);
    // 连打只靠下面的 rushTick 推进、到点收尾。这一帧走不到 rushTick（演出插进来、战斗在连打中结束、剧情定住人、state 被别处直接改掉）
    //   就当场收掉，不然拳声循环没人停：水中项链的结局就是连打时它钻进嘴里、战斗随即结束，之后整段过场一直是连打声
    if(a.rush && (a.state!=='rush' || a.hold || w.cine || !w.combat && (!w.free || G.ui && G.ui.blocking && G.ui.blocking())))stopRush(a);
    if(motionTick(a,dt) || a.hold || a.state==='special')return;
    if(w.cine)return;
    if(!w.combat && (!w.free || G.ui && G.ui.blocking && G.ui.blocking()))return;
    const m=a.atk,can=!m || a.atkT>=(m.cancel==null?m.active[1]:m.cancel);
    if(w.combat && can && k.technique && !G.P4.chapterSkill?.(ctx(),a.cid) && i.take('technique',.12)){
      const skill=k.technique;
      if(skill.run)background(skill.run(G.S,a,ctx(),createC(a)));
      else if(now()>=(a._techniqueNext || 0)){
        a._techniqueNext=now()+(getMove(skill.move)?.cd || 0);startPlayerMove(a,skill.move);
      }
      return;
    }
    if(w.combat && can && chords(a,k,dt))return;
    const deferKey=key=>Object.keys(k.chords||{}).some(name=>name.split('+').includes(key))&&i.fresh(key);
    if(w.combat && can && !deferKey('dodge') && i.take('dodge',.12) && a.dodgeCd<=0){dodge(a);return;}
    if(w.combat && can && i.take('special',.12)){background(special(a));if(a.state==='special')return;}
    if(w.combat && can && !deferKey('guard') && !a.noGuard && i.isDown('guard')){
      if(a.state!=='guard'){a.atk=null;state(a,'guard');play(a,'guard');const gp=k.guard||{};if(a.stand)a.stand.act(gp.pose||'block',{hold:true,dx:gp.dx,z:gp.z,len:gp.vineLen});if(gp.fx)a._guardFx=fxAt(gp.fx.name,Object.assign({},gp.fx.kw),a,Infinity,{follow:a,dx:gp.fx.dx||10,dy:gp.fx.dy||0});}
      a.guardT+=dt;if(i.isDown('left'))a.facing=-1;if(i.isDown('right'))a.facing=1;
      if(k.guardAttack && i.take('attack',.12) && now()>=(a._guardAttackNext || 0)){const gm=getMove(k.guardAttack);a._guardAttackNext=now()+(gm.cd || 0);startMove(a,k.guardAttack);}return;
    }
    if(a.state==='guard'){idle(a);a.guardRelT=CFG.guard.releaseLock;return;}
    if(a.state==='rush'){rushTick(a,dt,false);return;}
    if(a.atk){
      const atk=a.atk;moveTick(a,dt);const t=a.atkT;
      if(atk.slot==='J3'){
        if(i.lastPress('attack')>=a._attackStart+atk.active[0] && i.lastPress('attack')<=a._attackStart+atk.active[1]+CFG.rushEntryWin && i.buffered('attack',.3))a._rushRequest=true;
        if(t>=atk.dur && a._rushRequest && a.rushCdT<=0){i.take('attack',.3);a._rushRequest=false;startRush(a);}
      }else if((atk.slot==='J1'||atk.slot==='J2') && t>=atk.link && i.lastPress('attack')>=a._attackStart+atk.active[0]+CFG.comboBufFrom && i.take('attack',CFG.comboBuf)){a.combo=(a.combo+1)%3;startPlayerMove(a,k.combo[a.combo]);}
      return;
    }
    if(a.guardRelT>0)return;
    if(!deferKey('attack') && i.take('attack',.12)){a.combo=0;startPlayerMove(a,k.combo && k.combo[0]);return;}
    let x=(i.isDown('right')?1:0)-(i.isDown('left')?1:0),y=(i.isDown('down')?1:0)-(i.isDown('up')?1:0);if(a.controlReverseUntil>now())x=-x;if(x || y){const d=Math.hypot(x,y);W().move(a,x/d*a.speed*dt,y/d*a.speed*.6*dt);if(x)a.facing=Math.sign(x);if(a.state!=='walk')state(a,'walk');play(a,'walk');}else if(a.state==='walk')idle(a);
    if(G.post && G.post.pulse)G.post.pulse('lowhp',w.combat && a.hp/a.maxHp<=CFG.lowHp);
  }
  function chords(a,k,dt){
    const i=G.input; a._chordHold=a._chordHold||{};
    for(const [name,action] of Object.entries(k.chords||{})){const keys=name.split('+');if(keys.length!==2)continue;
      if(typeof action==='object'&&action.hold){const held=keys.every(key=>i.isDown(key));const v=a._chordHold[name]||{t:0,done:false};a._chordHold[name]=v;if(!held){v.t=0;v.done=false;continue;}v.t+=dt;if(v.t>=action.hold&&!v.done){v.done=true;background(action.run(G.S,a,ctx(),createC(a)));}return true;}
      if(i.chord(...keys)){if(typeof action==='string')startPlayerMove(a,action);else if(action.run)background(action.run(G.S,a,ctx(),createC(a)));return true;}
    }return false;
  }
  function startPlayerMove(a,id){if(!id)return;a._attackStart=now();a._rushRequest=false;startMove(a,id);}
  function targetOf(a){const c=ctx(),fn=a.targetPick || kitOf(a).targetPick;let t=fn?fn(a,c):null;if(Array.isArray(t))t=t.reduce((b,x)=>!b || Math.hypot(x.x-a.x,x.y-a.y)<Math.hypot(b.x-a.x,b.y-a.y)?x:b,null);return alive(t)?t:enemySide(a)?W().player:targets(a).sort((x,y)=>Math.abs(x.x-a.x)-Math.abs(y.x-a.x))[0];}
  function updateEnemy(a,dt){
    const w=W(),c=ctx();if(a.dead || w.cine || !w.combat || !w.player || w.player.hp<=0)return;
    // brain 的缠住状态需要收到每帧，其他动作仍由同一个状态机结算。
    const blocked=motionTick(a,dt),brain=a.brain || kitOf(a).brain;
    if(a.rootT>0 && brain){brain(a,dt,c);return;}if(blocked)return;
    if(a.tele){a.tele.t+=dt;const k=kitOf(a);if(k.onWarnTick)k.onWarnTick(a,a.tele.t/a.tele.dur);if(a.tele.t>=a.tele.dur){const q=a.tele;startMove(a,q.move,{elapsed:q.elapsed});}return;}
    if(a.atk){moveTick(a,dt);if(brain)brain(a,0,c);return;}
    if(a._counter){a._counter=false;a.chainT=0;G.AI.tele(a,CFG.rushCap.counter);return;}
    if(brain && brain(a,dt,c))return;
    // 近战射程缩小时，停靠距离也要缩小，避免在静止玩家面前反复挥空。
    const t=targetOf(a);if(!alive(t))return;a.facing=t.x>a.x?1:-1;G.AI.approach(a,t,(a.range || 30)*ckv(),dt);
    if(a.cool<=0 && tokens()<CFG.maxTokens){const id=G.AI.pickMove(a,c);if(id){G.AI.tele(a,id);a.cool=.7;}}
  }
  // 队友从不连打（rushTick 只在 updatePlayer 里跑）：连打中被换下来的旧队长身上要是还挂着连打，这里收掉
  function updateAlly(a,dt){if(a.rush)stopRush(a);if(W().cine || !W().combat)return;if(motionTick(a,dt))return;if(a.atk){moveTick(a,dt);return;}const t=targetOf(a);if(!t)return;a.facing=t.x>a.x?1:-1;walkTo(a,t.x-a.facing*28,t.y,dt,a.speed);if(a.cool<=0 && Math.abs(t.x-a.x)<65){a.cool=.4;a.combo=(a.combo+1)%3;startMove(a,kitOf(a).combo[a.combo]);}if(a.energy>=100 && Math.random()<CFG.ally.specialChance*dt)background(special(a));}
  function walkTo(a,x,y,dt,speed){const dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy);if(d<1){play(a,a.idleAnim || 'idle');return;}const step=Math.min(d,(speed || a.speed)*dt);W().move(a,dx/d*step,dy/d*step*.6);a.facing=dx<0?-1:1;play(a,'walk');}
  function tweenTo(a,x,y,dur){const x0=a.x,y0=a.y,run=G.runId;return guardedWait(Promise.race([new Promise(res=>W().anims.push({t:0,dur,fn:u=>{if(run!==G.runId)return;a.x=x0+(x-x0)*u;a.y=y0+(y-y0)*u;},res})),G.until(()=>run!==G.runId)]));}
  function ghostBurst(a,n){a.ghostOn=true;for(let i=0;i<n;i++)a.ghosts.push({x:a.x,y:a.y,z:a.z,t:a.ownT,anim:a.anim,frame:a.frameIndex?a.frameIndex():0,facing:a.facing,skin:a.skin,scale:a.scale});}
  function tokens(){return actors().filter(a=>enemySide(a)&&(a.tele || a.atk)).length;}
  function warnDur(m,c){m=getMove(m);return m.warn && m.warn.dur!=null?m.warn.dur:CFG.warnTier[c && c.spec.warnTier || 1][m.warn && m.warn.tier || 'W1'];}
  function shoot(owner,spec,o={}) {
    spec=Object.assign({},spec);const n=spec.n || 1,group={stopped:false};let first;
    for(let i=0;i<n;i++){
      const z=o.z==null ? owner && owner.stand?(owner.z||0)+owner.stand.z+14:18 : o.z,base=spec.ang==null?(owner && owner.facing<0?Math.PI:0):spec.ang,ang=base+(n>1?(i/(n-1)*2-1)*(spec.spread||0)*Math.PI/180:0);
      const s=Object.assign({kind:'bullet',life:2.4,dmg:8,push:8,slot:'shot',reflect:true,hitR:[8,7,18],x:owner?owner.x:0,y:owner?owner.y:160,z,owner,side:enemySide(owner)?'enemy':'player',t:0,dead:false},spec,o,{ang,hitSet:new Set(),firstT:new Map(),nearSet:new Set(),cine:W().cine,_group:group});
      s.vx=spec.vx==null?Math.cos(ang)*(spec.speed ?? 160):spec.vx;s.vy=spec.vy==null?Math.sin(ang)*(spec.speed ?? 160):spec.vy;s._travel=0;W().shots.push(s);if(!first)first=s;
    }return first;
  }
  // 弹体飞满射程熄灭：火球散成一小团烟和火星，宝石碎成几颗绿光点（不再凭空消失）
  function fizzle(s){
    const x=s.x,y=s.y-s.z,o=s.owner,dir=Math.sign(s.vx)||1,fz=s.fizzle;
    if(fz==='fire'){fxAt('smoke',{x,y,n:6,size:4,rise:16,life:.55,spread:8,colour:'#5a4a4a'},o,.7);fxAt('fire_chunks',{x,y,n:5,speed:45,direction:dir},o,.55);fxAt('glint',{x,y,size:6,dur:.15},o,.15);}
    else if(fz==='gem')fxAt('sparkles',{x,y,n:4,radius:5,colour:s.colour||'#70ffb0',period:.3},o,.25);
    else if(fz&&typeof fz==='object')fxAt(fz.name,Object.assign({x,y},fz.kw),o,fz.life);
    if(s.fizzleSfx)snd(s.fizzleSfx,{vol:.45,rate:1.2,x});
    emit('fizzle',{shot:s});
  }
  // 子弹时间计时放在 cine 判断前面：Boss 收尾等演出开着时也照常走完 24f，色调不会一直挂在“再起不能”的画面上；战斗结束就立刻收
  function bulletTick(w,dt){
    if(w._combatSlowT>0){w._combatSlowT-=dt;if(w._combatSlowT<=0)w.slow=1;}
    if(w._bulletTint && (!(w._combatSlowT>0) || !w.combat)){if(G.post)G.post.filter(w._bulletTint,null,{dur:f(8)});w._bulletTint=null;}
  }
  function updateShots(dt){
    const w=W(),tm=G.time;bulletTick(w,dt);if(w.cine && w.cine.by!=='special-run')return;
    for(const s of w.shots){if(s.dead || w.cine && s.cine!==w.cine)continue;let d=dt*(s.side==='enemy'?w.slow:1);if(tm && tm.flowScale()===0){if(!tm.immune.has(s.owner) || s._travel>=8)continue;d=Math.min(d,Math.max(0,8-s._travel)/Math.max(1,Math.hypot(s.vx,s.vy)));s.tsHold=true;}
      const owner=s.owner || {x:s.x,y:s.y,team:s.side==='enemy'?'enemy':'player'};
      const t=s.homingTarget ? targets(owner).includes(s.homingTarget)?s.homingTarget:nearestTarget(owner,Infinity,s) : targetOf(owner);
      if(s.homing && t){let delta=Math.atan2(t.y-s.y,t.x-s.x)-s.ang;delta=Math.atan2(Math.sin(delta),Math.cos(delta));s.ang+=clamp(delta,-s.homing*d,s.homing*d);s.vx=Math.cos(s.ang)*(s.speed ?? 160);s.vy=Math.sin(s.ang)*(s.speed ?? 160);}
      const x0=s.x,y0=s.y,sx0=s.bx!=null?s.bx:x0;s.bx=null;s.t+=d;
      if(s.curve){const xy=point(s.curve,clamp(s.t/(s.curveDur||1),0,1));s.x=xy[0];s.y=xy[1];s.ang=Math.atan2(s.y-y0,s.x-x0);}else{s.x+=s.vx*d;s.y+=s.vy*d;}
      s.z+=(s.vz || 0)*d;s._travel+=Math.hypot(s.x-x0,s.y-y0);s.life-=d;
      const ts=targets(s.owner || {team:s.side==='enemy'?'enemy':'player'});
      for(const t of ts){if(s.dead)break;
        if(t.team==='enemy' && s.side==='player' && !s.nearSet.has(t.uid) && (s.x-t.x)*(t.facing||1)>=0 && Math.abs(t.x-s.x)<=80 && Math.abs(t.y-s.y)<=16){s.nearSet.add(t.uid);const fn=t.onShotNear || kitOf(t).onShotNear;fn&&fn(t,s,ctx());if(s.dead)break;}
        const r=s.hitR,rx=r[0]+(t.bodyW || 6)*(t.scale || 1),ry=r[1],rz=r[2];
        // 连续弹道相交防止高速宝石一步越过较窄的本体。
        //   第一帧从枪口根部 sx0（本体 x）扫起：出手点在替身身前，贴身的敌人不会被弹体“跳过去”
        const dx=s.x-sx0,dy=s.y-y0,u=clamp(((t.x-sx0)*dx+(t.y-y0)*dy)/(dx*dx+dy*dy || 1),0,1),cross=Math.abs(sx0+dx*u-t.x)<=rx && Math.abs(y0+dy*u-t.y)<=ry && Math.abs(s.z-(t.z || 0)-20)<=rz;
        if(!cross || (s.ground||s.fromGround) && t.z>=4 || s.hitSet.has(t.uid))continue;
        const first=!s.firstT.has(t.uid);if(first)s.firstT.set(t.uid,now());const rr=hit(s.owner,t,s,{src:s,shot:s,first});
        if(rr.parry)continue;if(rr.evade || rr.invuln)continue;s.hitSet.add(t.uid);if(rr.dmg&&s.stopAllFirst&&!s._group.stopped){s._group.stopped=true;G.hitStopAll(s.stopAllFirst);}if(rr.dmg&&s.explodeFx)fxAt('explosion',{x:s.x,y:s.y-s.z,size:s.explodeFx},s.owner,.35);s.onHit&&s.onHit(s,t,rr);if(s.splash)for(const tt of ts)if(tt!==t && Math.hypot(tt.x-t.x,(tt.y-t.y)*2)<=s.splash.r)hit(s.owner,tt,Object.assign({},s,{dmg:s.splash.dmg}));if(!s.pierce || s.hitSet.size>s.pierce)s.dead=true;
      }
      // range = 射程（px）：飞满就熄（s.fizzle 给熄灭特效），在射程内照常判定
      const ar=ctx()?ctx().spec.arena:[w.stage.x0,w.stage.x1],spent=s.life<=0 || s.travel&&s._travel>=s.travel || s.range!=null&&s._travel>=s.range;
      if(!s.dead && (spent || s.x<ar[0]-80 || s.x>ar[1]+80)){s.dead=true;if(spent && s.fizzle)fizzle(s);}
    }w.shots=w.shots.filter(s=>!s.dead);
  }
  function hazard(o) {const h=Object.assign({shape:'rect',warn:.5,dur:.3,delay:0,dmg:10,push:8,side:'enemy',once:true,tick:0,guard:'normal',alpha:1,t:0,phase:'warn',dead:false},o,{hitSet:new Set(),firstT:new Map(),nextHit:new Map()});if(h.follow){h.x=h.follow.x;h.y=h.follow.y;}W().hazards.push(h);return h;}
  function inHazard(h,t){if(h.shape==='ellipse')return Math.pow((t.x-h.x)/(h.rx || 10),2)+Math.pow((t.y-h.y)/(h.ry || 8),2)<=1;return t.x>=h.x0 && t.x<=h.x1 && t.y>=h.y0 && t.y<=h.y1;}
  function updateHazards(dt){const w=W();if(w.cine)return;for(const h of w.hazards){if(h.dead)continue;if(G.time && G.time.flowScale()===0 && !G.time.immune.has(h.owner))continue;h.t+=dt*(h.side==='enemy'?w.slow:1);if(h.t<h.delay)continue;const tt=h.t-h.delay;if(tt<h.warn){h.phase='warn';continue;}if(tt>=h.warn+h.dur){h.phase='done';h.dead=true;continue;}const just=h.phase!=='active';h.phase='active';if(just){snd(h.sfx,{rate:h.sfxRate});if(h.fxActive)fxAt(h.fxActive,Object.assign({x:h.x==null?(h.x0+h.x1)/2:h.x,y:h.y==null?(h.y0+h.y1)/2:h.y,w:h.x1-h.x0 || h.rx*2,h:36,dur:h.dur,colour:h.colour,alpha:h.alpha!==1?h.alpha:undefined,hz:h},h.fxKw),h.owner,h.dur);if(h.onActive)h.onActive(h);}
      for(const t of targets(h.owner || {team:h.side==='enemy'?'enemy':'player'})){if(!inHazard(h,t) || h.once && h.hitSet.has(t.uid) || now()<(h.nextHit.get(t.uid) || 0))continue;const first=!h.firstT.has(t.uid);if(first)h.firstT.set(t.uid,now());const rr=hit(h.owner,t,Object.assign({slot:'enemy'},h),{src:h,hazard:true,first,parryAllowed:just && (h.parry || h.guard==='parryOnly')});if(rr.evade || rr.invuln)continue;h.hitSet.add(t.uid);h.nextHit.set(t.uid,now()+(h.tick || .2));if(rr.dmg || rr.parry){h.onHit&&h.onHit(h,t,rr);if(h.consume)h.dead=true;}}
    }w.hazards=w.hazards.filter(h=>!h.dead);}
  function point(pts,u){if(!pts || pts.length<2)return [0,0];if(pts.length===2)return [pts[0][0]+(pts[1][0]-pts[0][0])*u,pts[0][1]+(pts[1][1]-pts[0][1])*u];const v=1-u;return [v*v*pts[0][0]+2*v*u*pts[1][0]+u*u*pts[2][0],v*v*pts[0][1]+2*v*u*pts[1][1]+u*u*pts[2][1]];}
  // 地面突进与预警共用场地边界，飞行俯冲仍按原轨迹出画。
  function dashPath(m,pts){const st=W().stage;if(!m.dash||!st||!pts)return pts;const[lo,hi]=st.bounds();return pts.map(([x,y])=>[clamp(x,lo,hi),clamp(y,st.yMin,st.yMax)]);}
  function beginDash(e,pts,speed,move,res){pts=dashPath(move,pts);if(!pts)return;e.mem.dash={pts,t:0,dur:Math.max(f(1),Math.hypot(pts[pts.length-1][0]-pts[0][0],pts[pts.length-1][1]-pts[0][1])/speed),move,hit:new Set(),res};e.ghostOn=true;}
  function dashTick(e,dt){const d=e.mem.dash;if(!d)return;const x0=e.x,y0=e.y;d.t+=dt;const xy=point(d.pts,clamp(d.t/d.dur,0,1));e.x=xy[0];e.y=xy[1];const m=d.move;
    if(e.mem.statueLunge && Math.min(x0,e.x)<=e.mem.statueLunge.x && Math.max(x0,e.x)>=e.mem.statueLunge.x){const st=e.mem.statueLunge;e.x=st.x+e.facing*-6;e.atk=null;e.tele=null;e.mem.dash=null;e.mem.statueUsed=true;e.mem.statueLunge=null;state(e,'x_stuck');snd('clang');st.onBreak&&st.onBreak();if(st.actor){st.actor.hp=0;ko(st.actor,e);}d.res&&d.res();return;}
    for(const t of targets(e)){const dx=e.x-x0,dy=e.y-y0,u=clamp(((t.x-x0)*dx+(t.y-y0)*dy)/(dx*dx+dy*dy || 1),0,1);if(Math.hypot(t.x-(x0+dx*u),(t.y-(y0+dy*u))*1.5)>(m.dash?m.dash.w:8)+(t.bodyW || 6) || d.hit.has(t.uid))continue;d.hit.add(t.uid);hit(e,t,m,{first:true});if(!e.mem.dash)break;}
    if(d.t>=d.dur && e.mem.dash){e.mem.dash=null;e.ghostOn=false;if(m.diveAlongPath)idle(e);d.res&&d.res();}
  }
  function createC(p){
    const run=G.runId,c=ctx(),valid=()=>run===G.runId&&(!c||ctx()===c);
    return {p,ctx:c,valid,
      wait(sec){const end=now()+sec;return guardedWait(G.until(()=>!valid()||now()>=end));},
      until(fn,timeout=5){const start=now();return guardedWait(G.until(()=>!valid()||fn()||now()>=start+timeout));},
      target:(range=Infinity)=>valid()?nearestTarget(p,range):null,
      aim(t){if(!valid()||!alive(t))return p.facing<0?Math.PI:0;const dx=t.x-p.x;if(dx)p.facing=Math.sign(dx);return Math.atan2(t.y-p.y,dx);},
      dash(x,y,d){if(!valid())return Promise.resolve();const st=W().stage;if(st){const [lo,hi]=st.bounds();x=clamp(x,lo,hi);y=clamp(y,st.yMin,st.yMax);}return tweenTo(p,x,y,d);},
      front:(x0,x1,depth)=>({x0:Math.min(p.x+p.facing*x0,p.x+p.facing*x1),x1:Math.max(p.x+p.facing*x0,p.x+p.facing*x1),y0:p.y-depth,y1:p.y+depth}),
      hitArea:(b,m,o)=>valid()?targets(p).filter(t=>t.x>=b.x0&&t.x<=b.x1&&t.y>=b.y0&&t.y<=b.y1).filter(t=>hit(p,t,m,o).dmg>0):[],
      hitMove:(m,o)=>valid()?hitCheck(p,m).filter(t=>hit(p,t,m,o).dmg>0):[],
      shoot:(s,o)=>valid()?shoot(p,s,o):null,fx:(n,k,o)=>valid()?fxAt(n,k,p,undefined,o):null,
      // 替身手上的出手点（世界坐标 {x, y, z}）：必杀里发射弹体用，ahead = 替身身前多少 px，z = 离替身脚底多高
      hand:(ahead,z)=>shotOrigin(p,{from:'stand',shotAhead:ahead,shotZ:z}),zoom:(...a)=>valid()?G.S.zoom(...a):Promise.resolve(),
      impact:(a,s,h)=>{if(valid())Array.isArray(a)?G.post.impactSeq(a,s,h,{force:true}):G.post.impact(a,s,{force:true});},
      stopAll:s=>valid()&&G.hitStopAll(s),shake:(a,d)=>valid()&&G.shake(a,d),word:(s,a)=>valid()&&word(s,a||p),stand:(s,o)=>valid()&&p.stand&&p.stand.act(s,o),sfx:(...a)=>valid()&&snd(...a),flash:(...a)=>valid()&&G.flash(...a),
      async rush(dur,o={}){if(!valid())return;const r=G.jpFx ? G.jpFx.rush(Object.assign({},kitOf(p).rush,o),p) : Object.assign({},kitOf(p).rush,o);if(p.stand)p.stand.act(r.pose||'rush',{z:r.standZ,depth:r.standDepth,hold:true,len:r.vineLen});
        const effect=rushFx(p,r,dur,o.visual);
        const tick=r.tick||f(4);
        try{for(let t=0,beat=0;t<dur-1e-8&&valid();t+=tick,beat++){
          if(r.pose==='box_rush')G.boxing.rushHit(p.stand,beat);
          if(r.dmg!==false){
            if(r.shot){
              const sh=Object.assign({},r.shot,{slot:'special',energy:0}),org=shotOrigin(p,{from:'stand',shotAhead:r.shotAhead,shotZ:r.shotZ});
              org.z=hittableZ(sh,org.z);shoot(p,sh,org);
            }else for(const a of hitCheck(p,Object.assign({from:'body',slot:'special'},r)))hit(p,a,Object.assign({},r,{slot:'special',energy:0,stop:f(1)}));
          }
          if(!r.wordInterval)word(r.word,p);else if(t===0||Math.floor(t/r.wordInterval)>Math.floor((t-tick)/r.wordInterval))word(r.word,p,{scale:.8,rot:-8,dur:.42});
          await this.wait(tick);
        }}
        finally{if(!valid()&&effect)G.fx.kill(effect);}
      }
    };
  }
  async function special(p){
    const c=ctx(),base=p.kit || G.KITS[p.cid] || {},k=kitOf(p),s=k.special,run=G.runId;if(!s || p._specialCd>0)return false;
    const story=s!==base.special,open=!s.window || s.window(c),use=story && open ? s : base.special;if(!use)return false;const need=use.need==null?100:use.need;
    if(p.energy<need)return false;
    if(need)p.energy=0;p._specialCd=use.cd || 1;state(p,'special');p.iframe=999;
    // 角色自己的必杀：本体摆出招姿势（承太郎指人、乔瑟夫伸手放藤……kit.special.pose，默认逻辑名 special）；剧情专用 U 自己摆
    if(!(story && use===s))play(p,use.pose||'special');const old=W().cine;W().cine={by:p};emit('special',{who:p});
    // 同章结束或换战斗也会使切入失效，旧任务不能再给新场景上演出锁。
    try{if(G.uifx && G.uifx.cutin)await Promise.race([G.uifx.cutin({cid:p.cid,stand:p.standId,portrait:p.cid,title:use.title || use.name,skillText:G.jpFx?.skill(use,p),colours:use.colours,bg:use.bg,dur:CFG.cutin}),G.until(()=>run!==G.runId||ctx()!==c)]);if(run!==G.runId||ctx()!==c)return false;W().cine={by:'special-run',owner:p};const C=createC(p);if(story && use===s)await Promise.race([use.run(G.S,p,c,C),G.until(()=>run!==G.runId||ctx()!==c)]);else await Promise.race([use.run(p,C),G.until(()=>run!==G.runId||ctx()!==c)]);return true;}
    catch(e){if(cancelled(e))return false;throw e;}
    finally {if(run===G.runId&&ctx()===c){p.iframe=Math.max(CFG.hurt.getupIframe,p.invuln || 0);if(!p.dead)idle(p);W().cine=old || null;}}
  }
  function ko(t,att){const c=ctx(),style=c&&c.spec.finish || t.koStyle;if(style==='none' && enemySide(t)){t.hp=1;emit('koBlocked',{e:t});return;}
    cancelRush(t);
    if(t.team==='object'){t.dead=true;state(t,'broken');const b=t.breakable;play(t,b&&b.anim || 'broken');if(b&&b.frames)t.frozen=b.frames[1];b&&b.onBreak&&b.onBreak(G.S,b);emit('break',{obj:t});return;}
    if(t===W().player || t.team==='ally' || t.vip){state(t,'down');play(t,'down');t.atk=null;t.tele=null;t.downT=2.2;return;}
    if(t.boss && ['ko','draw','shatter'].includes(style)){t._finishing=bossFinish(t,att,{style});background(t._finishing);return;}
    t.dead=true;t.atk=null;t.tele=null;state(t,'dead');play(t,'down');const run=G.runId,x=t.x,dir=att?Math.sign(t.x-att.x)||att.facing:1;
    W().anims.push({t:0,dur:1,fn:u=>{if(run!==G.runId)return;t.x=x+dir*35*Math.min(1,u/.6);t.z=u<.6?26*Math.sin(Math.PI*u/.6):u<.8?5*Math.sin(Math.PI*(u-.6)/.2):0;t.alpha=u>.8?1-(u-.8)/.2:1;},res:()=>{if(run!==G.runId)return;t.remove=true;t.onKo&&t.onKo(t);}});
  }
  async function bossFinish(e,att,o={style:'ko'}){
    if(e._koDone)return;e._koDone=true;e.dead=true;e.atk=null;e.tele=null;cancelRush(e);const w=W(),old=w.cine,run=G.runId,c=ctx(),valid=()=>run===G.runId&&ctx()===c,guard=async p=>{try{await Promise.race([Promise.resolve(p),G.until(()=>!valid())]);return valid();}catch(e){if(cancelled(e))return false;throw e;}};w.cine={by:'finish'};
    // 用连打打死的：拳声和拳影在这里就收（收尾演出里 rushTick 不跑，演完战斗随即结束，以前拳声就一直响下去）。本体和替身保持连打的样子，
    //   下面收尾的那一轮替身连打直接接上；留给 updatePlayer 收的话会先放回站立，替身闪一下、本体从指挥的姿势变成站着
    if(att && att.rush){cancelRush(att);if(att.state==='rush'){att.atk=null;att.ghostOn=false;state(att,'idle');}}
    G.hitStopAll(f(18));G.post.impactSeq(o.style==='draw'?['invert']:['invert',att&&att.stand?({starplat:'purple',hiero:'green',magred:'red',chariot:'blue'}[att.stand.id] || 'purple'):'purple'],f(2),0,{force:true});
    if(G.S && G.S.zoom && !await guard(G.S.zoom(1.35,e,-28,.2)))return;if(!valid())return;G.flash(f(8),.5);G.slowAll(.25,.6);e.ghostOn=true;ghostBurst(e,3);play(e,'hurt');
    const x=e.x,dir=att?att.facing:1;const flight=new Promise(res=>w.anims.push({t:0,dur:.6,fn:u=>{if(valid()){e.x=x+dir*35*u;e.z=24*Math.sin(Math.PI*u);}},res}));
    if(!await guard(Promise.all([flight,att?createC(att).rush(.6,{dmg:false}):Promise.resolve()])))return;e.ghostOn=false;
    if(e.stand && e.stand.visible){fxAt(o.style==='draw'?'stand_out':'shatter',{cid:e.stand.id,x:e.stand.x,y:e.stand.y-(e.z||0)-e.stand.z,pieces:30,dur:o.style==='draw'?.25:.9},e,.9);e.stand.hide();}else if(o.style==='shatter')fxAt('shatter',{cid:e.cid,x:e.x,y:e.y-e.z,pieces:18,dur:.7},e,.7);
    e.z=0;play(e,'down');if(G.fx)G.fx.dustAt(e.x,e.y,0,8);snd('thud');snd('ko_hit');if(!await guard(G.uifx && G.uifx.title?G.uifx.title(o.style==='draw'?'draw':'saiki',{x:320,y:230,pop:.12,dur:1.2}):G.wait(1.2,'ui')))return;snd('jingle_victory');if(G.S && G.S.zoom && !await guard(G.S.zoom(1,null,null,.2)))return;if(!valid())return;w.zoom=null;w.cine=old || null;e.onKo&&e.onKo(e);
  }
  function drawPixel(P,layer){if(layer!=='mid' || W().insert)return;const w=W(),cx=G.cam.x || 0,cy=G.cam.y || 0,px=G.px;
    for(const h of w.hazards)if(!h.hidden && h.phase==='warn'){const a=Math.floor(now()*16)%2?.7:.35;if(h.shape==='ellipse'){for(let i=0;i<24;i++){const t=i*Math.PI/12,t2=(i+1)*Math.PI/12;px.line(P,h.x-cx+Math.cos(t)*h.rx,h.y-cy+Math.sin(t)*h.ry,h.x-cx+Math.cos(t2)*h.rx,h.y-cy+Math.sin(t2)*h.ry,'#ff3030',a);}}else {px.line(P,h.x0-cx,h.y0-cy,h.x1-cx,h.y0-cy,'#ff3030',a);px.line(P,h.x0-cx,h.y1-cy,h.x1-cx,h.y1-cy,'#ff3030',a);}}
    for(const a of actors())if(a.tele && a.tele.tier==='W4' && a.tele.path){const p=a.tele.path;let last=point(p,0);for(let i=1;i<=24;i++){const next=point(p,i/24);if(i%2)px.line(P,last[0]-cx,last[1]-cy,next[0]-cx,next[1]-cy,'#ff4040',.8);last=next;}}
    for(const s of w.shots){
      if(s.kind==='img')continue;const x=s.x-cx,y=s.y-s.z-cy;
      if(s.draw){s.draw(P,x,y,s);continue;}
      // 弹体外观沿用真实弹道，视觉放大不改变碰撞范围。
      if(s.kind==='gem')G.FX.gem(P,x,y,{size:s.big?2:1,vx:s.vx,vy:s.vy,trail:s.big?32:16});
      else if(s.kind==='ankh'){
        const size=s.visualSize || s.size || 34,sp=Math.hypot(s.vx,s.vy);
        if(sp>1)for(let i=5;i>0;i--)G.FX.fireball(P,x-s.vx/sp*i*7,y-s.vy/sp*i*7,size*.14*(1-i/7),{heat:1-i*.08,alpha:1-i*.12});
        G.FX.fire_ankh(P,x,y,s.t,0,{size,grow:.08});
      }else if(s.kind==='fireball'){
        // 火球带一小段拖尾（沿飞行方向往后 3 团，越往后越小越暗）
        const r=s.r || 6,sp=Math.hypot(s.vx,s.vy);
        if(sp>1 && s.trail!==false)for(let i=3;i>0;i--)G.FX.fireball(P,x-s.vx/sp*i*r*.75,y-s.vy/sp*i*r*.75,r*(1-i*.2),{heat:1-i*.15,alpha:1-i*.2});
        G.FX.fireball(P,x,y,r,{heat:1});
      }
      else{px.rect(P,x-(s.r || 3),y-(s.r || 3),(s.r || 3)*2,(s.r || 3)*2,s.colour || '#ff6030',1);px.line(P,x,y,x-s.vx*.018,y-s.vy*.018,'#ffe080',.5,2);}
    }
    if(G.J25 && G.J25.drawPixel)G.J25.drawPixel(P,layer);
  }
  function drawShot(g,s,cx,cy){if(s.image && typeof s.image==='object'){const a=G.atlas(s.image.cid);a.draw(g,s.image.logical || s.anim || 'idle',Math.floor(s.t*12),s.x-cx,s.y-s.z-cy,{flip:s.vx<0});}else {const im=G.image(s.image);if(im)g.drawImage(im,s.x-cx-im.width/2,s.y-s.z-cy-im.height/2);}}
  G.combat={CFG,updatePlayer,updateAlly,updateEnemy,updateShots,updateHazards,drawPixel,drawShot,startMove,hitCheck,hit,ko,shoot,hazard,gainEnergy,special,bossFinish,kitOf,resetActor,stopRush,warnDur,fxAt,tweenTo,tokens,walkTo,ghostBurst,createC,standFront,shotOrigin,hittableZ,midY};
  G.AI={dist:(e,t)=>Math.hypot(e.x-t.x,e.y-t.y),aligned:(e,t,dy=6)=>Math.abs(e.y-t.y)<=dy,approach:(e,t,keep,dt)=>{if(Math.abs(t.x-e.x)>keep)walkTo(e,t.x-Math.sign(t.x-e.x)*keep,t.y,dt,e.speed);},kite:(e,t,keep,dt)=>walkTo(e,t.x-Math.sign(t.x-e.x)*keep,t.y,dt,e.speed),
    pickMove(e,c){const t=targetOf(e);if(!t)return null;if(e.pattern)return this.next(e);const ids=(e.moves || []).filter(id=>{const m=getMove(id),r=m && (m.melee!==false?ckReach(m.range):m.range);return m && !(e.moveCd[id]>0) && (!r || Math.abs(e.x-t.x)>=r[0] && Math.abs(e.x-t.x)<=r[1]) && (!m.cond || m.cond(e,t,c));});let n=ids.reduce((s,id)=>s+(getMove(id).weight==null?1:getMove(id).weight),0)*Math.random();return ids.find(id=>(n-=getMove(id).weight==null?1:getMove(id).weight)<=0) || null;},
    next(e){if(!e.pattern || !e.pattern.length)return null;return e.pattern[e.patternI++%e.pattern.length];},
    tele(e,id,o={}){if(!getMove(id))return null;const m=normMove(id),t=o.target || targetOf(e),d=Math.max(f(1),warnDur(m,ctx())-(e.mem.startupMinus || 0));if(t)e.facing=t.x>e.x?1:-1;let path=m.warn&&m.warn.path?m.warn.path(e,ctx()):null;if(!path && m.warn && m.warn.tier==='W4')path=[[e.x,e.y],[e.x+e.facing*(m.dash?m.dash.dist:160),t?t.y:e.y]];path=dashPath(m,path);e._telePath=path;e.tele={move:id,t:0,dur:d,tier:m.warn&&m.warn.tier || 'W1',target:t,path,elapsed:Math.min(m.active[0],m.warn&&m.warn.dur!=null?m.warn.dur:m.active[0])};state(e,'windup');play(e,m.body || 'cmd');e.moveCd[id]=m.cd || 0;
      if(m.warn?.word)word(m.warn.word,e,{scale:.8,rot:-8,dur:Math.min(d,.6)});const tier=e.tele.tier;if(tier==='W1'||tier==='W2')e.emote={text:tier==='W1'?'!':'!!',t:d};if(tier==='W5'){e.outline='#c040ff';if(m.guard!=='parryOnly')m.guard='none';snd('menacing');}if(tier==='W6' && G.uifx)background(G.uifx.cutin({enemy:true,portrait:m.warn.portrait || e.cid,title:m.warn.title,dur:.6}));if(m.hazard && m.hazardAt===0){makeMoveHazards(e,m);e._preHazard=true;}return e.tele;},
    use:(e,id,o)=>o && o.skipWarn===false?G.AI.tele(e,id):startMove(e,id),threat:(e,p)=>p.atk && hitCheck(p,p.atk,e)?Math.max(0,p.atk.active[0]-p.atkT):-1,
    dash:(e,pts,speed,o={})=>new Promise(res=>beginDash(e,pts,speed,normMove(o.move || {dmg:0}),res)),blink(e,x,y,o={}){ghostBurst(e,3);e.x=x;e.y=y;fxAt('glint',{x,y:y-20,size:10},e,.2);word(o.word,e);},hide:(e,on,o={})=>{e.untargetable=on;e.hidden=on;e.alpha=on?o.alpha || 0:1;},summon:(spec,o)=>ctx() && ctx().spawn(Object.assign({},spec,o)),hazard,shoot,
    cut(e,s){if(!s.cuttable || s.fromGround || s.dead)return false;s.dead=true;fxAt('slash_arc',{x:s.x,y:s.y-s.z,size:16},e,.3);fxAt('fire_chunks',{x:s.x,y:s.y-s.z,n:12},e,.3);word('被劈开了！',e);snd('slash');return true;},
    clones(e,n,o={}){const cs=[];for(let i=0;i<n;i++){const a=new G.Actor(e.cid,e.x+(i?1:-1)*16,e.y+(i?1:-1)*5,{team:'enemy',kit:e.kit,boss:false,hp:e.maxHp,speed:e.speed,stand:e.standId,dmgOut:o.dmgMul || .5,shadow:false,alpha:.5});a.moves=e.moves;a.brain=()=>false;a.dmgMul=()=>0;a.onHitBy=()=>{word(o.word || '残像！',a);return 'evade';};a._cloneOf=e;W().stage.actors.push(a);cs.push(a);}return cs;}
  };

  Object.assign(P, {
    cancelRush, targetOf, shoot, hazard, beginDash, dashTick, ko,
  });
  for (const link of P.links) link();
})();
