// 后三章专属机制复用战斗上下文；危险区和机关各有独立的可见提示。
'use strict';
(function(){
  const G=window.G,P=G.P5,B=P.boss,oldInit=B.init,oldTick=B.tick,oldDraw=B.draw,oldRear=B.drawRear,oldHint=B.hint;
  const isTower=c=>c.id==='b_p5_ch7_4';
  const hook=(c,x,delay=0)=>{
    const d=c.data;
    d.hooks.push({x,at:c.t+delay,until:c.t+delay+1.3});
    if(delay){d.hookQueue.push({x,at:c.t+delay});return;}
    B.rect(c,{x0:x-8,x1:x+8,y0:139,y1:181,warn:.95,dur:.18,dmg:8,onHit:(_h,t,r)=>{
      if(t!==c.player||!r.dmg||d.grab)return;d.grab=true;G.S.mark('p5_hook_caught');
      G.S.qte({type:'mash',label:'连按 J 挣断钓线',need:9,time:2.8,decay:0}).then(ok=>{
        if(G.world.fight!==c)return;d.grab=false;
        if(ok)G.S.mark('p5_hook_escape');else{c.player.x=c.boss.x-c.boss.facing*18;G.combat.hit(c.boss,c.player,{dmg:22,guard:'none'});}
      }).catch(G.cancelIgnore);
    }});
  };
  B.init=(c,cfg)=>{
    oldInit(c,cfg);const d=c.data,e=c.boss;
    Object.assign(d,{age:0,ice:[140,330,520].map(x=>({x,y:163,ready:0})),hooks:[],hookQueue:[],cubes:[],puddles:[180,300,420],reverseNext:7});
    if(cfg.enemy==='squalo'){e.x=180;e.y=166;d.targetX=180;d.targetY=166;}
    if(cfg.enemy==='ghiaccio')e.dmgMul=(who,att)=>c.t<d.ventUntil?1.5:(!att||(att.x-who.x)*who.facing>=0?.2:1);
    if(cfg.enemy==='babyface'){
      c.on('hit',({att,t})=>{if(att===c.player&&t===e&&d.hidden)G.S.mark('p5_cube_reveal');});
    }
    if(isTower(c))d.eraseNext=5;
  };
  B.tick=(c,dt)=>{
    oldTick(c,dt);const d=c.data,e=c.boss,p=c.player,I=G.input;
    if(d.mechanism==='prosciutto'){
      d.age=Math.min(100,d.age+dt*(e.phaseI?3:2));p.speed=d.baseSpeed*(d.age>=100?.5:1);
      for(const ice of d.ice)if(c.t>=ice.ready&&Math.abs(p.x-ice.x)<25&&I.okHit()){
        I.consumeOk();ice.ready=c.t+14;d.age=Math.max(0,d.age-65);G.S.mark('p5_ice_pickup');break;
      }
      if(d.age>=100&&c.t>=(d.ageHit||0)){d.ageHit=c.t+1;G.combat.hit(e,p,{dmg:3,guard:'none'});}
    }
    if(d.mechanism==='pesci'){
      if(c.t>=d.nextMechanism&&B.liveWarnings()<2){
        hook(c,p.x);if(e.phaseI)hook(c,G.clamp(p.x+48,c.spec.arena[0]+12,c.spec.arena[1]-12),1.25);
        d.nextMechanism=c.t+7;G.S.mark(e.phaseI?'p5_hook_bent':'p5_hook_line');
      }
      if(d.hookQueue.length&&c.t>=d.hookQueue[0].at&&B.liveWarnings()<2)hook(c,d.hookQueue.shift().x);
      d.hooks=d.hooks.filter(q=>q.until>c.t);
    }
    if(d.mechanism==='babyface'){
      if(!d.hidden&&c.t>=d.nextMechanism){
        const x=G.clamp(p.x+34,45,c.spec.arena[1]-45);
        if(e.phaseI){d.hidden=true;d.until=c.t+8;d.objects=[x-42,x,x+42];d.real=(d.hideN||0)%3;d.hideN=(d.hideN||0)+1;
          d.targetX=d.objects[d.real];d.targetY=160;e.untargetable=true;e.alpha=0;G.S.mark('p5_cube_disguise');}
        else{
          d.cubes.push({x,y:p.y,until:c.t+5.8});B.rect(c,{x0:x-16,x1:x+16,y0:p.y-8,y1:p.y+8,warn:.8,dur:5,dmg:8,tick:1,once:false});
          d.nextMechanism=c.t+7;G.S.mark('p5_cube_floor');
        }
      }
      if(d.hidden){
        d.targetX=d.objects[d.real]+Math.sin(c.t*4)*8;
        if(I.hit('attack')){
          const nearest=d.objects.map((x,i)=>({i,dist:Math.abs(p.x-(i===d.real?d.targetX:x))})).sort((a,b)=>a.dist-b.dist)[0];
          const near=nearest.dist<26&&Math.abs(p.y-160)<11?nearest.i:-1;
          if(near>=0&&near!==d.real&&c.t>=(d.wrongNext||0)){d.wrongNext=c.t+.8;G.combat.hit(e,p,{dmg:8,guard:'none'});G.S.mark('p5_cube_wrong');}
          if(near===d.real){d.hidden=false;e.untargetable=false;e.alpha=1;e.x=d.targetX;e.y=160;e.rootT=2;d.nextMechanism=c.t+9;G.S.mark('p5_cube_reveal');}
        }
        if(c.t>=d.until){d.hidden=false;e.untargetable=false;e.alpha=1;d.nextMechanism=c.t+5;B.cast(c,'blink');}
      }
      d.cubes=d.cubes.filter(q=>q.until>c.t);
    }
    if(d.mechanism==='ghiaccio'){
      const axis=(I.isDown('right')?1:0)-(I.isDown('left')?1:0);
      d.slide=(d.slide||0)*Math.pow(.08,dt)+axis*dt*65;
      G.world.move(p,(d.slide||0)*dt,0);
      if(c.t>=d.nextMechanism&&!(c.t<d.ventUntil)&&!d.skate){
        const edge=p.x<(c.spec.arena[0]+c.spec.arena[1])/2?c.spec.arena[0]+10:c.spec.arena[1]-10;
        d.skate={at:c.t+1.05,x:Math.abs(p.x-edge)<58?edge:p.x,y:p.y};d.dash=null;
        B.rect(c,{x0:Math.min(e.x,d.skate.x)-12,x1:Math.max(e.x,d.skate.x)+12,y0:p.y-6,y1:p.y+6,warn:1.05,dur:.16,dmg:18});
        G.S.mark('p5_ice_charge');
      }
      if(d.skate&&c.t>=d.skate.at){
        e.x=d.skate.x;e.y=d.skate.y;
        const wall=Math.min(e.x-c.spec.arena[0],c.spec.arena[1]-e.x)<20;
        if(wall){d.dash=null;d.blink=null;d.shot=null;e.tele=null;e.atk=null;e.state='idle';d.ventUntil=c.t+3;e.rootT=3;e.facing=e.x<100?-1:1;d.vents=(d.vents||0)+1;G.S.mark('p5_ice_vent');}
        d.skate=null;d.nextMechanism=c.t+2.5;
      }
      if(e.phaseI>=2){
        for(const s of G.world.shots)if(!s.dead&&!s.p5Bounced&&(s.x<c.spec.arena[0]+10||s.x>c.spec.arena[1]-10)){
          s.p5Bounced=true;s.vx=-s.vx;s.vy=-s.vy;s.ang=Math.atan2(s.vy,s.vx);s.life=Math.max(s.life,.7);G.S.mark('p5_ice_ricochet');
        }
      }
    }
    if(d.mechanism==='squalo'){
      const period=10,phase=c.t%period,index=Math.floor(c.t/period)%3;
      d.targetX=d.puddles[index];d.targetY=166;
      const hidden=phase<1.5;
      if(d.hidden!==hidden||d.waterIndex!==index){
        d.waterIndex=index;d.hidden=hidden;e.untargetable=hidden;e.alpha=hidden?0:1;e.x=d.targetX;e.y=166;
        if(!hidden){B.cast(c,'jab');G.S.mark('p5_shark_surface');}
        else G.S.mark('p5_shark_submerge');
      }
      // 水中的攻击位置固定，不再被普通追踪AI拖离水洼。
      e.x=d.targetX;e.y=166;
    }
    if(d.mechanism==='tiziano'){
      if(c.t>=d.reverseNext){d.reverseAt=c.t+3;d.reverseEnd=d.reverseAt+4;d.reverseNext=c.t+13;G.S.mark('p5_reverse_warn');}
      if(d.reverseAt&&c.t>=d.reverseAt){p.controlReverseUntil=G.clk.world+Math.max(0,d.reverseEnd-c.t);d.reverseAt=null;G.S.mark('p5_reverse_active');}
    }
    if(isTower(c)){
      if(c.t>=d.eraseNext&&!d.erasing){
        d.erasing={at:c.t+1.2,px:G.clamp(p.x+65,c.spec.arena[0]+20,c.spec.arena[1]-20),ex:G.clamp(p.x+38,c.spec.arena[0]+20,c.spec.arena[1]-20),y:p.y};
        d.eraseNext=c.t+10;G.S.mark('p5_time_ghosts');
      }
      if(d.erasing&&c.t>=d.erasing.at){
        const q=d.erasing;p.x=q.px;p.y=q.y;e.x=q.ex;e.y=q.y;d.redUntil=c.t+.22;
        B.rect(c,{x0:q.px-22,x1:q.px+22,y0:q.y-7,y1:q.y+7,warn:.6,dur:.18,dmg:18});
        d.erasing=null;G.S.mark('p5_time_erased');
      }
    }
  };
  B.hint=c=>({...oldHint(c),age:c.data.age,ice:c.data.ice?.filter(q=>q.ready<=c.t),
    ventLeft:Math.max(0,(c.data.ventUntil||0)-c.t),skate:c.data.skate,
    reverseWarn:Math.max(0,(c.data.reverseAt||0)-c.t),reversed:c.player.controlReverseUntil>G.clk.world,
    waterIndex:c.data.waterIndex,vents:c.data.vents||0});
  const cube=(g,x,y,lit=false)=>{
    g.fillStyle=lit?'#c5e8a6':'#bcb4a0';g.beginPath();g.moveTo(x-9,y-6);g.lineTo(x,y-11);g.lineTo(x+9,y-6);g.lineTo(x,y-1);g.closePath();g.fill();
    g.fillStyle=lit?'#5b9d7d':'#736b64';g.beginPath();g.moveTo(x-9,y-6);g.lineTo(x,y-1);g.lineTo(x,y+8);g.lineTo(x-9,y+3);g.closePath();g.fill();
    g.fillStyle=lit?'#8bc598':'#978c7b';g.beginPath();g.moveTo(x,y-1);g.lineTo(x+9,y-6);g.lineTo(x+9,y+3);g.lineTo(x,y+8);g.closePath();g.fill();
    g.strokeStyle='#333545';g.strokeRect(x-1,y,1,7);
  };
  P.drawCube=cube;
  B.drawRear=(g,x,y,c)=>{
    oldRear(g,x,y,c);const d=c.data;g.save();g.translate(-x,-y);
    if(d.mechanism==='squalo')for(let i=0;i<3;i++)G.ui.sheet(g,'puddle',0,d.puddles[i],169,1.8,{alpha:i===d.waterIndex ? .95 : .45});
    for(const q of d.cubes||[])cube(g,q.x,q.y);
    for(const q of d.hooks||[]){g.strokeStyle='#e9dfb3';g.beginPath();g.moveTo(c.boss.x,c.boss.y-25);g.lineTo(q.x,139);g.lineTo(q.x,180);g.stroke();g.beginPath();g.arc(q.x+3,174,3,0,Math.PI);g.stroke();}
    if(d.erasing){const q=d.erasing;g.globalAlpha=.3;G.atlas(c.player.cid).draw(g,'idle',c.t,q.px,q.y);G.atlas(c.boss.cid).draw(g,'idle',c.t,q.ex,q.y);}
    g.restore();
  };
  B.draw=(at,t,g,c)=>{
    oldDraw(at,t,g,c);const d=c.data;
    if(d.mechanism==='prosciutto'){
      for(const q of d.ice)if(q.ready<=c.t)at(q.x,q.y,h=>{G.ui.sheet(h,'ice',0,0,0,1.4);G.f12.draw(h,'E',0,-20,'#e8f6ff',{align:'center',outline:'#182033'});});
      P.panel(g,'衰老 '+Math.ceil(d.age)+' / 100　靠近冰块按 E 降温',16,70,608);
      g.fillStyle='#302b36';g.fillRect(30,99,200,5);g.fillStyle='#caafd5';g.fillRect(30,99,2*d.age,5);
    }
    if(d.mechanism==='babyface'&&d.hidden)for(let i=0;i<3;i++)at(i===d.real?d.targetX:d.objects[i],160,h=>G.ui.sheet(h,'shoe',0,0,0,1.8));
    if(d.mechanism==='ghiaccio'){
      P.panel(g,c.t<d.ventUntil?'通气孔暴露！三秒内开火':'把加丘引到公路边缘，冲撞后射击后颈。',16,70,608);
      if(c.t<d.ventUntil)at(c.boss.x,c.boss.y-30,h=>{h.strokeStyle='#ffe3a0';h.beginPath();h.arc(0,0,5,0,Math.PI*2);h.stroke();});
    }
    if(d.mechanism==='squalo')P.panel(g,d.hidden?'观察水洼的波纹，冲突正在换位':'冲突浮出水面，现在可以射击！',16,70,608);
    if(d.mechanism==='tiziano'&&(d.reverseAt||c.player.controlReverseUntil>G.clk.world))P.panel(g,d.reverseAt?'反话！'+Math.ceil(d.reverseAt-c.t)+' 秒后左右反转':'反话生效：左右操作反转',16,70,608);
    if(isTower(c)&&d.erasing)P.panel(g,'残影是删除时间后的落点，落地后立刻闪避！',16,70,608);
    if(d.redUntil>c.t){g.fillStyle='#dc405033';g.fillRect(0,0,640,360);}
  };
})();
