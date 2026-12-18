// 招式通过既有预警、弹体和伤害合同结算；机关像素集中绘制，后续只换这一处贴图。
'use strict';
(function () {
  const G=window.G, P=G.P5, B=P.boss={};
  B.liveWarnings=()=>G.world.hazards.filter(h=>!h.dead&&h.phase==='warn').length+
    G.world.stage.actors.filter(a=>a.team==='enemy'&&a.tele).length;
  B.rect=(c,o={})=>{
    if(B.liveWarnings()>=2)return null;
    return c.hazard(Object.assign({owner:c.boss,side:'enemy',shape:'rect',warn:.85,dur:.16,
      dmg:12,guard:'normal',once:true,push:0},o));
  };
  const box=(c,x,y,w=24,h=6,extra={})=>B.rect(c,{x0:x-w,x1:x+w,y0:y-h,y1:y+h,...extra});
  B.cast=(c,name,o={})=>{
    const e=c.boss,p=c.player,d=c.data;
    if(!e||B.liveWarnings()>=2)return false;
    const warn=o.warn||(d.visionUntil>c.t?2.05:.85),dmg=o.dmg||({jab:8,dash:18,sweep:18,zones:16,rain:16,grab:14}[name]||12);
    d.move=name; d.attacks=(d.attacks||0)+1; G.S.mark('p5_move_'+name);
    const local={warn,dmg,...(d.mechanism==='formaggio'&&['jab','dash'].includes(name)?{tag:'p5_razor'}:{}),...o};
    // 冲突的水下起点和扑击方向取出招这一拍，实际危险区仍由 box 产生。
    if(d.mechanism==='squalo')local.p5Clash={move:name,x:d.targetX??e.x,y:d.targetY??e.y,tx:p.x,facing:e.facing};
    if(d.mechanism==='babyface')local.p5BabyFace=name;
    if(name==='jab')box(c,e.x+e.facing*20,e.y,28,9,local);
    if(name==='dash') {
      box(c,(p.x+e.x)/2,p.y,Math.abs(p.x-e.x)/2+18,5,local);
      d.dash={at:c.t+warn,x:p.x,y:p.y};
    }
    if(name==='sweep')box(c,p.x,159,18,19,local);
    if(name==='zones'||name==='rain') {
      d.queue=Array.from({length:3},(_,i)=>({at:c.t+i*.45,x:name==='rain'?p.x+(i-1)*36:p.x+i*22,y:p.y,dmg,warn,
        ...(local.p5BabyFace?{p5BabyFace:local.p5BabyFace}:{})}));
      d.queue[0].at=c.t;
    }
    if(name==='shot') {
      box(c,e.x,e.y,6,6,{warn,dmg:0});
      d.shot={at:c.t+warn,fan:o.fan||(e.phaseI?3:1),dmg,speed:o.speed||130,colour:o.colour||B.kits?.[e.cid]?.color||'#f4af8b'};
    }
    if(name==='grab')box(c,p.x,p.y,19,7,{...local,onHit:(_h,t,r)=>{
      if(t===p&&r.dmg&&!d.grab){d.grab=true;
        G.S.qte({type:'mash',label:'连按 J 挣脱',need:8,time:3,decay:0}).then(ok=>{
          if(G.world.fight!==c)return;d.grab=false;
          if(!ok)G.combat.hit(e,p,{dmg:14,guard:'normal'});
        }).catch(G.cancelIgnore);
      }
    }});
    if(name==='blink') {
      d.blink={at:c.t+warn,x:G.clamp(p.x-p.facing*32,c.spec.arena[0]+12,c.spec.arena[1]-12),y:p.y};
      box(c,d.blink.x,p.y,28,8,local);
    }
    return true;
  };
  B.make=(config,id)=>{
    const cid=config.enemy==='squalo'?'clash':config.enemy,sig=B.kits?.[cid];
    const defaults=B.table[id],hp=defaults?defaults[0]:config.hp,points=config.phases||defaults[1],moves=config.moves||defaults[2];
    config.hp=hp;
    return {id:id+'_boss',cid,name:config.name,hp,x:260,y:160,boss:true,
      armor:true,phases:points.map(at=>({at,checkpoint:true})),
      moves:sig?.moves||[],iSkill:sig?.iSkill||null,brawl:sig?.brawl||null,
      dmgMul(e){
        const c=G.world.fight,d=c?.data;
        if(!d)return 1;
        if(config.enemy==='blacksabbath')return e.x>=d.sunX&&e.x<=d.sunX+d.sunW?1:.15;
        return 1;
      },
      kit:{hp,speed:48,standId:config.enemy===config.stand||config.enemy==='squalo'?null:config.stand,
        moves:sig?.moves||[],iSkill:sig?.iSkill||null,iSkillMove:sig?.iSkillMove||null,brawl:sig?.brawl||null,koStyle:'fade',
        brain(e,dt,c){
          if(!dt||!c||e.atk||e.tele||e.rootT>0||e.untargetable||c.data.hidden||c.data.erasing||c.data.grab)return true;
          e.facing=c.player.x>=e.x?1:-1;
          // 小脚缩小时停靠距离随双方比例下降，远程射程独立于人物缩放。
          const ranged = ['mista','narancia'].includes(c.spec.trial ? c.player.cid : config.lead);
          G.AI.approach(e,c.player,(config.enemy==='sale'?95:ranged?75:18)*Math.min(e.scale||1,c.player.scale||1),dt);
          const sigId=e.kit?.iSkillMove||sig?.iSkillMove;
          const dist=Math.hypot(c.player.x-e.x,c.player.y-e.y);
          if(sigId&&!(e.moveCd?.[sigId]>0)&&c.t>=(c.data.nextISkill??3.2)&&dist>=44&&dist<=280&&B.liveWarnings()<2&&G.combat.tokens()<2){
            if(G.AI.tele(e,sigId)){
              c.data.nextISkill=c.t+(G.MOVES[sigId]?.cd||3.8);
              c.data.next=Math.max(c.data.next||0,c.t+1.1);
              return true;
            }
          }
          if(c.t>=(c.data.next||0)){
            if(B.cast(c,moves[(c.data.cycle||0)%moves.length])){
              const iv=B.tunedIntervals[c.id]||B.intervals;
              c.data.cycle=(c.data.cycle||0)+1;c.data.next=c.t+iv[Math.min(e.phaseI||0,iv.length-1)];
            }
          }
          return true;
        }
      }};
  };
  B.init=(c,config)=>{
    const d=c.data,e=c.boss,p=c.player;
    p.dmgOut=P.output[config.heroStand==='requiem'?'requiem':p.cid]||1;
    Object.assign(d,{next:c.t+1,nextISkill:c.t+3.2,cycle:0,attacks:0,sunX:300,sunW:170,tree:0,mechanism:config.enemy,
      nextMechanism:c.t+5,baseScale:p.scale||1,baseSpeed:p.speed,mirrors:[94,241,384],stones:[],queue:[]});
    c.on('hurt',({move})=>{
      if(config.enemy==='formaggio' && move.tag==='p5_razor'){
        const k=Math.max(.65,(d.shrink||1)-.12);d.shrink=k;c.player.scale=d.baseScale*k;c.player.speed=d.baseSpeed*k;
      }
    });
    c.on('hit',({att,t,slot})=>{
      if(att===c.player&&t===e&&slot==='shot')d.shotHits=(d.shotHits||0)+1;
    });
    e.untargetable=false;e.alpha=1;
  };
  B.tick=(c,dt)=>{
    const d=c.data,e=c.boss,p=c.player,I=G.input;
    if(!e)return;
    if(d.visionUntil>c.t)e.speed=18;else e.speed=48;
    for(const key of ['dash','blink','shot'])if(d[key]&&c.t>=d[key].at){
      const q=d[key];d[key]=null;
      if(key==='shot')c.shoot(e,{kind:'bullet',speed:q.speed,dmg:q.dmg,n:q.fan,spread:12,reflect:true,
        life:4,colour:q.colour||'#f4af8b',ang:Math.atan2(p.y-e.y,p.x-e.x)},{x:e.x,y:e.y,z:20});
      else {e.x=q.x;e.y=q.y;}
    }
    if(d.queue?.length&&c.t>=d.queue[0].at&&B.liveWarnings()<2){const q=d.queue.shift();B.rect(c,{shape:'ellipse',x:q.x,y:q.y,rx:16,ry:6,x0:q.x-16,x1:q.x+16,y0:q.y-6,y1:q.y+6,dmg:q.dmg,warn:q.warn,
      ...(q.p5BabyFace?{p5BabyFace:q.p5BabyFace}:{})});}
    if(d.bombs?.length&&c.t>=d.bombs[0].at&&B.liveWarnings()<2){
      const q=d.bombs.shift();c.hazard({owner:p,side:'player',shape:'ellipse',x:q.x,y:q.y,rx:28,ry:12,warn:.35,dur:.18,dmg:24,once:true,guard:'none'});
    }
    if(d.poison){const q=d.poison;
      if(c.t>=q.until)d.poison=null;
      else if(c.t>=q.next){q.next+=.5;
        if(!e.untargetable&&Math.hypot(e.x-q.x,e.y-q.y)<65)G.combat.hit(p,e,{dmg:7,slot:'special',guard:'none'});
        if(d.mechanism==='illuso'&&Math.hypot(p.x-q.x,p.y-q.y)<42)G.combat.hit(e,p,{dmg:2,guard:'none'});
      }
    }
    if(d.mechanism==='blacksabbath') {
      if(e.phaseI&&I.okHit()&&Math.abs(p.x-261)<26){I.consumeOk();d.tree++;
        if(d.tree>=3){d.sunX=205;d.sunW=265;}G.S.mark('p5_tree_'+Math.min(d.tree,3));}
      if(e.phaseI&&c.t>=d.nextMechanism&&B.liveWarnings()<2){
        d.shadow={x:G.clamp(p.x-p.facing*30,20,c.spec.arena[1]-20),y:p.y,until:c.t+1};
        d.shadow.hazard=box(c,d.shadow.x,d.shadow.y,25,8,{dmg:18});
        d.nextMechanism=c.t+9;G.S.mark('p5_shadow_double');
      }
    }
    if(['zucchero','formaggio','illuso'].includes(d.mechanism)) {
      if(!d.hidden&&c.t>=d.nextMechanism){
        d.hidden=true;d.until=c.t+7;d.targetX=d.mechanism==='illuso'?d.mirrors[(d.hideN||0)%3]:G.clamp(p.x+55,40,c.spec.arena[1]-30);
        d.targetY=160;d.hideN=(d.hideN||0)+1;e.untargetable=true;e.alpha=.12;
        G.S.mark('p5_mechanism_'+d.mechanism);
      }
      if(d.hidden){
        if(d.mechanism==='formaggio')d.targetX+=Math.sin(c.t*2)*dt*12;
        const ranged=d.mechanism==='formaggio';
        const hit=I.hit('attack')&&Math.abs(p.y-d.targetY)<10&&
          (ranged?Math.abs(p.x-d.targetX)<150:Math.abs(p.x-d.targetX)<30*(p.scale||1));
        if(hit||c.t>d.until){
          d.hidden=false;e.untargetable=false;e.alpha=1;e.x=d.targetX;e.y=d.targetY;d.nextMechanism=c.t+8;
          e.rootT=hit?1.5:0;
          if(hit){d.reveals=(d.reveals||0)+1;G.S.mark('p5_reveal_'+d.mechanism);}
          else B.cast(c,'blink');
        }
        if(d.mechanism==='illuso'&&c.t>=(d.mirrorNext||0)){B.cast(c,'shot');d.mirrorNext=c.t+2.4;}
      }
    }
    if(d.mechanism==='sale'){
      if(c.t>=d.nextMechanism){
        d.stones.push({x:(p.x+e.x)/2,y:p.y,at:c.t+3});d.nextMechanism=c.t+4;G.S.mark('p5_frozen_shot');
      }
      for(const s of d.stones){
        // 对实际弹体做相交检测；不能仅凭按键把固定物算成命中。
        const shot=G.world.shots.find(q=>!q.dead&&q.side==='player'&&Math.abs(q.x-s.x)<12&&Math.abs(q.y-s.y)<9);
        if(shot){shot.dead=true;s.done=true;G.combat.hit(p,e,{dmg:30,slot:'shot',guard:'none'});
          d.fixedReflections=(d.fixedReflections||0)+1;G.S.mark('p5_fixed_reflect');}
        else if(c.t>=s.at){s.done=true;c.shoot(e,{kind:'bullet',speed:180,dmg:12,reflect:true,ang:Math.atan2(p.y-s.y,p.x-s.x)},
          {x:s.x,y:s.y,z:20});}
      }
      d.stones=d.stones.filter(s=>!s.done);
    }
  };
  B.phase=(c)=>{
    const p=c.player,d=c.data;p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*.15));
    p.scale=d.baseScale;p.speed=d.baseSpeed;d.shrink=1;d.next=c.t+1;
    G.S.mark('p5_phase_'+c.id+'_'+c.boss.phaseI);
  };
  B.hint=c=>({bossHp:c.boss?.hp,bossX:c.boss?.x,bossY:c.boss?.y,phase:c.boss?.phaseI,
    poison:c.data.poison&&{x:c.data.poison.x,y:c.data.poison.y,left:c.data.poison.until-c.t},
    countering:c.boss?.tele?.move==='BOSS_BURST'||c.boss?.atkId==='BOSS_BURST'&&!!c.boss?.atk,
    attacks:c.data.attacks||0,mechanism:c.data.mechanism,hidden:!!c.data.hidden,
    targetX:c.data.targetX,targetY:c.data.targetY,sunX:c.data.sunX,sunW:c.data.sunW,tree:c.data.tree,
    reflections:c.data.fixedReflections||0,reveals:c.data.reveals||0,move:c.data.move,
    hazards:G.world.hazards.filter(h=>!h.dead).map(h=>({x0:h.x0,x1:h.x1,y0:h.y0,y1:h.y1,
      phase:h.phase,left:h.warn-h.t}))});
  B.drawRear=(g,camX,camY,c)=>{
    const d=c.data;g.save();g.translate(-camX,-camY);
    if(d.mechanism==='blacksabbath'){
      const x=d.sunX+d.sunW/2,r=d.sunW/2;
      const glow=g.createRadialGradient(x,161,4,x,161,r);
      glow.addColorStop(0,'#ffe7a75c');glow.addColorStop(1,'#ffe7a700');
      g.save();g.translate(x,161);g.scale(1,.19);g.translate(-x,-161);
      g.fillStyle=glow;g.beginPath();g.arc(x,161,r,0,Math.PI*2);g.fill();g.restore();
    }
    if(d.mechanism==='illuso'&&d.hidden){
      const x=d.targetX;g.save();g.beginPath();g.rect(x-21,27,42,95);g.clip();
      g.fillStyle='#fff0b133';g.fillRect(x-21,27,42,95);
      g.strokeStyle='#fff4ceaa';g.lineWidth=2;
      for(let i=0;i<3;i++){g.beginPath();g.moveTo(x-25,70+i*28);g.lineTo(x+25,28+i*28);g.stroke();}g.restore();
    }
    g.restore();
  };
  B.draw=(at,_t,_g,c)=>{
    const d=c.data;
    const tile=(x,y,w,h,col)=>at(x,y,g=>{g.fillStyle=col;g.fillRect(-w/2,-h/2,w,h);});
    if(d.mechanism==='blacksabbath'&&c.boss.phaseI)at(261,117,g=>{
      G.ui.box(g,-42,-16,42,4);
      G.f12.draw(g,'E 催老树 '+Math.min(d.tree,3)+'/3',0,-13,'#ffe599',{align:'center'});
    });
    if(d.shadow&&d.shadow.until>c.t)P.nonhumanAttacks.drawSabbath(at,c);

    if(d.hidden){
      if(d.mechanism!=='illuso')at(d.targetX,d.targetY,g=>{g.strokeStyle='#e9d69c';g.beginPath();g.ellipse(0,0,14,3,0,0,Math.PI*2);g.stroke();if(d.mechanism==='formaggio'){P.pixelProp(g,'rat',0,0,.8);g.fillStyle='#baff9d';g.fillRect(-1,-9,2,2);}});
    }
    for(const s of d.stones||[])at(s.x,s.y,g=>{P.pixelProp(g,'stone',0,-14,.7);
      G.f12.draw(g,String(Math.ceil(s.at-c.t)),4,-25,'#ffffff');});
    if(d.poison)at(d.poison.x,d.poison.y,g=>{for(let i=0;i<9;i++){g.fillStyle='#b86de833';g.beginPath();g.ellipse((i%3-1)*22,Math.sin(_t*3+i)*3,14,6,0,0,Math.PI*2);g.fill();}});
  };
})();
