/* 每一场战斗单独保存弹仓、轨迹和持续效果，换人或重试不会串到下一场。 */
'use strict';
(() => {
  const G = window.G, P = G.P5;
  const roster = {
    giorno: ['乔鲁诺','黄金体验','産まれろ生命よッ！',null,'#f6cf68'],
    bucciarati: ['布加拉提','钢链手指','ブルっちまう特技だろ……',null,'#91d7f6'],
    abbacchio: ['阿帕基','忧郁蓝调','再生（リプレイ）',null,'#bc9de8'],
    mista: ['米斯达','性感手枪','ロデオ・ショット',null,'#f9c069'],
    narancia: ['纳兰迦','航空史密斯','ボラボララッシュ',null,'#fb9674'],
    fugo: ['福葛','紫烟','キラー・ヘイズ',null,'#c698f0'],
    trish: ['特莉休','辣妹','柔ラカクシマシタッ！',null,'#f3a6ba'],
    requiem: ['乔鲁诺','黄金体验镇魂曲','産まれろ生命よッ！',null,'#ffe7a1'],
  };
  // 提示和释放后的状态文字也读同一份名称，避免切入结束又显示旧招式名。
  for (const [id, row] of Object.entries(roster)) row[3] = G.D.jpWords?.skills?.['p5_' + id] || row[1];
  Object.defineProperty(roster, 'doppio', {
    value: ['多比欧','墓志铭','エピタフ · 剃刀',G.D.jpWords?.skills?.p5_doppio || 'エピタフ','#f58cad'],
    enumerable: false, configurable: true,
  });
  P.roster = roster;
  P.arrowFound = () => !!(G.store.get('p5-stand-arrow',false) || G.progress?.clear);
  const form = c => c.player.standId === 'requiem' ? 'requiem' : c.player.cid;
  const art = c => c.data.tech || (c.data.tech = {
    trail: [], magazines: new Map(), clouds: [], marks: [], craters: [], salvos: [], impacts: 0, volley: 0, mimics: 0, nextJ: 0, nextI: 0,
  });
  // 原图集各待机帧中 1、2、3、5、6、7 号的裁切坐标。
  const pistolCrops = [[1,11], [16,7], [35,14], [9,29], [24,34], [41,28]];
  const returnTime = .32, returnDelay = .13;
  const volleyCount = 7;
  const lerp = (a,b,u) => a+(b-a)*u;
  const bound = (c,x) => G.clamp(x,c.spec.arena[0]+4,c.spec.arena[1]-4);
  function label(c,text) { const a=art(c); a.label=text; a.labelUntil=c.t+1.6; }
  function mark(c,type,x,y,dur,opt={}) { art(c).marks.push({type,x,y,start:c.t,dur,...opt}); }
  function hit(c,e,dmg,extra={},caster=c.player) {
    if (!e || e.dead || e.untargetable) return;
    return G.combat.hit(caster,e,{slot:'special',dmg,guard:'none',push:0,stop:0,stopAll:0,energy:0,sfxHit:'punch',...extra});
  }
  function nearby(c,x,y,rx,ry,fn) {
    for(const e of c.enemies()) if(!e.dead && !e.untargetable && ((e.x-x)/rx)**2+((e.y-y)/ry)**2<=1) fn(e);
  }
  function act(c,pose='punch',dur=.32) { c.player.play('cmd'); c.player.stand?.act(pose,{dx:13,dur}); }
  function pistolPosition(p, slot) {
    const angle = slot * Math.PI / 3 + p.ownT * 1.6;
    const scale = G.actorScale ? G.actorScale(p) : (p.scale || 1);
    return {x:p.x+Math.cos(angle)*23*scale, y:p.y-(p.z||0)+(-20+Math.sin(angle)*15)*scale};
  }
  function drawPistol(g, source, p, slot, point, flip = p.facing < 0, angle = 0) {
    const [sx,sy] = pistolCrops[slot];
    const scale = G.actorScale ? G.actorScale(p) : (p.scale || 1);
    const w = Math.max(3, Math.round(5*scale)), h = Math.max(4, Math.round(8*scale));
    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(Math.round(point.x), Math.round(point.y));
    g.rotate(angle);
    if(flip)g.scale(-1,1);
    g.drawImage(source,sx,sy,13,20,-Math.floor(w/2),-Math.floor(h/2),w,h);
    g.restore();
  }
  const emptySlots = () => Array(pistolCrops.length).fill(null);
  function magazine(c,p) {
    const magazines = art(c).magazines;
    if(!magazines.has(p))magazines.set(p,{slots:emptySlots(),nextJ:0,wasLeader:p===c.player});
    return magazines.get(p);
  }
  function clearPistols(a,p) {
    const mag=a.magazines.get(p);
    if(mag){
      for(const round of mag.slots)if(round)round.shot.dead=true;
      a.magazines.delete(p);
    }
    a.salvos=a.salvos.filter(v=>v.owner!==p);
  }
  const availableSlots = emptySlots();
  P.pistolSlots = (c,p) => c?.data.tech?.magazines.get(p)?.slots || availableSlots;
  P.drawPistols = (g,p,cx,cy) => {
    const source=G.image('chars/sexpistols');
    if(!source||!G.ready(source))return false;
    const c=G.world.fight;
    g.save();
    g.translate(-cx,-cy);
    try {
      P.pistolSlots(c,p).forEach((round,slot)=>{
        const home=pistolPosition(p,slot);
        if(!round){drawPistol(g,source,p,slot,home);return;}
        if(round.back){
          const u=G.clamp((c.t-round.back.at)/returnTime,0,1);
          const x=lerp(round.back.x,home.x,u), y=lerp(round.back.y,home.y,u)-10*Math.sin(u*Math.PI);
          const angle=Math.atan2(home.y-y,home.x-x);
          g.save();g.translate(Math.round(x-p.facing*4),Math.round(y-4));
          g.rotate(angle+Math.PI/2);g.fillStyle='#ffc36c';g.fillRect(-1,-3,2,6);
          g.fillStyle='#fff1b8';g.fillRect(-1,-3,1,3);g.restore();
          drawPistol(g,source,p,slot,{x,y},false,angle+Math.PI/2);
        } else {
          const {x,y,z}=round.shot;
          const u=G.clamp((c.t-round.start)/.08,0,1);
          const angle=Math.atan2(round.shot.vy,round.shot.vx);
          const px=lerp(round.from.x,x,u),py=lerp(round.from.y,y-z-5,u);
          g.save();g.translate(Math.round(px-p.facing*4),Math.round(py-4));
          g.rotate(angle+Math.PI/2);g.fillStyle='#ffc36c';g.fillRect(-1,-3,2,6);
          g.fillStyle='#fff1b8';g.fillRect(-1,-3,1,3);g.restore();
          drawPistol(g,source,p,slot,{x:px,y:py},false,angle+Math.PI/2);
        }
      });
    } finally {
      g.restore();
    }
    return true;
  };
  function launchPistol(c,p,projectile,origin) {
    const mag = magazine(c,p);
    const slot = mag.slots.indexOf(null);
    if(slot<0)return false;
    const round = { start:c.t, from:pistolPosition(p,slot), returnDelay:projectile.returnDelay ?? returnDelay,
      shot:c.shoot(p,{kind:'bullet',push:0,draw:P.drawRound,pathTail:[],sexPistolVisual:true,...projectile},origin) };
    mag.slots[slot]=round;
    return true;
  }
  function gun(c,curve=false,owner=c.player,target=c.boss) {
    const p=owner,e=target;
    if(!e)return false;
    const mag=magazine(c,p);
    const state=art(c);
    const nextJ=owner===c.player?state.nextJ:mag.nextJ;
    if(!curve){
      if(c.t<nextJ)return false;
      if(owner===c.player)state.nextJ=c.t+.38;
      else mag.nextJ=c.t+.14;
    }
    const angle=Math.atan2(e.y-p.y,e.x-p.x);
    const dir=Math.cos(angle)<0?-1:1;
    p.facing=dir;
    const x=p.x+9*dir;
    const opt=curve?{curve:[[x,p.y],[x+dir*55,p.y-37],[e.x,e.y]],curveDur:.4}:p!==c.player?{ang:angle}:{};
    if(!launchPistol(c,p,{speed:360,dmg:curve?14:11,range:210,life:2,returnDelay:.2,...opt},{x,y:p.y,z:20,bx:p.x})){
      if(p===c.player){label(c,'空仓 · 等待回弹');G.audio.sfx('blip',{vol:.32});}return false;
    }
    p.stand?.act('attack',{dx:13,dur:.32});p.play('shoot');
    G.audio.sfx('gunshot',{vol:.7});return true;
  }
  function beginVolley(c,owner,target){
    owner.stand?.act('attack',{dx:13,dur:1});
    art(c).salvos.push({owner,target,i:0,next:c.t,wasLeader:owner===c.player});
  }
  function tickRounds(c,a){
    for(const [p,mag] of a.magazines){
      if(p.dead||p.remove||p.standId!=='sexpistols'||(mag.wasLeader&&p!==c.player)){
        clearPistols(a,p);continue;
      }
      mag.slots.forEach((round,slot)=>{
        if(!round)return;
        if(round.back){
          if(c.t>=round.back.at+returnTime)mag.slots[slot]=null;
        } else if(round.shot.dead){
          round.deadAt ??= c.t;
          if(c.t >= round.deadAt + round.returnDelay){
            const {x,y,z}=round.shot;
            round.back={at:c.t,x,y:y-z-5};
          }
        }
      });
    }
  }
  function tickVolleys(c,a){
    for(const v of a.salvos){
      const invalid = v.owner.dead || v.owner.remove || v.owner.standId !== 'sexpistols' ||
        (v.wasLeader && v.owner !== c.player) || v.target.dead || v.target.remove;
      if(invalid){v.i=volleyCount;continue;}
      if(c.t<v.next)continue;
      const p=v.owner,e=v.target,i=v.i,dir=e.x>=p.x?1:-1;
      const angle=Math.atan2(e.y-p.y,e.x-p.x)+(i%2?1:-1)*(.64+i%3*.17);
      const fired=launchPistol(c,p,{speed:560,dmg:13,homing:7,homingTarget:e,life:3,ang:angle,hitR:[4,5,18]},
        {x:p.x+dir*8,y:p.y,z:20,bx:p.x});
      if(!fired)continue;
      p.facing=dir;p.play('shoot');G.audio.sfx('gunshot',{vol:.52});
      v.i++;v.next=c.t+.14;if(p===c.player)a.volley++;
    }
    a.salvos=a.salvos.filter(v=>v.i<volleyCount);
  }
  P.mistaMove=(c,p,e,key)=>{
    if(key==='U'){beginVolley(c,p,e);return true;}
    return gun(c,key==='I',p,e);
  };
  function copiedStrike(c,key){
    const a=art(c),p=c.player,e=c.boss;
    if(!a.copy||!e||c.t>=a.copy.end)return false;
    if(key==='U'&&a.copy.usedU)return true;
    if(key==='I'&&c.t<a.nextI)return true;
    if(key==='I')a.nextI=c.t+.32;
    const validMoves=(e.moves||[]).filter(id=>G.MOVES[id]);
    if(e.kit?.copyMove){
      if(e.kit.copyMove(c,p,e,key)===false)return true;
    } else if(validMoves.length){
      const n=key==='U'?validMoves.length-1:key==='I'?Math.min(1,validMoves.length-1):0;
      G.combat.startMove(p,validMoves[n]);
    } else {
      const fb=key==='U'?'P5_MB_U_FIN':key==='I'?'P5_MB_I_STRIKE':'P5_H_abbacchio_J3';
      if(!G.MOVES[fb])return false;
      G.combat.startMove(p,fb);
    }
    if(key==='U')a.copy.usedU=true;
    a.mimics++;return true;
  }
  P.copiedSpecial=c=>!!c?.data.tech?.copy&&copiedStrike(c,'U');
  P.primary = (p,c) => {
    if(!c) return false;
    if(art(c).copy) { copiedStrike(c,'J'); return true; }
    if(p.cid==='mista') { gun(c); return true; }
    return false;
  };
  function cloud(c,follow) {
    const p=c.player;
    art(c).clouds.push({x:p.x,y:p.y,dir:p.facing,follow,start:c.t,end:c.t+(follow?5:2.8),next:c.t,
      caster:p,status:!follow && c.status && Number(document.documentElement.dataset.part)===5 ? c.status : null});
  }
  P.technique = c => {
    // 不在第五部替身表里的角色（如承太郎的流星指刺）直接按招式组里的 technique 出招。
    if(c && !roster[form(c)]) {
      const p=c.player, skill=(p.kit||G.KITS[p.cid])?.technique, move=skill?.move&&G.MOVES[skill.move];
      if(!move)return false;
      if((p._techniqueNext||0)>c.t)return true;
      p._techniqueNext=c.t+(move.cd||0);
      G.combat.startMove(p,skill.move);
      return true;
    }
    if(!c || !roster[form(c)]) return false;
    const a=art(c),p=c.player,e=c.boss,id=form(c);
    if(a.copy)return copiedStrike(c,'I');
    if(!e || c.t<a.nextI) return true;
    a.nextI=c.t+(id==='mista'?.85:id==='doppio'?1.4:1.1); label(c,roster[id][2]); act(c,'reach');
    switch(id) {
      case 'giorno': case 'requiem': {
        const x=bound(c,p.x+p.facing*36);
        mark(c,'vine',x,p.y,1.15); nearby(c,x,p.y,32,14,t=>{hit(c,t,12);t.rootT=.85;}); break;
      }
      case 'bucciarati': {
        const end=bound(c,p.x+p.facing*138),dir=p.facing;
        mark(c,'zip',p.x,p.y,.52,{end});
        for(const t of c.enemies()) if((t.x-p.x)*dir>=0 && Math.abs(t.x-p.x)<=Math.abs(end-p.x)+4 && Math.abs(t.y-p.y)<14)hit(c,t,23);
        break;
      }
      case 'abbacchio': {
        const struck=new Set();
        const strikeAt=(sx,sy)=>nearby(c,sx,sy,46,18,t=>{if(!struck.has(t)){struck.add(t);hit(c,t,18,{sfxHit:'punch_heavy'});}});
        if(a.trail.some(q=>q.t<=c.t-1.98)){
          let prev=a.trail[0];
          for(const q of a.trail){if(q.t>c.t-2)break;prev=q;}
          const ox=p.x,oy=p.y,of=p.facing;
          for (const q of a.trail.filter((_,i)=>i%4===0)) mark(c,'echo',q.x,q.y,.7,{dir:q.f});
          mark(c,'echo',bound(c,ox+of*22),oy,.65,{dir:of});
          strikeAt(bound(c,ox+of*22),oy);
          p.x=bound(c,prev.x);p.y=prev.y;p.facing=prev.f;
          strikeAt(p.x,p.y);
          act(c,'rewind',.55);
        } else {
          const x=bound(c,p.x+p.facing*32);
          mark(c,'echo',x,p.y,.7,{dir:p.facing});
          act(c,'attack',.45);
          strikeAt(x,p.y);
        }
        break;
      }
      case 'doppio': {
        c.data.visionUntil=Math.max(c.data.visionUntil||0,c.t+1.4);
        mark(c,'echo',p.x,p.y,.55,{dir:p.facing});
        let hitClose=false;
        nearby(c,bound(c,p.x+p.facing*26),p.y,44,16,t=>{hitClose=true;hit(c,t,18,{sfxHit:'slash',fxHit:'heavy',accent:'#f58cad',word:'ズガッ'});});
        if(!hitClose){
          c.shoot(p,{kind:'bullet',speed:290,dmg:18,range:220,push:4,colour:'#f58cad',sfxHit:'slash',hitR:[5,8,18],
            ang:Math.atan2(e.y-p.y,e.x-p.x),
            draw:(P,x,y,s)=>{const d=s.vx<0?-1:1;G.px.rect(P,x-3,y-1,6,2,'#dce6f2',1);G.px.rect(P,x+d,y-2,2,4,'#f58cad',.95);},
          },{x:p.x+p.facing*10,y:p.y,z:20});
        }
        break;
      }
      case 'mista': gun(c,true);break;
      case 'narancia': {
        act(c,'attack',.6);
        G.audio.sfx('gunshot',{vol:.42});
        for(let i=0;i<4;i++) c.shoot(p,{kind:'bullet',speed:205,dmg:6,push:0,colour:'#ffa665',ang:(p.facing<0?Math.PI:0)+(i-1.5)*.035},{x:p.x+p.facing*(8+i*7),y:p.y,z:20});
        break;
      }
      case 'fugo': cloud(c,false);break;
      case 'trish': {
        const x=bound(c,p.x+p.facing*43);mark(c,'spring',x,p.y,.95);
        nearby(c,x,p.y,35,15,t=>{hit(c,t,18);G.world.move(t,p.facing*22,0);t.rootT=.5;});break;
      }
    }
    G.audio.sfx('whoosh',{vol:.52});return true;
  };
  function restore(c, p=c.player) {
    const a=art(c);
    if(!a.copy)return;
    clearPistols(a,p);
    p.atlas=a.copy.atlas;p.setStand(a.copy.stand);p.stand?.summon({instant:true});p.play('idle');a.copy=null;
  }
  P.finishSkills = (c, departing) => {
    const a=c?.data.tech;
    const player=departing||c?.player;
    if(a){
      if(departing)clearPistols(a,departing);
      else {
        for(const p of a.magazines.keys())clearPistols(a,p);
        a.salvos.length=0;
      }
    }
    if(a?.raid && player?.stand)player.stand.renderHidden=false;
    if(a?.copy)restore(c,player);
    if(a?.trance){a.trance.e.frozen=a.trance.frame;a.trance=null;}
  };
  P.teamSpecial = id => ({need:100,jpSkill:'p5_'+id,prompt:'U '+roster[id][3],skillText:roster[id][3],
    ...(id === 'giorno'
      ? { pose:'cmd', bg:'radial', colours:['#8e5c16','#523309','#b47b25'] }
      : { colours:['#251b35',roster[id][4]] }),
    async run(S,p,c,C) {
    const a=art(c),e=c.boss;if(!e||e.dead)return;
    if(id!=='giorno')label(c,roster[id][3]);
    S.mark('p5_campaign_special');
    const dir=e.x>=p.x?1:-1;
    switch(id) {
      case 'giorno': {
        c.data.specials=(c.data.specials||0)+1;
        S.mark('p5_muda_start');
        await G.runPunchUltimate(C, {
          intro:'u_punch_intro', dash:'u_punch_dash', rush:'u_punch_rush', fin:'u_punch_fin',
          fist:'goldexp', word:'ムダムダ', hitMove:'P5_GE_U_FIN', colour:'#fff3c8', impact:'yellow',
        });
        if(C.valid())S.mark('p5_muda_end');
        break;
      }
      case 'bucciarati': {
        c.data.specials=(c.data.specials||0)+1;
        if(Math.abs(e.x-p.x)>145||Math.abs(e.y-p.y)>22){act(c,'reach');break;}
        e.rootT=2.4;mark(c,'bind',e.x,e.y,1.25);
        if(p.stand?.atlas?.has('intro')){
          C.stand('intro',{dx:10,seq:[[0,.17],[1,.34],[2,99]]});
          await C.wait(.5);
        }
        if(!C.valid())return;
        await C.dash(bound(c,e.x-dir*30),e.y,.17);
        if(!C.valid())return;
        p.facing=dir;
        await C.rush(1.35,{tick:.1,dmg:6,word:'アリアリ',wordInterval:.32,reach:[0,60],depth:17,push:0,hitSfx:'punch'});
        if(!C.valid())return;
        C.stand('box_finish',{dx:20,seq:[[1,.08],[2,.17],[3,99]]});
        if(Math.abs(e.x-p.x)<62&&Math.abs(e.y-p.y)<18)hit(c,e,18,{sfxHit:'punch_heavy'});
        await C.wait(.22);
        if(C.valid())p.stand?.idle();
        break;
      }
      case 'requiem': {
        if(e.untargetable)break;
        a.trance={e,x:e.x,y:e.y,start:c.t,end:c.t+5,count:0,frame:e.frozen};
        e.atk=e.tele=null;e._push=null;e.frozen=e.frameIndex();act(c,'zero',1);break;
      }
      case 'abbacchio': {
        const validMoves=(e.moves||[]).filter(id=>G.MOVES[id]);
        if(!e.kit?.copyMove && !validMoves.length){
          c.data.specials=(c.data.specials||0)+1;
          await G.runPunchUltimate(C, {
            intro:'intro', dash:'dash', rush:'box_rush', fin:'box_finish',
            fist:'moodyblues', word:'ギュルッ', hitMove:'P5_MB_U_FIN', colour:'#bc9de8', impact:'purple',
          });
          break;
        }
        restore(c);a.copy={atlas:p.atlas,stand:p.standId,end:c.t+5};
        mark(c,'echo',p.x,p.y,.8,{dir:p.facing});p.atlas=e.atlas;p.setStand(e.standId||'moodyblues');
        p.stand?.summon({instant:true});p.play('pose');a.nextI=0;break;
      }
      case 'doppio': return P.heroSpecial('doppio')?.run(S,p,c,C);
      case 'mista': beginVolley(c,p,e);break;
      case 'fugo': act(c,'pose');cloud(c,true);break;
      case 'narancia': P.launchRaid(c,a);break;
      case 'trish': a.bounce={at:c.t,left:3};act(c,'pose',1);break;
    }
  }});
  P.skillTick = (c,dt) => {
    const id=form(c), p=c.player,e=c.boss;
    const a=roster[id]?art(c):c.data.tech;
    if(!a)return false;
    tickRounds(c,a);
    tickVolleys(c,a);
    // 换成客串角色也要推进原施放者留下的 I 云，不让新人接管跟随技。
    const guest=!roster[id];
    if(!e || guest && !a.clouds.some(q=>q.status))return false;
    if(id==='abbacchio') {
      if(!a.trail.length||c.t-a.trail[a.trail.length-1].t>=.048)a.trail.push({t:c.t,x:p.x,y:p.y,f:p.facing});
      while(a.trail.length>1&&a.trail[1].t<c.t-2.08)a.trail.shift();
    }
    if(!guest&&a.copy&&c.t>=a.copy.end)restore(c);
    for(const q of a.clouds){
      if(guest && !q.status)continue;
      if(c.t>=q.end)continue;
      if(q.follow){q.x=p.x;q.y=p.y;}else if(c.t-q.start<1.45)q.x=bound(c,q.x+q.dir*dt*80);
      nearby(c,q.x,q.y,q.follow?52:32,q.follow?30:21,t=>{
        // 首击和离云后的六跳都归原施放者。跟随云仍走原有的范围伤害与束缚。
        if(!q.follow && q.status)G.combatStatus.poison(c,q,t,()=>hit(c,t,4,{},q.caster));
        else if(c.t>=q.next)hit(c,t,q.follow?8:4,{periodic:true});
        if(q.follow){const side=Math.sign(t.x-p.x)||p.facing;G.world.move(t,side*100*dt,0);t.rootT=Math.max(t.rootT,.09);}
      });
      if(c.t>=q.next)q.next=c.t+.4;
    }
    a.clouds=a.clouds.filter(q=>q.end>c.t);
    if(guest)return false;
    P.flyRaid(c,a,dt,(x,y)=>{
      nearby(c,x,y,24,15,t=>hit(c,t,18,{airBomb:true,sfxHit:'thud'}));
      G.shake?.(2.2,.16);
    });
    if(a.bounce&&c.t>=a.bounce.at) {
      const x=e.x;mark(c,'spring',x,e.y,.62);hit(c,e,30);G.world.move(e,(a.bounce.left%2?1:-1)*16,0);
      a.bounce.at+=.5;if(--a.bounce.left===0)a.bounce=null;
    }
    a.marks=a.marks.filter(m=>c.t-m.start<m.dur);
    if(a.trance) {
      const q=a.trance;e.x=q.x;e.y=q.y;e.rootT=.07;e.stunT=.07;e._push=null;
      const ticks=Math.min(10,Math.floor((c.t-q.start+.00001)/.5));
      while(q.count<ticks){hit(c,e,14);q.count++;}
      if(c.t+.00001>=q.end){e.frozen=q.frame;e.stunT=e.rootT=0;a.trance=null;}
      return true;
    }
    return false;
  };
})();
