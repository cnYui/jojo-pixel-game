// 战斗规则集中在这里，剧情仅订阅事件，避免教学、Boss 与玩家各自维护一套伤害判定。
// combat.js 按顺序拆成 2 份，这是第 1 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_combat || (window.JOJO_PARTS.engine_combat = { links: [] });
  // 后面几份里的名字，最后一份装完时接上。
  let cancelRush, targetOf, shoot, hazard, beginDash, dashTick, ko;
  P.links.push(() => ({
    cancelRush, targetOf, shoot, hazard, beginDash, dashTick, ko,
  } = P));

  const G = window.G, f = n => n / 60;
  const CFG = {
    comboBufFrom:f(2), comboBuf:f(12), rushEntryWin:f(15), rushEntryPresses:1,
    rushSustain:f(12), rushMax:f(90), rushCd:f(30), rushStopPerHit:f(1), rushHurtStun:f(4),
    fin:{dmg:16,push:40,stopAll:f(8),recover:f(24),energy:4},
    dodge:{dist:48,dur:f(14),iframe:f(10),cd:f(30),yMul:.6},
    graze:{win:f(6),energy:10,nextMul:1.3,nextT:f(30),word:'看穿！',bullet:{k:.3,dur:f(24),cd:3,bossOnly:true,tintAmount:.35}},
    guard:{mul:.2,pushLight:8,pushHeavy:16,energy:1,releaseLock:f(4)},
    parry:{win:f(6),lockout:.35,energy:15,stun:f(30),poiseDmg:25,stopAll:f(6),word:'キィン！'},pierceLeak:.3,
    hurt:{light:f(12),heavy:f(24),heavyPush:24,down:f(30),getupIframe:f(30)},invuln:{heavy:f(33),light:f(10)},
    ally:{downT:2.2,getupHp:.6,getupIframe:1,energyMul:.5,specialChance:.3},
    energy:{max:100,j:2,rushHit:1,shotHit:1,fin:4,hurt:4,hurtEvery:f(20),guard:1,graze:10,parry:15},lowHp:.25,
    stop:{light:f(3),heavyAll:f(6),rush:f(1),finAll:f(8),specialAll:f(12),specialHold:.2,bossKoAll:f(18),parryAll:f(6)},
    shake:{light:[1,f(6)],mid:[3,f(15)],heavy:[5,.5]},
    poise:{j12:10,j3:25,rush:3,shot:2,parry:25,breakStun:f(90),breakMul:1.2,regen:f(120)},
    armorTiers:['W2','W5','W6'],rushCap:{after:f(45),mul:.6,counter:'BOSS_BURST'},
    wallSlam:{minPush:40,bounce:8,sfx:'wall_slam',crack:12},
    warnTier:{1:{W1:f(24),W2:f(45),W3:1,W4:f(36),W5:f(45),W6:1},2:{W1:f(20),W2:f(40),W3:f(50),W4:f(30),W5:f(40),W6:1},3:{W1:f(18),W2:f(36),W3:f(45),W4:f(28),W5:f(36),W6:1},4:{W1:f(16),W2:f(30),W3:f(40),W4:f(24),W5:f(30),W6:1}},
    enemyDmg:{light:8,mid:12,heavy:20,super:30},maxTokens:2,cutin:.92,
    failSlow:{k:.3,dur:.5},failSepia:.6,assistMul:.7,assistAfter:2,
    // 重击受击反馈：flash 满亮 hold 帧再衰减 decay 帧（界面时钟；≥ 2/60 s 一帧闪铁律），reduceFlash 开启时 alpha 乘 reduceMul；
    //   squash 命中后头 frames 帧倾斜 lean px、抽行压矮 1/drop
    flash:{peak:1,hold:f(3),decay:f(4),reduceMul:.35},squash:{frames:2,lean:2,drop:8}
  };
  const W = () => G.world, now = () => G.clk.world, ctx = () => W().fight;
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  // 擦身子弹时间的色调：替身 id → post.js 认识的时停色调（stands.json 的 impact 色；红色魔术师用 ts_red）
  const TS_TINT = {starplat:'ts_purple',hermit:'ts_purple',hiero:'ts_green',chariot:'ts_blue',fool:'ts_yellow',magred:'ts_red',theworld:'ts_yellow'};
  // 命中点高度：目标身体中段（矮的伊奇、高的波鲁纳雷夫都落在身上；以前固定脚底上 22–24 px，伊奇的火花飘在头顶上）
  const midY = t => t.y-(t.z||0)-Math.round(Math.min(30,(t.topPx?t.topPx():44)*(t.scale||1)*.55));
  // 格挡 / 弹反火花的位置：替身挡在身前就画在替身前面（替身 x + 面朝 × 8），没有替身就画在本体身前 10 px
  // 替身和本体一起缩放（第5章脑内战把本体缩到 0.5）：替身身前 / 出手点的像素偏移都乘本体的 scale
  const scOf = a => (a && a.scale) || 1;
  const frontX = t => {const s=t.stand,f=t.facing||1,k=scOf(t);return s&&s.visible&&s.atlas&&s.kind!=='vine'?s.x+f*8*k:t.x+f*10*k;};
  const cancelled = e => G.cancelled && G.cancelled(e);
  const guardedWait = p => Promise.resolve(p).catch(e=>{if(cancelled(e))return false;throw e;});
  const background = p => Promise.resolve(p).catch(G.cancelIgnore);
  const actors = () => W().stage ? W().stage.actors : [];
  const enemySide = a => a && a.team === 'enemy';
  const alive = a => a && !a.remove && !a.dead && a.hp > 0 && !a.untargetable && a.visible !== false;
  const targets = a => actors().filter(t => t !== a && alive(t) && (enemySide(a) ? t === W().player || t.team === 'ally' || t.vip : t.team === 'enemy' || t.team === 'object'));
  function nearestTarget(a,range=Infinity,from=a) {
    let best=null,dist=range;
    for(const t of targets(a)){const d=Math.hypot(t.x-from.x,t.y-from.y);if(d<=dist){best=t;dist=d;}}
    return best;
  }
  const emit = (type,data) => { if (G.dbg && G.dbg.ev) G.dbg.ev(type,data); const c=ctx(); if(c && c.emit)c.emit(type,data); };
  const snd = (name,o) => name && G.audio && G.audio.sfx && G.audio.sfx(name,o);
  const word = (text,a,o) => text && G.uifx && G.uifx.sfx && G.uifx.sfx(text,a,o);
  const fxAt = (name,kw,a,life,o={}) => G.fx && G.fx.spawn ? G.fx.spawn(name,kw,Object.assign({by:a,life},o)) : null;
  // 替身身前（面朝方向 ahead px、手臂高度 = 替身图高一半）的世界坐标；没亮替身 / 非人形替身就用本体
  function standFront(a,ahead=0){
    const s=a.stand,f=a.facing||1,k=scOf(a);
    if(s&&s.visible&&s.kind==='humanoid'&&s.atlas){const top=s.atlas.topPx?s.atlas.topPx():48;return {x:s.x+f*ahead*k,y:a.y,z:(a.z||0)+s.z+top*.5*k};}   // 替身 z 是相对本体的，要加本体自己的 z（同 stand.origin()）
    return {x:a.x+f*(ahead+10)*k,y:a.y,z:(a.z||0)+(a.topPx?a.topPx()*k:44)*.5};
  }
  // 弹体出手点（2026-10-09 晚）：只给 {x, y, z}。以前 moveTick 把整个角色对象当 o 并进弹体：角色的 burn（null）盖掉火球的燃烧、
  //   energy（0–100）变成命中给的能量、speed（走速）变成追踪弹的速度，z = 角色 z = 0（火球贴地飞、打不中站着的人）。
  //   from 'stand'（人形替身亮着）= 替身身前 shotAhead px、替身手臂高度（m.shotZ 可指定离替身脚底的高度）；
  //   其他 = 本体身前、胸口高（最多 30 px，飞着的人另加自己的 z）
  function shotOrigin(a,m){
    const s=a.stand,f=a.facing||1,k=scOf(a);
    // bx = 枪口根部（本体 x）：弹体第一帧从这里扫到出手点，贴身的敌人也打得到（出手点在替身身前 30 多 px）
    // 招式里写的 shotAhead / shotZ 是原尺寸的像素，人物缩了 G.D.ck 倍，出手点（手的位置）也要跟着缩；缺省的 top*.6 本来就是缩过的 topPx，不再乘
    if(m.from==='stand'&&s&&s.visible&&s.kind==='humanoid'&&s.atlas){const top=s.atlas.topPx?s.atlas.topPx():48,ck=ckv();return {x:s.x+f*(m.shotAhead==null?12:m.shotAhead)*k*ck,y:a.y,z:s.z+(m.shotZ==null?top*.6:m.shotZ*ck)*k,bx:a.x};}
    const h=(a.topPx?a.topPx():44)*k;
    return {x:a.x+f*(m.shotAhead==null?8:m.shotAhead)*k*ckv(),y:a.y,z:(a.z||0)+Math.min(h*.55,30*k*ckv()),bx:a.x};
  }
  // 弹体高度落在“能打到站着的人”的带子里：updateShots 按 |弹 z − 目标 z − 20| ≤ hitR[2] 判，出手点太高会从头顶飞过去
  function hittableZ(spec,z){const rz=(spec.hitR||[8,7,18])[2];return clamp(z,20-rz+2,20+rz-2);}
  // 连打特效按 kit.rush.fx 分：只有白金之星（'fists'）出紫色拳影墙；阿布德尔是火焰洪流、波鲁纳雷夫是刺剑残影；
  //   宝石（弹体）、藤蔓（替身自己画）、沙（替身出手时扬沙）不另加。位置每帧跟着替身身前走，不挂在本体腰上
  function rushFx(a,r,dur,visual){
    const kind=r.fx||null,f=()=>a.facing||1,fy=()=>{const p=standFront(a);return p.y-p.z;};
    if(kind==='fists'||kind==='thrust'){
      // 拳影墙从替身胸口（替身 x + 8，技术约定 §4.12 chest()）打出去、拳头伸 14 px：最远的拳头前沿 ≈ 本体前 58 px = 连打判定 52 + 体宽，
      //   以前从替身前 20 px、伸 19.5 px，拳头碰到 70 px 外的人却打不到
      const ahead=kind==='thrust'?16:8,kw={fist:kind==='thrust'?'thrust':r.fist||a.standId,direction:f,x:()=>standFront(a,ahead).x,y:fy};
      if(dur!=null)kw.t1=dur;if(kind==='thrust')Object.assign(kw,{colour:'#c8d8ff',spread:22,rate:36});else kw.reach=14;
      return fxAt('rush',Object.assign(kw,visual),a,(dur==null?CFG.rushMax:dur)+.35);
    }
    if(kind==='fire'){const reach=ckReach(r.reach||[0,80])[1]||80;return fxAt('fire_jet',{x0:()=>standFront(a,12).x,x1:()=>a.x+f()*reach*scOf(a),y:fy,thick:1.1},a,dur==null?CFG.rushMax:dur);}
    return null;
  }
  // 连打追身：J3 把人挑飞 / 打退 24 px 后，连打判定（白金之星 6–52）够不着，整段连打打空气、终结也落空。
  //   进连打和每一跳都看一眼正前方 reach + 48 px 内最近的敌人，比 reach − 12 远就往前滑过去（每帧最多 4 px，撞墙停）；弹体连打不追
  function chaseNeed(a,r){
    if(!r || r.shot || r.chase===false)return 0;
    const f=a.facing||1,reach=ckReach(r.reach||[0,40])[1],dep=(r.depth||10)+6;let best=null;
    for(const t of targets(a)){if(t.team==='object')continue;const dx=(t.x-a.x)*f;if(dx<0 || dx>reach+48 || Math.abs(t.y-a.y)>dep)continue;if(best==null || dx<best)best=dx;}
    return best==null?0:Math.max(0,best-(reach-12));
  }
  // 连打提前结束：拳影墙不再出新拳（已经打出去的拳头照常收回），火焰洪流直接停
  function trimFx(e){if(!e||e.dead)return;const el=Math.max(0,((G.clk&&G.clk[e.clock])||0)-e.t0);if(e.name==='rush'){e.kw.t1=el;e.life=el+.35;}else e.life=el;}
  const play = (a,name,o) => a.play && a.play(name,o);
  // 离开格挡（松手、被打、闪避、出招）时收掉格挡特效（阿布德尔的火墙等，kit.guard.fx）
  // 离开连打也一样：拳声循环只在 rushTick 到点收尾时停，连打中按 L 格挡、按 U 放必杀切走了状态，连打就没人收，拳声一直响（用户实测）
  const state = (a,s) => {if(a._guardFx && s!=='guard'){if(G.fx)G.fx.kill(a._guardFx);a._guardFx=null;}if(a.rush && s!=='rush')cancelRush(a);a.state=s; a.stateT=0;};
  const idle = a => { a.atk=null; a.tele=null; a._preHazard=false; a.outline=null; a.auraFlame=null; a.ghostOn=false; state(a,'idle'); play(a,a.idleAnim || 'idle'); if(a.stand)a.stand.idle(); };
  const getMove = m => typeof m === 'string' ? G.MOVES[m] : m;
  const kitOf = a => Object.assign({},a.kit || G.KITS[a.cid] || {},ctx() && ctx().spec.kitOverride && ctx().spec.kitOverride[a.cid] || {});
  // 人物整体缩了 G.D.ck 倍：近战 / 连打的判定距离跟着缩（≥150 的是远程光束，不缩）；_ck 标记防止规范化过的招式被再缩一次
  const ckv = () => (G.D && G.D.ck) || 1;
  const ckReach = r => Array.isArray(r) && r.length>1 && r[1]<150 ? r.map(v=>Math.round(v*ckv())) : r;
  function normMove(m) {const o=normMove0(m);if(o._ck)return o;o._ck=true;if(o.melee!==false)o.reach=ckReach(o.reach);return o;}
  function normMove0(m) {return Object.assign({slot:'enemy',dur:.5,active:[0,.1],reach:[0,40],depth:8,zr:26,from:'body',dmg:0,push:0,guard:'normal',hits:1,every:0,parryBreak:true,sfxHit:'punch',fxHit:'light'},getMove(m) || {});}
  function gainEnergy(a,n,reason) {
    if(!a || !n || enemySide(a))return;
    if(ctx()?.spec.singleActive && a!==W().player)return;
    const old=a.energy || 0; a.energy=clamp(old+n*(a===W().player ? 1 : CFG.ally.energyMul),0,CFG.energy.max);
    if(old<100 && a.energy>=100){if(a===W().player && G.hud)G.hud.flashEnergy(); else snd('meter_full');}
  }
  function resetActor(a) {
    if(a.rush && a.rush.loop && a.rush.loop.stop)a.rush.loop.stop(.05);
    if(a.mem && a.mem.buzz && a.mem.buzz.stop)a.mem.buzz.stop(.05);
    if(a._guardFx){if(G.fx)G.fx.kill(a._guardFx);a._guardFx=null;}
    Object.assign(a,{hp:a.maxHp,energy:0,stopT:0,iframe:0,invuln:0,rootT:0,rootImmuneT:0,rootBy:null,stunT:0,burn:null,breakT:0,poise:a.poiseMax || 0,poiseIdleT:0,chainT:0,chainGapT:0,nextMul:1,nextMulT:0,dead:false,remove:false,atk:null,atkT:0,tele:null,rush:null,rushCdT:0,dodgeCd:0,combo:-1,ghostOn:false,ghosts:[],state:'idle',stateT:0,vx:0,vy:0,vz:0,rot:0,alpha:1,outline:null,firstParryDone:false,parryUntil:-Infinity,lastGuardPressT:-Infinity,parryLockUntil:-Infinity,tsGuard:false,mem:{}});
    play(a,a.idleAnim || 'idle'); if(a.stand){a.stand.skin=null;a.stand.idle();}
  }
  function origin(a,m) {return m.from==='stand' && a.stand ? a.stand.origin() : a;}
  function hitCheck(a,m,t) {
    m=normMove(m); const o=origin(a,m),sc=a.scale || 1;
    const test=t=>{
      if(t.breakable&&t.breakable.upward){return alive(t)&&Math.abs(t.x-o.x)<=24&&Math.abs(t.y-o.y)<=18&&(t.breakable.slots||['J3','rush','special']).includes(m.slot);}   // slots：哪些招能往上打到它（第2章力量的眼睛加了连打收尾 fin）
      if(!alive(t) || Math.abs((t.z||0)-(o.z||0))>m.zr)return false;
      if(m.shape && m.shape.kind==='circle')return Math.hypot(t.x-o.x,t.y-o.y)<=m.shape.r*sc+(t.bodyW||6)*(t.scale||1);
      const dx=(t.x-o.x)*(a.facing||1),bw=(t.bodyW||6)*(t.scale||1);
      return dx>=m.reach[0]*sc-bw && dx<=m.reach[1]*sc+bw && Math.abs(t.y-o.y)<=m.depth*Math.max(sc,t.scale||1);
    };
    return t ? test(t) : targets(a).filter(test);
  }
  // 击退：先快后慢。位移走累计曲线 pushPos(u)=1-(1-u)^3（速度 ∝ 3(1-u)^2，积分正好是 1），
  //   总位移和以前恒速 0.18 s 完全相同，只是前面更冲、后面收住。
  //   撞墙：以前看“这一步被墙挡掉一半以上”，恒速时等于墙离目标不到整段击退的 97%（40 px 的击退是 38.9 px）；
  //   缓出以后末几步每步不到 1 px，这个判法会把“刚好贴墙”也算撞，所以改成累计：被墙吃掉的位移 > 击退量的 2.8% 才算撞，边界和以前一致
  const PUSH_DUR=.18,pushPos=u=>1-Math.pow(1-u,3);
  function shove(t,att,push) {
    if(!push)return; const dir=att ? Math.sign(t.x-att.x)||att.facing||1 : 1;
    t._push={t:0,u:0,d:push*dir,mag:Math.abs(push),lost:0};
  }
  function poiseHit(t,n) {
    if(!t.poiseMax || t.breakT>0)return;
    t.poise=Math.max(0,t.poise-n);t.poiseIdleT=0;
    if(t.poise<=0){t.breakT=CFG.poise.breakStun;t.atk=null;t.tele=null;state(t,'broken');play(t,'hurt');word('破绽！',t);fxAt('sparkles',{x:t.x,y:t.y-48,n:4,radius:8,colour:'#ffd83c',period:.5},t,t.breakT);}
  }
  function evade(t,att,m,o) {
    emit('evade',{who:t,src:o.src || m});
    // source 保存首个重叠，而不是每次 K 重新认领持续危险区。
    if(o.first !== false && !t.grazed && now()-t.dodgeT0<=CFG.graze.win+1e-8 && now()>=t.dodgeT0){
      t.grazed=true;t.nextMul=CFG.graze.nextMul;t.nextMulT=CFG.graze.nextT;gainEnergy(t,10,'graze');
      fxAt('glint',{x:t.x,y:t.y-40,size:8,dur:.25},t,.25);word(CFG.graze.word,t);snd('dodge_perfect');emit('graze',{who:t,src:o.src || m,boss:!!(att&&att.boss)});
      // 子弹时间的色调（规划 §3.5：timestop_world(amount .35, tint 角色色)，抖动淡入淡出）：以前传 'ts_' + cid（ts_jotaro…），
      //   post 不认识，只记 post_unknown、什么都不画；淡入以后也没人收。现在按替身取 post 认识的 ts_* 色调，子弹时间结束（bulletTick）时淡出
      if(att && att.boss && now()>=(t._bulletNext || 0)){const w=W(),tint=TS_TINT[t.stand&&t.stand.id || t.standId] || 'ts_gray';t._bulletNext=now()+3;w.slow=.3;w._combatSlowT=f(24);
        if(G.post){if(w._bulletTint && w._bulletTint!==tint)G.post.filter(w._bulletTint,null);G.post.filter(tint,CFG.graze.bullet.tintAmount,{dur:f(6)});w._bulletTint=tint;}}
    }
    return {evade:true,dmg:0};
  }
  function parry(t,att,m,o) {
    gainEnergy(t,15,'parry');emit('parry',{who:t,att,move:o.src || m});snd('parry');word(CFG.parry.word,t);G.hitStopAll(CFG.parry.stopAll);
    if(G.fx)G.fx.hit(frontX(t),midY(t),'parry',{by:t,accent:t.stand&&t.stand.color||'#ffffff'});
    if(!t.firstParryDone){t.firstParryDone=true;if(G.post)G.post.impact('bw3',f(2));}
    if(att && att.atk && m.parryBreak!==false){att.atk=null;att.tele=null;}
    if(m.onParried && m.onParried(att,t,ctx())===true){if(o.shot)o.shot.dead=true;return {parry:true,dmg:0,handled:true};}
    const k=kitOf(t).parry || {},s=o.shot;
    if(s){
      if(k.effect==='reflect' && s.reflect!==false){s.owner=t;s.side='player';s.vx=-s.vx;s.vy=-s.vy;s.ang=Math.atan2(s.vy,s.vx);s.hitSet.clear();s.firstT.clear();s.life=Math.max(s.life,.8);}
      else s.dead=true;
    }
    if(att){att.stunT=CFG.parry.stun;att._hurtDur=CFG.parry.stun;att.atk=null;att.tele=null;state(att,'hurt');play(att,'hurt');poiseHit(att,25);att.flash=f(2)*7;
      if(['root','sink'].includes(k.effect)){att.rootT=Math.max(att.rootT,k.dur || .5);att.rootBy=t;fxAt('vines',{x:att.x,y:att.y,n:5,h:35,colour:k.fx==='firerope'?'#ff6030':'#70ffb0'},t,att.rootT);}
    }
    return {parry:true,dmg:0};
  }
  // 受击白闪：把“时长”和“alpha”拆开。轻击不变（alpha .9，随世界时间 7/s 衰减）。
  //   重击（带 flashTarget 的招）以前把 flashTarget×7 同时当衰减时长和 alpha：2/60 s 的招只剩 23% 的白、2 帧，比轻击还弱。
  //   现在 alpha 拉满，按界面时钟满亮 CFG.flash.hold 帧再线性衰减 CFG.flash.decay 帧；界面时钟不被全局顿帧冻住，
  //   闪白正好落在顿帧的冻结画面里。reduceFlash 开启时 alpha 乘 CFG.flash.reduceMul。被格挡住的重击保持旧值；
  //   同时记下命中后头 2 帧的倾斜 / 压扁（world.js 画，物件不压）
  function hitFlash(t,att,m,guarded){
    if(!m.flashTarget || guarded){t.flash=Math.max(t.flash || 0,m.flashTarget ? m.flashTarget*7 : .9);return;}
    const F=CFG.flash,k=G.settings && G.settings.reduceFlash ? F.reduceMul : 1,dir=att ? Math.sign(t.x-att.x)||att.facing||1 : 1;
    t._flashFx={t0:G.clk.ui,peak:F.peak*k,hold:Math.max(F.hold,m.flashTarget),decay:Math.max(F.decay,m.flashTarget)};
    if(t.team!=='object')t._squash={t0:G.clk.ui,dir};
  }
  function hit(att,t,move,o={}) {
    const m=normMove(move),slot=m.slot,info={slot,shot:o.shot||null,rushHits:att && att.rush ? att.rush.n+1 : 0};
    if(!t || t.dead || t.remove)return {dmg:0};
    if(!o.queued && G.time && G.time.isFrozen(t)){G.time.queueHit(t,att,m);return {queued:true,dmg:0};}
    if(!o.queued && t.iframe>0)return evade(t,att,m,o);
    if(!o.queued && t.invuln>0)return {invuln:true,dmg:0};
    // 隐藏网的捕捉先于飞虫闪避钩子，否则“未定身就闪避”会使网永远无法命中。
    if(m.tag==='net' && m.root && t.rootImmuneT<=0){t.rootT=t.boss && m.rootBoss!=null?m.rootBoss:m.root;t.rootImmuneT=t.rootT+(m.rootImmune||1);t.rootBy=att;}
    const hook=t.onHitBy || kitOf(t).onHitBy,mode=!o.queued && hook ? hook(t,att,m,info) : null;
    if(mode==='evade'){word(t.evadeWord,t);emit('evade',{who:t,src:o.src||m});return {evade:true,dmg:0};}
    if(mode==='parry'){if(att){att.stunT=f(20);att._hurtDur=f(20);att.atk=null;att.tele=null;state(att,'hurt');play(att,'hurt');}word('キィン！',t);snd('parry');return {parry:true,dmg:0};}
    const sourceX=m.guardSourceX==null?att&&att.x:m.guardSourceX;
    const front=o.hazard&&!m.guardFromOwner&&m.guardSourceX==null || sourceX==null || (sourceX-t.x)*(t.facing||1)>=-1;
    const queuedGuard=o.queued && t.tsGuard && m.guard!=='none';
    if(!o.queued && front && m.guard!=='none' && now()<=t.parryUntil+1e-8 && (!o.hazard || o.parryAllowed))return parry(t,att,m,o);
    const guarded=!o.queued && front && (mode==='block' || t.state==='guard') && !['none','parryOnly'].includes(m.guard);
    let mul=typeof t.dmgMul==='function'?t.dmgMul(t,att,m,info):t.dmgMul==null?1:t.dmgMul;
    if(slot==='rush' && att && att.rush){att.rush.n++;emit('rushHit',{who:att,n:att.rush.n});}
    if(t.team==='object' && t.breakable){
      const b=t.breakable;b.onHit&&b.onHit(G.S,b,info);
      if((b.filter ? !b.filter(m,info) : b.only && !(Array.isArray(b.only)?b.only:[b.only]).includes(slot)) || b.minRushHits && info.rushHits<b.minRushHits)mul=0;
    }
    if(mul<=.01){snd('clang');fxAt('clash_sparks',{cx:t.x,cy:midY(t),accent:'#c080ff'},att,.2);return {immune:true,dmg:0};}
    const c=ctx(),side=enemySide(att)?(c?c.spec.dmgScale==null?1:c.spec.dmgScale:1)*(c&&c.assist?CFG.assistMul:1):1;
    let dmg=Math.max(1,Math.round((m.dmg||0)*mul*(att&&att.dmgOut || 1)*(t.dmgIn || 1)*side*(att&&att.nextMul || 1)*(t.breakT>0 ? t.mem.breakMul || CFG.poise.breakMul:1)*(slot==='rush' && t.boss && t.chainT>=CFG.rushCap.after?CFG.rushCap.mul:1)*(guarded ? m.guard==='pierce' ? CFG.pierceLeak : CFG.guard.mul:queuedGuard?.3:1)));
    if(!m.dmg)dmg=0;
    const min=Math.max(t.minHp || 0,t===W().player && c ? c.spec.playerMinHp || 0 : 0);
    t.hp=Math.max(min,t.hp-dmg);hitFlash(t,att,m,guarded);
    if(att){att.nextMul=1;att.nextMulT=0;gainEnergy(att,(m.energy==null ? slot==='rush'?1:slot==='shot'?1:slot==='fin'?4:2:m.energy)*(t.team==='object'?.5:1),'hit');}
    if(guarded){gainEnergy(t,1,'guard');snd('guard');emit('guard',{who:t,att,move:m});shove(t,att,m.push>=24?16:8);if(G.fx)G.fx.hit(frontX(t),midY(t),'guard',{by:t,accent:t.stand&&t.stand.color||'#ffffff'});}
    if(t===W().player || t.team==='ally'){
      if(!o.queued)t.invuln=m.push>=24?CFG.invuln.heavy:CFG.invuln.light;
      if(dmg>0 && !guarded && now()>=(t.hurtEnergyT || 0)){gainEnergy(t,4,'hurt');t.hurtEnergyT=now()+f(20);}
    }
    if(m.stop){if(att)att.stopT=Math.max(att.stopT || 0,m.stop);t.stopT=Math.max(t.stopT || 0,m.stop);}
    if(m.stopAll){G.hitStopAll(m.stopAll);if(m.stopAll>=.1 && G.audio.duck)G.audio.duck(.65,.15);}
    // 命中火花画在目标身体中段、用招式的 accent（以前传 colour，fx.hit 只认 accent，所有火花都是默认黄）；格挡火花上面已经画过
    if(!guarded && G.fx)G.fx.hit(t.x,midY(t),m.fxHit,{by:att,accent:m.accent});
    snd(m.sfxHit,{rate: m.sfxRate || 1,vol:m.sfxVol==null?1:m.sfxVol,x:t.x});
    if(m.hitSfx2)snd(m.hitSfx2.name,m.hitSfx2);
    if(m.hitFx)for(const e of m.hitFx)fxAt(e.name,Object.assign({x:t.x,y:midY(t)+4},e.kw),att,e.life);
    if(m.shake)G.shake(...m.shake);if(m.bump && G.cam.bump)G.cam.bump(m.bump);if(!m.wordInterval && slot!=='rush')word(m.word,t);
    if(att && !enemySide(att) && G.hud)G.hud.comboHit(att.rush ? kitOf(att).rush.word : m.word);
    if(!guarded && t.team!=='object'){poiseHit(t,m.poiseDmg==null ? slot==='special'?999:slot==='rush'?3:slot==='shot'?2:slot==='J3'||slot==='fin'?25:10 : m.poiseDmg);}
    const armor=t.armor || t.tele && CFG.armorTiers.includes(t.tele.tier) || t.atk && t.atkT<t.atk.active[1] && (t.atk.armor || t.atk.warn && CFG.armorTiers.includes(t.atk.warn.tier));
    const gap=now()-(t._lastHit==null?-Infinity:t._lastHit);t.chainT=gap<.3?(t.chainT || 0)+gap:0;t._lastHit=now();
    if(t.boss && t.chainT>=CFG.rushCap.after)t._counter=true;
    if(!guarded && !queuedGuard && !armor && t.team!=='object' && t.breakT<=0 && t.hp>0){
      t.atk=null;t.tele=null;t._preHazard=false;cancelRush(t);t.facing=att?Math.sign(att.x-t.x)||t.facing:t.facing;
      // 浮空中又挨了一下（J3 挑起来接连打）：留在空中再托高一点（追打），不再切成 hurt 定在半空——以前 z 冻在原处，起身后一直悬着
      const air=!m.launch && !t.fly && (t.z||0)>0.5 && (t.state==='launched' || t.state==='hurt');
      if(air){const h=Math.max(t.z+3,8),dur=.3,u0=Math.asin(Math.min(1,t.z/h))/Math.PI;state(t,'launched');play(t,'hurt');t._launch={t:u0*dur,dur,h};}
      else{
      state(t,m.launch?'launched':'hurt');play(t,'hurt');t._hurtDur=slot==='rush'?f(4):m.push>=24?f(24):m.stun || f(12);
      if(m.launch){const d=m.launch.t || .4;t._launch={t:0,dur:d,h:m.launch.z || 16};}
      else if(m.push>=24)t._heavyDown=true;
      // 连打“锁受击”（规划 §3.2）：被连打时站着挨打，J3 留下的倒地标记清掉，倒地留给终结那一下；
      //   以前 J3 的倒地标记一直留着，第一拳的 4f 硬直一完就倒地无敌，后面整段连打打不到人
      else if(slot==='rush')t._heavyDown=false;
      }
      shove(t,att,m.push);
      t._hitUi=G.clk.ui;   // 记下被打中的时刻：全局顿帧里这个人 ±1 px 抖（world.js draw）
    }
    if(m.root && t.rootImmuneT<=0){t.rootT=t.boss && m.rootBoss!=null?m.rootBoss:m.root;t.rootImmuneT=t.rootT+(m.rootImmune || 1);t.rootBy=att;}
    if(m.burn){const b=m.burn,tick=b.tick||.5;t.burn=Object.assign({},b,{owner:att,tick,dps:b.dps==null?(b.dmg||4)/tick:b.dps,until:now()+(b.dur||tick*(b.n||2))+1e-6,_next:now()+tick});}
    if(dmg)G.jpFx?.hitWord(ctx(),att,t,m);
    emit('hit',{att,t,move:m,dmg,guard:guarded,slot,rushHits:info.rushHits});if(t===W().player && dmg)emit('hurt',{att,move:m,dmg});
    if(min>0 && t.hp===min && (t.koStyle==='none' || c && c.spec.finish==='none'))emit('koBlocked',{e:t});
    if(t.hp<=0)ko(t,att);
    else if(t.team==='object' && t.breakable && t.hp<=0)ko(t,att);
    return {dmg,guard:guarded,t};
  }
  function startMove(a,id,o={}) {
    const m=normMove(id);if(m.warn && m.warn.tier==='W5'&&m.guard!=='parryOnly')m.guard='none';a.atk=m;a.atkId=typeof id==='string'?id:null;a.atkT=o.elapsed || 0;a._hitSet=new Set();a._window=-1;a._fired=new Set();a._lastEvery=0;
    a.tele=null;state(a,m.slot==='fin'?'rushEnd':'attack');play(a,m.body || 'cmd',{restart:true});
    // standPre：先摆一个蓄力姿势（白金之星上勾拳前先收拳），到 until 再换成正式的替身动作（moveTick）
    if(a.stand && m.stand){const pre=m.standPre;a.stand.act(pre?pre.pose:m.stand,{dx:m.standDx,z:m.standZ,depth:m.standDepth,seq:pre?pre.seq:m.standSeq,dur:m.dur,len:m.vineLen,vineHold:m.vineHold});}
    // 突刺类招式（波鲁纳雷夫 J3 贯穿突刺，规划 §3.3）：前冲时本体残影 + 横向速度线（判定结束就收）
    if(m.ghostDash)a.ghostOn=true;
    if(m.lines)fxAt('speedlines',{style:'horizontal',n:22,alpha:.7,band:[a.y-(G.cam.y||0)-52,a.y-(G.cam.y||0)+2],colour:m.accent||'#ffffff'},a,f(7));
    if(m.step)W().move(a,m.step*a.facing,0);snd(m.sfx,{vol:m.sfxVol,rate:m.sfxRate});
    if(m.onStart)m.onStart(a,ctx());
    if(m.hazard && m.hazardAt===0 && !a._preHazard)makeMoveHazards(a,m);a._preHazard=false;
    return m;
  }
  function makeMoveHazards(a,m){const hs=m.hazard(a,ctx(),m);for(const h of Array.isArray(hs)?hs:[hs])if(h)hazard(Object.assign({owner:a,side:enemySide(a)?'enemy':'player'},h));}
  function moveTick(a,dt) {
    const m=a.atk;if(!m)return;const prev=a.atkT;a.atkT+=dt;
    if(m.preSfx && prev<=m.preSfx.at && a.atkT>=m.preSfx.at)snd(m.preSfx.name,m.preSfx);
    if(m.standPre && a.stand && prev<m.standPre.until && a.atkT>=m.standPre.until)a.stand.act(m.stand,{dx:m.standDx,z:m.standZ,depth:m.standDepth,seq:m.standSeq,dur:Math.max(.05,m.dur-m.standPre.until)});
    if(m.standSeqs)for(let i=0;i<m.standSeqs.length;i++)if(prev<=m.standSeqs[i][0] && a.atkT>=m.standSeqs[i][0] && a.stand)a.stand.act(m.stand,{dx:m.standDx,seq:m.standSeqs[i][1].map(q=>[q[0],q[1]-m.standSeqs[i][0]])});
    for(const t of m.fireAt || [])if(a.atkT>=t && !a._fired.has(t)){a._fired.add(t);
      // 先复制弹体，避免教学放宽改到共享招式，也兼容返回覆写的修饰器。
      const shot=Object.assign({},m.shot);if(m.shotMod)Object.assign(shot,m.shotMod(a,ctx(),shot)||{});
      let org;if(m.shotFrom)org=m.shotFrom(a,ctx());else{org=shotOrigin(a,m);org.z=hittableZ(shot,org.z);}
      shoot(a,shot,org);if(m.fireSfx)snd(m.fireSfx.name,m.fireSfx);}
    const active=a.atkT>=m.active[0] && a.atkT<m.active[1],wi=m.windows?m.windows.findIndex(q=>a.atkT>=q[0] && a.atkT<q[1]):active?0:-1;
    if(wi>=0 && wi!==a._window){a._hitSet.clear();a._window=wi;if(m.sfxEach)snd(m.sfxEach[wi]);if(m.slashArc)fxAt('slash_arc',{x:a.x+a.facing*22,y:a.y-26,size:m.slashArc},a,.2);}
    if(active && !a._fired.has('active')){
      a._fired.add('active');
      // 判定开始那一帧的特效（伊奇落爪扬沙、地面冲击环）：以替身为基准往前 dx（替身没亮就用本体）
      if(m.activeFx){const s=a.stand,bx=s&&s.visible?s.x:a.x;for(const e of m.activeFx)fxAt(e.name,Object.assign({x:bx+(a.facing||1)*(e.dx||0),y:a.y+(e.dy||0)},e.kw),a,e.life);}
      if(m.net){const n=m.net,xx=a.x+a.facing*n.x0,x1=a.x+a.facing*n.x1;const old=W().hazards.filter(h=>h.owner===a && h.tag==='net' && !h.dead);if(n.max && old.length>=n.max)old[0].dead=true;hazard({owner:a,side:'player',shape:'rect',x0:Math.min(xx,x1),x1:Math.max(xx,x1),y0:a.y-n.h,y1:a.y+n.h,tag:'net',warn:0,dur:n.dur,dmg:n.dmg,root:n.root,rootBoss:n.rootBoss,rootImmune:n.rootImmune,alpha:n.alpha,hidden:n.hidden,zr:80,fxActive:'tendrils_line',consume:true,
        // 明网铺三排触须（规划“铺 8 根丝”，一排太细看不见）；网住人时触须缠到对方身上（藏起来的网由第1章剧情自己画缠绕）
        fxKw:n.hidden?null:{rows:3,spread:Math.round(n.h*.7)},
        onHit:n.hidden?null:(h,t)=>{fxAt('wrap',{h:Math.round(t.topPx()*(t.scale||1)*.8),w:12,n:3,kind:'tendril',colour:'#50e890'},a,Math.max(.3,t.rootT||0),{follow:t});fxAt('glint',{x:t.x,y:midY(t),size:7,dur:.2},a,.2);}});}
      if(m.pillar){const p=targetOf(a),h=m.pillar,hx=p?p.x:a.x+a.facing*h.front,hy=p?p.y:a.y;
        // 地火柱（规划 §3.3）：预兆 40f 地面冒火星（小火苗 + 向上的火星）→ 火柱 fire(w 16, h 40, intensity 1.2)，命中往上掀
        hazard({owner:a,side:'player',shape:'ellipse',x:hx,y:hy,rx:h.r,ry:8,warn:h.warn,dur:h.dur,dmg:h.dmg,energy:h.energy,stopAll:h.stopAll,fromGround:true,fxActive:'fire',fxKw:{w:16,h:40,intensity:1.2},zr:60,
          fxHit:'heavy',sfxHit:'fire_burst',accent:'#ff9040',launch:h.launch,word:h.word});
        fxAt('fire',{x:hx,y:hy,w:8,h:5,intensity:.6},a,h.warn);fxAt('burst',{x:hx,y:hy,n:8,speed:34,life:h.warn,colours:['#ffe070','#ff9a30','#ff4a10'],gravity:-30,angle:90,spread:50,size:1},a,h.warn);}
      if(m.hazard && m.hazardAt!==0)makeMoveHazards(a,m);
      if(m.dash || m.diveAlongPath){const d=m.dash,pts=m.diveAlongPath?a._telePath:d.line && a._telePath || [[a.x,a.y],[a.x+a.facing*d.dist,a.y]];beginDash(a,pts,m.diveAlongPath || d.dist/d.time,m);}
    }
    if(a.mem.dash)dashTick(a,dt);
    if(m.ghostDash && a.atkT>=m.active[1] && !a.mem.dash)a.ghostOn=false;
    if(wi>=0 && m.melee!==false){if(m.every && a.atkT-a._lastEvery>=m.every){a._lastEvery=a.atkT;a._hitSet.clear();}for(const t of hitCheck(a,m))if(!a._hitSet.has(t.uid)){a._hitSet.add(t.uid);const r=hit(a,t,m,{first:prev<=m.active[0],src:m});if(r.dmg && m.onHit)m.onHit(a,t,ctx(),r);if(a.atk!==m)break;}}
    if(a.atk===m && a.atkT>=m.dur){if(a===W().player && m.melee!==false && !m.shot && !m.net && !a._hitSet.size)emit('whiff',{who:a,move:m});if(m.onEnd)m.onEnd(a,ctx());idle(a);}
  }

  Object.assign(P, {
    G, f, CFG, W, now, ctx, clamp, midY, cancelled, guardedWait, background, actors, enemySide,
    alive, targets, nearestTarget, emit, snd, word, fxAt, standFront, shotOrigin, hittableZ, rushFx,
    chaseNeed, trimFx, play, state, idle, getMove, kitOf, ckv, ckReach, normMove, gainEnergy,
    resetActor, hitCheck, PUSH_DUR, pushPos, hit, startMove, makeMoveHazards, moveTick,
  });
})();
