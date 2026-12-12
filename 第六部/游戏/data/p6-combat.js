// 第六部只注册角色差异。伤害、闪避、格挡、攻击帧和死亡仍由共用战斗引擎裁决。
'use strict';
(() => {
  const G = window.G, tune = window.P6_MOVES;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const valid = a => a && !a.dead && !a.remove && a.hp > 0;
  const reach = tune.reach.skill / 2, depth = tune.lane.skill / 2;
  const profile = a => G.enemyUltimate.profile(a);
  const tint = a => profile(a)?.color || '#87cdea';

  function drop(P,x,y,s) {
    const px=G.px, c=s.colour, dx=Math.cos(s.ang), dy=Math.sin(s.ang);
    px.line(P,x-dx*12,y-dy*12,x,y,c,.55,2);
    px.disc(P,x,y,3,'#1c253c');
    px.disc(P,x,y,2,c);
    px.rect(P,x-1,y-1,2,1,'#f0ffff');
  }

  // 选招时锁定落点。攻击跟随预警的世界坐标，玩家离开标记就能躲开。
  function danger(a,c,m) {
    const b=c.player, kind=m.kind, r=m.radius, form=profile(a)?.form;
    const h={
      shape:'ellipse', x:b.x, y:b.y, rx:Math.max(12,r*.58), ry:10,
      ownerPhase:a.phaseI, warn:a.tele.dur, dur:.19, dmg:m.dmg, push:9,
      customWarn:true, standFx:form, accent:tint(a), tag:'p6_'+kind, sfx:'whoosh',
    };
    if (kind==='line'||kind==='wave') {
      const [lo,hi]=c.spec.arena, end=clamp(a.x+a.facing*r,lo,hi);
      const x0=kind==='line'?Math.min(a.x,end):Math.max(lo,b.x-r);
      const x1=kind==='line'?Math.max(a.x,end):Math.min(hi,b.x+r);
      const y=kind==='line'?a.y:b.y;
      Object.assign(h,{shape:'rect', x:(x0+x1)/2, y, rx:(x1-x0)/2, ry:6, x0,x1,y0:y-6,y1:y+6,
        standFx:form==='accelerate'?'accelerate':'lanes'});
    } else if (kind==='pull'||kind==='ring') {
      const gravity=form==='lift';
      Object.assign(h,{x:a.x,y:a.y,rx:r,ry:kind==='pull'?22:16,
        push:kind==='pull'?-26:15, standFx:kind==='pull'?'pull':gravity?'lift':'rings'});
      if(gravity && kind==='ring')h.launch={z:17,t:.34};
    } else if (kind==='mine') {
      Object.assign(h,{standFx:'pool',dur:1.15,root:.32});
    } else if (kind==='trap') {
      if(form==='walls')h.root=.46;
      if(form==='accelerate')h.standFx='rain';
    } else if (kind==='aim') {
      h.standFx=({accelerate:'rain',walls:'rings',cross:'rings',lift:'rain'})[form] || form;
      if(a.cid==='p6_johngalli')h.standFx='cross';
    }
    return h;
  }

  function enemyMove(boss,move,index) {
    const id='P6_'+boss.id.replace(/-/g,'_').toUpperCase()+'_'+index;
    const wind=Math.max(.18,move.windup||.65), r=(move.range||72)/2;
    const m={slot:'enemy',body:'attack',kind:move.kind,radius:r,melee:false,
      warn:{tier:wind>.55?'W2':'W1',dur:wind},active:[wind,wind+.1],dur:wind+.45,
      dmg:move.damage||8,cd:move.cooldown||1.4,push:8,sfx:'whoosh',sfxHit:'punch'};
    if (move.kind==='rush') {
      m.range=[0,r+7];
      m.warn.tier='W4';
      m.warn.path=(a,c)=>{
        const [lo,hi]=c.spec.arena;
        return [[a.x,a.y],[clamp(a.x+a.facing*r,lo,hi),c.player.y]];
      };
      m.dash={dist:r,time:.39,w:8,line:true};
      m.guard='pierce';
    } else if (move.kind==='swarm') {
      m.fireAt=[wind];
      m.shot={n:3,spread:10,speed:124,range:Math.max(132,2*r),hitR:[5,6,15],
        dmg:m.dmg,colour:boss.color,reflect:true,draw:drop};
      m.warn.tier='W4';
      m.warn.path=(a,c)=>[[a.x,a.y],[c.player.x,c.player.y]];
      m.shotFrom=a=>({x:a.x,y:a.y,z:14});
      m.shotMod=a=>{
        const [[x,y],[u,v]]=a._telePath;
        return {ang:Math.atan2(v-y,u-x),colour:tint(a)};
      };
    } else {
      if (['line','pull','ring'].includes(move.kind))m.range=[0,r];
      if (move.kind==='line')m.cond=(a,b,c)=>Math.abs(a.y-c.player.y)<=6;
      m.hazardAt=0;
      m.hazard=danger;
    }
    G.MOVES[id]=m;
    return id;
  }

  function bossKit(boss) {
    let next=0;
    const register=move=>enemyMove(boss,move,next++);
    const moves=boss.moves.map(register);
    // 阶段由 fight.js 顺序触发。按血量再找第一个阈值会永远停在第二阶段。
    const phases=(boss.phases||[]).map(p=>({at:p.below,name:p.name,set:{moves:p.moves.map(register)}}));
    return {hp:boss.hp,speed:48,moves,phases,
      brain(a,dt,c) {
        if (!dt || a.rootT>0 || !valid(c?.player)) return true;
        const b=c.player;
        a.facing=b.x>=a.x?1:-1;
        if (a.cool<=0 && G.combat.tokens()<2) {
          const id=G.AI.pickMove(a,c);
          if(id){G.AI.tele(a,id,{target:b});a.cool=.7;return true;}
        }
        if(Math.abs(a.x-b.x)>24 || Math.abs(a.y-b.y)>4)
          G.combat.walkTo(a,b.x-a.facing*24,b.y,dt,a.speed);
        return true;
      }
    };
  }

  function field(a,c,form,rx,ry,warn,dur,dmg,extra={}) {
    const b=c.boss, aimed=valid(b) && Math.abs(b.x-a.x)<=reach && Math.abs(b.y-a.y)<=depth;
    const x=aimed?b.x:clamp(a.x+a.facing*35,...c.spec.arena);
    return {x,y:aimed?b.y:a.y,shape:'ellipse',rx,ry,warn,dur,dmg,push:3,slot:'technique',
      standFx:form,customWarn:true,accent:G.P6_ROSTER[a.cid][4],energy:4,tag:'p6_hero',...extra};
  }
  const charge=(a,c)=>field(a,c,'charge',24,13,.47,.2,tune.damage.anasuiCharge,
    {launch:{z:15,t:.34},sfx:'punch_heavy',fxHit:'heavy'});
  function techniqueMove(id,accent) {
    const m={body:'skill',slot:'technique',stand:'pose',standDx:16,accent,energy:5,
      _ck:true,reach:[0,reach],depth,dmg:tune.damage.skill,push:5,active:[.14,.26],dur:.45,
      sfx:'whoosh',sfxHit:'punch_heavy',fxHit:'heavy'};
    switch (id) {
      case 'jolyne':
        Object.assign(m,{stand:'thread',root:.75,rootBoss:.56,rootImmune:.8,
          onStart(a,c){if(c.boss?.cid==='p6_pucci-cmoon')a.mem.mobius=c.t+.85;}});
        break;
      case 'ermes':
        m.reach=[0,42];
        m.onHit=(a,b,c,r)=>{if(!r.guard && valid(b))c.data.sticker={owner:a,target:b,until:c.t+4};};
        break;
      case 'ff':
        Object.assign(m,{melee:false,stand:'punch',fireAt:[.12],shotFrom:a=>({x:a.x+a.facing*9,y:a.y,z:15}),
          shot:{colour:accent,n:3,spread:7,draw:drop,range:148,speed:192,dmg:8,push:3,energy:2,hitR:[5,7,15]}});
        break;
      case 'weather':
        Object.assign(m,{melee:false,hazard:(a,c)=>field(a,c,'squall',49,20,.06,1.45,tune.damage.skill,
          {x:a.x+a.facing*16,y:a.y,push:18})});
        break;
      case 'anasui':
        Object.assign(m,{melee:false,hazard:charge});
        break;
      case 'jotaro':
        Object.assign(m,{stand:'finger',reach:[0,90],depth:10,active:[.09,.22],push:21,dmg:21});
        break;
      case 'emporio':
        Object.assign(m,{melee:false,hazard:(a,c)=>field(a,c,'oxygen',tune.reach.airSkill/4,19,.14,1.32,
          tune.damage.airSkill/4,{once:false,tick:.35,push:0,energy:1})});
        break;
    }
    return m;
  }

  function technique(c) {
    const a=c.player, id=G.KITS[a.cid]?.technique;
    if (!id || a.mem.skillUntil>c.t) return true;
    const mark=c.data.sticker, m=G.MOVES[id];
    let move=id;
    if (a.cid==='ermes' && mark?.owner===a && mark.until>c.t && valid(mark.target)) {
      // 第二次按键只结算被标记的对象，离场、换波或倒地后不能打到别的敌人。
      move={...m,melee:false,hazard() {
        if(c.data.sticker!==mark || !valid(mark.target))return;
        delete c.data.sticker;
        G.combat.hit(a,mark.target,{...m,dmg:tune.damage.ermesSnap,push:20});
        G.combat.fxAt('shockwave',{x:mark.target.x,y:mark.target.y-16,r_max:28,colour:m.accent},a,.28);
      }};
    } else if (a.cid==='ff' && c.boss?.cid==='p6_kenzo') {
      move={...m,hazard:charge};
    }
    a.mem.skillUntil=c.t+({weather:1.7,emporio:1.65,anasui:1.1}[a.cid]||tune.cooldown.skill);
    if(c.boss?.cid==='p6_rikiel')c.data.cold=0;
    G.combat.startMove(a,move);
    return true;
  }

  function skillTick(c,dt) {
    const data=c.data, a=c.player, w=G.world;
    if(data.sticker && (data.sticker.until<=c.t || !valid(data.sticker.target)))delete data.sticker;
    for(const actor of G.party.members) {
      if(actor.mem.discSealUntil && !G.enemyUltimate.sealed(actor)){
        delete actor.mem.discSealUntil;
        if(actor.visible && valid(actor))actor.stand?.summon({instant:true,sfx:false});
      }
    }
    for(const h of w.hazards) {
      if(h.standFx!=='squall'||h.dead||h.phase!=='active')continue;
      for(const s of w.shots) {
        if(s.dead || s.side!=='enemy' || Math.hypot((s.x-h.x)/h.rx,(s.y-h.y)/h.ry)>1)continue;
        s.dead=true;
        G.combat.fxAt('glint',{x:s.x,y:s.y-s.z,size:5},h.owner,.16);
      }
    }
    if (data.catch && !G.time.active) {
      const ball=data.catch;
      ball.time+=dt;
      if (ball.time>=.85 && Math.abs(a.x-ball.x)<=17 && G.input.hit('ok')) {
        ball.count++;
        G.combat.fxAt('glint',{x:a.x,y:a.y-17,size:8},a,.25);
        if(ball.count>=ball.goal){c.end();return;}
        ball.x=clamp(a.x+(ball.count%2?-55:55),42,438);ball.time=0;
      } else if (ball.time>2.6) {
        ball.time=0;
        if(valid(c.boss))G.combat.hit(c.boss,a,{dmg:tune.damage.ballMiss,push:5,slot:'enemy'});
      }
    }
  }

  function drawPixel(P,cx,cy,c) {
    const px=G.px, a=c.player, data=c.data, t=c.t;
    const x=a.x-cx, y=a.y-cy-(a.z||0), color=G.P6_ROSTER[a.cid]?.[4]||'#ffffff';
    if (a.atk?.slot==='technique' && (a.cid==='jolyne'||a.cid==='jotaro')) {
      const finger=a.cid==='jotaro';
      const f=clamp(Math.min(a.atkT/a.atk.active[0],(a.atk.dur-a.atkT)/.18),0,1);
      const end=(a.facing||1)*a.atk.reach[1]*f*(a.scale||1);
      for (let j=-1;j<=1;j++) {
        const row=y-15+j*(finger?2:4);
        for(let i=0;i<12;i++){
          const v=k=>row+(finger?0:3*Math.sin(k*.84+j+t*19)*(1-k/12));
          px.line(P,x+end*i/12,v(i),x+end*(i+1)/12,v(i+1),j?color:'#f7ffff',.9,finger?2:1);
        }
      }
      px.rect(P,x+end-1,y-17,3,4,'#ffffff');
    }
    for(const b of c.enemies()) {
      if(b.rootBy?.cid!=='jolyne'||!(b.rootT>0)||!valid(b))continue;
      for(let i=0;i<4;i++) {
        const xx=b.x-cx, yy=b.y-cy-b.z-i*5-4;
        px.ellipse(P,xx-10,yy-3,xx+10,yy+3,null,i%2?'#a5faff':'#55bbdf',1,.95);
      }
    }
    if(a.mem.mobius>t) {
      for(let i=0;i<28;i++) {
        const u=i*Math.PI/14+t*5;
        px.rect(P,x+Math.cos(u)*17,y-15+Math.sin(2*u)*8,2,2,i%4?color:'#fffde3');
      }
    }
    if(data.sticker) {
      const b=data.sticker.target, u=b.x-cx, v=b.y-cy-b.z-34;
      px.poly(P,[[u-6,v-3],[u+3,v-5],[u+6,v+3],[u-3,v+5]],'#fff7dd');
      px.line(P,u-3,v-1,u+2,v+2,'#dc2769',1,2);
      px.line(P,u-1,v+2,u+2,v-2,'#dc2769',1,2);
    }
    if(data.catch){
      const ball=data.catch, u=ball.x-cx, v=134-cy;
      const high=Math.max(0,1-ball.time/.85);
      px.ellipse(P,u-17,v-8,u+17,v+8,'#195d5e','#b8fff0',1,.8);
      px.disc(P,u,v-13-high*56,4,'#252129');
      px.disc(P,u,v-13-high*56,3,'#fff4dd');
      px.line(P,u-1,v-15-high*56,u+1,v-11-high*56,'#d55057');
    }
  }

  function drawHud(g,c) {
    const a=c.player, data=c.data, b=c.boss;
    if (!valid(a) || !G.P6_ROSTER[a.cid])return;
    const [, , name, , color]=G.P6_ROSTER[a.cid];
    const seal=G.enemyUltimate.sealed(a), cooldown=seal?a.mem.discSealUntil:a.mem.skillUntil;
    const label=seal?'DISC '+(cooldown-c.t).toFixed(1):'I '+(data.sticker?.owner===a?'合拢':name)+
      (cooldown>c.t?' '+(cooldown-c.t).toFixed(1):'');
    const text=data.catch?'E 接球 '+data.catch.count+' / '+data.catch.goal:label;
    const stamp=G.f12.bake(text,seal?'#f4b9cc':color,{outline:'#161425'});
    // 触屏右上角预留暂停和全屏按钮，窄屏把技能倒计时放在血条下方。
    const right=G.touch?.on ? Math.floor(G.touch.safe.sys)-9 : 629;
    const fits=right-stamp.width>=434;
    const x=(fits?right:629)-stamp.width,y=(c.spec.practice?46:12)+(fits?0:31);
    g.fillStyle='rgba(12,16,34,.83)';g.fillRect(x-5,y-3,stamp.width+10,stamp.height+6);
    g.drawImage(stamp,x,y);
    if (b?.cid==='p6_rikiel' && data.cold>0) {
      const glass=g.createRadialGradient(320,214,80,320,214,334);
      glass.addColorStop(0,'rgba(80,146,195,0)');
      glass.addColorStop(1,'rgba(55,113,174,'+data.cold*.18+')');
      g.fillStyle=glass;g.fillRect(0,43,640,317);
    }
  }

  function wave(c,chapter,b,wi) {
    const w=G.world;
    // 换波和重试要恢复首战的队形、场景和独立的技能计时。
    w.hazards.length=0;w.shots.length=0;
    delete c.data.sticker;delete c.data.enemyUltimateNotice;delete c.data.enemyUltimateFx;
    c.swap=c.spec.swap;
    const last=chapter.id===15 && wi>0;
    if(chapter.id===15){
      const stage=w.stage, spec=G.D.bg[last?'p6_bg_15b':'p6_bg_15'];
      stage.bgSpec=spec;stage.bg=new G.Background(spec);
    }
    const lead=b.lead || chapter.lead;
    if(lead && lead!==c.player.cid){
      const prev=c.player;
      c.setLead(lead);
      prev.team='ally';
    }
    for (const a of G.party.members) {
      delete a.mem.skillUntil;delete a.mem.discSealUntil;delete a.mem.mobius;
      if (last && a!==c.player){a.team='npc';a.visible=false;a.follow=null;a.stand?.hide();}
    }
    if (wi) {
      const a=c.player;
      if(last){c.swap=false;G.combat.resetActor(a);a.energy=c.spec.energy.start;}
      a.x=140;a.y=134;a.facing=1;a.stand?.summon({instant:true,sfx:false});
    }
    if (chapter.objective?.kind==='catch') {
      c.data.catch={goal:chapter.objective.goal,count:0,time:0,x:185};
    }
    if(chapter.id===11) c.on('hit',({att,t,guard})=>{
      if(t===c.player && att?.cid==='p6_rikiel' && !guard)c.data.cold=Math.min(4,(c.data.cold||0)+1);
    });
  }

  G.P6Combat={get roster(){return G.P6_ROSTER;},techniqueMove,technique,skillTick,drawPixel,drawHud,bossKit,wave};
})();
