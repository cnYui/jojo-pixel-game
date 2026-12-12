// 三部都用原引擎 J 三连、K 闪避、L 格挡/弹反、I 角色技、U 必杀。第七部赛段之间切入步战。
'use strict';
(() => {
  const G=window.G, fight=G.combat;
  const f=n=>n/60;
  const aim=(p,b)=>{if(b)p.facing=Math.sign(b.x-p.x)||p.facing;};
  function spin(P,x,y,r,t,color){
    const px=G.px;
    for(let i=0;i<23;i++){
      const a=t+i*.27,rr=r*(.52+i*.021);
      px.rect(P,x+Math.cos(a)*rr,y+Math.sin(a)*rr,2,1,i%5===0?'#ffffdf':color);
    }
  }
  function trail(P,x,y,s){
    const px=G.px,dx=Math.cos(s.ang),dy=Math.sin(s.ang),r=s.big?4:2;
    px.line(P,x-dx*19,y-dy*19,x,y,s.hue,.7,2);
    px.line(P,x-dx*8,y-dy*8,x,y,'#fffce4',1,1);
    if(s.big)spin(P,x,y,8,s.t*25,s.hue);
    px.disc(P,x,y,r+1,'#2b173e');px.disc(P,x,y,r,s.hue);px.rect(P,x-1,y-2,2,2,'#fffde0');
  }
  function projectile(hue,dmg,speed,big=false){
    return {draw:trail,hue,speed,dmg,big,life:1.5,push:big?10:4,energy:big?10:8,
      hitR:[big?8:5,6,17],accent:hue,fxHit:big?'heavy':'light',sfxHit:'punch'};
  }
  const fromHand=a=>({x:a.x+a.facing*15,y:a.y,z:16});
  function ultimate(m){
    return {name:m.superName,title:'trial_'+m.id,skillText:m.superName,need:100,pose:'special',
      colours:['#100925','#251440',m.color],bg:'radial',
      async run(p,C){
        const target=C.target();
        if(!target)return;
        C.aim(target);
        const ranged=m.part===7, gap=ranged?36:17;
        C.fx('shockwave',{x:p.x,y:p.y-19,r_max:31,dur:.24,colour:m.color});
        await C.wait(.21);
        if(!C.valid())return;
        p.ghostOn=true;p.play('walk');
        await C.dash(target.x-p.facing*gap,target.y,.2);
        if(!C.valid())return;
        p.ghostOn=false;C.aim(target);p.play('rush');
        // 命中区在战斗坐标中跟随本人，直到最后一段才击退，避免首击把目标打出范围。
        for(let j=0;j<6&&target.hp>0;j++){
          if(!C.valid())return;
          const last=j===5;
          const radius=ranged?52:33;
          if(ranged||m.part===2)C.fx('shockwave',{x:target.x,y:target.y-18,
            r_max:ranged?32-j*3:12+j*3,dur:.23,colour:j%2?m.color:'#ffe673'});
          if(last)p.play('rise');
          const hits=C.hitArea(C.front(-5,radius,12),{slot:'special',dmg:last?29:8,energy:0,
            push:last?26:0,sfxHit:'punch',fxHit:last?'heavy':'light',accent:m.color,
            launch:last?{z:11,t:.34}:null});
          if(hits.length){
            C.shake(last?5:1,last ? .26:.055);
            if(last){C.impact(['invert','blue'],f(2),f(8));C.stopAll(f(6));}
          }
          await C.wait(.105);
        }
        if(C.valid())await C.wait(.26);
      }};
  }
  G.episodeUltimate=ultimate;
  G.trialSkills=(m,hero,foe)=>{
    const first=m.part===1, ranged=m.part===7, color=m.color;
    const reach=ranged?57:32;
    const combo=['jab','cross','rise'].map((body,i)=>{
      const id=hero+'_'+body, pre=[.10,.13,.17][i];
      const move=G.MOVES[id]={body,slot:'J'+(i+1),dur:[.31,.36,.43][i],link:[.185,.23,.34][i],
        active:[pre,pre+.085],reach:[0,reach+i*2],depth:8,dmg:[10,12,17][i],
        energy:9,push:i===2?11:3,sfx:'whoosh',accent:color,fxHit:i===2?'heavy':'light',
        onStart(a,c){
          const b=c.boss;
          if(!b)return;
          if(ranged)return;
          const dx=(b.x-a.x)*a.facing;
          if(dx>18&&dx<39)G.world.move(a,Math.min(dx-17,6)*a.facing,0);
        }};
      if(ranged)Object.assign(move,{melee:false,fireAt:[pre],shotFrom:fromHand,
        shot:projectile(color,[8,10,16][i],210,i===2)});
      return id;
    });
    const finisher=hero+'_fin';
    G.MOVES[finisher]={slot:'fin',body:'rise',reach:[0,reach+7],depth:10,
      active:[.105,.21],dur:.38,dmg:20,energy:5,push:19,fxHit:'heavy',accent:color};
    G.KITS[hero]={hp:130,speed:ranged?83:69,standId:null,guard:{},dodge:{},parry:{effect:'reflect'},
      combo,special:ultimate(m),
      rush:{body:'rush',tick:f(5),dmg:3,push:1,reach:[0,reach+4],depth:10,hitSfx:'punch',
        finisher,accent:color,...(ranged?{shot:projectile(color,3,245)}:{})}};
    const rivalColor=ranged?'#c6fc66':first?'#e574ca':'#ff7542';
    const moves=['light','heavy'].map((suffix,i)=>{
      const id=foe+'_'+suffix, delay=i ? .54:.36;
      const move=G.MOVES[id]={slot:'enemy',body:i?'rise':'cross',active:[.12,.24],
        warn:{tier:i?'W2':'W1',dur:delay},dur:i ? .65:.45,depth:8,
        reach:[0,i?42:36],dmg:i?17:11,push:i?12:7,energy:10,sfx:'whoosh',
        fxHit:i?'heavy':'light',accent:rivalColor};
      if(ranged)Object.assign(move,{melee:false,fireAt:[.17],shotFrom:fromHand,
        shot:projectile(rivalColor,i?16:11,i?130:156,true)});
      return id;
    });
    G.KITS[foe]={moves,hp:ranged?206:first?177:192,speed:ranged?61:48,
      brain(a,dt,c){
        if(!dt||a.rootT>0)return true;
        const p=c.player,dx=p.x-a.x,gap=Math.abs(dx),dy=p.y-a.y;
        aim(a,p);
        const keep=ranged?85:19;
        if(gap>keep+3||Math.abs(dy)>5||(ranged&&gap<45)){
          fight.walkTo(a,p.x-a.facing*keep,p.y,dt,a.speed);
          aim(a,p);
        }else a.play('idle');
        if(a.cool<=0&&Math.abs(dy)<7&&gap<=(ranged?138:23)){
          const i=c.data.turn++%3===1?1:0;
          G.AI.tele(a,moves[i]);a.cool=i?1.62:1.26;
        }
        return true;
      }};
    G.enemyUltimate.register(foe,ranged?'铁球 · 双重回转':first?'尸生人 · 扑袭':'交叉重拳',
      ranged?'rings':first?'chase':'cross',rivalColor,21);
    function technique(c){
      const p=c.player,b=c.boss,d=c.data;
      if(!b||d.cool>0)return false;
      if(first){
        fight.startMove(p,{slot:'technique',body:'skill',breath:true,dur:2.2,
          cancel:.12,active:[0,.01],melee:false});
        return true;
      }
      aim(p,b);
      d.cool=ranged?2.3:1.55;
      if(ranged){
        // 回转出手时瞄准敌人所在的纵深，离手后不拐弯，双方都能通过上下走位避开。
        fight.startMove(p,{slot:'technique',body:'skill',dur:.49,active:[.1,.39],melee:false,
          fireAt:[.115,.213,.32],shotFrom:fromHand,shot:projectile('#ffdb4a',9,186,true),
          shotMod(a){return {ang:Math.atan2(b.y-a.y,b.x-a.x)};}});
      }else{
        const read=b.tele&&Math.abs(p.x-b.x)<=45&&Math.abs(p.y-b.y)<10;
        p.iframe=.35;fight.ghostBurst(p,3);
        if(read){
          const [lo,hi]=c.spec.arena,behind=b.x+p.facing*18;
          p.x=behind>hi||behind<lo?b.x-p.facing*18:behind;p.y=b.y;aim(p,b);
          p.nextMul=2;p.nextMulT=.85;d.reads++;
          fight.gainEnergy(p,26,'feint');
          G.ui.hint('看穿了！按 J 反击',.9);
        }else{
          G.world.move(p,-p.facing*23,0);
          G.ui.hint('对方起手时再按 I',.8);
        }
        fight.startMove(p,{body:'dodge',slot:'technique',melee:false,dur:.13,active:[0,.01]});
      }
      return true;
    }
    return {
      roster:{[hero]:[m.name,m.skill,m.skill,m.superName,color]},technique,
      open(c,enemy){
        Object.assign(c.data,{turn:0,reads:0,cool:0});
        enemy.energy=0;
        G.ui.hint(m.hint,3.5);
        c.on('special',()=>G.ui.hint(null));
        c.on('enemyUltimate',()=>G.ui.hint(null));
        c.on('hurt',()=>{if(first)c.player.energy=Math.max(0,c.player.energy-12);});
      },
      skillTick(c,dt){
        const p=c.player,d=c.data;
        d.cool=Math.max(0,d.cool-dt);
        if(p.atk?.breath){
          // 一次触屏轻点也要给出一小段呼吸，长按则持续到松开或被击中。
          if((p.atkT>.16&&!G.input.isDown('technique'))||p.energy>=100)p.atk.dur=p.atkT;
          else fight.gainEnergy(p,dt*52,'breath');
        }
      },
      drawPixel(P,cx,cy,c){
        const a=c.player,t=c.t,x=a.x-cx,y=a.y-cy;
        if(a.atk?.breath||a.nextMul>1||a.state==='special'||ranged&&a.atk?.slot==='technique')
          spin(P,x,y-16,17+Math.sin(t*9)*3,t*6,color);
        if(c.boss?.tele&&ranged)spin(P,c.boss.x-cx,c.boss.y-cy-17,10,t*13,rivalColor);
        if(c.data.cool>0){
          G.px.rect(P,x-9,y+2,18,2,'#20132f');
          G.px.rect(P,x-9,y+2,Math.round(18*(1-c.data.cool/(ranged?2.3:1.55))),1,color);
        }
      }
    };
  };
})();
