// 核心战斗状态机、命中结算、连打、替身协同、弹体、危险区与 AI（七部共用）
'use strict';
(function () {
  const G = window.G, f = n => n / 60;
  const part = () => Number(typeof document !== 'undefined' && document.documentElement?.dataset?.part) || (G.P5 ? 5 : G.P4 ? 4 : 3);
  function haptic(kind) { if (window.XHSHaptic && typeof window.XHSHaptic.fire === 'function') { try { window.XHSHaptic.fire(kind); } catch (_) {} } }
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
    failSlow:{k:.3,dur:.5},failSepia:.6,assistMul:.7,assistStep:.8,assistFloor:.35,assistAfter:2,
    bossHpMul:1,bossDmgMul:1,
    flash:{peak:1,hold:f(3),decay:f(4),reduceMul:.35},squash:{frames:2,lean:2,drop:8}
  };
  const W = () => G.world, now = () => G.clk.world, ctx = () => W().fight;
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  function assistTotal(level) { return level <= 0 ? 1 : Math.max(CFG.assistFloor, CFG.assistMul * Math.pow(CFG.assistStep, level - 1)); }
  function assistK(c, base) { return !c || !c.assist ? 1 : base * G.combat.assistTotal(Math.max(1, c.assistLevel || 1)) / CFG.assistMul; }
  const TS_TINT = {starplat:'ts_purple',hermit:'ts_purple',hiero:'ts_green',chariot:'ts_blue',fool:'ts_yellow',magred:'ts_red',theworld:'ts_yellow'};
  // 视觉与出手锚点对齐世界内人景比例；近战判定与 AI 停靠仍走逻辑 scale * ck 契约，避免空挥。
  const visSc = a => (G.actorScale ? G.actorScale(a) : (a && a.scale) || 1);
  const midY = t => t.y-(t.z||0)-Math.round(Math.min(30,(t.topPx?t.topPx():44)*visSc(t)*.55));
  const scOf = a => (a && a.scale) || 1;
  const frontX = t => {const s=t.stand,f=t.facing||1,k=visSc(t);return s&&s.visible&&s.atlas&&s.kind!=='vine'?s.x+f*8*k:t.x+f*10*k;};
  const cancelled = e => G.cancelled && G.cancelled(e);
  const guardedWait = p => Promise.resolve(p).catch(e=>{if(cancelled(e))return false;throw e;});
  const background = p => Promise.resolve(p).catch(G.cancelIgnore);
  const actors = () => W().stage ? W().stage.actors : [];
  const enemySide = a => a && a.team === 'enemy';
  const alive = a => a && !a.remove && !a.dead && a.hp > 0 && !a.untargetable && a.visible !== false;
  const targets = a => actors().filter(t => t !== a && alive(t) && (enemySide(a) ? t === W().player || t.team === 'ally' || t.vip || t.team === 'decoy' : t.team === 'enemy' || t.team === 'object'));
  function nearestTarget(a,range=Infinity,from=a,frontFirst=false) {
    const ts=targets(a);
    const pick=pool=>{let best=null,dist=range;for(const t of pool){const d=Math.hypot(t.x-from.x,t.y-from.y);if(d<=dist){best=t;dist=d;}}return best;};
    if(part()!==3)return pick(ts);
    const nonObj=ts.filter(t=>t.team!=='object');
    return (frontFirst && pick(nonObj.filter(t=>(t.x-a.x)*(a.facing||1)>=0))) || pick(nonObj) || pick(ts.filter(t=>t.team==='object'));
  }
  const emit = (type,data) => { if (G.dbg && G.dbg.ev) G.dbg.ev(type,data); const c=ctx(); if(c && c.emit)c.emit(type,data); };
  const snd = (name,o) => name && G.audio && G.audio.sfx && G.audio.sfx(name,o);
  const word = (text,a,o) => text && G.uifx && G.uifx.sfx && G.uifx.sfx(text,a,o);
  const fxAt = (name,kw,a,life,o={}) => G.fx && G.fx.spawn ? G.fx.spawn(name,kw,Object.assign({by:a,life},o)) : null;
  function standFront(a,ahead=0){
    const s=a.stand,f=a.facing||1,k=visSc(a);
    if(s&&s.visible&&s.kind==='humanoid'&&s.atlas){const top=s.atlas.topPx?s.atlas.topPx():48;return {x:s.x+f*ahead*k,y:a.y,z:(a.z||0)+s.z+top*.5*k};}
    return {x:a.x+f*(ahead+10)*k,y:a.y,z:(a.z||0)+(a.topPx?a.topPx()*k:44)*.5};
  }
  function shotOrigin(a,m){
    const s=a.stand,f=a.facing||1,k=visSc(a);
    if(m.from==='stand'&&s&&s.visible&&s.kind==='humanoid'&&s.atlas){const top=s.atlas.topPx?s.atlas.topPx():48,ck=ckv();return {x:s.x+f*(m.shotAhead==null?12:m.shotAhead)*k*ck,y:a.y,z:s.z+(m.shotZ==null?top*.6:m.shotZ*ck)*k,bx:a.x};}
    const h=(a.topPx?a.topPx():44)*k;
    return {x:a.x+f*(m.shotAhead==null?8:m.shotAhead)*k*ckv(),y:a.y,z:(a.z||0)+Math.min(h*.55,30*k*ckv()),bx:a.x};
  }
  function hittableZ(spec,z){const rz=(spec.hitR||[8,7,18])[2];return clamp(z,20-rz+2,20+rz-2);}
  function rushFx(a,r,dur,visual){
    const kind=r.fx||null,f=()=>a.facing||1,fy=()=>{const p=standFront(a);return p.y-p.z;};
    if(kind==='fists'||kind==='thrust'){
      const vsc=visSc(a),ahead=kind==='thrust'?16:8,kw={fist:kind==='thrust'?'thrust':r.fist||a.standId,direction:f,x:()=>standFront(a,ahead).x,y:fy,spread:Math.round((kind==='thrust'?22:26)*Math.min(1,vsc*1.12))};
      if(dur!=null)kw.t1=dur;if(kind==='thrust')Object.assign(kw,{colour:'#c8d8ff',rate:36});else kw.reach=14;
      return fxAt('rush',Object.assign(kw,visual),a,(dur==null?CFG.rushMax:dur)+.35);
    }
    if(kind==='fire'){const reach=ckReach(r.reach||[0,80])[1]||80;return fxAt('fire_jet',{x0:()=>standFront(a,12).x,x1:()=>a.x+f()*reach*scOf(a),y:fy,thick:1.1},a,dur==null?CFG.rushMax:dur);}
    return null;
  }
  function chaseNeed(a,r){
    if(!r || r.shot || r.chase===false)return 0;
    const f=a.facing||1,reach=ckReach(r.reach||[0,40])[1],dep=(r.depth||10)+6;let best=null;
    for(const t of targets(a)){if(t.team==='object')continue;const dx=(t.x-a.x)*f;if(dx<0 || dx>reach+48 || Math.abs(t.y-a.y)>dep)continue;if(best==null || dx<best)best=dx;}
    return best==null?0:Math.max(0,best-(reach-12));
  }
  function trimFx(e){if(!e||e.dead)return;const el=Math.max(0,((G.clk&&G.clk[e.clock])||0)-e.t0);if(e.name==='rush'){e.kw.t1=el;e.life=el+.35;}else e.life=el;}
  const play = (a,name,o) => a.play && a.play(name,o);
  const state = (a,s) => {if(a._guardFx && s!=='guard'){if(G.fx)G.fx.kill(a._guardFx);a._guardFx=null;}if(part()!==3 && a.rush && s!=='rush')cancelRush(a);a.state=s;a.stateT=0;};
  const idle = a => { a.atk=null; a.tele=null; a._preHazard=false; a.outline=null; a.auraFlame=null; a.ghostOn=false; state(a,'idle'); play(a,a.idleAnim || 'idle'); if(a.stand)a.stand.idle(); };
  const getMove = m => typeof m === 'string' ? G.MOVES[m] : m;
  const kitOf = a => Object.assign({},a.kit || G.KITS[a.cid] || {},ctx() && ctx().spec.kitOverride && ctx().spec.kitOverride[a.cid] || {});
  const ckv = () => (G.D && G.D.ck) || 1;
  const ckReach = r => Array.isArray(r) && r.length>1 && r[1]<150 ? r.map(v=>Math.round(v*ckv())) : r;
  function normMove(m) {const o=normMove0(m);if(o._ck)return o;o._ck=true;if(o.melee!==false && !o.worldReach)o.reach=ckReach(o.reach);return o;}
  function normMove0(m) {return Object.assign({slot:'enemy',dur:.5,active:[0,.1],reach:[0,40],depth:8,zr:26,from:'body',dmg:0,push:0,guard:'normal',hits:1,every:0,parryBreak:true,sfxHit:'punch',fxHit:'light'},getMove(m) || {});}
  function gainEnergy(a,n) {
    if(!a || !n)return;
    if(enemySide(a)){G.enemyUltimate?.onEnergy(a,n);return;}
    if(ctx()?.spec.singleActive && a!==W().player)return;
    const old=a.energy || 0; a.energy=clamp(old+n*(a===W().player ? 1 : CFG.ally.energyMul),0,CFG.energy.max);
    if(old<100 && a.energy>=100){if(a===W().player && G.hud)G.hud.flashEnergy(); else snd('meter_full');}
  }
  function resetActor(a) {
    ctx()?.status?.clear(a);
    if(a.rush && a.rush.loop && a.rush.loop.stop)a.rush.loop.stop(.05);
    if(a.mem && a.mem.buzz && a.mem.buzz.stop)a.mem.buzz.stop(.05);
    if(a._guardFx){if(G.fx)G.fx.kill(a._guardFx);a._guardFx=null;}
    Object.assign(a,{hp:a.maxHp,energy:0,stopT:0,iframe:0,invuln:0,rootT:0,rootImmuneT:0,rootBy:null,stunT:0,burn:null,breakT:0,poise:a.poiseMax || 0,poiseIdleT:0,chainT:0,chainGapT:0,nextMul:1,nextMulT:0,atkSpeed:1,dead:false,remove:false,atk:null,atkT:0,tele:null,rush:null,rushCdT:0,dodgeCd:0,combo:-1,ghostOn:false,ghosts:[],state:'idle',stateT:0,vx:0,vy:0,vz:0,rot:0,alpha:1,outline:null,firstParryDone:false,parryUntil:-Infinity,lastGuardPressT:-Infinity,parryLockUntil:-Infinity,tsGuard:false,mem:{}});
    play(a,a.idleAnim || 'idle'); if(a.stand){a.stand.skin=null;a.stand.idle();}
    kitOf(a).onReset?.(a);
  }
  function origin(a,m) {return m.from==='stand' && a.stand ? a.stand.origin() : a;}
  function hitCheck(a,m,t) {
    m=normMove(m); const o=origin(a,m),sc=a.scale || 1;
    const test=t=>{
      if(m.noObjects && t.team==='object')return false;
      if(m._lockTarget && t!==m._lockTarget)return false;
      if(t.breakable&&t.breakable.upward){return alive(t)&&Math.abs(t.x-o.x)<=24&&Math.abs(t.y-o.y)<=18&&(t.breakable.slots||['J3','rush','special']).includes(m.slot);}
      if(t.breakable&&t.breakable.wall){
        if(!alive(t) || Math.abs((t.z||0)-(o.z||0))>m.zr)return false;
        const fc=a.facing||1,[w0,w1]=t.breakable.wall;
        const s0=m.shape&&m.shape.kind==='circle' ? o.x-m.shape.r*sc : o.x+fc*m.reach[0]*sc,s1=m.shape&&m.shape.kind==='circle' ? o.x+m.shape.r*sc : o.x+fc*m.reach[1]*sc;
        return Math.max(s0,s1)>=w0 && Math.min(s0,s1)<=w1;
      }
      if(!alive(t) || Math.abs((t.z||0)-(o.z||0))>m.zr)return false;
      if(m.shape && m.shape.kind==='circle')return Math.hypot(t.x-o.x,t.y-o.y)<=m.shape.r*sc+(t.bodyW||6)*(t.scale||1);
      const dx=(t.x-o.x)*(a.facing||1),bw=(t.bodyW||6)*(t.scale||1);
      return dx>=m.reach[0]*sc-bw && dx<=m.reach[1]*sc+bw && Math.abs(t.y-o.y)<=m.depth*Math.max(sc,t.scale||1);
    };
    if (t) return test(t);
    const hits = targets(a).filter(test);
    if (enemySide(a) && !m.shape) {
      const wall = hits.find(x => x.team === 'decoy');
      if (wall) return hits.filter(x => x === wall || (x.x - wall.x) * a.facing < 0);
    }
    return hits;
  }
  const PUSH_DUR=.18,pushPos=u=>1-Math.pow(1-u,3);
  function shove(t,att,push) {
    if(!push)return; const dir=att ? Math.sign(t.x-att.x)||att.facing||1 : 1;
    t._push = part()===3 ? {left:.18,v:push*dir/.18,mag:Math.abs(push)} : {t:0,u:0,d:push*dir,mag:Math.abs(push),lost:0};
  }
  function poiseHit(t,n) {
    if(!t.poiseMax || t.breakT>0)return;
    t.poise=Math.max(0,t.poise-n);t.poiseIdleT=0;
    if(t.poise<=0){t.breakT=CFG.poise.breakStun;t.atk=null;t.tele=null;state(t,'broken');play(t,'hurt');word('破绽！',t);fxAt('sparkles',{x:t.x,y:t.y-48,n:4,radius:8,colour:'#ffd83c',period:.5},t,t.breakT);}
  }
  function evade(t,att,m,o) {
    emit('evade',{who:t,src:o.src || m});
    if(o.first !== false && !t.grazed && now()-t.dodgeT0<=CFG.graze.win+1e-8 && now()>=t.dodgeT0){
      t.grazed=true;t.nextMul=CFG.graze.nextMul;t.nextMulT=CFG.graze.nextT;gainEnergy(t,10,'graze');
      fxAt('glint',{x:t.x,y:t.y-40,size:8,dur:.25},t,.25);word(CFG.graze.word,t);snd('dodge_perfect');emit('graze',{who:t,src:o.src || m,boss:!!(att&&att.boss)});
      if(att && att.boss && now()>=(t._bulletNext || 0)){const w=W(),tint=TS_TINT[t.stand&&t.stand.id || t.standId] || 'ts_gray';t._bulletNext=now()+3;w.slow=.3;w._combatSlowT=f(24);
        if(G.post){if(w._bulletTint && w._bulletTint!==tint)G.post.filter(w._bulletTint,null);G.post.filter(tint,CFG.graze.bullet.tintAmount,{dur:f(6)});w._bulletTint=tint;}}
    }
    return {evade:true,dmg:0};
  }
  function parry(t,att,m,o) {
    ctx()?.status?.arm(t);
    if(t===W().player)haptic('parry');
    gainEnergy(t,15,'parry');emit('parry',{who:t,att,move:o.src || m});snd('parry');word(CFG.parry.word,t);G.hitStopAll(CFG.parry.stopAll);
    if(G.fx)G.fx.hit(frontX(t),midY(t),'parry',{by:t,accent:t.stand&&t.stand.color||'#ffffff'});
    if(!t.firstParryDone){t.firstParryDone=true;if(G.post)G.post.impact('bw3',f(2));}
    if(att && att.atk && m.parryBreak!==false){att.atk=null;att.tele=null;}
    if(m.onParried && m.onParried(att,t,ctx())===true){if(o.shot)o.shot.dead=true;return {parry:true,dmg:0,handled:true};}
    const k=kitOf(t).parry || {},s=o.shot;
    if(s){
      if(k.effect==='reflect' && s.reflect!==false){delete s.frostCast;s.reflected=true;s.owner=t;s.side='player';s.vx=-s.vx;s.vy=-s.vy;s.ang=Math.atan2(s.vy,s.vx);s.hitSet.clear();s.firstT.clear();s.life=Math.max(s.life,.8);}
      else s.dead=true;
    }
    if(att){att.stunT=CFG.parry.stun;att._hurtDur=CFG.parry.stun;att.atk=null;att.tele=null;state(att,'hurt');play(att,'hurt');poiseHit(att,25);att.flash=f(2)*7;
      if(['root','sink'].includes(k.effect)){att.rootT=Math.max(att.rootT,k.dur || .5);att.rootBy=t;fxAt('vines',{x:att.x,y:att.y,n:5,h:35,colour:k.fx==='firerope'?'#ff6030':'#70ffb0'},t,att.rootT);}
    }
    return {parry:true,dmg:0};
  }
  function hitFlash(t,att,m,guarded){
    if(part()===3 || !m.flashTarget || guarded){t.flash=Math.max(t.flash || 0,m.flashTarget ? m.flashTarget*7 : .9);return;}
    const F=CFG.flash,k=G.settings && G.settings.reduceFlash ? F.reduceMul : 1,dir=att ? Math.sign(t.x-att.x)||att.facing||1 : 1;
    t._flashFx={t0:G.clk.ui,peak:F.peak*k,hold:Math.max(F.hold,m.flashTarget),decay:Math.max(F.decay,m.flashTarget)};
    if(t.team!=='object')t._squash={t0:G.clk.ui,dir};
  }
  function interrupt(t, seconds) {
    if (!enemySide(t) || !alive(t)) return;
    cancelRush(t);
    const dash = t.mem.dash;
    t.mem.dash = null; t.mem.stance = false;
    dash?.res?.();
    if (t._preHazard) for (const h of W().hazards) if (h.owner === t && h.phase === 'warn') h.dead = true;
    t._preHazard = t._counter = t._heavyDown = t.ghostOn = false;
    t.tele = t.atk = t.outline = t.emote = t._telePath = t._launch = null;
    t.stunT = Math.max(t.stunT || 0, seconds);
    t._hurtDur = t.stunT;
    state(t, 'hurt'); play(t, 'hurt', {restart:true});
    if (t.stand?.mode === 'act') t.stand.idle();
  }
  function hit(att,t,move,o={}) {
    const m=normMove(move),slot=m.slot,info={slot,shot:o.shot||null,rushHits:att && att.rush ? att.rush.n+1 : 0},P=part();
    if(!t || t.dead || t.remove)return {dmg:0};
    if(!o.queued && G.time && G.time.isFrozen(t)){
      if(t.iframe>0)return evade(t,att,m,o);
      if(t.invuln>0)return {invuln:true,dmg:0};
      G.time.queueHit(t,att,o.hazard?{...m,periodic:true}:m);
      if(att===W().player && m.dmg>0)G.fx?.hit(t.x,midY(t),m.fxHit,{by:att,accent:m.accent});
      return {queued:true,dmg:0};
    }
    if(!o.queued && t.iframe>0 && !m.noEvade)return evade(t,att,m,o);
    if(!o.queued && t.invuln>0)return {invuln:true,dmg:0};
    if(m.tag==='net' && m.root && t.rootImmuneT<=0){
      t.rootT=t.boss && m.rootBoss!=null?m.rootBoss:m.root;t.rootImmuneT=t.rootT+(m.rootImmune||1);t.rootBy=att;
      if(P===3){t.tele=null;t.atk=null;if(t.mem){t.mem.dash=null;t.mem.stance=false;}t.ghostOn=false;t._counter=false;}
    }
    const counter = m.counterStun && enemySide(t) && (t.state === 'windup' || !!t.tele);
    const rooted = m.pursuit && enemySide(t) && t.rootT > 0;
    const hook=t.onHitBy || kitOf(t).onHitBy,mode=!o.queued && hook ? hook(t,att,m,info) : null;
    if(mode==='evade' && !m.noEvade){word(t.evadeWord,t);emit('evade',{who:t,src:o.src||m});return {evade:true,dmg:0};}
    if(mode==='parry'){if(t===W().player)haptic('parry');if(att){att.stunT=f(20);att._hurtDur=f(20);att.atk=null;att.tele=null;state(att,'hurt');play(att,'hurt');}word('キィン！',t);snd('parry');return {parry:true,dmg:0};}
    const sourceX=m.guardSourceX==null?att&&att.x:m.guardSourceX;
    const front=o.hazard&&!m.guardFromOwner&&m.guardSourceX==null || sourceX==null || (sourceX-t.x)*(t.facing||1)>=-1;
    const queuedGuard=o.queued && (o.guardHeld ?? t.tsGuard) && m.guard!=='none';
    if(!o.queued && front && m.guard!=='none' && now()<=t.parryUntil+1e-8 && (!o.hazard || o.parryAllowed))return parry(t,att,m,o);
    const guarded=!o.queued && front && (mode==='block' || t.state==='guard') && !['none','parryOnly'].includes(m.guard);
    let mul=typeof t.dmgMul==='function'?t.dmgMul(t,att,m,info):t.dmgMul==null?1:t.dmgMul;
    if(slot==='rush' && att && att.rush){att.rush.n++;emit('rushHit',{who:att,n:att.rush.n});}
    if(t.team==='object' && t.breakable){
      const b=t.breakable;b.onHit&&b.onHit(G.S,b,info);
      if((b.filter ? !b.filter(m,info) : b.only && !(Array.isArray(b.only)?b.only:[b.only]).includes(slot)) || b.minRushHits && info.rushHits<b.minRushHits)mul=0;
    }
    if(mul<=.01){snd('clang');fxAt('clash_sparks',{cx:t.x,cy:midY(t),accent:'#c080ff'},att,.2);return {immune:true,dmg:0};}
    const c=ctx(),aMul=c&&c.assist&&!c.revived?(P===3?assistTotal(Math.max(1,c.assistLevel||1)):CFG.assistMul):1;
    const side=enemySide(att)?(c?c.spec.dmgScale==null?1:c.spec.dmgScale:1)*aMul:1;
    const boosted=!(c&&c.assist);
    const bossHpK=boosted&&enemySide(t)&&t.boss?1/CFG.bossHpMul:1;
    const bossDmgK=boosted&&(enemySide(att)&&att.boss || !att && slot==='enemy' && c && c.boss && (t===W().player || t.team==='ally' || t.vip))?CFG.bossDmgMul:1;
    const riposte=c?.status?.canSpend(att,t,m,o,guarded||queuedGuard);
    const reserve=!riposte && c?.status?.pending(att);
    const once=reserve?1:riposte?Math.max(1.5,att?.nextMul || 1):att?.nextMul || 1;
    const hdK=t.mem?.hdMulUntil > G.clk.world ? 1.5 : 1;
    let dmg=Math.max(1,Math.round((m.dmg||0)*mul*(c?.status?.direct(att,t)??1)*(att&&att.dmgOut || 1)*(t.dmgIn || 1)*side*bossHpK*bossDmgK*once*hdK*(t.breakT>0 ? t.mem.breakMul || CFG.poise.breakMul:1)*(slot==='rush' && t.boss && t.chainT>=CFG.rushCap.after?CFG.rushCap.mul:1)*(guarded ? m.guard==='pierce' ? CFG.pierceLeak : CFG.guard.mul:queuedGuard?.3:1)));
    if(!m.dmg)dmg=0;
    const min=Math.max(t.minHp || 0,t===W().player && c ? c.spec.playerMinHp || 0 : 0);
    const hpBefore=t.hp;
    if(riposte && dmg>0)c.status.spend(att);
    if(dmg>0 && t.hp>min)dmg=c?.status?.absorb(t,dmg,'direct')??dmg;
    t.hp=Math.max(min,t.hp-dmg);
    G.combatStatus?.freeze(att,t,m,hpBefore,guarded||queuedGuard);
    if (t.team === 'decoy') {
      t.flash = 0.8; fxAt('dust', {x:t.x, y:t.y, n:5, speed:45}, t, .28);
      if (!t.hp) t.shatter(enemySide(att));
      return {dmg, t};
    }
    if(t.hp<hpBefore){
      if(att===W().player && enemySide(t))haptic('hit');
      if(t===W().player)haptic('hurt');
    }
    hitFlash(t,att,m,guarded);
    if(att){if(!reserve){att.nextMul=1;att.nextMulT=0;}gainEnergy(att,(m.energy==null ? slot==='rush'?1:slot==='shot'?1:slot==='fin'?4:2:m.energy)*(t.team==='object'?.5:1),'hit');}
    if(guarded){if(t===W().player)haptic('parry');gainEnergy(t,1,'guard');snd('guard');emit('guard',{who:t,att,move:m});shove(t,att,m.push>=24?16:8);if(G.fx)G.fx.hit(frontX(t),midY(t),'guard',{by:t,accent:t.stand&&t.stand.color||'#ffffff'});}
    if(t===W().player || t.team==='ally'){
      if(!o.queued)t.invuln=m.push>=24?CFG.invuln.heavy:CFG.invuln.light;
      if(dmg>0 && !guarded && now()>=(t.hurtEnergyT || 0)){gainEnergy(t,4,'hurt');t.hurtEnergyT=now()+f(20);}
    }
    if(m.stop){if(att)att.stopT=Math.max(att.stopT || 0,m.stop);t.stopT=Math.max(t.stopT || 0,m.stop);}
    if(m.stopAll){G.hitStopAll(m.stopAll);if(m.stopAll>=.1 && G.audio.duck)G.audio.duck(.65,.15);}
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
    if(!guarded && !queuedGuard && !counter && !armor && t.team!=='object' && t.breakT<=0 && t.hp>0){
      t.atk=null;t.tele=null;t._preHazard=false;cancelRush(t);t.facing=att?Math.sign(att.x-t.x)||t.facing:t.facing;
      const air=!m.launch && !t.fly && (t.z||0)>0.5 && (t.state==='launched' || t.state==='hurt');
      if(air){const h=Math.max(t.z+3,8),dur=.3,u0=Math.asin(Math.min(1,t.z/h))/Math.PI;state(t,'launched');play(t,'hurt',{restart:true});t._launch={t:u0*dur,dur,h};}
      else{
        state(t,m.launch?'launched':'hurt');play(t,'hurt',{restart:true});t._hurtDur=slot==='rush'?f(4):m.push>=24?f(24):m.stun || f(12);
        if(m.launch){const d=m.launch.t || .4;t._launch={t:0,dur:d,h:m.launch.z || 16};}
        else if(m.push>=24)t._heavyDown=true;
        else if(slot==='rush')t._heavyDown=false;
      }
      shove(t,att,m.push);
      if(P!==3)t._hitUi=G.clk.ui;
    }
    if(m.root && t.rootImmuneT<=0){
      t.rootT=t.boss && m.rootBoss!=null?m.rootBoss:m.root;t.rootImmuneT=t.rootT+(m.rootImmune || 1);t.rootBy=att;
      if(P===3){t.tele=null;t.atk=null;if(t.mem){t.mem.dash=null;t.mem.stance=false;}t.ghostOn=false;t._counter=false;if(t.stand&&t.stand.mode==='act'&&t.stand.pose==='block')t.stand.idle();}
    }
    if(m.burn){const b=m.burn,tick=b.tick||.5;t.burn=Object.assign({},b,{owner:att,tick,dps:b.dps==null?(b.dmg||4)/tick:b.dps,until:now()+(b.dur||tick*(b.n||2))+1e-6,_next:now()+tick});}
    if (dmg && !guarded && !queuedGuard && alive(t)) {
      if (counter) {
        if (t.state !== 'broken') word('破绽！', t);
        interrupt(t, m.counterStun); G.hitStopAll(f(6));
        fxAt('burst', {x:t.x, y:midY(t), n:27, speed:130, life:.36, size:2, colours:['#ffdc54','#a865ff','#fff5c0'], gravity:135}, att, .36);
        fxAt('shockwave', {x:t.x,y:midY(t),colour:'#d794ff',r_max:23,dur:.24}, att, .24);
      }
      if (rooted && att === W().player && ctx()) {
        const last = att.mem.pursuit;
        if (!last || last.until < now() || Math.abs(t.x-att.x) < Math.abs(last.target.x-att.x))
          att.mem.pursuit = {target:t, fight:ctx(), until:now()+m.pursuit.duration, move:m.pursuit.move};
      }
    }
    if(dmg)((P!==3&&P!==4)?G.P5?.hitWord:G.jpFx?.hitWord)?.(ctx(),att,t,m);
    emit('hit',{att,t,move:m,dmg,guard:guarded,slot,rushHits:info.rushHits});if(t===W().player && dmg)emit('hurt',{att,move:m,dmg});
    if(min>0 && t.hp===min && (t.koStyle==='none' || c && c.spec.finish==='none'))emit('koBlocked',{e:t});
    if(t.hp<=0)ko(t,att);
    else if(t.team==='object' && t.breakable && t.hp<=0)ko(t,att);
    return {dmg,guard:guarded,t};
  }
  function scaleMove(m,sp){
    if(!sp || Math.abs(sp-1)<1e-3)return m;
    const o=Object.assign({},m,{dur:m.dur/sp,active:[m.active[0]/sp,m.active[1]/sp]});
    if(m.link!=null && m.link<90)o.link=m.link/sp;
    if(m.cancel!=null && m.cancel<90)o.cancel=m.cancel/sp;
    if(m.fireAt)o.fireAt=m.fireAt.map(t=>t/sp);
    if(m.standSeq)o.standSeq=m.standSeq.map(([fr,u])=>[fr,u>50?u:u/sp]);
    if(m.standPre)o.standPre=Object.assign({},m.standPre,{until:m.standPre.until/sp});
    if(m.dash)o.dash=Object.assign({},m.dash,{time:m.dash.time/sp});
    return o;
  }
  function startMove(a,id,o={}) {
    let m=normMove(id);m=scaleMove(m,a.atkSpeed);
    if(part()===4 && a.stand?.id==='starplat' && m.starplatCombo){
      const beat=a.mem.starplatCombo||0,base=G.MOVES[['SP_J1','SP_J2','SP_J3'][beat%3]];a.mem.starplatCombo=beat+1;
      m.stand=base.stand;m.standDx=base.standDx;
      m.standSeq=[[0,m.active[0]-(base.active[0]-base.standSeq[0][1])],[1,m.active[1]+f(2)],[2,99]];
    }
    if(m.warn && m.warn.tier==='W5'&&m.guard!=='parryOnly')m.guard='none';a.atk=m;a.atkId=typeof id==='string'?id:null;a.atkT=o.elapsed || 0;a._hitSet=new Set();a._window=-1;a._fired=new Set();a._lastEvery=0;
    a.tele=null;state(a,m.slot==='fin'?'rushEnd':'attack');play(a,m.body || 'cmd',{restart:true});
    if(a.stand && m.stand){const pre=m.standPre;a.stand.act(pre?pre.pose:m.stand,{dx:m.standDx,z:m.standZ,depth:m.standDepth,seq:pre?pre.seq:m.standSeq,dur:m.dur,len:m.vineLen,vineHold:m.vineHold,vineColour:m.vineColour,hamon:m.hamon,legacyStand:m.legacyStand,legacySeq:m.legacySeq});}
    if(part()===4 && a.stand?.id==='starplat' && m.stand)a.stand.poseT=a.atkT;
    if(m.ghostDash)a.ghostOn=true;
    if(m.lines)fxAt('speedlines',{style:'horizontal',n:22,alpha:.7,band:[a.y-(G.cam.y||0)-52,a.y-(G.cam.y||0)+2],colour:m.accent||'#ffffff'},a,f(7));
    if(m.step)W().move(a,m.step*a.facing,0);snd(m.sfx,{vol:m.sfxVol,rate:m.sfxRate});
    if(m.onStart)m.onStart(a,ctx());
    if(m.hazard && m.hazardAt===0 && !a._preHazard)makeMoveHazards(a,m);a._preHazard=false;
    return m;
  }
  function makeMoveHazards(a,m){const hs=m.hazard(a,ctx(),m);for(const h of Array.isArray(hs)?hs:[hs])if(h)hazard(Object.assign({owner:a,side:enemySide(a)?'enemy':'player'},h));}
  function moveTick(a,dt) {
    if(a.atk?.claw && G.standClaw?.tick(a,dt))return;
    const m=a.atk;if(!m)return;const prev=a.atkT;a.atkT+=dt;
    if(m.preSfx && prev<=m.preSfx.at && a.atkT>=m.preSfx.at)snd(m.preSfx.name,m.preSfx);
    if(m.standPre && a.stand && prev<m.standPre.until && a.atkT>=m.standPre.until)a.stand.act(m.stand,{dx:m.standDx,z:m.standZ,depth:m.standDepth,seq:m.standSeq,dur:Math.max(.05,m.dur-m.standPre.until)});
    if(m.standSeqs)for(let i=0;i<m.standSeqs.length;i++)if(prev<=m.standSeqs[i][0] && a.atkT>=m.standSeqs[i][0] && a.stand)a.stand.act(m.stand,{dx:m.standDx,seq:m.standSeqs[i][1].map(q=>[q[0],q[1]-m.standSeqs[i][0]])});
    for(const t of m.fireAt || [])if(a.atkT>=t && !a._fired.has(t)){a._fired.add(t);
      const shot=Object.assign({},m.shot);if(m.shotMod)Object.assign(shot,m.shotMod(a,ctx(),shot)||{});
      let org;if(m.shotFrom)org=m.shotFrom(a,ctx());else{org=shotOrigin(a,m);org.z=hittableZ(shot,org.z);}
      G.combatStatus?.icicle(a,shot,m);
      shoot(a,shot,org);if(m.fireSfx)snd(m.fireSfx.name,m.fireSfx);}
    const active=a.atkT>=m.active[0] && a.atkT<m.active[1],wi=m.windows?m.windows.findIndex(q=>a.atkT>=q[0] && a.atkT<q[1]):active?0:-1;
    if(wi>=0 && wi!==a._window){a._hitSet.clear();a._window=wi;if(m.sfxEach)snd(m.sfxEach[wi]);if(m.slashArc)fxAt('slash_arc',{x:a.x+a.facing*22,y:a.y-26,size:m.slashArc},a,.2);}
    if(active && !a._fired.has('active')){
      if(part()===4 && a.stand?.id==='starplat' && m.starplatRush)rushFx(a,G.KITS.jotaro.rush,Math.max(0,m.active[1]-a.atkT));
      a._fired.add('active');
      if(m.activeFx){const s=a.stand,bx=s&&s.visible?s.x:a.x;for(const e of m.activeFx)fxAt(e.name,Object.assign({x:bx+(a.facing||1)*(e.dx||0),y:a.y+(e.dy||0)},e.kw),a,e.life);}
      if(m.net){const n=m.net,xx=a.x+a.facing*n.x0,x1=a.x+a.facing*n.x1;const old=W().hazards.filter(h=>h.owner===a && h.tag==='net' && !h.dead);if(n.max && old.length>=n.max)old[0].dead=true;hazard({owner:a,side:'player',shape:'rect',x0:Math.min(xx,x1),x1:Math.max(xx,x1),y0:a.y-n.h,y1:a.y+n.h,tag:'net',warn:0,dur:n.dur,dmg:n.dmg,root:n.root,rootBoss:n.rootBoss,rootImmune:n.rootImmune,alpha:n.alpha,hidden:n.hidden,zr:80,fxActive:'tendrils_line',consume:true,
        fxKw:n.hidden?null:{rows:3,spread:Math.round(n.h*.7)},
        onHit:n.hidden?null:(h,t)=>{fxAt('wrap',{h:Math.round(t.topPx()*visSc(t)*.8),w:12,n:3,kind:'tendril',colour:'#50e890'},a,Math.max(.3,t.rootT||0),{follow:t});fxAt('glint',{x:t.x,y:midY(t),size:7,dur:.2},a,.2);}});}
      if(m.pillar){const p=targetOf(a),h=m.pillar,hx=p?p.x:a.x+a.facing*h.front,hy=p?p.y:a.y;
        hazard({owner:a,side:'player',shape:'ellipse',x:hx,y:hy,rx:h.r,ry:8,warn:h.warn,dur:h.dur,dmg:h.dmg,energy:h.energy,stopAll:h.stopAll,fromGround:true,fxActive:'fire',fxKw:{w:16,h:40,intensity:1.2},zr:60,
          fxHit:'heavy',sfxHit:'fire_burst',accent:'#ff9040',launch:h.launch,word:h.word});
        fxAt('fire',{x:hx,y:hy,w:8,h:5,intensity:.6},a,h.warn);fxAt('burst',{x:hx,y:hy,n:8,speed:34,life:h.warn,colours:['#ffe070','#ff9a30','#ff4a10'],gravity:-30,angle:90,spread:50,size:1},a,h.warn);}
      if(m.hazard && m.hazardAt!==0)makeMoveHazards(a,m);
      if(m.dash || m.diveAlongPath){const d=m.dash,pts=m.diveAlongPath?a._telePath:d.line && a._telePath || [[a.x,a.y],[a.x+a.facing*d.dist,a.y]];beginDash(a,pts,m.diveAlongPath || d.dist/d.time,m);}
    }
    if(a.mem.dash)dashTick(a,dt);
    if(m.ghostDash && a.atkT>=m.active[1] && !a.mem.dash)a.ghostOn=false;
    if(wi>=0 && m.melee!==false){if(m.every && a.atkT-a._lastEvery>=m.every){a._lastEvery=a.atkT;a._hitSet.clear();}for(const t of hitCheck(a,m))if(!a._hitSet.has(t.uid)){a._hitSet.add(t.uid);const r=hit(a,t,m,{first:prev<=m.active[0],src:m});if(r.dmg && m.onHit)m.onHit(a,t,ctx(),r);if(a.atk!==m || m.single)break;}}
    if(a.atk===m && a.atkT>=m.dur){if(a===W().player && m.melee!==false && !m.shot && !m.net && !a._hitSet.size)emit('whiff',{who:a,move:m});if(m.onEnd)m.onEnd(a,ctx());idle(a);}
  }
  function startRush(a) {
    const k=kitOf(a),r=k.rush;if(!r)return false;
    if(a.rush)cancelRush(a);
    G.jpFx?.beginRush();a.atk=null;state(a,'rush');play(a,r.body||'cmd');a.rush={t:0,tick:0,n:0,end:CFG.rushSustain,wordT:0,loop:r.loop && G.audio.loop?G.audio.loop(r.loop):null};if(a.stand)a.stand.act(r.pose||'rush',{dx:r.standDx==null?16:r.standDx,z:r.standZ,depth:r.standDepth,hold:true,jitter:r.jitter==null?1:r.jitter,len:r.vineLen});
    emit('rushStart',{who:a,n:0});if(G.dbg&&G.dbg.ev)G.dbg.ev('rush',{who:a});a.rush.fx=rushFx(a,r);
    {const need=chaseNeed(a,r),st=Math.min(need,32);if(st>0){ghostBurst(a,2);a.ghostOn=false;W().move(a,(a.facing||1)*st,0);if(a.stand)a.stand.x+=(a.facing||1)*st;}a.rush.chase=need-st;}
    return true;
  }
  function cancelRush(a){const r=a.rush;if(!r)return;if(r.loop&&r.loop.stop)r.loop.stop(.05);trimFx(r.fx);emit('rushEnd',{who:a,n:r.n});a.rush=null;a.rushCdT=CFG.rushCd;}
  function endRush(a) {if(!a.rush)return;cancelRush(a);startMove(a,kitOf(a).rush.finisher);}
  function stopRush(a) {
    if(!a || !a.rush)return;const k=kitOf(a).rush || {};cancelRush(a);if(a.state!=='rush')return;
    a.atk=null;a.ghostOn=false;state(a,'idle');if(a.anim===(k.body || 'cmd'))play(a,a.idleAnim || 'idle');
    if(a.stand && a.stand.mode==='act' && (a.stand.pose===(k.pose || 'rush') || k.pose==='box_rush' && a.stand.pose==='rush'))a.stand.idle();
  }
  function settleRush(a) {
    if(!a || !a.rush)return;
    const w=W();
    if(a===w.player && a.state==='rush' && !a.script && !a.hold && !w.cine && (w.combat || w.free) && !(G.ui && G.ui.blocking && G.ui.blocking()))return;
    if(part()===3){cancelRush(a);if(a.state==='rush')idle(a);}else stopRush(a);
  }
  function rushTick(a,dt,auto) {
    const r=a.rush,k=kitOf(a).rush;if(!r || !k)return;const sp=a.atkSpeed || 1;r.t+=dt;r.tick-=dt*sp;r.wordT-=dt;
    if(!auto && G.input.take('attack',CFG.comboBuf))r.end=r.t+CFG.rushSustain;
    if(r.chase>0){const st=Math.min(r.chase,4);W().move(a,(a.facing||1)*st,0);r.chase-=st;}
    if(r.tick<=0){r.tick+=k.tick || f(4);r.chase=Math.max(r.chase||0,chaseNeed(a,k));const m=Object.assign({slot:'rush',from:'body',energy:1,stop:f(1),sfxHit:k.hitSfx || 'punch',fxHit:'light',poiseDmg:3},k);
      if(k.pose==='box_rush'){G.boxing?.rushHit(a.stand,r.boxingBeat||0);r.boxingBeat=(r.boxingBeat||0)+1;}
      let n=0,tgt=null;if(k.shot){const sh=Object.assign({slot:'rush'},k.shot),org=shotOrigin(a,{from:'stand',shotAhead:k.shotAhead,shotZ:k.shotZ});org.z=hittableZ(sh,org.z);shoot(a,sh,org);}else for(const t of hitCheck(a,m)){hit(a,t,m,{first:true});n++;if(!tgt)tgt=t;}
      if(k.relash && a.stand){r.lash=(r.lash||0)+1;a.stand.act(k.pose||'rush',{dx:k.standDx==null?16:k.standDx,hold:true,jitter:0,len:k.vineLen,vineHold:(k.tick||f(4))*.5,vineDy:r.lash%2?-8:4,seq:k.lashSeq});}
      if(tgt && k.hamon){const hx=a.x+(a.facing||1)*12,hy=a.y-(a.z||0)-30;fxAt('hamon',{x0:hx,y0:hy,x1:tgt.x,y1:midY(tgt),strands:2,colour:'#ffd83c'},a,.15);}
      if(k.tickSfx)snd(k.tickSfx,{rate:k.tickSfxRate,vol:k.tickSfxVol});
      if(k.voice && (G.settings==null || G.settings.voices!==false) && r.n%2===0 && G.audio.voice)G.audio.voice(k.voice);
      if(n){const spf=standFront(a,30);fxAt('clash_sparks',{cx:spf.x,cy:spf.y-spf.z,accent:k.accent},a,.16);}G.shake(1,.05);
    }
    if(r.wordT<=0){r.wordT=.32;word(k.word,a,{scale:.8,rot:-8,dur:.42});}
    if(!auto && (r.t>=r.end-1e-9 || r.t>=CFG.rushMax-1e-9))endRush(a);
  }
  function dodge(a) {
    const d=Object.assign({},CFG.dodge,kitOf(a).dodge),i=G.input;let x=(i.isDown('right')?1:0)-(i.isDown('left')?1:0),y=(i.isDown('down')?1:0)-(i.isDown('up')?1:0);if(!x&&!y)x=-a.facing;
    if(a.controlReverseUntil>now())x=-x;
    const len=Math.hypot(x,y)||1;a._dodge={x:x/len*d.dist,y:y/len*d.dist*d.yMul,dur:d.dur,t:0,u:0};a.atk=null;cancelRush(a);a.iframe=d.iframe;a.dodgeCd=d.cd;a.dodgeT0=now();a.grazed=false;a.ghostOn=true;state(a,'dodge');play(a,'dodge');snd('dodge');if(G.fx)G.fx.dustAt(a.x,a.y,-x,4);
    if(d.onStart)d.onStart(a,a._dodge);emit('dodge',{who:a});
  }
  function motionTick(a,dt) {
    if(a._push){
      const p=a._push,before=a.x;
      if(p.left!=null){
        W().move(a,p.v*Math.min(dt,p.left),0);p.left-=dt;
        if(Math.abs(a.x-before)<Math.abs(p.v*dt)*.5 && p.mag>=40 && now()>=(a._wallNext || 0)){a._wallNext=now()+1;W().move(a,-Math.sign(p.v)*8,0);snd('wall_slam');fxAt('crack',{x:a.x,y:a.y-20,size:12},a,.4);G.shake(3,.2);a.stunT=Math.max(a.stunT,f(12));p.left=0;}
        if(p.left<=0)a._push=null;
      }else{
        p.t+=dt;const u=Math.min(1,p.t/PUSH_DUR),want=p.d*(pushPos(u)-pushPos(p.u));p.u=u;W().move(a,want,0);p.lost+=Math.max(0,Math.abs(want)-Math.abs(a.x-before));
        if(p.lost>p.mag*.028 && p.mag>=40 && now()>=(a._wallNext || 0)){a._wallNext=now()+1;W().move(a,-Math.sign(p.d)*8,0);snd('wall_slam');fxAt('crack',{x:a.x,y:a.y-20,size:12},a,.4);G.shake(3,.2);a.stunT=Math.max(a.stunT,f(12));p.u=1;}
        if(p.u>=1)a._push=null;
      }
    }
    a.rushCdT=Math.max(0,(a.rushCdT || 0)-dt);a.guardRelT=Math.max(0,(a.guardRelT || 0)-dt);a._specialCd=Math.max(0,(a._specialCd || 0)-dt);a.cool=Math.max(0,(a.cool || 0)-dt);
    for(const id in a.moveCd)a.moveCd[id]=Math.max(0,a.moveCd[id]-dt);
    if(a.poiseMax){if(a.breakT<=1e-9)a.breakT=0;a.poiseIdleT+=dt;if(a.breakT<=0 && (a.state==='broken'||a.poiseIdleT>=2)){a.poise=a.poiseMax;a.mem.breakMul=null;if(a.state==='broken')idle(a);}}
    if(a.state==='dodge'){const d=a._dodge;d.t+=dt;const u=1-Math.pow(1-clamp(d.t/d.dur,0,1),3);W().move(a,d.x*(u-d.u),d.y*(u-d.u));d.u=u;if(d.t>=d.dur)idle(a);return true;}
    if(a.state==='launched'){const l=a._launch;if(l){l.t+=dt;a.z=l.h*Math.sin(Math.PI*clamp(l.t/l.dur,0,1));if(l.t>=l.dur){a.z=0;a._launch=null;state(a,'down');a.downT=f(30);play(a,'down',{hitLanded:true});}}return true;}
    if(a.state==='hurt'){if(!a.fly && a.z>0)a.z=Math.max(0,a.z-150*dt);if(a.stateT>=a._hurtDur && a.stunT<=0){if(a._heavyDown){a._heavyDown=false;state(a,'down');a.downT=f(30);a.iframe=Math.max(a.iframe,f(30));play(a,'down',{hitLanded:true});}else idle(a);}return true;}
    if(a.state==='broken')return true;
    if(a.state==='down'){
      if(a.hp<=0 && a!==W().player && a.team==='ally' && a.stateT>=2.2){a.hp=Math.round(a.maxHp*.6);a.iframe=1;idle(a);}
      else if(a.hp>0 && a.stateT>=(a.downT || .5)){a.iframe=Math.max(a.iframe,.5);idle(a);}return true;
    }
    if(a.stunT>0)return true;return false;
  }
  function guardPress(a) {const lp=G.input.lastPress('guard');if(lp===a.lastGuardPressT)return;a.lastGuardPressT=lp;if(lp>=a.parryLockUntil){a.parryUntil=lp+(kitOf(a).parryWin || CFG.parry.win);ctx()?.status?.pressed(a);}else a.parryUntil=-Infinity;a.parryLockUntil=lp+CFG.parry.lockout;}
  function tryPursuit(a, input) {
    const q = a.mem.pursuit; if (!q) return false;
    const t = q.target;
    if (q.fight !== ctx() || !W().combat || now() > q.until || !alive(t) || !actors().includes(t)) { a.mem.pursuit = null; return false; }
    if ((a.atk && !a.atk.pursuit) || a.state === 'rush' || a.state === 'guard' || !input.take('attack', .12)) return false;
    a.mem.pursuit = null; a.facing = Math.sign(t.x - a.x) || a.facing;
    const x0 = a.x, y0 = a.y;
    W().move(a, t.x - a.x - a.facing * 26 * scOf(a), t.y - a.y);
    for (let i=0; i<4; ++i) a.ghosts.push({x:x0+(a.x-x0)*i/4, y:y0+(a.y-y0)*i/4, z:a.z, anim:a.anim, frame:a.frameIndex(), facing:a.facing, skin:a.skin, scale:visSc(a), t:a.ownT});
    a.facing = Math.sign(t.x - a.x) || a.facing;
    startPlayerMove(a, q.move); a.atk._lockTarget = t;
    return true;
  }
  function updatePlayer(a,dt) {
    const w=W(),i=G.input,k=kitOf(a),P=part(),frozen=G.combatStatus?.frozen(a);
    if(!frozen)guardPress(a);
    if(P!==3 && a.rush && (a.state!=='rush' || a.hold || w.cine || !w.combat && (!w.free || G.ui && G.ui.blocking && G.ui.blocking())))stopRush(a);
    if(motionTick(a,dt) || a.hold || a.state==='special')return;
    if(frozen){
      if(a.state==='rush')rushTick(a,dt,false);
      else if(a.atk)moveTick(a,dt);
      else if(a.state==='walk')idle(a);
      return;
    }
    if(w.cine)return;
    if(!w.combat && (!w.free || G.ui && G.ui.blocking && G.ui.blocking()))return;
    if(a.mem.pursuit && tryPursuit(a, i))return;
    const m=a.atk,can=!m || a.atkT>=(m.cancel==null?m.active[1]:m.cancel);
    const p5Mode = P!==3 && P!==4;
    const skills = p5Mode ? (ctx()?.spec.skills || G.P5) : null;
    if(!p5Mode && w.combat && can && k.technique && !G.P4?.chapterSkill?.(ctx(),a.cid) && i.take('technique',.12)){
      const skill=k.technique, move=skill.move && getMove(skill.move);
      if(P===3){if(now()>=(a._techniqueNext||0)){if(move){a._techniqueNext=now()+(move.cd||0);startPlayerMove(a,skill.move);}else if(skill.run)background(skill.run(G.S,a,ctx(),createC(a)));}}
      else if(skill.run)background(skill.run(G.S,a,ctx(),createC(a)));
      else if(now()>=(a._techniqueNext || 0)){a._techniqueNext=now()+(move?.cd || 0);startPlayerMove(a,skill.move);}
      return;
    }
    if(w.combat && can && chords(a,k,dt))return;
    const deferKey=key=>Object.keys(k.chords||{}).some(name=>name.split('+').includes(key))&&i.fresh(key);
    if((w.combat||a.runnerDodge) && can && !deferKey('dodge') && i.take('dodge',.12) && a.dodgeCd<=0){dodge(a);return;}
    if(p5Mode && w.combat && can && !G.enemyUltimate?.sealed(a) && i.take('technique',.15) && skills?.technique?.(ctx()))return;
    if(w.combat && can && i.take('special',.12)){if(skills?.copiedSpecial?.(ctx()))return;background(special(a));if(a.state==='special')return;}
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
    if(!deferKey('attack') && i.take('attack',.12)){if(w.combat && skills?.primary?.(a,ctx()))return;a.combo=0;startPlayerMove(a,k.combo && k.combo[0]);return;}
    let x=(i.isDown('right')?1:0)-(i.isDown('left')?1:0),y=(i.isDown('down')?1:0)-(i.isDown('up')?1:0);if(a.controlReverseUntil>now())x=-x;if(x || y){const d=Math.hypot(x,y);const v=a.speed*(G.combatStatus?.speed(a)??1);W().move(a,x/d*v*dt,y/d*v*.6*dt);if(x)a.facing=Math.sign(x);if(a.state!=='walk')state(a,'walk');play(a,'walk');}else if(a.state==='walk')idle(a);
    if(G.post && G.post.pulse)G.post.pulse('lowhp',w.combat && a.hp/a.maxHp<=CFG.lowHp);
  }
  function chords(a,k,dt){
    const i=G.input; a._chordHold=a._chordHold||{};
    for(const [name,action] of Object.entries(k.chords||{})){const keys=name.split('+');if(keys.length!==2)continue;
      if(typeof action==='object'&&action.hold){const held=keys.every(key=>i.isDown(key));const v=a._chordHold[name]||{t:0,done:false};a._chordHold[name]=v;if(!held){v.t=0;v.done=false;continue;}v.t+=dt;if(v.t>=action.hold&&!v.done){v.done=true;background(action.run(G.S,a,ctx(),createC(a)));}return true;}
      if(i.chord(...keys)){if(typeof action==='string')startPlayerMove(a,action);else if(action.run)background(action.run(G.S,a,ctx(),createC(a)));return true;}
    }return false;
  }
  function startPlayerMove(a,id){
    if(!id)return;
    const time=G.time,m=getMove(id);
    if(time?.by===a && time.phase==='stopped' && m && m.melee!==false && !m.shot && !m.hazard){
      const victim=G.enemyUltimate?.target(a);
      if(victim && time.isFrozen(victim)){
        a.facing=Math.sign(victim.x-a.x)||a.facing||1;
        if(!time.o.aimed && !hitCheck(a,m,victim)){
          const dx=victim.x-a.x,dy=victim.y-a.y,reach=normMove(m).reach[1]*(a.scale||1);
          if(Math.abs(dx)<=reach+43 && Math.abs(dy)<=14){
            G.combat.ghostBurst(a,3); W().move(a,dx-a.facing*Math.min(Math.abs(dx),reach*.66),dy); time.o.aimed=true;
          }
        }
      }
    }
    a._attackStart=now();a._rushRequest=false;startMove(a,id);
  }
  function targetOf(a){
    if (enemySide(a)) {
      const bait = W().stage?.sandDecoy;
      if (alive(bait) && bait.fight === ctx() && Math.hypot(bait.x-a.x, bait.y-a.y) <= 160) return bait;
    }
    const c=ctx(),fn=a.targetPick || kitOf(a).targetPick;let t=fn?fn(a,c):null;
    if(Array.isArray(t))t=t.reduce((b,x)=>!b || Math.hypot(x.x-a.x,x.y-a.y)<Math.hypot(b.x-a.x,b.y-a.y)?x:b,null);
    if(alive(t))return t;if(enemySide(a))return W().player;
    const ts=targets(a),pool=part()===3?(ts.filter(x=>x.team!=='object').length?ts.filter(x=>x.team!=='object'):ts):ts;
    return pool.sort((x,y)=>Math.abs(x.x-a.x)-Math.abs(y.x-a.x))[0];
  }
  function updateEnemy(a,dt){
    const w=W(),c=ctx();if(a.dead || w.cine || !w.combat || !w.player || w.player.hp<=0)return;
    if(a.mem?.gravityUntil>now())return;
    G.enemyUltimate?.tick(a,dt,c);
    const blocked=motionTick(a,dt),brain=a.brain || kitOf(a).brain;
    if(a.rootT>0){
      if(part()===3){
        a.tele=null;a.atk=null;a._counter=false;a.ghostOn=false;
        if(a.mem){a.mem.dash=null;if(a.mem.stance){a.mem.stance=false;a.outline=null;}}
        if(a.stand&&a.stand.mode==='act'&&a.stand.pose==='block')a.stand.idle();
        if(a.state==='attack'||a.state==='rushEnd'||a.state==='windup'){state(a,'idle');play(a,a.idleAnim || 'idle');}
        if(a.cid==='towergray'&&brain)brain(a,dt,c);
        return;
      }
      if(brain){brain(a,dt,c);return;}
    }
    if(blocked)return;
    if(a.tele){a.tele.t+=dt;const k=kitOf(a);if(k.onWarnTick)k.onWarnTick(a,a.tele.t/a.tele.dur);if(a.tele.t>=a.tele.dur){const q=a.tele;startMove(a,q.move,{elapsed:q.elapsed});}return;}
    if(a.atk){moveTick(a,dt);if(brain)brain(a,0,c);return;}
    if(a._counter){if(c?.spec.p5Boss && (a.untargetable || G.P5.boss.liveWarnings()>=2))return;a._counter=false;a.chainT=0;G.AI.tele(a,CFG.rushCap.counter);return;}
    if(G.enemyUltimate?.tryCast(a,c))return;
    if(brain && brain(a,dt,c))return;
    const t=targetOf(a);if(!alive(t))return;a.facing=t.x>a.x?1:-1;G.AI.approach(a,t,(a.range || 30)*ckv(),dt);
    if(a.cool<=0 && tokens()<CFG.maxTokens){const id=G.AI.pickMove(a,c);if(id){G.AI.tele(a,id);a.cool=.7;}}
  }
  function updateAlly(a,dt){if(part()!==3 && a.rush)stopRush(a);if(W().cine || !W().combat)return;if(motionTick(a,dt))return;if(a.atk){moveTick(a,dt);return;}const t=targetOf(a);if(!t)return;a.facing=t.x>a.x?1:-1;walkTo(a,t.x-a.facing*28,t.y,dt,a.speed);if(a.cool<=0 && Math.abs(t.x-a.x)<65){a.cool=.4;a.combo=(a.combo+1)%3;startMove(a,kitOf(a).combo[a.combo]);}if(a.energy>=100 && Math.random()<CFG.ally.specialChance*dt)background(special(a));}
  function walkTo(a,x,y,dt,speed){const dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy);if(d<1){play(a,a.idleAnim || 'idle');return;}const step=Math.min(d,(speed || a.speed)*(G.combatStatus?.speed(a)??1)*dt);W().move(a,dx/d*step,dy/d*step*.6);a.facing=dx<0?-1:1;play(a,'walk');}
  function tweenTo(a,x,y,dur){const x0=a.x,y0=a.y,run=G.runId;return guardedWait(Promise.race([new Promise(res=>W().anims.push({t:0,dur,fn:u=>{if(run!==G.runId)return;a.x=x0+(x-x0)*u;a.y=y0+(y-y0)*u;},res})),G.until(()=>run!==G.runId)]));}
  function ghostBurst(a,n){a.ghostOn=true;const gsc=visSc(a);for(let i=0;i<n;i++)a.ghosts.push({x:a.x,y:a.y,z:a.z,t:a.ownT,anim:a.anim,frame:a.frameIndex?a.frameIndex():0,facing:a.facing,skin:a.skin,scale:gsc});}
  function tokens(){return actors().filter(a=>enemySide(a)&&(a.tele || a.atk)).length;}
  function warnDur(m,c){m=getMove(m);return m.warn && m.warn.dur!=null?m.warn.dur:CFG.warnTier[c && c.spec.warnTier || 1][m.warn && m.warn.tier || 'W1'];}
  function shoot(owner,spec,o={}) {
    spec=Object.assign({},spec);const n=spec.n || 1,group={stopped:false};let first;
    for(let i=0;i<n;i++){
      const z=o.z==null ? owner && owner.stand?(owner.z||0)+owner.stand.z+14:18 : o.z,base=spec.ang==null?(owner && owner.facing<0?Math.PI:0):spec.ang,ang=base+(n>1?(i/(n-1)*2-1)*(spec.spread||0)*Math.PI/180:0);
      const s=Object.assign({kind:'bullet',life:2.4,dmg:8,push:8,slot:'shot',reflect:true,hitR:[8,7,18],x:owner?owner.x:0,y:owner?owner.y:160,z,owner,side:enemySide(owner)?'enemy':'player',t:0,dead:false},spec,o,{ang,hitSet:new Set(),firstT:new Map(),nearSet:new Set(),cine:W().cine,_group:group});
      s.vx=spec.vx==null?Math.cos(ang)*(s.speed ?? 160):spec.vx;s.vy=spec.vy==null?Math.sin(ang)*(s.speed ?? 160):spec.vy;s._travel=0;W().shots.push(s);if(!first)first=s;
    }return first;
  }
  function fizzle(s){
    const x=s.x,y=s.y-s.z,o=s.owner,dir=Math.sign(s.vx)||1,fz=s.fizzle;
    if(fz==='fire'){fxAt('smoke',{x,y,n:6,size:4,rise:16,life:.55,spread:8,colour:'#5a4a4a'},o,.7);fxAt('fire_chunks',{x,y,n:5,speed:45,direction:dir},o,.55);fxAt('glint',{x,y,size:6,dur:.15},o,.15);}
    else if(fz==='gem')fxAt('sparkles',{x,y,n:4,radius:5,colour:s.colour||'#70ffb0',period:.3},o,.25);
    else if(fz&&typeof fz==='object')fxAt(fz.name,Object.assign({x,y},fz.kw),o,fz.life);
    if(s.fizzleSfx)snd(s.fizzleSfx,{vol:.45,rate:1.2,x});
    emit('fizzle',{shot:s});
  }
  function bulletTick(w,dt){
    if(w._combatSlowT>0){w._combatSlowT-=dt;if(w._combatSlowT<=0)w.slow=1;}
    if(w._bulletTint && (!(w._combatSlowT>0) || !w.combat)){if(G.post)G.post.filter(w._bulletTint,null,{dur:f(8)});w._bulletTint=null;}
  }
  function updateShots(dt){
    const w=W(),tm=G.time,P=part();bulletTick(w,dt);if(w.cine && w.cine.by!=='special-run')return;
    for(const s of w.shots){if(s.dead || w.cine && s.cine!==w.cine)continue;let d=dt*(s.side==='enemy'?w.slow:1);if(tm && tm.flowScale()===0){if(!tm.immune.has(s.owner) || s._travel>=8)continue;d=Math.min(d,Math.max(0,8-s._travel)/Math.max(1,Math.hypot(s.vx,s.vy)));s.tsHold=true;}
      const owner=s.owner || {x:s.x,y:s.y,team:s.side==='enemy'?'enemy':'player'};
      const t=s.homingTarget ? targets(owner).includes(s.homingTarget)?s.homingTarget:nearestTarget(owner,Infinity,s) : targetOf(owner);
      if(s.homing && t){let delta=Math.atan2(t.y-s.y,t.x-s.x)-s.ang;delta=Math.atan2(Math.sin(delta),Math.cos(delta));s.ang+=clamp(delta,-s.homing*d,s.homing*d);s.vx=Math.cos(s.ang)*(s.speed ?? 160);s.vy=Math.sin(s.ang)*(s.speed ?? 160);}
      const x0=s.x,y0=s.y,sx0=s.bx!=null?s.bx:x0;s.bx=null;s.t+=d;
      if(s.curve){const xy=point(s.curve,clamp(s.t/(s.curveDur||1),0,1));s.x=xy[0];s.y=xy[1];s.ang=Math.atan2(s.y-y0,s.x-x0);}else{s.x+=s.vx*d;s.y+=s.vy*d;}
      if(s.pathTail && d>0){s.pathTail.push(P===3?[x0,y0,s.z]:[x0,y0]);if(s.pathTail.length>(P===3?6:5))s.pathTail.shift();}
      if(s.trackZ && t){const tz=(t.z||0)+20;s.z+=clamp(tz-s.z,-140*d,140*d);}else s.z+=(s.vz || 0)*d;
      s._travel+=Math.hypot(s.x-x0,s.y-y0);s.life-=d;
      const ts=s.noObjects ? targets(owner).filter(a=>a.team!=='object') : targets(owner);
      if (s.side === 'enemy' && w.stage?.sandDecoy) ts.sort((a,b)=>(a.x-b.x)*(s.x-sx0)+(a.y-b.y)*(s.y-y0));
      for(const t of ts){if(s.dead)break;
        if(t.team==='enemy' && s.side==='player' && !s.nearSet.has(t.uid) && (s.x-t.x)*(t.facing||1)>=0 && Math.abs(t.x-s.x)<=80 && Math.abs(t.y-s.y)<=16){s.nearSet.add(t.uid);const fn=t.onShotNear || kitOf(t).onShotNear;fn&&fn(t,s,ctx());if(s.dead)break;}
        const r=s.hitR,rx=r[0]+(t.bodyW || 6)*(t.scale || 1),ry=r[1],rz=r[2];
        const dx=s.x-sx0,dy=s.y-y0,u=clamp(((t.x-sx0)*dx+(t.y-y0)*dy)/(dx*dx+dy*dy || 1),0,1),cross=Math.abs(sx0+dx*u-t.x)<=rx && Math.abs(y0+dy*u-t.y)<=ry && Math.abs(s.z-(t.z || 0)-20)<=rz;
        if(!cross || (s.ground||s.fromGround) && t.z>=4 || s.hitSet.has(t.uid))continue;
        const first=!s.firstT.has(t.uid);if(first)s.firstT.set(t.uid,now());const rr=hit(s.owner,t,s,{src:s,shot:s,first});
        if(rr.parry)continue;if(rr.evade || rr.invuln)continue;s.hitSet.add(t.uid);if(rr.dmg&&s.stopAllFirst&&!s._group.stopped){s._group.stopped=true;G.hitStopAll(s.stopAllFirst);}if(rr.dmg&&s.explodeFx)fxAt('explosion',{x:s.x,y:s.y-s.z,size:s.explodeFx},s.owner,.35);s.onHit&&s.onHit(s,t,rr);if(s.splash)for(const tt of ts)if(tt!==t && Math.hypot(tt.x-t.x,(tt.y-t.y)*2)<=s.splash.r)hit(s.owner,tt,Object.assign({},s,{dmg:s.splash.dmg}));if(t.team==='decoy' || !s.pierce || s.hitSet.size>s.pierce)s.dead=true;
      }
      const ar=ctx()?ctx().spec.arena:[w.stage.x0,w.stage.x1],spent=s.life<=0 || s.travel&&s._travel>=s.travel || s.range!=null&&s._travel>=s.range;
      if(!s.dead && (spent || s.x<ar[0]-80 || s.x>ar[1]+80)){s.dead=true;if(spent && s.fizzle)fizzle(s);}
    }w.shots=w.shots.filter(s=>!s.dead);
  }
  function hazard(o) {const h=Object.assign({shape:'rect',warn:.5,dur:.3,delay:0,dmg:10,push:8,side:'enemy',once:true,tick:0,guard:'normal',alpha:1,t:0,phase:'warn',dead:false},o,{hitSet:new Set(),firstT:new Map(),nextHit:new Map()});if(h.follow){h.x=h.follow.x;h.y=h.follow.y;}W().hazards.push(h);return h;}
  function inHazard(h,t){if(h.shape==='ellipse')return Math.pow((t.x-h.x)/(h.rx || 10),2)+Math.pow((t.y-h.y)/(h.ry || 8),2)<=1;return t.x>=h.x0 && t.x<=h.x1 && t.y>=h.y0 && t.y<=h.y1;}
  function updateHazards(dt){const w=W();if(w.cine)return;for(const h of w.hazards){if(h.dead)continue;if((h.tag==='enemy_ultimate'||h.ownerPhase!=null)&&h.owner&&(h.owner.dead||h.owner.remove||h.owner.phaseI!==h.ownerPhase)){h.dead=true;continue;}if(G.time && G.time.flowScale()===0 && !G.time.immune.has(h.owner))continue;h.t+=dt*(h.side==='enemy'?w.slow:1);if(h.t<h.delay)continue;const tt=h.t-h.delay;if(tt<h.warn){h.phase='warn';continue;}if(tt>=h.warn+h.dur){h.phase='done';h.dead=true;continue;}const just=h.phase!=='active';h.phase='active';if(just){snd(h.sfx,{rate:h.sfxRate});if(h.fxActive)fxAt(h.fxActive,Object.assign({x:h.x==null?(h.x0+h.x1)/2:h.x,y:h.y==null?(h.y0+h.y1)/2:h.y,w:h.x1-h.x0 || h.rx*2,h:36,dur:h.dur,colour:h.colour,alpha:h.alpha!==1?h.alpha:undefined,hz:h},h.fxKw),h.owner,h.dur);if(h.onActive)h.onActive(h);}
      for(const t of targets(h.owner || {team:h.side==='enemy'?'enemy':'player'})){if(!inHazard(h,t) || h.once && h.hitSet.has(t.uid) || now()<(h.nextHit.get(t.uid) || 0))continue;const first=!h.firstT.has(t.uid);if(first)h.firstT.set(t.uid,now());const rr=hit(h.owner,t,Object.assign({slot:'enemy'},h),{src:h,hazard:true,first,parryAllowed:just && (h.parry || h.guard==='parryOnly')});if(rr.evade || rr.invuln)continue;h.hitSet.add(t.uid);h.nextHit.set(t.uid,now()+(h.tick || .2));if(rr.dmg || rr.parry){h.onHit&&h.onHit(h,t,rr);if(h.consume)h.dead=true;}}
    }w.hazards=w.hazards.filter(h=>!h.dead);}
  function point(pts,u){if(!pts || pts.length<2)return [0,0];if(pts.length===2)return [pts[0][0]+(pts[1][0]-pts[0][0])*u,pts[0][1]+(pts[1][1]-pts[0][1])*u];const v=1-u;return [v*v*pts[0][0]+2*v*u*pts[1][0]+u*u*pts[2][0],v*v*pts[0][1]+2*v*u*pts[1][1]+u*u*pts[2][1]];}
  function dashPath(m,pts){if(part()!==3 && part()!==4)return pts;const st=W().stage;if(!m.dash||!st||!pts)return pts;const[lo,hi]=st.bounds();return pts.map(([x,y])=>[clamp(x,lo,hi),clamp(y,st.yMin,st.yMax)]);}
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
      target:(range=Infinity,frontFirst=false)=>valid()?nearestTarget(p,range,p,frontFirst):null,
      aim(t){if(!valid()||!alive(t))return p.facing<0?Math.PI:0;const dx=t.x-p.x;if(dx)p.facing=Math.sign(dx);return Math.atan2(t.y-p.y,dx);},
      dash(x,y,d){if(!valid())return Promise.resolve();const st=W().stage;if(st){const [lo,hi]=st.bounds();x=clamp(x,lo,hi);y=clamp(y,st.yMin,st.yMax);}return tweenTo(p,x,y,d);},
      front:(x0,x1,depth)=>({x0:Math.min(p.x+p.facing*x0,p.x+p.facing*x1),x1:Math.max(p.x+p.facing*x0,p.x+p.facing*x1),y0:p.y-depth,y1:p.y+depth}),
      hitArea:(b,m,o)=>valid()?targets(p).filter(t=>t.x>=b.x0&&t.x<=b.x1&&t.y>=b.y0&&t.y<=b.y1).filter(t=>hit(p,t,m,o).dmg>0):[],
      hitMove:(m,o)=>valid()?hitCheck(p,m).filter(t=>hit(p,t,m,o).dmg>0):[],
      shoot:(s,o)=>valid()?shoot(p,s,o):null,fx:(n,k,o)=>valid()?fxAt(n,k,p,undefined,o):null,
      hand:(ahead,z)=>shotOrigin(p,{from:'stand',shotAhead:ahead,shotZ:z}),zoom:(...a)=>valid()?G.S.zoom(...a):Promise.resolve(),
      impact:(a,s,h)=>{if(valid())Array.isArray(a)?G.post.impactSeq(a,s,h,{force:true}):G.post.impact(a,s,{force:true});},
      stopAll:s=>valid()&&G.hitStopAll(s),shake:(a,d)=>valid()&&G.shake(a,d),word:(s,a)=>valid()&&word(s,a||p),stand:(s,o)=>valid()&&p.stand&&p.stand.act(s,o),sfx:(...a)=>valid()&&snd(...a),flash:(...a)=>valid()&&G.flash(...a),
      async rush(dur,o={}){if(!valid())return;const r=G.jpFx ? G.jpFx.rush(Object.assign({},kitOf(p).rush,o),p) : Object.assign({},kitOf(p).rush,o);if(p.stand)p.stand.act(r.pose||'rush',{z:r.standZ,depth:r.standDepth,hold:true,len:r.vineLen});
        const effect=rushFx(p,r,dur,o.visual),tick=r.tick||f(4);
        try{for(let t=0,beat=0;t<dur-1e-8&&valid();t+=tick,beat++){
          if(r.pose==='box_rush'||r.pose==='u_punch_rush')G.boxing?.rushHit(p.stand,beat,r.pose);
          if(r.dmg!==false){
            if(r.shot){const sh=Object.assign({},r.shot,{slot:'special',energy:0}),org=shotOrigin(p,{from:'stand',shotAhead:r.shotAhead,shotZ:r.shotZ});org.z=hittableZ(sh,org.z);shoot(p,sh,org);}
            else for(const a of hitCheck(p,Object.assign({from:'body',slot:'special'},r)))hit(p,a,Object.assign({},r,{slot:'special',energy:0,stop:f(1)}));
          }
          if(!r.wordInterval)word(r.word,p);else if(t===0||Math.floor(t/r.wordInterval)>Math.floor((t-tick)/r.wordInterval))word(r.word,p,{scale:.8,rot:-8,dur:.42});
          await this.wait(tick);
        }}
        finally{if(!valid()&&effect)G.fx.kill(effect);}
      }
    };
  }
  function cineList(w){return w._cines||(w._cines=[]);}
  function syncCine(w){const list=cineList(w);if(!w.cine){list.length=0;return;}if(!list.includes(w.cine))list.push(w.cine);}
  function enterCine(w,tok){syncCine(w);const list=cineList(w);list.push(tok);w.cine=tok;return tok;}
  function swapCine(w,prevTok,nextTok){syncCine(w);const list=cineList(w),idx=list.indexOf(prevTok);if(idx>=0)list[idx]=nextTok;else list.push(nextTok);w.cine=list[list.length-1]||null;return nextTok;}
  function leaveCine(w,...toks){if(!w)return;if(!w.cine){if(w._cines)w._cines.length=0;return;}const list=w._cines;if(!list){if(toks.includes(w.cine))w.cine=null;return;}if(!list.includes(w.cine)&&!toks.includes(w.cine))list.push(w.cine);for(const t of toks){let i;while((i=list.indexOf(t))>=0)list.splice(i,1);}w.cine=list.length?list[list.length-1]:null;}
  async function special(p){
    if(G.enemyUltimate?.sealed(p))return false;
    if(G.time?.settling || G.time?.active && (G.time.by===p || G.time.isFrozen(p)))return false;
    const c=ctx(),base=p.kit || G.KITS[p.cid] || {},k=kitOf(p),s=k.special,run=G.runId;if(!s || p._specialCd>0)return false;
    const story=s!==base.special,open=!s.window || s.window(c),use=story && open ? s : base.special;if(!use)return false;const need=use.need==null?100:use.need;
    if(p.energy<need)return false;
    const energyBefore=p.energy; if(need)p.energy=0;
    const shieldKey=G.combatStatus?.ticket(c,p,energyBefore-p.energy);
    haptic('ultimate');p._specialCd=use.cd || 1;state(p,'special');p.iframe=999;
    if(use.pose || !(story && use===s))play(p,use.pose||'special');const w=W(),tok1=enterCine(w,{by:p});let tok2=null;emit('special',{who:p});
    try{
      if(G.uifx && G.uifx.cutin)await Promise.race([G.uifx.cutin({cid:p.cid,stand:p.standId,portrait:p.cid,title:use.title || use.name,skillText:G.jpFx?.skill(use,p) || use.skillText,colours:use.colours,bg:use.bg,dur:CFG.cutin}),G.until(()=>run!==G.runId||ctx()!==c)]);
      if(run!==G.runId||ctx()!==c)return false;
      tok2=swapCine(w,tok1,{by:'special-run',owner:p});const C=createC(p);C.shieldKey=shieldKey;C.releaseCine=()=>leaveCine(w,tok1,tok2);
      if(story && use===s)await Promise.race([use.run(G.S,p,c,C),G.until(()=>run!==G.runId||ctx()!==c)]);
      else await Promise.race([use.run(p,C),G.until(()=>run!==G.runId||ctx()!==c)]);
      if(run!==G.runId||ctx()!==c)return false;haptic('finish');return true;
    }catch(e){if(cancelled(e))return false;throw e;}
    finally {if(run===G.runId&&ctx()===c){p.iframe=Math.max(CFG.hurt.getupIframe,p.invuln || 0);if(!p.dead)idle(p);leaveCine(w,tok1,tok2);}}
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
    if(e._koDone)return;e._koDone=true;e.dead=true;e.atk=null;e.tele=null;cancelRush(e);const w=W(),finTok=enterCine(w,{by:'finish'}),run=G.runId,c=ctx(),valid=()=>run===G.runId&&ctx()===c,guard=async p=>{try{await Promise.race([Promise.resolve(p),G.until(()=>!valid())]);return valid();}catch(e){if(cancelled(e))return false;throw e;}};
    if(part()===3){if(att)settleRush(att);for(const a of actors())settleRush(a);}
    else{if(att && att.rush){cancelRush(att);if(att.state==='rush'){att.atk=null;att.ghostOn=false;state(att,'idle');}}for(const a of actors())if(a!==att)settleRush(a);}
    G.hitStopAll(f(18));G.post.impactSeq(o.style==='draw'?['invert']:['invert',att&&att.stand?({starplat:'purple',hiero:'green',magred:'red',chariot:'blue'}[att.stand.id] || 'purple'):'purple'],f(2),0,{force:true});
    if(G.S && G.S.zoom && !await guard(G.S.zoom(1.35,e,-28,.2)))return;if(!valid())return;G.flash(f(8),.5);G.slowAll(.25,.6);e.ghostOn=true;ghostBurst(e,3);play(e,'hurt',{restart:true});e._hitFlight=0;
    const x=e.x,dir=att?att.facing:1;const flight=new Promise(res=>w.anims.push({t:0,dur:.6,fn:u=>{if(valid()){e.x=x+dir*35*u;e.z=24*Math.sin(Math.PI*u);e._hitFlight=u;}},res}));
    if(!await guard(Promise.all([flight,att?createC(att).rush(.6,{dmg:false}):Promise.resolve()])))return;e.ghostOn=false;
    if(e.stand && e.stand.visible){fxAt(o.style==='draw'?'stand_out':'shatter',{cid:e.stand.id,x:e.stand.x,y:e.stand.y-(e.z||0)-e.stand.z,scale:visSc(e),pieces:30,dur:o.style==='draw'?.25:.9},e,.9);e.stand.hide();}else if(o.style==='shatter')fxAt('shatter',{cid:e.cid,x:e.x,y:e.y-e.z,scale:visSc(e),pieces:18,dur:.7},e,.7);
    e.z=0;e._hitFlight=null;play(e,'down',{hitLanded:true});if(G.fx)G.fx.dustAt(e.x,e.y,0,8);snd('thud');snd('ko_hit');if(!await guard(G.uifx && G.uifx.title?G.uifx.title(o.style==='draw'?'draw':'saiki',{x:320,y:230,pop:.12,dur:1.2}):G.wait(1.2,'ui')))return;snd('jingle_victory');if(G.S && G.S.zoom && !await guard(G.S.zoom(1,null,null,.2)))return;if(!valid())return;haptic('finish');w.zoom=null;leaveCine(w,finTok);e.onKo&&e.onKo(e);
  }
  function drawPixel(P,layer){if(layer!=='mid' || W().insert)return;const w=W(),cx=G.cam.x || 0,cy=G.cam.y || 0,px=G.px;
    G.enemyUltimate?.draw(P,cx,cy);
    w.fight?.spec.skills?.drawPixel?.(P,cx,cy,w.fight);
    if (!window.JojoFx?.syncAndBlit) {
      for(const h of w.hazards)if(!h.hidden && !h.customWarn && h.phase==='warn'){const a=Math.floor(now()*16)%2?.7:.35;if(h.shape==='ellipse'){for(let i=0;i<24;i++){const t=i*Math.PI/12,t2=(i+1)*Math.PI/12;px.line(P,h.x-cx+Math.cos(t)*h.rx,h.y-cy+Math.sin(t)*h.ry,h.x-cx+Math.cos(t2)*h.rx,h.y-cy+Math.sin(t2)*h.ry,'#ff3030',a);}}else {px.line(P,h.x0-cx,h.y0-cy,h.x1-cx,h.y0-cy,'#ff3030',a);px.line(P,h.x0-cx,h.y1-cy,h.x1-cx,h.y1-cy,'#ff3030',a);}}
      for(const a of actors())if(a.tele && a.tele.tier==='W4' && a.tele.path){const p=a.tele.path;let last=point(p,0);for(let i=1;i<=24;i++){const next=point(p,i/24);if(i%2)px.line(P,last[0]-cx,last[1]-cy,next[0]-cx,next[1]-cy,'#ff4040',.8);last=next;}}
    }
    for(const s of w.shots){
      if(s.kind==='img')continue;const x=s.x-cx,y=s.y-s.z-cy;
      if(s.draw){s.draw(P,x,y,s);continue;}
      if(s.kind==='gem'){
        if(s.pathTail && s.pathTail.length>1 && s.pathTail[0].length>2){
          for(let i=1;i<s.pathTail.length;i++){
            const a=s.pathTail[i-1],b=s.pathTail[i],az=a[2]==null?s.z:a[2],bz=b[2]==null?s.z:b[2];
            px.line(P,x+a[0]-s.x,y+s.z+a[1]-s.y-az,x+b[0]-s.x,y+s.z+b[1]-s.y-bz,s.colour||'#50ff9a',.16+.09*i);
          }
          const last=s.pathTail[s.pathTail.length-1],lz=last[2]==null?s.z:last[2];
          px.line(P,x+last[0]-s.x,y+s.z+last[1]-s.y-lz,x,y,s.accent||'#b8ffd8',.75);
        }
        G.FX.gem(P,x,y,{size:s.big?2:1,vx:s.vx,vy:s.vy,trail:s.pathTail&&s.pathTail[0]?.length>2?8:s.big?32:16});
      }else if(s.kind==='ankh'){
        const size=s.visualSize || s.size || 34,sp=Math.hypot(s.vx,s.vy);
        if(sp>1)for(let i=5;i>0;i--)G.FX.fireball(P,x-s.vx/sp*i*7,y-s.vy/sp*i*7,size*.14*(1-i/7),{heat:1-i*.08,alpha:1-i*.12});
        G.FX.fire_ankh(P,x,y,s.t,0,{size,grow:.08});
      }else if(s.kind==='fireball'){
        const r=s.r || 6,sp=Math.hypot(s.vx,s.vy);
        if(sp>1 && s.trail!==false)for(let i=3;i>0;i--)G.FX.fireball(P,x-s.vx/sp*i*r*.75,y-s.vy/sp*i*r*.75,r*(1-i*.2),{heat:1-i*.15,alpha:1-i*.2});
        G.FX.fireball(P,x,y,r,{heat:1});
      }else{px.rect(P,x-(s.r || 3),y-(s.r || 3),(s.r || 3)*2,(s.r || 3)*2,s.colour || '#ff6030',1);px.line(P,x,y,x-s.vx*.018,y-s.vy*.018,'#ffe080',.5,2);}
    }
    for(const a of actors()){
      if(a.atk?.stand==='finger' && (a.cid==='jotaro'||a.cid==='jotaro4')){
        const dir=a.facing||1, sc=a.scale||1, vsc=visSc(a), st=a.stand, t0=a.atk.active?.[0]||.08, t1=a.atk.active?.[1]||.22, dur=a.atk.dur||.45;
        const k=a.atkT<t0?clamp(a.atkT/t0,0,1):a.atkT<=t1?1:clamp((dur-a.atkT)/Math.max(.04,dur-t1),0,1);
        if(k>.02){
          const sx=(st&&st.visible!==false?st.x:a.x+dir*16*vsc)+dir*23*vsc-cx,sy=(st&&st.visible!==false?st.y-(st.z||0):a.y-2*vsc)-25*vsc-cy;
          const reach=(a.atk.reach?a.atk.reach[1]:90)*sc, span=(a.x-cx+dir*reach-sx)*k;
          if(Math.abs(span)>=2){
            const ex=sx+span, tipTail=ex-dir*Math.min(Math.abs(span),8);
            px.line(P,sx,sy,ex,sy,'#d8c8ff',.95,1); px.line(P,sx,sy+1,sx+span*.92,sy+1,'#8a66e8',.78,1);
            px.line(P,tipTail,sy,ex,sy,'#ffffff',1,1); px.line(P,ex-3,sy,ex+3,sy,'#ffffff',.85,1); px.line(P,ex,sy-3,ex,sy+3,'#ffffff',.85,1);
          }
        }
      }
    }
    if(G.J25 && G.J25.drawPixel)G.J25.drawPixel(P,layer);
  }
  function drawShot(g,s,cx,cy){if(s.image && typeof s.image==='object'){const a=G.atlas(s.image.cid);a.draw(g,s.image.logical || s.anim || 'idle',Math.floor(s.t*12),s.x-cx,s.y-s.z-cy,{flip:s.vx<0});}else {const im=G.image(s.image);if(im)g.drawImage(im,s.x-cx-im.width/2,s.y-s.z-cy-im.height/2);}}
  G.enterCine=enterCine;G.swapCine=swapCine;G.leaveCine=leaveCine;
  G.combat={CFG,interrupt,targetOf,assistTotal,assistK,updatePlayer,updateAlly,updateEnemy,updateShots,updateHazards,drawPixel,drawShot,startMove,hitCheck,hit,ko,shoot,hazard,gainEnergy,special,bossFinish,kitOf,resetActor,stopRush,settleRush,cancelRush,warnDur,fxAt,tweenTo,tokens,walkTo,ghostBurst,createC,standFront,shotOrigin,hittableZ,midY};
  G.AI={dist:(e,t)=>Math.hypot(e.x-t.x,e.y-t.y),aligned:(e,t,dy=6)=>Math.abs(e.y-t.y)<=dy,approach:(e,t,keep,dt)=>{if(Math.abs(t.x-e.x)>keep)walkTo(e,t.x-Math.sign(t.x-e.x)*keep,t.y,dt,e.speed);},kite:(e,t,keep,dt)=>walkTo(e,t.x-Math.sign(t.x-e.x)*keep,t.y,dt,e.speed),
    pickMove(e,c){const t=targetOf(e);if(!t)return null;if(e.pattern)return this.next(e);const ids=(e.moves || []).filter(id=>{const m=getMove(id),r=m && (m.melee!==false?ckReach(m.range):m.range);return m && !(e.moveCd[id]>0) && (!r || Math.abs(e.x-t.x)>=r[0] && Math.abs(e.x-t.x)<=r[1]) && (!m.cond || m.cond(e,t,c));});let n=ids.reduce((s,id)=>s+(getMove(id).weight==null?1:getMove(id).weight),0)*Math.random();return ids.find(id=>(n-=getMove(id).weight==null?1:getMove(id).weight)<=0) || null;},
    next(e){if(!e.pattern || !e.pattern.length)return null;return e.pattern[e.patternI++%e.pattern.length];},
    tele(e,id,o={}){if(!getMove(id))return null;const m=normMove(id),t=o.target || targetOf(e),d=Math.max(f(1),warnDur(m,ctx())-(e.mem.startupMinus || 0));if(t)e.facing=t.x>e.x?1:-1;let path=m.warn&&m.warn.path?m.warn.path(e,ctx()):null;if(!path && m.warn && m.warn.tier==='W4')path=[[e.x,e.y],[e.x+e.facing*(m.dash?m.dash.dist:160),t?t.y:e.y]];path=dashPath(m,path);e._telePath=path;e.tele={move:id,t:0,dur:d,tier:m.warn&&m.warn.tier || 'W1',target:t,path,elapsed:Math.min(m.active[0],m.warn&&m.warn.dur!=null?m.warn.dur:m.active[0])};state(e,'windup');play(e,m.body || 'cmd');e.moveCd[id]=m.cd || 0;
      if(m.warn?.word)word(m.warn.word,e,{scale:.8,rot:-8,dur:Math.min(d,.6)});const tier=e.tele.tier;if(tier==='W1'||tier==='W2')e.emote={text:tier==='W1'?'!':'!!',t:d};if(tier==='W5'){e.outline='#c040ff';if(m.guard!=='parryOnly')m.guard='none';snd('menacing');}
      if(tier==='W6' && G.uifx){
        const P=part(),cutArg=P===4?{enemy:true,portrait:m.warn.portrait || e.cid,title:m.warn.title,dur:.6}:{enemy:true,cid:e.cid,stand:e.standId,portrait:m.warn.portrait || e.cid,title:m.warn.title,skillText:G.jpFx?.skill(P===3?m:{title:m.warn.title},e),dur:.6};
        background(G.uifx.cutin(cutArg));
      }
      if(m.hazard && m.hazardAt===0){makeMoveHazards(e,m);e._preHazard=true;}return e.tele;},
    use:(e,id,o)=>o && o.skipWarn===false?G.AI.tele(e,id):startMove(e,id),threat:(e,p)=>p.atk && hitCheck(p,p.atk,e)?Math.max(0,p.atk.active[0]-p.atkT):-1,
    dash:(e,pts,speed,o={})=>new Promise(res=>beginDash(e,pts,speed,normMove(o.move || {dmg:0}),res)),blink(e,x,y,o={}){ghostBurst(e,3);e.x=x;e.y=y;fxAt('glint',{x,y:y-20,size:10},e,.2);word(o.word,e);},hide:(e,on,o={})=>{e.untargetable=on;e.hidden=on;e.alpha=on?o.alpha || 0:1;},summon:(spec,o)=>ctx() && ctx().spawn(Object.assign({},spec,o)),hazard,shoot,
    cut(e,s){if(!s.cuttable || s.fromGround || s.dead)return false;s.dead=true;fxAt('slash_arc',{x:s.x,y:s.y-s.z,size:16},e,.3);fxAt('fire_chunks',{x:s.x,y:s.y-s.z,n:12},e,.3);word('被劈开了！',e);snd('slash');return true;},
    clones(e,n,o={}){const cs=[];for(let i=0;i<n;i++){const a=new G.Actor(e.cid,e.x+(i?1:-1)*16,e.y+(i?1:-1)*5,{team:'enemy',kit:e.kit,boss:false,hp:e.maxHp,speed:e.speed,stand:e.standId,dmgOut:o.dmgMul || .5,shadow:false,alpha:.5});a.moves=e.moves;a.brain=()=>false;a.dmgMul=()=>0;a.onHitBy=()=>{word(o.word || '残像！',a);return 'evade';};a._cloneOf=e;W().stage.actors.push(a);cs.push(a);}return cs;}
  };
})();
